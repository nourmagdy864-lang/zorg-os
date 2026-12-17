/* ZORG venue tour — UI: header, spots sheet, canned actions, info panel. No keys, no network. */
(function(){
'use strict';
var V=window.VENUE||{};
var $=function(s){ return document.querySelector(s); };
var el=function(t,c,h){ var n=document.createElement(t); if(c)n.className=c; if(h!=null)n.innerHTML=h; return n; };
var AR=function(n){ return String(n).replace(/\d/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
var SIM='<i class="simtag">محاكاة</i>';

var state={spots:{},seen:false,seq:1,feed:[]};
(V.spots||[]).forEach(function(s){ state.spots[s.id]={status:'idle',art:null,line:s.line||''}; });

function save(){ try{ localStorage.setItem('zorg.tour.v1.'+V.id,JSON.stringify({seen:state.seen})); }catch(e){} }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function emit(name,detail){ window.dispatchEvent(new CustomEvent('tour:'+name,{detail:detail})); }

/* ---------- feed ---------- */
function feedAdd(kind,text){
  state.feed.unshift({id:'f'+(state.seq++),kind:kind,text:text,at:Date.now()});
  if(state.feed.length>24) state.feed.length=24;
  renderFeed();
}
function renderFeed(){
  var list=$('#feedList'); if(!list) return;
  list.innerHTML='';
  if(!state.feed.length){
    list.appendChild(el('li','feed-item','<span class="fi-ic"></span><span class="fi-tx" style="color:var(--muted)">'+
      esc((V.feedIdle||'المكان فاضي دلوقتي.'))+'</span><span></span>'));
    return;
  }
  state.feed.slice(0,14).forEach(function(it){
    var li=el('li','feed-item');
    li.innerHTML='<span class="fi-ic">'+ic(it.kind)+'</span><span class="fi-tx">'+it.text+' '+SIM+'</span><span class="fi-tm">الآن</span>';
    list.appendChild(li);
  });
}
function ic(k){
  if(k==='done') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  if(k==='start') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 5l10 7-10 7z"/></svg>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".9" fill="currentColor"/></svg>';
}

/* ---------- spots strip ---------- */
function buildStrip(){
  var host=$('#spotStrip'); if(!host) return;
  host.innerHTML='';
  (V.spots||[]).forEach(function(s){
    if(!s.person||!s.name) return;
    var b=el('button','chip',esc(s.name||s.id));
    b.type='button'; b.dataset.id=s.id;
    b.addEventListener('click',function(){ window.Venue3D.enter(s.id); });
    host.appendChild(b);
  });
}

/* ---------- sheet ---------- */
var openId=null;
function openSheet(id){
  var sp=(V.spots||[]).filter(function(s){ return s.id===id; })[0];
  if(!sp) return;
  openId=id;
  $('#sName').textContent=sp.name||'';
  $('#sRole').innerHTML=esc(sp.role||'')+' · <span class="mtag">محاكاة</span>';
  var note=$('#sNote'); if(note){ note.textContent=sp.note||''; note.style.display=sp.note?'block':'none'; }
  var ava=$('#sAva');
  if(ava){ ava.innerHTML='<span class="ini">'+esc((sp.name||'').trim().charAt(0))+'</span>'; ava.style.background=sp.accent||'#2a2f34'; }
  var chips=$('#chips'); chips.innerHTML='';
  (sp.actions||[]).forEach(function(a){
    var b=el('button','chip',esc(a.label)); b.type='button';
    b.addEventListener('click',function(){ runAction(sp,a); });
    chips.appendChild(b);
  });
  renderSheet();
  $('#sheet').classList.add('on'); $('#sheet').setAttribute('aria-hidden','false');
  $('#scrim').classList.add('on');
}
function closeSheet(){
  openId=null; $('#sheet').classList.remove('on'); $('#sheet').setAttribute('aria-hidden','true');
  $('#scrim').classList.remove('on');
  /* closing the card must also leave the close-up: back() returns the camera to the wide view and shows the pills again */
  if(window.Venue3D&&window.Venue3D.closeup) window.Venue3D.back();
}
function renderSheet(){
  if(!openId) return;
  var t=state.spots[openId]||{}, wrap=$('#sArtWrap');
  var st=$('#sStatus'), bar=$('#sBar'), pct=$('#sPct'), lab=$('#sStatusTxt');
  if(st) st.className='status '+(t.status==='working'?'':t.status==='done'?'done':'idle');
  if(t.status==='working'){ lab.textContent='بيشتغل…'; pct.textContent=''; bar.classList.add('indet'); bar.style.width='60%'; }
  else if(t.status==='done'){ lab.textContent='خلص'; pct.textContent='الآن'; bar.classList.remove('indet'); bar.style.width='100%'; }
  else { lab.textContent='جاهز'; pct.textContent='—'; bar.classList.remove('indet'); bar.style.width='0%'; }
  wrap.innerHTML='';
  wrap.appendChild(el('div','lbl','المخرج · '+SIM));
  if(!t.art){
    wrap.appendChild(el('div','art ghost','<div class="thumb"></div><div class="txt"><b>لسه مفيش حاجة</b>'+
      '<span>دوس على أي إجراء فوق، والنتيجة بتظهر هنا.</span></div>'));
  } else {
    var card=el('div','art');
    card.innerHTML='<div class="thumb"></div><div class="txt"><b>'+esc(t.art.title)+' '+SIM+'</b>'+
      '<span>'+esc(t.art.summary||'')+'</span><span class="meta">الآن</span></div>';
    card.addEventListener('click',function(){ openViewer(t.art); });
    wrap.appendChild(card);
  }
}

/* ---------- canned action ---------- */
function runAction(sp,a){
  var t=state.spots[sp.id];
  if(t.status==='working') return;
  t.status='working'; renderSheet(); emit('state');
  if(window.Venue3D) window.Venue3D.setStates(buildStates());
  feedAdd('start','<b>'+esc(sp.name)+'</b> '+esc(a.start||a.label));
  setTimeout(function(){
    t.art={title:a.out.title,summary:a.out.summary,body:a.out.body||'',html:a.out.html||'',at:Date.now()};
    t.status='done'; renderSheet(); emit('state');
    if(window.Venue3D) window.Venue3D.setStates(buildStates());
    feedAdd('done','<b>'+esc(sp.name)+'</b> سلّم: '+esc(a.out.title));
    setTimeout(function(){ t.status='idle'; if(openId===sp.id) renderSheet(); if(window.Venue3D) window.Venue3D.setStates(buildStates()); },9000);
  },1500+Math.random()*700);
}
function buildStates(){
  var m={};
  (V.spots||[]).forEach(function(s){ m[s.id]={status:(state.spots[s.id]||{}).status||'idle'}; });
  return m;
}

/* ---------- viewer ---------- */
function md(src){
  var out='';
  String(src||'').split('\n').forEach(function(l){
    var m;
    if((m=l.match(/^##\s+(.*)$/))){ out+='<h4>'+esc(m[1])+'</h4>'; return; }
    if((m=l.match(/^[-•]\s+(.*)$/))){ out+='<div class="li">'+inline(m[1])+'</div>'; return; }
    if((m=l.match(/^\d+[.)]\s+(.*)$/))){ out+='<div class="li num">'+inline(m[1])+'</div>'; return; }
    if(!l.trim()){ return; }
    out+='<p>'+inline(l)+'</p>';
  });
  function inline(s){
    return esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>');
  }
  return out;
}
function openViewer(a){
  var v=el('div','viewer');
  v.innerHTML='<div class="v-head"><button class="icon-btn v-close" aria-label="إغلاق">✕</button>'+
    '<div class="v-title"><b>'+esc(a.title)+' '+SIM+'</b><span>مخرج جاهز</span></div></div>'+
    '<div class="v-body"><div class="note" style="margin:12px 14px 0">ده محتوى جاهز للعرض: مفيش موديل شغال ولا رسالة اتبعتت.</div>'+
    '<div class="v-md">'+md(a.body)+'</div>'+
    (a.html?'<div class="v-prev"><iframe sandbox="allow-same-origin" srcdoc="'+esc(a.html)+'"></iframe></div>':'')+'</div>';
  document.body.appendChild(v);
  requestAnimationFrame(function(){ v.classList.add('on'); });
  v.querySelector('.v-close').addEventListener('click',function(){ v.classList.remove('on'); setTimeout(function(){ v.remove(); },300); });
}

/* ---------- info panel ---------- */
function openInfo(){
  var v=el('div','viewer settings');
  var rows=(V.about||[]).map(function(x){ return '<p class="note">'+esc(x)+'</p>'; }).join('');
  v.innerHTML='<div class="v-head"><button class="icon-btn v-close" aria-label="إغلاق">✕</button>'+
    '<div class="v-title"><b>عن النموذج</b><span>'+esc(V.brand||'')+'</span></div></div>'+
    '<div class="v-body set-body">'+rows+
    '<p class="note">الصفحة دي نموذج جولة تفاعلية، مش تشغيل حقيقي للمكان: مفيش موديل AI متصل، ومفيش أي بيانات بتتبعت لأي جهة. متحطش أي مفتاح أو كلمة سر هنا.</p>'+
    '</div>';
  document.body.appendChild(v);
  requestAnimationFrame(function(){ v.classList.add('on'); });
  v.querySelector('.v-close').addEventListener('click',function(){ v.classList.remove('on'); setTimeout(function(){ v.remove(); },300); });
}

/* ---------- toast ---------- */
var tT=null;
function toast(msg){
  var t=$('#toast'); if(!t) return;
  t.textContent=msg; t.classList.add('on');
  clearTimeout(tT); tT=setTimeout(function(){ t.classList.remove('on'); },2600);
}

/* ---------- boot ---------- */
function boot(){
  var b=$('#brandName'); if(b) b.textContent=V.brand||'';
  var s=$('#brandSub'); if(s) s.textContent=V.sub||'';
  var bl=$('#bannerTitle'); if(bl) bl.innerHTML=esc(V.bannerTitle||'')+' '+SIM;
  var bd=$('#bannerBody'); if(bd) bd.textContent=V.bannerBody||'';
  var fn=$('#feedNote'); if(fn) fn.textContent=V.feedNote||'نشاط جاهز — محاكاة';
  document.title=(V.brand||'')+' — '+(V.titleTail||'جولة ٣د تجريبية');
  buildStrip(); renderFeed();
  $('#sClose').addEventListener('click',closeSheet);
  $('#scrim').addEventListener('click',closeSheet);
  $('#sBack').addEventListener('click',function(){ if(window.Venue3D) window.Venue3D.back(); closeSheet(); });
  var g=$('#btnInfo'); if(g) g.addEventListener('click',openInfo);
  window.addEventListener('venue:enter',function(e){ openSheet(e.detail); });
  window.addEventListener('venue:back',function(){ closeSheet(); });
  window.addEventListener('tour:state',function(){ if(openId) renderSheet(); });
  feedAdd('note',esc(V.feedFirst||'المكان مفتوح'));
}

window.Tour={state:state,toast:toast,openSheet:openSheet,openInfo:openInfo,feedAdd:feedAdd};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
