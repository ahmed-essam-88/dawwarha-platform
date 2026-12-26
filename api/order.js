const { rpc, uid, ready, DB, KEY } = require('./_odoo');

const HOOK = process.env.ORDERS_WEBHOOK || '';
const TOKEN = process.env.ORDERS_TOKEN || '';

// يبعت الطلب لـ Apps Script (Google Sheet) — التخزين المركزي
async function toSheet(order) {
  const r = await fetch(HOOK, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...order, token: TOKEN }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error('sheet_' + (j.error || r.status));
  return true;
}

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

  const clean = {
    ref: o.ref,
    type: o.type,
    name: String(o.name || '').slice(0, 80),
    phone: String(o.phone || '').slice(0, 20),
    address: String(o.address || '').slice(0, 160),
    total: o.total != null ? Number(o.total) : '',
    weight: o.weight != null ? Number(o.weight) : '',
    txn: String(o.txn || '').slice(0, 32),
    method: String(o.method || '').slice(0, 20),
    status: 'pending',
    items: Array.isArray(o.items) ? o.items.slice(0, 20).map(i => ({ ar: String(i.ar || '').slice(0, 40), qty: Number(i.qty) || 0 })) : [],
  };

  if (HOOK) {
    try {
      await toSheet(clean);
      return res.status(200).json({ ok: true, stored: true, store: 'sheet' });
    } catch (e) {
      // لو الشيت وقع، منضيّعش الطلب: نحاول Odoo، ونقول للسيرفر إن فيه مشكلة
      if (ready()) {
        try { await odooFallback(clean); return res.status(200).json({ ok: true, stored: true, store: 'odoo' }); } catch (_) {}
      }
      return res.status(200).json({ ok: true, stored: false, reason: String(e.message).slice(0, 80) });
    }
  }
  if (ready()) {
    try { await odooFallback(clean); return res.status(200).json({ ok: true, stored: true, store: 'odoo' }); }
    catch (e) { return res.status(200).json({ ok: true, stored: false, reason: String(e.message).slice(0, 80) }); }
  }
  return res.status(200).json({ ok: true, stored: false, reason: 'no-store-configured' });
};

async function odooFallback(o) {
  const u = await uid();
  return rpc('object', 'execute_kw', [DB, u, KEY, 'crm.lead', 'create', [{
    name: `طلب ${o.ref} — ${o.type === 'shop' ? 'شراء مواد' : 'استلام منزلي'}`,
    contact_name: o.name || '',
    phone: o.phone || '',
    description: [
      `المرجع: ${o.ref}`,
      o.type === 'shop' ? `الإجمالي: ${o.total} ج.م` : `الوزن: ${o.weight} كجم`,
      o.txn ? `رقم العملية: ${o.txn}` : '',
      o.address ? `العنوان: ${o.address}` : '',
      o.items.length ? 'الأصناف: ' + o.items.map(i => `${i.ar} ${i.qty}كجم`).join('، ') : '',
    ].filter(Boolean).join('\n'),
    type: 'lead',
  }]]);
}
