const { loadData, publicData, sendJson } = require('../lib/store');
module.exports = async (req, res) => {
  try { sendJson(res, 200, publicData(await loadData())); }
  catch (e) { sendJson(res, 500, { error: e.message }); }
};
