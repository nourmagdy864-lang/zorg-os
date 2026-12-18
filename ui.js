/* ZORG OS — UI: room, feed, employee sheet, settings, artifact viewer */
(function(){
'use strict';
const {CAST,PROVIDERS}=Office;
const $=s=>document.querySelector(s);
const el=(t,c,h)=>{const n=document.createElement(t); if(c)n.className=c; if(h!=null)n.innerHTML=h; return n;};
const F={};

/* ---------- tiny markdown ---------- */
function md(src){
  const lines=String(src||'').split('\n');
  let out='',list=null,inCode=false,code=[];
  const inline=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/\[(.+?)\]\((https?:[^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  const closeList=()=>{ if(list){ out+='</'+list+'>'; list=null; } };
  for(const raw of lines){
    const l=raw.replace(/\s+$/,'');
    if(/^```/.test(l)){ if(inCode){ out+='<pre>'+code.join('\n').replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</pre>'; code=[]; inCode=false; } else { closeList(); inCode=true; } continue; }
    if(inCode){ code.push(raw); continue; }
    if(!l.trim()){ closeList(); continue; }
    let m;
    if((m=l.match(/^(#{1,4})\s+(.*)$/))){ closeList(); const n=m[1].length; out+='<h'+(n+2)+'>'+inline(m[2])+'</h'+(n+2)+'>'; continue; }
    if((m=l.match(/^\s*[-*•]\s+(.*)$/))){ if(list!=='ul'){ closeList(); out+='<ul>'; list='ul'; } out+='<li>'+inline(m[1])+'</li>'; continue; }
    if((m=l.match(/^\s*\d+[.)]\s+(.*)$/))){ if(list!=='ol'){ closeList(); out+='<ol>'; list='ol'; } out+='<li>'+inline(m[1])+'</li>'; continue; }
    closeList(); out+='<p>'+inline(l)+'</p>';
  }
  closeList();
  if(inCode&&code.length) out+='<pre>'+code.join('\n').replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</pre>';
  return out;
}

/* ---------- time ---------- */
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
function ago(ts){
  const s=Math.max(0,Math.round((Date.now()-ts)/1000));
  if(s<20) return 'دلوقتي';
  if(s<60) return 'قبل '+AR(s)+' ث';
  const m=Math.round(s/60); if(m<60) return 'قبل '+AR(m)+' د';
  const h=Math.round(m/60); if(h<24) return 'قبل '+AR(h)+' س';
  return 'قبل '+AR(Math.round(h/24))+' يوم';
}

/* ---------- icons ---------- */
const IC={
  start:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 5l10 7-10 7z"/></svg>',
  done:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  plan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 4v6a3 3 0 003 3h6a3 3 0 013 3v4"/><circle cx="6" cy="4" r="1.6" fill="currentColor"/><circle cx="18" cy="20" r="1.6" fill="currentColor"/></svg>',
  error:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 8v5"/><circle cx="12" cy="16.4" r="1" fill="currentColor"/><path d="M12 3l9 16H3z" stroke-linejoin="round"/></svg>',
  note:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".9" fill="currentColor"/></svg>'
};
function thumb(kind){
  if(kind==='html') return '<svg viewBox="0 0 72 54"><rect x="9" y="7" width="54" height="40" rx="5" fill="none" stroke="rgba(255,255,255,.22)"/><rect x="9" y="7" width="54" height="9" rx="5" fill="rgba(255,255,255,.07)"/><circle cx="14" cy="11.5" r="1.4" fill="rgba(232,164,95,.8)"/><rect x="15" y="21" width="26" height="3.4" rx="1.7" fill="rgba(255,255,255,.28)"/><rect x="15" y="28" width="42" height="2.4" rx="1.2" fill="rgba(255,255,255,.13)"/><rect x="15" y="33" width="34" height="2.4" rx="1.2" fill="rgba(255,255,255,.13)"/><rect x="15" y="39" width="16" height="5" rx="2.5" fill="rgba(232,164,95,.5)"/></svg>';
  if(kind==='plan') return '<svg viewBox="0 0 72 54"><g stroke="rgba(255,255,255,.3)" stroke-width="2.2" stroke-linecap="round"><path d="M18 16h36M18 27h28M18 38h20"/></g><circle cx="12" cy="16" r="2.2" fill="rgba(232,164,95,.85)"/><circle cx="12" cy="27" r="2.2" fill="rgba(255,255,255,.28)"/><circle cx="12" cy="38" r="2.2" fill="rgba(255,255,255,.28)"/></svg>';
  return '<svg viewBox="0 0 72 54"><g stroke="rgba(255,255,255,.26)" stroke-width="2.6" stroke-linecap="round"><path d="M16 15h40M16 23h34M16 31h40M16 39h24"/></g><rect x="16" y="12" width="18" height="6" rx="3" fill="rgba(232,164,95,.55)"/></svg>';
}

/* ---------- boot ---------- */
function boot(){
  F.room=$('#roomInner'); F.feed=$('#feedList'); F.sheet=$('#sheet'); F.scrim=$('#scrim');
  Scene.mount(F.room,CAST);
  syncScene();
  const sub=document.getElementById('brandSub');
  if(sub) sub.textContent='مكتب افتراضي · '+AR(CAST.length)+' موظف';
  buildRoomSwitch();
  F.room.addEventListener('pick',e=>openSheet(e.detail));
  $('#sClose').addEventListener('click',closeSheet);
  F.scrim.addEventListener('click',closeSheet);
  $('#sGo').addEventListener('click',submitBrief);
  $('#sBrief').addEventListener('keydown',e=>{ if(e.key==='Enter') submitBrief(); });
  window.addEventListener('office:state',()=>{ syncScene(); renderFeed(); if(openId) renderSheet(); });
  window.addEventListener('office:feed',renderFeed);
  window.addEventListener('office:artifact',e=>{ if(openId===e.detail.id){ renderSheet(); } });
  renderFeed();
  if(!Office.state.feed.length) Office.feedAdd('note',null,'المكتب فتح — الفريق كامل شغال');
  /* setup card removed: the office runs on canned replies, nothing to paste */
  setInterval(()=>{ if(openId) tickStatus(); },1000);
  setInterval(renderFeed,30000);
}

/* ---------- setup banner: one free key is all it takes ---------- */
function setupBanner(){
  return;
  const old=document.getElementById('setup');
  if(old) old.remove();
  const anyKey=CAST.some(e=>Office.ready(e));
  if(anyKey) return;
  const b=el('div','setup');
  b.id='setup';
  b.innerHTML='<div class="setup-tx"><b>المكتب محتاج مفتاح واحد مجاني</b>'+
    '<span>مفتاح Gemini من AI Studio ببلاش، وبيشغّل الـ١١ ديسك كلهم. البريف اللي هتبعته بيتحفظ ويبدأ أول ما المفتاح يتحط.</span>'+
    '<div class="setup-links"><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">مفتاح Gemini المجاني</a>'+
    '<a href="https://openrouter.ai/keys" target="_blank" rel="noopener">مفتاح OpenRouter المجاني</a></div></div>'+
    '<button class="go small">حط المفتاح</button>';
  b.querySelector('button').addEventListener('click',openSettings);
  const feed=document.getElementById('feed');
  feed.parentNode.insertBefore(b,feed);
}

function buildRoomSwitch(){
  const wrap=el('div','rooms');
  wrap.innerHTML='<button class="rbtn on" data-view="all">المكتب</button>'+
    '<button class="rbtn" data-view="meet">قاعة الاجتماعات</button>'+
    '<button class="rbtn" data-view="balcony">البلكونة</button>'+
        '<button class="rbtn" data-view="walk">امشي</button>';
  const room=document.getElementById('room');
  room.appendChild(wrap);
  wrap.querySelectorAll('.rbtn').forEach(b=>b.addEventListener('click',()=>{
    const v=b.dataset.view;
    wrap.querySelectorAll('.rbtn').forEach(x=>x.classList.toggle('on',x===b));
    Scene.setView(v);
  }));
}
function syncScene(){
  const m={};
  CAST.forEach(e=>{ const t=Office.state.team[e.id]; m[e.id]={status:t.status,noKey:!Office.ready(e)}; });
  Scene.setStates(m);
  document.querySelectorAll('.station').forEach(st=>{
    const e=CAST.find(c=>c.id===st.dataset.id);
    if(e) st.classList.toggle('nokey',!Office.ready(e));
  });
  const hint=$('#hint'); if(hint&&Office.state.seen) hint.classList.add('gone');
}

/* ---------- feed ---------- */
function renderFeed(){
  const list=Office.state.feed||[];
  F.feed.innerHTML='';
  list.slice(0,24).forEach(it=>{
    const li=el('li','feed-item');
    li.innerHTML='<span class="fi-ic">'+(IC[it.kind]||IC.note)+'</span><span class="fi-tx">'+it.text+'</span><span class="fi-tm">'+ago(it.at)+'</span>';
    F.feed.appendChild(li);
  });
  if(!list.length) F.feed.appendChild(el('li','feed-item','<span class="fi-ic">'+IC.note+'</span><span class="fi-tx" style="color:var(--muted)">لسه مفيش حركة. دوس على أي حد وابعتله شغل.</span><span></span>'));
}

/* ---------- sheet ---------- */
let openId=null;
function openSheet(id){
  openId=id;
  Office.state.seen=true; Office.save(); syncScene();
  const e=CAST.find(c=>c.id===id), prov=Office.providerOf(e), ok=true;
  document.querySelectorAll('.emp').forEach(g=>g.classList.toggle('sel',g.dataset.id===id));
  $('#sAva').innerHTML='<svg viewBox="-14 -14 28 28">'+SceneBuild.head(e,0)+'</svg>';
  $('#sName').textContent=e.name;
  $('#sRole').innerHTML=e.role+' · <span class="mtag'+(ok?'':' off')+'">'+(prov.short+' · '+Office.esc(Office.modelOf(e)))+'</span>';
  const noteEl=$('#sNote');
  if(noteEl){ noteEl.textContent=e.note||''; noteEl.style.display=e.note?'block':'none'; }
  const chips=$('#chips'); chips.innerHTML='';
  if(id==='pm'){
    const b=el('button','chip','قسّم على الفريق'); b.type='button';
    b.style.borderColor='rgba(232,164,95,.35)'; b.style.color='var(--amber-2)';
    b.addEventListener('click',()=>{ $('#sBrief').value='قسّم شغل: '; $('#sBrief').focus(); });
    chips.appendChild(b);
  }
  e.chips.forEach(c=>{
    const b=el('button','chip',c); b.type='button';
    b.addEventListener('click',()=>{ $('#sBrief').value=c; $('#sBrief').focus(); });
    chips.appendChild(b);
  });
  buildInputs(e);
  renderSheet();
  F.sheet.classList.add('on'); F.sheet.setAttribute('aria-hidden','false'); F.scrim.classList.add('on');
}
function closeSheet(){
  openId=null; F.sheet.classList.remove('on'); F.sheet.setAttribute('aria-hidden','true'); F.scrim.classList.remove('on');
  document.querySelectorAll('.emp').forEach(g=>g.classList.remove('sel'));
}
function tickStatus(){
  const e=$('#sElapsed'); if(!e||!openId) return;
  const t=Office.state.team[openId];
  if(t&&t.status==='working'&&t.task) e.textContent='بيشتغل… '+AR(Math.round((Date.now()-t.task.startedAt)/1000))+' ث';
}

function renderSheet(){
  if(!openId) return;
  const e=CAST.find(c=>c.id===openId), t=Office.state.team[openId], ok=Office.ready(e), prov=Office.providerOf(e);
  const st=$('#sStatus'), bar=$('#sBar'), pct=$('#sPct'), label=$('#sStatusTxt');
  st.className='status '+(t.status==='working'?'':t.status==='done'?'done':t.status==='limited'?'limited':'idle');
  if(!ok){
    label.textContent='قاعد مستني مفتاح '+prov.short;
    pct.textContent=''; bar.style.width='0%'; bar.classList.remove('indet');
  } else if(t.status==='limited'){
    const secs=Math.max(0,Math.round(((t.limited&&t.limited.until)||0-Date.now())/1000));
    label.textContent='وصل حد الاستخدام المجاني';
    pct.textContent='استنى '+AR(secs)+' ث';
    bar.classList.remove('indet'); bar.style.width='100%'; bar.style.background='#7A5A44';
  } else if(t.status==='working'){
    label.textContent='شغال على: '+(t.task?t.task.title:'مهمة');
    pct.innerHTML='<span id="sElapsed">بيشتغل… ٠ ث</span>';
    bar.style.width=(t.pct||10)+'%'; bar.classList.add('indet');
  } else if(t.status==='done'){
    label.textContent='سلّم المخرج'; pct.textContent='خلص'; bar.classList.remove('indet'); bar.style.width='100%';
  } else {
    label.textContent='متاح دلوقتي';
    const last=t.artifacts[0]; pct.textContent=last?ago(last.at):'—';
    bar.classList.remove('indet'); bar.style.width=last?'100%':'0%'; bar.style.background='';
  }
  tickStatus();

  const q=(t.queue||[]).length;
  let qEl=$('#sQueue');
  if(!qEl){ qEl=el('div','queue-line'); qEl.id='sQueue'; $('#sBar').parentNode.appendChild(qEl); }
  qEl.textContent=q?('في الطابور: '+AR(q)+' — واحد ورا التاني على نفس المفتاح'):'';
  qEl.style.display=q?'block':'none';

  const go=$('#sGo'), input=$('#sBrief');
  go.disabled=t.status==='working';
  go.textContent=!ok?'حط المفتاح وابدأ':(t.status==='working'?'شغال…':'اعطيه الشغل');
  input.disabled=false;
  input.placeholder=ok?'اكتب بريف قصير… مثال: منيو لمطعم سمك':'اكتب البريف — هيبدأ أول ما تحط مفتاح '+prov.short;

  const wrap=$('#sArtWrap'); wrap.innerHTML='';
  if(!ok){
    const box=el('div','needkey');
    box.innerHTML='<b>'+e.first+' قاعد على موديل '+prov.short+' ومحتاج مفتاحه.</b>'+
      '<span>المفتاح بيتخزن على الجهاز ده بس. هاته من '+prov.label+' وحطه في الإعدادات.</span>';
    const b=el('button','go small','افتح الإعدادات'); b.addEventListener('click',openSettings);
    box.appendChild(b); wrap.appendChild(box);
  }
  const arts=t.artifacts||[];
  if(!arts.length&&ok){
    wrap.appendChild(el('div','lbl','آخر مخرجات'));
    wrap.appendChild(el('div','art ghost','<div class="thumb">'+thumb('plan')+'</div><div class="txt"><b>لسه مفيش مخرج</b><span>ابعت بريف قصير وهو يشتغل ويجيب نتيجة من '+Office.esc(Office.modelOf(e))+'</span></div>'));
  } else if(arts.length){
    wrap.appendChild(el('div','lbl','آخر مخرجات'));
    arts.slice(0,3).forEach(a=>{
      const kind=a.html?'html':(a.kind==='plan'?'plan':'text');
      const card=el('div','art');
      card.innerHTML='<div class="thumb">'+thumb(kind)+'</div><div class="txt"><b>'+Office.esc(a.title)+'</b>'+
        '<span>'+Office.esc((a.summary||'').slice(0,70))+'</span>'+
        '<span class="meta">'+ago(a.at)+(a.ms?' · '+AR((a.ms/1000).toFixed(1))+' ث':'')+(a.provider?' · '+Office.esc(a.provider):'')+'</span></div>';
      card.addEventListener('click',()=>openViewer(a));
      wrap.appendChild(card);
    });
  }
}

function buildInputs(e){
  const host=document.getElementById('sExtra');
  if(!host) return;
  host.innerHTML='';
  (e.inputs||[]).forEach(f=>{
    const l=el('label','fld2');
    l.innerHTML='<span>'+f.label+'</span><textarea rows="2" data-k="'+f.k+'" placeholder="'+f.ph+'"></textarea>';
    host.appendChild(l);
  });
}
async function submitBrief(){
  if(!openId) return;
  const e=CAST.find(c=>c.id===openId);
  const input=$('#sBrief'), val=input.value.trim();
  if(!val){ input.focus(); return; }
  if(!Office.ready(e)){
    input.value=''; input.blur();
    await Office.runTask(openId,val);
    toast('البريف محفوظ — حط مفتاح '+Office.providerOf(e).short+' وهيبدأ لوحده');
    openSettings();
    return;
  }
  const id=openId;
  let extra='';
  document.querySelectorAll('#sExtra textarea').forEach(t=>{
    const v=t.value.trim(); if(v) extra+='\n\n'+t.parentNode.querySelector('span').textContent+':\n'+v;
  });
  document.querySelectorAll('#sExtra textarea').forEach(t=>{ t.value=''; });
  const full=val+extra;
  const isSplit=id==='pm'&&/^(قسّم|قسم)/.test(val);
  input.value=''; input.blur();
  if(isSplit){ toast('مريم بتقسّم الشغل على الفريق'); await Office.runSplit(val.replace(/^(قسّم|قسم)\s*(شغل)?:?\s*/,'')); }
  else { toast('تمام، '+e.first+' بدأ على '+Office.providerOf(e).short); await Office.runTask(id,full); }
}

/* ---------- viewer ---------- */
function openViewer(a){
  const v=el('div','viewer');
  const e=CAST.find(c=>c.id===a.empId)||{first:''};
  v.innerHTML=
    '<div class="v-head"><button class="icon-btn v-close" aria-label="إغلاق"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>'+
    '<div class="v-title"><b>'+Office.esc(a.title)+'</b><span>'+Office.esc(e.first)+' · '+Office.esc(a.provider||'')+' · '+ago(a.at)+'</span></div></div>'+
    (a.html?'<div class="v-tabs"><button class="on" data-t="prev">معاينة</button><button data-t="body">الشغل</button></div>':'')+
    '<div class="v-body">'+(a.html?'<div class="v-prev"><iframe sandbox="allow-same-origin" srcdoc="'+Office.esc(a.html)+'"></iframe></div>':'')+
    '<div class="v-md'+(a.html?' hidden':'')+'">'+md(a.body||'')+'</div></div>';
  document.body.appendChild(v);
  requestAnimationFrame(()=>v.classList.add('on'));
  v.querySelector('.v-close').addEventListener('click',()=>{ v.classList.remove('on'); setTimeout(()=>v.remove(),300); });
  v.querySelectorAll('.v-tabs button').forEach(b=>b.addEventListener('click',()=>{
    v.querySelectorAll('.v-tabs button').forEach(x=>x.classList.remove('on')); b.classList.add('on');
    const prev=v.querySelector('.v-prev'), body=v.querySelector('.v-md');
    if(prev) prev.hidden=b.dataset.t!=='prev';
    body.hidden=b.dataset.t!=='body';
  }));
}

/* ---------- settings ---------- */
function openSettings(){
  const s=Office.state.settings;
  const v=el('div','viewer settings');
  const teamRows=CAST.map(e=>{
    const pid=s.providerOf[e.id]||e.provider, p=PROVIDERS[pid], has=!!(s.keys[pid]||'').trim();
    return '<div class="trow" data-id="'+e.id+'">'+
      '<div class="tava"><svg viewBox="-14 -14 28 28">'+SceneBuild.head(e,0)+'</svg></div>'+
      '<div class="tmeta"><b>'+e.first+'</b><span>'+e.role+'</span></div>'+
      '<div class="tsel"><select data-role="prov">'+Object.keys(PROVIDERS).map(k=>'<option value="'+k+'"'+(k===pid?' selected':'')+'>'+PROVIDERS[k].short+(PROVIDERS[k].free?'':' · مدفوع')+'</option>').join('')+'</select>'+
      '<input data-role="model" value="'+Office.esc(s.modelOf[e.id]||p.model)+'" dir="ltr" placeholder="model id">'+
      '<button class="mini" data-role="fetch">الموديلات</button></div>'+
      '<span class="tdot '+(has?'ok':'')+'" title="'+(has?'المفتاح متسجل':'مفيش مفتاح')+'"></span></div>';
  }).join('');

  const keyRows=Object.keys(PROVIDERS).map(k=>{
    const p=PROVIDERS[k], has=!!(s.keys[k]||'').trim(), used=Office.usageOf(k);
    return '<div class="krow"><div class="khead"><b>'+p.label+'</b>'+
      '<span class="kstate '+(has?'ok':'')+'">'+(p.free?'مجاني':'مدفوع')+(has?' · متسجل':' · مفيش')+'</span></div>'+
      (p.free?'<div class="kfree">'+p.freeNote+'</div>':'')+
      '<input type="password" data-key="'+k+'" value="'+Office.esc(s.keys[k]||'')+'" placeholder="'+p.keyName+'" dir="ltr" autocomplete="off">'+
      '<div class="kfoot"><button class="mini" data-test="'+k+'">اختبار</button><a class="klink" href="'+p.keyUrl+'" target="_blank" rel="noopener">هات المفتاح</a>'+
      (p.limitsUrl?'<a class="klink" href="'+p.limitsUrl+'" target="_blank" rel="noopener">الحدود</a>':'')+
      (used?'<span class="kused">'+AR(used)+' طلب النهاردة</span>':'')+
      '<details><summary>عنوان مخصص</summary><input data-base="'+k+'" value="'+Office.esc(s.baseOf[k]||'')+'" placeholder="'+p.base+'" dir="ltr"></details></div>'+
      '<div class="kmsg" data-msg="'+k+'"></div></div>';
  }).join('');

  v.innerHTML=
   '<div class="v-head"><button class="icon-btn v-close" aria-label="إغلاق"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>'+
   '<div class="v-title"><b>إعدادات المكتب</b><span>الفريق والمفاتيح — كل حاجة على الجهاز ده</span></div></div>'+
   '<div class="v-body set-body">'+
     '<h4>الفريق — كل ديسك على موديل</h4>'+teamRows+
     '<h4>المفاتيح — واحد مجاني بيكفي</h4>'+
     '<div class="free-keys"><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">هات مفتاح Gemini المجاني</a>'+
     '<a href="https://openrouter.ai/keys" target="_blank" rel="noopener">هات مفتاح OpenRouter المجاني</a></div>'+keyRows+
     '<p class="note">المفاتيح بتتخزن في متصفح الجهاز ده (localStorage) ومش بتتبعت لأي مكان غير مزوّدها. أي حد يفتح الجهاز ده يقدر يوصلها، فمتشاركوش الملف مع حد.</p>'+
     '<button class="danger" id="setReset">مسح كل حاجة (الشغل والمفاتيح)</button>'+
   '</div>';
  document.body.appendChild(v);
  requestAnimationFrame(()=>v.classList.add('on'));
  v.querySelector('.v-close').addEventListener('click',()=>{ v.classList.remove('on'); setTimeout(()=>v.remove(),300); });

  const persist=()=>{
    v.querySelectorAll('.trow').forEach(r=>{
      const id=r.dataset.id;
      s.providerOf[id]=r.querySelector('[data-role=prov]').value;
      s.modelOf[id]=r.querySelector('[data-role=model]').value.trim();
    });
    v.querySelectorAll('[data-key]').forEach(i=>{ s.keys[i.dataset.key]=i.value.trim(); });
    v.querySelectorAll('[data-base]').forEach(i=>{ s.baseOf[i.dataset.base]=i.value.trim(); });
    Office.save();
  };
  v.addEventListener('change',()=>{ persist(); Office.tryPending(); setupBanner(); syncScene(); if(openId) renderSheet(); });
  v.addEventListener('input',e=>{ if(e.target.matches('input')) persist(); });

  v.querySelectorAll('[data-role=prov]').forEach(sel=>{
    sel.addEventListener('change',()=>{
      const id=sel.closest('.trow').dataset.id, p=PROVIDERS[sel.value];
      sel.closest('.trow').querySelector('[data-role=model]').value=p.model;
      persist(); syncScene(); if(openId) renderSheet();
      const dot=sel.closest('.trow').querySelector('.tdot');
      dot.classList.toggle('ok',!!(s.keys[sel.value]||'').trim());
    });
  });
  v.querySelectorAll('[data-role=fetch]').forEach(btn=>{
    btn.addEventListener('click',async()=>{
      const row=btn.closest('.trow'), id=row.dataset.id;
      const pid=row.querySelector('[data-role=prov]').value, p=PROVIDERS[pid];
      const key=(s.keys[pid]||'').trim();
      if(!key&&!p.free){ toast('حط مفتاح '+p.short+' الأول'); return; }
      btn.textContent='…';
      try{
        const list=await p.listModels({key,base:(s.baseOf[pid]||'').trim()||p.base});
        if(!list.length) throw new Error('مفيش موديلات');
        const cur=row.querySelector('[data-role=model]');
        const dl=document.createElement('datalist'); dl.id='dl-'+id+Math.random().toString(36).slice(2);
        list.forEach(m=>{ const o=document.createElement('option'); o.value=m; dl.appendChild(o); });
        row.appendChild(dl); cur.setAttribute('list',dl.id);
        cur.value=list[0]; persist();
        btn.textContent=list.length+' موديل';
        toast('اختار من الليستة ('+list.length+')');
      }catch(e){ btn.textContent='فشل'; toast('مش عارف أجيب الموديلات: '+e.message.slice(0,60)); }
    });
  });
  v.querySelectorAll('[data-test]').forEach(btn=>{
    btn.addEventListener('click',async()=>{
      const k=btn.dataset.test, p=PROVIDERS[k];
      const key=(s.keys[k]||'').trim(), msg=v.querySelector('[data-msg="'+k+'"]');
      if(!key){ msg.innerHTML='<span class="bad">حط المفتاح الأول</span>'; return; }
      btn.textContent='بجرّب…'; msg.textContent='';
      try{
        const r=await p.run({key,base:(s.baseOf[k]||'').trim()||p.base,model:(function(){
          const emp=CAST.find(e=>(s.providerOf[e.id]||e.provider)===k);
          return (emp&&s.modelOf[emp.id])||p.model;
        })(),system:'رد بكلمة واحدة.',user:'قول: تم',json:false});
        msg.innerHTML='<span class="ok">شغال ✓</span> — '+Office.esc(r.text.slice(0,40));
      }catch(e){ msg.innerHTML='<span class="bad">مش شغال</span> — '+Office.esc(e.message.slice(0,140)); }
      btn.textContent='اختبار';
    });
  });
  v.querySelector('#setReset').addEventListener('click',()=>{
    if(!confirm('هيمسح كل الشغل والمفاتيح من الجهاز. متأكد؟')) return;
    Office.reset(); v.remove(); closeSheet(); renderFeed();
  });
}

/* ---------- toast ---------- */
let toastT=null;
function toast(msg){
  const t=$('#toast'); t.textContent=msg; t.classList.add('on');
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('on'),2800);
}

window.UI={boot,openSheet,openSettings,toast,md};
document.addEventListener('DOMContentLoaded',()=>{
  boot();
  const g=document.getElementById('btnSettings'); if(g) g.addEventListener('click',openSettings);
});
})();
