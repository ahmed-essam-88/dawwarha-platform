/* المصنّف الذكي — ONNX Runtime Web, يعمل بالكامل داخل المتصفح */
const LABELS = {
  cardboard:{ar:'كرتون', material:'paper', tip:'افرد الكرتونة وصوّرها من فوق على أرضية غامقة.'},
  glass:{ar:'زجاج', material:'glass', tip:'حط الإزازة على سطح غامق وصوّرها بالإضاءة الجانبية.'},
  metal:{ar:'معدن', material:'metal', tip:'العلبة المعدنية بتتشابه مع الزجاج — قرّب الكاميرا وخلي الخلفية بسيطة.'},
  paper:{ar:'ورق', material:'paper', tip:'ورقة واحدة مفرودة أفضل من كومة ورق.'},
  plastic:{ar:'بلاستيك', material:'plastic', tip:'خلي العبوة كاملة في الكادر ومتلمعش الفلاش على البلاستيك الشفاف.'},
  trash:{ar:'غير قابل للتدوير', material:'other', tip:'لو الحاجة مش من الأنواع الخمسة، اختار النوع الصح من تحت.'}
};
const THRESHOLD = 0.60;

let session=null, prices=[], lastTop=null;

async function loadPrices(){
  try{ prices = await (await fetch('assets/data/prices.json')).json(); }catch(e){ prices=[]; }
}

async function loadModel(){
  const status=document.getElementById('model-status');
  try{
    ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.0/dist/';
    status.textContent='بيحمّل الموديل (6.1 ميجا)…';
    session = await ort.InferenceSession.create('assets/models/recyclenet-small.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    status.textContent='الموديل جاهز — الصورة مش بتترفع لأي سيرفر.';
    status.classList.add('ok');
  }catch(e){
    status.textContent='الموديل مش اتحمّل على الجهاز ده. جرّب تحديث الصفحة أو متصفح تاني (Chrome مثلاً).';
    status.classList.add('err');
    console.error(e);
  }
}

function preprocess(img){
  const c=document.createElement('canvas'); c.width=224; c.height=224;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  // centre-crop to square then resize
  const s=Math.min(img.width,img.height);
  ctx.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,224,224);
  const d=ctx.getImageData(0,0,224,224).data;
  const mean=[0.485,0.456,0.406], std=[0.229,0.224,0.225];
  const out=new Float32Array(3*224*224);
  for(let y=0;y<224;y++){
    for(let x=0;x<224;x++){
      const i=(y*224+x)*4;
      for(let k=0;k<3;k++){
        out[k*224*224 + y*224 + x] = ((d[i+k]/255)-mean[k])/std[k];
      }
    }
  }
  return new ort.Tensor('float32', out, [1,3,224,224]);
}

function priceFor(material){
  const items=prices.filter(p=>p.material===material);
  if(!items.length) return null;
  const min=Math.min(...items.map(i=>i.min)), max=Math.max(...items.map(i=>i.max));
  return {min,max,items};
}

async function classify(img){
  if(!session){ document.getElementById('model-status').textContent='الموديل لسه بيحمّل… استنى ثانية وجرّب.'; return; }
  const t=preprocess(img);
  const out=await session.run({image:t});
  const logits=Array.from(out.logits.data);
  const m=Math.max(...logits);
  const ex=logits.map(v=>Math.exp(v-m));
  const sum=ex.reduce((a,b)=>a+b,0);
  const probs=ex.map(v=>v/sum);
  render(probs);
}

function render(probs){
  const ranked=probs.map((p,i)=>({p,i})).sort((a,b)=>b.p-a.p);
  const top=ranked[0], second=ranked[1];
  const key=Object.keys(LABELS)[top.i];
  lastTop=key;
  const sure = top.p>=THRESHOLD;
  const box=document.getElementById('verdict');
  const pct=(top.p*100).toFixed(0);
  const info=LABELS[key];
  const price=priceFor(info.material);
  const priceLine = price ? `السعر المرجعي: <b class="num">${price.min}–${price.max} ج.م</b> للكيلو (${price.items.length} صنف مسجّل تحت ${info.ar})`
                          : 'النوع ده مش داخل قائمة أسعار الشراء.';
  box.style.display='block';
  box.innerHTML = sure
    ? `<span class="badge">قراءة واثقة ${pct}%</span>
       <h3 style="margin:14px 0 6px">النوع: ${info.ar}</h3>
       <p class="muted" style="margin:0 0 10px">${priceLine}</p>
       <p class="note">الثقة ${pct}% — التالي في الترتيب: ${LABELS[Object.keys(LABELS)[second.i]].ar} (${(second.p*100).toFixed(0)}%).</p>
       <div class="btn-row" style="margin-top:14px">
         <a class="btn btn-primary" href="calculator.html?m=${info.material}">احسب قيمة وزنك</a>
         <a class="btn btn-ghost" href="centers.html?m=${info.material}">مراكز بتشتري ${info.ar}</a>
       </div>`
    : `<span class="badge" style="background:rgba(255,200,97,.12);border-color:rgba(255,200,97,.35);color:var(--gold)">مش متأكد (${pct}%)</span>
       <h3 style="margin:14px 0 6px">الأقرب: ${info.ar} — لكن الثقة أقل من ${(THRESHOLD*100).toFixed(0)}%</h3>
       <p class="muted" style="margin:0 0 8px">${info.tip}</p>
       <p class="note">التطبيق بيفضّل يقولك «مش متأكد» بدل ما يخمّن غلط. صوّر تاني من زاوية تانية، أو اختار النوع بنفسك من تحت.</p>`;
  document.querySelectorAll('#bars .rbar b').forEach((bar,i)=>{
    const p=probs[i]; bar.style.width=(p*100).toFixed(1)+'%';
    bar.parentElement.parentElement.querySelector('.tag').textContent=(p*100).toFixed(0)+'%';
  });
}

function initBars(){
  const bars=document.getElementById('bars');
  bars.innerHTML=Object.entries(LABELS).map(([k,v])=>
    `<div class="rbar"><span>${v.ar}</span><i><b></b></i><span class="tag">0%</span></div>`).join('');
}

document.addEventListener('DOMContentLoaded',async ()=>{
  initBars(); loadPrices(); loadModel();
  const input=document.getElementById('file');
  const preview=document.getElementById('preview');
  input.addEventListener('change', async ()=>{
    const f=input.files&&input.files[0]; if(!f) return;
    const url=URL.createObjectURL(f);
    const img=new Image();
    img.onload=async ()=>{
      preview.src=url; preview.style.display='block';
      document.getElementById('preview-wrap').classList.add('has');
      await classify(img);
    };
    img.src=url;
  });
  document.getElementById('manual').addEventListener('change',(e)=>{
    const v=e.target.value; if(!v) return;
    const probs=Object.keys(LABELS).map(k=>k===v?1:0);
    render(probs);
    document.getElementById('verdict').insertAdjacentHTML('beforeend',
      `<p class="note" style="margin-top:12px">تم اختيار النوع يدوياً — التصحيح ده هو اللي بيبني نسخة أحسن بعدين.</p>`);
  });
});
