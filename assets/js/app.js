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
  const page = location.pathname.split('/').pop() || 'index.html';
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
        ${NAV.map(([h,t])=>`<a href="${h}" ${h===page?'aria-current="page"':''}>${t}</a>`).join('')}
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

/* hero particle field: recycled dust forming a slow vortex */
function field(){
  const c=document.getElementById('field'); if(!c) return;
  const ctx=c.getContext('2d'); let w,h,pts=[],raf;
  const DPR=Math.min(devicePixelRatio||1,2);
  function size(){
    w=c.clientWidth; h=c.clientHeight;
    c.width=w*DPR; c.height=h*DPR; ctx.setTransform(DPR,0,0,DPR,0,0);
    const n=Math.min(150, Math.round(w*h/12000));
    pts=Array.from({length:n},()=>({
      a:Math.random()*Math.PI*2, r:Math.random()*Math.min(w,h)*.55+30,
      s:.0009+Math.random()*.0022, z:.3+Math.random()*.9, o:.15+Math.random()*.5
    }));
  }
  function draw(){
    ctx.clearRect(0,0,w,h);
    const cx=w*.68, cy=h*.5;
    pts.forEach(p=>{
      p.a+=p.s;
      const x=cx+Math.cos(p.a)*p.r*(1+.12*Math.sin(p.a*3));
      const y=cy+Math.sin(p.a)*p.r*.55;
      ctx.beginPath();
      ctx.fillStyle=`rgba(24,227,164,${p.o})`;
      ctx.arc(x,y,p.z*1.6,0,7);
      ctx.fill();
    });
    ctx.strokeStyle='rgba(24,227,164,.08)'; ctx.lineWidth=1;
    for(let i=0;i<3;i++){
      ctx.beginPath();
      ctx.ellipse(cx,cy,Math.min(w,h)*.28+i*46,Math.min(w,h)*.16+i*26,0,0,7);
      ctx.stroke();
    }
    raf=requestAnimationFrame(draw);
  }
  size(); draw();
  addEventListener('resize',()=>{cancelAnimationFrame(raf); size(); draw();});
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

addEventListener('DOMContentLoaded',()=>{
  injectLayout(); reveal(); counters(); tilt(); marquee();
  if(document.getElementById('field')) field();
});
