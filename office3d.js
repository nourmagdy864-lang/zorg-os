/* ZORG OS — one-floor office in real 3D, seen from above.
   three.js r170 (./three.module.min.js). Replaces the isometric SVG scene.
   One open floor: 11 desks (a screen on each), a glass meeting room,
   a balcony over Stanley with the bridge on the water, a lounge.
   API kept for ui.js: window.Scene = {mount,setStates,setRoom,setView,closeup,...} */
(function(){
'use strict';
var SVGScene = window.Scene || null;
var THREE_URL = './three.module.min.js';
var T = null;
var STEAM = [], CURSORS = [], STEAM_MAT = null;

/* ---------------------------------------------------------------- layout */
var R = { x0:-3.0, x1:3.0, z0:-5.0, z1:6.4, h:2.86 };     /* interior shell */
var BAL = { z0:-8.8, z1:-5.0 };                           /* balcony deck */
var MR = { x0:-3.0, x1:3.0, z0:-5.0, z1:-2.4 };           /* meeting room, across the back */

/* desk frame: sitter at local -z facing +z, monitor at local +z facing the sitter.
   every desk group is turned PI so the sitter faces -z (the sea) and the screens face the camera. */
var DESKS = [
  {id:'pm',     x:-2.10, z:-1.50, kind:'dash', ms: 1, dual:false, prop:'lamp',  yaw: 0.03},
  {id:'ui',     x: 0.00, z:-1.50, kind:'ui',   ms:-1, dual:true,  prop:'tab',   yaw:-0.04},
  {id:'copy',   x: 2.10, z:-1.50, kind:'doc',  ms: 1, dual:false, prop:'mug',   yaw: 0.02},
  {id:'dev',    x:-2.10, z:0.35, kind:'code', ms:-1, dual:true,  prop:'kb2',   yaw:-0.02},
  {id:'mkt',    x: 0.00, z:0.35, kind:'dash', ms: 1, dual:false, prop:'papers',yaw: 0.05},
  {id:'social', x: 2.10, z:0.35, kind:'chat', ms:-1, dual:false, prop:'plant', yaw:-0.03},
  {id:'replies',x:-2.10, z: 2.20, kind:'chat', ms: 1, dual:false, prop:'mug',   yaw: 0.04},
  {id:'images', x: 0.00, z: 2.20, kind:'grid', ms:-1, dual:true,  prop:'tab',   yaw:-0.05},
  {id:'video',  x: 2.10, z: 2.20, kind:'vid',  ms: 1, dual:true,  prop:'kb2',   yaw: 0.03},
  {id:'auto',   x:0.60, z: 4.05, kind:'code', ms: 1, dual:false, prop:'papers',yaw: 0.02},
  {id:'web',    x: 1.50, z: 4.05, kind:'ui',   ms:-1, dual:false, prop:'plant', yaw:-0.02}
];
var ORDER = DESKS.map(function(d){ return d.id; });

var COL = {
  amber:'#E8A45F', orange:'#FF7A2F', green:'#8CC6A2',
  floor:'#221d19', wall:'#211f1d', wood:'#4b382a', steel:'#1a1c1f',
  fabric:'#2a2f35'
};

/* ---------------------------------------------------------------- state */
var st = { ready:false, loading:false, pending:null, host:null, cast:[], byId:{},
           scene:null, camera:null, renderer:null, raf:0, last:0, hidden:false,
           states:{}, stations:{}, proxies:{}, uiLayer:null, view:'all',
           anim:null, labelT:0, quality:1, frames:0, acc:0, fps:0, t0:0 };

/* ---------------------------------------------------------------- helpers */
function shade(hex,amt){
  var h=String(hex).replace('#','');
  if(h.length===3) h=h.split('').map(function(c){return c+c;}).join('');
  var n=parseInt(h,16), r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  function f(v){ return Math.max(0,Math.min(255,Math.round(v+(amt<0?v:255-v)*amt))); }
  return '#'+((1<<24)+(f(r)<<16)+(f(g)<<8)+f(b)).toString(16).slice(1);
}
var GC={}, MC={};
function geo(k,fn){ if(!GC[k]) GC[k]=fn(); return GC[k]; }
function mat(color,rough,metal){
  var key=color+'|'+rough+'|'+(metal||0);
  if(!MC[key]) MC[key]=new T.MeshStandardMaterial({color:new T.Color(color),roughness:rough==null?0.85:rough,metalness:metal||0});
  return MC[key];
}
function glowMat(color,op){
  /* a radial falloff, never a flat coloured rectangle */
  return new T.MeshBasicMaterial({color:new T.Color(color),map:TX.glow||null,transparent:true,
    opacity:op==null?0.16:op,depthWrite:false,blending:T.AdditiveBlending});
}
function tex(w,h,draw,rep){
  var c=document.createElement('canvas'); c.width=w; c.height=h;
  var x=c.getContext('2d'); draw(x,w,h);
  var t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;
  if(rep){ t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rep[0],rep[1]); }
  t.anisotropy=4;
  return t;
}
function rnd(seed){ var s=seed||1; return function(){ s=(s*16807)%2147483647; return (s-1)/2147483646; }; }
function boxMesh(w,h,d,matl){
  var m=new T.Mesh(geo('box'+w.toFixed(3)+'_'+h.toFixed(3)+'_'+d.toFixed(3),function(){ return new T.BoxGeometry(w,h,d); }),matl);
  m.castShadow=true; m.receiveShadow=true; return m;
}
function addBox(parent,w,h,d,x,y,z,matl){
  var m=boxMesh(w,h,d,matl); m.position.set(x,y,z); parent.add(m); return m;
}
function contact(x,y,z,w,d,op){
  var m=new T.Mesh(geo('contactPlane',function(){ return new T.PlaneGeometry(1,1); }),
    new T.MeshBasicMaterial({map:TX.contact,transparent:true,depthWrite:false,opacity:op==null?0.5:op}));
  m.rotation.x=-Math.PI/2; m.position.set(x,y,z); m.scale.set(w,1,d);
  m.renderOrder=1; return m;
}
function capsuleMesh(r,len,matl){
  var m=new T.Mesh(geo('cap'+r.toFixed(3)+'_'+len.toFixed(3),function(){
    return new T.CapsuleGeometry(r,len-r*2,3,10);
  }),matl);
  m.userData.L0=len; m.castShadow=true; return m;
}
function placeSeg(mesh,a,b,r){
  var dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
  var L=Math.sqrt(dx*dx+dy*dy+dz*dz)||0.0001;
  var base=mesh.userData.L0||1;
  mesh.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), new T.Vector3(dx/L,dy/L,dz/L));
  var k=(L-2*r)/(base-2*r);
  mesh.scale.set(1,Math.max(0.05,k),1);
}
function ikElbow(S,H,l1,l2,pole){
  var d=H.distanceTo(S); var dm=Math.min(d,l1+l2-0.004);
  var dir=new T.Vector3().subVectors(H,S).normalize();
  var a=(l1*l1-l2*l2+dm*dm)/(2*dm);
  var hh=Math.sqrt(Math.max(0,l1*l1-a*a));
  var p=pole.clone(); p.addScaledVector(dir,-p.dot(dir));
  if(p.lengthSq()<1e-6) p.set(0,1,0);
  p.normalize();
  return S.clone().addScaledVector(dir,a).addScaledVector(p,hh);
}

/* ---------------------------------------------------------------- textures */
var TX={};
function floorTex(){
  return tex(512,512,function(x,w,h){
    var R1=rnd(9);
    /* polished concrete: cool, quiet, so the warm wood reads as furniture against it */
    x.fillStyle='#22262c'; x.fillRect(0,0,w,h);
    for(var ty=0;ty<2;ty++) for(var tx=0;tx<2;tx++){
      var px=tx*256, py=ty*256;
      var v=34+R1()*10;
      x.fillStyle='rgb('+Math.round(v*0.94)+','+Math.round(v*1.0)+','+Math.round(v*1.10)+')';
      x.fillRect(px+1,py+1,254,254);
      for(var i=0;i<90;i++){
        x.fillStyle='rgba('+(R1()<0.5?'235,242,255,':'8,10,14,')+(0.012+R1()*0.045).toFixed(3)+')';
        x.beginPath();
        x.ellipse(px+R1()*254,py+R1()*254,8+R1()*46,5+R1()*26,R1()*3,0,6.3); x.fill();
      }
      var g=x.createLinearGradient(px,py,px+256,py+256);
      g.addColorStop(0,'rgba(200,220,255,.055)'); g.addColorStop(1,'rgba(0,0,0,.12)');
      x.fillStyle=g; x.fillRect(px+1,py+1,254,254);
    }
    /* joint lines */
    x.fillStyle='rgba(6,8,11,.55)';
    x.fillRect(0,0,w,2); x.fillRect(0,h/2,w,2); x.fillRect(0,0,2,h); x.fillRect(w/2,0,2,h);
  },[2.0,3.4]);
}
function deckTex(){
  return tex(512,512,function(x,w,h){
    var R1=rnd(41);
    x.fillStyle='#2a1d14'; x.fillRect(0,0,w,h);
    var ph=32;
    for(var row=0;row<16;row++){
      var y=row*ph;
      var base=64+R1()*26;
      x.fillStyle='rgb('+Math.round(base*1.18)+','+Math.round(base*0.86)+','+Math.round(base*0.62)+')';
      x.fillRect(0,y+1,w,ph-3);
      for(var i=0;i<40;i++){
        x.strokeStyle='rgba('+(40+R1()*40|0)+','+(26+R1()*26|0)+','+(14+R1()*16|0)+','+(0.12+R1()*0.3).toFixed(2)+')';
        x.lineWidth=0.6+R1()*1.6; x.beginPath();
        var gy=y+1+R1()*(ph-3); x.moveTo(0,gy);
        x.bezierCurveTo(w*0.3,gy+R1()*3-1.5,w*0.7,gy+R1()*3-1.5,w,gy+R1()*2-1);
        x.stroke();
      }
      x.fillStyle='rgba(0,0,0,.32)'; x.fillRect(0,y+ph-2,w,2);
      var gap=((row%3)*170+37)%w;
      x.fillStyle='rgba(0,0,0,.28)'; x.fillRect(gap,y+1,2,ph-3);
    }
  },[3.4,1.1]);
}
function wallTex(){
  return tex(512,512,function(x,w,h){
    var R1=rnd(77);
    x.fillStyle='#26231f'; x.fillRect(0,0,w,h);
    for(var i=0;i<260;i++){
      x.fillStyle='rgba('+(R1()<0.5?'255,248,238,':'0,0,0,')+(0.012+R1()*0.035).toFixed(3)+')';
      x.beginPath();
      x.ellipse(R1()*w,R1()*h,10+R1()*70,6+R1()*34,R1()*3,0,6.3); x.fill();
    }
    for(var j=0;j<4200;j++){
      x.fillStyle='rgba('+(R1()<0.5?'255,255,255,':'0,0,0,')+(R1()*0.05).toFixed(3)+')';
      x.fillRect(R1()*w,R1()*h,1.4,1.4);
    }
    var g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'rgba(255,225,190,.05)'); g.addColorStop(1,'rgba(0,0,0,.20)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
  },[2.6,1.5]);
}
function screenTex(kind,accent){
  return tex(320,200,function(x,w,h){
    var A=accent||COL.amber;
    /* a dark working screen with a few bright accents: at 25px on a phone the accents
       are what reads, and they are what the bloom picks up. */
    x.fillStyle='#0a0e14'; x.fillRect(0,0,w,h);
    var bg=x.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'rgba(58,76,102,.55)'); bg.addColorStop(0.55,'rgba(22,30,42,.25)');
    bg.addColorStop(1,'rgba(6,8,12,0)');
    x.fillStyle=bg; x.fillRect(0,0,w,h);
    /* window chrome */
    x.fillStyle='rgba(255,255,255,.07)'; x.fillRect(0,0,w,17);
    x.fillStyle=A; x.fillRect(0,16,w,2);
    for(var d=0;d<3;d++){ x.fillStyle='rgba(255,255,255,.26)'; x.beginPath(); x.arc(10+d*9,8,2.1,0,6.3); x.fill(); }
    x.fillStyle=A; x.fillRect(w-52,6,42,4);
    var dim='rgba(146,172,204,.26)', mid='rgba(170,196,226,.46)';

    if(kind==='code'){
      x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(0,18,58,h-18);
      x.fillStyle=mid;
      for(var f=0;f<9;f++) x.fillRect(8,26+f*14,24+((f*7)%14),3);
      var cols=['#8CC6A2','#E8A45F','#8FB4E8','rgba(150,175,205,.45)'];
      for(var l=0;l<12;l++){
        x.fillStyle=cols[l%4];
        x.fillRect(66+((l%4)*13),24+l*13,44+((l*53)%150),4);
      }
      x.fillStyle='#ffffff'; x.fillRect(66+13+40+58,24+6*13,3,12);
    } else if(kind==='dash'){
      for(var c=0;c<3;c++){
        var cx0=9+c*(w-18)/3;
        x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(cx0,23,(w-18)/3-6,34);
        x.fillStyle=A; x.fillRect(cx0+5,28,14,4);
        x.fillStyle='#f4f7fb'; x.fillRect(cx0+5,36,26,10);
        x.fillStyle=dim; x.fillRect(cx0+5,49,16,3);
      }
      x.fillStyle='rgba(255,255,255,.04)'; x.fillRect(9,63,w-18,66);
      var bars=[0.42,0.68,0.35,0.82,0.55,0.74,0.48,0.9];
      for(var b=0;b<8;b++){
        var bh=bars[b]*44;
        x.fillStyle=b>5?A:'rgba(140,198,162,.72)';
        x.fillRect(22+b*31,120-bh,16,bh);
      }
      x.strokeStyle='#8FB4E8'; x.lineWidth=2.4; x.beginPath();
      for(var p2=0;p2<9;p2++){ var px=18+p2*33, py=104+Math.sin(p2*1.3)*8-p2*1.6; p2?x.lineTo(px,py):x.moveTo(px,py); }
      x.stroke();
      for(var r=0;r<3;r++){
        x.fillStyle='rgba(255,255,255,.035)'; x.fillRect(9,133+r*19,w-18,14);
        x.fillStyle=mid; x.fillRect(15,137+r*19,52+((r*40)%80),4);
        x.fillStyle=r===0?A:'rgba(140,198,162,.7)'; x.fillRect(w-40,137+r*19,22,4);
      }
    } else if(kind==='chat'){
      x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(0,18,78,h-18);
      for(var u=0;u<7;u++){
        x.fillStyle=u===1?'rgba(232,164,95,.85)':'rgba(255,255,255,.10)';
        x.fillRect(7,24+u*18,62,12);
      }
      for(var m=0;m<5;m++){
        var mine=m%2===0;
        var bw2=86+((m*37)%84), bx2=mine?86:w-8-bw2;
        x.fillStyle=mine?'rgba(232,164,95,.92)':'rgba(255,255,255,.09)';
        x.fillRect(bx2,24+m*30,bw2,22);
        x.fillStyle=mine?'rgba(20,14,8,.65)':'rgba(190,210,235,.35)';
        x.fillRect(bx2+6,30+m*30,bw2*0.5,3);
        x.fillStyle=mine?'rgba(20,14,8,.35)':'rgba(190,210,235,.18)';
        x.fillRect(bx2+6,37+m*30,bw2*0.7,3);
      }
    } else if(kind==='grid'){
      for(var gy=0;gy<2;gy++) for(var gx=0;gx<3;gx++){
        var X=10+gx*100, Y=24+gy*84;
        x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(X,Y,92,76);
        var gg=x.createLinearGradient(X,Y,X+92,Y+76);
        gg.addColorStop(0,'rgba(232,140,70,'+(0.55+((gx+gy)%3)*0.10).toFixed(2)+')');
        gg.addColorStop(1,'rgba(60,92,124,.75)');
        x.fillStyle=gg; x.fillRect(X+4,Y+4,84,54);
        x.fillStyle=mid; x.fillRect(X+4,Y+62,58,4);
        x.fillStyle=dim; x.fillRect(X+4,Y+69,38,3);
      }
    } else if(kind==='vid'){
      var vg=x.createLinearGradient(10,24,w-10,116);
      vg.addColorStop(0,'#ff9a4d'); vg.addColorStop(0.55,'#7c3f22'); vg.addColorStop(1,'#191219');
      x.fillStyle=vg; x.fillRect(10,24,w-20,92);
      x.fillStyle='rgba(255,255,255,.95)';
      x.beginPath(); x.moveTo(w/2-9,h/2-3); x.lineTo(w/2-9,h/2+15); x.lineTo(w/2+10,h/2+6); x.closePath(); x.fill();
      x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(10,122,w-20,34);
      var clips=[[6,40,'#e8a45f'],[50,26,'#7fa9a0'],[80,54,'#c8a9b6'],[138,32,'#e8a45f'],[174,44,'#8cc6a2']];
      clips.forEach(function(c){ x.fillStyle=c[2]; x.globalAlpha=0.75; x.fillRect(14+c[0],126,c[1],26); });
      x.globalAlpha=1;
      x.fillStyle='#fff'; x.fillRect(14+18,124,2,30);
      x.fillStyle='rgba(255,255,255,.22)';
      for(var tl=0;tl<20;tl++) x.fillRect(12+tl*15,166,11,2);
    } else if(kind==='ui'){
      x.fillStyle='rgba(255,255,255,.055)'; x.fillRect(9,22,w-18,40);
      x.fillStyle=A; x.fillRect(15,30,46,6);
      x.fillStyle=mid; x.fillRect(15,42,w-50,3);
      x.fillStyle=dim; x.fillRect(15,49,w-70,3);
      x.fillStyle='rgba(232,164,95,.9)'; x.fillRect(15,57,34,8);
      for(var row2=0;row2<3;row2++) for(var col2=0;col2<3;col2++){
        x.fillStyle='rgba(255,255,255,.045)';
        x.fillRect(9+col2*100,70+row2*42,94,36);
        x.fillStyle='rgba(232,164,95,'+(0.30+((row2+col2)%3)*0.16).toFixed(2)+')';
        x.fillRect(13+col2*100,74+row2*42,24,24);
        x.fillStyle=mid;
        x.fillRect(44+col2*100,78+row2*42,48,4);
        x.fillStyle=dim;
        x.fillRect(44+col2*100,86+row2*42,34,4);
      }
    } else { /* doc */
      x.fillStyle='rgba(255,255,255,.06)'; x.fillRect(8,22,w-16,h-28);
      x.fillStyle=A; x.fillRect(14,30,50,6);
      for(var dl=1;dl<11;dl++){
        x.fillStyle='rgba(170,196,226,'+(0.30-((dl%3)*0.06)).toFixed(2)+')';
        x.fillRect(14,42+dl*13,w-28-((dl%4)*34),4);
      }
    }
    /* glass sheen over the panel */
    var sh=x.createLinearGradient(0,0,w,h);
    sh.addColorStop(0,'rgba(255,255,255,.10)'); sh.addColorStop(0.45,'rgba(255,255,255,0)');
    x.fillStyle=sh; x.fillRect(0,0,w,h);
  });
}
function posterTex(seed){
  return tex(200,280,function(x,w,h){
    var R1=rnd(seed*53+11);
    var pal=[['#141210','#E8A45F'],['#1a1512','#FF7A2F'],['#12181c','#8CC6A2'],['#1b1216','#E0B27A']];
    var p=pal[seed%4];
    x.fillStyle=p[0]; x.fillRect(0,0,w,h);
    if(seed%3===0){
      x.fillStyle=p[1]; x.beginPath(); x.arc(w*0.5,h*0.42,w*0.30,0,6.3); x.fill();
      x.fillStyle=p[0]; x.beginPath(); x.arc(w*0.5,h*0.42,w*0.13,0,6.3); x.fill();
    } else if(seed%3===1){
      x.fillStyle=p[1];
      for(var i=0;i<7;i++) x.fillRect(16,30+i*26,w-32-(i%3)*26,12);
      x.fillStyle=p[0]; x.fillRect(16,30+3*26,w-32-26,4);
    } else {
      x.fillStyle=p[1]; x.fillRect(18,26,w-36,h*0.5);
      x.fillStyle=p[0];
      for(var j=0;j<5;j++) x.fillRect(18,26+j*(h*0.5/5),w-36,3);
    }
    x.fillStyle='rgba(255,255,255,.75)';
    x.fillRect(16,h-46,60,4); x.fillRect(16,h-36,40,3);
    x.fillStyle=p[1]; x.fillRect(16,h-24,24,3);
  });
}
function wordmarkTex(){
  return tex(1024,320,function(x,w,h){
    x.clearRect(0,0,w,h);
    x.fillStyle=COL.amber;
    /* the Z */
    x.save(); x.translate(70,40); x.scale(1,1);
    x.beginPath();
    x.moveTo(0,0); x.lineTo(150,0); x.lineTo(150,34); x.lineTo(56,206); x.lineTo(150,206);
    x.lineTo(150,240); x.lineTo(0,240); x.lineTo(0,206); x.lineTo(94,34); x.lineTo(0,34);
    x.closePath(); x.fill(); x.restore();
    x.font='700 128px Arial, Helvetica, sans-serif';
    x.fillStyle='rgba(240,235,228,.92)';
    x.fillText('ZORG', 190, 150);
    x.font='500 46px Arial, Helvetica, sans-serif';
    x.fillStyle=COL.amber;
    x.fillText('O S', 196, 216);
    x.fillStyle='rgba(255,255,255,.16)';
    x.fillRect(196,236,300,3);
  });
}

function posterTex(){
  /* a poster of our own work, drawn in code so it cannot arrive blank on the wall */
  var cv=document.createElement('canvas'); cv.width=1900; cv.height=1100;
  var x=cv.getContext('2d');
  var shots=[['f1.jpg','Bariq Dental'],['f3.jpg','Nar Smouha'],['f6.jpg','Smile Care'],['f9.jpg','ZORG Site']];
  var urls=['bariq-dental-demo.surge.sh','nar-smouha.surge.sh','smile-care-demo-eg.surge.sh','nourmagdy864-lang.github.io/zorg-site'];
  var imgs=[];
  function draw(){
    var bg=x.createLinearGradient(0,0,1900,1100);
    bg.addColorStop(0,'#12161b'); bg.addColorStop(0.55,'#1b1a18'); bg.addColorStop(1,'#2a1c14');
    x.fillStyle=bg; x.fillRect(0,0,1900,1100);
    x.fillStyle='#f5a45c'; x.fillRect(0,0,1900,16);
    x.fillStyle='#ffffff'; x.font='bold 150px Arial,Helvetica,sans-serif'; x.fillText('ZORG',90,220);
    x.fillStyle='#f5a45c'; x.font='bold 74px Arial,Helvetica,sans-serif'; x.fillText('OS',612,220);
    x.fillStyle='rgba(255,255,255,0.86)'; x.font='600 62px Arial,Helvetica,sans-serif'; x.fillText('SITES WE BUILT',92,320);
    x.fillStyle='rgba(255,255,255,0.16)'; x.fillRect(92,356,1716,3);
    for(var i=0;i<4;i++){
      var bx0=92+i*430, by0=400;
      x.fillStyle='rgba(255,255,255,0.07)'; x.fillRect(bx0-10,by0-10,390,300);
      if(imgs[i]&&imgs[i].complete&&imgs[i].naturalWidth){ x.drawImage(imgs[i],bx0,by0,370,240); }
      else { x.fillStyle='#2b3138'; x.fillRect(bx0,by0,370,240); }
      x.fillStyle='#ffffff'; x.font='600 40px Arial,Helvetica,sans-serif'; x.fillText(shots[i][1],bx0,by0+298);
      x.fillStyle='rgba(245,164,92,0.95)'; x.font='400 26px Arial,Helvetica,sans-serif'; x.fillText(urls[i],bx0,by0+344);
    }
    x.fillStyle='rgba(255,255,255,0.45)'; x.font='400 30px Arial,Helvetica,sans-serif';
    x.fillText('zorg-os  -  work in production',92,1060);
    t.needsUpdate=true;
  }
  var t=new T.CanvasTexture(cv); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
  for(var i=0;i<4;i++){
    (function(i){ var im=new Image(); im.onload=function(){ draw(); }; im.src='./media/work/'+shots[i][0]; imgs[i]=im; })(i);
  }
  draw();
  return t;
}
function whiteboardTex(){
  return tex(512,300,function(x,w,h){
    x.fillStyle='#cfd3cd'; x.fillRect(0,0,w,h);
    var g=x.createLinearGradient(0,0,w,h);
    g.addColorStop(0,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(120,130,130,.22)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
    var R1=rnd(23);
    x.strokeStyle='rgba(40,60,80,.75)'; x.lineWidth=3;
    for(var i=0;i<4;i++){ x.beginPath(); x.moveTo(30,40+i*54); x.lineTo(180+R1()*120,40+i*54); x.stroke(); }
    x.strokeStyle='rgba(180,70,50,.8)';
    x.beginPath(); x.arc(380,110,54,0,6.3); x.stroke();
    x.beginPath(); x.moveTo(380,56); x.lineTo(380,164); x.moveTo(326,110); x.lineTo(434,110); x.stroke();
    x.strokeStyle='rgba(30,40,50,.7)';
    for(var b=0;b<5;b++){ x.strokeRect(300+b*0,240,0,0); }
    x.fillStyle='rgba(40,60,80,.6)';
    for(var l=0;l<3;l++) x.fillRect(300,196+l*22,120-l*24,4);
    x.fillStyle='rgba(180,120,40,.85)'; x.fillRect(30,250,180,5);
    x.fillStyle='rgba(40,60,80,.5)'; x.fillRect(30,262,120,4);
  });
}
function rugTex(kind){
  return tex(256,256,function(x,w,h){
    var R1=rnd(31);
    if(kind==='lounge'){
      x.fillStyle='#3a302a'; x.fillRect(0,0,w,h);
      x.fillStyle='rgba(232,164,95,.34)'; x.fillRect(0,0,w,12); x.fillRect(0,h-12,w,12);
      x.fillStyle='rgba(232,164,95,.16)'; x.fillRect(0,22,w,5);
      for(var i=0;i<3000;i++){ x.fillStyle='rgba(255,255,255,'+(R1()*0.03).toFixed(3)+')'; x.fillRect(R1()*w,R1()*h,2,2); }
    } else {
      x.fillStyle='#1e2429'; x.fillRect(0,0,w,h);
      for(var j=0;j<14;j++){
        x.fillStyle='rgba(255,255,255,'+(0.015+R1()*0.02).toFixed(3)+')';
        x.fillRect(0,j*19,w,9);
      }
      x.fillStyle='rgba(232,164,95,.10)'; x.fillRect(0,0,w,6); x.fillRect(0,h-6,w,6);
    }
  },[1,1]);
}
function seaTex(){
  return tex(1024,512,function(x,w,h){
    var g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#33455c');       /* far */
    g.addColorStop(0.18,'#3d4d60');
    g.addColorStop(0.34,'#405266');
    g.addColorStop(0.50,'#2b4450');
    g.addColorStop(0.70,'#16272f');
    g.addColorStop(1,'#0a1016');       /* near */
    x.fillStyle=g; x.fillRect(0,0,w,h);
    var R1=rnd(13);
    /* swell: long horizontal strokes, denser and shorter toward the top */
    for(var i=0;i<1400;i++){
      var t=Math.pow(R1(),0.75);
      var y=t*h*0.78;
      var len=(10+R1()*120)*(1-t*0.55);
      var cx=R1()*w;
      var a=(0.03+R1()*0.09)*(1-t*0.35);
      x.fillStyle=(R1()<0.45?'rgba(255,214,170,':'rgba(10,20,28,')+a.toFixed(3)+')';
      x.fillRect(cx,y,len,1.2+R1()*2.2);
    }
    /* the sun's path on the water */
    var sp=x.createRadialGradient(w*0.52,0,4,w*0.52,0,w*0.34);
    sp.addColorStop(0,'rgba(255,236,206,.34)');
    sp.addColorStop(0.28,'rgba(255,196,140,.16)');
    sp.addColorStop(1,'rgba(255,170,90,0)');
    x.fillStyle=sp; x.fillRect(0,0,w,h*0.55);
    for(var j=0;j<520;j++){
      var t2=Math.pow(R1(),1.5);
      var yy=t2*h*0.45;
      var cx2=w*0.52+(R1()-0.5)*(40+yy*2.6);
      x.fillStyle='rgba(255,'+(200+R1()*55|0)+','+(150+R1()*70|0)+','+(0.05+R1()*0.26*(1-t2)).toFixed(3)+')';
      x.fillRect(cx2,yy,3+R1()*22*(1-t2),1.6);
    }
    /* dark troughs for depth */
    for(var k=0;k<60;k++){
      var yk=h*0.08+k*(h*0.014);
      x.fillStyle='rgba(14,12,18,'+(0.06+k*0.004).toFixed(3)+')';
      x.fillRect(0,yk,w,1.4);
    }
  },[1,1]);
}
function skyTex(){
  return tex(512,128,function(x,w,h){
    var g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#070b14');
    g.addColorStop(0.20,'#0d1524');
    g.addColorStop(0.40,'#1b2a42');
    g.addColorStop(0.60,'#2f4058');
    g.addColorStop(0.74,'#45506a');
    g.addColorStop(0.82,'#6a5150');
    g.addColorStop(0.88,'#4a4a58');
    g.addColorStop(0.92,'#3a4a5e');
    g.addColorStop(1,'#33455c');
    x.fillStyle=g; x.fillRect(0,0,w,h);
    /* one soft warm glow above the horizon, never a hard band */
    var wg=x.createRadialGradient(w*0.52,h*1.05,2,w*0.52,h*1.05,w*0.5);
    wg.addColorStop(0,'rgba(255,168,110,.20)');
    wg.addColorStop(0.45,'rgba(255,150,96,.07)');
    wg.addColorStop(1,'rgba(255,140,80,0)');
    x.fillStyle=wg; x.fillRect(0,0,w,h);
  },[1,1]);
}
function bokehTex(){
  return tex(1024,160,function(x,w,h){
    var R1=rnd(91);
    for(var i=0;i<240;i++){
      var cx=R1()*w, cy=h*0.34+R1()*h*0.5;
      var r=3+R1()*15;
      var warm=R1()<0.8;
      var a=0.05+R1()*0.15;
      var gr=x.createRadialGradient(cx,cy,0,cx,cy,r);
      gr.addColorStop(0,(warm?'rgba(255,214,164,':'rgba(190,214,255,')+a.toFixed(3)+')');
      gr.addColorStop(0.55,(warm?'rgba(255,186,120,':'rgba(160,190,240,')+(a*0.4).toFixed(3)+')');
      gr.addColorStop(1,'rgba(0,0,0,0)');
      x.fillStyle=gr; x.beginPath(); x.arc(cx,cy,r,0,6.3); x.fill();
    }
  },[1,1]);
}
function steamTex(){
  return tex(64,64,function(x,w,h){
    var g=x.createRadialGradient(w/2,h*0.72,1,w/2,h*0.5,w*0.5);
    g.addColorStop(0,'rgba(255,255,255,.55)');
    g.addColorStop(0.5,'rgba(255,255,255,.16)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
  },[1,1]);
}
function contactTex(){
  return tex(128,128,function(x,w,h){
    var g=x.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);
    g.addColorStop(0,'rgba(0,0,0,.9)'); g.addColorStop(0.5,'rgba(0,0,0,.38)'); g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
  });
}
function glowTex(){
  return tex(128,128,function(x,w,h){
    var g=x.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
    g.addColorStop(0,'rgba(255,255,255,.9)'); g.addColorStop(0.35,'rgba(255,255,255,.30)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
  });
}
function initTex(){
  TX.contact=contactTex();
  TX.glow=glowTex();
  TX.floor=floorTex();
  TX.deck=deckTex();
  TX.wall=wallTex();
  TX.rugLounge=rugTex('lounge');
  TX.rugStudio=rugTex('studio');
  TX.sea=seaTex(); TX.sky=skyTex();
  TX.bokeh=bokehTex(); TX.steam=steamTex();
  TX.sea.wrapS=TX.sea.wrapT=T.RepeatWrapping; TX.sea.repeat.set(5,2); TX.deck.repeat.set(4.2,2.2);
  TX.board=whiteboardTex();
  TX.poster=posterTex();
  TX.mark=wordmarkTex();
  TX.posters=[posterTex(0),posterTex(1),posterTex(2),posterTex(3)];
  TX.screens={};
  ['dash','code','chat','grid','vid','ui','doc','work'].forEach(function(k){
    TX.screens[k]=screenTex(k, k==='code'?'#8CC6A2':(k==='grid'?'#E8A45F':COL.amber));
  });
}

/* ---------------------------------------------------------------- shell */
function glassTex(){
  return tex(64,256,function(x,w,h){
    x.clearRect(0,0,w,h);
    var g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'rgba(190,225,240,.30)');
    g.addColorStop(0.35,'rgba(150,190,210,.10)');
    g.addColorStop(1,'rgba(120,160,190,.22)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(255,255,255,.22)'; x.lineWidth=6;
    x.beginPath(); x.moveTo(-10,h*0.95); x.lineTo(w+10,h*0.30); x.stroke();
    x.strokeStyle='rgba(255,255,255,.10)'; x.lineWidth=2;
    x.beginPath(); x.moveTo(-10,h*0.80); x.lineTo(w+10,h*0.18); x.stroke();
  });
}
var GLASS=null, RAILG=null;
/* the balcony rail glass is outdoors, against a sunset: it has to be near-clear or it
   washes the sky behind it into a pale panel */
function railGlassMat(){
  if(!RAILG) RAILG=new T.MeshBasicMaterial({color:0xa8c6d6,transparent:true,opacity:0.05,
    depthWrite:false,side:T.DoubleSide});
  return RAILG;
}
function glassMat(){
  /* the balcony view looks out through these panes: any tint at all reads as a vertical band
     across the sky, so they are near-clear and carry no texture */
  if(!GLASS) GLASS=new T.MeshBasicMaterial({color:new T.Color('#cfe0ee'),transparent:true,opacity:0.05,
    depthWrite:false,side:T.DoubleSide});
  return GLASS;
}
function wallPanel(w,h,d,x,y,z,m){
  var mesh=boxMesh(w,h,d,m||mat(COL.wall,0.96));
  mesh.position.set(x,y,z); mesh.receiveShadow=true; mesh.castShadow=false;
  return mesh;
}

function buildShell(){
  var g=new T.Group();
  var w=R.x1-R.x0, d=R.z1-R.z0, h=R.h, cx=(R.x0+R.x1)/2, cz=(R.z0+R.z1)/2;

  /* floor */
  var floorMat=new T.MeshStandardMaterial({map:TX.floor,color:new T.Color('#c9d2de'),roughness:0.46,metalness:0.06});
  var floor=new T.Mesh(new T.PlaneGeometry(w,d),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.set(cx,0.001,cz); floor.receiveShadow=true; g.add(floor);
  /* a thin dark apron so the near cut edge is not a raw plane */
  var lip=boxMesh(w,0.09,0.10,mat('#15120f',0.9));
  lip.position.set(cx,-0.045,R.z1+0.03); g.add(lip);

  /* side walls */
  var wallM=mat('#1f242e',0.97);
  var wt=0.16;
  g.add(wallPanel(wt,h,d+wt*2,R.x0-wt/2,h/2,cz,wallM));
  g.add(wallPanel(wt,h,d+wt*2,R.x1+wt/2,h/2,cz,wallM));
  /* wall tops read as thickness from above */
  var capM=mat('#121110',0.9);
  g.add(wallPanel(wt+0.04,0.05,d+wt*2+0.04,R.x0-wt/2,h,cz,capM));
  g.add(wallPanel(wt+0.04,0.05,d+wt*2+0.04,R.x1+wt/2,h,cz,capM));
  /* skirting */
  var led=new T.Mesh(new T.BoxGeometry(0.03,0.02,d-0.4),new T.MeshBasicMaterial({color:new T.Color('#ff9a4d')}));
  led.position.set(R.x0+0.04,0.10,cz); g.add(led);
  var ledGlow=new T.Mesh(new T.PlaneGeometry(1.1,d-0.4),glowMat('#ff8a3c',0.10));
  ledGlow.rotation.x=-Math.PI/2; ledGlow.position.set(R.x0+0.45,0.012,cz); g.add(ledGlow);
  var sk=mat('#141312',0.85);
  g.add(wallPanel(0.03,0.09,d,R.x0+0.02,0.045,cz,sk));
  g.add(wallPanel(0.03,0.09,d,R.x1-0.02,0.045,cz,sk));

  /* ---- back wall: glass to the sea, with one opening ---- */
  var zc=R.z0-wt/2;
  var mull=mat('#0f1112',0.5,0.35);
  var doorX=[0.55,2.35];              /* the open sliding door */
  var bays=[[R.x0,doorX[0]],[doorX[1],R.x1]];
  bays.forEach(function(b){
    var bw=b[1]-b[0];
    var glass=new T.Mesh(new T.PlaneGeometry(bw-0.04,h-0.10),glassMat());
    glass.position.set((b[0]+b[1])/2,h/2,R.z0); g.add(glass);
    /* mullions */
    var n=Math.max(1,Math.round(bw/1.45));
    for(var i=0;i<=n;i++){
      var mx=b[0]+(bw*i/n);
      g.add(wallPanel(0.05,h,0.09,mx,h/2,R.z0,mull));
    }
    /* head + sill rails */
    g.add(wallPanel(bw,0.10,0.10,(b[0]+b[1])/2,h-0.05,R.z0,mull));
    g.add(wallPanel(bw,0.06,0.10,(b[0]+b[1])/2,0.03,R.z0,mull));
  });
  /* the parked door panel, slid open against the right bay */
  var dg=new T.Mesh(new T.PlaneGeometry(1.7,h-0.14),glassMat());
  dg.position.set(doorX[0]-0.90,h/2,R.z0+0.09); g.add(dg);
  g.add(wallPanel(1.8,0.07,0.07,doorX[0]-0.90,h-0.09,R.z0+0.09,mull));
  g.add(wallPanel(1.8,0.07,0.07,doorX[0]-0.90,0.06,R.z0+0.09,mull));
  g.add(wallPanel(0.05,h,0.06,doorX[0]-0.06,h/2,R.z0+0.09,mull));
  g.add(wallPanel(0.05,h,0.06,doorX[0]-1.78,h/2,R.z0+0.09,mull));
  /* door track */
  g.add(wallPanel(w,0.03,0.16,cx,h-0.02,R.z0+0.04,mat('#0c0e0f',0.6,0.3)));

  /* wall art on the studio wall */
  var mark=new T.Mesh(new T.PlaneGeometry(3.2,1.0),
    new T.MeshBasicMaterial({map:TX.mark,transparent:true}));
  mark.position.set(R.x0+0.03,2.02,2.10); mark.rotation.y=Math.PI/2; g.add(mark);

  var p1=new T.Mesh(new T.PlaneGeometry(0.62,0.86),
    new T.MeshStandardMaterial({map:TX.posters[1],roughness:0.85}));
  p1.position.set(R.x1-0.03,1.80,3.60); p1.rotation.y=-Math.PI/2; g.add(p1);
  var p2=new T.Mesh(new T.PlaneGeometry(0.52,0.72),
    new T.MeshStandardMaterial({map:TX.posters[2],roughness:0.85}));
  p2.position.set(R.x1-0.03,1.80,4.25); p2.rotation.y=-Math.PI/2; g.add(p2);
  var p3=new T.Mesh(new T.PlaneGeometry(0.66,0.92),
    new T.MeshStandardMaterial({map:TX.posters[3],roughness:0.85}));
  p3.position.set(R.x1-0.03,1.78,-1.60); p3.rotation.y=-Math.PI/2; g.add(p3);

  /* a wide poster of our own work on the right wall */
  var wb=new T.Group();
  var wbmat=new T.MeshStandardMaterial({map:TX.poster,roughness:0.62,metalness:0.0,
    emissiveMap:TX.poster,emissive:new T.Color('#ffffff'),emissiveIntensity:0.26});
  var board=new T.Mesh(new T.PlaneGeometry(1.9,1.1),wbmat);
  board.rotation.y=-Math.PI/2; board.position.set(0,0,0); wb.add(board);
  /* the backing board sits behind the poster, not in front of it: at -0.035 it covered the
     poster completely and the blank board was all anyone could see */
  var frame=boxMesh(0.06,1.18,1.98,mat('#3d3f3e',0.7));
  frame.position.set(0.045,0,0); wb.add(frame);
  var tray=boxMesh(0.10,0.04,1.9,mat('#4a4c4b',0.8));
  tray.position.set(0.02,-0.60,0); wb.add(tray);
  wb.position.set(R.x1-0.08,1.62,0.90); g.add(wb);

  return g;
}

/* ---------------------------------------------------------------- balcony + sea */
function buildBalcony(){
  var g=new T.Group();
  var w=R.x1-R.x0, cx=(R.x0+R.x1)/2, d=BAL.z1-BAL.z0, cz=(BAL.z0+BAL.z1)/2;
  /* deck */
  var deckMat=new T.MeshStandardMaterial({map:TX.deck,color:new T.Color('#7a5537'),roughness:0.78,metalness:0.02});
  var deck=new T.Mesh(new T.PlaneGeometry(w,d),deckMat);
  deck.userData.deck=true; if(qn('dbgdeck',0)===1){ deckMat.color.set('#00ff00'); deckMat.emissive=new T.Color('#00aa00'); deckMat.emissiveIntensity=0.6; }
  deck.rotation.x=-Math.PI/2; deck.position.set(cx,-0.005,cz); deck.receiveShadow=true; g.add(deck);
  /* slab edge + underside */
  g.add(addBox(g,w+0.3,0.42,0.24,cx,-0.24,BAL.z0-0.06,mat('#1d1a17',0.9)));
  g.add(addBox(g,0.24,0.42,d,cx,0,R.z0,mat('#1d1a17',0.9)));
  /* railing: posts + glass + timber cap */
  var postM=mat('#15181a',0.55,0.4), capM=mat('#1f2429',0.72,0.28);
  function rail(x0,z0,x1,z1,fr){
    var len=Math.sqrt(Math.pow(x1-x0,2)+Math.pow(z1-z0,2));
    var fr2=fr||null;
    var n=Math.max(1,Math.round(len/1.6));
    for(var i=0;i<=(fr2?fr2.length-1:n);i++){
      var t=fr2?fr2[i]:(i/n);
      var px=x0+(x1-x0)*t, pz=z0+(z1-z0)*t;
      g.add(addBox(g,0.034,1.02,0.034,px,0.51,pz,postM));
    }
    /* the rail is posts and balusters only: a glass pane at this distance just tints half the
       sea and leaves the other half clear, which reads as two different bodies of water */
    var gl=new T.Mesh(new T.PlaneGeometry(len,0.90),railGlassMat());
    gl.position.set((x0+x1)/2,0.50,(z0+z1)/2);
    gl.rotation.y=Math.atan2(x1-x0,z1-z0)+Math.PI/2; gl.userData.glassPanel=true; gl.visible=false; g.add(gl);
    /* thin dark balusters: the silhouette the balcony view needs under the top rail */
    var balG=new T.Group(); balG.userData.balusters=true; g.add(balG);
    var nb=Math.floor(len/0.115), bgeo=null;
    for(var bi=1;bi<nb;bi++){
      var t=bi/nb, bx=x0+(x1-x0)*t, bz2=z0+(z1-z0)*t;
      if(!bgeo) bgeo=new T.BoxGeometry(0.014,0.94,0.014);
      var bm=new T.Mesh(bgeo,postM); bm.position.set(bx,0.48,bz2); balG.add(bm);
    }
    var foot=boxMesh(len,0.07,0.09,postM);
    foot.position.set((x0+x1)/2,0.055,(z0+z1)/2);
    foot.rotation.y=Math.atan2(x1-x0,z1-z0)+Math.PI/2; g.add(foot);
    var cap=boxMesh(len,0.06,0.10,capM);
    cap.position.set((x0+x1)/2,1.03,(z0+z1)/2);
    cap.rotation.y=Math.atan2(x1-x0,z1-z0)+Math.PI/2; g.add(cap);
  }
  /* the deck has to read as timber from every yaw, not only from the end */
  var dl=new T.PointLight('#ffd9b8',2.6,10,2.0); dl.position.set(cx,1.7,cz+0.6); g.add(dl);
  var dl2=new T.PointLight('#ffcfa8',1.5,7,2.0); dl2.position.set(cx-1.4,1.1,BAL.z0+0.5); g.add(dl2);
  /* the front rail keeps its posts off the centre line: one dead ahead cuts the sea in two */
  rail(R.x0,BAL.z0,R.x1,BAL.z0,[0,0.315,0.685,1]);
  rail(R.x0,BAL.z0,R.x0,BAL.z1);
  rail(R.x1,BAL.z0,R.x1,BAL.z1);

  /* loungers */
  function lounger(x,z,rot){
    var L=new T.Group(); L.position.set(x,0,z); L.rotation.y=rot;
    var wood=mat('#6b4c33',0.78);
    var fab=new T.MeshStandardMaterial({color:new T.Color('#6e6c66'),roughness:0.99,metalness:0});
    var fab2=new T.MeshStandardMaterial({color:new T.Color('#585650'),roughness:0.99,metalness:0});
    [-1,1].forEach(function(sd){
      L.add(addBox(L,0.045,0.06,1.42,sd*0.315,0.315,-0.06,wood));
    });
    [[-0.30,-0.62],[0.30,-0.62],[-0.30,0.50],[0.30,0.50]].forEach(function(q){
      L.add(addBox(L,0.045,0.30,0.045,q[0],0.15,q[1],wood));
    });
    for(var sl=0;sl<5;sl++){
      L.add(addBox(L,0.585,0.022,0.19,0,0.348,-0.54+sl*0.215,wood));
    }
    var c1=new T.Mesh(new T.BoxGeometry(0.555,0.085,0.66),fab);
    c1.position.set(0,0.402,0.11); c1.castShadow=true; L.add(c1);
    var c2=new T.Mesh(new T.BoxGeometry(0.535,0.052,0.64),fab);
    c2.position.set(0,0.458,0.11); L.add(c2);
    var seam=boxMesh(0.55,0.009,0.013,fab2); seam.position.set(0,0.476,-0.14); L.add(seam);
    var back=new T.Group(); back.position.set(0,0.40,-0.235); back.rotation.x=-0.60; L.add(back);
    [-1,1].forEach(function(sd){
      back.add(addBox(back,0.045,0.055,0.72,sd*0.315,0.02,-0.34,wood));
    });
    var b1=new T.Mesh(new T.BoxGeometry(0.555,0.072,0.70),fab);
    b1.position.set(0,0.062,-0.34); b1.castShadow=true; back.add(b1);
    var b2=new T.Mesh(new T.BoxGeometry(0.535,0.046,0.685),fab);
    b2.position.set(0,0.112,-0.34); back.add(b2);
    var bseam=boxMesh(0.55,0.008,0.012,fab2); bseam.position.set(0,0.128,-0.62); back.add(bseam);
    var pil=new T.Mesh(new T.BoxGeometry(0.30,0.095,0.17),mat('#7d6244',0.95));
    pil.position.set(0,0.175,-0.18); pil.rotation.x=0.06; back.add(pil);
    L.add(contact(0,0.004,0,1.2,1.8,0.35));
    return L;
  }
  var furn=new T.Group(); furn.userData.balconyFurn=true; g.add(furn);
  furn.add(lounger(-1.95,-5.95,0.05));
  furn.add(lounger(-0.65,-5.95,0.02));
  /* low table between the loungers: a real top on three splayed legs */
  var tt=new T.Group(); tt.position.set(0.62,0,-5.92);
  var ttop=new T.Mesh(new T.CylinderGeometry(0.30,0.30,0.045,22),mat('#6b4c33',0.55));
  ttop.position.y=0.40; ttop.castShadow=true; tt.add(ttop);
  var trim=new T.Mesh(new T.CylinderGeometry(0.305,0.305,0.012,22),mat('#2a2320',0.6));
  trim.position.y=0.378; tt.add(trim);
  for(var li=0;li<3;li++){
    var la=li*2.094+0.6;
    var lg=new T.Mesh(new T.CylinderGeometry(0.017,0.021,0.39,8),mat('#1b1d1f',0.45,0.5));
    lg.position.set(Math.cos(la)*0.185,0.19,Math.sin(la)*0.185);
    lg.rotation.z=Math.cos(la)*0.10; lg.rotation.x=-Math.sin(la)*0.10; tt.add(lg);
  }
  var tray=boxMesh(0.20,0.012,0.14,mat('#2c2a26',0.7)); tray.position.set(-0.09,0.428,0.03); tt.add(tray);
  var cup=new T.Mesh(geo('tcup',function(){ return new T.CylinderGeometry(0.042,0.036,0.095,12); }),mat('#c9c2b3',0.55));
  cup.position.set(0.09,0.47,0.04); tt.add(cup);
  tt.add(contact(0,0.004,0,1.0,1.0,0.3));
  furn.add(tt);
  /* planter with a palm on the balcony */
  furn.add(bigPlant(2.55,-6.15,1.05));
  furn.add(bigPlant(-2.65,-6.15,0.90));
  /* outdoor mat */
  var om=new T.Mesh(new T.PlaneGeometry(2.4,1.5),new T.MeshStandardMaterial({map:TX.rugStudio,roughness:0.98}));
  om.rotation.x=-Math.PI/2; om.position.set(-1.30,0.006,-5.95); furn.add(om);
  /* string lights along the rail (hidden in the balcony view: they read as blobs on the water) */
  var lightsG=new T.Group(); lightsG.userData.plate=true; g.add(lightsG);
  var wire=mat('#101112',0.9);
  for(var i=0;i<9;i++){
    var x0=R.x0+0.4+i*(w-0.8)/9, x1=R.x0+0.4+(i+1)*(w-0.8)/9;
    var a=new T.Vector3(x0,1.34,BAL.z0+0.10), b=new T.Vector3(x1,1.34,BAL.z0+0.10);
    var mid=a.clone().add(b).multiplyScalar(0.5); mid.y-=0.14;
    var seg=boxMesh(0.012,0.012,0.012,wire); seg.position.copy(a);
    var seg2=boxMesh(0.012,0.012,0.012,wire); seg2.position.copy(b);
    lightsG.add(seg); lightsG.add(seg2);
    var bulb=new T.Mesh(geo('bulb2',function(){ return new T.SphereGeometry(0.022,8,6); }),
      new T.MeshBasicMaterial({color:new T.Color('#ffd9a0')}));
    bulb.position.copy(mid); lightsG.add(bulb);
    var gl=new T.Mesh(geo('bulbGlow',function(){ return new T.PlaneGeometry(0.20,0.20); }),glowMat('#ffb066',0.4));
    gl.position.copy(mid); gl.userData.billboard=true; lightsG.add(gl);
  }
  return g;
}

function buildSea(){
  var g=new T.Group();
  var sea=new T.Mesh(new T.PlaneGeometry(760,23),new T.MeshBasicMaterial({map:TX.sea}));
  sea.rotation.x=-Math.PI/2; sea.position.set(0,-2.0,-18.5); sea.userData.plate=true; g.add(sea);
  /* dusk backdrop: the sky meets the water at the far edge of the bay */
  /* far water: plain, and the fog does the blending, so there is no edge to see */
  var far=new T.Mesh(new T.PlaneGeometry(760,200),new T.MeshBasicMaterial({color:new T.Color('#33455c')}));
  far.rotation.x=-Math.PI/2; far.position.set(0,-2.004,-119); far.userData.plate=true; g.add(far);
  var sky=new T.Mesh(new T.PlaneGeometry(900,26),new T.MeshBasicMaterial({map:TX.sky,fog:false}));
  sky.position.set(0,9.0,-31.0); sky.userData.plate=true; g.add(sky);

  /* Stanley Bridge: a dark arch silhouette on the horizon, standing on the water at the
     far edge of the bay. no detail to squint at, just the shape you recognise. */
  (function(){
    var bg=new T.Group(); bg.userData.plate=true; g.add(bg);
    var BZ=-35.2, base=-2.0, archH=0.74, deckH=0.32, span=3.49, n=26, W=n*span;
    var dark=new T.MeshBasicMaterial({color:new T.Color('#0a0f18'),fog:false});
    var deck=boxMesh(W,deckH,1.76,dark); deck.position.set(0,base+archH+deckH/2,BZ); bg.add(deck);
    var rail=boxMesh(W,0.07,0.16,dark); rail.position.set(0,base+archH+deckH+0.03,BZ); bg.add(rail);
    var shape=new T.Shape();
    shape.moveTo(0,0); shape.lineTo(span,0); shape.lineTo(span,archH); shape.lineTo(0,archH); shape.lineTo(0,0);
    var hole=new T.Path();
    /* a wide shallow segmental arch: an elliptical head, not a semicircle */
    var inset=0.30, rx=(span-inset*2)/2, ry=archH*0.52, springY=archH*0.34;
    hole.moveTo(inset,0); hole.lineTo(inset,springY);
    hole.absellipse(span/2,springY,rx,ry,Math.PI,0,true);
    hole.lineTo(span-inset,0); hole.closePath();
    shape.holes.push(hole);
    var spanGeo=new T.ExtrudeGeometry(shape,{depth:1.64,bevelEnabled:false,curveSegments:10});
    for(var i=0;i<n;i++){
      var m=new T.Mesh(spanGeo,dark);
      m.position.set(-W/2+i*span,base,BZ-0.82); bg.add(m);
    }
    /* a handful of lights along the deck, for scale */
    var lm=new T.MeshBasicMaterial({color:new T.Color('#ffcf9a'),fog:false});
    var lg=new T.PlaneGeometry(0.22,0.10);
    for(var k=0;k<34;k++){
      var lx=-W/2+1.4+k*(W-2.8)/33;
      var l=new T.Mesh(lg,lm); l.position.set(lx,base+archH+deckH*0.5,BZ+0.90); bg.add(l);
    }
    /* the haze that makes it sit in the air rather than on a line */
    var hz=new T.Mesh(new T.PlaneGeometry(W+60,7.0),glowMat('#5d7896',0.10));
    hz.position.set(0,base+1.4,BZ+1.2); bg.add(hz);
  })();
  /* no invented shore: clean water fading into a graded sky, and the fog does the join */
  /* a couple of boats */
  function boat(x,z,s){
    var b=new T.Group(); b.position.set(x,-2.0,z); b.scale.setScalar(s);
    var hull=new T.Mesh(geo('hull',function(){ return new T.BoxGeometry(3.0,0.7,1.0); }),
      new T.MeshStandardMaterial({color:new T.Color('#241c18'),roughness:0.9}));
    hull.position.y=0.35; b.add(hull);
    var cabin=new T.Mesh(geo('cabin',function(){ return new T.BoxGeometry(1.2,0.6,0.7); }),mat('#2c2420',0.9));
    cabin.position.set(-0.3,0.95,0); b.add(cabin);
    var mast=new T.Mesh(geo('mast',function(){ return new T.CylinderGeometry(0.03,0.03,2.4,6); }),mat('#1a1614',0.9));
    mast.position.set(0.7,1.6,0); b.add(mast);
    var lamp=new T.Mesh(geo('boatlamp',function(){ return new T.SphereGeometry(0.09,7,6); }),
      new T.MeshBasicMaterial({color:new T.Color('#ffd9a0')}));
    lamp.position.set(0.7,2.75,0); b.add(lamp);
    return b;
  }
  /* no boats: at this distance they read as floating specks */
  return g;
}

/* ---------------------------------------------------------------- props */
function plant(x,z,s){
  var g=new T.Group(); g.position.set(x,0,z); g.scale.setScalar(Math.min(s||1,0.55));
  var pot=new T.Mesh(geo('pot',function(){ return new T.CylinderGeometry(0.19,0.15,0.30,14); }),mat('#3a332d',0.85));
  pot.position.y=0.15; pot.castShadow=true; pot.receiveShadow=true; g.add(pot);
  var soil=new T.Mesh(geo('soil',function(){ return new T.CylinderGeometry(0.175,0.175,0.03,14); }),mat('#221a14',0.98));
  soil.position.y=0.295; g.add(soil);
  var R1=rnd(Math.round((x+5)*31+(z+5)*17)+3);
  var leafGeo=geo('leaf',function(){ return new T.SphereGeometry(0.13,7,5); });
  for(var i=0;i<12;i++){
    var a=(i/12)*6.283+R1()*0.5, hh=0.34+R1()*0.60, r=0.09+R1()*0.20;
    var m=new T.Mesh(leafGeo,mat(['#2e4632','#365035','#27402c','#3d5438'][i%4],0.88));
    m.position.set(Math.cos(a)*r,hh,Math.sin(a)*r);
    m.scale.set(1,0.55+R1()*0.5,1.5);
    m.rotation.set(R1()*0.9,a,R1()*0.9);
    m.castShadow=true; g.add(m);
  }
  var stem=mat('#38462f',0.9);
  for(var s2=0;s2<4;s2++){
    var st2=new T.Mesh(geo('stem',function(){ return new T.CylinderGeometry(0.012,0.016,0.7,5); }),stem);
    st2.position.set((R1()-0.5)*0.13,0.60,(R1()-0.5)*0.13);
    st2.rotation.z=(R1()-0.5)*0.5; st2.rotation.x=(R1()-0.5)*0.5; g.add(st2);
  }
  g.add(contact(0,0.004,0,1.4,1.4,0.4));
  return g;
}
function bigPlant(x,z,s){
  var g=new T.Group(); g.position.set(x,0,z); g.scale.setScalar(s||1);
  var pot=new T.Mesh(geo('bpot',function(){ return new T.CylinderGeometry(0.26,0.20,0.42,16); }),mat('#2f2a25',0.9));
  pot.position.y=0.21; pot.castShadow=true; g.add(pot);
  var trunk=new T.Mesh(geo('trunk',function(){ return new T.CylinderGeometry(0.035,0.05,0.9,8); }),mat('#4a3a2c',0.9));
  trunk.position.y=0.8; g.add(trunk);
  var R1=rnd(Math.round((x+9)*13+(z+9)*7)+5);
  var frond=geo('frond',function(){ return new T.SphereGeometry(0.16,7,5); });
  for(var i=0;i<9;i++){
    var a=(i/9)*6.283+R1();
    var f=new T.Mesh(frond,mat(['#3f5f42','#4b6d47','#35533a'][i%3],0.88));
    f.position.set(Math.cos(a)*0.34,1.25+R1()*0.30,Math.sin(a)*0.34);
    f.scale.set(0.7,0.16,1.9);
    f.rotation.set(0.35+R1()*0.3,-a,0.2);
    f.castShadow=true; g.add(f);
  }
  g.add(contact(0,0.004,0,1.7,1.7,0.4));
  return g;
}
function bookshelf(x,z,rot,seed){
  var g=new T.Group(); g.position.set(x,0,z); g.rotation.y=rot||0;
  var frame=mat('#332f2a',0.9);
  var W=1.9,H=1.75,D=0.32;
  var back=new T.Mesh(new T.PlaneGeometry(W,H),mat('#201d1a',0.98));
  back.position.set(0,H/2,-D/2+0.01); g.add(back);
  for(var i=0;i<5;i++){
    var sh=boxMesh(W,0.04,D,frame); sh.position.set(0,0.05+i*(H/4.5),0); g.add(sh);
  }
  var s1=boxMesh(0.05,H,D,frame); s1.position.set(W/2-0.025,H/2,0); g.add(s1);
  var s2=boxMesh(0.05,H,D,frame); s2.position.set(-W/2+0.025,H/2,0); g.add(s2);
  var R1=rnd(seed||77), list=[];
  for(var row=0;row<4;row++){
    var y2=0.05+row*(H/4.5)+0.02, bx=-W/2+0.10;
    while(bx<W/2-0.12){
      var bw=0.04+R1()*0.05, bh=0.22+R1()*0.09;
      list.push({x:bx+bw/2,y:y2+bh/2,bw:bw,bh:bh,
        c:['#7a5b45','#4e6b5a','#8b6b7a','#5a6b7a','#8a7a5a','#6b4a45','#9a8a6a','#b08a5a'][Math.floor(R1()*8)]});
      bx+=bw+0.011;
    }
  }
  var inst=new T.InstancedMesh(new T.BoxGeometry(1,1,0.19),new T.MeshStandardMaterial({roughness:0.9}),list.length);
  var m4=new T.Matrix4(), col=new T.Color();
  list.forEach(function(b,i){
    m4.makeScale(b.bw,b.bh,1); m4.setPosition(b.x,b.y,0.02);
    inst.setMatrixAt(i,m4); inst.setColorAt(i,col.set(b.c));
  });
  inst.castShadow=true; g.add(inst);
  /* a couple of objects on top of the shelf */
  var vase=new T.Mesh(geo('vase',function(){ return new T.CylinderGeometry(0.06,0.09,0.22,12); }),mat('#8a6a4a',0.7));
  vase.position.set(0.5,H+0.12,0); g.add(vase);
  g.add(contact(0,0.004,0,2.4,1.0,0.4));
  return g;
}
function sofa(x,z,rot){
  var g=new T.Group(); g.position.set(x,0,z); g.rotation.y=rot||0;
  var fab=new T.MeshStandardMaterial({color:new T.Color('#3d444c'),roughness:0.94});
  var base=boxMesh(2.1,0.34,0.86,fab); base.position.y=0.24; g.add(base);
  var back=boxMesh(2.1,0.52,0.20,fab); back.position.set(0,0.62,-0.33); g.add(back);
  [-1,1].forEach(function(s){
    var arm=boxMesh(0.18,0.46,0.86,fab); arm.position.set(s*0.96,0.50,0); g.add(arm);
  });
  [-1,1].forEach(function(s){
    var c=boxMesh(0.90,0.16,0.70,new T.MeshStandardMaterial({color:new T.Color('#4d555e'),roughness:0.98}));
    c.position.set(s*0.47,0.46,0.05); g.add(c);
  });
  var p1=boxMesh(0.34,0.30,0.14,mat(COL.amber,0.95)); p1.position.set(-0.62,0.62,-0.20); p1.rotation.z=0.16; g.add(p1);
  var p2=boxMesh(0.30,0.26,0.13,mat('#8b6a4e',0.95)); p2.position.set(0.60,0.60,-0.18); p2.rotation.z=-0.12; g.add(p2);
  [[-0.9,-0.35],[0.9,-0.35],[-0.9,0.35],[0.9,0.35]].forEach(function(p){
    g.add(addBox(g,0.06,0.14,0.06,p[0],0.07,p[1],mat('#1a1c1e',0.6,0.4)));
  });
  g.add(contact(0,0.004,0,2.9,1.5,0.45));
  return g;
}
function coffeeTable(x,z){
  var g=new T.Group(); g.position.set(x,0,z);
  var top=new T.Mesh(geo('ctop',function(){ return new T.CylinderGeometry(0.42,0.42,0.05,20); }),
    new T.MeshStandardMaterial({map:TX.wood,color:new T.Color('#c9a882'),roughness:0.5}));
  top.position.y=0.40; top.castShadow=true; g.add(top);
  var leg=new T.Mesh(geo('cleg',function(){ return new T.CylinderGeometry(0.045,0.045,0.38,12); }),mat('#191b1d',0.5,0.5));
  leg.position.y=0.19; g.add(leg);
  var foot=new T.Mesh(geo('cfoot',function(){ return new T.CylinderGeometry(0.24,0.24,0.03,16); }),mat('#191b1d',0.5,0.5));
  foot.position.y=0.015; g.add(foot);
  var bk=boxMesh(0.24,0.03,0.17,mat('#8a4a3a',0.85)); bk.position.set(-0.08,0.44,0.05); bk.rotation.y=0.3; g.add(bk);
  var mg=new T.Mesh(geo('ctmug',function(){ return new T.CylinderGeometry(0.045,0.038,0.09,12); }),mat('#e3dccd',0.5));
  mg.position.set(0.14,0.47,-0.06); g.add(mg);
  g.add(contact(0,0.004,0,1.2,1.2,0.35));
  return g;
}
function floorLamp(x,z){
  var g=new T.Group(); g.position.set(x,0,z);
  var metal=mat('#26282a',0.45,0.6);
  var base=new T.Mesh(geo('lampBase',function(){ return new T.CylinderGeometry(0.16,0.18,0.03,16); }),metal);
  base.position.y=0.015; g.add(base);
  var pole=new T.Mesh(geo('lampPole',function(){ return new T.CylinderGeometry(0.016,0.016,1.62,8); }),metal);
  pole.position.y=0.83; g.add(pole);
  var shade=new T.Mesh(geo('lampShade',function(){ return new T.CylinderGeometry(0.19,0.25,0.22,16,1,true); }),
    new T.MeshStandardMaterial({color:'#1b1917',roughness:0.9,side:T.DoubleSide,
      emissive:new T.Color('#ffcf9a'),emissiveIntensity:0.05}));
  shade.position.y=1.70; g.add(shade);
  var bulb=new T.Mesh(geo('bulb',function(){ return new T.SphereGeometry(0.055,10,8); }),
    new T.MeshBasicMaterial({color:'#ffe6c2'}));
  bulb.position.y=1.63; g.add(bulb);
  g.add(contact(0,0.004,0,0.7,0.7,0.4));
  return g;
}
function chair(){
  var g=new T.Group();
  var fab=new T.MeshStandardMaterial({color:new T.Color('#2b3036'),roughness:0.95});
  var fab2=new T.MeshStandardMaterial({color:new T.Color('#343a41'),roughness:0.95});
  var metal=mat('#1d2023',0.42,0.5);
  var seat=new T.Mesh(geo('cseat',function(){ return new T.BoxGeometry(0.46,0.07,0.44); }),fab);
  seat.position.set(0,0.45,-0.62); seat.castShadow=true; seat.receiveShadow=true; g.add(seat);
  var back=new T.Mesh(geo('cback',function(){ return new T.BoxGeometry(0.44,0.50,0.06); }),fab2);
  back.position.set(0,0.72,-0.85); back.rotation.x=-0.14; back.castShadow=true; g.add(back);
  var head=new T.Mesh(geo('chead',function(){ return new T.BoxGeometry(0.30,0.14,0.06); }),fab2);
  head.position.set(0,1.02,-0.90); head.rotation.x=-0.16; g.add(head);
  var col=new T.Mesh(geo('ccol',function(){ return new T.CylinderGeometry(0.028,0.028,0.32,8); }),metal);
  col.position.set(0,0.29,-0.62); g.add(col);
  for(var i=0;i<5;i++){
    var a=i*1.2566;
    var arm=new T.Mesh(geo('carm',function(){ return new T.BoxGeometry(0.30,0.028,0.05); }),metal);
    arm.position.set(Math.cos(a)*0.15,0.075,-0.62+Math.sin(a)*0.15);
    arm.rotation.y=-a; g.add(arm);
    var wh=new T.Mesh(geo('cwheel',function(){ return new T.SphereGeometry(0.028,8,6); }),mat('#131517',0.6));
    wh.position.set(Math.cos(a)*0.29,0.03,-0.62+Math.sin(a)*0.29); g.add(wh);
  }
  [-1,1].forEach(function(s){
    var ar=new T.Mesh(geo('carmrest',function(){ return new T.BoxGeometry(0.05,0.035,0.26); }),metal);
    ar.position.set(s*0.235,0.60,-0.60); g.add(ar);
    var sup=new T.Mesh(geo('carmsup',function(){ return new T.BoxGeometry(0.035,0.14,0.035); }),metal);
    sup.position.set(s*0.235,0.53,-0.60); g.add(sup);
  });
  g.add(contact(0,0.004,-0.62,0.95,0.95,0.5));
  return g;
}
function deskLamp(){
  var g=new T.Group();
  var metal=mat('#22252a',0.45,0.5);
  var base=new T.Mesh(geo('dlBase',function(){ return new T.CylinderGeometry(0.055,0.065,0.02,12); }),metal);
  base.position.y=0.01; g.add(base);
  var arm=new T.Mesh(geo('dlArm',function(){ return new T.CylinderGeometry(0.010,0.010,0.34,6); }),metal);
  arm.position.set(0,0.18,0); arm.rotation.z=0.22; g.add(arm);
  var shade=new T.Mesh(geo('dlShade',function(){ return new T.ConeGeometry(0.085,0.10,12,1,true); }),metal);
  shade.position.set(-0.07,0.35,0); shade.rotation.z=0.5; g.add(shade);
  var bulb=new T.Mesh(geo('dlBulb',function(){ return new T.SphereGeometry(0.032,8,6); }),
    new T.MeshBasicMaterial({color:'#ffdca8'}));
  bulb.position.set(-0.10,0.31,0); g.add(bulb);
  return g;
}
function monitorUnit(x,z,yaw,scale,kind,did){
  var m=new T.Group();
  m.position.set(x,0,z); m.rotation.y=Math.PI+yaw;
  var tilt=new T.Group(); tilt.position.set(0,0.735+0.185*scale,0.02); tilt.rotation.x=-0.50; m.add(tilt);
  var bez=boxMesh(0.64*scale,0.40*scale,0.030,mat('#080a0c',0.40,0.30)); tilt.add(bez);
  var scr=new T.Mesh(new T.PlaneGeometry(0.566*scale,0.322*scale),
    new T.MeshBasicMaterial({map:TX.screens[kind]||TX.screens.dash}));
  scr.position.set(0,0,0.0185); tilt.add(scr);
  scr.userData.screen={id:did,kind:kind}; bez.userData.screen={id:did,kind:kind};
  var cur=new T.Mesh(geo('cur',function(){ return new T.PlaneGeometry(0.013,0.021); }),
    new T.MeshBasicMaterial({color:new T.Color('#ffe2b8')}));
  cur.position.set(0,0,0.0205); tilt.add(cur);
  CURSORS.push({m:cur,ph:Math.random()*6.28,sp:0.26+Math.random()*0.45});
  var post=new T.Mesh(geo('mpost',function(){ return new T.CylinderGeometry(0.016,0.02,0.20,8); }),mat('#1a1d20',0.4,0.4));
  post.position.set(0,0.735+0.11,-0.05); m.add(post);
  var foot=new T.Mesh(geo('mfoot',function(){ return new T.BoxGeometry(0.24,0.012,0.14); }),mat('#1a1d20',0.4,0.4));
  foot.position.set(0,0.742,-0.04); m.add(foot);
  return m;
}
function buildDesk(d){
  var g=new T.Group();
  var wood=new T.MeshStandardMaterial({map:TX.wood,color:new T.Color('#8d7862'),roughness:0.44,metalness:0.04});
  var top=boxMesh(1.36,0.045,0.68,wood); top.position.y=0.735; g.add(top);
  var edge=boxMesh(1.30,0.035,0.62,mat('#171310',0.75)); edge.position.y=0.705; g.add(edge);
  var legM=mat('#191b1d',0.45,0.4);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
    var l=boxMesh(0.05,0.70,0.05,legM);
    l.position.set(s[0]*0.60,0.35,s[1]*0.28); g.add(l);
  });
  /* modesty panel on the far side, hides the cable run */
  var panel=boxMesh(1.24,0.34,0.03,mat('#20262b',0.9));
  panel.position.set(0,0.50,0.30); g.add(panel);
  /* under-desk light strip + pool on the floor */
  var strip=boxMesh(1.16,0.014,0.014,new T.MeshBasicMaterial({color:new T.Color('#ffb066')}));
  strip.position.set(0,0.685,-0.30); g.add(strip);
  var pool=new T.Mesh(new T.PlaneGeometry(1.9,1.0),glowMat('#ff9a4d',0.07));
  pool.rotation.x=-Math.PI/2; pool.position.set(0,0.012,-0.30); g.add(pool);

  /* monitors */
  var ms=d.ms||1;
  g.add(monitorUnit(ms*0.42,0.10,-ms*0.38,1.06,d.kind,d.id));
  if(d.dual) g.add(monitorUnit(-ms*0.44,0.17,ms*0.62,0.80,d.kind==='code'?'code':'doc',d.id));

  /* keyboard, mouse, pad */
  var kb=boxMesh(0.36,0.018,0.115,mat('#212429',0.55)); kb.position.set(0,0.757,-0.145); g.add(kb);
  var kbt=new T.Mesh(geo('kbt',function(){ return new T.PlaneGeometry(0.335,0.095); }),mat('#31363c',0.6));
  kbt.rotation.x=-Math.PI/2; kbt.position.set(0,0.767,-0.145); g.add(kbt);
  var pad=new T.Mesh(geo('pad',function(){ return new T.PlaneGeometry(0.22,0.18); }),mat('#1b1f23',0.9));
  pad.rotation.x=-Math.PI/2; pad.position.set(0.30,0.759,-0.145); g.add(pad);
  var mo=new T.Mesh(geo('mouse',function(){ return new T.SphereGeometry(0.034,10,8); }),mat('#22262a',0.5));
  mo.scale.set(1,0.6,1.4); mo.position.set(0.30,0.775,-0.145); g.add(mo);

  /* the small stuff that makes a desk look lived in */
  var mug=new T.Mesh(geo('mug3',function(){ return new T.CylinderGeometry(0.042,0.036,0.095,12); }),mat('#d9d2c4',0.5));
  mug.position.set(-0.52,0.805,-0.02); mug.castShadow=true; g.add(mug);
  /* a wisp of steam off the mug, so nothing in the room is frozen */
  if(TX.steam){
    for(var wsi=0;wsi<4;wsi++){
      var wm=new T.Mesh(geo('steamq',function(){ return new T.PlaneGeometry(0.11,0.15); }),STEAM_MAT.clone());
      wm.position.set(-0.52,0.86,-0.02);
      wm.userData.st={i:wsi,ph:wsi*0.22+Math.random()*0.3,dx:(Math.random()-0.5)*0.05};
      g.add(wm); STEAM.push(wm);
    }
  }
  var handle=new T.Mesh(geo('mh',function(){ return new T.TorusGeometry(0.026,0.008,6,10); }),mat('#d9d2c4',0.5));
  handle.position.set(-0.565,0.805,-0.02); handle.rotation.y=Math.PI/2; g.add(handle);
  var p1=boxMesh(0.17,0.004,0.23,mat('#b8b2a4',0.9)); p1.position.set(0.50,0.760,-0.10); p1.rotation.y=0.14; g.add(p1);
  var note=boxMesh(0.11,0.007,0.15,mat('#a89860',0.9)); note.position.set(0.49,0.766,-0.09); note.rotation.y=-0.1; g.add(note);
  var pen=new T.Mesh(geo('pen',function(){ return new T.CylinderGeometry(0.005,0.005,0.14,6); }),mat('#22262a',0.5));
  pen.position.set(0.44,0.775,0.10); pen.rotation.z=Math.PI/2; pen.rotation.y=0.5; g.add(pen);
  var hp=new T.Mesh(geo('hp',function(){ return new T.TorusGeometry(0.075,0.014,6,14,Math.PI); }),mat('#1c1f22',0.6));
  hp.position.set(-0.60,0.775,0.22); hp.rotation.x=-0.5; g.add(hp);

  if(d.prop==='lamp'){ var dl=deskLamp(); dl.position.set(-0.58,0.757,0.16); g.add(dl); }
  if(d.prop==='tab'){ var tab=boxMesh(0.22,0.009,0.29,mat('#111417',0.4)); tab.position.set(0.56,0.762,0.12); tab.rotation.y=-0.16; g.add(tab);
    var ts=new T.Mesh(new T.PlaneGeometry(0.20,0.26),new T.MeshBasicMaterial({map:TX.screens.ui}));
    ts.rotation.x=-Math.PI/2; ts.position.set(0.56,0.768,0.12); ts.rotation.z=-0.16; g.add(ts); }
  if(d.prop==='kb2'){ var kb2=boxMesh(0.28,0.02,0.10,mat('#191c1f',0.55)); kb2.position.set(-0.30,0.760,-0.10); g.add(kb2); }
  if(d.prop==='plant'){ var pl=plant(0.55,0.20,0.30); pl.position.y=0.757; g.add(pl); }
  if(d.prop==='papers'){ var st2=boxMesh(0.24,0.05,0.32,mat('#cfc7b6',0.9)); st2.position.set(0.56,0.79,0.02); st2.rotation.y=0.2; g.add(st2); }

  g.add(chair());
  return g;
}

/* ---------------------------------------------------------------- meeting room */
function meetingChair(){
  var g=new T.Group();
  var fab=new T.MeshStandardMaterial({color:new T.Color('#2a2f35'),roughness:0.95});
  var metal=mat('#1c1e21',0.42,0.5);
  var seat=new T.Mesh(geo('mseat',function(){ return new T.BoxGeometry(0.44,0.07,0.44); }),fab);
  seat.position.y=0.45; seat.castShadow=true; g.add(seat);
  var back=new T.Mesh(geo('mback',function(){ return new T.BoxGeometry(0.42,0.46,0.06); }),fab);
  back.position.set(0,0.70,-0.20); back.rotation.x=-0.12; back.castShadow=true; g.add(back);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
    var l=new T.Mesh(geo('mleg',function(){ return new T.CylinderGeometry(0.016,0.016,0.44,8); }),metal);
    l.position.set(s[0]*0.18,0.22,s[1]*0.18); g.add(l);
  });
  g.add(contact(0,0.004,0,0.75,0.75,0.4));
  return g;
}
function buildMeetingRoom(){
  var g=new T.Group();
  var cx=(MR.x0+MR.x1)/2-0.25, cz=(MR.z0+MR.z1)/2;
  var h=R.h, mull=mat('#0f1112',0.5,0.35);

  /* rug */
  var rug=new T.Mesh(new T.PlaneGeometry(5.2,2.2),new T.MeshStandardMaterial({map:TX.rugStudio,roughness:0.98}));
  rug.rotation.x=-Math.PI/2; rug.position.set(cx,0.006,cz); rug.receiveShadow=true; g.add(rug);

  /* glass partition along x = MR.x1 */
  /* glass partition along z = MR.z1, with a doorway */
  var doorA=1.55, doorB=2.25;
  var segs=[[MR.x0,doorA],[doorB,MR.x1]];
  segs.forEach(function(s){
    var bw=s[1]-s[0];
    var gl=new T.Mesh(new T.PlaneGeometry(bw,h-0.12),glassMat());
    gl.position.set((s[0]+s[1])/2,h/2,MR.z1); g.add(gl);
    var n=Math.max(1,Math.round(bw/0.95));
    for(var j=0;j<=n;j++) g.add(addBox(g,0.055,h,0.055,s[0]+bw*j/n,h/2,MR.z1,mull));
    g.add(addBox(g,bw,0.09,0.075,(s[0]+s[1])/2,h-0.06,MR.z1,mull));
  });
  /* open glass door leaf, parked against the wall */
  var leaf=new T.Mesh(new T.PlaneGeometry(0.66,h-0.14),glassMat());
  leaf.position.set(doorB+0.40,h/2,MR.z1-0.42); leaf.rotation.y=Math.PI/2; g.add(leaf);
  g.add(addBox(g,0.05,h-0.1,0.05,doorB+0.40,h/2,MR.z1-0.09,mull));
  g.add(addBox(g,0.05,h-0.1,0.05,doorB+0.40,h/2,MR.z1-0.76,mull));

  /* table */
  var wood=new T.MeshStandardMaterial({map:TX.wood,color:new T.Color('#b0967a'),roughness:0.44});
  var top=boxMesh(3.00,0.06,1.02,wood); top.position.set(cx,0.735,cz); g.add(top);
  var inlay=boxMesh(2.70,0.012,0.06,mat('#1a1614',0.6)); inlay.position.set(cx,0.767,cz); g.add(inlay);
  [-1.25,1.25].forEach(function(o){
    var tr=boxMesh(0.07,0.70,0.86,mat('#191b1d',0.45,0.4));
    tr.position.set(cx+o,0.35,cz); g.add(tr);
    var ft=boxMesh(0.10,0.04,0.96,mat('#191b1d',0.45,0.4));
    ft.position.set(cx+o,0.02,cz); g.add(ft);
  });
  /* chairs */
  [[-0.85,-0.80,0],[0.15,-0.80,0],[1.05,-0.80,0],[-0.85,0.80,Math.PI],[0.15,0.80,Math.PI],[1.05,0.80,Math.PI],
   [-1.72,0,Math.PI/2],[1.72,0,-Math.PI/2]].forEach(function(c){
    var ch=meetingChair(); ch.position.set(cx+c[0],0,cz+c[1]); ch.rotation.y=c[2]; g.add(ch);
  });
  /* table props */
  var lap=new T.Group(); lap.position.set(cx-0.35,0.767,cz-0.12); lap.rotation.y=0.2;
  var lbase=boxMesh(0.34,0.014,0.24,mat('#20242a',0.4,0.4)); lbase.position.y=0.007; lap.add(lbase);
  var lscreen=new T.Mesh(new T.PlaneGeometry(0.32,0.21),new T.MeshBasicMaterial({map:TX.screens.doc}));
  lscreen.rotation.x=-Math.PI/2; lscreen.position.y=0.016; lap.add(lscreen);
  var lid=boxMesh(0.34,0.012,0.24,mat('#20242a',0.4,0.4)); lid.position.set(0,0.016,-0.24); lid.rotation.x=-0.35; lap.add(lid);
  g.add(lap);
  [[0.20,-0.18],[0.55,0.22],[0.86,-0.10]].forEach(function(p,i){
    var pp=boxMesh(0.21,0.008,0.29,mat('#8f8a80',0.98));
    pp.position.set(cx+p[0],0.772,cz+p[1]); pp.rotation.y=0.2+i*0.5; g.add(pp);
  });
  var carafe=new T.Mesh(geo('carafe',function(){ return new T.CylinderGeometry(0.055,0.07,0.20,14); }),
    new T.MeshStandardMaterial({color:'#9fc6cf',roughness:0.15,metalness:0.1,transparent:true,opacity:0.65}));
  carafe.position.set(cx+0.62,0.87,cz+0.28); g.add(carafe);
  g.add(plant(cx+0.80,cz-0.34,0.55));

  /* the big screen on the wall */
  var tv=new T.Group(); tv.position.set(MR.x0+0.06,1.50,cz); tv.rotation.y=Math.PI/2;
  var tvb=boxMesh(1.62,0.94,0.05,mat('#0c0e10',0.4,0.3)); tv.add(tvb);
  var tvs=new T.Mesh(new T.PlaneGeometry(1.54,0.86),new T.MeshBasicMaterial({map:TX.screens.work}));
  tvs.position.z=0.028; tv.add(tvs);
  var tvg=new T.Mesh(new T.PlaneGeometry(2.2,1.4),glowMat('#ffb877',0.16));
  tvg.position.z=0.06; tv.add(tvg);
  g.add(tv);

  /* linear pendant over the table */
  var pend=new T.Group(); pend.position.set(cx,0,cz);
  var bar=boxMesh(2.60,0.07,0.14,mat('#15171a',0.5,0.4)); bar.position.y=2.08; pend.add(bar);
  var strip=new T.Mesh(new T.PlaneGeometry(2.50,0.10),new T.MeshBasicMaterial({color:new T.Color('#ffd7a0')}));
  strip.rotation.x=Math.PI/2; strip.position.y=2.04; pend.add(strip);
  [-1.1,0,1.1].forEach(function(o){
    var cord=boxMesh(0.012,0.74,0.012,mat('#15171a',0.6)); cord.position.set(o,2.48,0); pend.add(cord);
  });
  var pl=new T.PointLight('#ffe2c4',3.6,7.5,2.0); pl.position.set(0,1.92,0); pend.add(pl);
  var pl2=new T.PointLight('#ffe8d4',1.6,6.0,2.0); pl2.position.set(0,2.60,0.2); pend.add(pl2);
  var gl2=new T.Mesh(new T.PlaneGeometry(2.6,1.8),glowMat('#ffb066',0.10));
  gl2.rotation.x=-Math.PI/2; gl2.position.y=0.02; pend.add(gl2);
  g.add(pend);

  /* whiteboard on the meeting-room side of the left wall */
  var wb=new T.Mesh(new T.PlaneGeometry(1.30,0.76),new T.MeshStandardMaterial({map:TX.poster,roughness:0.5,
    emissiveMap:TX.poster,emissive:new T.Color('#ffffff'),emissiveIntensity:0.24}));
  wb.position.set(MR.x1-0.05,1.62,cz+0.20); wb.rotation.y=-Math.PI/2; g.add(wb);
  /* our own shipped work, framed on the back wall: sites we built, a poster, the phone layouts */
  var wallZ=MR.z0+0.045;
  function piece(file,w,h,x,y){
    var grp=new T.Group(); grp.position.set(x,y,wallZ);
    grp.add(boxMesh(w+0.075,h+0.075,0.04,mat('#111316',0.55,0.25)));
    var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color:0xffffff,roughness:0.6,metalness:0.0}));
    m.position.z=0.024; grp.add(m);
    new T.TextureLoader().load('./media/work/'+file,function(t){
      t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
      m.material.map=t; m.material.emissiveMap=t; m.material.emissive=new T.Color('#ffffff');
      m.material.emissiveIntensity=0.24; m.material.needsUpdate=true;
    });
    g.add(grp); return grp;
  }
  piece('f1.jpg',0.98,0.61,-2.05,1.72);
  piece('f2.jpg',0.98,0.61,-0.92,1.72);
  piece('f3.jpg',0.58,0.84,0.05,1.70);
  piece('f4.jpg',0.38,0.68,0.86,1.72);
  piece('f5.jpg',0.38,0.68,1.34,1.72);

  /* the glass that faces them carries different work, not the same pieces twice */
  function pieceFace(file,w,h,x,y){
    var grp=new T.Group(); grp.position.set(x,y,MR.z1-0.07); grp.rotation.y=Math.PI;
    grp.add(boxMesh(w+0.075,h+0.075,0.04,mat('#111316',0.55,0.25)));
    var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color:0xffffff,roughness:0.6}));
    m.position.z=0.024; grp.add(m);
    new T.TextureLoader().load('./media/work/'+file,function(t){
      t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
      m.material.map=t; m.material.emissiveMap=t; m.material.emissive=new T.Color('#ffffff');
      m.material.emissiveIntensity=0.24; m.material.needsUpdate=true;
    });
    g.add(grp); return grp;
  }
  pieceFace('f6.jpg',0.92,0.575,-1.85,1.72);
  pieceFace('f9.jpg',0.50,0.72,-0.72,1.72);

  return g;
}


/* ---------------------------------------------------------------- lounge / counter */
function buildCounter(){
  var g=new T.Group();
  var x=R.x1-0.34, z=3.15;
  var body=boxMesh(0.58,0.86,2.10,mat('#3a2f26',0.85)); body.position.set(x,0.43,z); g.add(body);
  var top=boxMesh(0.64,0.055,2.18,mat('#5e5a53',0.35,0.1)); top.position.set(x,0.89,z); g.add(top);
  /* espresso machine */
  var mach=boxMesh(0.40,0.34,0.34,mat('#2b2f33',0.4,0.55)); mach.position.set(x-0.04,1.09,z-0.58); g.add(mach);
  var mach2=boxMesh(0.36,0.05,0.28,mat('#3c4046',0.4,0.6)); mach2.position.set(x-0.04,1.28,z-0.58); g.add(mach2);
  var led=new T.Mesh(new T.PlaneGeometry(0.10,0.02),new T.MeshBasicMaterial({color:new T.Color('#ff8a3c')}));
  led.position.set(x-0.245,1.12,z-0.58); led.rotation.y=-Math.PI/2; g.add(led);
  var spout=boxMesh(0.06,0.09,0.06,mat('#16181b',0.4,0.6)); spout.position.set(x-0.14,0.95,z-0.58); g.add(spout);
  /* grinder */
  var gr=new T.Group(); gr.position.set(x,0.92,z-0.18);
  var gb=new T.Mesh(geo('grinder',function(){ return new T.CylinderGeometry(0.06,0.08,0.20,12); }),mat('#20242a',0.5,0.4));
  gb.position.y=0.10; gr.add(gb);
  var gh=new T.Mesh(geo('grinder2',function(){ return new T.CylinderGeometry(0.055,0.055,0.10,12); }),
    new T.MeshStandardMaterial({color:'#c8bfae',roughness:0.3,metalness:0.2}));
  gh.position.y=0.26; gr.add(gh);
  g.add(gr);
  /* cups + stack */
  for(var i=0;i<4;i++){
    var cup=new T.Mesh(geo('ccup',function(){ return new T.CylinderGeometry(0.042,0.036,0.085,12); }),mat('#e6dfd2',0.45));
    cup.position.set(x-0.02,1.01+Math.floor(i/2)*0.09,z+0.20+((i%2)*0.15)); g.add(cup);
  }
  var bowl=new T.Mesh(geo('bowl',function(){ return new T.SphereGeometry(0.10,12,8,0,6.3,0,1.4); }),mat('#8a6a4a',0.7));
  bowl.position.set(x,0.94,z+0.66); bowl.rotation.x=Math.PI; g.add(bowl);
  /* warm strip under the counter top + the floor pool it throws */
  var strip=new T.Mesh(new T.PlaneGeometry(2.0,0.03),new T.MeshBasicMaterial({color:new T.Color('#ffa757')}));
  strip.position.set(x-0.30,0.855,z); strip.rotation.y=-Math.PI/2; g.add(strip);
  var pool=new T.Mesh(new T.PlaneGeometry(1.3,2.0),glowMat('#ff9a4d',0.09));
  pool.rotation.x=-Math.PI/2; pool.position.set(x-0.80,0.008,z); g.add(pool);
  /* two stools at the bar */
  [z-0.72,z+0.72].forEach(function(sz){
    var st=new T.Group(); st.position.set(x-0.92,0,sz);
    var seat=new T.Mesh(geo('bseat',function(){ return new T.CylinderGeometry(0.19,0.19,0.05,16); }),mat('#5a4433',0.7));
    seat.position.y=0.62; st.add(seat);
    var leg=new T.Mesh(geo('bleg2',function(){ return new T.CylinderGeometry(0.022,0.022,0.60,8); }),mat('#1b1d1f',0.5,0.5));
    leg.position.y=0.31; st.add(leg);
    var ring=new T.Mesh(geo('bring',function(){ return new T.TorusGeometry(0.13,0.012,6,16); }),mat('#1b1d1f',0.5,0.5));
    ring.rotation.x=Math.PI/2; ring.position.y=0.24; st.add(ring);
    st.add(contact(0,0.004,0,0.6,0.6,0.3));
    g.add(st);
  });
  /* shelf above with mugs and jars */
  var shelf=boxMesh(0.30,0.04,1.9,mat('#3a2f26',0.85)); shelf.position.set(x+0.06,1.72,z); g.add(shelf);
  for(var j=0;j<7;j++){
    var m2=new T.Mesh(geo('jmug',function(){ return new T.CylinderGeometry(0.045,0.042,0.10,10); }),
      mat(['#d9d2c4','#8a6a4a','#b4735a'][j%3],0.6));
    m2.position.set(x+0.06,1.79,z-0.78+j*0.26); g.add(m2);
  }
  /* under-counter fridge */
  var fr=boxMesh(0.56,0.72,0.56,mat('#23282c',0.5,0.3)); fr.position.set(x,0.36,z+0.66); g.add(fr);
  g.add(plant(x-0.10,z+0.98,0.5));
  var pl=new T.PointLight('#ffe4cc',1.7,4.2,2.0); pl.position.set(x-0.55,1.55,z); g.add(pl);
  g.add(contact(0,0.004,0,0.1,0.1,0));
  return g;
}
function buildCredenza(){
  var g=new T.Group();
  var x=R.x0+0.26, z=4.30;
  var body=boxMesh(0.42,0.72,1.50,mat('#332b24',0.85)); body.position.set(x,0.36,z); g.add(body);
  var top=boxMesh(0.46,0.04,1.56,mat('#4a4139',0.5)); top.position.set(x,0.74,z); g.add(top);
  for(var i=0;i<2;i++) g.add(addBox(g,0.02,0.60,0.008,x+0.215,0.36,z-0.36+i*0.72,mat('#1b1815',0.7)));
  /* printer */
  var pr=boxMesh(0.36,0.22,0.40,mat('#2a2e32',0.5,0.2)); pr.position.set(x,0.87,z-0.42); g.add(pr);
  var prt=boxMesh(0.34,0.02,0.34,mat('#1c2024',0.6)); prt.position.set(x,0.99,z-0.42); g.add(prt);
  var prl=new T.Mesh(new T.PlaneGeometry(0.05,0.02),new T.MeshBasicMaterial({color:new T.Color('#8cc6a2')}));
  prl.position.set(x+0.20,0.93,z-0.58); prl.rotation.y=Math.PI/2; g.add(prl);
  /* boxes + books */
  var b1=boxMesh(0.28,0.15,0.32,mat('#6a5540',0.9)); b1.position.set(x,0.83,z+0.42); b1.rotation.y=0.1; g.add(b1);
  var b2=boxMesh(0.24,0.10,0.28,mat('#7a6047',0.9)); b2.position.set(x,0.90,z+0.42); b2.rotation.y=-0.06; g.add(b2);
  g.add(plant(x,0,z+0.62,0.5));
  return g;
}
function buildLounge(){
  var g=new T.Group();
  var rug=new T.Mesh(new T.PlaneGeometry(1.85,2.05),new T.MeshStandardMaterial({map:TX.rugLounge,roughness:0.98}));
  rug.rotation.x=-Math.PI/2; rug.position.set(-2.05,0.006,4.05); rug.receiveShadow=true; g.add(rug);
  g.add(sofa(-2.10,3.30,0));
  g.add(coffeeTable(-2.05,4.45));
  g.add(floorLamp(-2.72,4.80));
  var pl=new T.PointLight('#ffe2c2',2.9,6.0,2.0); pl.position.set(-2.66,1.62,4.72); g.add(pl);
  var pl2=new T.PointLight('#ffe8d6',2.3,6.0,2.0); pl2.position.set(-1.95,1.95,3.35); g.add(pl2);
  var pl3=new T.PointLight('#ffdcc0',1.8,5.0,2.0); pl3.position.set(-1.30,1.15,4.60); g.add(pl3);
  g.add(plant(-2.80,1.85,0.5));
  return g;
}
/* ---------------------------------------------------------------- person */
var TORSO_PROFILE=[[0.00,0.150],[0.03,0.152],[0.08,0.141],[0.15,0.140],[0.22,0.150],
                   [0.30,0.165],[0.37,0.180],[0.43,0.192],[0.47,0.196],[0.505,0.186],
                   [0.53,0.155],[0.55,0.095],[0.558,0.03]];
function torsoGeo(){
  return geo('torso',function(){
    var pts=TORSO_PROFILE.map(function(p){ return new T.Vector2(p[1],p[0]); });
    return new T.LatheGeometry(pts,16);
  });
}
function buildPerson(e){
  e=e||{};
  var g=new T.Group();
  var hipY=0.455;
  var skin=mat(e.skin||'#D9AC85',0.72), skinD=mat(e.skinShade||shade(e.skin||'#D9AC85',-0.1),0.75);
  var cloth=mat(shade(e.shirt||'#7B8FA8',-0.06),0.94), sleeve=mat(shade(e.shirt||'#7B8FA8',-0.22),0.94);
  var pants=mat(shade(e.trousers||'#26282B',-0.2),0.96);
  var hairM=mat(e.hair||'#241A14',0.68);

  var hips=new T.Group(); hips.position.set(0,hipY,0); g.add(hips);
  var pelvis=new T.Mesh(geo('pelvis',function(){ return new T.SphereGeometry(0.148,12,9); }),pants);
  pelvis.scale.set(1,0.66,0.82); pelvis.position.y=0.015; pelvis.castShadow=true; hips.add(pelvis);
  var torso=new T.Mesh(torsoGeo(),cloth);
  torso.scale.z=0.66; torso.castShadow=true; hips.add(torso);
  var collar=new T.Mesh(geo('collar',function(){ return new T.CylinderGeometry(0.072,0.082,0.035,12,1,true); }),sleeve);
  collar.position.set(0,0.545,0.01); hips.add(collar);
  var neck=new T.Mesh(geo('neck',function(){ return new T.CylinderGeometry(0.048,0.055,0.10,10); }),skin);
  neck.position.set(0,0.575,0.008); hips.add(neck);

  var headG=new T.Group(); headG.position.set(0,0.60,0.006); hips.add(headG);
  var HR={x:0.086,y:0.102,z:0.090,cy:0.084};
  var head=new T.Mesh(geo('head',function(){ return new T.SphereGeometry(0.086,16,12); }),skin);
  head.scale.set(0.96,1.10,1.02); head.position.set(0,HR.cy,0); head.castShadow=true; headG.add(head);
  /* no face: at this camera a face is a smudge, and a cartoon face is what makes a scene read as a toy */
  if(e.hijab){
    var hij=new T.Mesh(geo('hijab',function(){
      return new T.SphereGeometry(0.099,16,12,Math.PI*0.62,Math.PI*1.76,0,Math.PI*0.96);
    }),mat(e.hijab,0.95));
    hij.scale.set(1,1.06,1.03); hij.position.set(0,0.080,0); hij.castShadow=true; headG.add(hij);
    var drape=new T.Mesh(geo('drape',function(){ return new T.CylinderGeometry(0.090,0.138,0.19,14,1,true); }),mat(e.hijab,0.95));
    drape.position.set(0,-0.055,-0.010); headG.add(drape);
  } else {
    var hair=new T.Mesh(geo('hair',function(){
      var pr=[[0.000,0.014],[0.091,0.016],[0.099,0.020],[0.098,0.028],[0.094,0.042],
              [0.086,0.060],[0.070,0.080],[0.048,0.098],[0.000,0.112]];
      return new T.LatheGeometry(pr.map(function(q){ return new T.Vector2(q[0],q[1]); }),24);
    }),new T.MeshStandardMaterial({color:new T.Color(e.hair||'#241A14'),roughness:0.80,metalness:0,side:T.DoubleSide}));
    hair.position.set(0,0.082,-0.006); hair.rotation.x=-0.03; hair.castShadow=true; headG.add(hair);
    if(e.style==='bun'){
      var bun=new T.Mesh(geo('bun',function(){ return new T.SphereGeometry(0.040,12,10); }),hairM);
      bun.position.set(0,0.118,-0.082); headG.add(bun);
    } else if(e.style==='curly'){
      for(var i=0;i<7;i++){
        var c=new T.Mesh(geo('curl',function(){ return new T.SphereGeometry(0.024,9,7); }),hairM);
        var a2=(i/7)*6.283;
        c.position.set(Math.cos(a2)*0.060,0.130+Math.sin(a2*2)*0.012,-0.008+Math.sin(a2)*0.052);
        headG.add(c);
      }
    }
  }

  var arms=[];
  [-1,1].forEach(function(side){
    var S=new T.Vector3(side*0.172,0.487,0.012);
    var upper=capsuleMesh(0.044,0.29,sleeve);
    var fore=capsuleMesh(0.036,0.27,sleeve);
    var hand=new T.Mesh(geo('hand',function(){ return new T.BoxGeometry(0.062,0.026,0.118); }),skin);
    hand.castShadow=true;
    var thumb=new T.Mesh(geo('thumb',function(){ return new T.CapsuleGeometry(0.011,0.05,2,6); }),skin);
    hips.add(upper); hips.add(fore); hips.add(hand); hips.add(thumb);
    var sh=new T.Mesh(geo('shoulder',function(){ return new T.SphereGeometry(0.058,10,8); }),sleeve);
    sh.position.copy(S); sh.castShadow=true; hips.add(sh);
    arms.push({side:side,S:S,upper:upper,fore:fore,hand:hand,thumb:thumb,
               H:new T.Vector3(side*0.105,0.285,0.375),H0:new T.Vector3(side*0.105,0.285,0.375)});
  });
  var legs=[];
  [-1,1].forEach(function(side){
    var hip=new T.Vector3(side*0.085,-0.02,0.02);
    var thigh=capsuleMesh(0.062,0.44,pants);
    var shin=capsuleMesh(0.050,0.36,pants);
    var foot=new T.Mesh(geo('foot',function(){ return new T.BoxGeometry(0.09,0.055,0.22); }),mat('#1b1e22',0.9));
    foot.castShadow=true;
    hips.add(thigh); hips.add(shin); hips.add(foot);
    legs.push({side:side,hip:hip,thigh:thigh,shin:shin,foot:foot,
               kSeat:new T.Vector3(side*0.098,-0.055,0.40),
               aSeat:new T.Vector3(side*0.10,-0.365,0.34),
               fSeat:new T.Vector3(side*0.10,-0.425,0.42)});
  });
  legs.forEach(function(L){
    placeSeg(L.thigh,L.hip,L.kSeat,0.062);
    placeSeg(L.shin,L.kSeat,L.aSeat,0.050);
    L.foot.position.copy(L.fSeat);
  });

  /* silhouettes: dark forms, softly lit by the room. the light does the drawing. */
  var silBody=new T.MeshStandardMaterial({color:new T.Color(shade(e.shirt||'#7B8FA8',-0.70)),
    roughness:0.95,metalness:0.0});
  var silHead=new T.MeshStandardMaterial({color:new T.Color('#22242a'),roughness:0.98,metalness:0.0});
  g.traverse(function(o){ if(o.isMesh&&o.material&&o.material.isMeshStandardMaterial) o.material=silBody; });
  headG.traverse(function(o){ if(o.isMesh) o.material=silHead; });

  var P={g:g,hips:hips,headG:headG,arms:arms,legs:legs,
         phase:Math.random()*6.28, mode:'type', modeT:0, nextAct:3+Math.random()*12,
         headYaw:0, lean:0, stand:0, faceYaw:null};
  P.update=function(t,dt,status){
    var fast = status==='working';
    P.modeT+=dt; P.nextAct-=dt;
    if(P.nextAct<=0 && P.mode==='type'){
      P.nextAct=7+Math.random()*13;
      var pick=Math.random();
      P.mode = fast ? 'type' : (pick<0.45?'sip':(pick<0.75?'lean':'look'));
      P.modeT=0;
    }
    if(P.mode!=='type' && P.modeT>(P.mode==='sip'?3.2:(P.mode==='lean'?2.6:3.6))){ P.mode='type'; P.modeT=0; }
    var typ=fast?9.5:3.6, amp=fast?0.011:0.005;
    P.arms.forEach(function(A,i){
      var H=A.H0.clone();
      var ph=P.phase+i*1.7;
      H.y+=Math.sin(t*typ+ph)*amp;
      H.z+=Math.cos(t*typ*0.7+ph)*amp*0.5;
      if(P.mode==='sip' && A.side>0){
        var k=Math.min(1,P.modeT/0.7)*Math.min(1,Math.max(0,(3.2-P.modeT)/0.7));
        H.lerp(new T.Vector3(0.075,0.66,0.16),k);
      }
      if(P.mode==='lean'){
        var k2=Math.min(1,P.modeT/0.8)*Math.min(1,Math.max(0,(2.6-P.modeT)/0.8));
        H.y+=0.06*k2; H.z-=0.10*k2;
      }
      A.H.copy(H);
      var E=ikElbow(A.S,A.H,0.27,0.25,new T.Vector3(A.side*1,-0.85,-0.10));
      placeSeg(A.upper,A.S,E,0.048);
      placeSeg(A.fore,E,A.H,0.040);
      A.hand.position.copy(A.H).add(new T.Vector3(0,0.008,0.036));
      A.hand.rotation.set(-0.28,-A.side*0.10,0);
      A.thumb.position.copy(A.H).add(new T.Vector3(-A.side*0.038,0.012,0.06));
      A.thumb.rotation.set(0.4,0,-A.side*0.5);
    });
    P.legs.forEach(function(L){
      placeSeg(L.thigh,L.hip,L.kSeat,0.062);
      placeSeg(L.shin,L.kSeat,L.aSeat,0.050);
      L.foot.position.copy(L.fSeat);
    });
    var yawT = fast? Math.sin(t*0.35+P.phase)*0.10 : Math.sin(t*0.33+P.phase)*0.30+Math.sin(t*0.11+P.phase*2)*0.12;
    if(P.mode==='look') yawT*=1.7;
    if(P.faceYaw!=null) yawT=P.faceYaw;
    P.headYaw += (yawT-P.headYaw)*Math.min(1,dt*3.2);
    P.headG.rotation.y=P.headYaw;
    P.headG.rotation.x=Math.sin(t*1.1+P.phase)*0.02 + (P.mode==='lean'?-0.10:0);
    var leanT = P.mode==='lean'? -0.10 : 0;
    P.lean += (leanT-P.lean)*Math.min(1,dt*2.4);
    P.hips.rotation.x=P.lean;
    P.hips.position.y=hipY+Math.sin(t*0.9+P.phase)*0.0022;
  };
  return P;
}

/* ---------------------------------------------------------------- floor */
function buildFloor(){
  var g=new T.Group();
  g.add(buildShell());
  g.add(buildBalcony());
  g.add(buildSea());
  var sv=buildSeaView(); sv.position.set(0,0,-7.2); g.add(sv);
  g.add(buildMeetingRoom());
  /* the room is 1.2 m deeper than the overhead layout needed: the lounge, counter and credenza sit at the far end, so the desks leave real aisles */
  var lg=buildLounge(), cg=buildCounter(), cr=buildCredenza();
  lg.position.z=1.2; cg.position.z=1.2; cr.position.z=1.2;
  g.add(lg); g.add(cg); g.add(cr);
  g.add(plant(2.62,5.95,0.8));
  g.add(plant(-2.60,-2.10,0.6));
  g.add(plant(2.60,-2.10,0.6));

  /* walk-only: a ceiling you only see from underneath, and the front wall the overhead cutaway leaves out */
  (function(){
    var cw=R.x1-R.x0, cd=R.z1-R.z0, ccx=(R.x0+R.x1)/2, ccz=(R.z0+R.z1)/2;
    var ceil=new T.Mesh(new T.PlaneGeometry(cw,cd),new T.MeshBasicMaterial({color:new T.Color('#0b0d10'),side:T.DoubleSide}));
    ceil.rotation.x=Math.PI/2; ceil.position.set(ccx,R.h,ccz); ceil.userData.walkOnly=true; g.add(ceil);
    var fw=new T.Mesh(new T.PlaneGeometry(cw,R.h),new T.MeshStandardMaterial({color:new T.Color('#1f242e'),roughness:0.97,side:T.DoubleSide}));
    fw.position.set(ccx,R.h/2,R.z1); fw.rotation.y=Math.PI; fw.userData.walkOnly=true; fw.userData.keepHidden=true; fw.visible=false; g.add(fw);
    ceil.visible=false;
    /* a ceiling with structure: ceiling tiles, cross beams, warm linear lights */
    var ct=tex(512,512,function(x,w,h){
      x.fillStyle='#23272e'; x.fillRect(0,0,w,h);
      for(var i=0;i<4;i++) for(var j=0;j<4;j++){
        x.fillStyle=((i+j)%2?'#272b33':'#212529'); x.fillRect(i*128+2,j*128+2,124,124);
      }
      x.strokeStyle='rgba(0,0,0,.55)'; x.lineWidth=3;
      for(i=0;i<=4;i++){ x.beginPath(); x.moveTo(i*128,0); x.lineTo(i*128,h); x.stroke(); x.beginPath(); x.moveTo(0,i*128); x.lineTo(w,i*128); x.stroke(); }
    },[cw/1.3,cd/1.3]);
    ceil.material.dispose(); ceil.material=new T.MeshBasicMaterial({map:ct,color:new T.Color('#b9b4ad'),side:T.DoubleSide});
    ceil.position.y=R.h+0.001;
    var beamM=new T.MeshBasicMaterial({color:new T.Color('#0d0f12')});
    var lampM=new T.MeshBasicMaterial({color:new T.Color('#ffe2b8')});
    var cz0, bz;
    for(bz=-2.2;bz<=6.3;bz+=1.65){
      var bm=boxMesh(cw,0.16,0.14,beamM); bm.position.set(ccx,R.h-0.08,bz); bm.userData.walkOnly=true; bm.visible=false; g.add(bm);
    }
    [-1.85,0,1.85].forEach(function(lx){
      for(bz=-1.4;bz<=5.8;bz+=1.65){
        var lm=boxMesh(0.12,0.035,1.15,lampM); lm.position.set(lx,R.h-0.035,bz); lm.userData.walkOnly=true; lm.visible=false; g.add(lm);
        var gl=new T.Mesh(new T.PlaneGeometry(0.9,1.9),glowMat('#ffb870',0.16)); gl.rotation.x=Math.PI/2;
        gl.position.set(lx,R.h-0.06,bz); gl.userData.walkOnly=true; gl.visible=false; g.add(gl);
      }
    });
    /* warm wall washers at the top of each side wall */
    [R.x0+0.04,R.x1-0.04].forEach(function(wx){
      var wl=boxMesh(0.03,0.03,cd-0.4,lampM); wl.position.set(wx,R.h-0.05,ccz); wl.userData.walkOnly=true; wl.visible=false; g.add(wl);
    });
  })();
  st.stations={};
  DESKS.forEach(function(d){
    var grp=new T.Group();
    grp.position.set(d.x,0,d.z);
    grp.rotation.y=Math.PI+(d.yaw||0);
    grp.add(buildDesk(d));
    var e=st.byId[d.id];
    var P=buildPerson(e);
    P.g.position.set(0,0,-0.62);
    grp.add(P.g);
    var ledM=new T.MeshBasicMaterial({color:new T.Color('#3a3f45')});
    var led=new T.Mesh(geo('led',function(){ return new T.SphereGeometry(0.017,8,6); }),ledM);
    led.position.set(-0.60,0.765,-0.28); grp.add(led);
    g.add(grp);
    st.stations[d.id]={group:grp,person:P,led:ledM,desk:d,
                       world:new T.Vector3(d.x,0,d.z+0.62)};
  });
  return g;
}

/* ---------------------------------------------------------------- lights */
function addLights(){
  var g=new T.Group();
  var hemi=new T.HemisphereLight('#8ea2bc','#3a2a1e',0.30); g.add(hemi);
  var sun=new T.DirectionalLight('#ffab63',2.25);
  sun.position.set(34.0,9.0,7.0); sun.target.position.set(-0.4,0,-2.0);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.near=2; sun.shadow.camera.far=60;
  sun.shadow.camera.left=-9.5; sun.shadow.camera.right=9.5;
  sun.shadow.camera.top=9.5; sun.shadow.camera.bottom=-9.5;
  sun.shadow.bias=-0.0007; sun.shadow.normalBias=0.020;
  g.add(sun); g.add(sun.target);
  /* cool sky fill in the shadow side: nothing in shadow goes orange */
  var fill=new T.DirectionalLight('#8aa6cc',0.55);
  fill.position.set(-14.0,10.0,10.0); g.add(fill);
  var rim=new T.DirectionalLight('#ffd0a0',0.85);
  rim.position.set(-9.0,4.4,-3.0); g.add(rim);
  /* the room's own warm-white light, bounced off the floor and the ceiling */
  var warm=new T.PointLight('#ffe4c8',5.2,17,2.0); warm.position.set(0,2.05,1.9); g.add(warm);
  var warm2=new T.PointLight('#ffe8d2',4.2,13,2.0); warm2.position.set(0,2.2,-1.4); g.add(warm2);
  var warm3=new T.PointLight('#ffe0c0',3.0,11,2.0); warm3.position.set(0,2.2,4.3); g.add(warm3);
  var deckL=new T.PointLight('#ffd7b0',2.6,7.5,2.0); deckL.position.set(-0.7,1.75,-7.1); g.add(deckL);
  var deckL2=new T.PointLight('#ffdcbc',2.4,6.5,2.0); deckL2.position.set(1.5,1.55,-6.2); g.add(deckL2);
  return g;
}

/* ---------------------------------------------------------------- camera */
var Q=null;
function qn(k,dv){ var v=Q?Q.get(k):null; var n=v==null?NaN:parseFloat(v); return isFinite(n)?n:dv; }
function camSpec(){
  var dir=new T.Vector3(qn('cx',0.030),qn('cy',1.05),qn('cz',0.38));
  var spec={dir:dir,target:new T.Vector3(0,0.60,-1.10),bias:'bottom',zoom:qn('z',1.14),
            bmin:new T.Vector3(-3.14,0.0,-7.06),bmax:new T.Vector3(3.14,2.60,6.48)};
  if(st.view==='meet'){
    /* a clean cutaway from above: steep enough that no mullion crosses the subject */
    spec.dir.set(qn('mx',0.02),qn('my',0.97),qn('mz',0.24));
    spec.target.set(0,qn('ml',0.30),qn('mz2',-3.70));
    spec.bias=null; spec.zoom=qn('mz3',1.45);
    spec.bmin.set(-3.06,0.0,-5.02); spec.bmax.set(3.06,2.90,-2.36);
  } else if(st.view==='balcony'){
    spec.manual={pos:new T.Vector3(qn('bx',0.45),qn('by',1.38),qn('bz',-5.60)),
                 look:new T.Vector3(qn('bl',0.05),qn('bl2',0.86),qn('bl3',-8.30)),
                 fov:qn('bfov',54)};
  }
  spec.dir.normalize();
  return spec;
}
var CAM_POS=null, CAM_LOOK=null, CAM_TARGET=null;
function easeIO(k){ return k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2; }
function solveCam(spec){
  var cam=st.camera, w=st.host.clientWidth||390, h=st.host.clientHeight||470;
  cam.aspect=w/Math.max(1,h); cam.updateProjectionMatrix();
  var tanV=Math.tan(cam.fov*Math.PI/360), tanH=tanV*cam.aspect;
  var target=spec.target.clone();
  var corners=[], i;
  for(i=0;i<8;i++) corners.push(new T.Vector3(i&1?spec.bmax.x:spec.bmin.x,
                                               i&2?spec.bmax.y:spec.bmin.y,
                                               i&4?spec.bmax.z:spec.bmin.z));
  var d=10, MM=0.995*(spec.zoom||1);
  for(var pass=0;pass<4;pass++){
    var lo=2.0, hi=70, best=hi;
    for(var it=0;it<26;it++){
      var mid=(lo+hi)/2;
      cam.position.copy(target).addScaledVector(spec.dir,mid);
      cam.lookAt(target); cam.updateMatrixWorld(true);
      var ok=true;
      for(var c=0;c<8;c++){
        var v=corners[c].clone().project(cam);
        if(Math.abs(v.x)>MM||Math.abs(v.y)>MM||v.z>1){ ok=false; break; }
      }
      if(ok){ best=mid; hi=mid; } else { lo=mid; }
    }
    d=best;
    cam.position.copy(target).addScaledVector(spec.dir,d);
    cam.lookAt(target); cam.updateMatrixWorld(true);
    var mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;
    for(var c2=0;c2<8;c2++){
      var v2=corners[c2].clone().project(cam);
      if(v2.x<mnx)mnx=v2.x; if(v2.x>mxx)mxx=v2.x;
      if(v2.y<mny)mny=v2.y; if(v2.y>mxy)mxy=v2.y;
    }
    var ccx=(mnx+mxx)/2;
    var ccy=(spec.bias==='bottom')?(mny+qn('by2',1.12)):((mny+mxy)/2);
    if(Math.abs(ccx)<0.003&&Math.abs(ccy)<0.003) break;
    var m=cam.matrixWorld.elements;
    var right=new T.Vector3(m[0],m[1],m[2]);
    var up=new T.Vector3(m[4],m[5],m[6]);
    target.addScaledVector(right,ccx*d*tanH).addScaledVector(up,ccy*d*tanV);
  }
  return {pos:target.clone().addScaledVector(spec.dir,d),target:target};
}
function fitCamera(animate){
  if(!st.camera) return;
  if(!CAM_POS){ CAM_POS=new T.Vector3(); CAM_LOOK=new T.Vector3(); CAM_TARGET=new T.Vector3(); }
  if(st.view==='walk'){ if(st.ready) layoutPlate(); return; }
  var cs=camSpec();
  if(cs.manual){
    if(cs.manual.fov){ st.camera.fov=cs.manual.fov; st.camera.updateProjectionMatrix(); }
    var sol={pos:cs.manual.pos.clone(),target:cs.manual.look.clone()};
    if(animate){ st.anim={fp:st.camera.position.clone(),ft:CAM_LOOK.clone(),tp:sol.pos.clone(),tt:sol.target.clone(),t:0,dur:0.66}; }
    else st.anim=null;
    CAM_POS.copy(sol.pos); CAM_TARGET.copy(sol.target);
    if(!animate){ st.camera.position.copy(sol.pos); CAM_LOOK.copy(sol.target); st.camera.lookAt(sol.target); st.camera.updateMatrixWorld(true); }
    layoutPlate();
    return;
  }
  if(st.view!=='walk'&&Math.abs(st.camera.fov-qn('fov',37))>0.01){ st.camera.fov=qn('fov',37); st.camera.near=0.1; st.camera.updateProjectionMatrix(); }
  var sol=solveCam(cs);
  if(st.ready){ if(!animate){ st.camera.position.copy(sol.pos); st.camera.lookAt(sol.target); st.camera.updateMatrixWorld(true); } layoutPlate(); }
  if(animate){
    st.anim={fp:st.camera.position.clone(),ft:CAM_LOOK.clone(),
             tp:sol.pos.clone(),tt:sol.target.clone(),t:0,dur:0.66};
  } else st.anim=null;
  CAM_POS.copy(sol.pos); CAM_TARGET.copy(sol.target);
  if(!CAM_LOOK.lengthSq()) CAM_LOOK.copy(sol.target);
  if(!animate){ st.camera.position.copy(sol.pos); CAM_LOOK.copy(sol.target); st.camera.lookAt(sol.target); st.camera.updateMatrixWorld(true); }
}


/* ---------------------------------------------------------------- the sea view (walk mode)
   a real photograph of Stanley Bridge wrapped on a big cylinder around the balcony, so it holds
   its perspective as you turn your head. the water ripples and glints in a shader, and cars
   drive across the bridge road. */
var SEAV={ R:45, aspect:8192/1900, horizonV:0.5547, roadV:0.585, group:null, uT:{value:0}, cars:[], eye:1.5, H:0 };
function carTex(body){
  return tex(96,40,function(x,w,h){
    x.clearRect(0,0,w,h);
    var g=x.createLinearGradient(0,h*0.2,0,h); g.addColorStop(0,body[0]); g.addColorStop(1,body[1]);
    x.fillStyle=g; x.beginPath(); x.moveTo(4,h-8); x.lineTo(4,h-17); x.quadraticCurveTo(10,h-20,26,h-23); x.quadraticCurveTo(34,h-34,52,h-34);
    x.quadraticCurveTo(70,h-33,76,h-23); x.quadraticCurveTo(90,h-20,92,h-14); x.lineTo(92,h-8); x.closePath(); x.fill();
    x.fillStyle='rgba(20,30,44,.78)'; x.beginPath(); x.moveTo(32,h-23); x.quadraticCurveTo(38,h-31,52,h-31); x.quadraticCurveTo(66,h-30,70,h-23); x.closePath(); x.fill();
    x.fillStyle='#07080a'; x.beginPath(); x.arc(24,h-7,7,0,6.3); x.arc(72,h-7,7,0,6.3); x.fill();
    x.fillStyle='rgba(255,70,50,.95)'; x.fillRect(3,h-19,6,4);
    x.fillStyle='rgba(255,245,210,.98)'; x.fillRect(88,h-19,5,4);
    var gl=x.createRadialGradient(93,h-17,1,93,h-17,14); gl.addColorStop(0,'rgba(255,236,190,.55)'); gl.addColorStop(1,'rgba(255,236,190,0)');
    x.fillStyle=gl; x.fillRect(78,h-32,18,28);
    var gr=x.createRadialGradient(5,h-17,1,5,h-17,12); gr.addColorStop(0,'rgba(255,60,40,.5)'); gr.addColorStop(1,'rgba(255,60,40,0)');
    x.fillStyle=gr; x.fillRect(0,h-30,16,26);
  });
}
function buildSeaView(){
  var g=new T.Group(); g.userData.walkOnly=true; g.visible=false;
  /* the sky and water that carry on past the photograph, all the way round */
  var bgc=document.createElement('canvas'); bgc.width=8; bgc.height=256; var bx=bgc.getContext('2d');
  var gr=bx.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#050b16'); gr.addColorStop(0.50,'#132a44'); gr.addColorStop(0.62,'#0e2233'); gr.addColorStop(1.0,'#071219');
  bx.fillStyle=gr; bx.fillRect(0,0,8,256);
  var bt=new T.CanvasTexture(bgc); bt.colorSpace=T.SRGBColorSpace;
  var dome=new T.Mesh(new T.SphereGeometry(170,24,16),new T.MeshBasicMaterial({map:bt,side:T.BackSide,fog:false,depthWrite:false}));
  dome.renderOrder=-3; dome.position.y=SEAV.eye; g.add(dome);
  /* the photograph */
  var Rr=SEAV.R, arc=2*Math.PI*Rr, H=arc/SEAV.aspect;
  SEAV.H=H;
  var yTop=SEAV.eye+SEAV.horizonV*H;
  var geom=new T.CylinderGeometry(Rr,Rr,H,128,1,true,0,Math.PI*2);
  var mt=new T.MeshBasicMaterial({color:0xffffff,side:T.BackSide,fog:false,transparent:true,depthWrite:false});
  mt.onBeforeCompile=function(sh){
    sh.uniforms.uT=SEAV.uT;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uT;')
    .replace('#include <map_fragment>',`
      vec2 q=vMapUv;
      float vv=1.0-q.y;
      /* the band ramps in slowly below the painted bridge, so the silhouette and its lights
         stay still while the water in front of them moves */
      float wet=smoothstep(0.558,0.632,vv)*(1.0-smoothstep(0.80,0.95,vv));
      vec2 q2=q;
      /* a slow swell under a fine ripple, so the water reads as moving at 390 wide, not just
         as a still photograph with a shimmer on it */
      q2.x+=wet*(sin(q.x*900.0+uT*1.4+vv*70.0)*0.0011+sin(q.x*230.0-uT*0.55+vv*30.0)*0.0013);
      q2.y+=wet*(sin(q.x*520.0-uT*1.1)*0.0013+sin(q.x*150.0+uT*0.42+vv*40.0)*0.0012);
      vec4 sampledDiffuseColor=texture2D(map,q2);
      float lum=dot(sampledDiffuseColor.rgb,vec3(0.3,0.5,0.2));
      float gl=pow(max(0.0,sin(q.x*760.0+uT*2.4)*sin(vv*300.0-uT*1.9+q.x*180.0)),10.0);
      float gl2=pow(max(0.0,sin(q.x*330.0-uT*1.6+vv*120.0)),16.0);
      /* the sparkle belongs on open water only: on the painted bridge it read as its lights
         flickering */
      float wetg=smoothstep(0.60,0.665,vv)*(1.0-smoothstep(0.80,0.95,vv));
      sampledDiffuseColor.rgb+=wetg*(gl*0.95+gl2*0.45)*smoothstep(0.02,0.19,lum)*vec3(1.0,0.76,0.44);
      diffuseColor*=sampledDiffuseColor;`);
  };
  var cyl=new T.Mesh(geom,mt); cyl.position.y=yTop-H/2; cyl.renderOrder=-2; g.add(cyl);
  /* water carries on below the bottom of the photographed band: without this the flat
     dome colour shows through as a pale slab at the foot of the frame */
  var skMat=new T.MeshBasicMaterial({color:0x2e2c28,side:T.BackSide,fog:false,depthWrite:false});
  var skirt=new T.Mesh(new T.CylinderGeometry(Rr,Rr,H*1.4,64,1,true,0,Math.PI*2),skMat);
  skirt.position.y=(yTop-H)-H*0.7; skirt.renderOrder=-2; g.add(skirt);
  new T.TextureLoader().load('./media/seaview.jpg?v=3986f73c95',function(t){
    t.colorSpace=T.SRGBColorSpace; t.wrapS=T.RepeatWrapping; t.anisotropy=4;
    mt.map=t; mt.needsUpdate=true;
    /* the skirt stays a flat colour taken from the foot of the photograph: sampling the
       texture down there pulled a strip of sky into the bottom of the frame */
  });
  /* the Stanley Bridge, the photograph on a flat card in front of the backdrop. on the curved
     backdrop its deck bent and crawled as the camera turned; a flat card holds it still. */
  var bmat=new T.MeshBasicMaterial({transparent:true,fog:false,depthWrite:false,side:T.DoubleSide});
  var bcard=new T.Mesh(new T.PlaneGeometry(118.0,27.02),bmat);
  bcard.position.set(0,10.40,-148.4); bcard.renderOrder=-1.5;
  /* the photograph will not cut out of its own sunset sky without a pale rectangle coming with
     it, so the bridge is held back rather than shipped as a pasted band */
  bcard.visible=false; bcard.userData.walkOnly=false; window.__bcard=bcard; /* kept out of the
     scene until its sky can be cut away cleanly */
  new T.TextureLoader().load('./media/bridge.png?v=b2ad207ed2',function(t){
    t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; bmat.map=t; bmat.needsUpdate=true;
  });
  /* the bay crossing is painted into the backdrop itself (media/seaview.jpg): a flat
     silhouette cannot wobble the way a mesh or a photograph on a card did. */
  /* cars on the bridge road */
  var bodies=[['#2b2f36','#121418'],['#8c2f26','#3c1411'],['#d7d4cc','#8a877f'],['#1e3552','#0d1a2a'],['#c9a24a','#6a5420'],['#222','#0a0a0a']];
  var road=SEAV.eye-(SEAV.roadV-SEAV.horizonV)*H;
  var carW=3.6, carH=carW*40/96;
  for(var i=0;i<0;i++){
    var dir=(i%2===0)?1:-1;
    var m=new T.Mesh(new T.PlaneGeometry(carW,carH),new T.MeshBasicMaterial({map:carTex(bodies[i%bodies.length]),transparent:true,depthWrite:false,fog:false}));
    m.scale.x=dir; m.renderOrder=-1;
    var car={m:m,u:0.03+(i*0.113)%0.9,sp:(0.026+((i*37)%7)*0.005)*dir,dy:(dir>0?-0.05:0.10)};
    g.add(m); SEAV.cars.push(car);
  }
  SEAV.road=road; SEAV.group=g;
  return g;
}
function seaTick(t,dt){
  if(!SEAV.group||!SEAV.group.visible) return;
  SEAV.uT.value=t;
  var Rr=SEAV.R-0.6;
  for(var i=0;i<SEAV.cars.length;i++){
    var c=SEAV.cars[i]; c.u+=c.sp*dt; if(c.u>0.97) c.u=0.03; if(c.u<0.03) c.u=0.97;
    var th=c.u*Math.PI*2;
    c.m.position.set(Rr*Math.sin(th),SEAV.road+c.dy,Rr*Math.cos(th));
    c.m.rotation.y=th+Math.PI;
    /* cars only belong on the causeway that is actually in the world: fade them in and out
       at its ends instead of letting them run round the back of the dome over open sea */
    var vis=0;
    if(c.u>0.335&&c.u<0.705){ vis=Math.min(1,(c.u-0.335)/0.05,(0.705-c.u)/0.05); }
    if(c.u>0.455&&c.u<0.585) vis=0;                    /* they pass behind the towers */
    c.m.material.opacity=vis;
  }
}

/* ---------------------------------------------------------------- walk mode (eye level) */
window.__walkPause=function(p){ if(p){ WALK.k.f=WALK.k.b=WALK.k.l=WALK.k.r=0; } if(WALK.ui) WALK.ui[0].style.pointerEvents=p?'none':''; };
var WALK={ x:-0.60, z:5.5, yaw:0, pitch:-0.04, eye:1.62, rad:0.13, fov:72,
           k:{f:0,b:0,l:0,r:0}, active:false, rects:null, ui:null, look:null, sel:null };
function walkRects(){
  var r=[];
  DESKS.forEach(function(d){
    r.push([d.x-0.70,d.x+0.70,d.z-0.38,d.z+0.34]);          /* desk + monitors */
    r.push([d.x-0.36,d.x+0.36,d.z+0.30,d.z+0.98]);          /* chair + sitter */
  });
  r.push([2.30,3.1,3.20,5.50]);                              /* coffee counter */
  r.push([-3.1,-2.50,4.65,6.5]);                             /* credenza */
  r.push([-3.1,-1.15,4.15,4.95]);                            /* sofa */
  r.push([-2.55,-1.55,5.25,6.05]);                           /* coffee table */
  r.push([-2.95,-2.50,5.75,6.25]);                           /* floor lamp */
  r.push([-1.95,1.45,-4.40,-3.00]);                          /* meeting table + chairs */
  r.push([2.38,2.86,5.7,6.2]); r.push([-3.0,-2.55,-2.35,-1.85]); r.push([2.55,3.0,-2.35,-1.85]);
  /* balcony furniture */
  r.push([-2.30,-1.60,-6.90,-5.00]); r.push([-1.00,-0.30,-6.90,-5.00]); r.push([0.28,0.98,-6.25,-5.60]);
  r.push([2.20,2.90,-6.50,-5.80]); r.push([-2.95,-2.35,-6.50,-5.80]);
  return r;
}
function walkBlocked(x,z){
  var rad=WALK.rad, i, q;
  if(x<R.x0+0.16||x>R.x1-0.16) return true;
  if(z>R.z1-0.30) return true;
  var inDoor=(x>1.62&&x<2.18);                               /* the meeting-room door is x 1.55..2.25 */
  var bDoor=(x>0.74&&x<2.16);                                /* the balcony door is x 0.55..2.35 */
  if(z<-8.45) return true;
  if(z<-5.25){ /* the balcony deck */ }
  else if(z<-4.80){ if(!bDoor) return true; }                /* through the sliding door */
  else if(z<-2.55){ }                                        /* inside the meeting room */
  else if(z<-2.25){ if(!inDoor) return true; }               /* the glass wall and its door */
  for(i=0;i<WALK.rects.length;i++){
    q=WALK.rects[i];
    if(x>q[0]-rad&&x<q[1]+rad&&z>q[2]-rad&&z<q[3]+rad) return true;
  }
  return false;
}
function walkStep(dt){
  var k=WALK.k, f=(k.f?1:0)-(k.b?1:0), sd=(k.r?1:0)-(k.l?1:0);
  if(!f&&!sd) return;
  var sp=1.25*dt*qn('wspd',1), sy=Math.sin(WALK.yaw), cy=Math.cos(WALK.yaw);
  var dx=(-sy*f+cy*sd)*sp, dz=(-cy*f-sy*sd)*sp;
  var nx=WALK.x+dx, nz=WALK.z+dz;
  if(!walkBlocked(nx,WALK.z)) WALK.x=nx;
  if(!walkBlocked(WALK.x,nz)) WALK.z=nz;
}
function walkApply(){
  var c=st.camera;
  c.position.set(WALK.x,WALK.eye+Math.sin(st.last/1000*1.6)*0.004,WALK.z);
  c.rotation.order='YXZ'; c.rotation.set(WALK.pitch,WALK.yaw,0);
}
function walkUI(){
  if(WALK.ui) return;
  var host=st.host;
  var look=document.createElement('div'); look.className='walk-look';
  var pad=document.createElement('div'); pad.className='walk-pad';
  pad.innerHTML='<button class="wk-f" data-k="f" aria-label="للأمام">▲</button>'+
    '<button class="wk-l" data-k="l" aria-label="يسار">◀</button>'+
    '<button class="wk-r" data-k="r" aria-label="يمين">▶</button>'+
    '<button class="wk-b" data-k="b" aria-label="للخلف">▼</button>';
  var hint=document.createElement('div'); hint.className='walk-hint';
  hint.textContent='اسحب للتلفّت · امسك الأسهم للمشي · اضغط على أي شاشة';
  host.appendChild(look); host.appendChild(pad); host.appendChild(hint);
  WALK.ui=[look,pad,hint]; WALK.look=look;
  setTimeout(function(){ hint.classList.add('gone'); },5200);

  pad.querySelectorAll('button').forEach(function(b){
    var key=b.dataset.k;
    function dn(e){ e.preventDefault(); e.stopPropagation(); WALK.k[key]=1; b.classList.add('on'); try{ b.setPointerCapture(e.pointerId); }catch(_){} }
    function up(e){ e.preventDefault(); WALK.k[key]=0; b.classList.remove('on'); }
    b.addEventListener('pointerdown',dn);
    b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up); b.addEventListener('lostpointercapture',up);
    b.addEventListener('contextmenu',function(e){ e.preventDefault(); });
  });
  window.addEventListener('keydown',function(e){
    if(!WALK.active) return;
    var m={ArrowUp:'f',w:'f',W:'f',ArrowDown:'b',s:'b',S:'b',ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r'}[e.key];
    if(m){ WALK.k[m]=1; e.preventDefault(); }
  });
  window.addEventListener('keyup',function(e){
    var m={ArrowUp:'f',w:'f',W:'f',ArrowDown:'b',s:'b',S:'b',ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r'}[e.key];
    if(m) WALK.k[m]=0;
  });
  /* drag to look; a short still tap picks what is under the finger */
  var drag=null;
  look.addEventListener('pointerdown',function(e){
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now(),moved:0};
    try{ look.setPointerCapture(e.pointerId); }catch(_){}
  });
  look.addEventListener('pointermove',function(e){
    if(!drag||e.pointerId!==drag.id) return;
    var dx=e.clientX-drag.x, dy=e.clientY-drag.y; drag.x=e.clientX; drag.y=e.clientY;
    drag.moved+=Math.abs(dx)+Math.abs(dy);
    var hh=host.clientHeight||600;
    WALK.yaw-=dx*(WALK.fov*Math.PI/180)/hh*1.05;
    WALK.pitch=Math.max(-1.1,Math.min(0.9,WALK.pitch-dy*(WALK.fov*Math.PI/180)/hh*1.05));
  });
  function end(e){
    if(!drag||e.pointerId!==drag.id) return;
    var tap=drag.moved<10, cx=drag.sx, cy=drag.sy; drag=null;
    if(tap) walkTap(cx,cy);
  }
  look.addEventListener('pointerup',end); look.addEventListener('pointercancel',function(){ drag=null; });
}
function walkTap(cx,cy){
  var r=st.host.getBoundingClientRect();
  var ndc=new T.Vector2(((cx-r.left)/r.width)*2-1,-((cy-r.top)/r.height)*2+1);
  var rc=new T.Raycaster(); rc.setFromCamera(ndc,st.camera);
  if(!st.screens){ st.screens=[]; st.scene.traverse(function(o){ if(o.isMesh&&o.userData&&o.userData.screen) st.screens.push(o); }); }
  var hit=rc.intersectObjects(st.screens,false)[0];
  if(/[?&]tapdbg=1/.test(location.search||'')) (function(){ var o=[],v=new T.Vector3(); st.screens.forEach(function(m){ m.getWorldPosition(v); var d=v.distanceTo(st.camera.position); v.project(st.camera); if(v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1&&d<6) o.push(m.userData.screen.id+':'+Math.round((v.x*.5+.5)*r.width)+','+Math.round((-v.y*.5+.5)*r.height)+'@'+d.toFixed(1)); }); st.dbgp=o.join(' | '); })();
  document.title=st.dbgp+' || tap n='+st.screens.length+' hit='+(hit?hit.object.userData.screen.id+'@'+hit.distance.toFixed(2):'none');
  var pick=(hit&&hit.distance<6.5)?hit.object.userData.screen:null;
  if(!pick){
    /* fat-finger fallback: the nearest monitor whose centre is within ~34px of the tap */
    var best=1e9, pv=new T.Vector3();
    st.screens.forEach(function(m){
      m.getWorldPosition(pv); var dist=pv.distanceTo(st.camera.position); if(dist>6.5) return;
      pv.project(st.camera); if(pv.z>1) return;
      var px=(pv.x*0.5+0.5)*r.width+r.left, py=(-pv.y*0.5+0.5)*r.height+r.top;
      var dd=Math.hypot(px-cx,py-cy); if(dd<34&&dd<best){ best=dd; pick=m.userData.screen; }
    });
  }
  if(pick) st.host.dispatchEvent(new CustomEvent('screen',{detail:pick,bubbles:true}));
}
function walkEnter(){
  walkUI();
  if(!WALK.rects) WALK.rects=walkRects();
  WALK.active=true;
  WALK.ui.forEach(function(n){ n.style.display=''; });
  st.host.classList.add('walking');
  st.scene.traverse(function(o){ if(o.userData&&o.userData.walkOnly&&!o.userData.keepHidden) o.visible=true; });
  st.camera.fov=WALK.fov; st.camera.near=0.06; st.camera.updateProjectionMatrix();
  walkApply(); st.camera.updateMatrixWorld(true);
}
function walkLeave(){
  WALK.active=false; WALK.k.f=WALK.k.b=WALK.k.l=WALK.k.r=0;
  if(WALK.ui) WALK.ui.forEach(function(n){ n.style.display='none'; });
  st.host.classList.remove('walking');
  st.scene.traverse(function(o){ if(o.userData&&o.userData.walkOnly) o.visible=false; });
  st.camera.fov=37; st.camera.near=0.1; st.camera.updateProjectionMatrix();
  st.camera.rotation.order='XYZ';
}

/* ---------------------------------------------------------------- mount */
function buildProxies(){
  var ui=document.createElement('div'); ui.className='scene3d-ui';
  st.host.appendChild(ui); st.uiLayer=ui; st.proxies={};
  ORDER.forEach(function(id){
    var e=st.byId[id]; if(!e) return;
    var d=document.createElement('div');
    d.className='station emp';
    d.dataset.id=id;
    d.setAttribute('role','button');
    d.setAttribute('tabindex','0');
    d.setAttribute('aria-label',e.first+' — '+e.role);
    d.innerHTML='<span class="ring"></span><span class="nm">'+e.first+'</span>'+
                '<span class="st"></span><span class="wk"><i></i><i></i><i></i></span>';
    d.addEventListener('click',function(){ pick(id); });
    d.addEventListener('keydown',function(ev){
      if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); pick(id); }
    });
    ui.appendChild(d);
    st.proxies[id]=d;
  });
}
function pick(id){
  st.host.dispatchEvent(new CustomEvent('pick',{detail:id,bubbles:true}));
}
var _v3=null;
function updateProxies(){
  if(!st.uiLayer||!_v3) return;
  var w=st.host.clientWidth||1, h=st.host.clientHeight||1;
  for(var i=0;i<ORDER.length;i++){
    var id=ORDER[i], d=st.proxies[id]; if(!d) continue;
    var s=st.stations[id]; if(!s){ d.style.display='none'; continue; }
    d.style.display='block';
    _v3.set(s.world.x,1.30,s.world.z).project(st.camera);
    var x=(_v3.x*0.5+0.5)*w, y=(-_v3.y*0.5+0.5)*h;
    if(_v3.z>1){ d.style.display='none'; continue; }
    d.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';
  }
}
function paintLabels(){
  var team=(window.Office&&window.Office.state&&window.Office.state.team)||{};
  ORDER.forEach(function(id){
    var d=st.proxies[id]; if(!d) return;
    var el=d.querySelector('.st'); if(!el) return;
    var t=team[id]||{};
    var txt='';
    if(t.status==='working'&&t.task&&t.task.title) txt=t.task.title;
    else if(t.status==='done') txt='خلّص';
    txt=String(txt).replace(/\s+/g,' ').trim();
    if(txt.length>22) txt=txt.slice(0,21)+'…';
    if(el.textContent!==txt) el.textContent=txt;
    d.classList.toggle('hasst',!!txt);
  });
}
function paintStates(){
  ORDER.forEach(function(id){
    var s=st.stations[id]; if(!s) return;
    var m=st.states[id]||{}, status=m.status||'idle';
    var col = status==='working'?COL.amber: status==='done'?COL.green: m.noKey?'#5a4a38':'#3a3f45';
    if(s.led) s.led.color.set(col);
    s.status=status;
    var d=st.proxies[id];
    if(d){
      d.classList.toggle('working',status==='working');
      d.classList.toggle('done',status==='done');
      d.classList.toggle('nokey',!!m.noKey);
    }
  });
}
function layoutPlate(){
  var v=st.video, bal=(st.view==='balcony'), HOST=st.host;
  if(!HOST) return;
  for(var i=0;i<st.plate.length;i++) st.plate[i].visible=!bal;
  if(st.scene){ st.scene.traverse(function(o){
    if(o.userData&&o.userData.plate){ o.visible=!(bal||st.view==='walk'); return; }
    if(o.userData&&o.userData.glassPanel){ o.visible=!bal; return; }
    if(o.userData&&o.userData.balusters){ o.visible=bal; return; }
    if(!o.isMesh||!o.geometry) return;
    var pr=o.geometry.parameters;
    if(pr&&o.geometry.type==='PlaneGeometry'&&pr.width>18&&pr.height>18&&!o.userData.deck&&!o.userData.walkOnly) o.visible=!(bal||st.view==='walk');
  }); }
  var box=(HOST.closest&&HOST.closest('.room3d'))||HOST.parentNode||HOST;
  if(box&&box.classList) box.classList.toggle('sea',bal);
  if(st.renderer){
    st.renderer.setClearAlpha(bal?0:1);
    st.renderer.setClearColor(new T.Color('#0a0908'),bal?0:1);
  }
  if(st.scene) st.scene.background=bal?null:new T.Color('#0a0908');
  if(!v) return;
  if(!bal){ try{ v.pause(); }catch(e){} return; }
  var w=HOST.clientWidth||390, h=HOST.clientHeight||470;
  var cam=st.camera;
  /* percentage geometry: the clip's waterline always lands on the bridge's feet at 49% of the panel,
     and the clip covers the panel however the host resizes */
  var hp=0.40+qn('vo',0), HORIZON=0.63, SC=1.25;
  var dh=SC*100, top=(hp-HORIZON*SC)*100;
  v.style.height=dh.toFixed(1)+'%';
  v.style.width='auto';
  v.style.top=top.toFixed(1)+'%';
  v.style.left='50%';
  v.style.transform='translateX(calc(-50% + '+(qn('qx',0)*12).toFixed(1)+'%))';
  if(qn('still',0)!==1){ try{ var pr=v.play(); if(pr&&pr.catch) pr.catch(function(){}); }catch(e){} }
}
function setView(v){
  var was=st.view, toBal=(v==='balcony');
  if(toBal) v='walk';
  st.view=(v==='meet'||v==='walk')?v:'all';
  if(toBal){ WALK.x=0.55; WALK.z=-6.9; WALK.yaw=0; WALK.pitch=-0.15; }
  if(st.ready){
    if(was==='walk'&&st.view!=='walk') walkLeave();
    if(st.view==='walk') walkEnter();
    else fitCamera(true);
    layoutPlate();
  }
}
function resize(){
  if(!st.renderer||!st.camera) return;
  var w=st.host.clientWidth||390, h=st.host.clientHeight||470;
  st.renderer.setSize(w,h,false);
  if(st.composer){ st.composer.setPixelRatio(st.renderer.getPixelRatio()); st.composer.setSize(w,h); }
  st.camera.aspect=w/Math.max(1,h);
  st.camera.updateProjectionMatrix();
  fitCamera();
  /* setSize clears the drawing buffer: repaint at once so a resize never leaves the canvas blank */
  if(st.ready&&st.scene&&st.camera){
    st.camera.updateMatrixWorld();
    if(st.composer&&st.view!=='balcony') st.composer.render(); else st.renderer.render(st.scene,st.camera);
  }
}
function mountNow(host,castData){
  st.host=host; st.cast=castData||[]; st.byId={};
  (st.cast||[]).forEach(function(e){ st.byId[e.id]=e; });
  initTex();
  TX.glass=glassTex();
  TX.wood=deckTex(); TX.wood.repeat.set(1.3,0.7);
  _v3=new T.Vector3();

  st.scene=new T.Scene();
  st.scene.background=new T.Color('#0a0908');
  st.scene.fog=new T.Fog('#33455c',26,120);

  var w=host.clientWidth||390, h=host.clientHeight||470;
  window.__scene=st.scene;
  st.camera=new T.PerspectiveCamera(qn('fov',37),w/Math.max(1,h),0.1,260);
  window.__cam=st.camera;

  st.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:true});
  st.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  st.renderer.setSize(w,h,false);
  st.renderer.shadowMap.enabled=true;
  st.renderer.shadowMap.type=T.PCFSoftShadowMap;
  st.renderer.toneMapping=T.ACESFilmicToneMapping;
  st.renderer.toneMappingExposure=1.09;
  st.renderer.outputColorSpace=T.SRGBColorSpace;
  var cv=st.renderer.domElement;
  cv.className='scene3d-canvas';
  cv.setAttribute('aria-hidden','true');
  host.appendChild(cv);

  STEAM_MAT=new T.MeshBasicMaterial({map:TX.steam,transparent:true,opacity:0.0,
    depthWrite:false,blending:T.AdditiveBlending,color:new T.Color('#ffe8cf'),fog:false});

  var floor=buildFloor();
  st.scene.add(floor);
  /* a dark studio base: the plate sits on something instead of floating in the void */
  var base=new T.Mesh(new T.PlaneGeometry(420,420),
    new T.MeshStandardMaterial({color:new T.Color('#0c0f14'),roughness:0.95,metalness:0.0}));
  base.rotation.x=-Math.PI/2; base.position.y=-2.26; st.scene.add(base);
  st.scene.add(addLights());
  st.floor=floor;

  /* the real sea is a full-bleed <video> behind the canvas, not a mesh: see layoutPlate */
  st.vplate=null; st.video=null; st.plate=[]; st.furn=[];
  st.scene.traverse(function(o){
    if(o.isMesh&&o.userData&&o.userData.plate) st.plate.push(o);
    if(o.userData&&o.userData.balconyFurn) st.furn.push(o);
  });
  st.video=document.getElementById('seabg');
  if(st.video){
    st.video.muted=true; st.video.loop=true;
    st.video.addEventListener('playing',function(){ st.videoReady=true; });
  }

  /* bloom: what makes the LEDs, the pendants and the screens read as light */
  st.composer=null; st.bloom=null;
  if(st.post){
    try{
      var RT=new T.WebGLRenderTarget(Math.max(1,w),Math.max(1,h),{type:T.HalfFloatType});
      st.composer=new st.post.EffectComposer(st.renderer,RT);
      st.composer.addPass(new st.post.RenderPass(st.scene,st.camera));
      st.bloom=new st.post.UnrealBloomPass(new T.Vector2(Math.max(1,w),Math.max(1,h)),0.62,0.70,0.86);
      st.composer.addPass(st.bloom);
      st.composer.addPass(new st.post.OutputPass());
      st.composer.setPixelRatio(st.renderer.getPixelRatio());
      st.composer.setSize(w,h);
    }catch(err){ st.composer=null; if(window.console) console.warn('bloom off',err); }
  }

  /* the warm emissives breathe */
  st.pulse=[];
  st.scene.traverse(function(o){
    if(!o.isMesh||!o.material||!o.material.isMeshBasicMaterial||o.material.map) return;
    var c=o.material.color;
    if(c.r>0.85&&c.g>0.35&&c.g<0.88&&c.b<0.70) st.pulse.push({m:o.material,c:c.clone()});
  });

  /* billboards: the small additive glows always face the lens */
  st.billboards=[];
  st.scene.traverse(function(o){
    if(o.userData&&o.userData.billboard) st.billboards.push(o);
  });

  /* no shadows from tiny props: keeps the shadow pass cheap */
  var bb=new T.Box3(), sz=new T.Vector3();
  st.scene.traverse(function(o){
    if(!o.isMesh||!o.castShadow) return;
    bb.setFromObject(o); bb.getSize(sz);
    if(Math.max(sz.x,sz.y,sz.z)<0.14) o.castShadow=false;
  });

  buildProxies();
  fitCamera();
  paintStates();

  var vig=document.createElement('div'); vig.className='scene3d-vig'; host.appendChild(vig);
  var grain=document.createElement('div'); grain.className='scene3d-grain'; host.appendChild(grain);

  if(window.ResizeObserver){ st.ro=new ResizeObserver(function(){ resize(); }); st.ro.observe(host); }
  else window.addEventListener('resize',resize);
  window.addEventListener('orientationchange',resize);
  document.addEventListener('visibilitychange',function(){
    st.hidden=document.hidden; if(!st.hidden) st.last=0;
  });

  var mv=/[?&]view=(all|meet|walk|balcony)/.exec(location.search||'');
  if(mv){ st.view=mv[1]; if(st.view==='balcony'){ st.view='walk'; WALK.x=1.55; WALK.z=-6.7; WALK.yaw=0; WALK.pitch=-0.15; } if(st.view==='walk'){ walkEnter(); var wq=qn('wx',NaN); if(isFinite(wq)) WALK.x=wq; wq=qn('wz',NaN); if(isFinite(wq)) WALK.z=wq; wq=qn('wy',NaN); if(isFinite(wq)) WALK.yaw=wq; wq=qn('wp',NaN); if(isFinite(wq)) WALK.pitch=wq; walkApply(); st.camera.updateMatrixWorld(true); } else fitCamera(); }
  layoutPlate();
  var tp=/[?&]tap=([0-9.]+),([0-9.]+)/.exec(location.search||''); if(tp) setTimeout(function(){ var r=st.host.getBoundingClientRect(); walkTap(r.left+parseFloat(tp[1]),r.top+parseFloat(tp[2])); },1500);
  st.last=0; st.frames=0; st.acc=0;
  if(st.raf) cancelAnimationFrame(st.raf);
  st.raf=requestAnimationFrame(frame);
  window.dispatchEvent(new Event('office:state'));
}

/* ---------------------------------------------------------------- loop */
function frame(now){
  st.raf=requestAnimationFrame(frame);
  if(st.hidden) return;
  var t=now/1000;
  var dt=st.last?Math.min(0.06,(now-st.last)/1000):0.016;
  st.last=now;
  var k;
  for(k=0;k<ORDER.length;k++){
    var s=st.stations[ORDER[k]];
    if(s&&s.person) s.person.update(t,dt,s.status);
  }
  if(st.view==='walk'){
    walkStep(dt); walkApply();
  } else if(st.anim){
    var A=st.anim; A.t+=dt;
    var e=easeIO(Math.min(1,A.t/A.dur));
    st.camera.position.lerpVectors(A.fp,A.tp,e);
    CAM_LOOK.lerpVectors(A.ft,A.tt,e);
    st.camera.lookAt(CAM_LOOK);
    if(e>=1){ st.anim=null; CAM_LOOK.copy(CAM_TARGET); }
  } else {
    st.camera.position.copy(CAM_POS);
    st.camera.position.x+=Math.sin(t*0.10)*0.045;
    st.camera.position.y+=Math.sin(t*0.067+1.2)*0.026;
    st.camera.lookAt(CAM_TARGET);
  }
  st.camera.updateMatrixWorld();
  for(k=0;k<st.billboards.length;k++) st.billboards[k].quaternion.copy(st.camera.quaternion);

  /* life: the LED line breathes, steam rises, cursors move, screens stay awake */
  if(st.pulse){
    for(k=0;k<st.pulse.length;k++){
      var pb=st.pulse[k];
      var kk=0.86+0.14*Math.sin(t*0.55+k*0.9);
      pb.m.color.copy(pb.c).multiplyScalar(kk);
    }
  }
  for(k=0;k<STEAM.length;k++){
    var sw=STEAM[k], su=sw.userData.st;
    var fr=(t*0.11+su.ph)%1;
    sw.position.y=0.845+fr*0.30;
    sw.position.x=-0.52+su.dx*fr+Math.sin(t*0.5+su.ph*7)*0.012;
    sw.material.opacity=Math.sin(Math.PI*fr)*0.17;
    sw.quaternion.copy(st.camera.quaternion);
  }
  for(k=0;k<CURSORS.length;k++){
    var cu=CURSORS[k];
    cu.m.position.x=Math.sin(t*cu.sp+cu.ph)*0.20;
    cu.m.position.y=Math.sin(t*cu.sp*0.63+cu.ph*1.7)*0.095;
  }

  seaTick(t,dt);
  /* the screens are awake: redraw the shared monitor textures a few times a second */
  st.scrT=(st.scrT||0)+dt;
  if(st.scrT>0.2&&window.ZScreen&&st.view!=='balcony'){
    st.scrT=0;
    for(var sk in TX.screens){ var tx=TX.screens[sk], cvs=tx.image; window.ZScreen.draw(cvs.getContext('2d'),cvs.width,cvs.height,sk,t,0); tx.needsUpdate=true; }
  }
  if(st.composer&&st.view!=='balcony') st.composer.render(); else st.renderer.render(st.scene,st.camera);
  st.labelT+=dt;
  if(st.labelT>0.35){ st.labelT=0; paintLabels(); }
  updateProxies();

  st.frames++; st.acc+=dt;
  if(st.frames===120){
    var avg=st.acc/st.frames*1000;
    st.fps=1000/avg;
    if(avg>24&&st.quality===1){
      st.quality=2; st.renderer.setPixelRatio(1); resize();
    }
    st.frames=0; st.acc=0;
  }
}

/* ---------------------------------------------------------------- boot */
function boot(){
  if(st.ready||st.loading) return;
  st.loading=true;
  import(THREE_URL).then(function(M){
    T=M; st.ready=true;
    var addons=['./addons/postprocessing/EffectComposer.js','./addons/postprocessing/RenderPass.js',
                './addons/postprocessing/UnrealBloomPass.js','./addons/postprocessing/OutputPass.js'];
    return Promise.all(addons.map(function(u){ return import(u); })).then(function(m){
      st.post={EffectComposer:m[0].EffectComposer,RenderPass:m[1].RenderPass,
               UnrealBloomPass:m[2].UnrealBloomPass,OutputPass:m[3].OutputPass};
    }).catch(function(err){
      st.post=null;
      if(window.console) console.warn('post fx unavailable',err);
    }).then(function(){
      try{ if(st.pending) mountNow(st.pending.host,st.pending.cast); }
      catch(err){
        if(window.console) console.error('3D mount failed',err&&err.stack||err);
        showErr(err);
      }
    });
  }).catch(function(err){
    if(window.console) console.warn('3D unavailable',err);
    if(SVGScene&&st.pending) SVGScene.mount(st.pending.host,st.pending.cast);
    else if(st.pending) showErr(err);
  });
}
function showErr(err){
  if(!/(\?|&)debug=1/.test(location.search||'')) return;
  try{
    var d=document.createElement('div');
    d.style.cssText='position:absolute;left:6px;right:6px;bottom:6px;z-index:9;background:#3a0d0d;'+
      'color:#ffd0d0;font:10px/1.4 monospace;padding:8px;border-radius:8px;white-space:pre-wrap';
    d.textContent='3D: '+(err&&(err.stack||err.message)||err);
    (st.host||document.body).appendChild(d);
  }catch(e){}
}
window.addEventListener('error',function(ev){ if(st.ready) showErr(ev.error||ev.message); });
if(/(\?|&)debug=1/.test(location.search||'')){
  setInterval(function(){ try{ document.title=JSON.stringify(Scene3D.debug()); }catch(e){} },300);
}

var Scene3D={
  walkState:function(){ return {x:WALK.x,z:WALK.z,yaw:WALK.yaw,pitch:WALK.pitch,active:WALK.active}; },
  walkSet:function(o){ if(o.yaw!=null) WALK.yaw=o.yaw; if(o.x!=null) WALK.x=o.x; if(o.z!=null) WALK.z=o.z; if(o.pitch!=null) WALK.pitch=o.pitch; },
  mount:function(host,cast){
    Q=(function(){ try{ return new URLSearchParams(location.search||''); }catch(e){ return null; } })();
    st.pending={host:host,cast:cast}; boot();
  },
  setStates:function(m){ st.states=m||{}; if(st.ready) paintStates(); },
  setRoom:function(){ setView('all'); },
  setView:setView,
  walk:function(){},
  nudge:function(){},
  closeup:function(){},
  debug:function(){ return {ready:st.ready,quality:st.quality,fps:st.fps||null,
    info:st.renderer?st.renderer.info.render:null,
    host:st.host?[st.host.clientWidth,st.host.clientHeight]:null,
    cam:CAM_POS?[+CAM_POS.x.toFixed(2),+CAM_POS.y.toFixed(2),+CAM_POS.z.toFixed(2)]:null,
    dist:CAM_POS&&CAM_TARGET?+CAM_POS.distanceTo(CAM_TARGET).toFixed(2):null,
    view:st.view,
    crect:(function(){ try{ var c=st.renderer.domElement, r=c.getBoundingClientRect(); return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height),c.width,c.height]; }catch(e){ return null; } })(),
    deckinfo:(function(){ var out=[]; st.scene.traverse(function(o){ if(o.userData&&o.userData.deck){ var wp=new T.Vector3(); o.getWorldPosition(wp); out.push([o.visible,wp.x.toFixed(2),wp.y.toFixed(2),wp.z.toFixed(2),o.geometry.parameters.width,o.geometry.parameters.height,o.parent.visible,o.parent.type]); } }); return out; })(),
    deck:(function(){ try{ var b=null; st.scene.traverse(function(o){ if(o.userData&&o.userData.deck){ o.geometry.computeBoundingBox(); b=o.geometry.boundingBox; } }); return b?[b.min.x.toFixed(2),b.min.z.toFixed(2),b.max.x.toFixed(2),b.max.z.toFixed(2)]:null; }catch(e){ return 'err'; } })(),
    vrect:(function(){ try{ var r=st.video.getBoundingClientRect(); return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]; }catch(e){ return null; } })(),
    hrect:(function(){ try{ var r=st.host.getBoundingClientRect(); return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]; }catch(e){ return null; } })(),
    vparent:(function(){ try{ var p=st.video.parentNode; var r=p.getBoundingClientRect(); return [p.className||p.id,Math.round(r.top),Math.round(r.height)]; }catch(e){ return null; } })()}; },
  ORDER:ORDER, POS:{}, COFFEE:{x:4.4,y:1.3}
};
window.Scene3D=Scene3D;
if(!window.Scene) window.Scene=Scene3D;
else window.Scene=Scene3D;
})();
