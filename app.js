'use strict';
const $ = id => document.getElementById(id);
const labels = ['Abysmal','Very bad','Bad','Slept alright','Good','Great sleep','9+ hrs'];
const colors = ['#a82e3d','#ef666d','#f5a35e','#f1d66b','#a4d78a','#54c78a','#eabf56'];
const oldLabels = ['Terrible','Very poor','Poor','Not great','Fair','Okay','Good','Very good','Great','Excellent'];
const oldColors = ['#ef7777','#f28b76','#f3a176','#f5b875','#f0cb79','#e1dc82','#bedb86','#9ad6a0','#76d09b','#56c88b'];
const key = 'sleep-rating-v1';
const dayKey = (d = new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const pretty = k => new Date(k+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
function validDate(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(new Date(k+'T12:00:00')) && dayKey(new Date(k+'T12:00:00'))===k; }
function normalize(raw) {
  if (!raw || typeof raw!=='object' || Array.isArray(raw)) throw Error('Invalid backup');
  const result = {};
  for (const [k,v] of Object.entries(raw)) {
    if (!validDate(k)) throw Error('Invalid date in backup');
    const e = typeof v==='number'?{score:v,notes:'',scale:10}:v;
    if (!e || typeof e!=='object' || Array.isArray(e)) throw Error('Invalid entry');
    const scale = e.scale===7?7:10;
    if (e.score!=null && (!Number.isInteger(e.score)||e.score<1||e.score>scale)) throw Error('Invalid score');
    const notes = typeof e.notes==='string'?e.notes:'';
    if (e.score!=null||notes.trim()) result[k]={score:e.score??undefined,notes,scale};
  }
  return result;
}
let entries={}, storageOK=true;
try { entries=normalize(JSON.parse(localStorage.getItem(key)||'{}')); } catch { storageOK=false; }
function persist(next) { try { localStorage.setItem(key,JSON.stringify(next)); entries=next; storageOK=true; return true; } catch { storageOK=false; return false; } }
function setEntry(k,e) { const next={...entries}; if(e.score||e.notes.trim()) next[k]=e; else delete next[k]; return persist(next); }
let active=dayKey(), selected=active, month=new Date(); month=new Date(month.getFullYear(),month.getMonth(),1);
let editing=null, editScale=7, view='today';
const color=e=>(e.scale===7?colors:oldColors)[e.score-1];
const meaning=e=>(e.scale===7?labels:oldLabels)[e.score-1];
for(let n=7;n>=1;n--){ const b=document.createElement('button'); b.type='button'; b.className='score'; b.dataset.score=n; b.style.setProperty('--rating',colors[n-1]); b.setAttribute('aria-label',n+' · '+labels[n-1]); b.innerHTML='<b>'+n+'</b><span>'+labels[n-1]+'</span><span class="check" aria-hidden="true">✓</span>'; b.onclick=()=>{syncDate(); const ok=setEntry(active,{score:n,notes:entries[active]?.notes||'',scale:7}); renderToday(); if(!ok) $('status').textContent='Could not save. Please try again.';}; $('scores').append(b); }
function renderToday(){const e=entries[active];$('date').textContent=pretty(active);$('date').dateTime=active; for(const b of $('scores').children)b.setAttribute('aria-pressed',String(e?.scale===7&&Number(b.dataset.score)===e.score)); const value=e?.notes||''; if($('notes').value!==value)$('notes').value=value; $('status').textContent=!storageOK?'Storage unavailable. Changes may not be retained.':e?.score?'Saved · '+e.score+'/'+e.scale:e?.notes?'Notes saved':'';}
$('notes').addEventListener('input',()=>{const e=entries[active]; const ok=setEntry(active,{score:e?.score,notes:$('notes').value,scale:e?.scale||7}); if(ok)renderToday();else $('status').textContent='Could not save notes. Please try again.';});
function syncDate(){const now=dayKey();if(now!==active){active=now;renderToday();if(view==='calendar')renderCalendar();}}
function closeEdit(){editing=null;$('editor').hidden=true;$('editStatus').textContent='';}
function choose(k){closeEdit();selected=k;$('calendarStatus').textContent='';renderCalendar();}
function renderCalendar(){const y=month.getFullYear(),m=month.getMonth();$('month').textContent=month.toLocaleDateString('en-GB',{month:'long',year:'numeric'});$('days').replaceChildren();for(let i=0;i<(new Date(y,m,1).getDay()+6)%7;i++)$('days').append(document.createElement('span'));const monthly=[];for(let n=1;n<=new Date(y,m+1,0).getDate();n++){const k=dayKey(new Date(y,m,n)),e=entries[k],b=document.createElement('button');b.className='day'+(e?.score?' rated':'')+(e?.scale===7&&e.score===1?' dark':'')+(k===active?' current':'');b.type='button';b.setAttribute('aria-pressed',String(k===selected));b.setAttribute('aria-label',pretty(k)+(e?.score?', score '+e.score+' out of '+e.scale:', no score'));if(e?.score){b.style.setProperty('--rating',color(e));monthly.push(e);}const date=document.createElement('span');date.textContent=n;const score=document.createElement('b');score.textContent=e?.score?(e.scale===10?e.score+'/10':e.score):e?.notes?'·':'';b.append(date,score);b.onclick=()=>choose(k);$('days').append(b);}const e=entries[selected];$('selectedDate').textContent=pretty(selected);$('selectedScore').textContent=e?.score?e.score+'/'+e.scale+' · '+meaning(e):'No score recorded';$('selectedScore').style.color=e?.score?(e.scale===7&&e.score===1?'#ef8290':color(e)):'#a6b5cc';$('selectedNotes').textContent=e?.notes||'No notes.';$('edit').hidden=selected>active||!!editing;$('edit').textContent=e?'Edit entry':'Add entry';const newScores=monthly.filter(e=>e.scale===7);const oldScores=monthly.filter(e=>e.scale===10);const avg=a=>(a.reduce((sum,e)=>sum+e.score,0)/a.length).toFixed(1);$('stats').textContent=monthly.length?monthly.length+' rated nights'+(newScores.length?' · Average '+avg(newScores)+'/7':'')+(oldScores.length?' · Previous scale '+avg(oldScores)+'/10':''):'No rated nights this month.';}
function move(delta){month=new Date(month.getFullYear(),month.getMonth()+delta,1);choose(dayKey(month));}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('edit').onclick=()=>{if(selected>dayKey())return;editing=selected;const e=entries[editing];editScale=e?.score?e.scale:7;$('editScore').replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='No score';$('editScore').append(blank);for(let n=editScale;n>=1;n--){const o=document.createElement('option');o.value=n;o.textContent=n+' · '+(editScale===7?labels:oldLabels)[n-1];$('editScore').append(o);}$('editScore').value=e?.score||'';$('editNotes').value=e?.notes||'';$('edit').hidden=true;$('editor').hidden=false;$('calendarStatus').textContent='';$('editor').scrollIntoView({block:'nearest'});};
$('cancel').onclick=()=>{closeEdit();renderCalendar();};$('editor').onsubmit=event=>{event.preventDefault();if(!editing||editing>dayKey())return;const score=$('editScore').value?Number($('editScore').value):undefined,notes=$('editNotes').value;if(!score&&!notes.trim()){ $('editStatus').textContent='Choose a score or enter a note.';return;}const k=editing;if(!setEntry(k,{score,notes,scale:editScale})){ $('editStatus').textContent='Could not save. Please try again.';return;}closeEdit();renderCalendar();renderToday();$('calendarStatus').textContent='Saved entry for '+pretty(k)+'.';};
function show(next){syncDate();closeEdit();view=next;for(const name of ['today','calendar','backup']){$(name).hidden=name!==next;$(name+'Tab').setAttribute('aria-pressed',String(name===next));}if(next==='calendar'){const now=new Date();month=new Date(now.getFullYear(),now.getMonth(),1);choose(active);}if(next==='today')renderToday();window.scrollTo(0,0);}
for(const name of ['today','calendar','backup'])$(name+'Tab').onclick=()=>show(name);
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({format:'sleep-backup-v1',entries},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='sleep-backup-'+dayKey()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);$('backupStatus').textContent='Backup prepared.';};
$('import').onchange=async()=>{const f=$('import').files[0];if(!f)return;try{const raw=JSON.parse(await f.text());const incoming=normalize(raw.format==='sleep-backup-v1'?raw.entries:raw);const merged={...entries};let added=0,filled=0;for(const [k,entry] of Object.entries(incoming)){const current=merged[k];if(!current){merged[k]=entry;added++;continue;}const next={...current};if(next.score==null&&entry.score!=null){next.score=entry.score;next.scale=entry.scale;}if(!next.notes.trim()&&entry.notes.trim())next.notes=entry.notes;if(next.score!==current.score||next.notes!==current.notes){merged[k]=next;filled++;}}if(!persist(merged))throw Error('Storage unavailable');$('backupStatus').textContent='Imported '+added+' new entries; filled missing details on '+filled+' existing dates. Existing scores and notes were kept.';}catch(e){$('backupStatus').textContent='Import failed: '+e.message;}finally{$('import').value='';}};
renderToday();window.addEventListener('focus',syncDate);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDate();});setInterval(syncDate,60000);
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});