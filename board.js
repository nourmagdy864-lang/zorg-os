/* ZORG OS — لوحة الفريق الحقيقية جوه المكتب
   بتقرا board/team.json وتتحدّث لوحدها. مفيش أي بيانات حساسة هنا. */
(function(){
'use strict';

const SRC = 'board/team.json';
const ST = {
  working:{ ar:'شغّال',      c:'#8CC6A2' },
  done:   { ar:'خلّص',        c:'#7FA9A0' },
  waiting:{ ar:'مستني منك',   c:'#E8A45F' },
  stuck:  { ar:'واقف',        c:'#E2604F' }
};
const ARD = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => ARD[+d]);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

let DATA = null, wall = null, ov = null, panel = null, busy = false;

/* ---------- styles ---------- */
function injectCSS(){
  if(document.getElementById('boardCss')) return;
  const css = `
#boardWall{
  position:absolute;z-index:5;left:34%;top:12.5%;width:37%;max-width:158px;
  display:flex;flex-direction:column;gap:3px;align-items:stretch;
  padding:7px 8px 6px;border-radius:8px;text-align:start;
  background:linear-gradient(168deg,rgba(24,27,31,.94),rgba(13,15,18,.96));
  border:1px solid rgba(232,164,95,.34);
  box-shadow:0 10px 26px -14px rgba(0,0,0,.9),0 0 0 1px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.07);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  cursor:pointer;transition:border-color .3s var(--ease),transform .3s var(--ease);
}
#boardWall:hover,#boardWall:focus-visible{border-color:rgba(232,164,95,.62);transform:translateY(-1px);outline:none}
#boardWall .bw-top{display:flex;align-items:center;gap:5px;font-size:9.5px;letter-spacing:.02em;color:#F2C08A;font-weight:500}
#boardWall .bw-dot{width:4px;height:4px;border-radius:50%;background:#8CC6A2;box-shadow:0 0 0 0 rgba(140,198,162,.55);animation:pulse 2.6s infinite;flex:0 0 auto}
#boardWall .bw-line{font-size:11px;font-weight:500;color:#DED8CC;margin-top:2px;line-height:1.4}
#boardWall .bw-line b{font-weight:600}
#boardWall .bw-sep{font-style:normal;color:#4F4B45;margin:0 3px}
#boardWall .bw-time{font-size:8.5px;color:#8B857A;letter-spacing:.01em}
#boardWall .bw-open{font-size:8.5px;color:rgba(232,164,95,.9);display:flex;align-items:center;gap:3px}
#boardWall .bw-open svg{width:8px;height:8px}

#boardOv{position:fixed;inset:0;z-index:60;display:none}
#boardOv.on{display:block}
#boardOv .bo-scrim{position:absolute;inset:0;background:rgba(4,5,6,.62);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);animation:boFade .3s var(--ease) both}
@keyframes boFade{from{opacity:0}to{opacity:1}}
#boardOv .bo-panel{
  position:absolute;left:50%;bottom:0;width:100%;max-width:440px;transform:translateX(-50%);
  max-height:92dvh;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;
  background:linear-gradient(180deg,#15181C,#0D0F12 62%);
  border:1px solid rgba(255,255,255,.075);border-bottom:0;border-radius:26px 26px 0 0;
  padding:10px 16px calc(20px + env(safe-area-inset-bottom));
  box-shadow:0 -30px 80px -30px rgba(0,0,0,.9),inset 0 1px 0 rgba(255,255,255,.05);
  animation:boUp .42s var(--ease) both;
}
@keyframes boUp{from{transform:translate(-50%,26px);opacity:.4}to{transform:translate(-50%,0);opacity:1}}
#boardOv .bo-panel::-webkit-scrollbar{display:none}
#boardOv .bo-grab{width:38px;height:4px;border-radius:99px;background:rgba(255,255,255,.16);margin:2px auto 12px}
#boardOv .bo-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
#boardOv .bo-title{font-size:16px;font-weight:600;letter-spacing:-.01em}
#boardOv .bo-sub{font-size:10.5px;color:#8B857A;margin-top:2px}
#boardOv .bo-actions{display:flex;gap:6px;flex:0 0 auto}
#boardOv .bo-btn{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);color:#C6BFB2}
#boardOv .bo-btn svg{width:14px;height:14px}
#boardOv .bo-btn.spin svg{animation:boSpin .9s linear infinite}
@keyframes boSpin{to{transform:rotate(360deg)}}
#boardOv .bo-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:12px 0 4px}
#boardOv .bo-stat{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:11px;padding:7px 4px;text-align:center}
#boardOv .bo-stat b{display:block;font-size:15px;font-weight:600;line-height:1.1}
#boardOv .bo-stat span{font-size:9px;color:#8B857A}
#boardOv .bo-office{margin-top:16px}
#boardOv .bo-ohead{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;padding-bottom:7px;border-bottom:1px solid rgba(255,255,255,.09)}
#boardOv .bo-oname{font-size:12.5px;font-weight:600}
#boardOv .bo-osub{font-size:9.5px;color:#615C54;margin-top:1px}
#boardOv .bo-ocount{font-size:9px;color:#8B857A;border:1px solid rgba(255,255,255,.07);border-radius:99px;padding:1px 7px;flex:0 0 auto}
#boardOv .bo-card{margin-top:9px;padding:10px 11px;border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.028),rgba(255,255,255,0) 45%),#121417;border:1px solid rgba(255,255,255,.065);position:relative;overflow:hidden}
#boardOv .bo-card::before{content:"";position:absolute;inset-inline-start:0;top:10px;bottom:10px;width:2px;border-radius:2px;background:#615C54}
#boardOv .bo-card.w::before{background:#8CC6A2}
#boardOv .bo-card.d::before{background:#7FA9A0}
#boardOv .bo-card.x::before{background:#E8A45F}
#boardOv .bo-card.s::before{background:#E2604F}
#boardOv .bo-chead{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
#boardOv .bo-name{font-size:12.5px;font-weight:600;letter-spacing:-.01em}
#boardOv .bo-team{font-size:9.5px;color:#615C54;margin-top:1px}
#boardOv .bo-pill{flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;font-size:9.5px;font-weight:500;padding:2px 7px;border-radius:99px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);color:#C6BFB2;white-space:nowrap}
#boardOv .bo-pill i{width:4px;height:4px;border-radius:50%;background:currentColor}
#boardOv .bo-label{font-size:9px;color:#615C54;margin:9px 0 3px;letter-spacing:.02em}
#boardOv .bo-job{font-size:11.5px;line-height:1.65;color:#DED8CC}
#boardOv .bo-needs{margin-top:8px;padding:7px 9px;border-radius:10px;background:rgba(232,164,95,.09);border:1px solid rgba(232,164,95,.24)}
#boardOv .bo-needs .bo-label{color:rgba(232,164,95,.9);margin:0 0 2px}
#boardOv .bo-needs p{font-size:11px;line-height:1.6;color:#F5E2CB}
#boardOv .bo-out{margin-top:8px;padding:7px 9px;border-radius:10px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.05)}
#boardOv .bo-out .bo-label{margin:0 0 2px}
#boardOv .bo-out p{font-size:10.5px;line-height:1.6;color:#B9B2A5}
#boardOv .bo-stamp{font-size:9px;color:#4F4B45;margin-top:7px}
#boardOv .bo-studio{margin-top:9px;border:1px solid rgba(255,255,255,.065);border-radius:14px;overflow:hidden;background:rgba(255,255,255,.018)}
#boardOv .bo-srow{display:flex;align-items:flex-start;justify-content:space-between;gap:9px;padding:9px 11px;border-top:1px solid rgba(255,255,255,.05)}
#boardOv .bo-srow:first-child{border-top:0}
#boardOv .bo-sname{font-size:11.5px;font-weight:600}
#boardOv .bo-sline{font-size:10.5px;line-height:1.55;color:#9A9388;margin-top:1px}
#boardOv .bo-stime{font-size:9px;color:#4F4B45;flex:0 0 auto;padding-top:2px}
#boardOv .bo-foot{margin-top:14px;padding-top:9px;border-top:1px solid rgba(255,255,255,.06);font-size:9.5px;line-height:1.7;color:#615C54}
#boardOv .bo-empty{margin-top:14px;padding:12px;border-radius:12px;border:1px dashed rgba(255,255,255,.12);font-size:11px;color:#9A9388;line-height:1.7}
@media (min-width:700px){
  #boardOv .bo-panel{left:auto;right:26px;transform:none;max-width:440px;border-radius:24px;bottom:24px;border-bottom:1px solid rgba(255,255,255,.075)}
  @keyframes boUp{from{transform:translateY(20px);opacity:.4}to{transform:translateY(0);opacity:1}}
}
`;
  const s = document.createElement('style');
  s.id = 'boardCss'; s.textContent = css;
  document.head.appendChild(s);
}

/* ---------- wall screen ---------- */
function buildWall(){
  const room = document.getElementById('room');
  if(!room || document.getElementById('boardWall')) return;
  wall = document.createElement('button');
  wall.id = 'boardWall'; wall.type = 'button';
  wall.setAttribute('aria-label','لوحة الفريق — مين شغّال على إيه');
  wall.innerHTML = '<span class="bw-top"><i class="bw-dot"></i>لوحة الفريق</span>' +
                   '<span class="bw-line" id="bwLine">بتحمّل…</span>' +
                   '<span class="bw-time" id="bwTime"></span>' +
                   '<span class="bw-open">افتح اللوحة<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 6l-6 6 6 6"/></svg></span>';
  room.appendChild(wall);
  wall.addEventListener('click', open);
}

/* ---------- overlay ---------- */
function buildOverlay(){
  if(document.getElementById('boardOv')) return;
  ov = document.createElement('div'); ov.id = 'boardOv';
  ov.innerHTML = '<div class="bo-scrim" data-close="1"></div><div class="bo-panel" role="dialog" aria-modal="true" aria-label="لوحة الفريق">' +
    '<div class="bo-grab"></div>' +
    '<div class="bo-head"><div><div class="bo-title">لوحة الفريق</div><div class="bo-sub" id="boSub">—</div></div>' +
    '<div class="bo-actions"><button class="bo-btn" id="boReload" type="button" aria-label="حدّث"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 5v6h-6"/></svg></button>' +
    '<button class="bo-btn" data-close="1" type="button" aria-label="إغلاق"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>' +
    '<div id="boBody"></div></div>';
  document.body.appendChild(ov);
  panel = ov.querySelector('.bo-panel');
  ov.addEventListener('click', e => { if(e.target.dataset.close) close(); });
  ov.querySelector('#boReload').addEventListener('click', () => load(true));
}

/* ---------- data ---------- */
async function load(force){
  if(busy) return; busy = true;
  const btn = ov && ov.querySelector('#boReload');
  if(btn) btn.classList.add('spin');
  try{
    const res = await fetch(SRC + '?v=' + Date.now(), { cache:'no-store' });
    if(!res.ok) throw new Error('HTTP ' + res.status);
    DATA = await res.json();
    render();
  }catch(err){
    if(!DATA) renderError();
  }
  busy = false;
  if(btn) btn.classList.remove('spin');
}

function counts(){
  const all = (DATA.offices || []).flatMap(o => o.members || []);
  const c = { working:0, done:0, waiting:0, stuck:0 };
  all.forEach(m => { if(c[m.status] != null) c[m.status]++; });
  return c;
}

function render(){
  const c = counts();
  if(wall){
    const bits = [];
    if(c.working) bits.push('<b style="color:' + ST.working.c + '">' + ar(c.working) + '</b> شغّالين');
    if(c.waiting) bits.push('<b style="color:' + ST.waiting.c + '">' + ar(c.waiting) + '</b> مستني منك');
    if(c.stuck) bits.push('<b style="color:' + ST.stuck.c + '">' + ar(c.stuck) + '</b> واقف');
    if(!bits.length) bits.push(c.done ? 'كل الفريق خلّص' : 'مفيش حد مشغول');
    wall.querySelector('#bwLine').innerHTML = bits.join('<i class="bw-sep">·</i>');
    wall.querySelector('#bwTime').textContent = 'آخر تحديث ' + ar(DATA.updatedAt || '—');
  }
  if(!ov) return;
  ov.querySelector('#boSub').textContent = (DATA.dateLabel || '') + ' · آخر تحديث ' + ar(DATA.updatedAt || '—');
  const body = ov.querySelector('#boBody');
  let h = '<div class="bo-stats">' +
    ['working','waiting','stuck','done'].map(k =>
      '<div class="bo-stat"><b style="color:' + ST[k].c + '">' + ar(c[k]) + '</b><span>' +
      ({working:'شغّالين',waiting:'مستنيينك',stuck:'واقفين',done:'خلّصوا'})[k] + '</span></div>').join('') + '</div>';

  (DATA.offices || []).forEach(o => {
    h += '<div class="bo-office"><div class="bo-ohead"><div><div class="bo-oname">' + esc(o.name) + '</div>' +
         '<div class="bo-osub">' + esc(o.sub) + '</div></div><span class="bo-ocount">' + ar((o.members || []).length) + '</span></div>';
    (o.members || []).forEach(m => {
      const s = ST[m.status] || ST.working;
      h += '<div class="bo-card ' + ({working:'w',done:'d',waiting:'x',stuck:'s'}[m.status] || 'w') + '">' +
        '<div class="bo-chead"><div><div class="bo-name">' + esc(m.name) + '</div><div class="bo-team">' + esc(m.team) + '</div></div>' +
        '<span class="bo-pill" style="color:' + s.c + ';background:' + s.c + '1a;border-color:' + s.c + '3d"><i></i>' + s.ar + '</span></div>' +
        '<div class="bo-label">' + (m.status === 'done' ? 'خلّص إيه' : 'شغّال على') + '</div>' +
        '<div class="bo-job">' + esc(m.job) + '</div>' +
        (m.needs ? '<div class="bo-needs"><div class="bo-label">محتاج منك</div><p>' + esc(m.needs) + '</p></div>' : '') +
        '<div class="bo-out"><div class="bo-label">آخر حاجة طلعت</div><p>' + esc(m.output) + '</p></div>' +
        '<div class="bo-stamp">آخر نشاط ' + esc(ar(m.lastActive)) + '</div></div>';
    });
    h += '</div>';
  });

  if((DATA.studio || []).length){
    h += '<div class="bo-office"><div class="bo-ohead"><div><div class="bo-oname">شغل الاستوديو</div>' +
         '<div class="bo-osub">شغّال برّه المكتبين</div></div><span class="bo-ocount">' + ar(DATA.studio.length) + '</span></div>' +
         '<div class="bo-studio">' + DATA.studio.map(r =>
           '<div class="bo-srow"><div><div class="bo-sname">' + esc(r.name) + '</div><div class="bo-sline">' + esc(r.line) + '</div></div>' +
           '<span class="bo-stime">' + esc(ar(r.lastActive)) + '</span></div>').join('') + '</div></div>';
  }

  h += '<div class="bo-foot">اللوحة بتتحدّث لوحدها من شغل المكتب الحقيقي. مفيش هنا بيانات عملاء ولا أرقام شخصية.</div>';
  body.innerHTML = h;
}

function renderError(){
  if(!ov) return;
  ov.querySelector('#boBody').innerHTML = '<div class="bo-empty">مش قادر أجيب بيانات الفريق دلوقتي. جرّب زرار التحديث فوق، أو افتح اللوحة تاني بعد شوية.</div>';
  if(wall) wall.querySelector('#bwTime').textContent = 'مش متاح دلوقتي';
}

/* ---------- open / close ---------- */
function open(){
  if(!ov) buildOverlay();
  ov.classList.add('on');
  document.body.classList.add('board-open');
  if(!DATA) load();
  if(history.replaceState) history.replaceState(null, '', '#board');
  const btn = ov.querySelector('[data-close]'); if(btn) btn.focus({ preventScroll:true });
}
function close(){
  if(!ov) return;
  ov.classList.remove('on');
  document.body.classList.remove('board-open');
  if(history.replaceState) history.replaceState(null, '', location.pathname + location.search);
}

function boot(){
  injectCSS(); buildWall(); buildOverlay();
  load();
  if(location.hash === '#board') open();
  window.addEventListener('hashchange', () => { if(location.hash === '#board') open(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
  setInterval(() => { if(!ov || !ov.classList.contains('on')) load(); }, 300000);
}

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
window.Board = { open, close, reload: () => load(true) };
})();
