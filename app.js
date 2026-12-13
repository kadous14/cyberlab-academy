const $ = s => document.querySelector(s);
let authMode='login', currentUser=null;
async function api(url, data) {
  const r=await fetch(url,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
  let result={}; if(r.status!==204){try{result=await r.json()}catch{}}
  if(!r.ok) throw new Error(result.error||'Request failed'); return result;
}
function track(kind, extra={}) { api('/api/event',{kind,page:location.hash||'home',...extra}).catch(()=>{}); }
track('page_view');
api('/api/me').then(x=>{currentUser=x.user;updateAuthButton()}).catch(()=>{});
function updateAuthButton(){ $('#authButton').textContent=currentUser?`Hi, ${currentUser.username}`:'Sign in'; }
$('#authButton').addEventListener('click',()=>{if(currentUser){if(confirm('Sign out?'))api('/api/logout',{}).then(()=>{currentUser=null;updateAuthButton()})}else openAuth()});
function openAuth(){ $('#authModal').classList.remove('hidden'); }
$('#closeModal').onclick=()=>$('#authModal').classList.add('hidden');
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{authMode=b.dataset.mode;document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x===b));$('#usernameWrap').classList.toggle('hidden',authMode!=='register');$('#authTitle').textContent=authMode==='login'?'Welcome back.':'Create your account.';$('#authMessage').textContent='';});
$('#authForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target), payload=Object.fromEntries(f.entries());try{const out=await api('/api/'+authMode,payload);currentUser=out.user;updateAuthButton();$('#authModal').classList.add('hidden');e.target.reset();alert(`Welcome${currentUser?.username?' '+currentUser.username:''}!`)}catch(err){$('#authMessage').textContent=err.message}};
const lessons={
 beginner:{title:'Beginner · Understand the foundations.',text:'Cybersecurity is the practice of protecting devices, networks, applications and information. Start by learning how data moves across networks, what an operating system does, why updates matter, and how to create unique passphrases. A responsible learner practises only in systems they own or have clear permission to test.',points:['01 · Networking and DNS','02 · Linux basics','03 · Password and account safety']},
 intermediate:{title:'Intermediate · Understand web security.',text:'Web applications rely on browsers, servers, requests and databases. Learn how HTTPS protects data in transit, why input validation matters, how access control should work, and how developers prevent common weaknesses. Use intentionally vulnerable local training examples only.',points:['01 · HTTP and HTTPS','02 · Authentication and access control','03 · Secure input handling']},
 advanced:{title:'Advanced · Build a defender’s mindset.',text:'Advanced security work starts with clear scope and careful evidence. Practise threat modelling, reviewing logs, prioritising vulnerabilities by impact, writing useful findings, and planning incident response. Keep testing within an authorised lab and document how to remediate each issue.',points:['01 · Threat modelling','02 · Log review and detection','03 · Incident response']}}
document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>{const l=lessons[b.dataset.lesson];$('#lessonTitle').textContent=l.title;$('#lessonText').textContent=l.text;$('#lessonPoints').innerHTML=l.points.map(x=>`<span>${x}</span>`).join('');track('lesson_open',{page:b.dataset.lesson});$('#lessons').scrollIntoView({behavior:'smooth'})});
const commands={
 help:'Available commands: help, ls, pwd, whoami, date, clear, cat welcome.txt, cat rules.txt, echo [text], about',
 ls:'welcome.txt   rules.txt   lessons/   challenges/   notes/',
 pwd:'/home/student',
 whoami:'student (simulated learner account)',
 date:()=>new Date().toLocaleString(),
 'cat welcome.txt':'Welcome to CyberLab Academy. Learn safely, practise ethically, protect systems.',
 'cat rules.txt':'1. Use only authorised labs. 2. Never target real people or systems. 3. Report issues responsibly.',
 about:'This is a browser-based simulation. It does not execute operating-system commands or connect to target systems.'
};
$('#terminalForm').onsubmit=e=>{e.preventDefault();const input=$('#terminalInput'), cmd=input.value.trim(), out=$('#terminalOutput');if(!cmd)return;const p=document.createElement('p');p.innerHTML=`<b>student@cyberlab:~$</b> ${escapeHtml(cmd)}`;out.append(p);let result=commands[cmd];if(cmd.startsWith('echo '))result=cmd.slice(5);if(cmd==='clear'){out.innerHTML='';input.value='';return}if(result===undefined)result='Command not available in this safe simulator. Type help for the supported commands.';const r=document.createElement('p');r.textContent=typeof result==='function'?result():result;out.append(r);input.value='';out.scrollTop=out.scrollHeight};
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
document.querySelectorAll('.challenge-btn').forEach(btn=>btn.onclick=()=>{const input=btn.parentElement.querySelector('input'), feedback=btn.parentElement.querySelector('.feedback');if(!input.value.trim()){feedback.textContent='Enter an answer first.';return}if(input.value.trim().toLowerCase()===btn.dataset.answer){feedback.textContent='Correct! +100 XP';input.disabled=true;btn.disabled=true;track('challenge_complete',{challenge:btn.dataset.id});}else feedback.textContent='Not quite — review the clue and try again.'});
$('#adminLink').onclick=()=>{$('#adminModal').classList.remove('hidden');$('#adminData').classList.add('hidden')};
$('#closeAdmin').onclick=()=>$('#adminModal').classList.add('hidden');
$('#adminForm').onsubmit=async e=>{e.preventDefault();const key=new FormData(e.target).get('key');try{await api('/api/admin',{key});const d=await api('/api/admin/data');renderAdmin(d);$('#adminMessage').textContent='';}catch(err){$('#adminMessage').textContent=err.message}};
function renderAdmin(d){const box=$('#adminData');box.classList.remove('hidden');box.innerHTML=`<div class="admin-stats"><div><b>${d.totals.visits}</b><small>Recorded page views</small></div><div><b>${d.totals.users}</b><small>Registered accounts</small></div><div><b>${d.totals.registrations}</b><small>Registration events</small></div></div><h3>Registered learners</h3><table class="admin-table"><thead><tr><th>Username</th><th>Email (provided at signup)</th><th>Joined</th></tr></thead><tbody>${d.users.map(u=>`<tr><td>${escapeHtml(u.username)}</td><td>${escapeHtml(u.email)}</td><td>${new Date(u.joinedAt).toLocaleString()}</td></tr>`).join('')||'<tr><td colspan="3">No registrations yet.</td></tr>'}</tbody></table><h3>Recent activity</h3><table class="admin-table"><thead><tr><th>Event</th><th>User</th><th>Page / challenge</th><th>Time</th></tr></thead><tbody>${d.events.map(x=>`<tr><td>${escapeHtml(x.type)}</td><td>${escapeHtml(x.username||'Guest')}</td><td>${escapeHtml(x.page||x.challenge||'')}</td><td>${new Date(x.at).toLocaleString()}</td></tr>`).join('')||'<tr><td colspan="4">No activity yet.</td></tr>'}</tbody></table><p class="modal-copy">Analytics intentionally exclude IP addresses, precise location, fingerprinting and passwords. Email addresses are collected only when a learner registers.</p>`}
