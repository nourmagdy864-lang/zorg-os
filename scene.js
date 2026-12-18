/* ZORG OS — 2.5D office scene (isometric, SVG, no dependencies) */
(function(){
'use strict';

const TW=44, TH=22, OX=195, OY=336, WALL_H=190;
const iso=(x,y,z)=>{ z=z||0; return [OX+(x-y)*TW, OY+(x+y)*TH-z]; };
const P=(x,y,z)=>{ const a=iso(x,y,z); return a[0].toFixed(1)+','+a[1].toFixed(1); };

/* one iso box: top face + the two visible side faces */
function box(cx,cy,w,d,h,o){
  o=o||{};
  const x0=cx-w/2, x1=cx+w/2, y0=cy-d/2, y1=cy+d/2;
  const top=[P(x0,y0,h),P(x1,y0,h),P(x1,y1,h),P(x0,y1,h)].join(' ');
  const left=[P(x0,y1,h),P(x1,y1,h),P(x1,y1,0),P(x0,y1,0)].join(' ');
  const right=[P(x1,y0,h),P(x1,y1,h),P(x1,y1,0),P(x1,y0,0)].join(' ');
  const s=o.stroke?' stroke="'+o.stroke+'" stroke-width="'+(o.sw||0.6)+'"':'';
  return '<polygon points="'+left+'" fill="'+(o.left||'#1D1E1B')+'"'+s+'/>'+
         '<polygon points="'+right+'" fill="'+(o.right||'#26251F')+'"'+s+'/>'+
         '<polygon points="'+top+'" fill="'+(o.top||'#302E27')+'"'+s+'/>';
}

/* a flat quad on the floor */
function flat(cx,cy,w,d,fill,extra){
  const x0=cx-w/2, x1=cx+w/2, y0=cy-d/2, y1=cy+d/2;
  return '<polygon points="'+[P(x0,y0),P(x1,y0),P(x1,y1),P(x0,y1)].join(' ')+'" fill="'+fill+'" '+(extra||'')+'/>';
}

/* ---------- people: anatomy first, features almost absent ---------- */
/* seated local space: hip y=26, shoulder y=1, crown y=-14.5, hands y=24 (2 above the desk top) */

function head(e,cy){
  const skin=e.skin, hair=e.hair, sh=e.skinShade||skin;
  let s='';
  s+='<ellipse cx="0" cy="'+cy+'" rx="5.5" ry="6.2" fill="'+hair+'"/>';
  if(e.style==='bun') s+='<circle cx="-4.9" cy="'+(cy-4.4)+'" r="2.3" fill="'+hair+'"/>';
  if(e.style==='curly'){
    for(const p of [[-3.6,-4.8,2.3],[0.4,-5.6,2.4],[4,-4.4,2.2],[-5,-1.2,1.9],[5,-1,1.8]])
      s+='<circle cx="'+p[0]+'" cy="'+(cy+p[1])+'" r="'+p[2]+'" fill="'+hair+'"/>';
  }
  if(e.hijab){
    s+='<path d="M-6,'+(cy+1)+' q0,-7.2 6,-7.2 q6,0 6,7.2 q0,4 -1.4,5.7 l-1.8,4.1 q-2.8,1.2 -5.6,0 l-1.8,-4.1 q-1.4,-1.7 -1.4,-5.7z" fill="'+e.hijab+'"/>';
    s+='<ellipse cx="0" cy="'+(cy+0.7)+'" rx="4.4" ry="5" fill="'+skin+'"/>';
    s+='<path d="M-4.5,'+(cy-1.6)+' q1.4,-3 4.5,-3 q3.1,0 4.5,3 q-2,-1.5 -4.5,-1.5 q-2.5,0 -4.5,1.5z" fill="'+e.hijab+'"/>';
  } else {
    s+='<ellipse cx="0" cy="'+(cy+0.6)+'" rx="4.8" ry="5.5" fill="'+skin+'"/>';
    s+='<ellipse cx="-5" cy="'+(cy+0.7)+'" rx="1" ry="1.5" fill="'+sh+'"/><ellipse cx="5" cy="'+(cy+0.7)+'" rx="1" ry="1.5" fill="'+sh+'"/>';
    if(e.style==='buzz') s+='<path d="M-4.6,'+(cy-1.9)+' q0.8,-3.6 4.6,-3.6 q3.8,0 4.6,3.6 q-2,-1.6 -4.6,-1.6 q-2.6,0 -4.6,1.6z" fill="'+hair+'"/>';
    else s+='<path d="M-4.7,'+(cy-1.8)+' q1.1,-4 4.7,-4 q3.6,0 4.7,4 q-1.6,-0.7 -2.8,-2 q-1.7,1.3 -3.6,0.9 q-1.6,-0.4 -3,-0.9z" fill="'+hair+'"/>';
    if(e.beard) s+='<path d="M-3.5,'+(cy+2.2)+' q0.4,3.8 3.5,4.2 q3.1,-0.4 3.5,-4.2 q-1.5,2.1 -3.5,2.1 q-2,0 -3.5,-2.1z" fill="'+hair+'" opacity=".9"/>';
    s+='<path d="M-3.3,'+(cy-0.6)+' q1.5,-0.8 2.9,-0.1" fill="none" stroke="rgba(40,26,18,.28)" stroke-width=".6" stroke-linecap="round"/>';
    s+='<path d="M0.4,'+(cy-0.7)+' q1.4,-0.7 2.9,0.1" fill="none" stroke="rgba(40,26,18,.28)" stroke-width=".6" stroke-linecap="round"/>';
    s+='<g opacity=".22"><circle cx="-2.1" cy="'+(cy+0.8)+'" r=".6" fill="#2A1F18"/><circle cx="2.1" cy="'+(cy+0.8)+'" r=".6" fill="#2A1F18"/></g>';
    if(e.glasses) s+='<g fill="none" stroke="rgba(238,232,224,.42)" stroke-width=".55"><rect x="-4" y="'+(cy-0.6)+'" width="3.4" height="2.7" rx="1"/><rect x="0.6" y="'+(cy-0.6)+'" width="3.4" height="2.7" rx="1"/><path d="M-0.6,'+(cy+0.7)+' h1.2"/></g>';
  }
  s+='<path d="M-3.4,'+(cy+3)+' q3.4,2.2 6.8,0 q-1.5,3 -3.4,3.2 q-1.9,-0.2 -3.4,-3.2z" fill="rgba(30,18,12,.16)"/>';
  s+='<ellipse cx="0" cy="'+(cy+0.6)+'" rx="4.8" ry="5.5" fill="url(#shadeL)" opacity=".42"/>';
  s+='<path d="M4.4,'+(cy-2.8)+' q1.3,3.2 -0.4,5.9" fill="none" stroke="rgba(255,214,170,.4)" stroke-width=".85" stroke-linecap="round"/>';
  s+='<path d="M-4.6,'+(cy-2.4)+' q-1,2.8 -0.1,5.2" fill="none" stroke="rgba(150,180,205,.2)" stroke-width=".7" stroke-linecap="round"/>';
  return s;
}

/* torso: shoulders 17, waist 13, collar, hem — one path, one cloth gradient */
function torsoPath(){
  return 'M-6.9,27 q-0.9,-12.4 0.4,-16.4 q1.2,-3.6 3.2,-4.9 q1.6,-1.1 3.3,-1.1 q1.7,0 3.3,1.1 q2,1.3 3.2,4.9 q1.3,4 0.4,16.4 q-6.9,2.3 -13.8,0z';
}
function seated(e){
  const t=e.trousers||'#26282B';
  let s='<ellipse cx="0" cy="3" rx="16" ry="3.4" fill="rgba(0,0,0,.5)" filter="url(#b3)"/>';
  s+='<path d="M-6.8,26 q0,4.6 1.8,7 h10 q1.8,-2.4 1.8,-7z" fill="'+t+'"/>';
  s+='<g class="torso">';
  s+='<path d="'+torsoPath()+'" fill="url(#sh-'+e.id+')"/>';
  s+='<path d="'+torsoPath()+'" fill="url(#shadeL)" opacity=".42"/>';
  s+='<path d="'+torsoPath()+'" fill="none" stroke="rgba(0,0,0,.42)" stroke-width=".7"/>';
  /* collar + placket + shoulder seams */
  s+='<path d="M-2.6,4.6 q2.6,2.4 5.2,0 l-0.8,-1.6 h-3.6z" fill="'+e.skinShade+'" opacity=".88"/>';
  s+='<path d="M0,6.4 v9" stroke="rgba(0,0,0,.12)" stroke-width="0.8"/>';
  s+='<path d="M-6.4,4.4 q1.4,1.2 2.6,1.6 M6.4,4.4 q-1.4,1.2 -2.6,1.6" fill="none" stroke="rgba(0,0,0,.10)" stroke-width="0.7"/>';
  /* warm bounce (window side) + cool rim (far side) */
  s+='<path d="M6.3,6 q0.7,6 0.3,12" fill="none" stroke="rgba(255,214,170,.26)" stroke-width="1.1" stroke-linecap="round"/>';
  s+='<path d="M-6.5,6 q-0.7,6 -0.3,12" fill="none" stroke="rgba(150,180,205,.20)" stroke-width="1" stroke-linecap="round"/>';
  /* neck */
  s+='<rect x="-1.85" y="-0.6" width="3.7" height="6.2" rx="1.6" fill="'+e.skinShade+'"/>';
  s+='<path d="M-2.2,0.2 q2.2,1.3 4.4,0 v1.4 q-2.2,1.2 -4.4,0z" fill="rgba(0,0,0,.16)"/>';
  s+='<g class="hd"><g transform="translate(0,-1.58) scale(0.76)">'+head(e,-6.6)+'</g></g>';
  s+='</g>';
  return s;
}

/* forearms + hands, drawn after the desk so they rest on it */
function armsSeated(e){
  const sleeve=e.shirt, skin=e.skin;
  const arm=(sign)=>'<g class="arm arm-'+(sign>0?'r':'l')+'" style="transform-origin:'+(sign*7.8)+'px 4px">'+
    '<path d="M'+(sign*7.1)+',3.4 L'+(sign*8.6)+',11.4" stroke="url(#sl-'+e.id+')" stroke-width="3.5" stroke-linecap="round" fill="none"/>'+
    '<path d="M'+(sign*8.6)+',11.4 L'+(sign*5.2)+',17.8" stroke="url(#sl-'+e.id+')" stroke-width="3.1" stroke-linecap="round" fill="none"/>'+
    '<path d="M'+(sign*8.6)+',11.4 L'+(sign*5.2)+',17.8" stroke="rgba(0,0,0,.10)" stroke-width="1" stroke-linecap="round" fill="none"/>'+
    '<path d="M'+(sign*5.7)+',17.8 q'+(sign*1.2)+',0.3 '+(sign*2)+',0.8 q-0.4,1.6 -1.9,1.5 q-1.5,-0.1 -1.7,-1.5z" fill="'+skin+'"/>'+
    '<path d="M'+(sign*5.4)+',19.6 q0.9,0.7 1.9,0.2" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="0.5"/>'+
    '</g>';
  return arm(1)+arm(-1);
}

/* standing, for the walker: 76 tall, 6.3 heads */
function standing(e){
  const t=e.trousers||'#26282B';
  let s='<ellipse cx="0" cy="1" rx="11" ry="3.2" fill="rgba(0,0,0,.45)" filter="url(#b3)"/>';
  s+='<g class="legs"><path class="leg leg-a" d="M-4.2,-40 L-4.6,-2" stroke="'+t+'" stroke-width="5.6" stroke-linecap="round" fill="none"/>'+
     '<path class="leg leg-b" d="M4.2,-40 L4.6,-2" stroke="'+t+'" stroke-width="5.6" stroke-linecap="round" fill="none"/></g>';
  s+='<path d="M-6,-1.4 h12" stroke="#191A1C" stroke-width="2.4" stroke-linecap="round"/>';
  s+='<g class="torso"><path d="'+torsoPath().replace('M-6.6,26','M-6.6,-14').replace(/,26 /g,',-14 ')+'" fill="url(#sh-'+e.id+')" transform="translate(0,-27)"/>';
  s+='<path d="M-2.2,-25.6 q2.2,2.6 4.4,0 l-0.7,-1.5 h-3z" fill="'+e.skinShade+'" opacity=".9"/>';
  s+='<rect x="-1.9" y="-29.6" width="3.8" height="5.4" rx="1.7" fill="'+e.skinShade+'"/>';
  s+='<g class="hd">'+head(e,-35)+'</g></g>';
  s+='<g class="arm arm-r" style="transform-origin:7.8px -23px"><path d="M7.8,-23 L9.4,-13" stroke="'+e.shirt+'" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M9.4,-13 L8.6,-4" stroke="'+e.shirt+'" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="8.5" cy="-3" r="1.6" fill="'+e.skin+'"/></g>';
  s+='<g class="arm arm-l" style="transform-origin:-7.8px -23px"><path d="M-7.8,-23 L-9.4,-13" stroke="'+e.shirt+'" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M-9.4,-13 L-8.6,-4" stroke="'+e.shirt+'" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="-8.5" cy="-3" r="1.6" fill="'+e.skin+'"/></g>';
  return s;
}

/* ---------- furniture ---------- */
function desk(){
  let s=box(0,0,1.06,0.56,32,{top:'#3B342A',left:'#221D18',right:'#2B251E',stroke:'rgba(0,0,0,.35)'});
  s+='<polygon points="'+[P(-0.53,0.28,32),P(0.53,0.28,32),P(0.53,0.28,31),P(-0.53,0.28,31)].join(' ')+'" fill="rgba(255,255,255,.06)"/>';
  return s;
}
function monitor(gx,gz,w,h,glow){
  const th=0.05, x0=gx-w/2, x1=gx+w/2, y=0.19;
  const face=[P(x0,y,h),P(x1,y,h),P(x1,y,0),P(x0,y,0)].join(' ');
  const top=[P(x0,y-th,h),P(x1,y-th,h),P(x1,y,h),P(x0,y,h)].join(' ');
  let s='<polygon points="'+face+'" fill="#15171A"/>';
  s+='<polygon points="'+top+'" fill="#22252A"/>';
  s+='<polygon points="'+[P(x0+0.05,y-0.01,h-0.05),P(x1-0.05,y-0.01,h-0.05),P(x1-0.05,y-0.01,0.05),P(x0+0.05,y-0.01,0.05)].join(' ')+'" fill="'+glow+'" opacity=".14" class="scr"/>';
  s+='<rect x="-0.02" y="0" width="0.04" height="0" fill="none"/>';
  return s;
}
function plant(x,y,sc){
  sc=sc||1;
  const [px,py]=iso(x,y,0);
  return '<g transform="translate('+px.toFixed(1)+','+py.toFixed(1)+') scale('+sc+')">'+
    '<ellipse cx="0" cy="1" rx="16" ry="5" fill="url(#shadow)"/>'+
    box(0,0,0.42,0.42,22,{top:'#2A2721',left:'#1A1815',right:'#211E19'})+
    '<g class="leafy">'+
    '<path d="M0,-22 q-16,-8 -19,-26 q14,2 19,20z" fill="#3F5B49"/>'+
    '<path d="M0,-22 q16,-9 19,-27 q-14,3 -19,21z" fill="#4A6B56"/>'+
    '<path d="M0,-22 q-7,-18 -2,-38 q10,12 6,36z" fill="#37503F"/>'+
    '<path d="M0,-20 q-14,-2 -20,-12 q13,-2 20,6z" fill="#456050"/>'+
    '</g></g>';
}

function build(){
  let s='<svg class="scene" viewBox="46 72 300 350" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">';
  s+='<defs>'+
    '<radialGradient id="shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'+
    '<linearGradient id="wallA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20242A"/><stop offset="1" stop-color="#0E1114"/></linearGradient>'+
    '<linearGradient id="wallB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#262B31"/><stop offset="1" stop-color="#14171B"/></linearGradient>'+
    '<radialGradient id="floorG" cx="46%" cy="38%" r="72%"><stop offset="0" stop-color="#35302A"/><stop offset=".6" stop-color="#232019"/><stop offset="1" stop-color="#141512"/></radialGradient>'+
    '<linearGradient id="winG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0B67A"/><stop offset=".55" stop-color="#C07C4C"/><stop offset="1" stop-color="#6E4326"/></linearGradient>'+
    '<linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3C48F" stop-opacity=".20"/><stop offset="1" stop-color="#F3C48F" stop-opacity="0"/></linearGradient>'+
    '<radialGradient id="lampG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFC98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFC98A" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="vig" cx="50%" cy="46%" r="62%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>'+
    '<linearGradient id="shadeL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".55" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>'+
    '<linearGradient id="shadeL2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>'+
    '<linearGradient id="woodTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,214,170,.16)"/><stop offset=".45" stop-color="rgba(255,214,170,.04)"/><stop offset="1" stop-color="rgba(0,0,0,.22)"/></linearGradient>'+
    '<filter id="b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>'+
    '<filter id="b3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>'+
    '</defs>';

  /* walls */
  s+='<polygon points="'+[P(-2,-2,WALL_H),P(-2,2,WALL_H),P(-2,2,0),P(-2,-2,0)].join(' ')+'" fill="url(#wallA)"/>';
  s+='<polygon points="'+[P(-2,-2,WALL_H),P(2,-2,WALL_H),P(2,-2,0),P(-2,-2,0)].join(' ')+'" fill="url(#wallB)"/>';
  /* skirting */
  s+='<polygon points="'+[P(-2,2,7),P(-2,-2,7),P(-2,-2,0),P(-2,2,0)].join(' ')+'" fill="#0B0C0E" opacity=".55"/>';
  s+='<polygon points="'+[P(2,-2,7),P(-2,-2,7),P(-2,-2,0),P(2,-2,0)].join(' ')+'" fill="#0B0C0E" opacity=".55"/>';

  /* floor */
  s+='<polygon points="'+[P(-2,-2),P(2,-2),P(2,2),P(-2,2)].join(' ')+'" fill="url(#floorG)"/>';
  for(let i=-1;i<=1;i++){
    s+='<line x1="'+iso(i,-2)[0]+'" y1="'+iso(i,-2)[1]+'" x2="'+iso(i,2)[0]+'" y2="'+iso(i,2)[1]+'" stroke="rgba(255,255,255,.028)" stroke-width=".7"/>';
    s+='<line x1="'+iso(-2,i)[0]+'" y1="'+iso(-2,i)[1]+'" x2="'+iso(2,i)[0]+'" y2="'+iso(2,i)[1]+'" stroke="rgba(255,255,255,.028)" stroke-width=".7"/>';
  }

  s+='<g data-room="a">';
  /* window on the right wall + light shaft */
  const w0=-0.25,w1=1.55,z0=54,z1=152;
  s+='<polygon points="'+[P(w0,-2,z0),P(w1,-2,z0),P(w1,-2,z1),P(w0,-2,z1)].join(' ')+'" fill="url(#winG)" opacity=".9"/>';
  s+='<polygon points="'+[P(w0,-2,z0),P(w1,-2,z0),P(w1,-2,z1),P(w0,-2,z1)].join(' ')+'" fill="none" stroke="#0A0B0D" stroke-width="3"/>';
  s+='<line x1="'+iso((w0+w1)/2,-2,z0)[0]+'" y1="'+iso((w0+w1)/2,-2,z0)[1]+'" x2="'+iso((w0+w1)/2,-2,z1)[0]+'" y2="'+iso((w0+w1)/2,-2,z1)[1]+'" stroke="#0A0B0D" stroke-width="2.4"/>';
  s+='<line x1="'+iso(w0,-2,103)[0]+'" y1="'+iso(w0,-2,103)[1]+'" x2="'+iso(w1,-2,103)[0]+'" y2="'+iso(w1,-2,103)[1]+'" stroke="#0A0B0D" stroke-width="2.4"/>';
  s+='<g filter="url(#b8)" opacity=".5"><polygon points="'+[P(w0,-1.99,z1),P(w1,-1.99,z1),P(w1+0.1,-0.9,0),P(w0+0.1,-0.9,0)].join(' ')+'" fill="url(#shaft)"/></g>';
  s+='<g filter="url(#b8)" opacity=".22"><ellipse cx="'+iso(0.6,-1.2)[0]+'" cy="'+iso(0.6,-1.2)[1]+'" rx="120" ry="42" fill="#F3C48F"/></g>';

  s+='<g filter="url(#b8)" opacity=".30"><polygon points="'+[P(2,-1.9,150),P(2,0.6,150),P(2,0.6,10),P(2,-1.9,10)].join(' ')+'" fill="#F3C48F"/></g>';
  s+='<g filter="url(#b8)" opacity=".18"><polygon points="'+[P(-2,-1.9,150),P(0.4,-1.9,150),P(0.4,-1.9,60),P(-2,-1.9,60)].join(' ')+'" fill="#F3C48F"/></g>';

  /* wall decor: poster + shelf + clock */
  s+='<polygon points="'+[P(-2,-1.55,112),P(-2,-0.75,112),P(-2,-0.75,66),P(-2,-1.55,66)].join(' ')+'" fill="#0F1114" stroke="rgba(255,255,255,.07)" stroke-width="1"/>';
  s+='<polygon points="'+[P(-2,-1.42,104),P(-2,-0.88,104),P(-2,-0.88,88),P(-2,-1.42,88)].join(' ')+'" fill="#E8A45F" opacity=".85"/>';
  s+='<polygon points="'+[P(-2,-1.42,82),P(-2,-0.88,82),P(-2,-0.88,78),P(-2,-1.42,78)].join(' ')+'" fill="rgba(241,236,228,.22)"/>';
  s+='<polygon points="'+[P(-2,-1.42,76),P(-2,-1.05,76),P(-2,-1.05,73),P(-2,-1.42,73)].join(' ')+'" fill="rgba(241,236,228,.12)"/>';
  s+='<polygon points="'+[P(-2,-1.9,128),P(-2,-0.15,128),P(-2,-0.15,125),P(-2,-1.9,125)].join(' ')+'" fill="#2A2822"/>';
  s+='<g transform="translate('+iso(-2,-1.25,150).map(n=>n.toFixed(1)).join(',')+') rotate(-26.6)">'+
     '<ellipse rx="10" ry="10" fill="#0E1012" stroke="rgba(255,255,255,.1)" stroke-width="1.2"/>'+
     '<line class="clk-h" x1="0" y1="0" x2="0" y2="-5.4" stroke="#C9BBA6" stroke-width="1.2" stroke-linecap="round"/>'+
     '<line class="clk-m" x1="0" y1="0" x2="0" y2="-7.6" stroke="#8B857A" stroke-width="1" stroke-linecap="round"/></g>';
  s+='<g transform="translate('+iso(-2,-1.72,128).map(n=>n.toFixed(1)).join(',')+') rotate(-26.6)">'+
     '<rect x="-4" y="-6" width="3.4" height="6" rx=".6" fill="#5C5348"/><rect x="-0.2" y="-7.2" width="3" height="7.2" rx=".6" fill="#7A6A56"/><rect x="3.2" y="-5" width="3" height="5" rx=".6" fill="#8E6B4E"/></g>';

  s+='</g>';
  return s;
}

window.SceneBuild = { build, box, flat, P, iso, plant, desk, monitor, seated, standing, head, armsSeated, torsoPath,
  consts:{TW,TH,OX,OY,WALL_H} };
})();
