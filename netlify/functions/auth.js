/* ZORG OS gate — server-side only. Password never reaches the page. */
const crypto = require('crypto');

const COOKIE = 'zorg_gate';
const DAYS = 30;

function hash(pw){
  return crypto.createHash('sha256').update(String(pw), 'utf8').digest('hex');
}
function expected(){
  const h = process.env.GATE_PASSWORD_HASH;
  if (h) return h.trim().toLowerCase();
  const raw = process.env.GATE_PASSWORD;              // fallback, hashed here
  if (raw) return hash(raw);
  return null;
}
function sign(payload){
  const secret = process.env.GATE_SECRET || 'change-me';
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}
function makeToken(){
  const exp = Date.now() + DAYS * 864e5;
  const payload = String(exp);
  return payload + '.' + sign(payload);
}
function validToken(t){
  if (!t) return false;
  const [exp, sig] = String(t).split('.');
  if (!exp || !sig) return false;
  if (sign(exp) !== sig) return false;
  return Number(exp) > Date.now();
}
function cookieHeader(token){
  return COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (DAYS*86400) + '; Secure';
}

exports.handler = async (event) => {
  const headers = { 'cache-control': 'no-store', 'content-type': 'application/json' };

  if (event.httpMethod === 'GET') {
    const c = event.headers.cookie || '';
    const m = c.match(new RegExp(COOKIE + '=([^;]+)'));
    const ok = validToken(m && m[1]);
    return { statusCode: ok ? 200 : 401, headers, body: JSON.stringify({ ok }) };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok:false }) };
  }

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch(e) {}
  const want = expected();
  if (!want) return { statusCode: 500, headers, body: JSON.stringify({ ok:false }) };

  const given = hash(body.password || '');
  const same = given.length === want.length &&
               crypto.timingSafeEqual(Buffer.from(given), Buffer.from(want));

  if (!same) return { statusCode: 401, headers, body: JSON.stringify({ ok:false }) };

  return {
    statusCode: 200,
    headers: { ...headers, 'set-cookie': cookieHeader(makeToken()) },
    body: JSON.stringify({ ok:true })
  };
};
