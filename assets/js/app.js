/* دوّرها — shared behaviour: layout, motion, hero field */
const NAV = [
  ['index.html','الرئيسية'],
  ['classify.html','المصنّف'],
  ['centers.html','المراكز'],
  ['calculator.html','الحاسبة'],
  ['shop.html','المتجر'],
  ['impact.html','الأثر'],
  ['about.html','المشروع'],
];
const SITE = {
  name:'دوّرها',
  owner:'احمد عصام محمد توفيق حسن',
  phone:'01203151804',
  wallet:'01000000000'
};

function injectLayout(){
  const page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/,'') || 'index';
  const nav = document.createElement('header');
  nav.className = 'nav';
  nav.innerHTML = `
    <div class="nav-in">
      <a class="brand" href="index.html" aria-label="دوّرها">
        <span class="mark"><svg viewBox="0 0 24 24" fill="none" stroke="#04120d" stroke-width="2.4" stroke-linecap="round">
          <path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/></svg></span>
        <span>دوّرها</span>
      </a>
      <nav class="nav-links">
        ${NAV.map(([h,t])=>`<a href="${h}" ${h.replace(/\.html$/,'')===page?'aria-current="page"':''}>${t}</a>`).join('')}
      </nav>
      <a class="nav-cta" href="classify.html">افحص حاجتك <span aria-hidden="true">←</span></a>
      <button class="burger" aria-label="القائمة" aria-expanded="false">☰</button>
    </div>`;
  const foot = document.createElement('footer');
  foot.innerHTML = `
    <div class="wrap">
      <div class="foot-grid">
        <div>
          <a class="brand" href="index.html"><span class="mark"><svg viewBox="0 0 24 24" fill="none" stroke="#04120d" stroke-width="2.4" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/></svg></span><span>دوّرها</span></a>
          <p class="muted" style="margin-top:14px;max-width:34ch">منصة مصرية تربط البيت بأقرب مركز شراء مخلفات، وتعلّم الفرز، وتحوّل «الزبالة» إلى فلوس في جيب صاحبها.</p>
          <p class="sig">تطوير <b>${SITE.owner}</b></p>
        </div>
        <div><h4>المنصة</h4>
          <a href="classify.html">المصنّف الذكي</a><a href="guide.html">دليل الفرز</a>
          <a href="centers.html">خريطة المراكز</a><a href="calculator.html">حاسبة العائد</a></div>
        <div><h4>الخدمة</h4>
          <a href="pickup.html">طلب استلام</a><a href="shop.html">المتجر البيئي</a>
          <a href="orders.html">تتبع الطلب</a><a href="admin.html">لوحة الإدارة</a></div>
        <div><h4>المشروع</h4>
          <a href="impact.html">الأثر والاستدامة</a><a href="about.html">عن المشروع</a>
          <a href="about.html#team">الفريق</a><a href="about.html#docs">التوثيق</a></div>
      </div>
      <div class="foot-bottom">
        <span>© <span class="num">2026</span> دوّرها — مشروع هاكثون «ملتقى صنّاع المستقبل الرقمي»</span>
        <span>الدفع عبر فودافون كاش / إنستاباي إلى <b class="num">${SITE.phone}</b></span>
      </div>
    </div>`;
  document.body.prepend(nav);
  document.body.append(foot);

  const burger = nav.querySelector('.burger');
  burger.addEventListener('click', ()=>{
    nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', nav.classList.contains('open'));
  });
  let last=0;
  addEventListener('scroll', ()=>{
    const y = scrollY;
    nav.classList.toggle('hide', y>last && y>420 && !nav.classList.contains('open'));
    last=y;
  }, {passive:true});
}

function reveal(){
  const io = new IntersectionObserver((es)=>{
    es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target);} });
  },{threshold:.12, rootMargin:'0px 0px -60px'});
  document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
}

function counters(){
  const io = new IntersectionObserver((es)=>{
    es.forEach(e=>{
      if(!e.isIntersecting) return;
      const el=e.target, target=parseFloat(el.dataset.count), dec=(el.dataset.dec|0);
      let t0=null; const dur=1400;
      const step=(ts)=>{
        if(!t0) t0=ts;
        const p=Math.min((ts-t0)/dur,1);
        const v=target*(1-Math.pow(1-p,3));
        el.textContent=v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});
        if(p<1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step); io.unobserve(el);
    });
  },{threshold:.6});
  document.querySelectorAll('[data-count]').forEach(el=>io.observe(el));
}

function tilt(){
  document.querySelectorAll('.card').forEach(card=>{
    card.addEventListener('pointermove',(ev)=>{
      const r=card.getBoundingClientRect();
      card.style.setProperty('--mx',(ev.clientX-r.left)+'px');
      card.style.setProperty('--my',(ev.clientY-r.top)+'px');
    });
  });
  document.querySelectorAll('[data-tilt]').forEach(el=>{
    el.addEventListener('pointermove',(ev)=>{
      const r=el.getBoundingClientRect();
      const rx=((ev.clientY-r.top)/r.height-.5)*-9;
      const ry=((ev.clientX-r.left)/r.width-.5)*9;
      el.style.transform=`perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    el.addEventListener('pointerleave',()=>{ el.style.transform=''; });
  });
}

/* hero field: 3D particle torus (recycling loop) projected on canvas */
function field(){
  const c=document.getElementById('field'); if(!c) return;
  const ctx=c.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR=Math.min(devicePixelRatio||1,2);
  let w=0,h=0,pts=[],raf=null,t=0;

  function build(){
    w=c.clientWidth; h=c.clientHeight;
    c.width=w*DPR; c.height=h*DPR; ctx.setTransform(DPR,0,0,DPR,0,0);
    const N = w<620 ? 150 : 460;
    pts=[];
    for(let i=0;i<N;i++){
      const u=Math.random()*Math.PI*2, v=Math.random()*Math.PI*2;
      const R=1 + (Math.random()*0.12-0.06);
      pts.push({u,v,R, hue: Math.random()<0.12?1:0, sp:0.15+Math.random()*0.35});
    }
  }

  function frame(){
    t+=0.006;
    ctx.clearRect(0,0,w,h);
    const cx=w*(w<620?0.5:0.7), cy=h*(w<620?0.72:0.5);
    const scale=Math.min(w,h)*(w<620?0.26:0.28);
    const rotX=0.52+Math.sin(t*0.6)*0.08, rotY=t*0.9;

    // soft core
    const g=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*1.5);
    g.addColorStop(0,'rgba(24,227,164,.20)');
    g.addColorStop(.45,'rgba(24,227,164,.05)');
    g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,cy,scale*1.5,0,7); ctx.fill();

    const proj=[];
    for(const p of pts){
      const a=p.u + t*p.sp*2, b=p.v + t*p.sp;
      const r=p.R*0.62; // tube radius
      const x0=Math.cos(a)*(1+r*Math.cos(b));
      const y0=Math.sin(a)*(1+r*Math.cos(b));
      const z0=r*Math.sin(b);
      // rotate Y
      let x1=x0*Math.cos(rotY)-z0*Math.sin(rotY);
      let z1=x0*Math.sin(rotY)+z0*Math.cos(rotY);
      // rotate X
      let y1=y0*Math.cos(rotX)-z1*Math.sin(rotX);
      let z2=y0*Math.sin(rotX)+z1*Math.cos(rotX);
      const persp=2.2/(2.2+z2*0.8);
      proj.push({x:cx+x1*scale*persp, y:cy+y1*scale*persp, z:z2, s:persp, gold:p.hue});
    }
    proj.sort((a,b)=>a.z-b.z);
    for(const q of proj){
      const dim = w<620 ? 0.55 : 1;
      const alpha=Math.max(.05, Math.min(.85, (1.6-q.z)/2.6)) * (0.35+0.65*q.s) * dim;
      ctx.fillStyle = q.gold ? `rgba(255,200,97,${alpha*0.85})` : `rgba(24,227,164,${alpha})`;
      const rad=Math.max(.6, 2.1*q.s);
      ctx.beginPath(); ctx.arc(q.x,q.y,rad,0,7); ctx.fill();
    }
    if(!reduce) raf=requestAnimationFrame(frame);
  }

  build(); frame();
  addEventListener('resize',()=>{ cancelAnimationFrame(raf); build(); if(reduce) frame(); });
}

async function marquee(){
  const src=document.querySelector('.marquee-track[data-src]');
  if(src){
    try{
      const prices=await (await fetch('assets/data/prices.json')).json();
      src.innerHTML = prices.map(p=>`<span><b>${p.item_ar}</b> ${p.min}–${p.max} ج.م</span>`).join('')
        + '<span>الأسعار مرجعية بتاريخ تحديثها، ومصدر كل سعر مذكور في صفحة الحاسبة</span>';
    }catch(e){}
  }
  document.querySelectorAll('.marquee-track').forEach(t=>{ t.innerHTML+=t.innerHTML; });
}

function money(n){ return Number(n).toLocaleString('en-US',{maximumFractionDigits:0}) + ' ج.م'; }

/* ---------- orders (local store + optional API) ---------- */
const Store = {
  key:'dawwarha_orders_v1',
  all(){ try{ return JSON.parse(localStorage.getItem(this.key)||'[]'); }catch(e){ return []; } },
  save(list){ localStorage.setItem(this.key, JSON.stringify(list)); },
  add(o){ const l=this.all(); l.unshift(o); this.save(l); return o; },
  find(ref){ return this.all().find(o=>o.ref===ref); },
  update(ref, patch){ const l=this.all().map(o=>o.ref===ref?{...o,...patch}:o); this.save(l); }
};
function newRef(){
  const d=new Date();
  const n=Math.floor(Math.random()*9000+1000);
  return `DW-${d.getFullYear().toString().slice(2)}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${n}`;
}


async function liveCard(){
  const set=(k,v)=>{ const el=document.querySelector(`[data-live="${k}"]`); if(el) el.textContent=v; };
  try{
    const c=await (await fetch('assets/data/centers.json')).json();
    set('centers', c.length);
    set('govs', new Set(c.map(x=>x.governorate).filter(Boolean)).size);
  }catch(e){}
  try{
    const p=await (await fetch('assets/data/prices.json')).json();
    set('prices', p.length);
    const upd=p.map(x=>x.updated).filter(Boolean).sort().pop();
    if(upd) set('updated', upd);
  }catch(e){}
}

addEventListener('DOMContentLoaded',()=>{
  injectLayout(); reveal(); counters(); tilt(); marquee();
  if(document.getElementById('field')) field();
  if(document.querySelector('[data-live]')) liveCard();
});
