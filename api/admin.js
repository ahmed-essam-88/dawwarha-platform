const HOOK = process.env.ORDERS_WEBHOOK || '';
const TOKEN = process.env.ORDERS_TOKEN || '';

const HEAD = ['time', 'ref', 'type', 'name', 'phone', 'address', 'total', 'txn', 'items', 'status'];

async function readSheet() {
  const r = await fetch(`${HOOK}?token=${encodeURIComponent(TOKEN)}`, { cache: 'no-store' });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'sheet_read_failed');
  const rows = (j.rows || []).slice(1); // أول صف عناوين
  return rows.filter(r0 => r0 && r0[1]).map(r0 => {
    const o = {};
    HEAD.forEach((k, i) => { o[k] = r0[i] === undefined ? '' : r0[i]; });
    o.ref = String(o.ref);
    o.total = o.total === '' ? '' : Number(o.total);
    o.time = String(o.time);
    return o;
  }).reverse();
}

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const body = req.body || {};
  const expected = process.env.ADMIN_PASS || '';
  if (!expected) return res.status(500).json({ ok: false, error: 'admin_not_configured' });
  if (String(body.pass || '').trim() !== String(expected).trim()) return res.status(401).json({ ok: false, error: 'bad_pass' });

  // اعتماد أو إلغاء طلب من لوحة الإدارة
  if (body.action === 'decide') {
    const ref = String(body.ref || '');
    const status = body.status === 'confirmed' ? 'confirmed' : 'canceled';
    if (!/^DW-\d{6}-\d{4}$/.test(ref)) return res.status(400).json({ ok: false, error: 'bad_ref' });
    if (!HOOK) return res.status(200).json({ ok: false, error: 'no-store' });
    try {
      const r = await fetch(HOOK, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: TOKEN, action: 'decide', ref, status }),
      });
      const j = await r.json();
      return res.status(200).json({ ok: !!j.ok, ref, status, updated: !!j.updated });
    } catch (e) {
      return res.status(200).json({ ok: false, error: String(e.message).slice(0, 80) });
    }
  }

  // القائمة الافتراضية: الطلبات من الشيت المركزي
  if (!HOOK) return res.status(200).json({ ok: true, orders: [], note: 'no-store-configured' });
  try {
    const orders = await readSheet();
    return res.status(200).json({ ok: true, orders, source: 'sheet' });
  } catch (e) {
    return res.status(200).json({ ok: true, orders: [], note: String(e.message).slice(0, 80) });
  }
};
