const path = require('node:path');
const {profileRoute}=require('./npc-profile');
const {localTime,parseLocalTime,trackChanges,jump,counts}=require('./time-machine');
const {readFile, mkdir} = require('node:fs/promises');
const {randomUUID, randomBytes, timingSafeEqual, createHash} = require('node:crypto');

const roles = ['admin', 'user', 'simulant'];
const datasets = ['g1', 'g2', 'g3', 'g4'];
const ttl = 12 * 60 * 60 * 1000;
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const digest = value => createHash('sha256').update(value).digest();
const hidden = (name, value) => '<input type="hidden" name="'+name+'" value="'+escape(value)+'">';
const form = (url, fields) => '<form method="post" action="'+url+'">'+fields+'</form>';
const button = label => '<button>'+escape(label)+'</button>';
function reject(status, message) { throw Object.assign(new Error(message), {status}); }
function redirect(res, location) { res.writeHead(303, {Location:location}); res.end(); }

function participantFeedPath(world,identity) {
  const pathFor=slug=>'/in/'+encodeURIComponent(slug)+'/feed/';
  if (!identity) return pathFor(world.profile.slug);
  const records=identity.kind==='company'?world.companies:world.people;
  const record=records.find(row=>row.id===identity.id);
  if (!record) reject(409,'Choose an NPC again.');
  const slugFor=row=>row.slug || [row.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),row.id].filter(Boolean).join('-');
  const slug=slugFor(record);
  const taken=world.profile.slug===slug || [...world.people,...world.companies].some(row=>row!==record && slugFor(row)===slug);
  return pathFor(taken?slug+'~'+record.id:slug);
}

function page(res, title, body, session, status=200, adminTheme=session?.role==='admin') {
  const nav = session ? '<nav><a href="/account">'+escape(session.role)+'</a>'+form('/logout',button('Sign out'))+'</nav>' : '';
  res.writeHead(status, {'Content-Type':'text/html; charset=utf-8'});
  res.end('<!doctype html><html lang="en"'+(adminTheme?' class="admin-portal"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' · SimKedin</title><link rel="stylesheet" href="/portal.css"></head><body><header><a class="brand" href="/account">SimKedin</a>'+nav+'</header><main><h1>'+escape(title)+'</h1>'+body+'</main></body></html>');
}
async function fields(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') reject(415,'Expected a form.');
  let size=0;
  const chunks=[];
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>32768) reject(413,'Form is too large.');
    chunks.push(chunk);
  }
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString()));
}
function nameFrom(value) {
  const name=(value||'').trim();
  if (!name || name.length>80) reject(400,'Enter a simulation name of 1–80 characters.');
  return name;
}
async function createPortal({dataDir, serialize, readState, save, getState, seed, readClock, initializeInbox}) {
  const passwords = new Map();
  for (const role of roles) {
    const password=process.env['SIMKEDIN_'+role.toUpperCase()+'_PASSWORD'];
    if (!password || password.length<12) throw Error('Set a password of at least 12 characters for '+role);
    passwords.set(role,digest(password));
  }
  const indexFile=path.join(dataDir,'simulations.json');
  const storage=path.join(dataDir,'simulations');
  await mkdir(storage,{recursive:true});
  const worldFile=id => id==='default' ? path.join(dataDir,'state.json') : path.join(storage,id+'.json');
  let index=await readState(indexFile);
  if (!index) {
    index={active:'default',versions:[{id:'default',name:'First simulation',seed:getState().genesis||'g1',created:new Date().toISOString()}]};
    await save(index,indexFile);
  }
  const lookup=id=>index.versions.find(v=>v.id===id);
  if (index.active) {
    const migrationTime=(await readClock()).getTime();
    for (const v of index.versions) {
      v.open=v.id===index.active;
      if (!v.open) v.pausedAt=migrationTime;
    }
    delete index.active;
    await save(index,indexFile);
  }
  async function worldFor(id) {
    if (!lookup(id)) reject(404,'Simulation unavailable.');
    const world=await readState(worldFile(id));
    if (!world) throw Error('Missing simulation data.');
    return world;
  }
  const startupTime=await readClock();
  for (const version of index.versions) {
    const world=await worldFor(version.id);
    if (initializeInbox(world,simulationTime(version.id,startupTime,world))) {
      await save(world,worldFile(version.id));
    }
  }
  const feedFor=async session=>participantFeedPath(await worldFor(session.simulation),session.identity);
  const sessions=new Map();
  const attempts=new Map();
  const cleanup=setInterval(()=>{
    for (const [k,s] of sessions) if(s.expires<=Date.now()) sessions.delete(k);
    for (const [k,a] of attempts) if(a.expires<=Date.now()) attempts.delete(k);
  },60000);
  cleanup.unref();
  const secure=process.env.RAILWAY_ENVIRONMENT_ID || process.env.NODE_ENV==='production';
  const cookie=(token,seconds)=>'simkedin_session='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(secure?'; Secure':'');
  function checkSimulation(session,id) {
    const version=lookup(session.simulation);
    if (!version || session.simulation!==id || (!version.open && session.role!=='admin')) reject(409,'Simulation unavailable. Choose an active simulation.');
  }
  function simulationTime(id, clock, world) {
    const version=lookup(id);
    if (!version) reject(404,'Simulation unavailable.');
    return new Date((version.pausedAt ?? clock.getTime())-(version.pausedMs||0)+(world?._time?.offset||0));
  }
  function checkRunning(session,id) {
    checkSimulation(session,id);
    if (!lookup(id).open) reject(409,'This simulation is paused.');
  }
  function loginForm(version) {
    const title=version?escape(version.name):'Administrator access';
    const context=hidden('simulation',version?.id||'');
    return '<section class="card login"><h2>'+title+'</h2>'+form('/login',context+'<label>Username<input name="username" autocomplete="username" required autofocus></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>'+button('Sign in'))+'</section><a href="/login">All active simulations</a>';
  }
  function simulationList(res) {
    const cards=index.versions.filter(v=>v.open).map(v=>'<article><a href="/login?simulation='+encodeURIComponent(v.id)+'">'+escape(v.name)+'</a></article>').join('');
    page(res,'Active simulations','<section>'+(cards||'<p>No simulations are active.</p>')+'</section><a href="/login?admin=1">Administrator sign-in</a>');
  }
  function adminPage(res,session) {
    const options=datasets.map(v=>'<option>'+v+'</option>').join('');
    const rows=index.versions.map(v=>{
      const id=hidden('id',v.id);
      const live=v.open;
      const edit='<details><summary>Edit version</summary>'+form('/admin/rename',id+'<label>Name<input required maxlength="80" name="name" value="'+escape(v.name)+'"></label>'+button('Rename'))+form('/admin/clone',id+'<label>Copy name<input required maxlength="80" name="name" placeholder="New version name"></label>'+button('Clone current data'))+'</details>';
      return '<article><div class="version-info"><div class="version-title"><h3>'+escape(v.name)+'</h3><span class="status '+(live?'active':'paused')+'">'+(live?'Active':'Paused')+'</span></div><small>'+escape(v.seed)+' · '+escape(v.created.slice(0,10))+'</small></div><div class="tools"><a href="/admin/time?id='+encodeURIComponent(v.id)+'">Time machine</a>'+form('/admin/open',id+button('Open feed'))+form(live?'/admin/pause':'/admin/activate',id+button(live?'Pause':'Activate'))+'</div>'+edit+'</article>';
    }).join('');
    page(res,'Simulations','<section class="card"><h2>Create a simulation</h2>'+form('/admin/create','<label>Name<input required maxlength="80" name="name" placeholder="December hiring run"></label><label>Starting dataset<select name="seed">'+options+'</select></label>'+button('Create simulation'))+'</section><section><h2>Versions</h2>'+rows+'</section>',session);
  }
  async function manage(operation, data, clock) {
    const next=structuredClone(index);
    const now=clock.getTime();
    if (operation==='create' || operation==='clone') {
      const name=nameFrom(data.name);
      const source=lookup(data.id);
      if (operation==='clone' && !source) reject(404,'Simulation unavailable.');
      const key=operation==='clone'?source.seed:data.seed;
      if (!datasets.includes(key)) reject(400,'Unknown dataset.');
      const world=operation==='create'?await seed(key,clock):await worldFor(source.id);
      const id=randomUUID();
      await save(world,worldFile(id));
      next.versions.push({id,name,seed:key,open:false,pausedAt:now,pausedMs:source && operation==='clone'?now-simulationTime(source.id,clock).getTime():0,created:new Date().toISOString()});
    } else {
      const row=next.versions.find(v=>v.id===data.id);
      if (!row) reject(404,'Simulation unavailable.');
      if (operation==='rename') row.name=nameFrom(data.name);
      else if (operation==='activate') {
        if (!row.open && row.pausedAt!=null) row.pausedMs=(row.pausedMs||0)+Math.max(0,now-row.pausedAt);
        row.open=true; delete row.pausedAt;
      } else if (operation==='pause') {
        if (row.open) row.pausedAt=now;
        row.open=false;
      }
      else reject(404,'Action unavailable.');
    }
    await save(next,indexFile);
    index=next;
  }
  async function timeMachine(req,res,url,session) {
    const get=req.method==='GET';
    const data=get?{id:new URL(req.url,'http://localhost').searchParams.get('id')}:await fields(req);
    await serialize(async()=>{
      const version=lookup(data.id);
      if(!version)reject(404,'Simulation unavailable.');
      const world=await worldFor(version.id);
      const now=simulationTime(version.id,await readClock(),world).getTime();
      const timePage='/admin/time?id='+encodeURIComponent(version.id);
      const id=hidden('id',version.id);
      const name='<p>'+escape(version.name)+' · '+(version.open?'Active':'Paused')+'</p>';
      const revision=world._time?.revision||0;
      if(get && url==='/admin/time'){
        const control='<label>Dubai date and time<input type="datetime-local" step="1" name="target" required value="'+localTime(now)+'"></label>';
        page(res,'Time machine','<section class="card">'+name+form('/admin/time/preview',id+control+button('Preview jump'))+'</section><a href="/admin">Back to simulations</a>',session);return;
      }
      if(req.method!=='POST')reject(405,'Use the time machine form.');
      if(url==='/admin/time/preview'){
        const target=parseLocalTime(data.target),rewind=target<now;
        const before=counts(world);
        const reverted=jump(world,now,target);
        const after=counts(world);
        const removed=Object.keys(before).filter(k=>before[k]>after[k]).map(k=>'<li>'+escape(k)+': '+(before[k]-after[k])+'</li>').join('');
        const token=randomUUID();
        session.jump={id:version.id,target,rewind,revision,token};
        const details=rewind?'<p>Rewind to this time and discard later changes. Recorded updates to undo: '+reverted+'. For older imported data, rewinds use creation timestamps.</p>'+(removed?'<ul>'+removed+'</ul>':'<p>No dated content will be removed.</p>'):'<p>Advance the clock. Scheduled posts due by the new time will be visible.</p>';
        page(res,'Confirm time jump','<section class="card">'+name+'<p>'+localTime(now).replace('T',' ')+' → <strong>'+localTime(target).replace('T',' ')+'</strong> (Dubai)</p>'+details+form('/admin/time/apply',id+hidden('token',token)+button(rewind?'Confirm rewind':'Confirm jump'))+'<p><a href="'+timePage+'">Cancel</a></p></section>',session);return;
      }
      const plan=session.jump;
      if(url!=='/admin/time/apply'||!plan||plan.id!==version.id||plan.token!==data.token||plan.revision!==revision||plan.rewind!==(plan.target<now))reject(409,'The simulation or target changed. Preview the jump again.');
      jump(world,now,plan.target);
      await save(world,worldFile(version.id));
      delete session.jump;redirect(res,timePage);
    });
  }
  function actors(world,kind) {
    return kind==='company' ? world.companies : world.people;
  }
  function npcList(res, session, world) {
    const companies = new Map(world.companies.map(company => [company.id,company.name]));
    const section = (kind,title) => {
      const records = [...actors(world,kind)].sort((a,b)=>a.name.localeCompare(b.name));
      const cards = records.map(record=>{
        const detail = kind==='company' ? record.industry : [record.role,companies.get(record.company)].filter(Boolean).join(' · ');
        return '<li><button name="actor" value="'+escape(record.id)+'"><strong>'+escape(record.name)+
          '</strong><small>'+escape(detail||'')+'</small></button></li>';
      }).join('');
      const list = form('/simulant/select',hidden('simulation',session.simulation)+hidden('kind',kind)+'<ul class="npc-list">'+cards+'</ul>');
      return '<section id="'+kind+'" aria-label="'+title+'"><h2>'+title+' ('+records.length+')</h2>'+list+'</section>';
    };
    page(res,'Choose an NPC','<p>'+escape(lookup(session.simulation).name)+' · <a href="#person">People</a> · <a href="#company">Companies</a></p>'+section('person','People')+section('company','Companies'),session);
  }
  async function route(req,res,url,clock) {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
    const get=req.method==='GET';
    const post=req.method==='POST';
    if (get && url==='/health') {res.end('ok');return true;}
    if (get && url==='/portal.css') {res.setHeader('Content-Type','text/css');res.end(await readFile(path.join(__dirname,'portal.css')));return true;}
    if (post) {
      let origin;
      try { origin=new URL(req.headers.origin); } catch {}
      if (origin?.host!==req.headers.host || !['https:','http:'].includes(origin?.protocol)) reject(403,'Same-origin request required.');
    }
    const token=/(?:^|;\s*)simkedin_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
    let session=sessions.get(token);
    if (session?.expires<=Date.now()) {sessions.delete(token);session=null;}
    if (url==='/login' && get) {
      const params=new URL(req.url,'http://localhost').searchParams;
      const version=lookup(params.get('simulation'));
      if(session) redirect(res,'/account');
      else if(version?.open) page(res,'Sign in',loginForm(version));
      else if(params.get('admin')==='1') page(res,'Sign in',loginForm(null),null,200,true);
      else simulationList(res);
      return true;
    }
    if (url==='/login' && post) {
      const data=await fields(req);
      const version=lookup(data.simulation);
      if (data.simulation && !version?.open) {simulationList(res);return true;}
      const ip=secure ? String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').at(-1).trim() : req.socket.remoteAddress;
      let attempt=attempts.get(ip);
      if (!attempt || attempt.expires<=Date.now()) {attempt={count:0,expires:Date.now()+60000};attempts.set(ip,attempt);}
      if (attempt.count>=20) reject(429,'Try again in a minute.');
      const match=timingSafeEqual(passwords.get(data.username)||Buffer.alloc(32),digest(data.password||''));
      if (!match || !passwords.has(data.username) || (!version && data.username!=='admin')) {attempt.count++;page(res,'Sign in','<p role="alert">Incorrect username or password.</p>'+loginForm(version),null,401,!version);return true;}
      const next=randomBytes(32).toString('hex');
      if (token) sessions.delete(token);
      const signedIn={role:data.username,simulation:version?.id||null,expires:Date.now()+ttl};
      sessions.set(next,signedIn);
      res.setHeader('Set-Cookie',cookie(next,ttl/1000));
      redirect(res,signedIn.role==='user'?await feedFor(signedIn):signedIn.role==='admin'?'/admin':'/simulant/npcs');return true;
    }
    if (!session) {
      if (!get || url.startsWith('/api/')) reject(401,'Sign in to continue.');
      redirect(res,'/login');return true;
    }
    if (post && url==='/logout') {sessions.delete(token);res.setHeader('Set-Cookie',cookie('',0));redirect(res,'/login');return true;}
    if(session.role!=='admin' && !lookup(session.simulation)?.open){
      if(get && !url.startsWith('/api/')) page(res,'Simulation paused','<p>'+escape(lookup(session.simulation)?.name||'This simulation')+' will be available again when the admin activates it.</p><a href="/account">Check again</a>',session);
      else reject(409,'This simulation is paused.');
      return true;
    }
    req.portalSession=session;
    if (get && (/^\/feed\/?$/.test(url) || /^\/in\/[^/]+\/feed\/?$/.test(url))) {
      if (!session.simulation) {redirect(res,'/admin');return true;}
      if (session.role==='simulant' && !session.identity) {redirect(res,'/simulant/npcs');return true;}
      const canonical=await feedFor(session);
      if (url!==canonical) {
        redirect(res,canonical+new URL(req.url,'http://localhost').search);
        return true;
      }
    }
    const home={admin:'/admin',user:'/feed/',simulant:'/simulant'}[session.role];
    if (get && (url==='/account'||url==='/')) {
      if(session.role==='user' && url==='/account') page(res,'Your simulation','<section class="card"><h2>'+escape(lookup(session.simulation).name)+'</h2><a class="button" href="'+await feedFor(session)+'">Open feed</a></section>',session);
      else redirect(res,home);
      return true;
    }
    if (url==='/admin'||url.startsWith('/admin/')) {
      if(session.role!=='admin') reject(403,'Administrator access required.');
      if(get && url==='/admin') adminPage(res,session);
      else if(['/admin/time','/admin/time/preview','/admin/time/apply'].includes(url))await timeMachine(req,res,url,session);
      else if(post && url==='/admin/open'){
        const data=await fields(req);
        if(!lookup(data.id)) reject(404,'Simulation unavailable.');
        session.simulation=data.id;redirect(res,await feedFor(session));
      } else if(post && ['/admin/create','/admin/clone','/admin/activate','/admin/pause','/admin/rename'].includes(url)) {
        const data=await fields(req);await serialize(()=>manage(url.split('/')[2],data,clock));redirect(res,'/admin');
      } else reject(404,'Unknown admin page.');
      return true;
    }
    if(session.role==='simulant') {
      const identity=session.identity;
      const selected=identity?.simulation===session.simulation;
      if(get && url==='/simulant') redirect(res,selected?await feedFor(session):'/simulant/npcs');
      else if(get && url==='/simulant/npcs') npcList(res,session,await worldFor(session.simulation));
      else if(post && url==='/simulant/select') {
        const data=await fields(req);
        const feed=await serialize(async ()=>{
          checkSimulation(session,data.simulation);
          const world=await worldFor(session.simulation);
          if (!['person','company'].includes(data.kind) || !actors(world,data.kind).some(a=>a.id===data.actor)) reject(400,'Choose a listed NPC.');
          delete session.profileEdit;
          session.identity={simulation:session.simulation,kind:data.kind,id:data.actor};
          return participantFeedPath(world,session.identity);
        });
        redirect(res,feed);
      } else if (!selected) {
        if (!get || url.startsWith('/api/')) reject(409,'Choose an NPC first.');
        redirect(res,'/simulant/npcs');
      } else if (get && url==='/profile-form.js'){
        res.setHeader('Content-Type','text/javascript');res.end(await readFile(path.join(__dirname,'profile-form.js')));
      } else if ([ '/simulant/profile','/simulant/profile/confirm','/simulant/profile/update' ].includes(url)) {
        await serialize(async ()=>{
          checkRunning(session,session.simulation);
          const world=await worldFor(session.simulation);
          const before=structuredClone(world);
          await profileRoute({req,res,url,session,world,page,redirect,saveWorld:async updated=>{
            trackChanges(before,updated,simulationTime(session.simulation,await readClock(),before));
            await save(updated,worldFile(session.simulation));
          }});
        });
      } else if ((post && url==='/api/action') || (get && (['/api/state','/api/messages','/messaging','/app.js','/style.css','/mynetwork/invitation-manager/','/mynetwork/invitation-manager/sent/'].includes(url) || /^\/(feed|assets|in|company|messaging|p)\//.test(url)))) {
        req.npcSession=session;
        return false;
      } else reject(403,'This page is unavailable to simulants.');
      return true;
    }
    return false;
  }
  return {route,checkRunning,worldFor,worldFile,simulationTime};
}
module.exports={createPortal,participantFeedPath};
