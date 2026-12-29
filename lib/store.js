const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULTS = {
  settings: {
    phone: '(910) 527-8630',
    email: 'adeniyi360@gmail.com',
    address: '105 Faison Ave, Fayetteville, NC',
    offerBanner: 'Call (910) 527-8630 to book your repair',
    facebook: '',
    instagram: '',
    hours: [
      { day: 'Monday', open: '09:00', close: '17:00', closed: false },
      { day: 'Tuesday', open: '09:00', close: '17:00', closed: false },
      { day: 'Wednesday', open: '09:00', close: '17:00', closed: false },
      { day: 'Thursday', open: '09:00', close: '17:00', closed: false },
      { day: 'Friday', open: '09:00', close: '17:00', closed: false },
      { day: 'Saturday', open: '09:00', close: '15:00', closed: false },
      { day: 'Sunday', open: '09:00', close: '17:00', closed: true }
    ]
  },
  services: [
    { id: 'auto-repair', icon: 'wrench', name: 'Auto Repair', description: 'General repair and maintenance to keep your car safe and running right.' },
    { id: 'body-work', icon: 'spray', name: 'Body Work', description: 'Collision and body repair to get your ride back in shape.' },
    { id: 'used-cars', icon: 'car', name: 'Used Car Sales', description: 'Used cars for sale right here in Fayetteville. Call for current cars.' },
    { id: 'rentals', icon: 'key', name: 'Car Rentals', description: 'Rental cars when you need wheels. Call for current availability.' },
    { id: 'insurance', icon: 'shield', name: 'Insurance Deductible Help', description: 'After an accident, we help with your insurance co-pay and deductible.' }
  ],
  usedCars: [],
  rentals: [],
  beforeAfter: [],
  reviews: [],
  bookings: [],
  quotes: [],
  adminPasswordHash: null
};

function clone(x) { return JSON.parse(JSON.stringify(x)); }

function mergeDefaults(data) {
  const d = clone(DEFAULTS);
  if (!data || typeof data !== 'object') return d;
  for (const k of Object.keys(d)) {
    if (data[k] !== undefined) d[k] = data[k];
  }
  d.settings = Object.assign(clone(DEFAULTS.settings), data.settings || {});
  return d;
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);
const localFile = process.env.LOCAL_DATA_FILE || path.join(__dirname, '..', 'data.local.json');

async function sbFetch(method, body) {
  const url = SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/jk_site_data?id=eq.main';
  const res = await fetch(url, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json',
      Prefer: method === 'POST' ? 'resolution=merge-duplicates,return=representation' : 'return=representation'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) throw new Error('Supabase ' + res.status + ': ' + (await res.text()).slice(0, 300));
  return res.json();
}

async function loadData() {
  if (useSupabase) {
    const rows = await sbFetch('GET');
    if (rows && rows[0] && rows[0].data) return mergeDefaults(rows[0].data);
    const d = clone(DEFAULTS);
    await saveData(d);
    return d;
  }
  try {
    return mergeDefaults(JSON.parse(fs.readFileSync(localFile, 'utf8')));
  } catch {
    return clone(DEFAULTS);
  }
}

async function saveData(data) {
  if (useSupabase) {
    await sbFetch('POST', [{ id: 'main', data }]);
    return;
  }
  fs.writeFileSync(localFile, JSON.stringify(data, null, 2));
}

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return salt + ':' + hash;
}

function verifyPassword(pw, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

function sessionToken() {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD_HASH || 'dev-secret';
  const exp = Date.now() + 1000 * 60 * 60 * 12;
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function isAuthed(req) {
  const cookie = req.headers.cookie || '';
  const m = cookie.match(/jk_admin=([^;]+)/);
  if (!m) return false;
  const [payload, sig] = decodeURIComponent(m[1]).split('.');
  if (!payload || !sig) return false;
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD_HASH || 'dev-secret';
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}

async function checkLogin(username, password) {
  const expectedUser = process.env.ADMIN_USERNAME || 'admin';
  if (username !== expectedUser) return false;
  const data = await loadData();
  if (data.adminPasswordHash) return verifyPassword(password, data.adminPasswordHash);
  if (process.env.ADMIN_PASSWORD_HASH) return verifyPassword(password, process.env.ADMIN_PASSWORD_HASH);
  if (process.env.ADMIN_PASSWORD) return password === process.env.ADMIN_PASSWORD;
  return false;
}

function publicData(data) {
  const { bookings, quotes, adminPasswordHash, ...pub } = data;
  return pub;
}

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

module.exports = { DEFAULTS, loadData, saveData, hashPassword, verifyPassword, sessionToken, isAuthed, checkLogin, publicData, sendJson, readBody, useSupabase };
