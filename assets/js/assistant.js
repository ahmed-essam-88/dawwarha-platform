/* مساعد دوّرها — يجيب من بيانات المنصة نفسها، بدون أي خدمة خارجية */
(function(){
  const AR_NORM = s => (s||'').toString()
    .replace(/[\u064B-\u0652\u0640]/g,'')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[^\u0621-\u064Aa-zA-Z0-9\s]/g,' ')
    .replace(/\s+/g,' ').trim().toLowerCase();

  const MATS = [
    {key:'plastic', words:['بلاستيك','بلاستك','pet'], label:'بلاستيك'},
    {key:'paper',   words:['ورق','كرتون','جرنال','كراتين'], label:'ورق وكرتون'},
    {key:'glass',   words:['زجاج','ازاز','برطمان','برطمانات'], label:'زجاج'},
    {key:'metal',   words:['معدن','حديد','الومنيوم','كانز','نحاس'], label:'معدن'},
    {key:'e-waste', words:['الكترونيات','موبايل','بطاريات','شواحن'], label:'إلكترونيات'}
  ];

  let CENTERS=null, PRICES=null, open=false, busy=false;

  async function load(){
    if(CENTERS && PRICES) return;
    try{ CENTERS = await (await fetch('assets/data/centers.json')).json(); }catch(e){ CENTERS=[]; }
    try{ PRICES = await (await fetch('assets/data/prices.json')).json(); }catch(e){ PRICES=[]; }
  }

  function findGov(q){
    if(!CENTERS) return null;
    const govs=[...new Set(CENTERS.map(c=>c.governorate).filter(Boolean))];
    const nq=AR_NORM(q);
    return govs.find(g=>nq.includes(AR_NORM(g))) || null;
  }
  function findMats(q){
    const nq=AR_NORM(q);
    return MATS.filter(m=>m.words.some(w=>nq.includes(AR_NORM(w))));
  }

  function answerCenters(q){
    const gov=findGov(q), mats=findMats(q);
    let list=(CENTERS||[]).filter(c=>{
      if(gov && c.governorate!==gov) return false;
      if(mats.length && !mats.some(m=>(c.materials||[]).includes(m.key))) return false;
      return true;
    });
    if(!list.length){
      const inGov=(CENTERS||[]).filter(c=>!gov || c.governorate===gov);
      const matsInGov=[...new Set(inGov.flatMap(c=>c.materials||[]))];
      if(gov && inGov.length && mats.length){
        return {text:`في ${gov} عندنا ${inGov.length} مركز، بس ولا واحد منهم مسجّل إنه بيقبل ${mats.map(m=>m.label).join(' و ')} في البيانات الحالية. الأنواع المسجّلة عندهم: ${matsInGov.join('، ')}.\nنصيحة: اتصل بالمركز قبل ما تروح — الأنواع بتتغير.`, links:[['مراكز '+gov,'centers.html'],['حاسبة العائد','calculator.html']]};
      }
      return {text:'مفيش مركز مطابق للفلتر ده في البيانات. جرّب محافظة تانية أو شيل نوع المخلف.', links:[['الخريطة الكاملة','centers.html']]};
    }
    const shown=list.slice(0,3).map((c,i)=>`${i+1}. ${c.name_ar||c.name} — ${(c.address_ar||c.address||'').slice(0,60)}`).join('\n');
    return {
      text:`لقيت ${list.length} مركز${gov?` في ${gov}`:''}${mats.length?` بيقبل ${mats.map(m=>m.label).join(' و ')}`:''}:\n${shown}${list.length>3?'\n…وغيرهم على الخريطة':''}`,
      links:[['افتح الخريطة','centers.html'],['احسب قيمة وزنك','calculator.html']]
    };
  }

  function answerPrice(q){
    const mats=findMats(q);
    let items=(PRICES||[]);
    if(mats.length) items=items.filter(p=>mats.some(m=>p.material===m.key));
    const nq=AR_NORM(q);
    const byName=items.filter(p=>nq.includes(AR_NORM(p.item_ar)));
    if(byName.length) items=byName;
    if(!items.length) return {text:'مش لاقي سعر للصنف ده في القائمة. القائمة فيها 27 صنفاً — افتح الحاسبة وشوف الأنواع المتاحة.', links:[['الحاسبة','calculator.html']]};
    const rows=items.slice(0,4).map(p=>`• ${p.item_ar}: ${p.min}–${p.max} ج.م/كجم (تحديث ${p.updated})`).join('\n');
    return {text:`أسعار مرجعية من قائمتنا (${items.length} صنف مطابق):\n${rows}\nالسعر النهائي بيتحدد في المركز حسب النظافة والفرز والكمية.`, links:[['احسب الإجمالي','calculator.html']]};
  }

  function answerPayment(){
    return {text:'الدفع بتحويل فودافون كاش أو إنستاباي على 01203151804.\nرقم العملية إجباري في الطلب، والطلب يفضل «بانتظار تأكيد التحويل» لحد ما نطابق التحويل يدوياً، وبعدها يتحول «مؤكد».', links:[['سوق المواد','shop.html'],['تتبع طلب','orders.html']]};
  }
  function answerPickup(){
    return {text:'لطلب استلام من البيت: المحافظة والحي، العنوان بالتفصيل، النافذة الزمنية، والوزن التقديري. بيوصلك رقم مرجعي فوراً تتابع بيه الحالة.', links:[['اطلب استلام','pickup.html']]};
  }
  function answerSorting(q){
    const mats=findMats(q);
    const rules={
      plastic:'بلاستيك: يتقبل العبوات الصلبة (PET/HDPE). لا يتقبل الأكياس الرقيقة أو الملطخة. اشطف، شيل الغطا، اضغط.',
      paper:'ورق وكرتون: يتقبل الجرنال والكرتون الجاف. لا يتقبل المبلول أو المناديل. افرد الكرتونة وشيل الشريط.',
      glass:'زجاج: يتقبل البرطمانات السليمة. لا يتقبل الزجاج المكسور المختلط أو المرايا. اشطف وشيل الغطا المعدني.',
      metal:'معدن: يتقبل الكانز وصواني الألومنيوم والأسلاك. لا يتقبل عبوات فيها بقايا كيماوية. اعصر الكانز وافصل النحاس.',
      'e-waste':'إلكترونيات: تتسلم لنقاط تجميع مخصوصة، مش لمكسب الخردة. البطاريات المنفوخة خطر حريق — متحطهاش مع العادي.'
    };
    if(mats.length) return {text:mats.map(m=>rules[m.key]).join('\n\n'), links:[['دليل الفرز كامل','guide.html'],['افحص صورة','classify.html']]};
    return {text:'الفرز الصحيح بيرفع السعر: اشطف، جفّف، افصل الأنواع، واضغط لتقليل الحجم. عندنا دليل لكل نوع بالتفصيل.', links:[['دليل الفرز','guide.html']]};
  }
  function answerAccuracy(){
    return {text:'دقة المصنّف المقاسة 90.62% على 3997 صورة اختبار مستقلة (macro-F1 0.891).\nأقوى الأنواع: ورق 95.4%، زجاج 91.2%. أضعفها: بلاستيك 84.1% ومعدن 88.7% (العلبة مقابل الإزازة).\nولو الثقة أقل من 60% بيقول «مش متأكد» ويقترح تصوير أحسن.', links:[['افحص صورة','classify.html']]};
  }
  function answerImpact(){
    return {text:'الأثر بيتحسب على «المخلفات المسجّلة» مش «المُعاد تدويرها فعلاً». بنستخدم نطاقات تقديرية للانبعاثات المتجنبة لكل كيلو، ومنهجية الصفحة مكتوبة وحدودها واضحة.', links:[['صفحة الأثر','impact.html']]};
  }

  function route(q){
    const nq=AR_NORM(q);
    const has=(...ws)=>ws.some(w=>nq.includes(AR_NORM(w)));
    if(has('سعر','بكام','كام','اسعار','price')) return answerPrice(q);
    if(has('مركز','مراكز','فين','مكان','عنوان','قريب')) return answerCenters(q);
    if(has('ادفع','دفع','تحويل','فودافون','انستاباي','instapay','فيزا')) return answerPayment();
    if(has('استلام','اطلب','مشوار')) return answerPickup();
    if(has('فرز','يتقبل','مقبول','تنضيف','اغسل')) return answerSorting(q);
    if(has('دقه','دقة','accura','موديل','تصنيف')) return answerAccuracy();
    if(has('اثر','بيئه','co2','كربون')) return answerImpact();
    if(findMats(q).length) return answerSorting(q);
    return {general:true, text:'أقدر أساعدك في: أسعار الخردة، أقرب مركز، طريقة الفرز، طلب الاستلام، والدفع. اسألني مثلاً: «مراكز بلاستيك في الإسكندرية» أو «سعر الكرتون كام» أو «إزاي أدفع».', links:[['المصنّف','classify.html'],['الخريطة','centers.html'],['الحاسبة','calculator.html']]};
  }

  const history=[];
  async function generalAnswer(q){
    try{
      const r=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({messages:history.concat([{role:'user',content:q}])})});
      const j=await r.json().catch(function(){ return {}; });
      if(r.ok && j.reply){
        history.push({role:'user',content:q},{role:'assistant',content:j.reply});
        if(history.length>8) history.splice(0, history.length-8);
        return {text:j.reply};
      }
      return {text:(j.message||'المساعد العام مش متاح دلوقتي.')+'\nأقدر أساعدك في: المراكز، الأسعار، الفرز، الاستلام، والدفع.', links:[['الخريطة','centers.html'],['الحاسبة','calculator.html']]};
    }catch(e){
      return {text:'مش قادر أوصل للمساعد العام دلوقتي (مشكلة اتصال). أقدر أساعدك في: المراكز، الأسعار، الفرز، الاستلام، والدفع.', links:[['الخريطة','centers.html'],['الحاسبة','calculator.html']]};
    }
  }

  function el(tag, cls, txt){ const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; }

  function build(){
    const btn=el('button','as-fab'); btn.type='button'; btn.setAttribute('aria-label','مساعد دوّرها');
    btn.innerHTML='<span class="as-fab-ic">؟</span><span class="as-fab-t">مساعد دوّرها</span>';
    const panel=el('div','as-panel'); panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','مساعد دوّرها');
    panel.innerHTML=`
      <div class="as-head"><b>مساعد دوّرها</b><button class="as-x" aria-label="إغلاق">✕</button></div>
      <div class="as-body" id="as-body"></div>
      <div class="as-chips">
        <button data-q="مراكز بلاستيك في الإسكندرية">مراكز بلاستيك</button>
        <button data-q="سعر الكرتون كام">سعر الكرتون</button>
        <button data-q="إزاي أدفع">الدفع</button>
        <button data-q="إزاي أفرز الزجاج">الفرز</button>
      </div>
      <form class="as-form"><input class="as-in" placeholder="اسأل عن الأسعار، المراكز، الفرز، الدفع…" aria-label="سؤالك"><button type="submit" class="as-send" aria-label="إرسال">←</button></form>`;
    document.body.append(btn, panel);

    const body=panel.querySelector('#as-body');
    function add(role, node){
      const wrap=el('div','as-msg as-'+role);
      if(typeof node==='string'){ wrap.textContent=node; } else { wrap.appendChild(node); }
      body.appendChild(wrap); body.scrollTop=body.scrollHeight;
    }
    function reply(a){
      const frag=document.createElement('div');
      const p=document.createElement('div'); p.style.whiteSpace='pre-line'; p.textContent=a.text; frag.appendChild(p);
      if(a.links){
        const row=el('div','as-links');
        a.links.forEach(function(pair){ const l=el('a',null,pair[0]); l.href=pair[1]; row.appendChild(l); });
        frag.appendChild(row);
      }
      add('bot', frag);
    }
    async function ask(q){
      if(busy || !q.trim()) return;
      busy=true; add('user', q); await load();
      const a=route(q);
      if(a && a.general){
        const thinking=el('div','as-msg as-bot','…بفكر');
        body.appendChild(thinking); body.scrollTop=body.scrollHeight;
        const g=await generalAnswer(q);
        thinking.remove(); reply(g); busy=false;
        return;
      }
      setTimeout(function(){ reply(a); busy=false; }, 220);
    }

    btn.addEventListener('click',function(){
      open=!open; panel.classList.toggle('on',open);
      if(open && !body.childElementCount){
        add('bot', 'أهلاً 👋 أنا مساعد دوّرها. اسألني عن أسعار الخردة، أقرب مركز، الفرز، الاستلام، أو الدفع — هجاوب من بيانات المنصة نفسها.');
      }
    });
    panel.querySelector('.as-x').addEventListener('click',function(){ open=false; panel.classList.remove('on'); });
    panel.querySelector('.as-form').addEventListener('submit',function(e){
      e.preventDefault();
      const inp=panel.querySelector('.as-in'); const v=inp.value; inp.value=''; ask(v);
    });
    panel.querySelectorAll('.as-chips [data-q]').forEach(function(b){ b.addEventListener('click',function(){ ask(b.dataset.q); }); });
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
