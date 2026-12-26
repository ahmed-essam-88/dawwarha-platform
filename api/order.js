const { rpc, uid, ready, DB, USER, KEY } = require('./_odoo');

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const o = req.body || {};
  if (!o.ref || !o.type) return res.status(400).json({ error: 'bad order' });
  if (!ready()) return res.status(200).json({ ok: true, stored: false, reason: 'odoo-not-configured' });
  try {
    const u = await uid();
    // كل طلب بيتسجل كـlead في Odoo: الاسم = رقم المرجع، والتفاصيل في الوصف
    const id = await rpc('object', 'execute_kw', [DB, u, KEY, 'crm.lead', 'create', [{
      name: `طلب ${o.ref} — ${o.type === 'shop' ? 'شراء مواد' : 'استلام منزلي'}`,
      contact_name: o.name || '',
      phone: o.phone || '',
      description: [
        `المرجع: ${o.ref}`,
        o.type === 'shop' ? `الإجمالي: ${o.total} ج.م` : `الوزن: ${o.weight} كجم`,
        o.txn ? `رقم العملية: ${o.txn}` : '',
        o.method ? `طريقة الدفع: ${o.method}` : '',
        o.address ? `العنوان: ${o.address}` : '',
        Array.isArray(o.items) ? 'الأصناف: ' + o.items.map(i => `${i.ar} ${i.qty}كجم`).join('، ') : '',
      ].filter(Boolean).join('\n'),
      type: 'lead',
    }]]);
    return res.status(200).json({ ok: true, stored: true, odoo_id: id });
  } catch (e) {
    return res.status(200).json({ ok: true, stored: false, reason: String(e.message).slice(0, 120) });
  }
};
