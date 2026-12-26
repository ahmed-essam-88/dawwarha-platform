/* الطلبات: إنشاء، تتبع، لوحة إدارة — تخزين محلي + مزامنة مع الخادم لو متاح */
const PAY = {number:'01203151804', methods:['فودافون كاش','إنستاباي']};
const STATUS = {
  pending:{ar:'بانتظار تأكيد التحويل', cls:'gold'},
  confirmed:{ar:'مؤكد — جاري التجهيز', cls:'mint'},
  delivering:{ar:'في الطريق إليك', cls:'mint'},
  done:{ar:'تم التسليم', cls:'mint'},
  canceled:{ar:'ملغي', cls:'red'}
};
const CART_KEY='dawwarha_cart_v1';

function cart(){ try{ return JSON.parse(localStorage.getItem(CART_KEY)||'[]'); }catch(e){ return []; } }
function setCart(l){ localStorage.setItem(CART_KEY,JSON.stringify(l)); syncCartBadge(); }
function syncCartBadge(){
  const n=cart().reduce((a,i)=>a+i.qty,0);
  document.querySelectorAll('[data-cart-count]').forEach(el=>{ el.textContent=n; el.style.display=n?'inline-flex':'none'; });
}
function orderRef(){
  const d=new Date(), r=Math.floor(Math.random()*9000+1000);
  return `DW-${String(d.getFullYear()).slice(2)}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${r}`;
}
function saveOrder(o){
  const all=JSON.parse(localStorage.getItem('dawwarha_orders_v1')||'[]');
  all.unshift(o); localStorage.setItem('dawwarha_orders_v1',JSON.stringify(all));
  // محاولة إرسال للخادم (لو مربوط بـOdoo) — الفشل مش بيمنع الطلب
  fetch('/api/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)}).catch(()=>{});
  return o;
}
function allOrders(){ try{ return JSON.parse(localStorage.getItem('dawwarha_orders_v1')||'[]'); }catch(e){ return []; } }
function updateOrder(ref,patch){
  const all=allOrders().map(o=>o.ref===ref?{...o,...patch}:o);
  localStorage.setItem('dawwarha_orders_v1',JSON.stringify(all));
}

/* ---------- shop ---------- */
let MATERIALS=[];
async function shopInit(){
  const prices=await (await fetch('assets/data/prices.json')).json();
  MATERIALS=[
    {id:'pet', ar:'بلاستيك PET مفروز', material:'plastic', min:50, note:'عبوات مياه وبيبسي، مغسولة ومضغوطة', src:'plastic'},
    {id:'hdpe', ar:'بلاستيك صلب مخلوط', material:'plastic', min:50, note:'علب منظفات وجراكن', src:'plastic'},
    {id:'card', ar:'كرتون مفرود', material:'paper', min:100, note:'كراتين تغليف مربوطة', src:'paper'},
    {id:'paper', ar:'ورق وجرنال', material:'paper', min:100, note:'جرنال ومجلات جافة', src:'paper'},
    {id:'alu', ar:'ألومنيوم (كانز)', material:'metal', min:25, note:'كانز مضغوط، نظيف', src:'metal'},
    {id:'glass', ar:'زجاج برطمانات', material:'glass', min:50, note:'برطمانات سليمة من غير أغطية', src:'glass'}
  ].map(m=>{
    const items=prices.filter(p=>p.material===m.material);
    const price=items.length?Math.max(...items.map(i=>i.max)):0;
    return {...m, price, unit:'كجم'};
  });
  const grid=document.getElementById('shop-grid');
  if(grid){
    grid.innerHTML=MATERIALS.map(m=>`<div class="card">
      <div style="display:flex;justify-content:space-between;align-items:start;gap:10px">
        <h3 style="margin:0">${m.ar}</h3><span class="tag">حد أدنى ${m.min} كجم</span>
      </div>
      <p class="muted" style="margin:8px 0 10px">${m.note}</p>
      <p style="margin:0 0 12px"><b class="num" style="font-size:1.3rem">${m.price.toFixed(2)}</b> ج.م / كجم</p>
      <div class="form-row" style="align-items:end">
        <div><label>الكمية (كجم)</label><input type="number" min="${m.min}" step="5" value="${m.min}" data-qty="${m.id}"></div>
        <button class="btn btn-primary" data-add="${m.id}">أضف للسلة</button>
      </div>
    </div>`).join('');
    grid.addEventListener('click',e=>{
      const b=e.target.closest('[data-add]'); if(!b) return;
      const id=b.dataset.add, m=MATERIALS.find(x=>x.id===id);
      const qty=parseFloat(document.querySelector(`[data-qty="${id}"]`).value)||m.min;
      if(qty<m.min){ alert('الحد الأدنى '+m.min+' كجم'); return; }
      const c=cart(); const ex=c.find(i=>i.id===id);
      if(ex) ex.qty+=qty; else c.push({id, ar:m.ar, price:m.price, qty});
      setCart(c); renderCart();
    });
  }
  renderCart();
}
function renderCart(){
  const box=document.getElementById('cart'); if(!box) return;
  const c=cart();
  if(!c.length){ box.innerHTML='<p class="muted">السلة فاضية. اختار مادة وكمية من فوق.</p>'; document.getElementById('cart-total').textContent='0'; return; }
  const total=c.reduce((a,i)=>a+i.price*i.qty,0);
  box.innerHTML=c.map(i=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line-soft)">
    <span>${i.ar} <span class="note">× ${i.qty} كجم</span></span>
    <span class="num">${(i.price*i.qty).toFixed(0)} ج.م <button class="chip" data-del="${i.id}" style="margin-inline-start:8px">حذف</button></span>
  </div>`).join('');
  document.getElementById('cart-total').textContent=total.toLocaleString('en-US',{maximumFractionDigits:0});
  box.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',()=>{
    setCart(cart().filter(i=>i.id!==b.dataset.del)); renderCart();
  }));
}

/* ---------- checkout ---------- */
function checkoutInit(){
  const c=cart();
  if(!c.length){ document.getElementById('checkout-empty').style.display='block'; document.getElementById('form').style.display='none'; return; }
  const total=c.reduce((a,i)=>a+i.price*i.qty,0);
  document.getElementById('sum').innerHTML=c.map(i=>`<tr><td>${i.ar}</td><td class="num">${i.qty} كجم</td><td class="num">${(i.price*i.qty).toFixed(0)}</td></tr>`).join('')
    + `<tr><td colspan="2"><b>الإجمالي</b></td><td class="num"><b>${total.toFixed(0)} ج.م</b></td></tr>`;
  document.getElementById('pay-number').textContent=PAY.number;
  document.getElementById('form').addEventListener('submit',e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    const o={
      ref:orderRef(), type:'shop', total,
      items:c, name:f.get('name'), phone:f.get('phone'), address:f.get('address'),
      txn:String(f.get('txn')).trim(), method:f.get('method'),
      status:'pending', created:new Date().toISOString()
    };
    saveOrder(o); setCart([]);
    location.href='orders.html?ref='+o.ref;
  });
}

/* ---------- tracking ---------- */
function trackingInit(){
  const q=new URLSearchParams(location.search).get('ref');
  if(q){ document.getElementById('q').value=q; show(q); }
  document.getElementById('track-form').addEventListener('submit',e=>{
    e.preventDefault(); show(document.getElementById('q').value.trim());
  });
}
function show(ref){
  const o=allOrders().find(x=>x.ref===ref);
  const box=document.getElementById('result');
  if(!o){ box.innerHTML='<div class="card"><p>مفيش طلب بالرقم ده على الجهاز ده. راجع الرقم، أو ابعتلنا الرقم على واتساب.</p></div>'; return; }
  const st=STATUS[o.status]||STATUS.pending;
  box.innerHTML=`<div class="card">
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div><p class="kicker">رقم الطلب</p><h3 class="num" style="margin:4px 0">${o.ref}</h3></div>
      <span class="badge">${st.ar}</span>
    </div>
    <div class="hr" style="margin:16px 0"></div>
    <p class="note" style="margin:0 0 8px">النوع: ${o.type==='shop'?'شراء مواد مفروزة':'طلب استلام منزلي'} · التاريخ: ${new Date(o.created).toLocaleDateString('ar-EG')}</p>
    ${o.type==='shop'?`<table><thead><tr><th>الصنف</th><th>الكمية</th><th>القيمة</th></tr></thead><tbody>
      ${o.items.map(i=>`<tr><td>${i.ar}</td><td class="num">${i.qty} كجم</td><td class="num">${(i.price*i.qty).toFixed(0)}</td></tr>`).join('')}
      <tr><td colspan="2"><b>الإجمالي</b></td><td class="num"><b>${o.total} ج.م</b></td></tr></tbody></table>
      <p class="note" style="margin-top:10px">رقم العملية المسجّل: <b class="num">${o.txn}</b> · طريقة الدفع: ${o.method||'تحويل'} إلى ${PAY.number}</p>`
      :`<p class="note">الحي: ${o.address} · النافذة الزمنية: ${o.window} · الوزن التقديري: ${o.weight} كجم</p>`}
  </div>`;
}

/* ---------- admin ---------- */
let SERVER_ORDERS=[];
let SERVER_NOTE='';
async function loadServerOrders(pass){
  try{
    const r=await fetch('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pass})});
    if(!r.ok) return false;
    const j=await r.json();
    SERVER_ORDERS=(j.orders||[]).map(o=>({
      ref:String(o.ref||''),
      type:o.type==='pickup'?'pickup':'shop',
      name:o.name||'', phone:o.phone||'', address:o.address||'',
      total:o.total!==''&&o.total!=null?Number(o.total):'', weight:o.total!==''&&o.total!=null?'':Number(o.total||0),
      txn:o.txn||'', status:String(o.status||'pending').trim()||'pending',
      items:[], created:o.time||''
    }));
    SERVER_NOTE=j.note||'';
    return true;
  }catch(e){ return false; }
}
function adminInit(){
  const gate=document.getElementById('gate')||document.getElementById('gate-form'), panel=document.getElementById('panel');
  document.getElementById('gate-form').addEventListener('submit',async e=>{
    e.preventDefault();
    const pass=document.getElementById('pass').value;
    try{
      const r=await fetch('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pass})});
      if(r.ok){
        await loadServerOrders(pass);
        gate.style.display='none'; panel.style.display='block'; sessionStorage.setItem('dw_admin',pass); renderAdmin(); return;
      }
    }catch(err){}
    alert('كلمة المرور غلط أو الخدمة مش متاحة. اللوحة دي بتفتح على السيرفر بكلمة مرور محفوظة في متغيرات البيئة.');
  });
  const saved=sessionStorage.getItem('dw_admin');
  if(saved){ (async()=>{ await loadServerOrders(saved); gate.style.display='none'; panel.style.display='block'; renderAdmin(); })(); }
}
function adminDecide(ref,status){
  updateOrder(ref,{status});
  fetch('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'decide',ref,status,pass:sessionStorage.getItem('dw_admin')})})
    .then(r=>r.json()).then(j=>{ if(!j.ok) alert('اتحدّث محلياً بس، السيرفر رفض: '+(j.error||'')); }).catch(()=>{});
  const i=SERVER_ORDERS.findIndex(o=>o.ref===ref); if(i>-1) SERVER_ORDERS[i].status=status;
  renderAdmin();
}
function renderAdmin(){
  const seen=new Set(SERVER_ORDERS.map(o=>o.ref));
  const all=SERVER_ORDERS.concat(allOrders().filter(o=>!seen.has(o.ref)));
  const noteEl=document.getElementById('a-src');
  if(noteEl) noteEl.textContent=SERVER_ORDERS.length?'المصدر: Google Sheet المركزي — '+SERVER_ORDERS.length+' طلب':(SERVER_NOTE?('الشيت المركزي: '+SERVER_NOTE):'مفيش طلبات على الشيت لسه');
  const t=document.getElementById('a-table');
  if(!all.length){ t.innerHTML='<tr><td colspan="6" class="muted">مفيش طلبات لسه.</td></tr>'; return; }
  t.innerHTML=all.map(o=>`<tr>
    <td class="num">${o.ref}</td>
    <td>${o.type==='shop'?'شراء':'استلام'}</td>
    <td>${o.name||'—'}<div class="note">${o.phone||''}</div></td>
    <td class="num">${o.total?o.total+' ج.م':(o.weight+' كجم')}</td>
    <td class="num">${o.txn||'—'}</td>
    <td>${(STATUS[o.status]||STATUS.pending).ar}
      <div class="chips" style="margin-top:6px">
        <button class="chip" data-ok="${o.ref}">اعتماد</button>
        <button class="chip" data-no="${o.ref}">إلغاء</button>
      </div></td>
  </tr>`).join('');
  t.querySelectorAll('[data-ok]').forEach(b=>b.addEventListener('click',()=>adminDecide(b.dataset.ok,'confirmed')));
  t.querySelectorAll('[data-no]').forEach(b=>b.addEventListener('click',()=>adminDecide(b.dataset.no,'canceled')));
}

/* ---------- pickup ---------- */
function pickupInit(){
  document.getElementById('pickup-form').addEventListener('submit',e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    const o={ref:orderRef(),type:'pickup',name:f.get('name'),phone:f.get('phone'),
      address:f.get('address')+' — '+f.get('area'),window:f.get('window'),weight:f.get('weight'),
      notes:f.get('notes')||'',status:'pending',created:new Date().toISOString()};
    saveOrder(o); location.href='orders.html?ref='+o.ref;
  });
}

document.addEventListener('DOMContentLoaded',()=>{
  syncCartBadge();
  const p=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'') || 'index';
  if(p==='shop'||p==='checkout') shopInit();
  if(p==='checkout') checkoutInit();
  if(p==='orders') trackingInit();
  if(p==='admin') adminInit();
  if(p==='pickup') pickupInit();
});
