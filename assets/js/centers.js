/* خريطة المراكز — 130 مركزاً من بيانات موثّقة */
const MAT_AR = {plastic:'بلاستيك', paper:'ورق وكرتون', glass:'زجاج', metal:'معدن', 'e-waste':'إلكترونيات', other:'أخرى'};
let CENTERS=[], map=null, markers=[], myPos=null;

function haversine(a,b){
  const R=6371, dLat=(b[0]-a[0])*Math.PI/180, dLon=(b[1]-a[1])*Math.PI/180;
  const s=Math.sin(dLat/2)**2 + Math.cos(a[0]*Math.PI/180)*Math.cos(b[0]*Math.PI/180)*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(s));
}

function centerCard(c){
  const mats=(c.materials||[]).map(m=>`<span class="tag">${MAT_AR[m]||m}</span>`).join(' ');
  const dist = myPos ? `<span class="tag num">${haversine(myPos,[c.lat,c.lon]).toFixed(1)} كم</span>` : '';
  return `<div class="card" style="padding:16px 18px">
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:start">
      <b style="font-weight:500">${c.name_ar||c.name}</b>${dist}
    </div>
    <p class="note" style="margin:6px 0 8px">${c.address_ar||c.address||''}</p>
    <div class="chips">${mats}</div>
    <div class="btn-row" style="margin-top:12px">
      <a class="btn btn-ghost" style="padding:8px 14px;font-size:.82rem" target="_blank" rel="noopener"
         href="https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}">الاتجاهات</a>
      <a class="btn btn-ghost" style="padding:8px 14px;font-size:.82rem" href="calculator.html">احسب القيمة</a>
    </div>
  </div>`;
}

function apply(){
  const gov=document.getElementById('f-gov').value;
  const mat=document.querySelector('#f-mat .chip.on')?.dataset.m;
  const q=document.getElementById('f-q').value.trim();
  let list=CENTERS.filter(c=>{
    if(gov && c.governorate!==gov) return false;
    if(mat && !(c.materials||[]).includes(mat)) return false;
    if(q && !((c.name_ar||'')+(c.address_ar||'')+(c.governorate||'')).includes(q)) return false;
    return true;
  });
  if(myPos) list=list.sort((a,b)=>haversine(myPos,[a.lat,a.lon])-haversine(myPos,[b.lat,b.lon]));
  document.getElementById('count').textContent=list.length;
  document.getElementById('list').innerHTML=list.slice(0,60).map(centerCard).join('') ||
    '<p class="muted">مفيش نتائج بالفلاتر دي — جرّب محافظة تانية أو شيل فلتر النوع.</p>';
  markers.forEach(m=>map.removeLayer(m)); markers=[];
  list.slice(0,300).forEach(c=>{
    const m=L.circleMarker([c.lat,c.lon],{radius:6,color:'#18e3a4',weight:2,fillColor:'#18e3a4',fillOpacity:.45})
      .addTo(map).bindPopup(`<b>${c.name_ar||c.name}</b><br><span style="font-size:.8rem">${c.address_ar||''}</span>`);
    markers.push(m);
  });
}

document.addEventListener('DOMContentLoaded', async ()=>{
  CENTERS=await (await fetch('assets/data/centers.json')).json();
  const govs=[...new Set(CENTERS.map(c=>c.governorate).filter(Boolean))].sort();
  document.getElementById('f-gov').innerHTML='<option value="">كل المحافظات ('+govs.length+')</option>'
    + govs.map(g=>`<option value="${g}">${g}</option>`).join('');
  map=L.map('map',{scrollWheelZoom:false}).setView([26.8,30.8],6);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(map);
  document.getElementById('f-gov').addEventListener('change',apply);
  document.getElementById('f-q').addEventListener('input',apply);
  document.querySelectorAll('#f-mat .chip').forEach(ch=>ch.addEventListener('click',()=>{
    document.querySelectorAll('#f-mat .chip').forEach(x=>x.classList.remove('on'));
    ch.classList.add('on'); apply();
  }));
  document.getElementById('near').addEventListener('click',()=>{
    if(!navigator.geolocation){ alert('جهازك مش بيدعم تحديد الموقع'); return; }
    navigator.geolocation.getCurrentPosition(p=>{
      myPos=[p.coords.latitude,p.coords.longitude];
      map.setView(myPos,11); L.circleMarker(myPos,{radius:8,color:'#ffc861',fillColor:'#ffc861',fillOpacity:.9}).addTo(map).bindPopup('إنت هنا');
      apply();
    },()=>alert('مش قادرين نحدد مكانك — اختار محافظتك من القائمة.'));
  });
  const qs=new URLSearchParams(location.search).get('m');
  if(qs){ const chip=document.querySelector(`#f-mat .chip[data-m="${qs}"]`); if(chip){chip.classList.add('on');} }
  apply();
});
