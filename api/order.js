const { rpc, uid, ready, DB, USER, KEY } = require('./_odoo');

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const o = req.body || {};
  // تحقق من الشكل قبل أي حفظ: مرجع، نوع، هاتف مصري، وحد أقصى للحجم
  const okRef = typeof o.ref === 'string' && /^DW-\d{6}-\d{4}$/.test(o.ref);
  const okType = o.type === 'shop' || o.type === 'pickup';
  const okPhone = typeof o.phone === 'string' && /^01[0-9]{9}$/.test(o.phone);
  const tooBig = JSON.stringify(o).length > 8000;
  if (!okRef || !okType) return res.status(400).json({ error: 'bad_order' });
  if (o.phone && !okPhone) return res.status(400).json({ error: 'bad_phone' });
  if (tooBig) return res.status(413).json({ error: 'payload_too_large' });
  if (o.txn && !/^[A-Za-z0-9\-]{4,32}$/.test(String(o.txn))) return res.status(400).json({ error: 'bad_txn' });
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
