/* حاسبة العائد — 27 سعراً موثّقاً */
let PRICES=[];
function rowFor(p){
  return `<tr data-item="${p.item_ar}">
    <td>${p.item_ar}<div class="note">${p.material}</div></td>
    <td class="num">${p.min}–${p.max}</td>
    <td><input type="number" min="0" step="0.5" value="0" inputmode="decimal" aria-label="وزن ${p.item_ar} بالكيلو"></td>
    <td class="num out">0</td>
  </tr>`;
}
function recalc(){
  let total=0;
  document.querySelectorAll('tbody tr[data-item]').forEach(tr=>{
    const p=PRICES.find(x=>x.item_ar===tr.dataset.item);
    const w=parseFloat(tr.querySelector('input').value)||0;
    const v=w*((p.min+p.max)/2);
    tr.querySelector('.out').textContent=v.toFixed(0);
    total+=v;
  });
  document.getElementById('total').textContent=total.toLocaleString('en-US',{maximumFractionDigits:0});
  document.getElementById('total-max').textContent=document.querySelectorAll('tbody tr[data-item]').length? (total*1.12).toFixed(0):'0';
}
document.addEventListener('DOMContentLoaded', async ()=>{
  PRICES=await (await fetch('assets/data/prices.json')).json();
  document.getElementById('rows').innerHTML=PRICES.map(rowFor).join('');
  document.getElementById('rows').addEventListener('input',recalc);
  const upd=[...new Set(PRICES.map(p=>p.updated))].sort().pop();
  document.getElementById('updated').textContent=upd||'';
  document.getElementById('src-count').textContent=PRICES.length;
  recalc();
});
