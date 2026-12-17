/* ZORG venue tour — 3D engine (three.js r170). One space per venue, tap a spot to enter.
   Person builder, textures, props and camera fit are the same code that shipped in the office build. */
(function(){
'use strict';
var THREE_URL='./three.module.min.js';
var T=null;
var V=window.VENUE||{};
var ROOM={w:(V.room&&V.room.w)||9.0,d:(V.room&&V.room.d)||7.0,h:(V.room&&V.room.h)||2.75};
var PAL=Object.assign({floor:'#a8855f',wall:'#241d17',trim:'#141110',accent:'#e8a45f',accent2:'#7fa9a0',
  sky:'#ffcf9a',hemiSky:'#ffd9b0',hemiGround:'#1a1512',key:'#ffc489',fill:'#8fa6c4',rim:'#ffd7a8'},V.pal||{});
var SPOTS=(V.spots||[]).slice();
var ORDER=SPOTS.map(function(s){return s.id;});

var st={ready:false,loading:false,host:null,scene:null,camera:null,renderer:null,fill:null,
        view:'angle',closeup:null,states:{},stations:{},proxies:{},groups:{},raf:0,last:0,anim:null,
        hidden:false,quality:1,frames:0,acc:0,byId:{}};
var camera=null,_v3=null;

function hasWebGL(){
  try{ var c=document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2')||c.getContext('webgl')));
  }catch(e){ return false; }
}

/* ---------------- colour helpers ---------------- */
function shade(hex,amt){
  var h=String(hex).replace('#','');
  if(h.length===3) h=h.split('').map(function(c){return c+c;}).join('');
  var n=parseInt(h,16), r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  function f(v){ return Math.max(0,Math.min(255,Math.round(v+(amt<0?v:255-v)*amt))); }
  return '#'+((1<<24)+(f(r)<<16)+(f(g)<<8)+f(b)).toString(16).slice(1);
}

/* ---------------- caches ---------------- */
var GC={}, MC={};
function geo(k,fn){ if(!GC[k]) GC[k]=fn(); return GC[k]; }
function mat(color,rough,metal){
  var key=color+'|'+rough+'|'+(metal||0);
  if(!MC[key]) MC[key]=new T.MeshStandardMaterial({color:new T.Color(color),roughness:rough==null?0.85:rough,metalness:metal||0});
  return MC[key];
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

/* ---------------- textures ---------------- */
function floorTex(tint,dark){
  return tex(512,512,function(x,w,h){
    var R=rnd(7);
    x.fillStyle=dark?'#2b2622':'#4a3a2b'; x.fillRect(0,0,w,h);
    var plank=64;
    for(var row=0;row<8;row++){
      var y=row*plank, off=(row%2)?plank*0.5:0;
      for(var col=-1;col<9;col++){
        var px=col*plank*2+off;
        var base=dark?34+R()*12:74+R()*22;
        x.fillStyle='rgb('+Math.round(base*1.20)+','+Math.round(base*0.94)+','+Math.round(base*0.74)+')';
        x.fillRect(px,y,plank*2-2,plank-2);
        for(var i=0;i<22;i++){
          x.strokeStyle='rgba(0,0,0,'+(0.05+R()*0.12).toFixed(3)+')';
          x.lineWidth=0.7+R()*1.4; x.beginPath();
          var gy=y+R()*plank; x.moveTo(px,gy);
          x.bezierCurveTo(px+plank*0.6,gy+R()*4-2,px+plank*1.3,gy+R()*4-2,px+plank*2,gy+R()*3-1.5);
          x.stroke();
        }
        x.strokeStyle='rgba(0,0,0,.35)'; x.lineWidth=1.4;
        x.strokeRect(px+0.5,y+0.5,plank*2-2,plank-2);
      }
    }
    if(tint){ x.fillStyle=tint; x.fillRect(0,0,w,h); }
  },[2.2,1.6]);
}
function tileTex(tint){
  return tex(512,512,function(x,w,h){
    var R=rnd(17);
    x.fillStyle='#cfdadd'; x.fillRect(0,0,w,h);
    var s=128;
    for(var r=0;r<4;r++){ for(var c=0;c<4;c++){
      var px=c*s, py=r*s, b=230+R()*8;
      var g=x.createLinearGradient(px,py,px+s,py+s);
      g.addColorStop(0,'rgb('+Math.round(b+6)+','+Math.round(b+9)+','+Math.round(b+9)+')');
      g.addColorStop(1,'rgb('+Math.round(b-10)+','+Math.round(b-6)+','+Math.round(b-5)+')');
      x.fillStyle=g; x.fillRect(px+2.5,py+2.5,s-5,s-5);
      for(var i=0;i<40;i++){
        x.fillStyle='rgba(150,172,178,'+(0.02+R()*0.05).toFixed(3)+')';
        x.fillRect(px+3+R()*(s-12),py+3+R()*(s-12),2+R()*9,1.4);
      }
    }}
    if(tint){ x.fillStyle=tint; x.fillRect(0,0,w,h); }
  },[2.2,1.6]);
}
function woodTex(){
  return tex(256,256,function(x,w,h){
    var R=rnd(23);
    x.fillStyle='#7a5836'; x.fillRect(0,0,w,h);
    for(var i=0;i<160;i++){
      x.strokeStyle='rgba('+(48+R()*46|0)+','+(34+R()*30|0)+','+(20+R()*20|0)+','+(0.15+R()*0.4).toFixed(2)+')';
      x.lineWidth=0.6+R()*2.4; x.beginPath();
      var y=R()*h; x.moveTo(0,y);
      x.bezierCurveTo(w*0.3,y+R()*8-4,w*0.7,y+R()*8-4,w,y+R()*6-3); x.stroke();
    }
    var g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'rgba(255,220,180,.10)'); g.addColorStop(1,'rgba(0,0,0,.22)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
  },[1,1]);
}
function wallTex(col){
  return tex(256,256,function(x,w,h){
    var R=rnd(91);
    x.fillStyle=col; x.fillRect(0,0,w,h);
    for(var i=0;i<5200;i++){
      var a=(R()*0.06).toFixed(3);
      x.fillStyle='rgba('+(R()<0.5?'255,255,255,':'0,0,0,')+a+')';
      x.fillRect(R()*w,R()*h,1.6,1.6);
    }
  },[3,1.6]);
}
function fabricTex(col){
  return tex(128,128,function(x,w,h){
    var R=rnd(5);
    x.fillStyle=col; x.fillRect(0,0,w,h);
    for(var i=0;i<3000;i++){
      x.fillStyle='rgba(255,255,255,'+(R()*0.05).toFixed(3)+')';
      x.fillRect(R()*w,R()*h,1,1);
      x.fillStyle='rgba(0,0,0,'+(R()*0.08).toFixed(3)+')';
      x.fillRect(R()*w,R()*h,1,1);
    }
  },[2,2]);
}
function screenTex(accent,kind){
  return tex(192,120,function(x,w,h){
    x.fillStyle='#0a0e13'; x.fillRect(0,0,w,h);
    x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(0,0,w,14);
    x.fillStyle=accent; x.fillRect(0,13,w,1);
    if(kind==='ui'){
      x.fillStyle='rgba(255,255,255,.10)'; x.fillRect(10,24,w-20,26);
      x.fillStyle=accent; x.fillRect(16,32,44,4);
      x.fillStyle='rgba(255,255,255,.18)';
      for(var i=0;i<3;i++) x.fillRect(16,42+i*4,w-60,2);
      for(var r=0;r<3;r++) for(var c=0;c<4;c++){
        x.fillStyle='rgba(255,255,255,'+(0.05+((r+c)%3)*0.03)+')';
        x.fillRect(10+c*45,58+r*20,38,16);
      }
    } else if(kind==='dev'){
      var cols=['rgba(255,255,255,.22)','rgba(140,198,162,.45)','rgba(232,164,95,.45)','rgba(140,170,205,.4)'];
      for(var l=0;l<14;l++){
        var ww=20+((l*37)%90);
        x.fillStyle=cols[l%4];
        x.fillRect(12+((l%3)*10),20+l*7,ww,2.4);
      }
    } else {
      x.fillStyle='rgba(255,255,255,.16)';
      for(var p=0;p<7;p++) x.fillRect(12,20+p*12,w-24-(p%3)*20,3);
      x.fillStyle=accent; x.fillRect(12,106,30,4);
    }
  });
}
function printTex(seed){
  return tex(96,128,function(x,w,h){
    var R=rnd(seed*37+3);
    var pal=[['#2b3a44','#e0c9a6'],['#4a2f33','#d8b48c'],['#26362f','#cfd8c8'],['#3b3348','#e6d3b3']];
    var p=pal[seed%4];
    x.fillStyle=p[0]; x.fillRect(0,0,w,h);
    for(var i=0;i<5;i++){
      x.fillStyle=p[1]; x.globalAlpha=0.25+R()*0.5;
      x.beginPath(); x.ellipse(R()*w,R()*h,6+R()*26,6+R()*30,R()*3,0,6.3); x.fill();
    }
    x.globalAlpha=1;
  });
}
function contactTex(){
  return tex(128,128,function(x,w,h){
    var g=x.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);
    g.addColorStop(0,'rgba(0,0,0,.85)'); g.addColorStop(0.55,'rgba(0,0,0,.35)'); g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g; x.fillRect(0,0,w,h);
  });
}
var TX={};
function initTex(){
  var rep=function(t){ if(!t) return t;
    t.repeat.set(ROOM.w/3.2,ROOM.d/3.25); t.needsUpdate=true; return t; };
  TX.contact=contactTex();
  TX.wood=woodTex();
  TX.floorA=rep(V.floorStyle==='tile'?tileTex(V.floorTint||null):floorTex(V.floorTint||null,false));
  TX.floorB=rep(floorTex('rgba(40,58,70,.20)',true));
  TX.wallA=wallTex(PAL.wall);
  TX.wallB=wallTex('#3f474e');
  TX.fabric=null;
}
/* ---------------- geometry helpers ---------------- */
function placeSeg(mesh,a,b,r){
  var dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
  var L=Math.sqrt(dx*dx+dy*dy+dz*dz)||0.0001;
  var base=mesh.userData.L0||1;
  mesh.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), new T.Vector3(dx/L,dy/L,dz/L));
  var k=(L-2*r)/(base-2*r);
  mesh.scale.set(1,Math.max(0.05,k),1);
}
function capsuleMesh(r,len,matl){
  var m=new T.Mesh(geo('cap'+r.toFixed(3)+'_'+len.toFixed(3),function(){
    return new T.CapsuleGeometry(r,len-r*2,3,10);
  }),matl);
  m.userData.L0=len; m.castShadow=true; return m;
}
function boxMesh(w,h,d,matl,round){
  var m=new T.Mesh(geo('box'+w+'_'+h+'_'+d,function(){ return new T.BoxGeometry(w,h,d); }),matl);
  m.castShadow=true; m.receiveShadow=true; return m;
}
function contact(x,y,z,w,d,op){
  var g=geo('contactPlane',function(){ return new T.PlaneGeometry(1,1); });
  var m=new T.Mesh(g,new T.MeshBasicMaterial({map:TX.contact,transparent:true,depthWrite:false,opacity:op==null?0.55:op}));
  m.rotation.x=-Math.PI/2; m.position.set(x,y,z); m.scale.set(w,1,d);
  m.renderOrder=1; return m;
}
function plant(x,z,s){
  var g=new T.Group(); g.position.set(x,0,z); g.scale.setScalar(s||1);
  var pot=new T.Mesh(geo('pot',function(){return new T.CylinderGeometry(0.20,0.16,0.30,14);}),mat('#3b3733',0.85));
  pot.position.y=0.15; pot.castShadow=true; pot.receiveShadow=true; g.add(pot);
  var soil=new T.Mesh(geo('soil',function(){return new T.CylinderGeometry(0.185,0.185,0.03,14);}),mat('#241c16',0.98));
  soil.position.y=0.295; g.add(soil);
  var R=rnd(Math.round((x+4)*31+(z+4)*17)+3);
  var leafGeo=geo('leaf',function(){return new T.SphereGeometry(0.13,7,5);});
  for(var i=0;i<11;i++){
    var a=(i/11)*6.283+R()*0.5, hh=0.36+R()*0.62, r=0.10+R()*0.22;
    var m=new T.Mesh(leafGeo,mat(['#3f5f42','#4a6b47','#35523a','#54714b'][i%4],0.85));
    m.position.set(Math.cos(a)*r,hh,Math.sin(a)*r);
    m.scale.set(1,0.55+R()*0.5,1.5);
    m.rotation.set(R()*0.9,a,R()*0.9);
    m.castShadow=true; g.add(m);
  }
  var stem=mat('#3a4a34',0.9);
  for(var s2=0;s2<4;s2++){
    var st2=new T.Mesh(geo('stem',function(){return new T.CylinderGeometry(0.012,0.016,0.7,5);}),stem);
    st2.position.set((R()-0.5)*0.14,0.6,(R()-0.5)*0.14);
    st2.rotation.z=(R()-0.5)*0.5; st2.rotation.x=(R()-0.5)*0.5; g.add(st2);
  }
  g.add(contact(0,0.004,0,1.5,1.5,0.42));
  return g;
}

function bookshelf(x,z,rot){
  var g=new T.Group(); g.position.set(x,0,z); g.rotation.y=rot||0;
  var frame=mat('#33302b',0.9);
  var W=2.4,H=1.85,D=0.34;
  var back=new T.Mesh(new T.PlaneGeometry(W,H),mat('#221f1c',0.98));
  back.position.set(0,H/2,-D/2+0.01); g.add(back);
  for(var i=0;i<5;i++){
    var y=0.06+i*(H/4.4);
    var sh=boxMesh(W,0.04,D,frame); sh.position.set(0,y,0); g.add(sh);
  }
  var s1=boxMesh(0.06,H,D,frame); s1.position.set(W/2-0.03,H/2,0); g.add(s1);
  var s2=boxMesh(0.06,H,D,frame); s2.position.set(-W/2+0.03,H/2,0); g.add(s2);
  var R=rnd(77), list=[];
  for(var row=0;row<4;row++){
    var y2=0.06+row*(H/4.4)+0.02, bx=-W/2+0.12;
    while(bx<W/2-0.14){
      var bw=0.045+R()*0.055, bh=0.24+R()*0.10;
      list.push({x:bx+bw/2,y:y2+bh/2,bw:bw,bh:bh,c:['#7a5b45','#4e6b5a','#8b6b7a','#5a6b7a','#8a7a5a','#6b4a45','#9a8a6a'][Math.floor(R()*7)]});
      bx+=bw+0.012;
    }
  }
  var bgeo=new T.BoxGeometry(1,1,0.20);
  var bmat=new T.MeshStandardMaterial({roughness:0.9});
  var inst=new T.InstancedMesh(bgeo,bmat,list.length);
  var m4=new T.Matrix4(), col=new T.Color();
  list.forEach(function(b,i){
    m4.makeScale(b.bw,b.bh,1); m4.setPosition(b.x,b.y,0.02);
    inst.setMatrixAt(i,m4); inst.setColorAt(i,col.set(b.c));
  });
  inst.castShadow=true; g.add(inst);
  g.add(contact(0,0.004,0,3.2,1.2,0.4));
  return g;
}

function prints(){
  var g=new T.Group();
  var y0=1.30, x0=-2.6;
  for(var r=0;r<3;r++) for(var c=0;c<5;c++){
    var w=0.30, h=0.40;
    var fr=new T.Mesh(new T.PlaneGeometry(w+0.03,h+0.03),mat('#d8d2c6',0.9));
    fr.position.set(x0+c*0.42+(r%2)*0.06, y0+r*0.52, -ROOM.d/2+0.015);
    g.add(fr);
    var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:printTex(r*5+c),roughness:0.8}));
    m.position.copy(fr.position); m.position.z+=0.006; g.add(m);
  }
  return g;
}

function floorLamp(x,z){
  var g=new T.Group(); g.position.set(x,0,z);
  var metal=mat('#2a2b2d',0.5,0.7);
  var base=new T.Mesh(geo('lampBase',function(){return new T.CylinderGeometry(0.16,0.18,0.03,16);}),metal);
  base.position.y=0.015; g.add(base);
  var pole=new T.Mesh(geo('lampPole',function(){return new T.CylinderGeometry(0.016,0.016,1.62,8);}),metal);
  pole.position.y=0.83; g.add(pole);
  var shade=new T.Mesh(geo('lampShade',function(){return new T.CylinderGeometry(0.20,0.26,0.24,16,1,true);}),
    new T.MeshStandardMaterial({color:'#e8e2d4',roughness:0.9,side:T.DoubleSide,emissive:new T.Color('#cfd8e8'),emissiveIntensity:0.35}));
  shade.position.y=1.70; g.add(shade);
  var bulb=new T.Mesh(geo('bulb',function(){return new T.SphereGeometry(0.06,10,8);}),
    new T.MeshBasicMaterial({color:'#dfe8f4'}));
  bulb.position.y=1.62; g.add(bulb);
  g.add(contact(0,0.004,0,0.7,0.7,0.45));
  return g;
}

function pendant(x,z){
  var g=new T.Group(); g.position.set(x,0,z);
  var metal=mat('#26241f',0.6,0.4);
  var cord=new T.Mesh(geo('cord',function(){return new T.CylinderGeometry(0.006,0.006,0.62,5);}),metal);
  cord.position.y=ROOM.h-0.31; g.add(cord);
  var shade=new T.Mesh(geo('pShade',function(){return new T.CylinderGeometry(0.10,0.24,0.16,16,1,true);}),
    new T.MeshStandardMaterial({color:'#3a352e',roughness:0.7,side:T.DoubleSide}));
  shade.position.y=ROOM.h-0.70; g.add(shade);
  var disc=new T.Mesh(geo('pDisc',function(){return new T.CircleGeometry(0.10,14);}),
    new T.MeshBasicMaterial({color:'#ffd9a8'}));
  disc.rotation.x=Math.PI/2; disc.position.y=ROOM.h-0.72; g.add(disc);
  return g;
}

function whiteboard(){
  var g=new T.Group();
  var W=2.2,H=1.1;
  var b=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshStandardMaterial({color:'#c9cec6',roughness:0.35,metalness:0.05}));
  b.position.set(-ROOM.w/2+0.03,1.55,-0.4); b.rotation.y=Math.PI/2; g.add(b);
  var fr=mat('#4a4a46',0.7);
  [[1.55+H/2+0.02], [1.55-H/2-0.02]].forEach(function(p){
    var m=new T.Mesh(new T.BoxGeometry(0.04,0.05,W+0.08),fr);
    m.position.set(-ROOM.w/2+0.04,p[0],-0.4); g.add(m);
  });
  var R=rnd(12);
  for(var i=0;i<6;i++){
    var w=0.4+R()*0.9;
    var m2=new T.Mesh(new T.PlaneGeometry(w,0.03+R()*0.05),
      new T.MeshBasicMaterial({color:['#3a4a5a','#7a4a3a','#3a5a44'][i%3],transparent:true,opacity:0.7}));
    m2.position.set(-ROOM.w/2+0.035,1.85-i*0.14,0.2-R()*1.0);
    m2.rotation.y=Math.PI/2; g.add(m2);
  }
  return g;
}

function counter(){
  var g=new T.Group(); g.position.set(3.05,0,-2.05);
  var wood=mat('#4a382a',0.8);
  var top=boxMesh(1.1,0.05,0.62,wood); top.position.y=0.92; g.add(top);
  var body=boxMesh(1.06,0.86,0.58,mat('#332a22',0.9)); body.position.y=0.44; g.add(body);
  var machine=boxMesh(0.34,0.36,0.30,mat('#2e3236',0.5,0.4)); machine.position.set(-0.24,1.14,0); g.add(machine);
  var tray=boxMesh(0.30,0.02,0.16,mat('#1a1d20',0.6)); tray.position.set(-0.24,0.99,0.14); g.add(tray);
  [[0.12,0.06],[0.26,0.02],[0.02,-0.06]].forEach(function(p){
    var m=new T.Mesh(geo('mug2',function(){return new T.CylinderGeometry(0.042,0.036,0.09,12);}),mat('#d9d2c6',0.6));
    m.position.set(p[0],0.99,p[1]); m.castShadow=true; g.add(m);
  });
  g.add(contact(0,0.004,0,1.7,1.1,0.45));
  return g;
}

/* ---------------- shell ---------------- */
function wallBox(w,h,d,x,y,z,matl){
  var m=new T.Mesh(geo('w'+w.toFixed(2)+h.toFixed(2)+d.toFixed(2),function(){return new T.BoxGeometry(w,h,d);}),matl);
  m.position.set(x,y,z); m.receiveShadow=true; m.castShadow=false; return m;
}

function buildShell(){
  var g=new T.Group();
  var w=ROOM.w,d=ROOM.d,h=ROOM.h,t=0.16;
  var wallMat=new T.MeshStandardMaterial({map:TX.wallA,roughness:0.97,metalness:0});
  var dark=mat(PAL.trim,0.95);

  var apron=new T.Mesh(new T.PlaneGeometry(w+26,d+26),
    new T.MeshStandardMaterial({map:TX.floorA,color:new T.Color(PAL.floor),roughness:0.8,metalness:0.02}));
  apron.rotation.x=-Math.PI/2; apron.position.y=-0.004; apron.receiveShadow=true; g.add(apron);
  var floor=new T.Mesh(new T.PlaneGeometry(w,d),
    new T.MeshStandardMaterial({map:TX.floorA,color:new T.Color(shade(PAL.floor,0.16)),roughness:0.62,metalness:0.02}));
  floor.rotation.x=-Math.PI/2; floor.position.y=0.002; floor.receiveShadow=true; g.add(floor);

  /* walls: back + both sides, plus a tall band above so the angled view never sees void */
  var ext=new T.Group(); g.add(ext); g.userData.wallExt=ext;
  var win=(V.shell&&V.shell.window)||null;
  var zc=-d/2-t/2;
  function backSeg(w2,h2,x2,y2){
    var hb=Math.min(h2,ROOM.h-y2);
    if(hb>0) g.add(wallBox(w2,hb,t,x2,y2+hb/2,zc,wallMat));
    var hu=h2-hb;
    if(hu>0) ext.add(wallBox(w2,hu,t,x2,y2+hb+hu/2,zc,wallMat));
  }
  if(win){
    var top=ROOM.h+1.0;
    backSeg((win.x0+w/2),top,(-w/2+win.x0)/2,0);
    backSeg((w/2-win.x1),top,(win.x1+w/2)/2,0);
    backSeg((win.x1-win.x0),win.y0,(win.x0+win.x1)/2,0);
    backSeg((win.x1-win.x0),(top-win.y1),(win.x0+win.x1)/2,win.y1);
    var sky=tex(256,256,function(x,W,H){
      var gr=x.createLinearGradient(0,0,0,H);
      var sd=(V.skyDepth==null?1:V.skyDepth);
      gr.addColorStop(0,PAL.sky); gr.addColorStop(0.5,shade(PAL.sky,-0.18*sd)); gr.addColorStop(1,shade(PAL.sky,-0.55*sd));
      x.fillStyle=gr; x.fillRect(0,0,W,H);
      var R=rnd(41);
      for(var i=0;i<22;i++){
        var bh=20+R()*80, bw=10+R()*30, bx=R()*W;
        x.fillStyle='rgba(30,22,20,'+((0.3+R()*0.4)*(V.buildingAlpha==null?1:V.buildingAlpha)).toFixed(2)+')'; x.fillRect(bx,H-bh,bw,bh);
      }
      x.fillStyle='rgba(20,16,14,'+(0.5*(V.buildingAlpha==null?1:V.buildingAlpha)).toFixed(2)+')'; x.fillRect(0,H-14,W,14);
    });
    var glass=new T.Mesh(new T.PlaneGeometry(win.x1-win.x0,win.y1-win.y0),new T.MeshBasicMaterial({map:sky}));
    glass.position.set((win.x0+win.x1)/2,(win.y0+win.y1)/2,-d/2-0.02); g.add(glass);
    var fm=mat('#2e2a26',0.7), fw=0.06;
    g.add(wallBox((win.x1-win.x0)+0.1,fw,0.1,(win.x0+win.x1)/2,win.y1,-d/2+0.01,fm));
    g.add(wallBox((win.x1-win.x0)+0.1,fw,0.1,(win.x0+win.x1)/2,win.y0,-d/2+0.01,fm));
    g.add(wallBox(fw,(win.y1-win.y0),0.1,win.x0,(win.y0+win.y1)/2,-d/2+0.01,fm));
    g.add(wallBox(fw,(win.y1-win.y0),0.1,win.x1,(win.y0+win.y1)/2,-d/2+0.01,fm));
    var pool=new T.Mesh(new T.PlaneGeometry(5.4,3.0),new T.MeshBasicMaterial({
      map:TX.contact,color:new T.Color(PAL.sky),transparent:true,opacity:0.14,depthWrite:false,blending:T.AdditiveBlending}));
    pool.rotation.x=-Math.PI/2; pool.position.set(0,0.012,-0.4); g.add(pool);
  } else {
    g.add(wallBox(w,ROOM.h,t,0,ROOM.h/2,-d/2-t/2,wallMat));
    ext.add(wallBox(w,1.0,t,0,ROOM.h+0.5,-d/2-t/2,wallMat));
  }
  g.add(wallBox(t,ROOM.h,d+0.32,-w/2-t/2,ROOM.h/2,0,wallMat));
  ext.add(wallBox(t,1.0,d+0.32,-w/2-t/2,ROOM.h+0.5,0,wallMat));
  g.add(wallBox(t,ROOM.h,d+0.32,w/2+t/2,ROOM.h/2,0,wallMat));
  ext.add(wallBox(t,1.0,d+0.32,w/2+t/2,ROOM.h+0.5,0,wallMat));

  g.add(wallBox(w,0.09,0.03,0,0.045,-d/2+0.015,dark));
  g.add(wallBox(0.03,0.09,d,-w/2+0.015,0.045,0,dark));
  g.add(wallBox(0.03,0.09,d,w/2-0.015,0.045,0,dark));
  var beam=mat(PAL.trim,0.95);
  g.add(wallBox(w,0.07,0.05,0,ROOM.h-0.05,-d/2+0.03,beam));
  g.add(wallBox(0.05,0.07,d,-w/2+0.03,ROOM.h-0.05,0,beam));
  g.add(wallBox(0.05,0.07,d,w/2-0.03,ROOM.h-0.05,0,beam));
  return g;
}

/* ---------------- shared furniture bits ---------------- */
var STEEL=function(){ return new T.MeshStandardMaterial({map:TX.metal,color:new T.Color('#b9c0c4'),roughness:0.34,metalness:0.72}); };
var WOOD =function(){ return new T.MeshStandardMaterial({map:TX.wood,color:new T.Color('#c9a97f'),roughness:0.55,metalness:0.03}); };
var DARKW=function(){ return mat('#2a221c',0.8); };

function steelTop(w,d,hh,thick){
  var g=new T.Group(), top=STEEL();
  var slab=new T.Mesh(new T.BoxGeometry(w,thick||0.05,d),top);
  slab.position.y=hh; slab.castShadow=true; slab.receiveShadow=true; g.add(slab);
  var body=new T.Mesh(new T.BoxGeometry(w-0.06,hh-0.06,d-0.06),mat('#6f757a',0.5,0.45));
  body.position.y=(hh-0.06)/2+0.03; body.castShadow=true; g.add(body);
  var kick=new T.Mesh(new T.BoxGeometry(w-0.12,0.09,d-0.14),mat('#1e2022',0.8));
  kick.position.y=0.045; g.add(kick);
  g.add(contact(0,0.004,0,w*0.72,d*0.9,0.34));
  return g;
}

function tray(w,d,y,col){
  var m=new T.Mesh(new T.BoxGeometry(w,0.035,d),mat(col||'#8d959a',0.4,0.5));
  m.position.y=y; m.castShadow=true; return m;
}
function bowl(r,y,col){
  var m=new T.Mesh(new T.CylinderGeometry(r,r*0.72,r*0.62,14),mat(col||'#c9c2b4',0.6));
  m.position.y=y; m.castShadow=true; return m;
}
function pot(r,y,col){
  var g=new T.Group();
  var body=new T.Mesh(new T.CylinderGeometry(r,r*0.92,r*0.9,16),mat(col||'#3d4247',0.42,0.6));
  body.position.y=y; body.castShadow=true; g.add(body);
  var lid=new T.Mesh(new T.CylinderGeometry(r*0.94,r*0.94,0.02,16),mat('#9aa2a7',0.3,0.7));
  lid.position.y=y+r*0.46; g.add(lid);
  var knob=new T.Mesh(new T.SphereGeometry(0.016,8,7),mat('#20242a',0.5));
  knob.position.y=y+r*0.48; g.add(knob);
  return g;
}
function chairWood(){
  var g=new T.Group();
  var wood=WOOD();
  var seat=new T.Mesh(new T.BoxGeometry(0.42,0.05,0.42),wood); seat.position.y=0.45; seat.castShadow=true; g.add(seat);
  var back=new T.Mesh(new T.BoxGeometry(0.40,0.42,0.05),wood); back.position.set(0,0.67,-0.19); back.rotation.x=-0.08; back.castShadow=true; g.add(back);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
    var l=new T.Mesh(new T.BoxGeometry(0.035,0.45,0.035),mat('#241d17',0.8));
    l.position.set(s[0]*0.17,0.225,s[1]*0.17); l.castShadow=true; g.add(l);
  });
  g.add(contact(0,0.003,0,0.8,0.8,0.4));
  return g;
}
function tableRound(r,h){
  var g=new T.Group(), wood=WOOD();
  var top=new T.Mesh(new T.CylinderGeometry(r,r*0.98,0.055,26),wood);
  top.position.y=h; top.castShadow=true; top.receiveShadow=true; g.add(top);
  var col=new T.Mesh(new T.CylinderGeometry(0.07,0.09,h-0.05,12),mat('#241d17',0.7));
  col.position.y=(h-0.05)/2; col.castShadow=true; g.add(col);
  var base=new T.Mesh(new T.CylinderGeometry(0.30,0.32,0.035,18),mat('#241d17',0.7));
  base.position.y=0.018; g.add(base);
  g.add(contact(0,0.004,0,r*2.1,r*2.1,0.4));
  return g;
}
function plate(r,y){
  var m=new T.Mesh(new T.CylinderGeometry(r,r*0.9,0.018,18),mat('#e6e0d4',0.45));
  m.position.y=y; m.castShadow=true; return m;
}
function glassCup(r,y){
  var m=new T.Mesh(new T.CylinderGeometry(r,r*0.9,r*3.0,12),new T.MeshStandardMaterial({color:new T.Color('#cfd8d8'),roughness:0.12,metalness:0.1,transparent:true,opacity:0.55}));
  m.position.y=y; m.castShadow=false; return m;
}
function bagStack(n){
  var g=new T.Group(), R=rnd(11);
  for(var i=0;i<n;i++){
    var b=new T.Mesh(new T.BoxGeometry(0.26+R()*0.06,0.34+R()*0.08,0.13),mat('#c9a878',0.9));
    b.position.set((R()-0.5)*0.34,0.19+i*0.005,(R()-0.5)*0.3);
    b.rotation.y=(R()-0.5)*0.6; b.castShadow=true; g.add(b);
  }
  return g;
}
function menuBoard(w,h,items){
  var g=new T.Group();
  var frame=new T.Mesh(new T.BoxGeometry(w+0.06,h+0.06,0.04),mat('#1b1713',0.7));
  g.add(frame);
  var tex1=tex(512,Math.round(512*h/w),function(x,W,H){
    x.fillStyle='#171310'; x.fillRect(0,0,W,H);
    x.fillStyle='#e8a45f'; x.font='600 30px system-ui,sans-serif'; x.textAlign='right';
    x.fillText('منيو مطبخ لينجويني',W-26,52);
    x.strokeStyle='rgba(232,164,95,.45)'; x.lineWidth=2; x.beginPath(); x.moveTo(26,68); x.lineTo(W-26,68); x.stroke();
    x.font='400 22px system-ui,sans-serif'; x.fillStyle='#efe6d8';
    var y=104;
    items.forEach(function(it){
      x.textAlign='right'; x.fillText(it.n,W-110,y);
      x.textAlign='left';  x.fillStyle='#e8a45f'; x.fillText(it.p,26,y); x.fillStyle='#efe6d8';
      y+=34;
    });
  });
  var face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex1}));
  face.position.z=0.025; g.add(face);
  return g;
}
function shelfUnit(w,h,d,rows,col){
  var g=new T.Group();
  var m=mat(col||'#2b2620',0.85);
  var back=new T.Mesh(new T.BoxGeometry(w,h,0.03),m); back.position.set(0,h/2,-d/2); g.add(back);
  for(var i=0;i<=rows;i++){
    var sh=new T.Mesh(new T.BoxGeometry(w,0.03,d),m);
    sh.position.set(0,(h/rows)*i,0); sh.castShadow=true; sh.receiveShadow=true; g.add(sh);
  }
  [-1,1].forEach(function(s){
    var side=new T.Mesh(new T.BoxGeometry(0.03,h,d),m); side.position.set(s*w/2,h/2,0); g.add(side);
  });
  var R=rnd(7);
  for(var r=1;r<=rows;r++){
    var n=2+((R()*2)|0);
    for(var k=0;k<n;k++){
      var bw=w/(n+0.6), bh=0.12+R()*0.14;
      var b=new T.Mesh(new T.BoxGeometry(bw,0.16+R()*0.16,d*0.6),mat(['#7d8a6a','#8a6f5a','#6a7684'][(R()*3)|0],0.9));
      b.position.set(-w/2+bw*(k+0.7),(h/rows)*(r-1)+0.09,0); b.castShadow=true; g.add(b);
    }
  }
  return g;
}


/* ---------------- furniture: restaurant kitchen ---------------- */
function fStove(){
  var g=new T.Group();
  g.add(steelTop(2.10,0.92,0.90));
  var burn=mat('#20242a',0.5,0.4);
  [[-0.52,-0.20],[0.0,-0.20],[0.52,-0.20],[-0.26,0.22],[0.26,0.22]].forEach(function(p){
    var b=new T.Mesh(new T.CylinderGeometry(0.13,0.13,0.02,16),burn);
    b.position.set(p[0],0.925,p[1]); g.add(b);
  });
  g.add(pot(0.15,0.94,'#4a4f55')); g.add(pot(0.13,0.94,'#3d4247'));
  var p3=pot(0.12,0.94,'#565b60'); p3.position.set(0.52,0,0.22); g.add(p3);
  /* hood over the line */
  var hood=new T.Mesh(new T.BoxGeometry(2.3,0.42,0.86),mat('#8d959a',0.45,0.55));
  hood.position.set(0,2.18,-0.02); hood.castShadow=true; g.add(hood);
  var lip=new T.Mesh(new T.BoxGeometry(2.34,0.10,0.90),mat('#6d7478',0.4,0.6));
  lip.position.set(0,1.95,-0.02); g.add(lip);
  var duct=new T.Mesh(new T.BoxGeometry(0.34,0.5,0.34),mat('#7c8489',0.5,0.5));
  duct.position.set(0,2.60,-0.02); g.add(duct);
  var lamp=new T.Mesh(new T.BoxGeometry(1.6,0.03,0.10),new T.MeshBasicMaterial({color:new T.Color('#ffd9a0')}));
  lamp.position.set(0,1.90,0.28); g.add(lamp);
  return g;
}
function fPrep(){
  var g=new T.Group();
  g.add(steelTop(1.80,0.90,0.90));
  var t1=tray(0.42,0.30,0.95); t1.position.set(-0.55,0,0.05); g.add(t1);
  var t2=tray(0.36,0.26,0.95,'#7f878c'); t2.position.set(0.0,0,0.12); g.add(t2);
  var board=new T.Mesh(new T.BoxGeometry(0.52,0.03,0.34),mat('#c9a878',0.85));
  board.position.set(0.62,0.945,-0.10); g.add(board);
  g.add(bowl(0.11,0.96,'#d8d2c4'));
  var b2=bowl(0.09,0.96,'#c2b7a4'); b2.position.set(-0.28,0,0.22); g.add(b2);
  var knife=new T.Mesh(new T.BoxGeometry(0.22,0.012,0.03),mat('#9aa2a7',0.3,0.8));
  knife.position.set(0.62,0.965,-0.10); knife.rotation.y=0.2; g.add(knife);
  return g;
}
function fPack(){
  var g=new T.Group();
  g.add(steelTop(1.60,0.80,0.88));
  g.add(bagStack(3));
  var stack=new T.Group();
  for(var i=0;i<4;i++){
    var c=new T.Mesh(new T.CylinderGeometry(0.11,0.095,0.06,14),mat('#d9d3c6',0.7));
    c.position.set(0.55,0.93+i*0.062,0.05); g.add(c);
  }
  var printer=new T.Mesh(new T.BoxGeometry(0.22,0.14,0.20),mat('#23262a',0.6));
  printer.position.set(-0.6,0.98,0.02); g.add(printer);
  var slip=new T.Mesh(new T.PlaneGeometry(0.10,0.16),mat('#efe9dc',0.9));
  slip.position.set(-0.6,1.10,0.10); slip.rotation.x=-0.2; g.add(slip);
  return g;
}
function fPass(){
  var g=new T.Group();
  g.add(steelTop(2.60,0.70,0.92));
  var plateM=mat('#e6e0d4',0.45);
  for(var i=0;i<3;i++){
    var p=new T.Mesh(new T.CylinderGeometry(0.15,0.13,0.02,18),plateM);
    p.position.set(-0.8+i*0.62,0.95,0.0); g.add(p);
    var food=new T.Mesh(new T.SphereGeometry(0.085,10,8),mat(['#8a5a34','#6f7a48','#9a5a3a'][i],0.9));
    food.scale.set(1,0.5,1); food.position.set(-0.8+i*0.62,0.99,0.0); g.add(food);
  }
  var heat=new T.Mesh(new T.BoxGeometry(1.7,0.03,0.10),new T.MeshBasicMaterial({color:new T.Color('#c98a4e')}));
  heat.position.set(0,1.66,0); g.add(heat);
  [-1,1].forEach(function(s){
    var rod=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.7,8),mat('#6d7478',0.4,0.6));
    rod.position.set(s*1.15,1.30,0); g.add(rod);
  });
  return g;
}
function fTable(){
  var g=new T.Group();
  g.add(tableRound(0.62,0.74));
  [[0.86,-Math.PI/2],[-0.86,Math.PI/2]].forEach(function(c){
    var ch=chairWood(); ch.position.set(c[0],0,0); ch.rotation.y=c[1]; g.add(ch);
  });
  var p1=plate(0.15,0.775); p1.position.set(0.30,0,0.20); g.add(p1);
  var p2=plate(0.15,0.775); p2.position.set(-0.28,0,-0.16); g.add(p2);
  var c1=glassCup(0.035,0.775); c1.position.set(0.12,0,0.34); g.add(c1);
  var c2=glassCup(0.035,0.775); c2.position.set(-0.14,0,-0.34); g.add(c2);
  var vase=new T.Mesh(new T.CylinderGeometry(0.05,0.06,0.14,12),mat('#8d6f52',0.7));
  vase.position.y=0.81; g.add(vase);
  return g;
}
function fCounter(){
  var g=new T.Group();
  var body=new T.Mesh(new T.BoxGeometry(1.9,1.02,0.62),mat('#2b2119',0.75));
  body.position.y=0.51; body.castShadow=true; body.receiveShadow=true; g.add(body);
  var top=new T.Mesh(new T.BoxGeometry(2.02,0.06,0.72),WOOD());
  top.position.y=1.05; top.castShadow=true; g.add(top);
  var scr=new T.Mesh(new T.BoxGeometry(0.42,0.28,0.03),mat('#15181b',0.5));
  scr.position.set(-0.35,1.24,-0.05); scr.rotation.x=-0.12; g.add(scr);
  var sface=new T.Mesh(new T.PlaneGeometry(0.38,0.24),new T.MeshBasicMaterial({map:screenTex(PAL.accent,'ui')}));
  sface.position.set(-0.35,1.24,-0.032); sface.rotation.x=-0.12; sface.rotation.y=Math.PI; g.add(sface);
  g.add(contact(0,0.004,0,2.2,1.0,0.42));
  return g;
}
function fShelfWall(){ return shelfUnit(1.5,1.7,0.42,4,'#2b2620'); }
function fDoor(){
  var g=new T.Group();
  var fr=mat('#1b1713',0.7);
  g.add(wallBox(1.15,2.15,0.06,0,1.075,0,fr));
  var gl=new T.Mesh(new T.PlaneGeometry(0.95,1.95),new T.MeshStandardMaterial({color:new T.Color('#22303a'),roughness:0.15,metalness:0.3,transparent:true,opacity:0.72}));
  gl.position.set(0,1.08,0.04); g.add(gl);
  var bar=new T.Mesh(new T.CylinderGeometry(0.02,0.02,0.5,8),mat('#9aa2a7',0.3,0.8));
  bar.position.set(-0.34,1.05,0.10); g.add(bar);
  return g;
}

function fBar(){
  var g=new T.Group();
  var body=new T.Mesh(new T.BoxGeometry(3.4,0.98,0.52),mat('#2b2119',0.8));
  body.position.y=0.49; body.castShadow=true; body.receiveShadow=true; g.add(body);
  var top=new T.Mesh(new T.BoxGeometry(3.56,0.06,0.62),WOOD());
  top.position.y=1.01; top.castShadow=true; g.add(top);
  var rail=new T.Mesh(new T.CylinderGeometry(0.022,0.022,3.3,10),mat('#8d6f52',0.4,0.5));
  rail.rotation.z=Math.PI/2; rail.position.set(0,0.20,0.34); g.add(rail);
  for(var i=0;i<3;i++){
    var st=new T.Mesh(new T.CylinderGeometry(0.15,0.15,0.06,14),mat('#3a2a1e',0.85));
    st.position.set(-1.1+i*1.1,0.62,0.62); g.add(st);
    var col=new T.Mesh(new T.CylinderGeometry(0.035,0.045,0.6,8),mat('#241d17',0.7));
    col.position.set(-1.1+i*1.1,0.31,0.62); g.add(col);
  }
  var trayA=tray(0.5,0.34,1.06,'#8d959a'); trayA.position.set(-0.6,0,0.02); g.add(trayA);
  g.add(contact(0,0.004,0.2,3.6,1.0,0.42));
  return g;
}
function fConsole(){
  var g=new T.Group();
  var body=new T.Mesh(new T.BoxGeometry(2.4,0.86,0.44),mat('#dfe6e8',0.7));
  body.position.y=0.43; body.castShadow=true; g.add(body);
  var top=new T.Mesh(new T.BoxGeometry(2.5,0.05,0.5),mat('#cfd9d9',0.35));
  top.position.y=0.87; g.add(top);
  var vase=new T.Mesh(new T.CylinderGeometry(0.06,0.07,0.20,12),mat('#5f8a86',0.6));
  vase.position.set(-0.75,0.99,0); g.add(vase);
  var mag=new T.Mesh(new T.BoxGeometry(0.26,0.03,0.20),mat('#3f6f6f',0.8));
  mag.position.set(0.55,0.905,0); mag.rotation.y=0.2; g.add(mag);
  g.add(contact(0,0.004,0,2.6,0.9,0.4));
  return g;
}
function fDumbbellRow(){
  var g=new T.Group();
  var frame=mat('#2a2d31',0.5,0.6);
  [0.26,0.52].forEach(function(y){
    var bar=new T.Mesh(new T.BoxGeometry(3.2,0.06,0.12),frame);
    bar.position.set(0,y,0); bar.castShadow=true; g.add(bar);
  });
  [-1,1].forEach(function(s){
    var leg=new T.Mesh(new T.BoxGeometry(0.08,0.58,0.44),frame);
    leg.position.set(s*1.5,0.29,0); g.add(leg);
  });
  var R=rnd(13);
  [0.26,0.52].forEach(function(y,row){
    for(var i=0;i<7;i++){
      var w=0.06+R()*0.05;
      var d1=new T.Mesh(new T.CylinderGeometry(w,w,0.24,10),mat('#1f2226',0.45,0.5));
      d1.rotation.z=Math.PI/2; d1.position.set(-1.35+i*0.45,y+0.09,row?0.05:-0.05);
      d1.castShadow=true; g.add(d1);
    }
  });
  return g;
}
function fBoard(){
  var g=new T.Group();
  var b=menuBoard(1.5,0.92,[{n:'كفتة مشوي — ٣٠٠ج',p:''},{n:'شيش طاووق — ٢٠٠ج',p:''},{n:'بشاميل — ٤٥٠ج',p:''},
    {n:'محشي ورق عنب — ٢٥٠ج',p:''},{n:'أرز بالشعرية — ٧٥ج',p:''}]);
  b.position.set(0,1.72,0);
  g.add(b);
  return g;
}
function fPendant(){
  var g=new T.Group();
  var p=pendant(0,0); if(p) g.add(p);
  return g;
}
function fPlant(){
  var g=new T.Group();
  g.add(plant(0,0,1.0));
  return g;
}

/* ---------------- furniture: clinic ---------------- */
function fReception(){
  var g=new T.Group();
  var body=new T.Mesh(new T.BoxGeometry(2.20,1.02,0.66),mat('#e7ecec',0.72));
  body.position.y=0.51; body.castShadow=true; body.receiveShadow=true; g.add(body);
  var top=new T.Mesh(new T.BoxGeometry(2.34,0.05,0.76),mat('#cfd9d9',0.4));
  top.position.y=1.04; top.castShadow=true; g.add(top);
  var scr=new T.Mesh(new T.BoxGeometry(0.44,0.30,0.03),mat('#15181b',0.5));
  scr.position.set(0.42,1.24,-0.02); scr.rotation.x=-0.1; g.add(scr);
  var sf=new T.Mesh(new T.PlaneGeometry(0.40,0.26),new T.MeshBasicMaterial({map:screenTex(PAL.accent2,'pm')}));
  sf.position.set(0.42,1.24,-0.001); sf.rotation.y=Math.PI; sf.rotation.x=-0.1; g.add(sf);
  var led=new T.Mesh(new T.BoxGeometry(0.06,0.06,0.06),new T.MeshBasicMaterial({color:new T.Color(PAL.accent2)}));
  led.position.set(-0.9,1.08,0.30); g.add(led);
  g.add(contact(0,0.004,0,2.4,1.1,0.4));
  return g;
}
function fWaitRow(){
  var g=new T.Group();
  for(var i=0;i<3;i++){
    var c=new T.Group();
    var seat=new T.Mesh(new T.BoxGeometry(0.46,0.08,0.44),mat('#4a6a6a',0.9));
    seat.position.y=0.44; seat.castShadow=true; c.add(seat);
    var back=new T.Mesh(new T.BoxGeometry(0.46,0.42,0.07),mat('#42605f',0.9));
    back.position.set(0,0.66,-0.18); back.rotation.x=-0.10; c.add(back);
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
      var l=new T.Mesh(new T.BoxGeometry(0.04,0.44,0.04),mat('#9aa2a7',0.35,0.6));
      l.position.set(s[0]*0.19,0.22,s[1]*0.18); c.add(l);
    });
    c.position.set(-0.62+i*0.62,0,0); g.add(c);
  }
  return g;
}
function fDental(){
  var g=new T.Group();
  /* chair */
  var base=new T.Mesh(new T.CylinderGeometry(0.26,0.30,0.06,18),mat('#8d959a',0.35,0.7));
  base.position.y=0.03; g.add(base);
  var col=new T.Mesh(new T.CylinderGeometry(0.08,0.10,0.42,12),mat('#9aa2a7',0.3,0.7));
  col.position.y=0.26; g.add(col);
  var seat=new T.Mesh(new T.BoxGeometry(0.52,0.13,0.86),mat('#2f6f78',0.85));
  seat.position.set(0,0.56,0.06); seat.castShadow=true; g.add(seat);
  var back=new T.Mesh(new T.BoxGeometry(0.50,0.13,0.72),mat('#2f6f78',0.85));
  back.position.set(0,0.72,-0.52); back.rotation.x=0.36; back.castShadow=true; g.add(back);
  var head=new T.Mesh(new T.BoxGeometry(0.26,0.10,0.20),mat('#357a83',0.8));
  head.position.set(0,0.92,-0.86); head.rotation.x=0.36; g.add(head);
  [-1,1].forEach(function(s){
    var arm=new T.Mesh(new T.BoxGeometry(0.06,0.05,0.42),mat('#9aa2a7',0.35,0.6));
    arm.position.set(s*0.30,0.66,-0.06); g.add(arm);
  });
  /* overhead lamp */
  var arm=new T.Mesh(new T.CylinderGeometry(0.028,0.028,0.62,8),mat('#9aa2a7',0.3,0.8));
  arm.position.set(0.30,1.45,-0.20); arm.rotation.z=0.5; g.add(arm);
  var headL=new T.Mesh(new T.CylinderGeometry(0.13,0.16,0.14,16),mat('#e8ecec',0.4));
  headL.position.set(0.02,1.70,-0.34); g.add(headL);
  var bulb=new T.Mesh(new T.CircleGeometry(0.12,16),new T.MeshBasicMaterial({color:new T.Color('#fff4dc')}));
  bulb.rotation.x=Math.PI/2; bulb.position.set(0.02,1.62,-0.34); g.add(bulb);
  /* instrument unit */
  var unit=new T.Mesh(new T.BoxGeometry(0.42,0.80,0.34),mat('#dde3e3',0.6));
  unit.position.set(-0.72,0.40,-0.10); unit.castShadow=true; g.add(unit);
  var trayT=new T.Mesh(new T.BoxGeometry(0.36,0.03,0.26),mat('#9aa2a7',0.3,0.6));
  trayT.position.set(-0.72,0.84,-0.10); g.add(trayT);
  var hose=new T.Mesh(new T.TorusGeometry(0.10,0.012,6,14,Math.PI*1.4),mat('#5f6a6a',0.6));
  hose.position.set(-0.52,0.98,-0.06); hose.rotation.y=1.2; g.add(hose);
  /* dentist stool */
  var stool=new T.Mesh(new T.CylinderGeometry(0.17,0.17,0.07,14),mat('#2f6f78',0.85));
  stool.position.set(0.66,0.48,0.34); g.add(stool);
  var scol=new T.Mesh(new T.CylinderGeometry(0.035,0.05,0.44,10),mat('#9aa2a7',0.3,0.7));
  scol.position.set(0.66,0.24,0.34); g.add(scol);
  g.add(contact(0,0.004,0,1.9,1.7,0.42));
  return g;
}
function fCabinet(){
  var g=new T.Group();
  var body=new T.Mesh(new T.BoxGeometry(1.30,0.92,0.52),mat('#e2e8e8',0.7));
  body.position.y=0.46; body.castShadow=true; g.add(body);
  var top=new T.Mesh(new T.BoxGeometry(1.36,0.05,0.58),mat('#cfd9d9',0.35));
  top.position.y=0.94; g.add(top);
  for(var i=0;i<3;i++){
    var d=new T.Mesh(new T.BoxGeometry(0.38,0.24,0.02),mat('#cfd9d9',0.5));
    d.position.set(-0.42+i*0.42,0.62,0.27); g.add(d);
    var h=new T.Mesh(new T.BoxGeometry(0.14,0.02,0.02),mat('#8d959a',0.35,0.6));
    h.position.set(-0.42+i*0.42,0.62,0.29); g.add(h);
  }
  var sink=new T.Mesh(new T.BoxGeometry(0.34,0.03,0.30),mat('#b9c0c4',0.3,0.7));
  sink.position.set(0.38,0.955,0.0); g.add(sink);
  var tap=new T.Mesh(new T.CylinderGeometry(0.014,0.014,0.24,8),mat('#9aa2a7',0.3,0.8));
  tap.position.set(0.38,1.08,-0.12); g.add(tap);
  return g;
}
function fSterile(){
  var g=new T.Group();
  g.add(steelTop(1.20,0.62,0.92));
  var auto=new T.Mesh(new T.BoxGeometry(0.44,0.40,0.40),mat('#dde3e3',0.5));
  auto.position.set(-0.26,1.14,0); auto.castShadow=true; g.add(auto);
  var dial=new T.Mesh(new T.CylinderGeometry(0.07,0.07,0.02,14),mat('#23262a',0.4));
  dial.rotation.x=Math.PI/2; dial.position.set(-0.26,1.16,0.21); g.add(dial);
  var tr=new T.Mesh(new T.BoxGeometry(0.34,0.02,0.24),mat('#b9c0c4',0.3,0.6));
  tr.position.set(0.32,0.96,0); g.add(tr);
  for(var i=0;i<3;i++){
    var inst=new T.Mesh(new T.BoxGeometry(0.02,0.005,0.14),mat('#cfd6d6',0.25,0.9));
    inst.position.set(0.24+i*0.08,0.972,0); g.add(inst);
  }
  return g;
}
function fXray(){
  var g=new T.Group();
  var panel=new T.Mesh(new T.BoxGeometry(0.62,0.48,0.04),mat('#0e1214',0.4));
  g.add(panel);
  var t=tex(256,200,function(x,W,H){
    x.fillStyle='#0b0f12'; x.fillRect(0,0,W,H);
    x.fillStyle='rgba(190,220,235,.85)';
    x.beginPath(); x.arc(W/2,52,26,0,6.3); x.fill();
    x.fillRect(W/2-13,74,26,26);
    x.fillRect(W/2-34,96,68,22);
    x.fillRect(W/2-8,118,6,60); x.fillRect(W/2+2,118,6,60);
    x.fillStyle='rgba(190,220,235,.35)'; x.fillRect(12,12,W-24,4);
  });
  var face=new T.Mesh(new T.PlaneGeometry(0.58,0.44),new T.MeshBasicMaterial({map:t}));
  face.position.z=0.025; g.add(face);
  return g;
}

/* ---------------- furniture: gym ---------------- */
function fTread(){
  var g=new T.Group();
  var deck=new T.Mesh(new T.BoxGeometry(0.80,0.16,1.66),mat('#26292d',0.6));
  deck.position.y=0.20; deck.castShadow=true; deck.receiveShadow=true; g.add(deck);
  var belt=new T.Mesh(new T.BoxGeometry(0.62,0.03,1.46),mat('#121417',0.9));
  belt.position.y=0.285; g.add(belt);
  [-1,1].forEach(function(s){
    var rail=new T.Mesh(new T.BoxGeometry(0.06,0.05,1.5),mat('#9aa2a7',0.3,0.7));
    rail.position.set(s*0.36,0.30,0); g.add(rail);
    var up=new T.Mesh(new T.BoxGeometry(0.06,1.02,0.06),mat('#8d959a',0.3,0.7));
    up.position.set(s*0.36,0.80,-0.72); g.add(up);
  });
  var con=new T.Mesh(new T.BoxGeometry(0.78,0.26,0.14),mat('#1c1f23',0.5));
  con.position.set(0,1.34,-0.74); con.rotation.x=-0.35; g.add(con);
  var scr=new T.Mesh(new T.PlaneGeometry(0.60,0.18),new T.MeshBasicMaterial({map:screenTex(PAL.accent,'dev')}));
  scr.position.set(0,1.35,-0.665); scr.rotation.x=-0.35; g.add(scr);
  g.add(contact(0,0.004,0,1.2,2.0,0.34));
  return g;
}
function fRack(){
  var g=new T.Group();
  var frame=mat('#2a2d31',0.5,0.6);
  [0.34,0.72].forEach(function(y){
    var bar=new T.Mesh(new T.BoxGeometry(1.30,0.05,0.10),frame);
    bar.position.set(0,y,0); bar.castShadow=true; g.add(bar);
  });
  [-1,1].forEach(function(s){
    var leg=new T.Mesh(new T.BoxGeometry(0.06,0.78,0.42),frame);
    leg.position.set(s*0.62,0.39,0); g.add(leg);
  });
  var R=rnd(9);
  [0.34,0.72].forEach(function(y,row){
    for(var i=0;i<5;i++){
      var w=0.07+R()*0.05;
      var d1=new T.Mesh(new T.CylinderGeometry(w,w,0.22,10),mat('#1f2226',0.45,0.5));
      d1.rotation.z=Math.PI/2; d1.position.set(-0.52+i*0.26,y+0.10,row?0.06:-0.06);
      d1.castShadow=true; g.add(d1);
    }
  });
  return g;
}
function fBench(){
  var g=new T.Group();
  var pad=new T.Mesh(new T.BoxGeometry(0.42,0.10,1.30),mat('#24272b',0.85));
  pad.position.y=0.46; pad.castShadow=true; g.add(pad);
  [[-1,0.52],[1,0.52],[-1,-0.52],[1,-0.52]].forEach(function(p){
    var l=new T.Mesh(new T.BoxGeometry(0.07,0.44,0.07),mat('#8d959a',0.3,0.7));
    l.position.set(p[0]*0.16,0.22,p[1]); g.add(l);
  });
  /* barbell on stands */
  [-0.55,0.55].forEach(function(z){
    var s=new T.Mesh(new T.BoxGeometry(0.10,1.10,0.10),mat('#8d959a',0.3,0.7));
    s.position.set(0,0.55,z); g.add(s);
  });
  var bar=new T.Mesh(new T.CylinderGeometry(0.022,0.022,1.9,10),mat('#b9c0c4',0.25,0.9));
  bar.rotation.z=Math.PI/2; bar.position.set(0,1.08,0); g.add(bar);
  [-1,1].forEach(function(s){
    var w=new T.Mesh(new T.CylinderGeometry(0.20,0.20,0.07,16),mat('#1a1c1f',0.5,0.4));
    w.rotation.z=Math.PI/2; w.position.set(s*0.72,1.08,0); w.castShadow=true; g.add(w);
  });
  g.add(contact(0,0.004,0,1.9,1.6,0.3));
  return g;
}
function fMirror(w,h){
  var g=new T.Group();
  var frame=new T.Mesh(new T.BoxGeometry(w+0.08,h+0.08,0.05),mat('#15181b',0.6));
  g.add(frame);
  var t=tex(64,256,function(x,W,H){
    var gr=x.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#8fa3b4'); gr.addColorStop(0.45,'#5d6f7e'); gr.addColorStop(1,'#3a4652');
    x.fillStyle=gr; x.fillRect(0,0,W,H);
  });
  var face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,color:new T.Color('#ffffff'),roughness:0.04,metalness:0.55}));
  face.position.z=0.031; g.add(face);
  return g;
}
function fMirrorWall(){
  var g=new T.Group();
  var m=fMirror(4.6,1.9); m.position.set(0,1.35,0);
  g.add(m);
  var kick=new T.Mesh(new T.BoxGeometry(4.7,0.10,0.06),mat('#15181b',0.7));
  kick.position.set(0,0.38,0.02); g.add(kick);
  var strip=new T.Mesh(new T.BoxGeometry(4.5,0.05,0.08),new T.MeshBasicMaterial({color:new T.Color('#ffe6c8')}));
  strip.position.set(0,2.38,0.06); g.add(strip);
  return g;
}
function fMat(){
  var g=new T.Group();
  var R=rnd(3);
  for(var i=0;i<3;i++){
    var m=new T.Mesh(new T.BoxGeometry(0.62,0.02,1.30),mat(['#2b3b3a','#3a2f2b','#2b2f3a'][i],0.95));
    m.position.set(-0.72+i*0.72,0.012,0); m.receiveShadow=true; g.add(m);
  }
  return g;
}
function fBike(){
  var g=new T.Group();
  var frame=mat('#26292d',0.5,0.5);
  var base=new T.Mesh(new T.BoxGeometry(0.34,0.08,1.20),frame); base.position.y=0.04; g.add(base);
  var col=new T.Mesh(new T.CylinderGeometry(0.05,0.06,0.52,10),frame); col.position.set(0,0.32,0.22); col.rotation.x=-0.25; g.add(col);
  var seat=new T.Mesh(new T.BoxGeometry(0.26,0.08,0.34),mat('#1b1e22',0.9)); seat.position.set(0,0.62,0.18); g.add(seat);
  var bars=new T.Mesh(new T.BoxGeometry(0.52,0.05,0.05),frame); bars.position.set(0,0.98,-0.34); g.add(bars);
  var stem=new T.Mesh(new T.CylinderGeometry(0.03,0.03,0.42,8),frame); stem.position.set(0,0.80,-0.34); stem.rotation.x=0.2; g.add(stem);
  var wheel=new T.Mesh(new T.TorusGeometry(0.24,0.03,8,20),mat('#14161a',0.6)); wheel.position.set(0,0.28,-0.42); g.add(wheel);
  var scr=new T.Mesh(new T.PlaneGeometry(0.26,0.16),new T.MeshBasicMaterial({map:screenTex(PAL.accent,'copy')}));
  scr.position.set(0,1.02,-0.31); scr.rotation.x=-0.4; g.add(scr);
  return g;
}


/* ---------------- spots ---------------- */
var FURN={stove:fStove,prep:fPrep,pack:fPack,pass:fPass,table:fTable,counter:fCounter,shelf:fShelfWall,
  door:fDoor,reception:fReception,wait:fWaitRow,dental:fDental,cabinet:fCabinet,sterile:fSterile,
  xray:fXray,tread:fTread,rack:fRack,bench:fBench,mirror:fMirror,mat:fMat,bike:fBike,
  board:fBoard,pendant:fPendant,plantDecor:fPlant,mirrorWall:fMirrorWall,
  bar:fBar,console:fConsole,dumbbellRow:fDumbbellRow};

function buildSpots(){
  var g=new T.Group();
  SPOTS.forEach(function(sp){
    var yaw=sp.yaw||0, grp=new T.Group();
    grp.position.set(sp.x,0,sp.z); grp.rotation.y=yaw;
    if(sp.furn&&FURN[sp.furn]){
      var f=FURN[sp.furn](sp);
      if(f){ grp.add(f); }
    }
    if(sp.wall){
      /* wall-mounted piece: put it on the back or side wall */
      var wm=FURN[sp.wall.kind]?FURN[sp.wall.kind](sp):null;
      if(wm){ wm.position.set(sp.wall.x||0,sp.wall.y||1.5,sp.wall.z||(-ROOM.d/2+0.09)); wm.rotation.y=sp.wall.ry||0; grp.add(wm); }
    }
    var e=sp.person;
    if(e){
      var at=sp.at||{x:0,z:-0.72,yaw:0};
      var lx=at.x||0, lz=(at.z==null?-0.72:at.z);
      var px=sp.x+lx*Math.cos(yaw)+lz*Math.sin(yaw);
      var pz=sp.z-lx*Math.sin(yaw)+lz*Math.cos(yaw);
      var person=buildPerson(e);
      if(sp.pose==='stand'){ person.stand=1; person.walking=0; }
      else { person.stand=0; person.walking=0; person.st={mode:'sit',t:0,next:12+Math.random()*26,goal:null,leg:'out',wait:0}; }
      var wrap=new T.Group(); wrap.position.set(px,0,pz); wrap.rotation.y=yaw+(at.yaw||0);
      wrap.add(person.g); g.add(wrap);
      var ledMat=new T.MeshBasicMaterial({color:new T.Color('#3a3f45')});
      var led=new T.Mesh(geo('led',function(){return new T.SphereGeometry(0.016,8,6);}),ledMat);
      led.position.set(sp.x-0.42*Math.sin(yaw),0.94,sp.z-0.42*Math.cos(yaw)); g.add(led);
      st.stations[sp.id]={group:grp,person:person,led:ledMat,spot:sp,px:px,pz:pz,wrap:wrap,
                           yaw:yaw+(at.yaw||0),status:'idle',standing:sp.pose==='stand'};
    }
    g.add(grp);
  });
  return g;
}

/* ---------------- lights ---------------- */
function addLights(g){
  var hemi=new T.HemisphereLight(PAL.hemiSky,PAL.hemiGround,(V.hemiBase==null?1.05:V.hemiBase)); g.add(hemi); st.hemi=hemi;
  var key=new T.DirectionalLight(PAL.key,2.55);
  key.position.set(1.8,4.4,-6.4); key.target.position.set(0,0.6,0.4);
  key.castShadow=true; key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.near=1; key.shadow.camera.far=24;
  key.shadow.camera.left=-8; key.shadow.camera.right=8;
  key.shadow.camera.top=8; key.shadow.camera.bottom=-8;
  key.shadow.bias=-0.0009; key.shadow.normalBias=0.022;
  g.add(key); g.add(key.target);
  var fill=new T.DirectionalLight(PAL.fill,0.52); fill.position.set(5.0,2.8,5.5); g.add(fill);
  var rim=new T.DirectionalLight(PAL.rim,0.24); rim.position.set(-4.0,3.4,4.2); g.add(rim);
  var over=new T.DirectionalLight('#ffe6c8',0.0); over.position.set(0.6,9,2.6);
  over.target.position.set(0,0,0); g.add(over); g.add(over.target); g.userData.over=over;
  return g;
}

/* ---------------- proxies (labels) ---------------- */
function buildProxies(){
  var ui=document.createElement('div'); ui.className='scene3d-ui'; st.host.appendChild(ui);
  st.uiLayer=ui; st.proxies={};
  SPOTS.forEach(function(sp){
    if(!sp.person) return;
    var d=document.createElement('button');
    d.type='button'; d.className='station emp'; d.dataset.id=sp.id;
    d.setAttribute('aria-label',(sp.name||'')+' — '+(sp.role||''));
    d.innerHTML='<span class="ring"></span><span class="nm">'+(sp.name||'')+'</span><span class="st"></span><span class="wk"><i></i><i></i><i></i></span>';
    d.addEventListener('click',function(ev){ ev.stopPropagation(); enter(sp.id); });
    ui.appendChild(d); st.proxies[sp.id]=d;
  });
}
function paintLabels(){
  SPOTS.forEach(function(sp){
    var d=st.proxies[sp.id]; if(!d) return;
    var el=d.querySelector('.st'); if(!el) return;
    var t=(window.Tour&&window.Tour.state&&window.Tour.state.spots&&window.Tour.state.spots[sp.id])||{};
    var txt=(t.status&&t.status!=='idle')?(t.line||sp.line||''):'';
    if(el.textContent!==txt) el.textContent=txt;
    d.classList.toggle('hasst',!!txt);
  });
}
function updateProxies(){
  if(!st.uiLayer||!_v3) return;
  var w=st.host.clientWidth||1, h=st.host.clientHeight||1;
  var items=[];
  SPOTS.forEach(function(sp){
    var d=st.proxies[sp.id]; if(!d) return;
    var s=st.stations[sp.id]; if(!s||st.closeup){ d.style.display='none'; return; }
    d.style.display='block';
    var up=s.standing||s.person.stand>0.35?1.52:1.26;
    _v3.set(s.wrap.position.x,up,s.wrap.position.z).project(camera);
    items.push({d:d,x:(_v3.x*0.5+0.5)*w,y:(-_v3.y*0.5+0.5)*h});
  });
  /* keep labels apart: push a colliding pill upward until it clears the ones already placed */
  var placed=[];
  items.sort(function(a,b){ return a.y-b.y; });
  items.forEach(function(it){
    var x=it.x, y=it.y, guard=0;
    var nm=it.d.querySelector?it.d.querySelector('.nm'):null;
    var pw=(nm&&nm.offsetWidth)||78, ph=(nm&&nm.offsetHeight)||24;
    function hits(yy){
      var cy=yy+7+ph*0.5;
      for(var i=0;i<placed.length;i++){
        var p=placed[i];
        if(Math.abs(p.x-x)<(p.w+pw)*0.5+3 && Math.abs(p.cy-cy)<(p.h+ph)*0.5+3) return true;
      }
      return false;
    }
    while(hits(y)&&guard<6){ y-=(ph+8); guard++; }
    placed.push({x:x,y:y,w:pw,h:ph,cy:y+7+ph*0.5});
    it.d.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';
  });
}
function stationOf(id){ return st.stations[id]||null; }

/* ---------------- enter / back / view ---------------- */
function enter(id){
  var s=stationOf(id); if(!s) return;
  st.closeup=id;
  s.wrap.position.set(s.px,0,s.pz); s.wrap.rotation.y=s.yaw;
  if(s.spot.pose!=='stand'){ s.person.stand=0; s.person.walking=0; }
  fitCamera(false);
  paintStates(); paintLabels();
  window.dispatchEvent(new CustomEvent('venue:enter',{detail:id}));
}
function back(){
  st.closeup=null; fitCamera(true); paintStates(); paintLabels();
  window.dispatchEvent(new CustomEvent('venue:back'));
}
function setView(v){
  if(st.closeup){ st.closeup=null; window.dispatchEvent(new CustomEvent('venue:back')); }
  st.view=v;
  if(st.host) st.host.setAttribute('data-view3d',v);
  fitCamera(true); paintStates();
}
function paintStates(){
  SPOTS.forEach(function(sp){
    var s=st.stations[sp.id]; if(!s) return;
    var m=st.states[sp.id]||{};
    var status=m.status||'idle';
    var col=status==='working'?PAL.accent: status==='done'?'#8cc6a2':'#3a3f45';
    if(s.led) s.led.color.set(col);
    s.status=status;
    var d=st.proxies[sp.id];
    if(d){ d.classList.toggle('working',status==='working'); d.classList.toggle('done',status==='done'); }
  });
}
function setStates(m){ st.states=m||{}; paintStates(); }

/* ---------------- people on their feet ---------------- */
var WALK_PTS=(V.walk||[]).map(function(p){ return {x:p[0],z:p[1]}; });
function stroll(s,dt){
  var P=s.person; if(!P||!s.wrap) return;
  if(s.standing){ P.stand=1; P.walking=0; return; }
  if(!P.st) P.st={mode:'sit',t:0,next:9+Math.random()*24,goal:null,leg:'out',wait:0};
  var S=P.st, cur=s.wrap.position;
  S.t+=dt;
  if(S.mode==='sit'){
    P.stand=Math.max(0,P.stand-dt*2.6); P.walking=0;
    cur.set(s.px,0,s.pz); s.wrap.rotation.y=s.yaw;
    S.next-=dt;
    if(S.next<=0&&st.closeup!==s.spot.id&&WALK_PTS.length){
      var p=WALK_PTS[(Math.random()*WALK_PTS.length)|0];
      var tgt=new T.Vector3(p.x,0,p.z);
      if(tgt.distanceTo(new T.Vector3(s.px,0,s.pz))>0.9){ S.goal=tgt; S.mode='rise'; S.t=0; S.leg='out'; }
      else S.next=9;
    }
    return;
  }
  if(S.mode==='rise'){
    P.stand=Math.min(1,P.stand+dt*2.4); P.walking=0;
    if(S.t>0.42){ S.mode='walk'; S.t=0; }
    return;
  }
  if(S.mode==='walk'){
    var d=new T.Vector3(S.goal.x-cur.x,0,S.goal.z-cur.z), len=d.length();
    if(len<0.05){
      P.walking=0;
      if(S.leg==='out'){ S.mode='idle'; S.t=0; S.wait=2.0+Math.random()*2.8; }
      else { S.mode='settle'; S.t=0; }
      return;
    }
    d.multiplyScalar(1/len);
    var step=Math.min(len,0.60*dt);
    cur.x+=d.x*step; cur.z+=d.z*step;
    var want=Math.atan2(d.x,d.z);
    var dy=((want-s.wrap.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;
    s.wrap.rotation.y+=dy*Math.min(1,dt*7);
    P.walkPhase+=dt*5.6; P.walking=1; P.stand=1;
    return;
  }
  if(S.mode==='idle'){
    P.walking=0;
    if(S.t>S.wait){ S.leg='back'; S.goal=new T.Vector3(s.px,0,s.pz); S.mode='walk'; S.t=0; }
    return;
  }
  if(S.mode==='settle'){
    P.walking=0; P.stand=Math.max(0,P.stand-dt*2.6);
    var dy2=((s.yaw-s.wrap.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;
    s.wrap.rotation.y+=dy2*Math.min(1,dt*6);
    cur.x+=(s.px-cur.x)*Math.min(1,dt*4); cur.z+=(s.pz-cur.z)*Math.min(1,dt*4);
    if(P.stand<=0.01){ S.mode='sit'; S.t=0; S.next=12+Math.random()*24; S.leg='out'; }
    return;
  }
}

/* ---------------- loop ---------------- */
function frame(now){
  st.raf=requestAnimationFrame(frame);
  if(st.hidden) return;
  var t=now/1000, dt=st.last?Math.min(0.06,(now-st.last)/1000):0.016;
  st.last=now;
  SPOTS.forEach(function(sp){
    var s=st.stations[sp.id]; if(!s) return;
    stroll(s,dt);
    if(st.closeup===sp.id){
      var wp=s.wrap.position;
      var ha=Math.atan2(camera.position.x-wp.x,camera.position.z-wp.z)-s.wrap.rotation.y;
      ha=((ha+Math.PI*3)%(Math.PI*2))-Math.PI;
      s.person.faceYaw=Math.max(-0.85,Math.min(0.85,ha));
    } else s.person.faceYaw=null;
    s.person.update(t,dt,s.status);
  });
  if(st.anim){
    var A=st.anim; A.t+=dt;
    var k=Math.min(1,A.t/A.dur), e=easeIO(k);
    st.camera.position.lerpVectors(A.fp,A.tp,e);
    CAM_LOOK.lerpVectors(A.ft,A.tt,e);
    st.camera.lookAt(CAM_LOOK);
    if(k>=1){ st.anim=null; st.camera.position.copy(A.tp); st.camera.lookAt(A.tt); }
  }
  paintLabels(); updateProxies();
  st.renderer.render(st.scene,st.camera);
}

function resize(){
  if(!st.renderer||!st.camera) return;
  var w=st.host.clientWidth||390, h=st.host.clientHeight||470;
  st.renderer.setSize(w,h,false);
  st.camera.aspect=w/Math.max(1,h); st.camera.updateProjectionMatrix();
  fitCamera();
}

/* ---------------- mount ---------------- */
function mountNow(host){
  st.host=host;
  initTex();
  st.scene=new T.Scene();
  st.scene.background=new T.Color('#0b0907');
  var w=host.clientWidth||390, h=host.clientHeight||470;
  st.camera=new T.PerspectiveCamera(38,w/Math.max(1,h),0.1,90); camera=st.camera;
  st.fill=new T.DirectionalLight('#ffe2c2',0); st.fill.castShadow=false;
  st.scene.add(st.fill); st.scene.add(st.fill.target);
  st.fill2=new T.DirectionalLight('#dfe8ff',0); st.fill2.castShadow=false;
  st.scene.add(st.fill2); st.scene.add(st.fill2.target);
  st.fill3=new T.SpotLight('#fff0dd',0,6.0,0.55,0.75,1.35); st.fill3.castShadow=false;
  st.roomL=new T.PointLight('#fff1de',0,16,2.0); st.roomL.position.set(0,ROOM.h*0.88,0);
  st.scene.add(st.roomL);
  st.scene.add(st.fill3); st.scene.add(st.fill3.target);
  st.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
  st.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  st.renderer.setSize(w,h,false);
  st.renderer.shadowMap.enabled=true; st.renderer.shadowMap.type=T.PCFSoftShadowMap;
  st.renderer.toneMapping=T.ACESFilmicToneMapping; st.renderer.toneMappingExposure=1.16;
  st.renderer.outputColorSpace=T.SRGBColorSpace;
  var cv=st.renderer.domElement; cv.className='scene3d-canvas'; cv.setAttribute('aria-hidden','true');
  host.appendChild(cv);
  _v3=new T.Vector3();

  var roomG=new T.Group();
  roomG.add(buildShell());
  roomG.add(buildSpots());
  addLights(roomG);
  st.scene.add(roomG); st.groups.main=roomG;

  var bb=new T.Box3(), sz=new T.Vector3();
  st.scene.traverse(function(o){
    if(!o.isMesh||!o.castShadow) return;
    bb.setFromObject(o); bb.getSize(sz);
    if(Math.max(sz.x,sz.y,sz.z)<0.13) o.castShadow=false;
  });
  host.setAttribute('data-view3d',st.view);
  buildProxies(); fitCamera(); paintStates(); paintLabels();

  var room=host.parentNode;
  if(room&&!room.querySelector('.r3d-views')){
    var ctrl=document.createElement('div'); ctrl.className='r3d-views';
    ctrl.innerHTML='<button type="button" class="vbtn on" data-view="angle">زاوية</button>'+
                   '<button type="button" class="vbtn" data-view="top">من فوق</button>';
    ctrl.querySelectorAll('.vbtn').forEach(function(b){
      b.addEventListener('click',function(){
        ctrl.querySelectorAll('.vbtn').forEach(function(x){ x.classList.toggle('on',x===b); });
        setView(b.dataset.view);
      });
    });
    room.appendChild(ctrl);
  }
  var vig=document.createElement('div'); vig.className='scene3d-vig'; host.appendChild(vig);
  var grain=document.createElement('div'); grain.className='scene3d-grain'; host.appendChild(grain);

  if(window.ResizeObserver){ st.ro=new ResizeObserver(function(){ resize(); }); st.ro.observe(host); }
  else window.addEventListener('resize',resize);
  window.addEventListener('orientationchange',resize);
  document.addEventListener('visibilitychange',function(){ st.hidden=document.hidden; if(!st.hidden) st.last=0; });

  var q=location.search||'';
  var mC=/[?&]close=([a-z0-9_-]+)/i.exec(q); if(mC&&stationOf(mC[1])) enter(mC[1]);
  var mT=/[?&]view=top/.exec(q); if(mT) setView('top');
  st.last=0;
  if(st.raf) cancelAnimationFrame(st.raf);
  st.raf=requestAnimationFrame(frame);
  st.ready=true;
  window.dispatchEvent(new CustomEvent('venue:ready'));
}

function boot(){
  if(st.ready||st.loading) return;
  st.loading=true;
  var host=document.getElementById('roomInner');
  if(!host) return;
  if(!hasWebGL()){ document.body.classList.add('no3d'); st.loading=false; return; }
  import(THREE_URL).then(function(M){
    T=M;
    mountNow(host);
  }).catch(function(e){
    st.loading=false; document.body.classList.add('no3d');
    if(window.console) console.warn('3D failed to load',e);
  });
}

window.Venue3D={boot,enter,back,setView,setStates,stationOf,
  get ready(){ return st.ready; },
  get closeup(){ return st.closeup; },
  get view(){ return st.view; },
  spots:function(){ return SPOTS; },
  debug:function(){ return st; }
};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();


/* ---------------- camera ---------------- */
var CAM_DIR=null,CAM_TARGET=null,CAM_BASE=null,CAM_LOOK=null;
function easeIO(k){ return k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2; }

function roomBox(pad){
  var w=ROOM.w/2, d=ROOM.d/2;
  return {min:new T.Vector3(-w+(pad||0),0.0,-d+(pad||0)), max:new T.Vector3(w-(pad||0),ROOM.h*0.80,d-(pad||0))};
}

function spotExtent(){
  var minx=1e9,maxx=-1e9,minz=1e9,maxz=-1e9;
  SPOTS.forEach(function(sp){
    if(!sp.person&&!sp.furn) return;
    if(sp.person) { minx=Math.min(minx,sp.x-1.15); maxx=Math.max(maxx,sp.x+1.15);
                    minz=Math.min(minz,sp.z-0.95); maxz=Math.max(maxz,sp.z+0.95); }
  });
  if(minx>maxx){ minx=-ROOM.w/2; maxx=ROOM.w/2; minz=-ROOM.d/2; maxz=ROOM.d/2; }
  var hw=ROOM.w/2-0.15, hd=ROOM.d/2-0.15;
  return {min:new T.Vector3(Math.max(minx,-hw),0,Math.max(minz,-hd)),
          max:new T.Vector3(Math.min(maxx,hw),0,Math.min(maxz,hd))};
}

function headAnchor(stn){
  var v=new T.Vector3();
  if(stn&&stn.wrap) stn.wrap.updateMatrixWorld(true);
  if(stn&&stn.person&&stn.person.headG) stn.person.headG.getWorldPosition(v);
  else if(stn) v.set(stn.px,1.38,stn.pz);
  v.y+=0.090;   /* head sphere centre sits this far above the head group origin */
  return v;
}

function camSpec(){
  var spec={dir:new T.Vector3(0.20,0.54,0.82),target:new T.Vector3(0,0.85,0.0)};
  var ex=spotExtent();
  spec.bmin=new T.Vector3(ex.min.x,0.0,ex.min.z);
  spec.bmax=new T.Vector3(ex.max.x,ROOM.h*0.98,ex.max.z+0.30);
  var stn=st.closeup?stationOf(st.closeup):null;
  if(stn){
    /* portrait: camera in front of the subject at their own eye level, aimed at
       the head itself, so the face fills the frame and the room sits behind them.
       Direction is built in the person's own frame (their forward is local +z). */
    var py=stn.wrap.rotation.y, pc=Math.cos(py), ps=Math.sin(py);
    var cm=stn.spot.cam||{};
    var lx=cm.lx==null?0.30:cm.lx, ly=cm.ly==null?0.100:cm.ly, lz=cm.lz==null?1.0:cm.lz;
    spec.dir.set(lx*pc+lz*ps, ly, -lx*ps+lz*pc);
    var hv=headAnchor(stn);
    spec.target.set(hv.x,hv.y+(cm.dy==null?-0.050:cm.dy),hv.z);
    spec.head=true;
    spec.hw=cm.hw==null?0.645:cm.hw;
    spec.hh=cm.hh==null?0.860:cm.hh;
  } else if(st.view==='top'){
    spec.dir.set(0.0,0.975,0.22);
    var e2=spotExtent();
    spec.target.set((e2.min.x+e2.max.x)/2,0.30,(e2.min.z+e2.max.z)/2);
    spec.bmin.set(e2.min.x,0.0,e2.min.z);
    spec.bmax.set(e2.max.x,1.15,e2.max.z);
  } else if(V.view&&V.view.dir){
    spec.dir.set(V.view.dir[0],V.view.dir[1],V.view.dir[2]);
    spec.target.set(V.view.target[0],V.view.target[1],V.view.target[2]);
  }
  spec.dir.normalize();
  return spec;
}

function solveCam(spec){
  var cam=st.camera, w=st.host.clientWidth||390, h=st.host.clientHeight||470;
  cam.aspect=w/Math.max(1,h); cam.updateProjectionMatrix();
  var tanV=Math.tan(cam.fov*Math.PI/360), tanH=tanV*cam.aspect;
  var target=spec.target.clone(), corners=[], i;
  if(spec.head){
    /* head-anchored portrait: distance from the head size alone, no box fitting */
    var hd=Math.max(spec.hh/tanV,spec.hw/tanH);
    return {pos:target.clone().addScaledVector(spec.dir,hd),target:target};
  }
  for(i=0;i<8;i++) corners.push(new T.Vector3(i&1?spec.bmax.x:spec.bmin.x,
                                               i&2?spec.bmax.y:spec.bmin.y,
                                               i&4?spec.bmax.z:spec.bmin.z));
  var d=10;
  for(var pass=0;pass<4;pass++){
    var lo=2.0, hi=70, best=hi;
    for(var it=0;it<24;it++){
      var mid=(lo+hi)/2;
      cam.position.copy(target).addScaledVector(spec.dir,mid);
      cam.lookAt(target); cam.updateMatrixWorld(true);
      var ok=true;
      for(var c=0;c<8;c++){
        var v=corners[c].clone().project(cam);
        if(Math.abs(v.x)>0.995||Math.abs(v.y)>0.995||v.z>1){ ok=false; break; }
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
    var cx=(mnx+mxx)/2, cy=(mny+mxy)/2;
    if(Math.abs(cx)<0.004&&Math.abs(cy)<0.004) break;
    var m=cam.matrixWorld.elements;
    var right=new T.Vector3(m[0],m[1],m[2]);
    var up=new T.Vector3(m[4],m[5],m[6]);
    target.addScaledVector(right,cx*d*tanH).addScaledVector(up,cy*d*tanV);
  }
  return {pos:target.clone().addScaledVector(spec.dir,d),target:target};
}

function paintFill(){
  if(!st.fill) return;
  var stn=st.closeup?stationOf(st.closeup):null;
  if(st.hemi){
    var hb=(V.hemiBase==null?1.05:V.hemiBase), hc=(V.hemiClose==null?hb:V.hemiClose);
    st.hemi.intensity=stn?hc:hb;
  }
  if(st.roomL) st.roomL.intensity=stn?(V.roomL==null?0:V.roomL):0;
  if(!stn){ st.fill.intensity=0; if(st.fill2) st.fill2.intensity=0; if(st.fill3) st.fill3.intensity=0; return; }
  var hv=headAnchor(stn);
  var px=hv.x, py=hv.y, pz=hv.z;
  var seated=stn.person&&stn.person.stand<0.5;
  /* light basis: d = camera->head, right = horizontal camera right */
  var dx=px-CAM_BASE.x, dy=py-CAM_BASE.y, dz=pz-CAM_BASE.z;
  var dl=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; dx/=dl; dy/=dl; dz/=dl;
  var rx=dz, rz=-dx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl;
  /* key: 30 deg to the camera's right, 20 deg above the eye line */
  st.fill.position.set(px-dx*0.86+rx*0.50,py+0.32,pz-dz*0.86+rz*0.50);
  st.fill.target.position.set(px,py+0.01,pz);
  st.fill.target.updateMatrixWorld();
  st.fill.intensity=seated?5.0:4.6;
  if(st.fill2){
    /* cool fill: 26 deg to the left, at the eye line */
    st.fill2.position.set(px-dx*0.90-rx*0.44,py-0.02,pz-dz*0.90-rz*0.44);
    st.fill2.target.position.set(px,py,pz);
    st.fill2.target.updateMatrixWorld();
    st.fill2.intensity=seated?2.8:2.6;
  }
  if(st.fill3){
    /* soft spot key: 34 deg to the camera's right, 16 deg above the eye line,
       close to the face so it falls off before the wall behind */
    st.fill3.position.set(px-dx*0.72+rx*0.48,py+0.24,pz-dz*0.72+rz*0.48);
    st.fill3.target.position.set(px,py,pz);
    st.fill3.target.updateMatrixWorld();
    st.fill3.intensity=seated?6.2:5.6;
  }
}

function fitCamera(animate){
  if(!st.camera) return;
  if(!CAM_DIR){ CAM_DIR=new T.Vector3(); CAM_TARGET=new T.Vector3(); CAM_BASE=new T.Vector3(); CAM_LOOK=new T.Vector3(); }
  var spec=camSpec(), sol=solveCam(spec);
  if(animate){
    st.anim={fp:st.camera.position.clone(),ft:(CAM_LOOK||CAM_TARGET).clone(),
             tp:sol.pos.clone(),tt:sol.target.clone(),t:0,dur:0.62};
  } else st.anim=null;
  CAM_BASE.copy(sol.pos); CAM_TARGET.copy(sol.target); CAM_LOOK.copy(sol.target);
  paintFill();
  if(!animate){ st.camera.position.copy(sol.pos); st.camera.lookAt(sol.target); st.camera.updateMatrixWorld(true); }
}


/* ---------------- person ---------------- */
var TORSO_PROFILE=[[0.00,0.150],[0.03,0.152],[0.08,0.141],[0.15,0.140],[0.22,0.150],
                   [0.30,0.165],[0.37,0.180],[0.43,0.192],[0.47,0.196],[0.505,0.186],
                   [0.53,0.155],[0.55,0.095],[0.558,0.03]];
function torsoGeo(){
  return geo('torso',function(){
    var pts=TORSO_PROFILE.map(function(p){ return new T.Vector2(p[1],p[0]); });
    var g2=new T.LatheGeometry(pts,16);
    return g2;
  });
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

function buildPerson(e){
  var g=new T.Group();
  var hipY=0.455;
  var skin=mat(e.skin,0.72), skinD=mat(e.skinShade||shade(e.skin,-0.1),0.75);
  /* deep cloth: pale shirts read washed-out on a phone */
  var cloth=mat(shade(e.shirt,-0.38),0.94), sleeve=mat(shade(e.shirt,-0.52),0.94);
  var pants=mat(shade(e.trousers||'#26282B',-0.2),0.96);
  var hairM=mat(e.hair,0.68);
  var dark=mat('#141821',0.6);

  var hips=new T.Group(); hips.position.set(0,hipY,0); g.add(hips);

  var pelvis=new T.Mesh(geo('pelvis',function(){return new T.SphereGeometry(0.148,12,9);}),pants);
  pelvis.scale.set(1,0.66,0.82); pelvis.position.y=0.015; pelvis.castShadow=true; hips.add(pelvis);

  var torso=new T.Mesh(torsoGeo(),cloth);
  torso.scale.z=0.66; torso.castShadow=true; hips.add(torso);

  /* collar */
  var collar=new T.Mesh(geo('collar',function(){return new T.CylinderGeometry(0.072,0.082,0.035,12,1,true);}),sleeve);
  collar.position.set(0,0.545,0.01); hips.add(collar);

  /* neck + head */
  var neck=new T.Mesh(geo('neck',function(){return new T.CylinderGeometry(0.048,0.055,0.10,10);}),skin);
  neck.position.set(0,0.575,0.008); hips.add(neck);

  var headG=new T.Group(); headG.position.set(0,0.60,0.006); hips.add(headG);
  /* skull as an ellipsoid; every feature is placed against its surface */
  var HR={x:0.098*0.98,y:0.098*1.12,z:0.098*1.03,cy:0.090};
  function surfZ(x,y){
    var k=1-Math.pow(x/HR.x,2)-Math.pow((y-HR.cy)/HR.y,2);
    return k>0?HR.z*Math.sqrt(k):0;
  }
  var head=new T.Mesh(geo('head',function(){return new T.SphereGeometry(0.098,20,15);}),skin);
  head.scale.set(0.98,1.12,1.03); head.position.set(0,HR.cy,0); head.castShadow=true; headG.add(head);
  /* jaw and chin give the lower face a shape instead of a ball */
  var jaw=new T.Mesh(geo('jaw',function(){return new T.SphereGeometry(0.082,14,11);}),skin);
  jaw.scale.set(0.86,0.72,0.88); jaw.position.set(0,0.030,0.004); headG.add(jaw);
  var chin=new T.Mesh(geo('chin',function(){return new T.SphereGeometry(0.036,11,9);}),skin);
  chin.scale.set(1.05,0.66,0.52); chin.position.set(0,0.016,surfZ(0,0.016)-0.016); headG.add(chin);
  [-1,1].forEach(function(s){
    var ch=new T.Mesh(geo('cheek',function(){return new T.SphereGeometry(0.032,10,8);}),skin);
    ch.scale.set(0.92,0.58,0.22); ch.position.set(s*0.056,0.050,surfZ(0.056,0.050)-0.024); headG.add(ch);
    var ear=new T.Mesh(geo('ear',function(){return new T.SphereGeometry(0.024,9,8);}),skinD);
    ear.scale.set(0.44,1.02,0.80); ear.position.set(s*0.094,0.086,-0.006); headG.add(ear);
    var lobe=new T.Mesh(geo('lobe',function(){return new T.SphereGeometry(0.011,7,6);}),skinD);
    lobe.scale.set(0.44,0.78,0.66); lobe.position.set(s*0.093,0.066,-0.004); headG.add(lobe);
  });
  /* nose: bridge, tip, wings */
  var bridge=new T.Mesh(geo('bridge',function(){return new T.BoxGeometry(0.013,0.052,0.014);}),skin);
  bridge.position.set(0,0.085,surfZ(0,0.085)-0.008); bridge.rotation.x=-0.06; headG.add(bridge);
  var tip=new T.Mesh(geo('nosetip',function(){return new T.SphereGeometry(0.0128,10,9);}),skin);
  tip.scale.set(1.06,0.86,0.80); tip.position.set(0,0.063,surfZ(0,0.063)-0.004); headG.add(tip);
  [-1,1].forEach(function(s){
    var wing=new T.Mesh(geo('wing',function(){return new T.SphereGeometry(0.0072,8,7);}),skinD);
    wing.scale.set(0.92,0.74,0.70); wing.position.set(s*0.0135,0.058,surfZ(0.0135,0.058)-0.006); headG.add(wing);
  });
  /* eyes: almond sclera set into the socket, small iris, lid crease, brow */
  var eyeY=0.092, eyeX=0.038, ez=surfZ(eyeX,eyeY);
  [-1,1].forEach(function(s){
    var white=new T.Mesh(geo('sclera',function(){return new T.SphereGeometry(0.0118,11,9);}),mat('#e8e1d6',0.40));
    white.scale.set(1.10,0.86,0.55); white.position.set(s*eyeX,eyeY,ez-0.0030); headG.add(white);
    var iris=new T.Mesh(geo('iris',function(){return new T.SphereGeometry(0.0050,9,8);}),mat('#3b2b1f',0.34));
    iris.scale.set(1,1,0.55); iris.position.set(s*eyeX,eyeY-0.0004,ez+0.0018); headG.add(iris);
    var crease=new T.Mesh(geo('crease',function(){return new T.BoxGeometry(0.029,0.0055,0.009);}),mat(shade(e.skin,-0.20),0.75));
    crease.position.set(s*eyeX,eyeY+0.0096,ez-0.0015); crease.rotation.z=s*0.09; headG.add(crease);
    var lash=new T.Mesh(geo('lash',function(){return new T.BoxGeometry(0.026,0.0024,0.006);}),mat(shade(e.hair,-0.06),0.72));
    lash.position.set(s*eyeX,eyeY+0.0055,ez+0.0010); lash.rotation.z=s*0.10; headG.add(lash);
    var browY=0.1052, bz=surfZ(eyeX,browY);
    var brow=new T.Mesh(geo('brow',function(){return new T.BoxGeometry(0.031,0.0058,0.009);}),mat(e.hair,0.74));
    brow.position.set(s*(eyeX+0.001),browY,bz-0.003); brow.rotation.z=0; brow.rotation.y=-s*0.10; headG.add(brow);
  });
  /* mouth: neutral, closed, lips built out from the face surface */
  var mz=surfZ(0,0.041);
  var upLip=new T.Mesh(geo('uplip',function(){return new T.BoxGeometry(0.030,0.0058,0.009);}),mat(shade(e.skin,-0.13),0.7));
  upLip.position.set(0,0.0450,mz-0.0015); headG.add(upLip);
  var lipLine=new T.Mesh(geo('lipLine',function(){return new T.BoxGeometry(0.028,0.0030,0.008);}),mat('#5d3229',0.65));
  lipLine.position.set(0,0.0408,mz+0.0008); headG.add(lipLine);
  var loLip=new T.Mesh(geo('lolip',function(){return new T.BoxGeometry(0.026,0.0062,0.009);}),mat(shade(e.skin,-0.08),0.7));
  loLip.position.set(0,0.0364,mz-0.0015); headG.add(loLip);

  /* hair / hijab */
  if(e.hijab){
    var hij=new T.Mesh(geo('hijab',function(){
      return new T.SphereGeometry(0.114,18,13,Math.PI*0.67,Math.PI*1.66,0,Math.PI*0.94);
    }),mat(e.hijab,0.9));
    hij.scale.set(1,1.05,1.02); hij.position.set(0,0.086,0); hij.castShadow=true; headG.add(hij);
    var drape=new T.Mesh(geo('drape',function(){return new T.CylinderGeometry(0.105,0.155,0.20,14,1,true);}),mat(e.hijab,0.9));
    drape.position.set(0,-0.055,-0.012); headG.add(drape);
  } else {
    /* one shell that follows the skull: proud of it everywhere (no coplanar surface),
       rim thinned so there is no flat plate edge, tipped back so the front hairline
       sits above the brow and the back stops at the nape */
    var hairScale = e.style==='curly'?1.02:1.0;
    var hair=new T.Mesh(geo('hair',function(){
      var pr=[[0.000,0.015],[0.104,0.017],[0.1125,0.020],[0.1110,0.026],[0.1083,0.036],
              [0.1030,0.050],[0.0915,0.070],[0.0720,0.090],[0.0470,0.109],[0.000,0.1265]];
      return new T.LatheGeometry(pr.map(function(q){return new T.Vector2(q[0],q[1]);}),28);
    }),new T.MeshStandardMaterial({color:new T.Color(e.hair),roughness:0.70,metalness:0,side:T.DoubleSide}));
    hair.scale.set(hairScale,hairScale,hairScale);
    hair.position.set(0,0.090,-0.006);
    hair.rotation.x=-0.03;
    hair.castShadow=true; headG.add(hair);
    if(e.style==='bun'){
      var bun=new T.Mesh(geo('bun',function(){return new T.SphereGeometry(0.050,12,10);}),hairM);
      bun.scale.set(1,0.92,1); bun.position.set(0,0.150,-0.100); headG.add(bun);
    } else if(e.style==='curly'){
      for(var i=0;i<8;i++){
        var c=new T.Mesh(geo('curl',function(){return new T.SphereGeometry(0.030,9,7);}),hairM);
        var a2=(i/8)*6.283;
        c.position.set(Math.cos(a2)*0.070,0.166+Math.sin(a2*2)*0.014,-0.010+Math.sin(a2)*0.062);
        headG.add(c);
      }
    }
    if(e.beard){
      var bd=new T.Mesh(geo('beard',function(){return new T.SphereGeometry(0.084,14,11);}),hairM);
      bd.scale.set(0.92,0.70,0.86); bd.position.set(0,0.024,0.000); headG.add(bd);
    }
    if(e.glasses){
      var gm=mat('#20262c',0.4,0.3);
      [-1,1].forEach(function(s){
        var lens=new T.Mesh(geo('lens',function(){return new T.TorusGeometry(0.023,0.004,6,12);}),gm);
        lens.position.set(s*0.036,0.096,0.086); headG.add(lens);
      });
      var br=new T.Mesh(geo('bridge',function(){return new T.BoxGeometry(0.026,0.004,0.004);}),gm);
      br.position.set(0,0.096,0.088); headG.add(br);
    }
  }

  /* arms */
  var arms=[];
  [-1,1].forEach(function(side){
    var S=new T.Vector3(side*0.172,0.487,0.012);
    var upper=capsuleMesh(0.044,0.29,sleeve);
    var fore=capsuleMesh(0.036,0.27,sleeve);
    var hand=new T.Mesh(geo('hand',function(){return new T.BoxGeometry(0.062,0.026,0.118);}),skin);
    hand.castShadow=true;
    var thumb=new T.Mesh(geo('thumb',function(){return new T.CapsuleGeometry(0.011,0.05,2,6);}),skin);
    hips.add(upper); hips.add(fore); hips.add(hand); hips.add(thumb);
    var sh=new T.Mesh(geo('shoulder',function(){return new T.SphereGeometry(0.058,10,8);}),sleeve);
    sh.position.copy(S); sh.castShadow=true; hips.add(sh);
    arms.push({side:side,S:S,upper:upper,fore:fore,hand:hand,thumb:thumb,
               H:(e.arms==='down'?new T.Vector3(side*0.170,0.030,0.105):new T.Vector3(side*0.105,0.285,0.375)),
               H0:(e.arms==='down'?new T.Vector3(side*0.170,0.030,0.105):new T.Vector3(side*0.105,0.285,0.375)),
               down:(e.arms==='down')});
  });

  /* legs: kept as references so they can swing when the person walks */
  var legs=[];
  [-1,1].forEach(function(side){
    var hip=new T.Vector3(side*0.085,-0.02,0.02);
    var thigh=capsuleMesh(0.062,0.44,pants);
    var shin=capsuleMesh(0.050,0.36,pants);
    var foot=new T.Mesh(geo('foot',function(){return new T.BoxGeometry(0.09,0.055,0.22);}),mat('#1b1e22',0.9));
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

  /* per-person animation state */
  var P={g:g,hips:hips,headG:headG,arms:arms,legs:legs,
         phase:Math.random()*6.28, mode:'type', modeT:0, nextAct:3+Math.random()*12,
         headYaw:0, headYawT:0, lean:0, leanT:0,
         stand:0, walking:0, walkPhase:Math.random()*6.28};

  P.update=function(t,dt,status){
    var fast = status==='working';
    P.modeT+=dt; P.nextAct-=dt;
    if(P.nextAct<=0 && P.mode==='type'){
      P.nextAct=7+Math.random()*13;
      var pick=Math.random();
      P.mode = fast ? 'type' : (pick<0.45?'sip':(pick<0.75?'lean':'look'));
      P.modeT=0;
    }
    if(P.mode!=='type' && P.modeT> (P.mode==='sip'?3.2:(P.mode==='lean'?2.6:3.6))){
      P.mode='type'; P.modeT=0;
    }
    var typ = fast?9.5:3.6, amp = fast?0.011:0.005;
    var wk=P.walking||0, wph=P.walkPhase||0;
    P.arms.forEach(function(A,i){
      var H=A.H0.clone();
      var ph=P.phase+i*1.7;
      H.y += Math.sin(t*typ+ph)*amp;
      H.z += Math.cos(t*typ*0.7+ph)*amp*0.5;
      if(wk>0.02){
        var sw=Math.sin(wph+(A.side>0?Math.PI:0))*0.17*wk;
        H.lerp(new T.Vector3(A.side*0.195,0.055,0.02+sw),wk);
      }
      if(P.mode==='sip' && A.side>0){
        var k=Math.min(1,P.modeT/0.7)*Math.min(1,Math.max(0,(3.2-P.modeT)/0.7));
        H.lerp(new T.Vector3(0.075,0.66,0.16),k);
      }
      if(P.mode==='lean'){
        var k2=Math.min(1,P.modeT/0.8)*Math.min(1,Math.max(0,(2.6-P.modeT)/0.8));
        H.y+=0.06*k2; H.z-=0.10*k2;
      }
      A.H.copy(H);
      var E=ikElbow(A.S,A.H,0.27,0.25,A.down?new T.Vector3(A.side*0.55,-1,-0.10):new T.Vector3(A.side*1,-0.45,-0.25));
      placeSeg(A.upper,A.S,E,0.048);
      placeSeg(A.fore,E,A.H,0.040);
      A.hand.position.copy(A.H).add(new T.Vector3(0,0.008,0.036));
      A.hand.rotation.set(A.down?0.34:-0.28,-A.side*0.10,0);
      A.thumb.position.copy(A.H).add(new T.Vector3(-A.side*0.038,0.012,0.06));
      A.thumb.rotation.set(0.4,0,-A.side*0.5);
    });
    /* legs: seated fold, blended into a walk cycle once they are on their feet */
    var k=P.stand;
    P.legs.forEach(function(L){
      var off=(L.side>0?Math.PI:0);
      var th=0.42*Math.sin(wph+off)*wk;
      var bend=0.30*Math.max(0,Math.sin(wph+off+1.15))*wk;
      var kneeUp=L.hip.clone().add(new T.Vector3(0,-0.375*Math.cos(th),0.375*Math.sin(th)));
      var psi=th-bend;
      var ankUp=kneeUp.clone().add(new T.Vector3(0,-0.315*Math.cos(psi),0.315*Math.sin(psi)));
      var knee=L.kSeat.clone().lerp(kneeUp,k);
      var ank=L.aSeat.clone().lerp(ankUp,k);
      placeSeg(L.thigh,L.hip,knee,0.062);
      placeSeg(L.shin,knee,ank,0.050);
      L.foot.position.set(ank.x,ank.y-0.045,ank.z+0.05);
      L.foot.rotation.x=-psi*k;
    });
    /* head */
    var yawT = fast? Math.sin(t*0.35+P.phase)*0.10 : Math.sin(t*0.33+P.phase)*0.30+Math.sin(t*0.11+P.phase*2)*0.12;
    if(P.mode==='look') yawT*=1.7;
    yawT*=(1-wk);
    if(P.faceYaw!=null) yawT=P.faceYaw;
    P.headYaw += (yawT-P.headYaw)*Math.min(1,dt*3.2);
    var nod = Math.sin(t*1.1+P.phase)*0.02;
    P.headG.rotation.y=P.headYaw;
    P.headG.rotation.x=nod + (P.mode==='lean'?-0.10:0);
    /* torso lean */
    var leanT = P.mode==='lean'? -0.10 : 0;
    P.lean += (leanT-P.lean)*Math.min(1,dt*2.4);
    P.hips.rotation.x=P.lean+wk*0.06;
    P.hips.position.y=hipY+k*(0.780-hipY)+Math.sin(t*0.9+P.phase)*0.0022+wk*Math.abs(Math.sin(wph))*0.012;
  };
  return P;
}

})();
