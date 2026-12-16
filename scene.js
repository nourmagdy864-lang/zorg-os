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

/* ---------- people ---------- */
function head(e,cy){
  const skin=e.skin, hair=e.hair, sh=e.skinShade||skin;
  let out='';
  if(e.hijab){
    out+='<path d="M-11.6,'+cy+' q0,-13.4 11.6,-13.4 q11.6,0 11.6,13.4 q0,7.4 -2.6,10.4 l-3.2,7.2 q-5.8,2.2 -11.6,0 l-3.2,-7.2 q-2.6,-3 -2.6,-10.4 z" fill="'+e.hijab+'"/>';
    out+='<path d="M-9.6,'+cy+' q0,-9.6 9.6,-9.6 q9.6,0 9.6,9.6 q0,6 -2.4,8.4 q-7.2,3 -14.4,0 q-2.4,-2.4 -2.4,-8.4z" fill="'+sh+'"/>';
    out+='<ellipse cx="0" cy="'+(cy+0.6)+'" rx="8.5" ry="9.4" fill="'+skin+'"/>';
    out+='<path d="M-8.6,'+(cy-2.2)+' q2.6,-5.4 8.6,-5.4 q6,0 8.6,5.4 q-3.4,-2.6 -8.6,-2.6 q-5.2,0 -8.6,2.6z" fill="'+e.hijab+'"/>';
  } else {
    out+='<ellipse cx="0" cy="'+cy+'" rx="10.6" ry="11.2" fill="'+hair+'"/>';
    if(e.style==='bun') out+='<circle cx="-10.4" cy="'+(cy-6)+'" r="3.4" fill="'+hair+'"/>';
    if(e.style==='curly'){
      for(const [bx,by,br] of [[-8.6,-8.6,4.2],[-3.4,-10.6,4.4],[2.4,-10.4,4.3],[7.6,-8.2,4.1],[-10.2,-3.6,3.4],[10.2,-3.4,3.3]])
        out+='<circle cx="'+bx+'" cy="'+(cy+by)+'" r="'+br+'" fill="'+hair+'"/>';
    }
    out+='<ellipse cx="0" cy="'+(cy+1.1)+'" rx="9.2" ry="9.9" fill="'+skin+'"/>';
    out+='<circle cx="-10" cy="'+(cy+1)+'" r="2.1" fill="'+sh+'"/><circle cx="10" cy="'+(cy+1)+'" r="2.1" fill="'+sh+'"/>';
    if(e.style==='buzz'){
      out+='<path d="M-9.2,'+(cy-2.4)+' q1.4,-6.2 9.2,-6.2 q7.8,0 9.2,6.2 q-3.6,-3.2 -9.2,-3.2 q-5.6,0 -9.2,3.2z" fill="'+hair+'" opacity=".92"/>';
    } else if(e.style==='bun'||e.style==='short'){
      out+='<path d="M-9.2,'+(cy-2.6)+' q2.2,-6.6 9.2,-6.6 q7,0 9.2,6.6 q-2.8,-1.4 -5.2,-3.4 q-3.4,2.4 -7.4,1.6 q-3.2,-.6 -5.8,-2.2z" fill="'+hair+'"/>';
    }
  }
  if(e.beard){
    out+='<path d="M-7.4,'+(cy+1.4)+' q.4,7.6 7.4,8.6 q7,-1 7.4,-8.6 q-2.4,4.4 -7.4,4.4 q-5,0 -7.4,-4.4z" fill="'+hair+'" opacity=".9"/>';
  }
  out+='<circle cx="-3.5" cy="'+(cy+0.2)+'" r="1.15" fill="#241B16"/><circle cx="3.5" cy="'+(cy+0.2)+'" r="1.15" fill="#241B16"/>';
  out+='<rect x="-5.6" y="'+(cy-3.4)+'" width="4" height="1" rx=".5" fill="#3A2A20" opacity=".55"/><rect x="1.6" y="'+(cy-3.4)+'" width="4" height="1" rx=".5" fill="#3A2A20" opacity=".55"/>';
  out+='<path d="M-2.1,'+(cy+4.6)+' q2.1,1.5 4.2,0" fill="none" stroke="#7A4B38" stroke-width=".95" stroke-linecap="round" opacity=".8"/>';
  if(e.glasses){
    out+='<g fill="none" stroke="rgba(240,235,227,.42)" stroke-width=".9"><rect x="-6.4" y="'+(cy-1.8)+'" width="5.4" height="4.2" rx="1.6"/><rect x="1" y="'+(cy-1.8)+'" width="5.4" height="4.2" rx="1.6"/><path d="M-1,'+(cy+0.2)+' h2"/></g>';
  }
  return out;
}

/* seated: hip at -30, hands on the desk at -33 */
function seated(e){
  const t=e.trousers||'#26282B';
  let s='<ellipse cx="0" cy="0" rx="15" ry="4.4" fill="url(#shadow)"/>';
  s+='<rect x="-9.4" y="-31" width="18.8" height="9" rx="4.4" fill="'+t+'"/>';
  s+='<path d="M-11.2,-26 q0,-24 2.6,-26.4 q8.6,-3 17.2,0 q2.6,2.4 2.6,26.4 q-11.2,3.4 -22.4,0z" fill="'+e.shirt+'"/>';
  s+='<path d="M-4.6,-51.4 q4.6,4.4 9.2,0 l-1.2,-2.4 h-6.8z" fill="'+e.skinShade+'" opacity=".9"/>';
  s+='<g class="arm arm-r" style="transform-origin:8.6px -49px"><path d="M8.6,-49 L7,-34" stroke="'+e.shirt+'" stroke-width="5.6" stroke-linecap="round" fill="none"/><circle cx="6.9" cy="-33.2" r="2.7" fill="'+e.skin+'"/></g>';
  s+='<g class="arm arm-l" style="transform-origin:-8.6px -49px"><path d="M-8.6,-49 L-7,-34" stroke="'+e.shirt+'" stroke-width="5.6" stroke-linecap="round" fill="none"/><circle cx="-6.9" cy="-33.2" r="2.7" fill="'+e.skin+'"/></g>';
  s+='<rect x="-3.2" y="-57.6" width="6.4" height="7" rx="3" fill="'+e.skinShade+'"/>';
  s+='<g class="hd">'+head(e,-64)+'</g>';
  return s;
}

/* standing, for the walker */
function standing(e){
  let s='<ellipse cx="0" cy="0" rx="13" ry="4" fill="url(#shadow)"/>';
  s+='<g class="legs"><rect class="leg leg-a" x="-7.4" y="-30" width="6" height="30" rx="2.8" fill="'+e.trousers+'"/><rect class="leg leg-b" x="1.4" y="-30" width="6" height="30" rx="2.8" fill="'+e.trousers+'"/></g>';
  s+='<path d="M-10.8,-28 q0,-24 2.4,-26.2 q8.4,-3 16.8,0 q2.4,2.2 2.4,26.2 q-10.8,3 -21.6,0z" fill="'+e.shirt+'"/>';
  s+='<g class="arm arm-r" style="transform-origin:8.4px -51px"><path d="M8.4,-51 L10.4,-32" stroke="'+e.shirt+'" stroke-width="5.4" stroke-linecap="round" fill="none"/><circle cx="10.6" cy="-31" r="2.6" fill="'+e.skin+'"/></g>';
  s+='<g class="arm arm-l" style="transform-origin:-8.4px -51px"><path d="M-8.4,-51 L-10.4,-32" stroke="'+e.shirt+'" stroke-width="5.4" stroke-linecap="round" fill="none"/><circle cx="-10.6" cy="-31" r="2.6" fill="'+e.skin+'"/></g>';
  s+='<rect x="-3.1" y="-60" width="6.2" height="7" rx="3" fill="'+e.skinShade+'"/>';
  s+='<g class="hd">'+head(e,-67)+'</g>';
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
  let s='<svg class="scene" viewBox="0 0 390 470" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">';
  s+='<defs>'+
    '<radialGradient id="shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'+
    '<linearGradient id="wallA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20242A"/><stop offset="1" stop-color="#0E1114"/></linearGradient>'+
    '<linearGradient id="wallB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#262B31"/><stop offset="1" stop-color="#14171B"/></linearGradient>'+
    '<radialGradient id="floorG" cx="46%" cy="38%" r="72%"><stop offset="0" stop-color="#35302A"/><stop offset=".6" stop-color="#232019"/><stop offset="1" stop-color="#141512"/></radialGradient>'+
    '<linearGradient id="winG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0B67A"/><stop offset=".55" stop-color="#C07C4C"/><stop offset="1" stop-color="#6E4326"/></linearGradient>'+
    '<linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3C48F" stop-opacity=".20"/><stop offset="1" stop-color="#F3C48F" stop-opacity="0"/></linearGradient>'+
    '<radialGradient id="lampG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFC98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFC98A" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="vig" cx="50%" cy="46%" r="62%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>'+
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

  return s;
}

window.SceneBuild = { build, box, flat, P, iso, plant, desk, monitor, seated, standing, head,
  consts:{TW,TH,OX,OY,WALL_H} };
})();
