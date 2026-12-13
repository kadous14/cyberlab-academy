const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const DB = path.join(DATA, 'db.json');
fs.mkdirSync(DATA, { recursive: true });
if (!fs.existsSync(DB)) fs.writeFileSync(DB, JSON.stringify({ users: [], events: [] }, null, 2));

const PORT = Number(process.env.PORT || 3000);
const ADMIN_KEY = process.env.ADMIN_KEY || 'CHANGE-ME-BEFORE-DEPLOYING';
const sessions = new Map();
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };

function readDB() { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return { users: [], events: [] }; } }
function writeDB(db) { fs.writeFileSync(DB, JSON.stringify(db, null, 2)); }
function send(res, status, data, type='application/json; charset=utf-8', extra={}) {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'strict-origin-when-cross-origin', 'Cache-Control':'no-store', ...extra });
  res.end(type.startsWith('application/json') ? JSON.stringify(data) : data);
}
function cookies(req) { return Object.fromEntries((req.headers.cookie || '').split(';').map(x => x.trim().split('=').map(decodeURIComponent)).filter(x => x.length === 2)); }
function userFor(req) { const token = cookies(req).sid; return token ? sessions.get(token) : null; }
function body(req) {
  return new Promise((resolve, reject) => {
    let raw=''; req.on('data', chunk => { raw += chunk; if (raw.length > 20000) { reject(new Error('Request too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { reject(new Error('Invalid JSON')); } });
  });
}
function safeText(v, max=100) { return String(v || '').trim().slice(0, max); }
function hashPassword(password, salt=crypto.randomBytes(16).toString('hex')) {
  const hash=crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, hash) {
  const actual=crypto.scryptSync(password, salt, 64);
  const expected=Buffer.from(hash, 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}
function addEvent(type, details={}) {
  const db=readDB();
  db.events.push({ type, at:new Date().toISOString(), ...details });
  if (db.events.length > 5000) db.events=db.events.slice(-5000);
  writeDB(db);
}
function jsonRoute(req, res) {
  return (async () => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/api/register') {
      const b=await body(req), username=safeText(b.username, 24), email=safeText(b.email, 120).toLowerCase(), password=String(b.password || '');
      if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) return send(res,400,{error:'Username must be 3–24 letters, numbers or underscores.'});
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res,400,{error:'Enter a valid email address.'});
      if (password.length < 10 || password.length > 200) return send(res,400,{error:'Password must be at least 10 characters.'});
      const db=readDB();
      if (db.users.some(u=>u.username.toLowerCase()===username.toLowerCase() || u.email===email)) return send(res,409,{error:'That username or email is already registered.'});
      const p=hashPassword(password), id=crypto.randomUUID();
      db.users.push({ id, username, email, salt:p.salt, passwordHash:p.hash, joinedAt:new Date().toISOString() });
      writeDB(db);
      const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,{id,username,email});
      addEvent('registration',{username});
      return send(res,201,{user:{username,email}},'application/json; charset=utf-8',{'Set-Cookie':`sid=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`});
    }
    if (req.method === 'POST' && url.pathname === '/api/login') {
      const b=await body(req), email=safeText(b.email,120).toLowerCase(), password=String(b.password || '');
      const db=readDB(), u=db.users.find(x=>x.email===email);
      if (!u || !verifyPassword(password,u.salt,u.passwordHash)) return send(res,401,{error:'Email or password is incorrect.'});
      const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,{id:u.id,username:u.username,email:u.email});
      addEvent('login',{username:u.username});
      return send(res,200,{user:{username:u.username,email:u.email}},'application/json; charset=utf-8',{'Set-Cookie':`sid=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`});
    }
    if (req.method === 'POST' && url.pathname === '/api/logout') {
      const c=cookies(req); if(c.sid) sessions.delete(c.sid);
      return send(res,200,{ok:true},'application/json; charset=utf-8',{'Set-Cookie':'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'});
    }
    if (req.method === 'GET' && url.pathname === '/api/me') {
      const u=userFor(req); return send(res,200,{user:u?{username:u.username,email:u.email}:null});
    }
    if (req.method === 'POST' && url.pathname === '/api/event') {
      const b=await body(req), kind=safeText(b.kind,30);
      if (!['page_view','lesson_open','challenge_complete'].includes(kind)) return send(res,400,{error:'Unsupported event.'});
      const u=userFor(req);
      addEvent(kind,{username:u?.username || null, page:safeText(b.page,80), challenge:safeText(b.challenge,80)});
      return send(res,204,{});
    }
    if (req.method === 'POST' && url.pathname === '/api/admin') {
      const b=await body(req);
      if (!ADMIN_KEY || ADMIN_KEY==='CHANGE-ME-BEFORE-DEPLOYING' || !crypto.timingSafeEqual(Buffer.from(String(b.key||'')),Buffer.from(ADMIN_KEY))) return send(res,401,{error:'Admin key is not valid. Set ADMIN_KEY in your environment.'});
      const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,{admin:true});
      return send(res,200,{ok:true},'application/json; charset=utf-8',{'Set-Cookie':`admin=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=3600`});
    }
    if (req.method === 'GET' && url.pathname === '/api/admin/data') {
      const c=cookies(req), admin=c.admin && sessions.get(c.admin)?.admin;
      if (!admin) return send(res,401,{error:'Admin login required.'});
      const db=readDB();
      return send(res,200,{
        users:db.users.map(u=>({username:u.username,email:u.email,joinedAt:u.joinedAt})),
        events:db.events.slice(-300).reverse(),
        totals:{users:db.users.length,visits:db.events.filter(e=>e.type==='page_view').length,registrations:db.events.filter(e=>e.type==='registration').length}
      });
    }
    return send(res,404,{error:'Not found'});
  })().catch(err=>send(res,400,{error:err.message || 'Bad request'}));
}
const server=http.createServer((req,res)=>{
  if (req.url.startsWith('/api/')) return jsonRoute(req,res);
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const requested=pathname==='/'?'index.html':pathname.replace(/^\/+/,'');
  const file=path.resolve(PUBLIC,requested);
  if (!file.startsWith(PUBLIC+path.sep) && file!==path.join(PUBLIC,'index.html')) return send(res,403,'Forbidden','text/plain');
  fs.readFile(file,(err,content)=>{
    if(err) return send(res,404,'Not found','text/plain');
    send(res,200,content,mime[path.extname(file)]||'application/octet-stream');
  });
});
server.listen(PORT,()=>console.log(`CyberLab Academy running at http://localhost:${PORT}`));
