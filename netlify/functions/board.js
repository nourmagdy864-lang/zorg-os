/* Serves the team board data only to a browser that passed the gate. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const COOKIE = 'zorg_gate';
function sign(p){ return crypto.createHmac('sha256', process.env.GATE_SECRET || 'change-me').update(p).digest('hex'); }
function valid(t){
  if(!t) return false;
  const [exp,sig]=String(t).split('.');
  if(!exp||!sig||sign(exp)!==sig) return false;
  return Number(exp)>Date.now();
}
exports.handler = async (event) => {
  const c = event.headers.cookie || '';
  const m = c.match(new RegExp(COOKIE+'=([^;]+)'));
  if(!valid(m && m[1])) return { statusCode:401, headers:{'cache-control':'no-store'}, body:'{}' };
  let data='{}';
  try{
    data = fs.readFileSync(path.join(__dirname,'..','..','board','team.json'),'utf8');
  }catch(e){ return { statusCode:500, headers:{'cache-control':'no-store'}, body:'{}' }; }
  return { statusCode:200, headers:{'content-type':'application/json','cache-control':'no-store'}, body:data };
};
