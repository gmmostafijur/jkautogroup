const { loadData, saveData, sendJson, readBody, isAuthed, checkLogin, sessionToken, hashPassword, verifyPassword } = require('../lib/store');

const COLLECTIONS = ['usedCars', 'rentals', 'beforeAfter', 'reviews', 'services', 'bookings', 'quotes'];

module.exports = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const action = url.searchParams.get('action') || '';

    if (action === 'login' && req.method === 'POST') {
      const b = await readBody(req);
      if (!(await checkLogin(b.username || '', b.password || ''))) {
        return sendJson(res, 401, { error: 'Wrong username or password.' });
      }
      res.setHeader('Set-Cookie', 'jk_admin=' + encodeURIComponent(sessionToken()) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200' + (process.env.VERCEL ? '; Secure' : ''));
      return sendJson(res, 200, { ok: true });
    }
    if (action === 'logout') {
      res.setHeader('Set-Cookie', 'jk_admin=; Path=/; HttpOnly; Max-Age=0');
      return sendJson(res, 200, { ok: true });
    }
    if (!isAuthed(req)) return sendJson(res, 401, { error: 'Not logged in.' });

    const data = await loadData();

    if (action === 'data' && req.method === 'GET') {
      const { adminPasswordHash, ...rest } = data;
      return sendJson(res, 200, rest);
    }

    if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
    const b = await readBody(req);

    if (action === 'settings') {
      data.settings = Object.assign(data.settings, b.settings || {});
      await saveData(data);
      return sendJson(res, 200, { ok: true, settings: data.settings });
    }
    if (action === 'save-item') {
      const col = b.collection;
      if (!COLLECTIONS.includes(col)) return sendJson(res, 400, { error: 'Bad collection' });
      const item = b.item || {};
      if (item.id) {
        const i = data[col].findIndex(x => x.id === item.id);
        if (i >= 0) data[col][i] = Object.assign(data[col][i], item);
        else data[col].unshift(item);
      } else {
        item.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        data[col].unshift(item);
      }
      await saveData(data);
      return sendJson(res, 200, { ok: true, item });
    }
    if (action === 'delete-item') {
      const col = b.collection;
      if (!COLLECTIONS.includes(col)) return sendJson(res, 400, { error: 'Bad collection' });
      data[col] = data[col].filter(x => x.id !== b.id);
      await saveData(data);
      return sendJson(res, 200, { ok: true });
    }
    if (action === 'change-password') {
      if (!b.currentPassword || !b.newPassword || b.newPassword.length < 8) {
        return sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
      }
      const ok = data.adminPasswordHash
        ? verifyPassword(b.currentPassword, data.adminPasswordHash)
        : await checkLogin(process.env.ADMIN_USERNAME || 'admin', b.currentPassword);
      if (!ok) return sendJson(res, 401, { error: 'Current password is wrong.' });
      data.adminPasswordHash = hashPassword(b.newPassword);
      await saveData(data);
      return sendJson(res, 200, { ok: true });
    }
    sendJson(res, 400, { error: 'Unknown action' });
  } catch (e) { sendJson(res, 500, { error: e.message }); }
};
