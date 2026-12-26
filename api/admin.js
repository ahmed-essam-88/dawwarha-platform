const { rpc, uid, ready, DB, USER, KEY } = require('./_odoo');

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const pass = (req.body || {}).pass || '';
  const expected = process.env.ADMIN_PASS || '';
  if (!expected) return res.status(500).json({ ok: false, error: 'admin_not_configured' });
  if (String(pass).trim() !== String(expected).trim()) return res.status(401).json({ ok: false, error: 'bad_pass' });
  if (!ready()) return res.status(200).json({ ok: true, orders: [], note: 'odoo-not-configured' });
  try {
    const u = await uid();
    const rows = await rpc('object', 'execute_kw', [DB, u, KEY, 'crm.lead', 'search_read',
      [[['name', 'like', 'طلب DW-']]],
      { fields: ['name', 'contact_name', 'phone', 'description', 'stage_id'], limit: 200, order: 'id desc' }]);
    return res.status(200).json({ ok: true, orders: rows });
  } catch (e) {
    return res.status(200).json({ ok: true, orders: [], note: String(e.message).slice(0, 120) });
  }
};
