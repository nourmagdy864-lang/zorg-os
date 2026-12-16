/* ZORG OS — real 3D office (three.js r170, WebGL). Drop-in for the SVG runtime.
   window.Scene is replaced only when WebGL is available; the SVG scene stays as fallback. */
(function(){
'use strict';
var SceneSVG = window.Scene;
var THREE_URL = './three.module.min.js';
var T = null;

function hasWebGL(){
  try{ var c=document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2')||c.getContext('webgl')));
  }catch(e){ return false; }
}

/* ---------------- layout ---------------- */
var ROOM={w:7.0,d:5.2,h:2.62,wallTop:3.7};
var LAYOUT={
  a:[{id:'pm',  x:-2.05,z:-1.55,f:-1,kind:'pm', yaw:0.10, ms:-1},
     {id:'ui',  x: 0.0,z:-1.55,f:-1,kind:'ui', yaw:-0.08,ms: 1},
     {id:'copy',x: 2.05,z:-1.55,f:-1,kind:'copy',yaw:0.06, ms:-1},
     {id:'dev', x:-1.0,z: 1.05,f: 1,kind:'dev', yaw:0.30, ms: 1},
     {id:'mkt', x: 1.05,z: 1.05,f: 1,kind:'mkt', yaw:-0.26,ms:-1}],
  b:[{id:'social', x:-2.05,z:-1.55,f:-1,kind:'copy',yaw:0.09, ms: 1},
     {id:'replies',x: 0.0,z:-1.55,f:-1,kind:'pm',  yaw:-0.07,ms:-1},
     {id:'images', x: 2.05,z:-1.55,f:-1,kind:'ui', yaw:0.05, ms: 1},
     {id:'video',  x:-2.05,z: 1.05,f: 1,kind:'copy',yaw:0.28, ms:-1},
     {id:'auto',   x: 0.0,z: 1.05,f: 1,kind:'dev', yaw:-0.24,ms: 1},
     {id:'web',    x: 2.05,z: 1.05,f: 1,kind:'dev', yaw:0.32, ms:-1}]
};
var POS={}, COFFEE={x:2.9,y:-2.2}, ORDER=[];
(function(){
  ['a','b'].forEach(function(r){ LAYOUT[r].forEach(function(d){
    POS[d.id]={x:d.x/2.2,y:d.z/2.2,kind:d.kind,room:r}; ORDER.push(d.id);
  });});
})();

var camera=null;
var st={ready:false,loading:false,pending:null,host:null,cast:[],byId:{},
        room:'a',view:'angle',states:{},stations:{},proxies:{},groups:{},raf:0,last:0,anim:null,labelT:0};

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
  TX.floorA=rep(floorTex(null,false));
  TX.floorB=rep(floorTex('rgba(40,58,70,.20)',true));
  TX.wallA=wallTex('#4c453e');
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

/* ---------------- room shell ---------------- */
function wallBox(w,h,d,x,y,z,matl){
  var m=new T.Mesh(geo('w'+w.toFixed(2)+h.toFixed(2)+d.toFixed(2),function(){return new T.BoxGeometry(w,h,d);}),matl);
  m.position.set(x,y,z); m.receiveShadow=true; m.castShadow=false; return m;
}

function buildShell(kind){
  var g=new T.Group();
  var w=ROOM.w,d=ROOM.d,h=ROOM.h, t=0.16;
  var wallMat=new T.MeshStandardMaterial({map:kind==='a'?TX.wallA:TX.wallB,roughness:0.97,metalness:0});
  var dark=mat(kind==='a'?'#1a1714':'#171b20',0.95);

  /* floor: extends past the walls so the near edge is off-frame */
  var apronTex=kind==='a'?TX.floorA:TX.floorB;
  var apron=new T.Mesh(new T.PlaneGeometry(w+22,d+22),
    new T.MeshStandardMaterial({map:apronTex,color:new T.Color(kind==='a'?'#6e6259':'#5c646c'),roughness:0.78,metalness:0.02}));
  apron.rotation.x=-Math.PI/2; apron.position.y=-0.004; apron.receiveShadow=true; g.add(apron);
  var floorMat=new T.MeshStandardMaterial({map:kind==='a'?TX.floorA:TX.floorB,color:new T.Color('#cdc2b4'),roughness:0.6,metalness:0.02});
  var floor=new T.Mesh(new T.PlaneGeometry(w,d),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.y=0.002; floor.receiveShadow=true; g.add(floor);

  /* walls are built in two pieces: the room height, plus a tall upper band that
     only the angled view needs so the top of the frame is always wall, never void */
  var ext=new T.Group();
  g.add(ext); g.userData.wallExt=ext;
  var win = kind==='a' ? {x0:-1.35,x1:2.55,y0:0.92,y1:2.34} : null;
  var zc=-d/2-t/2;
  function backSeg(w2,h2,x2,y2){
    var hb=Math.min(h2,ROOM.h-(y2));
    if(hb>0) g.add(wallBox(w2,hb,t,x2,y2+hb/2,zc,wallMat));
    var hu=h2-hb;
    if(hu>0) ext.add(wallBox(w2,hu,t,x2,y2+hb+hu/2,zc,wallMat));
  }
  if(win){
    backSeg((win.x0+w/2),ROOM.wallTop,(-w/2+win.x0)/2,0);
    backSeg((w/2-win.x1),ROOM.wallTop,(win.x1+w/2)/2,0);
    backSeg((win.x1-win.x0),win.y0,(win.x0+win.x1)/2,0);
    backSeg((win.x1-win.x0),(ROOM.wallTop-win.y1),(win.x0+win.x1)/2,win.y1);
    var sky=tex(256,256,function(x,W,H){
      var gr=x.createLinearGradient(0,0,0,H);
      gr.addColorStop(0,'#ffe9c9'); gr.addColorStop(0.34,'#ffc98d');
      gr.addColorStop(0.62,'#f0955c'); gr.addColorStop(1,'#7a4a34');
      x.fillStyle=gr; x.fillRect(0,0,W,H);
      x.fillStyle='rgba(255,246,225,.85)';
      x.beginPath(); x.arc(W*0.72,H*0.30,26,0,6.3); x.fill();
      x.fillStyle='rgba(255,246,225,.16)';
      x.beginPath(); x.arc(W*0.72,H*0.30,72,0,6.3); x.fill();
      var R=rnd(31);
      for(var i=0;i<26;i++){
        var bh=18+R()*70, bw=8+R()*26, bx=R()*W;
        x.fillStyle='rgba(46,32,30,'+(0.35+R()*0.35).toFixed(2)+')';
        x.fillRect(bx,H-bh,bw,bh);
      }
      x.fillStyle='rgba(36,26,24,.55)'; x.fillRect(0,H-12,W,12);
    });
    var glass=new T.Mesh(new T.PlaneGeometry(win.x1-win.x0,win.y1-win.y0),
      new T.MeshBasicMaterial({map:sky}));
    glass.position.set((win.x0+win.x1)/2,(win.y0+win.y1)/2,-d/2-0.02);
    g.add(glass);
    var fm=mat('#2e2a26',0.7), fw=0.06;
    g.add(wallBox((win.x1-win.x0)+0.1,fw,0.10,(win.x0+win.x1)/2,win.y1,-d/2+0.01,fm));
    g.add(wallBox((win.x1-win.x0)+0.1,fw,0.10,(win.x0+win.x1)/2,win.y0,-d/2+0.01,fm));
    g.add(wallBox(fw,(win.y1-win.y0),0.10,win.x0,(win.y0+win.y1)/2,-d/2+0.01,fm));
    g.add(wallBox(fw,(win.y1-win.y0),0.10,win.x1,(win.y0+win.y1)/2,-d/2+0.01,fm));
    g.add(wallBox(0.045,(win.y1-win.y0),0.08,(win.x0+win.x1)/2+0.35,(win.y0+win.y1)/2,-d/2+0.01,fm));
    var pool=new T.Mesh(new T.PlaneGeometry(5.4,3.0),new T.MeshBasicMaterial({
      map:TX.contact,color:new T.Color('#ffb877'),transparent:true,opacity:0.16,depthWrite:false,blending:T.AdditiveBlending}));
    pool.rotation.x=-Math.PI/2; pool.position.set(0.5,0.012,-0.4); g.add(pool);
    g.add(wallBox((win.x1-win.x0)+0.2,0.05,0.24,(win.x0+win.x1)/2,win.y0-0.02,-d/2+0.06,mat('#3a332c',0.8)));
  } else {
    g.add(wallBox(w,ROOM.h,t,0,ROOM.h/2,-d/2-t/2,wallMat));
    ext.add(wallBox(w,ROOM.wallTop-ROOM.h,t,0,ROOM.h+(ROOM.wallTop-ROOM.h)/2,-d/2-t/2,wallMat));
  }
  g.add(wallBox(t,ROOM.h,d+0.32,-w/2-t/2,ROOM.h/2,0,wallMat));
  ext.add(wallBox(t,ROOM.wallTop-ROOM.h,d+0.32,-w/2-t/2,ROOM.h+(ROOM.wallTop-ROOM.h)/2,0,wallMat));

  g.add(wallBox(w,0.09,0.03,0,0.045,-d/2+0.015,dark));
  g.add(wallBox(0.03,0.09,d,-w/2+0.015,0.045,0,dark));
  /* low cornice line so the walls read as a real room without a ceiling */
  var beam=mat('#1b1815',0.95);
  g.add(wallBox(w,0.07,0.05,0,ROOM.h-0.05,-d/2+0.03,beam));
  g.add(wallBox(0.05,0.07,d,-w/2+0.03,ROOM.h-0.05,0,beam));
  return g;
}

/* ---------------- props ---------------- */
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

/* ---------------- workstation ---------------- */
var DESK={w:1.42,d:0.72,h:0.735};
function buildDesk(kind,accent,ms){
  var g=new T.Group();
  var wood=new T.MeshStandardMaterial({map:TX.wood,color:new T.Color('#c4a37c'),roughness:0.52,metalness:0.03});
  var top=new T.Mesh(geo('deskTop',function(){return new T.BoxGeometry(DESK.w,0.045,DESK.d);}),wood);
  top.position.y=DESK.h; top.castShadow=true; top.receiveShadow=true; g.add(top);
  var edge=new T.Mesh(geo('deskEdge',function(){return new T.BoxGeometry(DESK.w,0.02,DESK.d);}),mat('#2b1f16',0.6));
  edge.position.y=DESK.h-0.03; g.add(edge);
  var legMat=mat('#2a2724',0.6,0.15);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
    var l=new T.Mesh(geo('leg',function(){return new T.BoxGeometry(0.045,DESK.h-0.04,0.045);}),legMat);
    l.position.set(s[0]*(DESK.w/2-0.07),(DESK.h-0.04)/2,s[1]*(DESK.d/2-0.06));
    l.castShadow=true; g.add(l);
  });
  var rail=new T.Mesh(geo('rail',function(){return new T.BoxGeometry(DESK.w-0.18,0.06,0.03);}),legMat);
  rail.position.set(0,DESK.h-0.09,DESK.d/2-0.06); g.add(rail);
  /* keyboard */
  var kb=new T.Mesh(geo('kb',function(){return new T.BoxGeometry(0.34,0.016,0.115);}),mat('#23262a',0.55));
  kb.position.set(0,DESK.h+0.035,-0.185); kb.castShadow=true; g.add(kb);
  var kbt=new T.Mesh(geo('kbt',function(){return new T.PlaneGeometry(0.32,0.10);}),mat('#33383d',0.6));
  kbt.rotation.x=-Math.PI/2; kbt.position.set(0,DESK.h+0.044,-0.185); g.add(kbt);
  /* mouse */
  var mo=new T.Mesh(geo('mouse',function(){return new T.SphereGeometry(0.035,10,8);}),mat('#23262a',0.5));
  mo.scale.set(1,0.6,1.4); mo.position.set(0.24,DESK.h+0.045,-0.19); g.add(mo);
  /* monitor, pushed to one side and angled so it never hides the person */
  var mon=new T.Group();
  var mx=(ms||1)*0.33, myaw=-(ms||1)*0.46;
  mon.position.set(mx,0,0.20); mon.rotation.y=myaw;
  var standMat=mat('#1e2124',0.45,0.3);
  var post=new T.Mesh(geo('mpost',function(){return new T.CylinderGeometry(0.018,0.022,0.20,10);}),standMat);
  post.position.set(0,DESK.h+0.10,0.035); mon.add(post);
  var base=new T.Mesh(geo('mbase',function(){return new T.BoxGeometry(0.22,0.012,0.14);}),standMat);
  base.position.set(0,DESK.h+0.008,0.035); mon.add(base);
  var bez=new T.Mesh(geo('bez',function(){return new T.BoxGeometry(0.54,0.33,0.016);}),mat('#15181b',0.5,0.2));
  bez.position.set(0,DESK.h+0.40,0.025); bez.castShadow=true; mon.add(bez);
  var scr=new T.Mesh(geo('scr',function(){return new T.PlaneGeometry(0.50,0.29);}),
    new T.MeshBasicMaterial({map:screenTex(accent,kind)}));
  scr.position.set(0,DESK.h+0.40,0.0165); scr.rotation.y=Math.PI; mon.add(scr);
  var glow=new T.Mesh(geo('glow',function(){return new T.PlaneGeometry(1.4,0.95);}),
    new T.MeshBasicMaterial({map:TX.contact,color:new T.Color(accent),transparent:true,opacity:0.13,depthWrite:false,blending:T.AdditiveBlending}));
  glow.position.set(0,DESK.h+0.34,-0.10); glow.rotation.y=Math.PI; mon.add(glow);
  g.add(mon);
  /* desk props */
  var mug=new T.Mesh(geo('mug3',function(){return new T.CylinderGeometry(0.042,0.036,0.095,12);}),mat('#cfc7b8',0.55));
  mug.position.set(0.44,DESK.h+0.07,-0.02); mug.castShadow=true; g.add(mug);
  var handle=new T.Mesh(geo('mh',function(){return new T.TorusGeometry(0.026,0.008,6,10);}),mat('#cfc7b8',0.55));
  handle.position.set(0.485,DESK.h+0.07,-0.02); handle.rotation.y=Math.PI/2; g.add(handle);
  var p1=new T.Mesh(geo('paper',function(){return new T.BoxGeometry(0.21,0.004,0.29);}),mat('#d8d2c4',0.9));
  p1.position.set(-0.44,DESK.h+0.026,0.02); p1.rotation.y=0.12; g.add(p1);
  if(kind==='ui'||kind==='copy'){
    var tab=new T.Mesh(geo('tab',function(){return new T.BoxGeometry(0.20,0.008,0.26);}),mat('#12151a',0.4));
    tab.position.set(-0.30,DESK.h+0.03,-0.16); tab.rotation.y=-0.08; tab.castShadow=true; g.add(tab);
  }
  if(kind==='dev'){
    var key2=new T.Mesh(geo('kb2',function(){return new T.BoxGeometry(0.26,0.014,0.09);}),mat('#1c1f23',0.55));
    key2.position.set(-0.02,DESK.h+0.04,-0.09); g.add(key2);
  }
  return g;
}

function buildChair(){
  var g=new T.Group();
  var fab=new T.MeshStandardMaterial({map:null,color:new T.Color('#3a3f44'),roughness:0.94});
  var metal=mat('#23262a',0.45,0.5);
  var seat=new T.Mesh(geo('cseat',function(){return new T.BoxGeometry(0.44,0.06,0.42);}),fab);
  seat.position.set(0,0.45,-0.62); seat.castShadow=true; seat.receiveShadow=true; g.add(seat);
  var back=new T.Mesh(geo('cback',function(){return new T.BoxGeometry(0.42,0.46,0.055);}),fab);
  back.position.set(0,0.70,-0.845); back.rotation.x=-0.13; back.castShadow=true; g.add(back);
  var col=new T.Mesh(geo('ccol',function(){return new T.CylinderGeometry(0.028,0.028,0.32,8);}),metal);
  col.position.set(0,0.29,-0.62); g.add(col);
  for(var i=0;i<5;i++){
    var a=i*1.2566;
    var arm=new T.Mesh(geo('carm',function(){return new T.BoxGeometry(0.30,0.028,0.045);}),metal);
    arm.position.set(Math.cos(a)*0.15,0.075,-0.62+Math.sin(a)*0.15);
    arm.rotation.y=-a; g.add(arm);
    var w=new T.Mesh(geo('cwheel',function(){return new T.SphereGeometry(0.028,8,6);}),mat('#15181b',0.6));
    w.position.set(Math.cos(a)*0.29,0.03,-0.62+Math.sin(a)*0.29); g.add(w);
  }
  g.add(contact(0,0.004,-0.62,0.95,0.95,0.5));
  return g;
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
  var cloth=mat(e.shirt,0.95), sleeve=mat(shade(e.shirt,-0.13),0.95);
  var pants=mat(e.trousers||'#26282B',0.96);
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
  var head=new T.Mesh(geo('head',function(){return new T.SphereGeometry(0.098,16,13);}),skin);
  head.scale.set(1,1.16,1.03); head.position.set(0,0.088,0); head.castShadow=true; headG.add(head);
  /* jaw taper */
  var jaw=new T.Mesh(geo('jaw',function(){return new T.SphereGeometry(0.078,12,9);}),skin);
  jaw.scale.set(1,0.9,1.0); jaw.position.set(0,0.028,0.012); headG.add(jaw);
  /* ears */
  [-1,1].forEach(function(s){
    var ear=new T.Mesh(geo('ear',function(){return new T.SphereGeometry(0.019,7,6);}),skinD);
    ear.scale.set(0.6,1.1,0.9); ear.position.set(s*0.093,0.085,-0.004); headG.add(ear);
  });
  /* nose */
  var nose=new T.Mesh(geo('nose',function(){return new T.ConeGeometry(0.017,0.036,7);}),skinD);
  nose.rotation.x=Math.PI/2; nose.position.set(0,0.075,0.095); headG.add(nose);
  /* eyes: tiny, dark, correct scale */
  [-1,1].forEach(function(s){
    var eye=new T.Mesh(geo('eye',function(){return new T.SphereGeometry(0.0105,8,6);}),dark);
    eye.scale.set(1,0.8,0.7); eye.position.set(s*0.036,0.096,0.083); headG.add(eye);
  });
  /* brow shadow */
  var brow=new T.Mesh(geo('brow',function(){return new T.BoxGeometry(0.075,0.008,0.012);}),mat(shade(e.skin,-0.22),0.8));
  brow.position.set(0,0.112,0.086); headG.add(brow);

  /* hair / hijab */
  if(e.hijab){
    var hij=new T.Mesh(geo('hijab',function(){
      return new T.SphereGeometry(0.114,16,12,Math.PI*0.80,Math.PI*1.40,0,Math.PI*0.94);
    }),mat(e.hijab,0.9));
    hij.scale.set(1,1.05,1.02); hij.position.set(0,0.086,0); hij.castShadow=true; headG.add(hij);
    var drape=new T.Mesh(geo('drape',function(){return new T.CylinderGeometry(0.105,0.155,0.20,14,1,true);}),mat(e.hijab,0.9));
    drape.position.set(0,-0.055,-0.012); headG.add(drape);
  } else {
    var capT=0.60, capR=0.103;
    var cap=new T.Mesh(geo('haircap'+e.style,function(){return new T.SphereGeometry(capR,14,11,0,6.283,0,Math.PI*capT);}),hairM);
    cap.scale.set(1.02,1.12,1.05); cap.position.set(0,0.088,-0.004); cap.castShadow=true; headG.add(cap);
    if(e.style==='bun'){
      var bun=new T.Mesh(geo('bun',function(){return new T.SphereGeometry(0.048,10,8);}),hairM);
      bun.position.set(0,0.115,-0.098); headG.add(bun);
    } else if(e.style==='curly'){
      var R2=rnd(9);
      for(var i=0;i<7;i++){
        var c=new T.Mesh(geo('curl',function(){return new T.SphereGeometry(0.036,8,6);}),hairM);
        var a2=(i/7)*6.283;
        c.position.set(Math.cos(a2)*0.072,0.10+Math.sin(a2*2)*0.03,-0.02+Math.sin(a2)*0.055);
        headG.add(c);
      }
    } else if(e.style==='buzz'){
      cap.scale.set(0.99,1.02,1.0); cap.position.y=0.096;
    }
    if(e.beard){
      var bd=new T.Mesh(geo('beard',function(){return new T.SphereGeometry(0.082,12,9);}),hairM);
      bd.scale.set(0.94,0.9,0.9); bd.position.set(0,0.016,0.012); headG.add(bd);
      var mouth=new T.Mesh(geo('mouth',function(){return new T.BoxGeometry(0.030,0.006,0.008);}),mat('#2a1a16',0.7));
      mouth.position.set(0,0.040,0.078); headG.add(mouth);
    } else {
      var mouth2=new T.Mesh(geo('mouth2',function(){return new T.BoxGeometry(0.026,0.005,0.008);}),mat('#5a3630',0.7));
      mouth2.position.set(0,0.040,0.080); headG.add(mouth2);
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
    var upper=capsuleMesh(0.048,0.29,sleeve);
    var fore=capsuleMesh(0.040,0.27,sleeve);
    var hand=new T.Mesh(geo('hand',function(){return new T.BoxGeometry(0.072,0.030,0.135);}),skin);
    hand.castShadow=true;
    var thumb=new T.Mesh(geo('thumb',function(){return new T.CapsuleGeometry(0.011,0.05,2,6);}),skin);
    hips.add(upper); hips.add(fore); hips.add(hand); hips.add(thumb);
    var sh=new T.Mesh(geo('shoulder',function(){return new T.SphereGeometry(0.058,10,8);}),sleeve);
    sh.position.copy(S); sh.castShadow=true; hips.add(sh);
    arms.push({side:side,S:S,upper:upper,fore:fore,hand:hand,thumb:thumb,
               H:new T.Vector3(side*0.115,0.30,0.42),H0:new T.Vector3(side*0.115,0.30,0.42)});
  });

  /* legs */
  [-1,1].forEach(function(side){
    var hip=new T.Vector3(side*0.085,-0.02,0.02);
    var knee=new T.Vector3(side*0.098,-0.055,0.40);
    var ankle=new T.Vector3(side*0.10,-0.365,0.34);
    var thigh=capsuleMesh(0.062,0.44,pants); placeSeg(thigh,hip,knee,0.062);
    var shin=capsuleMesh(0.050,0.36,pants); placeSeg(shin,knee,ankle,0.050);
    var foot=new T.Mesh(geo('foot',function(){return new T.BoxGeometry(0.09,0.055,0.22);}),mat('#1b1e22',0.9));
    foot.position.set(side*0.10,-0.425,0.42); foot.castShadow=true;
    hips.add(thigh); hips.add(shin); hips.add(foot);
  });

  /* per-person animation state */
  var P={g:g,hips:hips,headG:headG,arms:arms,
         phase:Math.random()*6.28, mode:'type', modeT:0, nextAct:3+Math.random()*12,
         headYaw:0, headYawT:0, lean:0, leanT:0};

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
    P.arms.forEach(function(A,i){
      var H=A.H0.clone();
      var ph=P.phase+i*1.7;
      H.y += Math.sin(t*typ+ph)*amp;
      H.z += Math.cos(t*typ*0.7+ph)*amp*0.5;
      if(P.mode==='sip' && A.side>0){
        var k=Math.min(1,P.modeT/0.7)*Math.min(1,Math.max(0,(3.2-P.modeT)/0.7));
        H.lerp(new T.Vector3(0.075,0.66,0.16),k);
      }
      if(P.mode==='lean'){
        var k2=Math.min(1,P.modeT/0.8)*Math.min(1,Math.max(0,(2.6-P.modeT)/0.8));
        H.y+=0.06*k2; H.z-=0.10*k2;
      }
      A.H.copy(H);
      var E=ikElbow(A.S,A.H,0.27,0.25,new T.Vector3(A.side*1,-0.45,-0.25));
      placeSeg(A.upper,A.S,E,0.048);
      placeSeg(A.fore,E,A.H,0.040);
      A.hand.position.copy(A.H).add(new T.Vector3(0,0.012,0.045));
      A.hand.rotation.set(-0.12,0,0);
      A.thumb.position.copy(A.H).add(new T.Vector3(-A.side*0.038,0.012,0.06));
      A.thumb.rotation.set(0.4,0,-A.side*0.5);
    });
    /* head */
    var yawT = fast? Math.sin(t*0.35+P.phase)*0.10 : Math.sin(t*0.33+P.phase)*0.30+Math.sin(t*0.11+P.phase*2)*0.12;
    if(P.mode==='look') yawT*=1.7;
    P.headYaw += (yawT-P.headYaw)*Math.min(1,dt*3.2);
    var nod = Math.sin(t*1.1+P.phase)*0.02;
    P.headG.rotation.y=P.headYaw;
    P.headG.rotation.x=nod + (P.mode==='lean'?-0.10:0);
    /* torso lean */
    var leanT = P.mode==='lean'? -0.10 : 0;
    P.lean += (leanT-P.lean)*Math.min(1,dt*2.4);
    P.hips.rotation.x=P.lean;
    P.hips.position.y=hipY+Math.sin(t*0.9+P.phase)*0.0022;
  };
  return P;
}

/* ---------------- room assembly ---------------- */
function rug(kind){
  var c=kind==='a'?'#211d19':'#1d2327';
  var m=new T.Mesh(new T.PlaneGeometry(4.6,2.2),new T.MeshStandardMaterial({color:c,roughness:0.98}));
  m.rotation.x=-Math.PI/2; m.position.set(0,0.008,-0.2); m.receiveShadow=true;
  var g=new T.Group(); g.add(m);
  var b=new T.Mesh(new T.PlaneGeometry(4.4,2.0),new T.MeshStandardMaterial({color:kind==='a'?'#2b241e':'#232b31',roughness:0.98}));
  b.rotation.x=-Math.PI/2; b.position.set(0,0.009,-0.2); g.add(b);
  return g;
}

function buildRoom(roomId){
  var g=new T.Group();
  var shell=buildShell(roomId);
  g.add(shell);
  if(shell.userData&&shell.userData.wallExt) g.userData.wallExt=shell.userData.wallExt;
  g.add(rug(roomId));
  if(roomId==='a'){
    g.add(whiteboard());
    g.add(counter());
    g.add(plant(-3.35,-2.35,1.05));
    g.add(plant(3.5,1.9,0.9));
    g.add(pendant(-2.0,0.0));
    g.add(pendant(1.6,0.0));
  } else {
    g.add(bookshelf(-3.55,0.6,Math.PI/2));
    g.add(prints());
    g.add(floorLamp(-3.05,2.0));
    g.add(plant(3.45,-2.3,1.0));
    g.add(plant(-3.3,2.4,0.85));
    g.add(pendant(0.4,0.0));
  }

  var stations={};
  LAYOUT[roomId].forEach(function(d){
    var e=st.byId[d.id];
    if(!e) return;
    var grp=new T.Group();
    grp.position.set(d.x,0,d.z);
    grp.rotation.y = (d.f<0 ? Math.PI : 0) + (d.yaw||0);
    var accent = d.kind==='ui'?'#e8a45f': d.kind==='dev'?'#7fa9a0': d.kind==='copy'?'#c8a9b6':'#e8a45f';
    var desk=buildDesk(d.kind,accent,d.ms||1);
    var chair=buildChair();
    grp.add(desk); grp.add(chair);
    var P=buildPerson(e);
    P.g.position.set(0,0,-0.62);
    grp.add(P.g);
    var ledMat=new T.MeshBasicMaterial({color:new T.Color('#3a3f45')});
    var led=new T.Mesh(geo('led',function(){return new T.SphereGeometry(0.016,8,6);}),ledMat);
    led.position.set(-0.64,DESK.h+0.028,0.24); grp.add(led);
    grp.add(contact(0,0.005,0,1.9,1.3,0.38));
    g.add(grp);
    var yaw=grp.rotation.y, px=d.x-0.62*Math.sin(yaw), pz=d.z-0.62*Math.cos(yaw);
    stations[d.id]={group:grp,person:P,led:ledMat,glow:null,desk:d,room:roomId,px:px,pz:pz,
                    anchor:new T.Vector3(px,1.16,pz)};
  });
  st.stations[roomId]=stations;
  return g;
}

/* ---------------- lights ---------------- */
function addLights(roomId,g){
  var hemi=new T.HemisphereLight(roomId==='a'?'#ffd9b0':'#cfdcea',roomId==='a'?'#1a1512':'#141820',
    roomId==='a'?0.62:0.66);
  g.add(hemi);
  var key=new T.DirectionalLight(roomId==='a'?'#ffc489':'#c3d6ea', roomId==='a'?2.05:1.5);
  key.position.set(roomId==='a'?1.6:-4.2, roomId==='a'?4.2:4.6, roomId==='a'?-6.5:-3.2);
  key.target.position.set(0,0.6,0.4);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.near=1; key.shadow.camera.far=22;
  key.shadow.camera.left=-6; key.shadow.camera.right=6;
  key.shadow.camera.top=6; key.shadow.camera.bottom=-6;
  key.shadow.bias=-0.0009; key.shadow.normalBias=0.022;
  g.add(key); g.add(key.target);
  var fill=new T.DirectionalLight(roomId==='a'?'#8fa6c4':'#7d92ad',0.38);
  fill.position.set(4.5,2.6,5.5); g.add(fill);
  var rim=new T.DirectionalLight(roomId==='a'?'#ffd7a8':'#a8c4dd',0.22);
  rim.position.set(-3.5,3.2,4.0); g.add(rim);
  var over=new T.DirectionalLight(roomId==='a'?'#ffe0bc':'#dbe6f2',0);
  over.position.set(0.8,9,2.6); over.target.position.set(0,0,0);
  g.add(over); g.add(over.target); g.userData.over=over;
  if(roomId==='b'){
    var lamp=new T.PointLight('#cfe0ff',3.2,6.5,2);
    lamp.position.set(-3.05,1.72,2.0); g.add(lamp);
  }
  return g;
}

/* ---------------- proxies ---------------- */
function buildProxies(){
  var ui=document.createElement('div'); ui.className='scene3d-ui';
  st.host.appendChild(ui);
  st.uiLayer=ui;
  st.proxies={};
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
    d.addEventListener('click',function(){ enter(id); });
    d.addEventListener('keydown',function(ev){
      if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); enter(id); }
    });
    ui.appendChild(d);
    st.proxies[id]=d;
  });
}

/* tap a desk: the lens walks into that desk and the sheet opens on top of it */
function enter(id){
  if(!st.stations[st.room]||!st.stations[st.room][id]) return;
  st.closeup=id;
  fitCamera(true);
  showBack(true);
  setTimeout(function(){ st.host.dispatchEvent(new CustomEvent('pick',{detail:id,bubbles:true})); }, 220);
}
/* a chip that takes the lens back out to the whole room */
function showBack(on){
  var room=st.host&&st.host.parentNode; if(!room) return;
  var b=room.querySelector('.r3d-back');
  if(!b){
    b=document.createElement('button'); b.type='button'; b.className='r3d-back';
    b.innerHTML='↩ رجوع للغرفة';
    b.addEventListener('click',function(){ st.closeup=null; fitCamera(true); showBack(false); });
    room.appendChild(b);
  }
  b.classList.toggle('on',!!on);
}

/* short status under each name: what this person is doing right now */
function paintLabels(){
  var team=(window.Office&&window.Office.state&&window.Office.state.team)||{};
  ORDER.forEach(function(id){
    var d=st.proxies[id]; if(!d) return;
    var el=d.querySelector('.st'); if(!el) return;
    var t=team[id]||{}, m=st.states[id]||{};
    var txt='';
    if(t.status==='working'&&t.task&&t.task.title) txt=t.task.title;
    else if(m.noKey) txt='محتاج مفتاح';
    else if(t.status==='done') txt='خلّص';
    txt=String(txt).replace(/\s+/g,' ').trim();
    if(txt.length>26) txt=txt.slice(0,25)+'…';
    if(el.textContent!==txt) el.textContent=txt;
    d.classList.toggle('hasst',!!txt);
  });
}

var _v3=null;
function updateProxies(){
  if(!st.uiLayer||!_v3) return;
  var w=st.host.clientWidth||1, h=st.host.clientHeight||1;
  for(var i=0;i<ORDER.length;i++){
    var id=ORDER[i], d=st.proxies[id]; if(!d) continue;
    var s=st.stations[st.room] && st.stations[st.room][id];
    if(!s){ d.style.display='none'; continue; }
    d.style.display='block';
    _v3.copy(s.anchor).project(camera);
    var x=(_v3.x*0.5+0.5)*w, y=(-_v3.y*0.5+0.5)*h;
    d.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';
  }
}

/* ---------------- state ---------------- */
function paintStates(){
  ['a','b'].forEach(function(r){
    var ss=st.stations[r]; if(!ss) return;
    Object.keys(ss).forEach(function(id){
      var s=ss[id], m=st.states[id]||{}, status=m.status||'idle';
      var col = status==='working'?'#e8a45f': status==='done'?'#8cc6a2': m.noKey?'#5a4a38':'#3a3f45';
      s.led.color.set(col);
      s.status=status;
      var d=st.proxies[id];
      if(d){
        d.classList.toggle('working',status==='working');
        d.classList.toggle('done',status==='done');
        d.classList.toggle('nokey',!!m.noKey);
      }
    });
  });
}
function setView(v){
  st.view=(v==='top'?'top':'angle');
  if(st.closeup){ st.closeup=null; showBack(false); }
  applyViewLight();
  if(st.ready){ fitCamera(true); paintLabels(); }
}
function applyViewLight(){
  ['a','b'].forEach(function(r){
    var g=st.groups[r]; if(!g||!g.userData) return;
    if(g.userData.over) g.userData.over.intensity=(st.view==='top'?1.9:0);
    if(g.userData.wallExt) g.userData.wallExt.visible=(st.view!=='top');
  });
}
function paintRoom(){
  ['a','b'].forEach(function(r){
    if(st.groups[r]) st.groups[r].visible=(r===st.room);
  });
  if(st.scene){
    var bg = st.room==='a' ? new T.Color('#0d0b09') : new T.Color('#0b0f13');
    st.scene.background=bg;
    st.scene.fog=null;
  }
  if(st.host) st.host.dataset.room3d=st.room;
  if(st.camera) fitCamera();
  applyViewLight();
  paintStates(); paintLabels();
}

/* ---------------- camera ---------------- */
var CAM_DIR=null, CAM_TARGET=null, CAM_BASE=null, CAM_LOOK=null;
function easeIO(k){ return k<0.5 ? 2*k*k : 1-Math.pow(-2*k+2,2)/2; }

/* the shot we want: a direction, a target and the box that must stay in frame */
function camSpec(){
  var spec={dir:new T.Vector3(0.26,0.56,0.79),target:new T.Vector3(0,0.85,0.10),
            bmin:new T.Vector3(-3.50,0.00,-2.70),bmax:new T.Vector3(3.50,1.90,1.95)};
  var stn=st.closeup&&st.stations[st.room]&&st.stations[st.room][st.closeup];
  if(stn){
    spec.dir.set(0.18,0.46,0.87);
    spec.target.set(stn.px,0.95,stn.pz);
    spec.bmin.set(stn.px-0.46,0.34,stn.pz-0.46);
    spec.bmax.set(stn.px+0.46,1.40,stn.pz+0.46);
  } else if(st.view==='top'){
    spec.dir.set(0.0,0.985,0.17);
    spec.target.set(0,0.20,-0.10);
    spec.bmin.set(-3.15,0.00,-2.60);
    spec.bmax.set(3.15,0.30,2.80);
  }
  spec.dir.normalize();
  return spec;
}

/* fit the box, then shift the target until the box sits centred in the frame */
function solveCam(spec){
  var cam=st.camera, w=st.host.clientWidth||390, h=st.host.clientHeight||470;
  cam.aspect=w/Math.max(1,h); cam.updateProjectionMatrix();
  var tanV=Math.tan(cam.fov*Math.PI/360), tanH=tanV*cam.aspect;
  var target=spec.target.clone();
  var corners=[], i;
  for(i=0;i<8;i++) corners.push(new T.Vector3(i&1?spec.bmax.x:spec.bmin.x,
                                               i&2?spec.bmax.y:spec.bmin.y,
                                               i&4?spec.bmax.z:spec.bmin.z));
  var d=10;
  for(var pass=0;pass<4;pass++){
    var lo=2.0, hi=60, best=hi;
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

/* move the lens; animate=true glides there instead of cutting */
function fitCamera(animate){
  if(!st.camera) return;
  if(!CAM_DIR){ CAM_DIR=new T.Vector3(); CAM_TARGET=new T.Vector3(); CAM_BASE=new T.Vector3(); CAM_LOOK=new T.Vector3(); }
  var spec=camSpec();
  var sol=solveCam(spec);
  if(animate){
    st.anim={fp:st.camera.position.clone(),ft:(CAM_LOOK||CAM_TARGET).clone(),
             tp:sol.pos.clone(),tt:sol.target.clone(),t:0,dur:0.62};
  } else {
    st.anim=null;
  }
  CAM_BASE.copy(sol.pos); CAM_TARGET.copy(sol.target); CAM_LOOK.copy(sol.target);
  if(!animate){ st.camera.position.copy(sol.pos); st.camera.lookAt(sol.target); st.camera.updateMatrixWorld(true); }
}

/* ---------------- mount ---------------- */
function mountNow(host,castData){
  st.host=host; st.cast=castData||[]; st.byId={};
  (st.cast||[]).forEach(function(e){ st.byId[e.id]=e; });

  initTex();
  st.scene=new T.Scene();
  st.scene.background=new T.Color('#0d0b09');

  var w=host.clientWidth||390, h=host.clientHeight||470;
  st.camera=new T.PerspectiveCamera(38,w/Math.max(1,h),0.1,80);
  camera=st.camera;

  st.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
  st.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  st.renderer.setSize(w,h,false);
  st.renderer.shadowMap.enabled=true;
  st.renderer.shadowMap.type=T.PCFSoftShadowMap;
  st.renderer.toneMapping=T.ACESFilmicToneMapping;
  st.renderer.toneMappingExposure=1.06;
  st.renderer.outputColorSpace=T.SRGBColorSpace;
  var cv=st.renderer.domElement;
  cv.className='scene3d-canvas';
  cv.setAttribute('aria-hidden','true');
  host.appendChild(cv);

  _v3=new T.Vector3();

  ['a','b'].forEach(function(r){
    var g=buildRoom(r);
    addLights(r,g);
    g.visible=(r===st.room);
    st.scene.add(g);
    st.groups[r]=g;
  });

  /* tiny props do not need to cast shadows: keeps the shadow pass cheap */
  var bb=new T.Box3(), sz=new T.Vector3();
  st.scene.traverse(function(o){
    if(!o.isMesh||!o.castShadow) return;
    bb.setFromObject(o); bb.getSize(sz);
    if(Math.max(sz.x,sz.y,sz.z)<0.13) o.castShadow=false;
  });
  buildProxies();
  fitCamera();
  paintStates();

  /* overlays: vignette + grain */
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

  if(window.ResizeObserver){
    st.ro=new ResizeObserver(function(){ resize(); });
    st.ro.observe(host);
  } else {
    window.addEventListener('resize',resize);
  }
  window.addEventListener('orientationchange',resize);
  document.addEventListener('visibilitychange',function(){
    st.hidden=document.hidden;
    if(!st.hidden){ st.last=0; }
  });

  var q=(location.search||'');
  var mR=/[?&]room=([ab])/.exec(q); if(mR) st.room=mR[1];
  var mC=/[?&]close=([a-z]+)/.exec(q); if(mC) st.closeup=mC[1];
  var mQ=/[?&]q=full/.exec(q);
  if(st.room!=='a'){ var btn=document.querySelector('.rbtn[data-room="'+st.room+'"]'); if(btn) btn.click(); }
  st.last=0; st.frames=0; st.acc=0; st.quality=1;
  if(mQ) st.quality=9;  /* ?q=full pins full quality, for stills and benchmarks */
  if(st.raf) cancelAnimationFrame(st.raf);
  st.raf=requestAnimationFrame(frame);
  window.dispatchEvent(new Event('office:state'));
}

function resize(){
  if(!st.renderer||!st.camera) return;
  var w=st.host.clientWidth||390, h=st.host.clientHeight||470;
  st.renderer.setSize(w,h,false);
  st.camera.aspect=w/Math.max(1,h);
  st.camera.updateProjectionMatrix();
  fitCamera();
}

/* ---------------- loop ---------------- */
function frame(now){
  st.raf=requestAnimationFrame(frame);
  if(st.hidden) return;
  var t=now/1000;
  var dt=st.last?Math.min(0.06,(now-st.last)/1000):0.016;
  st.last=now;

  var ss=st.stations[st.room]||{};
  for(var id in ss){
    if(!ss.hasOwnProperty(id)) continue;
    ss[id].person.update(t,dt,ss[id].status);
  }

  if(st.anim){
    var A=st.anim; A.t+=dt;
    var k=easeIO(Math.min(1,A.t/A.dur));
    st.camera.position.lerpVectors(A.fp,A.tp,k);
    CAM_LOOK.lerpVectors(A.ft,A.tt,k);
    st.camera.lookAt(CAM_LOOK);
    if(k>=1){ st.anim=null; CAM_LOOK.copy(CAM_TARGET); }
  } else {
    var amp=st.view==='top'?0.012:1;
    st.camera.position.copy(CAM_BASE);
    st.camera.position.x+=Math.sin(t*0.11)*0.055*amp;
    st.camera.position.y+=Math.sin(t*0.07+1.2)*0.032*amp;
    st.camera.lookAt(CAM_TARGET);
  }
  st.camera.updateMatrixWorld();
  st.labelT+=dt;
  if(st.labelT>0.4){ st.labelT=0; paintLabels(); }

  st.renderer.render(st.scene,st.camera);
  updateProxies();

  /* adaptive quality: drop resolution, then shadows, if a phone is struggling */
  st.frames++; st.acc+=dt;
  if(st.frames===120){
    var avg=st.acc/st.frames*1000;
    st.fpsAvg=1000/avg;
    if(avg>22&&st.quality===1){
      st.quality=2; st.renderer.setPixelRatio(1);
      resize();
    } else if(avg>30&&st.quality===2){
      st.quality=3; st.renderer.shadowMap.enabled=false;
      st.scene.traverse(function(o){ if(o.material) o.material.needsUpdate=true; });
    }
    st.frames=0; st.acc=0;
  }
}

/* ---------------- boot ---------------- */
function boot(){
  if(st.ready||st.loading) return;
  st.loading=true;
  import(THREE_URL).then(function(M){
    T=M; st.ready=true;
    try{ if(st.pending) mountNow(st.pending.host,st.pending.cast); }
    catch(err){ if(window.console) console.error('3D mount failed',err&&err.stack||err); }
  }).catch(function(err){
    if(window.console) console.warn('3D scene unavailable, falling back to the SVG office',err);
    window.Scene=SceneSVG;
    if(SceneSVG&&st.pending) SceneSVG.mount(st.pending.host,st.pending.cast);
  });
}

var Scene3D={
  mount:function(host,cast){ st.pending={host:host,cast:cast}; boot(); },
  setStates:function(m){ st.states=m||{}; if(st.ready) paintStates(); },
  setRoom:function(r){ st.room=(r==='b'?'b':'a'); if(st.ready) paintRoom(); },
  walk:function(){},
  closeup:function(id){ st.closeup=id||null; if(st.ready) fitCamera(true); },
  view:function(v){ setView(v); },
  bench:function(px){ if(!st.renderer) return false;
    var w=st.host.clientWidth||390,h=st.host.clientHeight||470;
    st.renderer.setSize(px||w,px||h,false); st.quality=9; st.frames=0; st.acc=0; return true; },
  POS:POS, COFFEE:COFFEE, ORDER:ORDER,
  debug:function(){ return {ready:st.ready,quality:st.quality,fps:st.fpsAvg||null,
    info:st.renderer?st.renderer.info.render:null,
    host:st.host?[st.host.clientWidth,st.host.clientHeight]:null,
    cam:CAM_BASE?[+CAM_BASE.x.toFixed(2),+CAM_BASE.y.toFixed(2),+CAM_BASE.z.toFixed(2)]:null,
    dist:CAM_BASE&&CAM_TARGET?+CAM_BASE.distanceTo(CAM_TARGET).toFixed(2):null}; }
};

if(hasWebGL()){
  window.Scene=Scene3D;
  window.Scene3D=Scene3D;
}
})();
