/* ZORG OS — office runtime: stations, furniture, cast, walkers, ambient loop */
(function(){
'use strict';
const B=window.SceneBuild;
const {box,P,iso,flat,plant,seated,standing,armsSeated}=B;

/* where each role sits (tile coords) */
const POS={
  /* room a — الاستوديو */
  pm:  {x:-1.55,y:-1.15,kind:'pm'},
  ui:  {x: 0.00,y:-1.60,kind:'ui'},
  copy:{x: 1.58,y:-1.15,kind:'copy'},
  dev: {x:-1.00,y: 0.95,kind:'dev'},
  mkt: {x: 1.15,y: 1.20,kind:'mkt'},
  /* room b — المحتوى */
  social: {x:-1.55,y:-1.15,kind:'copy'},
  replies:{x: 0.00,y:-1.60,kind:'pm'},
  images: {x: 1.58,y:-1.15,kind:'ui'},
  video:  {x:-1.60,y: 1.00,kind:'copy'},
  auto:   {x: 0.15,y: 1.25,kind:'dev'},
  web:    {x: 1.90,y: 0.95,kind:'dev'}
};
const ORDER=['pm','ui','copy','dev','mkt','social','replies','images','video','auto','web'];
const COFFEE={x:1.74,y:-1.80};

let cast=[], stations={}, svg=null, walkLayer=null, states={}, raf=null, nextWalk=0, currentRoom='a';

/* ---------- furniture (local coordinates: 0,0 = the desk spot) ---------- */
const TW=44, TH=22;
const LP=(x,y,z)=>{ z=z||0; return ((x-y)*TW).toFixed(1)+','+((x+y)*TH-z).toFixed(1); };
function lbox(cx,cy,w,d,h,o,z0){
  o=o||{}; z0=z0||0;
  const zt=z0+h;
  const x0=cx-w/2, x1=cx+w/2, y0=cy-d/2, y1=cy+d/2;
  const top=[LP(x0,y0,zt),LP(x1,y0,zt),LP(x1,y1,zt),LP(x0,y1,zt)].join(' ');
  const left=[LP(x0,y1,zt),LP(x1,y1,zt),LP(x1,y1,z0),LP(x0,y1,z0)].join(' ');
  const right=[LP(x1,y0,zt),LP(x1,y1,zt),LP(x1,y1,z0),LP(x1,y0,z0)].join(' ');
  const st=o.stroke?' stroke="'+o.stroke+'" stroke-width="'+(o.sw||0.7)+'"':'';
  return '<polygon points="'+left+'" fill="'+(o.left||'#1D1E1B')+'"'+st+'/>'+
         '<polygon points="'+right+'" fill="'+(o.right||'#26251F')+'"'+st+'/>'+
         '<polygon points="'+top+'" fill="'+(o.top||'#302E27')+'"'+st+'/>';
}
function lflat(cx,cy,w,d,fill,extra,z){
  z=z||0;
  const x0=cx-w/2, x1=cx+w/2, y0=cy-d/2, y1=cy+d/2;
  return '<polygon points="'+[LP(x0,y0,z),LP(x1,y0,z),LP(x1,y1,z),LP(x0,y1,z)].join(' ')+'" fill="'+fill+'" '+(extra||'')+'/>';
}
const WOOD={top:'#4E3D2B',left:'#241C15',right:'#342818',stroke:'rgba(255,225,190,.10)'};

function chair(){
  return lbox(0,0.02,0.42,0.38,26,{top:'#3A3E42',left:'#191D20',right:'#23272B',stroke:'rgba(255,255,255,.08)'})+
         lbox(0,-0.20,0.42,0.06,13,{top:'#464B50',left:'#1E2225',right:'#282D31',stroke:'rgba(255,255,255,.08)'},26);
}
function monitor(cx,w,h,z0,glow){
  const th=0.05, y=-0.17, x0=cx-w/2, x1=cx+w/2;
  const face=[LP(x0,y,h+z0),LP(x1,y,h+z0),LP(x1,y,z0),LP(x0,y,z0)].join(' ');
  const topf=[LP(x0,y-th,h+z0),LP(x1,y-th,h+z0),LP(x1,y,h+z0),LP(x0,y,h+z0)].join(' ');
  const side=[LP(x1,y-th,h+z0),LP(x1,y,h+z0),LP(x1,y,z0),LP(x1,y-th,z0)].join(' ');
  const i=0.03;
  const scr=[LP(x0+i,y-0.012,h+z0-1.8),LP(x1-i,y-0.012,h+z0-1.8),LP(x1-i,y-0.012,z0+1.6),LP(x0+i,y-0.012,z0+1.6)].join(' ');
  const mid=h+z0/2-1;
  let s='<g class="mon">';
  s+='<polygon points="'+face+'" fill="#0A0C0E" stroke="rgba(255,255,255,.13)" stroke-width=".7"/>';
  s+='<polygon points="'+topf+'" fill="#20242A"/>';
  s+='<polygon points="'+side+'" fill="#15181B"/>';
  s+='<polygon points="'+scr+'" fill="'+glow+'" opacity=".42" class="scr"/>';
  s+='<polygon points="'+[LP(x0+i+0.02,y-0.02,h+z0-2.6),LP(x0+i+0.10,y-0.02,h+z0-2.6),LP(x0+i+0.10,y-0.02,h+z0-3.4),LP(x0+i+0.02,y-0.02,h+z0-3.4)].join(' ')+'" fill="rgba(255,255,255,.22)"/>';
  s+='<polygon points="'+[LP(x0+i+0.02,y-0.02,mid),LP(x1-i-0.04,y-0.02,mid),LP(x1-i-0.04,y-0.02,mid-0.7),LP(x0+i+0.02,y-0.02,mid-0.7)].join(' ')+'" fill="rgba(255,255,255,.13)"/>';
  s+='<polygon points="'+[LP(cx-0.04,y+0.03,z0+2.8),LP(cx+0.04,y+0.03,z0+2.8),LP(cx+0.04,y+0.03,z0),LP(cx-0.04,y+0.03,z0)].join(' ')+'" fill="#1A1E22"/>';
  s+='<polygon points="'+[LP(cx-0.09,y+0.07,z0+1.3),LP(cx+0.09,y+0.07,z0+1.3),LP(cx+0.09,y+0.07,z0),LP(cx-0.09,y+0.07,z0)].join(' ')+'" fill="#23272C"/>';
  return s+'</g>';
}
function keyboard(){ return lbox(0,0.12,0.30,0.10,1.6,{top:'#2E3338',left:'#181C1F',right:'#202428',stroke:'rgba(255,255,255,.08)'},30); }
function mug(cx,cy){
  const a=LP(cx,cy,33).split(',');
  return '<g transform="translate('+a[0]+','+a[1]+')"><ellipse rx="3.4" ry="1.7" fill="#2A2E32"/><rect x="-3.4" y="-5" width="6.8" height="5" rx="1.6" fill="#3C4248"/><ellipse cy="-5" rx="3.4" ry="1.6" fill="#4E555C"/><ellipse cy="-5" rx="2.3" ry="1" fill="#241A12"/></g>';
}
function papers(cx,cy){ return lflat(cx,cy,0.22,0.15,'#CFC2AC','',30.4)+lflat(cx+0.01,cy-0.02,0.16,0.07,'#9C968A','',30.6); }
function tablet(cx,cy){ return lbox(cx,cy,0.22,0.15,1.2,{top:'#101214',left:'#0A0C0E',right:'#0C0E10',stroke:'rgba(255,255,255,.10)'},30); }

function desk(kind){
  let s='';
  s+='<ellipse cx="2" cy="6" rx="50" ry="13" fill="url(#shadow)" opacity=".85"/>';
  s+='<ellipse cx="1" cy="3" rx="30" ry="7" fill="rgba(0,0,0,.5)" filter="url(#b3)"/>';
  s+=lbox(0,0,0.86,0.48,30,WOOD);
  s+='<polygon points="'+[LP(-0.43,-0.24,30.05),LP(0.43,-0.24,30.05),LP(0.43,0.24,30.05),LP(-0.43,0.24,30.05)].join(' ')+'" fill="url(#woodTop)"/>';
  for(let i=-1;i<=1;i++){
    s+='<polyline points="'+[LP(-0.40,i*0.13+0.02,30.1),LP(0.40,i*0.13+0.02,30.1)].join(' ')+'" fill="none" stroke="rgba(0,0,0,.16)" stroke-width=".5"/>';
  }
  s+='<polyline points="'+[LP(-0.43,0.24,30.06),LP(0.43,0.24,30.06)].join(' ')+'" fill="none" stroke="rgba(255,220,180,.18)" stroke-width=".7"/>';
  s+='<polygon points="'+[LP(-0.43,0.24,30),LP(0.43,0.24,30),LP(0.43,0.24,29.1),LP(-0.43,0.24,29.1)].join(' ')+'" fill="rgba(255,228,190,.14)"/>';
  s+='<polygon points="'+[LP(-0.28,0.245,20),LP(0.28,0.245,20),LP(0.28,0.245,18.6),LP(-0.28,0.245,18.6)].join(' ')+'" fill="rgba(0,0,0,.30)"/>';
  s+=keyboard();
  if(kind==='ui'){
    s+=monitor(0.17,0.26,14,30,'#E8A45F')+tablet(-0.24,0.02)+mug(-0.32,0.14);
  } else if(kind==='dev'){
    s+=monitor(0.17,0.26,13,30,'#7FA9A0')+papers(-0.24,0.02)+mug(0.32,0.15);
  } else if(kind==='copy'){
    s+=monitor(-0.17,0.26,12,30,'#C8A9B6')+papers(0.22,0.04)+mug(0.32,0.15);
  } else if(kind==='pm'){
    s+=monitor(0.17,0.26,13,30,'#E8A45F')+papers(-0.22,0.02)+mug(0.33,0.15);
  } else {
    s+=monitor(-0.17,0.26,13,30,'#E8A45F')+papers(0.22,0.04)+mug(0.33,0.16);
  }
  return s;
}

function wallBoard(){
  return '<g><polygon points="'+[P(-2,-1.98,152),P(-2,-0.98,152),P(-2,-0.98,104),P(-2,-1.98,104)].join(' ')+'" fill="#252B27" stroke="rgba(255,255,255,.10)" stroke-width="1"/>'+
    '<polygon points="'+[P(-2,-1.85,144),P(-2,-1.52,144),P(-2,-1.52,133),P(-2,-1.85,133)].join(' ')+'" fill="rgba(232,164,95,.62)"/>'+
    '<polygon points="'+[P(-2,-1.40,144),P(-2,-1.07,144),P(-2,-1.07,133),P(-2,-1.40,133)].join(' ')+'" fill="rgba(127,169,160,.5)"/>'+
    '<polygon points="'+[P(-2,-1.85,127),P(-2,-1.40,127),P(-2,-1.40,123),P(-2,-1.85,123)].join(' ')+'" fill="rgba(241,236,228,.2)"/>'+
    '<polygon points="'+[P(-2,-1.85,117),P(-2,-1.15,117),P(-2,-1.15,113),P(-2,-1.85,113)].join(' ')+'" fill="rgba(241,236,228,.12)"/></g>';
}

function station(id,e){
  const pos=POS[id], [sx,sy]=iso(pos.x,pos.y);
  const front=(pos.x+pos.y)>0.2;
  let s='<g class="station'+(front?' front':' back')+'" data-id="'+id+'" data-room="'+(e.room||'a')+'" transform="translate('+sx.toFixed(1)+','+sy.toFixed(1)+')">';
  s+='<g class="seatwrap"><g class="chair">'+chair()+'</g>'+
     '<g transform="translate(0,-52)"><rect x="-9.6" y="4" width="19.2" height="21" rx="6" fill="#2A2E32" stroke="rgba(255,255,255,.08)" stroke-width=".7"/>'+
     '<rect x="-8.4" y="6" width="16.8" height="16" rx="5" fill="#1F2327"/></g>'+
     '<g class="seat" transform="translate(0,-52) rotate('+(((id.charCodeAt(0)%5)-2)*0.55).toFixed(2)+') scale('+(1.20+(id.length%3)*0.04).toFixed(2)+')">'+seated(e)+'</g></g>';
  s+=desk(pos.kind);
  s+='<g class="arms" transform="translate(0,-52)">'+armsSeated(e)+'</g>';
  s+='<g class="emp" data-id="'+id+'" tabindex="0" role="button" aria-label="'+e.first+' — '+e.role+'">';
  s+='<circle class="ring" cx="0" cy="-40" r="30"/><circle class="hit" cx="0" cy="-40" r="30"/></g>';
  s+='<g class="chip" transform="translate(0,-96)" opacity="0"><rect x="-15" y="-7.5" width="30" height="15" rx="7.5" fill="rgba(10,12,14,.92)" stroke="rgba(232,164,95,.5)" stroke-width=".7"/>'+
     '<circle class="cd cd1" cx="-6" cy="0" r="1.5" fill="#E8A45F"/><circle class="cd cd2" cx="0" cy="0" r="1.5" fill="#E8A45F"/><circle class="cd cd3" cx="6" cy="0" r="1.5" fill="#E8A45F"/></g>';
  s+='<g class="done" transform="translate(0,-96)" opacity="0"><circle r="8" fill="rgba(10,12,14,.92)" stroke="rgba(140,198,162,.6)" stroke-width=".8"/><path d="M-3.2,.2 l2.2,2.4 l4.4,-5" fill="none" stroke="#8CC6A2" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>';
  s+='</g>';
  return s;
}

function mount(host, castData){
  cast=castData; stations={}; states={};
  let s=B.build();
  /* back-of-room decor */
  s+='<g class="decor">'+plant(-1.92,-1.92,1.0)+plant(1.90,-0.10,0.78);
  s+='<g>'+box(COFFEE.x,COFFEE.y,0.52,0.32,26,{top:'#3A342C',left:'#1E1B17',right:'#28231D',stroke:'rgba(255,255,255,.07)'})+
     '<g transform="translate('+iso(COFFEE.x,COFFEE.y,26).map(n=>n.toFixed(1)).join(',')+')">'+
     '<rect x="-7" y="-17" width="14" height="17" rx="3" fill="#3E3830"/><rect x="-4.5" y="-13" width="9" height="5" rx="1" fill="#E8A45F" opacity=".55"/><rect x="-2" y="-8" width="4" height="3" rx="1" fill="#8B857A" opacity=".5"/></g>'+
     mug(COFFEE.x-0.22,COFFEE.y+0.14)+mug(COFFEE.x-0.02,COFFEE.y+0.14)+'</g></g>';
  s+=wallBoard();
  /* room b is its own place: shelves, pinned prints, a lamp, cooler light */
  s+='<g data-room="b">';
  s+='<rect x="0" y="0" width="390" height="470" fill="rgba(96,132,156,.05)"/>';
  s+='<g filter="url(#b8)" opacity=".26"><polygon points="'+[P(-2,-1.98,150),P(-2,0.9,150),P(-2,0.9,20),P(-2,-1.98,20)].join(' ')+'" fill="#BFD4E4"/></g>';
  s+='<g>'+box(-1.92,-0.55,0.22,1.5,74,{top:'#3B3A34',left:'#1D1C18',right:'#262521',stroke:'rgba(255,255,255,.09)'})+'</g>';
  for(let r=0;r<4;r++){
    for(let c=0;c<5;c++){
      const bx=-1.92, by=-1.15+c*0.28, z=18+r*16;
      s+='<polygon points="'+[P(bx+0.06,by,z),P(bx+0.06,by+0.06,z),P(bx+0.06,by+0.06,z+11),P(bx+0.06,by,z+11)].join(' ')+'" fill="'+(['#7A5B45','#4E6B5A','#8B6B7A','#5A6B7A','#8A7A5A'][(r+c)%5])+'" opacity=".85"/>';
    }
  }
  for(let r=0;r<3;r++) for(let c=0;c<4;c++){
    s+='<polygon points="'+[P(2,-1.6+c*0.34,60+r*30),P(2,-1.28+c*0.34,60+r*30),P(2,-1.28+c*0.34,84+r*30),P(2,-1.6+c*0.34,84+r*30)].join(' ')+'" fill="rgba(236,228,214,'+(0.10+((r+c)%3)*0.06)+')" stroke="rgba(0,0,0,.25)" stroke-width=".6"/>';
  }
  s+='<g transform="translate('+iso(-1.5,1.55,0).map(n=>n.toFixed(1)).join(',')+')">'+
     '<ellipse cy="2" rx="14" ry="5" fill="url(#shadow)"/><rect x="-0.8" y="-58" width="1.6" height="58" fill="#2A2C2E"/>'+
     '<path d="M-9,-58 h18 l-3,-11 h-12z" fill="#3A3E42"/><ellipse cy="-58" rx="9" ry="3" fill="#4A4F55"/>'+
     '<ellipse cy="-52" rx="26" ry="10" fill="#BFD4E4" opacity=".16" filter="url(#b8)"/></g>';
  s+='</g>';
  /* rug */
  const rugPts=[P(0.55,-0.15),P(2.0,0.6),P(0.9,2.0),P(-0.55,1.25)].join(' ');
  s+='<polygon points="'+rugPts+'" fill="#23262A" opacity=".35"/>';
  s+='<polygon points="'+rugPts+'" fill="none" stroke="rgba(232,164,95,.12)" stroke-width="1.4"/>';

  ORDER.slice().sort((a,b)=>((POS[a].x+POS[a].y)-(POS[b].x+POS[b].y))).forEach(id=>{
    s+=station(id,cast.find(c=>c.id===id));
  });

  /* warm pools */
  s+='<g filter="url(#b8)" opacity=".42"><ellipse cx="177" cy="286" rx="60" ry="26" fill="#F0B67A"/></g>';
  s+='<g filter="url(#b8)" opacity=".3"><ellipse cx="208" cy="374" rx="54" ry="24" fill="#F0B67A"/></g>';

  let motes='';
  for(let i=0;i<14;i++){
    const mx=40+Math.random()*310, my=120+Math.random()*250, r=(0.6+Math.random()*1.2).toFixed(1);
    motes+='<circle class="mote" cx="'+mx.toFixed(0)+'" cy="'+my.toFixed(0)+'" r="'+r+'" fill="#F3C48F" opacity="'+(0.05+Math.random()*0.12).toFixed(2)+'" style="animation-duration:'+(11+Math.random()*10).toFixed(1)+'s;animation-delay:-'+(Math.random()*12).toFixed(1)+'s"/>';
  }
  s+='<g class="motes">'+motes+'</g>';
  s+='<g id="walkLayer"></g>';
  s+='<rect x="0" y="0" width="390" height="470" fill="url(#vig)" pointer-events="none"/>';
  s+='</svg>';

  host.innerHTML=s;
  const defs=host.querySelector('defs');
  if(defs){
    let g='';
    cast.forEach(e=>{
      const c=e.shirt, dark=shade(c,-0.34), lite=shade(c,0.16);
      g+='<linearGradient id="sh-'+e.id+'" x1="0" y1="0" x2="1" y2="0.35">'+
         '<stop offset="0" stop-color="'+dark+'"/><stop offset=".55" stop-color="'+c+'"/><stop offset="1" stop-color="'+lite+'"/></linearGradient>';
      const sd=shade(c,-0.22), sl=shade(c,0.06);
      g+='<linearGradient id="sl-'+e.id+'" x1="0" y1="0" x2="1" y2="0.35">'+
         '<stop offset="0" stop-color="'+sd+'"/><stop offset=".6" stop-color="'+sd+'"/><stop offset="1" stop-color="'+sl+'"/></linearGradient>';
    });
    defs.insertAdjacentHTML('beforeend',g);
  }
  svg=host.querySelector('svg');
  walkLayer=host.querySelector('#walkLayer');
  ORDER.forEach(id=>{ stations[id]=svg.querySelector('.station[data-id="'+id+'"]'); });
  setRoom(currentRoom);
  svg.querySelectorAll('.emp').forEach(g=>{
    g.addEventListener('click',()=>{ host.dispatchEvent(new CustomEvent('pick',{detail:g.dataset.id,bubbles:true})); });
    g.addEventListener('keydown',ev=>{ if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); host.dispatchEvent(new CustomEvent('pick',{detail:g.dataset.id,bubbles:true})); } });
  });
  clock();
  if(raf) cancelAnimationFrame(raf);
  raf=requestAnimationFrame(loop);
}

function shade(hex,amt){
  const h=hex.replace('#',''); const n=parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16);
  let r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  r=Math.max(0,Math.min(255,Math.round(r+(amt<0?r:255-r)*amt)));
  g=Math.max(0,Math.min(255,Math.round(g+(amt<0?g:255-g)*amt)));
  b=Math.max(0,Math.min(255,Math.round(b+(amt<0?b:255-b)*amt)));
  return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}
function setRoom(r){
  currentRoom=r||'a';
  if(svg) svg.setAttribute('data-room',currentRoom);
}
function clock(){
  const now=new Date();
  const m=svg.querySelector('.clk-m'), h=svg.querySelector('.clk-h');
  if(!m||!h) return;
  m.setAttribute('transform','rotate('+((now.getMinutes()/60)*360).toFixed(1)+')');
  h.setAttribute('transform','rotate('+(((now.getHours()%12)/12)*360+(now.getMinutes()/60)*30).toFixed(1)+')');
}

function setStates(map){
  states=map||{};
  ORDER.forEach(id=>{
    const st=stations[id]; if(!st) return;
    const s=states[id]||{status:'idle'};
    st.classList.toggle('working',s.status==='working');
    st.classList.toggle('done',s.status==='done');
    st.classList.toggle('limited',s.status==='limited');
    const chip=st.querySelector('.chip'), done=st.querySelector('.done');
    if(chip) chip.setAttribute('opacity',s.status==='working'?'1':'0');
    if(done) done.setAttribute('opacity',s.status==='done'?'1':'0');
  });
  const busy=ORDER.filter(id=>(states[id]||{}).status==='working').length;
  const hud=document.getElementById('hudText');
  if(hud) hud.textContent = busy? (busy===1?'واحد شغال دلوقتي':busy+' شغالين دلوقتي') : 'المكتب شغال';
}

function walk(id,target){
  const st=stations[id]; if(!st) return;
  const e=cast.find(c=>c.id===id); if(!e) return;
  const from=POS[id], to=target||COFFEE;
  const g=document.createElementNS('http://www.w3.org/2000/svg','g');
  g.setAttribute('class','walker'); g.innerHTML=standing(e);
  walkLayer.appendChild(g);
  const a=iso(from.x,from.y), b=iso(to.x,to.y);
  const mx=(a[0]+b[0])/2+(Math.random()*14-7), my=(a[1]+b[1])/2-6;
  const t0=performance.now(), dur=1750, seat=st.querySelector('.seatwrap');
  if(seat) seat.style.opacity='0';
  const anim=now=>{
    const k=Math.min(1,(now-t0)/dur), kk=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    const x=(1-kk)*(1-kk)*a[0]+2*(1-kk)*kk*mx+kk*kk*b[0];
    const y=(1-kk)*(1-kk)*a[1]+2*(1-kk)*kk*my+kk*kk*b[1];
    const bob=Math.abs(Math.sin(k*Math.PI*4))*1.6;
    g.setAttribute('transform','translate('+x.toFixed(1)+','+(y-bob).toFixed(1)+')');
    const la=Math.sin(k*Math.PI*8)*14;
    const l1=g.querySelector('.leg-a'), l2=g.querySelector('.leg-b');
    if(l1){ l1.setAttribute('transform','rotate('+la+' -4.4 -30)'); l2.setAttribute('transform','rotate('+(-la)+' 4.4 -30)'); }
    if(k<1) requestAnimationFrame(anim);
    else{ g.style.transition='opacity .3s'; g.style.opacity='0'; setTimeout(()=>g.remove(),320); if(seat) seat.style.opacity='1'; }
  };
  requestAnimationFrame(anim);
}

function loop(now){
  const t=now/1000;
  ORDER.forEach((id,i)=>{
    const st=stations[id]; if(!st) return;
    const s=states[id]||{};
    const fast=s.status==='working';
    const spd=fast?6.4:1.7, amp=fast?5.2:1.4;
    const ar=st.querySelector('.arm-r'), al=st.querySelector('.arm-l'), hd=st.querySelector('.hd');
    if(ar) ar.setAttribute('transform','rotate('+(Math.sin(t*spd+i)*amp*0.5).toFixed(2)+' 7.8 4)');
    if(al) al.setAttribute('transform','rotate('+(-Math.sin(t*spd+i)*amp*0.5).toFixed(2)+' -7.8 4)');
    if(hd){
      const turn=Math.sin(t*0.42+i*2.1)*(fast?2.4:3.4);
      hd.setAttribute('transform','translate(0,'+(Math.sin(t*1.3+i*1.7)*(fast?0.5:0.3)).toFixed(2)+') rotate('+turn.toFixed(2)+' 0 8)');
    }
    const scr=st.querySelectorAll('.scr');
    if(scr.length){ const g=fast?(0.34+0.07*Math.sin(t*3+i)):0.15; scr.forEach(n=>n.setAttribute('opacity',g.toFixed(3))); }
  });
  if(now>nextWalk){
    nextWalk=now+9000+Math.random()*9000;
    const idle=ORDER.filter(id=>{const s=states[id]||{};return s.status!=='working';});
    if(idle.length){
      const id=idle[Math.floor(Math.random()*idle.length)];
      const other=idle.filter(x=>x!==id);
      const tgt=Math.random()<0.45&&other.length?POS[other[Math.floor(Math.random()*other.length)]]:COFFEE;
      walk(id,{x:tgt.x+(Math.random()*0.3-0.15),y:tgt.y+0.55});
    }
  }
  clock();
  raf=requestAnimationFrame(loop);
}

window.Scene={mount,setStates,setRoom,walk,POS,COFFEE,ORDER};
})();
