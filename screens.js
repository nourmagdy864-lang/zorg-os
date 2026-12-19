/* ZORG OS screens: simulated, animated app windows.
   Everything drawn here is invented demo content. It never reads real data. */
(function(){
'use strict';
var AMB='#E8A45F', GRN='#8CC6A2', BLU='#8FB4E8';

function R(x,a,b,c,d,col,al){ if(al!=null) x.globalAlpha=al; x.fillStyle=col; x.fillRect(a,b,c,d); if(al!=null) x.globalAlpha=1; }
function noise(n){ var s=Math.sin(n*127.1)*43758.5453; return s-Math.floor(s); }

/* our own shipped work, as a looping frame sequence: the meeting-room screen.
   a canvas sequence rather than a video texture, so it cannot fail to autoplay on mobile. */
var REEL={files:['./media/work/f1.jpg','./media/work/f2.jpg','./media/work/f3.jpg','./media/work/f4.jpg',
                './media/work/f5.jpg','./media/work/f6.jpg','./media/work/f9.jpg','./media/work/f8.jpg'],imgs:[]};
(function(){ for(var i=0;i<REEL.files.length;i++){ (function(i){
  var im=new Image(); im.onload=function(){REEL.imgs[i]=im;}; im.src=REEL.files[i]; })(i); } })();

/* every window is designed on a 320x200 grid and scaled */
function draw(x,w,h,kind,t,seed){
  if(kind==='work'){
    /* the showreel: every piece of our work in turn, not one site scrolling forever */
    x.save(); x.setTransform(1,0,0,1,0,0);
    x.fillStyle='#0a0e14'; x.fillRect(0,0,w,h);
    var n=REEL.files.length, HOLD=3.4, FADE=0.9, cyc=HOLD+FADE;
    var idx=Math.floor(t/cyc)%n, ph=t%cyc;
    function put(im,al,zoom){
      if(!im||!im.width) return;
      var sc=Math.max(w/im.width,h/im.height)*zoom, dw=im.width*sc, dh=im.height*sc;
      x.globalAlpha=al;
      x.drawImage(im,(w-dw)/2,(h-dh)/2,dw,dh);
      x.globalAlpha=1;
    }
    put(REEL.imgs[idx],1,1+0.05*(ph/cyc));
    if(ph>HOLD) put(REEL.imgs[(idx+1)%n],(ph-HOLD)/FADE,1);
    /* a white page on an unlit screen glares: hold the whole reel under a scrim */
    x.fillStyle='rgba(8,10,14,0.22)'; x.fillRect(0,0,w,h);
    x.restore(); return;
  }
  x.save();
  x.setTransform(w/320,0,0,h/200,0,0);
  seed=seed||0;
  x.fillStyle='#0a0e14'; x.fillRect(0,0,320,200);
  var bg=x.createLinearGradient(0,0,0,200);
  bg.addColorStop(0,'rgba(58,76,102,.55)'); bg.addColorStop(0.55,'rgba(22,30,42,.25)'); bg.addColorStop(1,'rgba(6,8,12,0)');
  x.fillStyle=bg; x.fillRect(0,0,320,200);
  var A=kind==='code'?GRN:AMB;
  R(x,0,0,320,17,'rgba(255,255,255,.07)'); R(x,0,16,320,2,A);
  for(var d=0;d<3;d++){ x.fillStyle='rgba(255,255,255,.26)'; x.beginPath(); x.arc(10+d*9,8,2.1,0,6.3); x.fill(); }
  R(x,268,6,42,4,A);
  var dim='rgba(146,172,204,.26)', mid='rgba(170,196,226,.46)', i;

  if(kind==='code'){
    R(x,0,18,58,182,'rgba(255,255,255,.05)');
    for(i=0;i<9;i++) R(x,8,26+i*14,24+((i*7)%14),3,i===(Math.floor(t*0.7)%9)?AMB:mid);
    var cols=[GRN,AMB,BLU,'rgba(150,175,205,.45)'];
    var total=Math.floor(t*9)+seed*5, lines=13;
    for(i=0;i<lines;i++){
      var ln=(total/9|0)-lines+i+1+lines; var len=40+(noise(ln*3.1+seed)*150|0);
      var shown=(i===lines-1)?Math.min(len,(total%9)/9*len):len;
      R(x,66+((ln%4)*13),24+i*13,shown,4,cols[(ln*7)%4]);
    }
    if(Math.floor(t*2)%2===0){ var cl=(total/9|0)-0; R(x,66+(cl%4)*13+Math.min(40+(noise((cl+lines)*3.1+seed)*150|0),(total%9)/9*(40+(noise((cl+lines)*3.1+seed)*150|0))),24+(lines-1)*13-2,3,11,'#fff'); }
  } else if(kind==='dash'){
    var vals=['12,480','3.2k','94%'];
    for(i=0;i<3;i++){
      var cx0=9+i*(320-18)/3;
      R(x,cx0,23,(320-18)/3-6,34,'rgba(255,255,255,.05)'); R(x,cx0+5,28,14,4,A);
      x.fillStyle='#f4f7fb'; x.font='bold 11px sans-serif'; x.fillText(String(Math.round(1200+Math.sin(t*0.8+i)*60+i*900)).replace(/\B(?=(\d{3})+(?!\d))/g,','),cx0+5,45);
      R(x,cx0+5,49,16,3,dim);
    }
    R(x,9,63,302,66,'rgba(255,255,255,.04)');
    for(i=0;i<8;i++){
      var bh=(0.25+0.65*(0.5+0.5*Math.sin(t*0.9+i*0.9+seed)))*46;
      R(x,22+i*31,120-bh,16,bh,i>5?A:'rgba(140,198,162,.72)');
    }
    x.strokeStyle=BLU; x.lineWidth=2.4; x.beginPath();
    for(i=0;i<9;i++){ var px=18+i*33, py=104+Math.sin(i*1.3+t*0.7)*9-i*1.6; i?x.lineTo(px,py):x.moveTo(px,py); } x.stroke();
    for(i=0;i<3;i++){ R(x,9,133+i*19,302,14,'rgba(255,255,255,.035)'); R(x,15,137+i*19,52+((i*40)%80),4,mid); R(x,280,137+i*19,22,4,i===(Math.floor(t)%3)?A:'rgba(140,198,162,.7)'); }
  } else if(kind==='chat'){
    R(x,0,18,78,182,'rgba(255,255,255,.05)');
    for(i=0;i<7;i++) R(x,7,24+i*18,62,12,i===1?'rgba(232,164,95,.85)':'rgba(255,255,255,.10)');
    var nmsg=6, base=Math.floor(t*0.5)+seed;
    for(i=0;i<nmsg;i++){
      var mi=base-nmsg+i+1, mine=((mi%2)+2)%2===0, bw=86+(noise(mi*5.3)*84|0), bx=mine?86:320-8-bw;
      var age=(t*0.5)%1, y=24+i*30-age*30;
      if(i===nmsg-1){ x.globalAlpha=Math.min(1,age*3); }
      R(x,bx,y,bw,22,mine?'rgba(232,164,95,.92)':'rgba(255,255,255,.09)');
      R(x,bx+6,y+6,bw*0.5,3,mine?'rgba(20,14,8,.65)':'rgba(190,210,235,.35)');
      R(x,bx+6,y+13,bw*0.7,3,mine?'rgba(20,14,8,.35)':'rgba(190,210,235,.18)');
      x.globalAlpha=1;
    }
    var dots=Math.floor(t*3)%3;
    for(i=0;i<3;i++) R(x,92+i*8,186,4,4,i<=dots?A:dim);
  } else if(kind==='grid'){
    for(var gy=0;gy<2;gy++) for(var gx=0;gx<3;gx++){
      var X=10+gx*100, Y=24+gy*84, n=gy*3+gx, ph=(t*0.35+n*0.17)%1;
      R(x,X,Y,92,76,'rgba(255,255,255,.05)');
      var gg=x.createLinearGradient(X,Y,X+92,Y+76);
      gg.addColorStop(0,'rgba(232,140,70,'+(0.45+0.25*Math.sin(t*0.6+n)).toFixed(2)+')'); gg.addColorStop(1,'rgba(60,92,124,.75)');
      x.fillStyle=gg; x.fillRect(X+4,Y+4,84,54);
      if(n===Math.floor(t*0.35)%6){ R(x,X+4,Y+4+54*ph,84,2,'rgba(255,255,255,.7)'); R(x,X+4,Y+4,84,54*ph,'rgba(10,14,20,.35)'); }
      R(x,X+4,Y+62,58,4,mid); R(x,X+4,Y+69,38,3,dim);
    }
  } else if(kind==='vid'){
    var vg=x.createLinearGradient(10,24,310,116);
    vg.addColorStop(0,'#ff9a4d'); vg.addColorStop(0.55,'#7c3f22'); vg.addColorStop(1,'#191219');
    x.fillStyle=vg; x.fillRect(10,24,300,92);
    x.globalAlpha=0.22; x.fillStyle='#fff'; x.beginPath(); x.arc(70+((t*18)%180),70,26+Math.sin(t)*3,0,6.3); x.fill(); x.globalAlpha=1;
    R(x,10,122,300,34,'rgba(255,255,255,.05)');
    [[6,40,AMB],[50,26,'#7fa9a0'],[80,54,'#c8a9b6'],[138,32,AMB],[174,44,GRN]].forEach(function(c){ R(x,14+c[0],126,c[1],26,c[2],0.75); });
    R(x,14+((t*14)%210),124,2,30,'#fff');
    x.fillStyle='rgba(255,255,255,.22)'; for(i=0;i<20;i++) x.fillRect(12+i*15,166,11,2);
  } else if(kind==='ui'){
    R(x,9,22,302,40,'rgba(255,255,255,.055)'); R(x,15,30,46,6,A); R(x,15,42,270,3,mid); R(x,15,49,250,3,dim);
    R(x,15,57,34,8,'rgba(232,164,95,.9)');
    var hov=Math.floor(t*0.8)%9;
    for(var r2=0;r2<3;r2++) for(var c2=0;c2<3;c2++){
      var on=(r2*3+c2)===hov;
      R(x,9+c2*100,70+r2*42,94,36,on?'rgba(232,164,95,.16)':'rgba(255,255,255,.045)');
      R(x,13+c2*100,74+r2*42,24,24,'rgba(232,164,95,'+(on?0.9:0.30+((r2+c2)%3)*0.16).toFixed(2)+')');
      R(x,44+c2*100,78+r2*42,48,4,mid); R(x,44+c2*100,86+r2*42,34,4,dim);
    }
    var hx=9+(hov%3)*100+60, hy=70+((hov/3)|0)*42+22;
    x.fillStyle='#fff'; x.beginPath(); x.moveTo(hx,hy); x.lineTo(hx,hy+12); x.lineTo(hx+4,hy+9); x.lineTo(hx+8,hy+14); x.lineTo(hx+10,hy+13); x.lineTo(hx+6,hy+8); x.lineTo(hx+11,hy+7); x.closePath(); x.fill();
  } else { /* doc */
    R(x,8,22,304,172,'rgba(255,255,255,.06)'); R(x,14,30,50,6,A);
    var tl=Math.floor(t*4)+seed*3, per=12;
    for(i=1;i<11;i++){
      var full=300-28-((i%4)*34), done=(i<(tl/per%10)+1);
      var wv=i<((tl/per)%10|0)+1?full:(i===((tl/per)%10|0)+1?full*((tl%per)/per):0);
      R(x,14,42+i*13,Math.max(0,wv),4,'rgba(170,196,226,'+(0.30-((i%3)*0.06)).toFixed(2)+')');
    }
  }
  var sh=x.createLinearGradient(0,0,320,200);
  sh.addColorStop(0,'rgba(255,255,255,.10)'); sh.addColorStop(0.45,'rgba(255,255,255,0)');
  x.fillStyle=sh; x.fillRect(0,0,320,200);
  x.restore();
}
window.ZScreen={draw:draw};

/* ---------- the viewer: tap a monitor, see what that person is doing (demo content) ---------- */
var DEMO={
  pm:     {kind:'dash', task:'توزيع شغل حملة الإطلاق', stage:'مرحلة التخطيط', out:'جدول التسليم · ٦ مهام موزّعة'},
  ui:     {kind:'ui',   task:'شاشة الصفحة الرئيسية', stage:'تصميم أولي', out:'٣ نسخ من الواجهة'},
  copy:   {kind:'doc',  task:'نصوص الصفحة الرئيسية', stage:'مسودة ثانية', out:'عنوان + ٥ فقرات'},
  dev:    {kind:'code', task:'ربط نموذج التواصل', stage:'برمجة', out:'٤ ملفات اتغيّرت'},
  mkt:    {kind:'dash', task:'تقرير أداء الأسبوع', stage:'تحليل', out:'ملخص + ٣ توصيات'},
  social: {kind:'chat', task:'ردود التعليقات', stage:'قيد الرد', out:'١٢ رد جاهز'},
  replies:{kind:'chat', task:'صندوق الرسائل', stage:'قيد الرد', out:'٨ ردود مقترحة'},
  images: {kind:'grid', task:'صور الحملة', stage:'توليد', out:'٦ صور · اختيار الأفضل'},
  video:  {kind:'vid',  task:'فيديو ١٥ ثانية', stage:'مونتاج', out:'نسخة أولى للمراجعة'},
  auto:   {kind:'code', task:'أتمتة التقرير الأسبوعي', stage:'اختبار', out:'سكربت شغّال'},
  web:    {kind:'ui',   task:'صفحة الهبوط', stage:'مراجعة', out:'نسخة للموبايل'}
};
var el=null, cv=null, ctx=null, raf=0, cur=null, t0=0, last=0;
function build(){
  el=document.createElement('div'); el.className='sv'; el.setAttribute('aria-hidden','true');
  el.innerHTML='<div class="sv-card" role="dialog" aria-modal="true">'+
    '<div class="sv-top"><div><div class="sv-name"></div><div class="sv-role"></div></div>'+
    '<button class="sv-x" type="button" aria-label="إغلاق">×</button></div>'+
    '<div class="sv-bezel"><canvas class="sv-cv" width="960" height="600"></canvas><span class="sv-live"><i></i>مباشر</span></div>'+
    '<div class="sv-info"><div class="sv-row"><b>شغّال على</b><span class="sv-task"></span></div>'+
    '<div class="sv-row"><b>المرحلة</b><span class="sv-stage"></span></div>'+
    '<div class="sv-row"><b>الناتج</b><span class="sv-out"></span></div>'+
    '<div class="sv-bar"><i></i></div>'+
    '<div class="sv-demo">محتوى تجريبي للعرض، مش شغل حقيقي</div></div>'+
    '<button class="sv-open" type="button">افتح ملف الموظف</button></div>';
  document.body.appendChild(el);
  cv=el.querySelector('.sv-cv'); ctx=cv.getContext('2d');
  el.addEventListener('click',function(e){ if(e.target===el) close(); });
  el.querySelector('.sv-x').addEventListener('click',close);
  el.querySelector('.sv-open').addEventListener('click',function(){ var id=cur&&cur.id; close(); if(id&&window.UI) window.UI.openSheet(id); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&el.classList.contains('on')) close(); });
}
function loop(now){
  raf=requestAnimationFrame(loop);
  if(now-last<66) return; last=now;
  var t=(now-t0)/1000;
  draw(ctx,cv.width,cv.height,cur.kind,t,cur.seed);
  var p=((t*0.045)%1);
  el.querySelector('.sv-bar i').style.width=(12+p*80).toFixed(1)+'%';
}
function open(info){
  if(!el) build();
  var d=DEMO[info.id]||{kind:info.kind||'dash',task:'مهمة تجريبية',stage:'قيد التنفيذ',out:'—'};
  var cast=(window.Office&&window.Office.CAST)||[];
  var e=null; for(var i=0;i<cast.length;i++) if(cast[i].id===info.id) e=cast[i];
  cur={id:info.id,kind:d.kind,seed:info.id.length*3};
  el.querySelector('.sv-name').textContent=e?e.name:info.id;
  el.querySelector('.sv-role').textContent=e?e.role:'';
  el.querySelector('.sv-task').textContent=d.task;
  el.querySelector('.sv-stage').textContent=d.stage;
  el.querySelector('.sv-out').textContent=d.out;
  el.classList.add('on'); el.setAttribute('aria-hidden','false');
  document.documentElement.classList.add('sv-lock');
  t0=performance.now(); last=0; cancelAnimationFrame(raf); raf=requestAnimationFrame(loop);
  var w=window.__walkPause; if(w) w(true);
}
function close(){
  if(!el) return;
  el.classList.remove('on'); el.setAttribute('aria-hidden','true');
  document.documentElement.classList.remove('sv-lock');
  cancelAnimationFrame(raf);
  var w=window.__walkPause; if(w) w(false);
}
window.ZScreen.open=open; window.ZScreen.close=close;
document.addEventListener('screen',function(e){ open(e.detail); });
var qs=/[?&]sv=([a-z]+)/.exec(location.search||''); if(qs) setTimeout(function(){ open({id:qs[1]}); },1800);
})();
