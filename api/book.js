const { loadData, saveData, sendJson, readBody } = require('../lib/store');

function validateSlot(settings, dateStr, timeStr) {
  if (!dateStr || !timeStr) return 'Please choose a date and time.';
  const d = new Date(dateStr + 'T12:00:00');
  if (isNaN(d)) return 'Invalid date.';
  const dayIdx = (d.getDay() + 6) % 7; // Monday=0
  const h = settings.hours[dayIdx];
  if (!h || h.closed) return 'We are closed on ' + (h ? h.day : 'that day') + 's. Please pick another day.';
  if (timeStr < h.open || timeStr >= h.close) return 'Please pick a time between ' + h.open + ' and ' + h.close + ' on ' + h.day + '.';
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
  try {
    const b = await readBody(req);
    const data = await loadData();
    if (b.type === 'quote') {
      if (!b.name || !b.phone || !b.description) return sendJson(res, 400, { error: 'Name, phone and description are required.' });
      const item = { id: Date.now().toString(36), status: 'new', createdAt: new Date().toISOString(),
        name: b.name, phone: b.phone, vehicle: b.vehicle || '', service: b.service || '', description: b.description };
      data.quotes.unshift(item);
      await saveData(data);
      return sendJson(res, 200, { ok: true, id: item.id });
    }
    if (!b.name || !b.phone || !b.service) return sendJson(res, 400, { error: 'Name, phone and service are required.' });
    const err = validateSlot(data.settings, b.date, b.time);
    if (err) return sendJson(res, 400, { error: err });
    if (b.date2 && b.time2) {
      const err2 = validateSlot(data.settings, b.date2, b.time2);
      if (err2) return sendJson(res, 400, { error: 'Second choice: ' + err2 });
    }
    const item = { id: Date.now().toString(36), status: 'new', createdAt: new Date().toISOString(),
      name: b.name, phone: b.phone, email: b.email || '',
      vehicleYear: b.vehicleYear || '', vehicleMake: b.vehicleMake || '', vehicleModel: b.vehicleModel || '',
      service: b.service, date: b.date, time: b.time, date2: b.date2 || '', time2: b.time2 || '',
      waitOption: b.waitOption || '', notes: b.notes || '' };
    data.bookings.unshift(item);
    await saveData(data);
    sendJson(res, 200, { ok: true, id: item.id });
  } catch (e) { sendJson(res, 500, { error: e.message }); }
};
