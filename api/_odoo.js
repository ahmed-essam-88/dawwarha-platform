// Odoo JSON-RPC helper — المفاتيح على السيرفر فقط، مش في المتصفح
const URL_ = process.env.ODOO_URL || '';
const DB = process.env.ODOO_DB || '';
const USER = process.env.ODOO_USER || '';
const KEY = process.env.ODOO_KEY || '';

async function rpc(service, method, args) {
  const res = await fetch(`${URL_}/jsonrpc`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { service, method, args } }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.data?.message || 'odoo error');
  return json.result;
}

async function uid() {
  if (!URL_ || !DB || !USER || !KEY) throw new Error('odoo not configured');
  return rpc('common', 'authenticate', [DB, USER, KEY, {}]);
}

module.exports = { rpc, uid, ready: () => Boolean(URL_ && DB && USER && KEY), DB, USER, KEY };
