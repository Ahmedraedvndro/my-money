import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-700.css';
import './style.css';
import { firestoreStore } from './store/firestore.js';
import { initAuth, displayName } from './auth.js';
import { initInstall } from './install.js';
import { T } from './strings.js';
import { COLORS, EMOJIS, STARTER, catIcon, catColor, guessIcon } from './look.js';
import { captureLink, newKey, readItem } from './capture.js';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const thisMonth=()=>today().slice(0,7);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const num=v=>{const n=parseFloat(String(v??'').replace(/[, ]/g,''));return isFinite(n)?Math.round(n*100)/100:0};
const r2=n=>Math.round(n*100)/100;
const fmt=n=>r2(n).toLocaleString('en-US',{maximumFractionDigits:2})+' EGP';
const niceDate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})};
const fmtN=n=>r2(n).toLocaleString('en-US',{maximumFractionDigits:2});

const S={cats:{},tx:{},bills:{},merch:{},settings:{},inbox:{}};
const loaded={cats:false,tx:false,bills:false,merch:false,settings:false,inbox:false};
let store=null;

/* ---------- storage ---------- */
async function put(c,id,v){try{await store.set(c,id,v)}catch(e){note('That change could not be saved. Try again.')}}
async function drop(c,id){try{await store.del(c,id)}catch(e){note('That change could not be saved. Try again.')}}

function note(t){$('#noteT').textContent=t;$('#note').style.display=t?'block':'none'}

/* ---------- derived ---------- */
const catIds=()=>Object.keys(S.cats).sort((a,b)=>(S.cats[a].order||0)-(S.cats[b].order||0));
const catName=id=>S.cats[id]?.name||'Removed category';
const ico=id=>S.cats[id]?catIcon(S.cats[id]):'❔';
const colOf=id=>catColor(S.cats[id],Math.max(0,catIds().indexOf(id)));
const tint=id=>S.cats[id]?`--tint:var(--t-${colOf(id)})`:'';
function calc(){
  const bal={},spent={},m=thisMonth();let spentM=0,incM=0;
  catIds().forEach(k=>{bal[k]=0;spent[k]=0});
  for(const t of Object.values(S.tx)){
    const inM=(t.date||'').startsWith(m);
    if(t.kind==='pay'){bal[t.cat]=(bal[t.cat]||0)-t.amt;if(inM){spent[t.cat]=(spent[t.cat]||0)+t.amt;spentM+=t.amt}}
    else if(t.kind==='inc'){for(const [k,v] of Object.entries(t.alloc||{}))bal[k]=(bal[k]||0)+v;if(inM)incM+=t.amt}
    else if(t.kind==='move'){bal[t.cat]=(bal[t.cat]||0)-t.amt;bal[t.to]=(bal[t.to]||0)+t.amt}
  }
  return{bal,spent,spentM,incM};
}
const usedCats=()=>{const u=new Set();for(const t of Object.values(S.tx)){u.add(t.cat);u.add(t.to);Object.keys(t.alloc||{}).forEach(k=>u.add(k))}for(const b of Object.values(S.bills))u.add(b.cat);return u};

/* ---------- render ---------- */
let catSig='';
function render(){
  const ready=loaded.cats&&loaded.tx&&loaded.bills;
  const {bal,spent,spentM,incM}=calc();
  const ids=catIds();
  $('#total').textContent=fmt(ids.reduce((s,k)=>s+bal[k],0));
  $('#spentM').textContent=fmt(spentM);
  $('#incM').textContent=fmt(incM);

  // home
  if(!ready){$('#catList').innerHTML='<p class="hint">Loading your money…</p>';$('#homeActs').style.display='none'}
  else if(!ids.length){
    $('#homeActs').style.display='none';
    $('#catList').innerHTML=`<div class="empty"><div class="emrow" aria-hidden="true">${STARTER.map(c=>`<span style="--tint:var(--t-${c.color})">${c.icon}</span>`).join('')}</div><p><b>Make your own categories.</b> Name them however you like (for example Dorus, School, Car, Gym). Each one holds money for one purpose, and payments come out of it.</p><div class="acts" style="margin:0"><button id="ownB" class="dark">Create my categories</button><button id="seedB">Start with a basic set</button></div><p class="hint" style="margin-top:12px">Basic set: ${STARTER.map(c=>c.name).join(', ')}. You can rename or remove any of them.</p></div>`;
  }else{
    $('#homeActs').style.display='flex';
    $('#catList').innerHTML=ids.map(k=>{
      const b=bal[k],s=spent[k]||0,tot=s+Math.max(b,0),pct=b<0?100:tot?Math.round(s/tot*100):0;
      return `<button class="env${b<0?' neg':''}" data-pay="${esc(k)}" style="${tint(k)}" aria-label="${esc(S.cats[k].name)}: ${esc(fmt(b))} ${b<0?'overspent':'left'}"><span class="em" aria-hidden="true">${ico(k)}</span><b>${esc(S.cats[k].name)}</b><span class="v">${esc(fmtN(b))}<small> EGP</small></span><span class="bar"><i style="width:${pct}%"></i></span><small>${b<0?'Overspent · ':''}${esc(fmtN(s))} spent this month</small></button>`;
    }).join('');
  }

  // chips & selects when categories change
  const sig=ids.map(k=>[k,S.cats[k].name,ico(k),colOf(k)].join(':')).join('|')+'#'+pickOpen;
  const opts=ids.map(k=>`<option value="${esc(k)}">${ico(k)} ${esc(S.cats[k].name)}</option>`).join('');
  if(sig!==catSig){
    catSig=sig;
    ['#mvFrom','#mvTo','#billCat'].forEach(s=>{const el=$(s),v=el.value;el.innerHTML=opts;if(S.cats[v])el.value=v});
    const f=$('#fCat'),fv=f.value;f.innerHTML='<option value="">All categories</option>'+opts;if(S.cats[fv])f.value=fv;
    const vals={};document.querySelectorAll('#allocList input').forEach(i=>vals[i.dataset.k]=i.value);
    $('#allocList').innerHTML=ids.length?ids.map(k=>`<label class="arow"><span class="em sm" style="${tint(k)}" aria-hidden="true">${ico(k)}</span><span>${esc(S.cats[k].name)}<small id="ab-${esc(k)}"></small></span><input inputmode="decimal" placeholder="0" data-k="${esc(k)}" value="${esc(vals[k]||'')}" autocomplete="off"></label>`).join(''):'<p class="hint">Make categories on Home first.</p>';
    renderCatEdit();
  }
  ids.forEach(k=>{const e=document.getElementById('ab-'+k);if(e)e.textContent='Now '+fmt(bal[k])});
  const cur=document.querySelector('input[name=pc]:checked')?.value||pre;
  $('#payCats').innerHTML=ids.length?ids.map(k=>`<label class="chip" style="${tint(k)}"><input type="radio" name="pc" value="${esc(k)}"${k===cur?' checked':''}><span><i aria-hidden="true">${ico(k)}</i><span>${esc(S.cats[k].name)}<small>${esc(fmt(bal[k]))}</small></span></span></label>`).join(''):'<p class="hint">Make categories on Home first.</p>';
  payHint();remCalc();renderBills(bal);renderHistory();renderInbox();renderCap();autoFile();
  const used=usedCats();document.querySelectorAll('#catEdit [data-del]').forEach(b=>b.disabled=used.has(b.dataset.del));
}
let pre='';

function payHint(){
  const k=document.querySelector('input[name=pc]:checked')?.value,a=num($('#payAmt').value),h=$('#payHint');
  if(!k||!a){h.textContent='';h.className='hint';return}
  const left=calc().bal[k]-a;
  h.textContent=left<0?`This takes ${catName(k)} below zero (${fmt(left)}). You can move money in later.`:`${catName(k)} will have ${fmt(left)} left.`;
  h.className='hint'+(left<0?' warn':'');
}
function allocSum(){let s=0;document.querySelectorAll('#allocList input').forEach(i=>s+=num(i.value));return r2(s)}
function remCalc(){
  const rem=r2(num($('#incAmt').value)-allocSum());
  $('#remT').textContent=rem<0?`Split is ${fmt(-rem)} more than the amount`:`Left to split: ${fmt(rem)}`;
  $('#remT').className=rem<0?'warn':'';
  $('#incSave').disabled=!(num($('#incAmt').value)>0&&rem===0&&catIds().length);
}

function billPaid(id){const m=thisMonth();return Object.entries(S.tx).find(([,t])=>t.bill===id&&(t.date||'').startsWith(m))}
function renderBills(bal){
  const list=Object.entries(S.bills).sort((a,b)=>a[1].day-b[1].day);
  const d=new Date().getDate();let due=0,cnt=0;
  $('#billList').innerHTML=list.length?list.map(([id,b])=>{
    const paid=billPaid(id);if(!paid){due+=b.amt;cnt++}
    const late=!paid&&b.day<d;
    const tag=paid?'<span class="tag">Paid this month</span>':late?`<span class="tag late">Overdue · day ${b.day}</span>`:`<span class="tag">Due day ${b.day}</span>`;
    return `<div class="bill"><span class="em sm" style="${tint(b.cat)}" aria-hidden="true">${ico(b.cat)}</span><div><h3>${esc(b.name)}</h3><div class="sub">${esc(fmt(b.amt))} from ${esc(catName(b.cat))}</div><div style="margin-top:4px">${tag}</div></div><div class="btns">${paid?`<button data-unpay="${esc(paid[0])}">Undo</button>`:`<button data-paybill="${esc(id)}" class="dark">Mark paid</button>`}<button data-delbill="${esc(id)}" aria-label="Delete ${esc(b.name)}">Delete</button></div></div>`;
  }).join(''):'<p class="hint">No bills yet. Add the ones you pay every month, like rent, internet or your phone.</p>';
  $('#billSum').textContent=list.length?(cnt?`${cnt} still to pay this month · ${fmt(due)}`:'All bills paid this month.'):'';
}

let openTx='',pickOpen='';
function renderHistory(){
  const fc=$('#fCat').value,fm=$('#fMon').value||thisMonth();
  const rows=Object.entries(S.tx).filter(([,t])=>(t.date||'').startsWith(fm)&&(!fc||t.cat===fc||t.to===fc||(t.alloc&&t.alloc[fc]!=null))).sort((a,b)=>(b[1].date+b[1].ts).localeCompare(a[1].date+a[1].ts));
  let out=0,inn=0,html='',last='';
  for(const [id,t] of rows){
    if(t.date!==last){html+=`<div class="day">${esc(niceDate(t.date))}</div>`;last=t.date}
    let title,sub,amt,cls,em,st;
    if(t.kind==='pay'){out+=t.amt;title=t.note||'Payment';sub=catName(t.cat);amt='−'+fmt(t.amt);cls='out';em=ico(t.cat);st=tint(t.cat)}
    else if(t.kind==='inc'){const a=fc?t.alloc[fc]:t.amt;inn+=a;title=t.note||'Income';sub=fc?`Part of ${fmt(t.amt)}`:Object.entries(t.alloc||{}).map(([k,v])=>catName(k)+' '+fmt(v)).join(' · ');amt='+'+fmt(a);cls='in';em='💵';st='--tint:var(--t-mint)'}
    else{title=t.note||'Moved money';sub=catName(t.cat)+' → '+catName(t.to);amt=fmt(t.amt);cls='mv';em='⇄';st='--tint:var(--soft)'}
    html+=`<button class="tx" data-tx="${esc(id)}" aria-expanded="${openTx===id}"><span class="em sm" style="${st}" aria-hidden="true">${em}</span><span><b>${esc(title)}</b><div class="sub">${esc(sub)}</div></span><span class="amt ${cls}">${esc(amt)}</span>${openTx===id?`<span class="txdel"><span role="button" tabindex="0" class="delx" data-deltx="${esc(id)}">Delete this entry</span></span>`:''}</button>`;
  }
  $('#txList').innerHTML=html||'<p class="hint">Nothing recorded for this month yet.</p>';
  $('#hSums').innerHTML=`<span>Spent ${esc(fmt(out))}</span><span style="color:var(--gd)">In ${esc(fmt(inn))}</span>`;
}

function renderCatEdit(){
  const ids=catIds(),used=usedCats();
  $('#catEdit').innerHTML=ids.map(k=>`<div class="crow"><button type="button" class="em pick" data-pick="${esc(k)}" style="${tint(k)}" aria-expanded="${pickOpen===k}" aria-label="Change emoji and color of ${esc(S.cats[k].name)}">${ico(k)}</button><input value="${esc(S.cats[k].name)}" data-ren="${esc(k)}" maxlength="40" aria-label="Category name"><button data-del="${esc(k)}"${used.has(k)?' disabled title="Has entries"':''}>Remove</button></div>`+(pickOpen===k?`<div class="picker"><div class="emgrid">${EMOJIS.map(e=>`<button type="button" data-emo="${e}" aria-pressed="${ico(k)===e}">${e}</button>`).join('')}</div><div class="swatches">${COLORS.map(c=>`<button type="button" data-col="${c}" style="--tint:var(--t-${c})" aria-label="${c}" aria-pressed="${colOf(k)===c}"></button>`).join('')}</div></div>`:'')).join('')||'<p class="hint">No categories yet.</p>';
}

/* ---------- toast ---------- */
let tTimer,undoFn=null;
function toast(t,undo){$('#toastT').textContent=t;undoFn=undo||null;$('#toastU').style.display=undo?'block':'none';$('#toast').classList.add('on');clearTimeout(tTimer);tTimer=setTimeout(()=>$('#toast').classList.remove('on'),6000)}
$('#toastU').addEventListener('click',()=>{if(undoFn)undoFn();undoFn=null;$('#toast').classList.remove('on')});

/* ---------- routing ---------- */
const VIEWS=['home','pay','income','move','bills','history'];
function route(){
  const h=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'home',v=(h==='income'||h==='move')?'pay':h,sub=h==='income'?'in':h==='move'?'mv':'out';
  $('#payF').hidden=sub!=='out';$('#incF').hidden=sub!=='in';$('#moveF').hidden=sub!=='mv';
  [['#segOut','out'],['#segIn','in'],['#segMv','mv']].forEach(([s,k])=>{$(s).classList.toggle('on',sub===k);$(s).setAttribute('aria-selected',sub===k)});
  if(sub==='mv'){const ids=catIds();if(ids.length>1&&$('#mvTo').value===$('#mvFrom').value)$('#mvTo').value=ids[1];mvHint()}
  document.body.dataset.view=v;
  if(v!=='pay')pendingIx=null;
  document.querySelectorAll('.sheet.on').forEach(x=>x.classList.remove('on'));
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));
  document.querySelectorAll('nav a').forEach(a=>{a.classList.toggle('on',a.dataset.v===v);a.toggleAttribute('aria-current',a.dataset.v===v)});
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

/* ---------- events ---------- */
$('#payDate').value=today();$('#incDate').value=today();$('#fMon').value=thisMonth();

$('#catList').addEventListener('click',async e=>{
  if(e.target.id==='seedB'){STARTER.forEach((c,i)=>put('cats',uid()+i,{...c,order:Date.now()+i}));return}
  if(e.target.id==='ownB'){openSheet('catS');setTimeout(()=>$('#catNew').focus(),50);return}
  const b=e.target.closest('[data-pay]');if(b){pre=b.dataset.pay;const r=document.querySelector(`input[name=pc][value="${CSS.escape(pre)}"]`);if(r)r.checked=true;location.hash='pay';setTimeout(()=>$('#payAmt').focus(),60)}
});
$('#payCats').addEventListener('change',()=>{pre=document.querySelector('input[name=pc]:checked')?.value||'';payHint()});
$('#payAmt').addEventListener('input',payHint);
$('#payF').addEventListener('submit',e=>{
  e.preventDefault();
  const k=document.querySelector('input[name=pc]:checked')?.value,a=num($('#payAmt').value);
  if(!k){$('#payHint').textContent='Pick a category first.';$('#payHint').className='hint warn';return}
  if(!(a>0)){$('#payHint').textContent='Enter an amount above zero.';$('#payHint').className='hint warn';$('#payAmt').focus();return}
  const id=uid(),t={kind:'pay',cat:k,amt:a,note:$('#payNote').value.trim(),date:$('#payDate').value||today(),ts:new Date().toISOString()};
  put('tx',id,t);
  $('#payAmt').value='';$('#payNote').value='';$('#payDate').value=today();payHint();
  doneIx('out');
  toast(`Paid ${fmt(a)} from ${catName(k)}`,()=>drop('tx',id));
});

$('#incAmt').addEventListener('input',remCalc);
$('#allocList').addEventListener('input',remCalc);
$('#evenB').addEventListener('click',()=>{
  const ins=[...document.querySelectorAll('#allocList input')];if(!ins.length)return;
  const rem=r2(num($('#incAmt').value)-allocSum());if(rem<=0)return;
  const each=Math.floor(rem/ins.length*100)/100;let extra=r2(rem-each*ins.length);
  ins.forEach((i,n)=>{i.value=r2(num(i.value)+each+(n===0?extra:0))||''});remCalc();
});
$('#incF').addEventListener('submit',e=>{
  e.preventDefault();remCalc();if($('#incSave').disabled)return;
  const alloc={};document.querySelectorAll('#allocList input').forEach(i=>{const v=num(i.value);if(v)alloc[i.dataset.k]=v});
  const a=num($('#incAmt').value),id=uid();
  put('tx',id,{kind:'inc',amt:a,alloc,note:$('#incNote').value.trim(),date:$('#incDate').value||today(),ts:new Date().toISOString()});
  $('#incAmt').value='';$('#incNote').value='';$('#incDate').value=today();document.querySelectorAll('#allocList input').forEach(i=>i.value='');remCalc();
  doneIx('in');
  toast(`Added ${fmt(a)}`,()=>drop('tx',id));
});

$('#billF').addEventListener('submit',e=>{
  e.preventDefault();
  const name=$('#billName').value.trim(),amt=num($('#billAmt').value),day=Math.round(num($('#billDay').value)),cat=$('#billCat').value;
  if(!name||!(amt>0)||!(day>=1&&day<=31)||!cat){toast('Fill in name, amount, a due day from 1 to 31, and a category.');return}
  put('bills',uid(),{name,amt,day,cat});
  $('#billName').value='';$('#billAmt').value='';$('#billDay').value='';$('#billAdd').open=false;
  toast(`Added ${name}`);
});
$('#billList').addEventListener('click',e=>{
  const p=e.target.closest('[data-paybill]'),u=e.target.closest('[data-unpay]'),d=e.target.closest('[data-delbill]');
  if(p){const b=S.bills[p.dataset.paybill];if(!b)return;const id=uid();put('tx',id,{kind:'pay',cat:b.cat,amt:b.amt,note:b.name+' (bill)',bill:p.dataset.paybill,date:today(),ts:new Date().toISOString()});toast(`Paid ${b.name}`,()=>drop('tx',id))}
  if(u){const t=S.tx[u.dataset.unpay];drop('tx',u.dataset.unpay);toast('Marked unpaid',()=>t&&put('tx',u.dataset.unpay,t))}
  if(d){const id=d.dataset.delbill,b=S.bills[id];drop('bills',id);toast(`Deleted ${b?.name||'bill'}`,()=>b&&put('bills',id,b))}
});

$('#fCat').addEventListener('change',renderHistory);$('#fMon').addEventListener('change',renderHistory);
function delTx(id){const t=S.tx[id];if(!t)return;openTx='';drop('tx',id);toast('Entry deleted',()=>put('tx',id,t))}
$('#txList').addEventListener('click',e=>{
  const x=e.target.closest('[data-deltx]');if(x){e.stopPropagation();delTx(x.dataset.deltx);return}
  const b=e.target.closest('[data-tx]');if(b){openTx=openTx===b.dataset.tx?'':b.dataset.tx;renderHistory()}
});
$('#txList').addEventListener('keydown',e=>{const x=e.target.closest('[data-deltx]');if(x&&(e.key==='Enter'||e.key===' ')){e.preventDefault();delTx(x.dataset.deltx)}});

function openSheet(id){$('#'+id).classList.add('on')}
document.querySelectorAll('.sheet').forEach(s=>s.addEventListener('click',e=>{if(e.target===s||e.target.closest('[data-close]'))s.classList.remove('on')}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.sheet.on').forEach(s=>s.classList.remove('on'))});
$('#openMove').addEventListener('click',()=>{location.hash='move'});
function mvHint(){
  const f=$('#mvFrom').value,t=$('#mvTo').value,a=num($('#mvAmt').value),h=$('#mvHint');
  if(!f||!t){h.textContent=catIds().length<2?'You need at least two categories to move money.':'';h.className='hint';return}
  if(f===t){h.textContent='Pick two different categories.';h.className='hint warn';return}
  const b=calc().bal,left=b[f]-a;
  h.textContent=`${catName(f)}: ${fmt(b[f])} → ${fmt(left)}   ·   ${catName(t)}: ${fmt(b[t])} → ${fmt(b[t]+a)}`;
  h.className='hint'+(left<0?' warn':'');
}
['#mvFrom','#mvTo','#mvAmt'].forEach(s=>$(s).addEventListener('input',mvHint));
$('#openCats').addEventListener('click',()=>openSheet('catS'));
$('#avatar').addEventListener('click',()=>openSheet('accS'));
$('#moveF').addEventListener('submit',e=>{
  e.preventDefault();const f=$('#mvFrom').value,t=$('#mvTo').value,a=num($('#mvAmt').value);
  if(!f||!t||f===t||!(a>0)){toast('Pick two different categories and an amount.');return}
  const id=uid();put('tx',id,{kind:'move',cat:f,to:t,amt:a,note:$('#mvNote').value.trim(),date:today(),ts:new Date().toISOString()});
  $('#mvAmt').value='';$('#mvNote').value='';toast(`Moved ${fmt(a)} to ${catName(t)}`,()=>drop('tx',id));
});
$('#catF').addEventListener('submit',e=>{
  e.preventDefault();const n=$('#catNew').value.trim();if(!n)return;
  const max=Math.max(0,...Object.values(S.cats).map(c=>c.order||0));
  put('cats',uid(),{name:n,order:max+1,icon:guessIcon(n),color:COLORS[Object.keys(S.cats).length%COLORS.length]});$('#catNew').value='';
});
$('#catEdit').addEventListener('change',e=>{const i=e.target.closest('[data-ren]');if(!i)return;const n=i.value.trim();const c=S.cats[i.dataset.ren];if(n&&c&&n!==c.name)put('cats',i.dataset.ren,{...c,name:n})});
$('#catEdit').addEventListener('click',e=>{
  const pk=e.target.closest('[data-pick]');if(pk){pickOpen=pickOpen===pk.dataset.pick?'':pk.dataset.pick;catSig='';render();return}
  const em=e.target.closest('[data-emo]'),co=e.target.closest('[data-col]');
  if((em||co)&&S.cats[pickOpen]){const c=S.cats[pickOpen];put('cats',pickOpen,{...c,icon:catIcon(c),color:colOf(pickOpen),...(em?{icon:em.dataset.emo}:{color:co.dataset.col})});return}
});
$('#catEdit').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b||b.disabled)return;const id=b.dataset.del,c=S.cats[id];drop('cats',id);toast(`Removed ${c?.name||'category'}`,()=>c&&put('cats',id,c))});

/* ---------- automatic payments from bank SMS ---------- */
const tpl=(s,o)=>s.replace(/\{(\w+)\}/g,(_,k)=>o[k]??'');
let me='',pendingIx=null;   // pendingIx: {id, dir} a message being added by hand / split
const handled=new Set();    // messages already filed or thrown away on this device
const restore=(id,it)=>put('inbox',id,{...it,hold:true}); // back to "To sort", never auto-filed again
function payFrom(r,cat){return{kind:'pay',cat,amt:r.amt,note:r.merchant||T.bankPayment,date:r.date||today(),ts:new Date().toISOString()}}

// Throw away one-time codes; file payments at shops we already know.
function autoFile(){
  if(!(loaded.cats&&loaded.tx&&loaded.merch&&loaded.inbox))return;
  const done=[];
  for(const [id,it] of Object.entries(S.inbox)){
    if(handled.has(id))continue;
    const r=readItem(it);
    if(r.otp){handled.add(id);drop('inbox',id);continue}
    if(S.tx['sms-'+id]){handled.add(id);drop('inbox',id);continue} // filed on another phone
    if(it.hold||!r.usable||r.dir!=='out'||!r.key)continue;
    const m=S.merch[r.key];if(!m||!S.cats[m.cat])continue;
    handled.add(id);
    const t=payFrom(r,m.cat);put('tx','sms-'+id,t);drop('inbox',id);done.push([id,it,t]);
  }
  if(done.length===1){const [id,it,t]=done[0];toast(tpl(T.autoOne,{amt:fmt(t.amt),shop:t.note,cat:catName(t.cat)}),()=>{drop('tx','sms-'+id);restore(id,it)})}
  else if(done.length>1)toast(tpl(T.autoMany,{n:done.length}),()=>done.forEach(([id,it])=>{drop('tx','sms-'+id);restore(id,it)}));
}

function renderInbox(){
  const ids=catIds();
  const list=Object.entries(S.inbox).filter(([id,it])=>it.hold||!handled.has(id))
    .map(([id,it])=>[id,it,readItem(it)]).filter(([,,r])=>!r.otp)
    .sort((a,b)=>(b[1].at?.seconds||0)-(a[1].at?.seconds||0));
  $('#inbox').hidden=!list.length;
  if(!list.length)return;
  $('#inboxH').textContent=`${T.toSort} (${list.length})`;$('#inboxHint').textContent=T.toSortHint;
  $('#inboxList').innerHTML=list.map(([id,it,r])=>{
    let head,body;
    if(r.usable&&r.dir==='out'){
      head=fmt(r.amt)+(r.merchant?' · '+r.merchant:'');
      body=ids.length?`<div class="ixcats">${ids.map(k=>`<button type="button" data-ixcat="${esc(k)}" style="${tint(k)}"><span aria-hidden="true">${ico(k)}</span>${esc(S.cats[k].name)}</button>`).join('')}</div>`:'<p class="hint">Make categories first.</p>';
    }else if(r.usable){
      head='+'+fmt(r.amt)+(r.merchant?' · '+r.merchant:'');
      body=`<button type="button" class="dark" data-ixin>${esc(T.splitIn)}</button>`;
    }else{
      head=r.amt>0&&r.cur&&r.cur!=='EGP'?tpl(T.foreign,{cur:r.cur}):T.unreadable;
      body=`<button type="button" data-ixhand>${esc(T.addByHand)}</button>`;
    }
    return `<div class="ibx" data-ix="${esc(id)}"><div class="ixtop"><span class="em sm" aria-hidden="true">${r.usable&&r.dir==='in'?'💵':'🧾'}</span><div><b>${esc(head)}</b><small>${esc(r.date?niceDate(r.date):'')}</small></div><button type="button" class="ixno" data-ixno aria-label="${esc(T.notPayment)}" title="${esc(T.notPayment)}">✕</button></div>${body}<details><summary>${esc(T.showMessage)}</summary><p>${esc(it.text)}</p></details></div>`;
  }).join('');
}

$('#inboxList').addEventListener('click',e=>{
  const row=e.target.closest('[data-ix]');if(!row)return;
  const id=row.dataset.ix,it=S.inbox[id];if(!it)return;
  const r=readItem(it);
  const c=e.target.closest('[data-ixcat]');
  if(c){
    const cat=c.dataset.ixcat,t=payFrom(r,cat),prev=r.key?S.merch[r.key]:null;
    handled.add(id);put('tx','sms-'+id,t);drop('inbox',id);
    if(r.key)put('merch',r.key,{name:r.merchant,cat});
    toast(tpl(T.filed,{amt:fmt(t.amt),cat:catName(cat),shop:r.merchant||T.bankPayment}),()=>{
      drop('tx','sms-'+id);restore(id,it);
      if(r.key){if(prev)put('merch',r.key,prev);else drop('merch',r.key)}
    });
    return;
  }
  if(e.target.closest('[data-ixno]')){handled.add(id);drop('inbox',id);toast(T.notPayment,()=>restore(id,it));return}
  if(e.target.closest('[data-ixin]')){
    location.hash='income';pendingIx={id,dir:'in'};
    $('#incAmt').value=r.amt;$('#incNote').value=r.merchant||T.bankIncome;$('#incDate').value=r.date||today();remCalc();
    return;
  }
  if(e.target.closest('[data-ixhand]')){
    location.hash='pay';pendingIx={id,dir:'out'};
    $('#payNote').value=r.merchant||'';$('#payDate').value=r.date||today();setTimeout(()=>$('#payAmt').focus(),60);
  }
});
// The message was added by hand or split: it is done.
function doneIx(dir){if(pendingIx&&pendingIx.dir===dir){handled.add(pendingIx.id);drop('inbox',pendingIx.id)}pendingIx=null}

function renderCap(){
  const key=S.settings.capture?.key,on=!!key;
  $('#capH').textContent=T.capTitle;$('#capState').textContent=on?T.capOn:T.capOff;
  if($('#capBtns').dataset.on===String(on))return;
  $('#capBtns').dataset.on=String(on);
  $('#capBtns').innerHTML=on
    ?`<button type="button" class="dark" data-cap="link">${T.capCopyLink}</button><button type="button" class="dark" data-cap="key">${T.capCopyKey}</button><button type="button" data-cap="new">${T.capNewKey}</button><button type="button" data-cap="off">${T.capTurnOff}</button>`
    :`<button type="button" class="dark" data-cap="on">${T.capTurnOn}</button>`;
}
async function copy(text){try{await navigator.clipboard.writeText(text);toast(T.capCopied)}catch(e){window.prompt(T.capCopied,text)}}
$('#capBtns').addEventListener('click',e=>{
  const b=e.target.closest('[data-cap]');if(!b||!me)return;
  const a=b.dataset.cap,key=S.settings.capture?.key;
  if(a==='on')put('settings','capture',{key:newKey()});
  else if(a==='off')drop('settings','capture');
  else if(a==='new'){put('settings','capture',{key:newKey()});toast(T.capNewKeyDone)}
  else if(a==='link')copy(captureLink(me));
  else if(a==='key'&&key)copy(key);
});

/* ---------- start ---------- */
route();render();
let slow=null;
function start(s){
  store=s;
  slow=setTimeout(()=>{if(!(loaded.cats&&loaded.tx&&loaded.bills))note('Still loading your data…')},10000);
  ['cats','tx','bills'].forEach(c=>store.sub(c,o=>{S[c]=o;loaded[c]=true;if(loaded.cats&&loaded.tx&&loaded.bills){clearTimeout(slow);if($('#noteT').textContent==='Still loading your data…')note('')}render()}));
  ['merch','settings','inbox'].forEach(c=>store.sub(c,o=>{S[c]=o;loaded[c]=true;render()}));
}
let started=false;
initInstall();
initAuth({
  onIn(user){
    const n=displayName(user),h=new Date().getHours();
    $('#who').textContent=n;
    $('#greet').textContent=h<12?T.morning:h<18?T.afternoon:T.evening;
    $('#avatar').textContent=$('#accAv').textContent=(n.trim()[0]||'?').toUpperCase();
    $('#accH').textContent=n;$('#accEmail').textContent=user.email||'';
    me=user.uid;
    if(!started){started=true;start(firestoreStore(user.uid,()=>note('Could not reach your saved data. Check your connection and reopen the app.')))}
  },
  // Signed out after using the app: reload so no one's money stays on screen.
  onOut(){if(started)location.reload()}
});
