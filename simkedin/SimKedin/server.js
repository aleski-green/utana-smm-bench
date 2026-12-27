const http = require('node:http');
const {randomUUID, randomBytes, timingSafeEqual, createHash} = require('node:crypto');
const {isDeepStrictEqual:equal} = require('node:util');
const {mkdir, readFile, rename, writeFile, stat} = require('node:fs/promises');
const {homedir} = require('node:os');
const path = require('node:path');

const root = __dirname;
const defaultStateDir = process.platform === 'darwin'
  ? path.join(homedir(), 'Library', 'Application Support', 'SimKedin')
  : path.join(process.env.XDG_STATE_HOME || path.join(homedir(), '.local', 'state'), 'simkedin');
const dataDir = process.env.SIMKEDIN_DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || defaultStateDir;
const starterName = 'simulated-data-s1.json';
const worldDirectory = path.join(dataDir, 'simulations');
const stateFile = path.join(worldDirectory, starterName);
let starter;

async function loadStarter() {
  const stored = path.join(dataDir, starterName);
  const current = await readState(stored);
  if (current) return current;
  const bundled = await readState(path.join(root, '..', 'data', starterName));
  if (!bundled) throw Error('Provide the S1 starter at ' + stored + ' or in simkedin/data/.');
  await save(bundled, stored);
  return bundled;
}

// A successful rename is atomic. A restarted migration can reuse its destination.
async function moveLegacyWorld(oldPath, newPath) {
  const exists = async file => {
    try { await stat(file); return true; }
    catch (error) { if (error.code === 'ENOENT') return false; throw error; }
  };
  if (!await exists(oldPath)) return;
  if (await exists(newPath)) throw Error('Conflicting world files: ' + oldPath + ' and ' + newPath);
  await rename(oldPath, newPath);
}

const clockFile = process.env.SIMKEDIN_CLOCK_FILE || path.join(root, 'timeMachine.toml');

async function readClock() {
  const config = await readFile(clockFile, 'utf8');
  const setting = config.replace(/#[^\n]*/g, '').trim();
  if (/^now[ \t]*=[ \t]*"realtime"$/.test(setting)) return new Date();
  const match = /^now[ \t]*=[ \t]*([+-]?(?:0|[1-9](?:_?[0-9])*))$/.exec(setting);
  if (!match) throw Error('Invalid clock setting');
  const date = new Date(Number(match[1].replaceAll('_', '')) * 1000);
  if (!Number.isFinite(date.getTime())) throw Error('Timestamp out of range');
  return date;
}

async function readState(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function save(state, file = stateFile) {
  const temporary = file + '.tmp';
  await writeFile(temporary, JSON.stringify(state, null, 2));
  await rename(temporary, file);
}

const socialFixturesVersion = 3;
function ensureSocialFixtures(world) {
  if (!world.searchVerticals) world.searchVerticals = structuredClone(starter.searchVerticals);
  if ((world.socialFixturesVersion || 0) < 2) {
    const shared=world.posts.find(post=>post.id==='post2');
    if(shared && !shared.layout)shared.layout='shared';
    const contact = world.people.find(person => person.id === 'p18');
    if (contact?.connection === 'none' && !world.invitations.some(invite => invite.person === contact.id)) contact.connection = 'connected';
    const post = world.posts.find(post => post.id === 'post19');
    if (post && !post.authorType && post.author !== 'me') post.authorType = 'company';
  }
  if ((world.socialFixturesVersion || 0) < 3) {
    const existing = new Set(world.posts.map(post => post.id));
    const additions = starter.posts.filter(post => post.id.startsWith('field-note-') && !existing.has(post.id)).map(post => structuredClone(post));
    // Keep the leading feed fixtures in place and surface a few new threads on the first page.
    world.posts.splice(8, 0, ...additions.slice(0, 4));
    world.posts.push(...additions.slice(4));
    world.socialFixturesVersion = socialFixturesVersion;
  }
}

function initializeInbox(world, clock) {
  if (world.inboxInitialized) return false;
  const messages = world.messages ??= [];
  const welcome = starter.messages.find(message => message.id === 'welcome-ali');
  const existing = messages.find(message => message.id === welcome.id);
  if (existing && !existing.at) existing.at = clock.toISOString();
  if (!messages.some(message => message.recipient === 'me' && Date.parse(message.at) <= clock.getTime())) {
    messages.push({...welcome, at: clock.toISOString()});
  }
  world.inboxInitialized = true;
  return true;
}

async function loadOrCreateState() {
  await mkdir(worldDirectory, {recursive: true});
  starter = await loadStarter();
  await moveLegacyWorld(path.join(dataDir, 'state.json'), stateFile);
  const saved = await readState(stateFile);
  if (saved) {
    delete saved.clock;
    if ((saved.socialFixturesVersion || 0) < socialFixturesVersion || !saved.searchVerticals) { ensureSocialFixtures(saved); await save(saved); }
    return saved;
  }

  const legacy = await readState(path.join(dataDir, 'run.json'));
  const defaults = structuredClone(starter);
  const world = legacy?.world || defaults;
  if (legacy?.world) {
    world.applicationDrafts ??= [];
    world.feedRecommendations ??= defaults.feedRecommendations;
    for (const key of ['people', 'companies', 'jobs', 'posts']) {
      const records = new Map(world[key].map(record => [record.id, record]));
      for (const record of defaults[key]) {
        records.set(record.id, {...record, ...records.get(record.id)});
      }
      world[key] = [...records.values()];
    }
    for (const key of ['events', 'approvals', 'confirmations', 'violations', 'draftRevision']) delete world[key];
    for (const post of [...world.posts, ...world.scheduled]) {
      delete post.draftSignature;
      delete post.confirmationId;
    }
    for (const post of world.scheduled) post.at = post.schedule;
  }
  delete world.clock;
  ensureSocialFixtures(world);
  await save(world);
  return world;
}

let state;

function json(response, status, value) {
  response.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store'
  });
  response.end(JSON.stringify(value));
}

async function readAction(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 12_000_000) throw Error('File too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json'
};
const assets = require('../ui/assets.json');

function publicFile(pathname) {
  if (pathname === '/data/views.json') return '../ui/views.json';
  if (pathname === '/app.js' || pathname === '/style.css') return pathname.slice(1);
  if (pathname === '/' || pathname === '/index.html'
    || /^\/(?:feed|in|company|search|jobs|jobs-tracker|my-items|mynetwork|notifications|messaging|sites)(?:\/|$)/.test(pathname)) return 'index.html';
}

// HTTP requests and serialized world updates.
let writes = Promise.resolve();
function serialize(operation) {
  const result = writes.then(operation);
  writes = result.catch(() => {});
  return result;
}

let portal;
function update(action, payload, clock, request) {
  return serialize(async () => {
    const simulation=request.portalSession?.simulation;
    if (portal) portal.checkRunning(request.portalSession,request.headers['x-simulation']);
    const actor=request.npcSession?.identity;
    if (request.headers['x-actor'] && !actor) throw Object.assign(Error('Account changed. Reload the feed.'),{status:409});
    if (actor) {
      if (actor.simulation!==simulation || actor.id!==request.headers['x-actor']) throw Object.assign(Error('NPC changed. Reload the feed.'),{status:409});
      const social=['draft','discard-draft','publish','react','comment','send-message','invite','withdraw','accept-invite'].includes(action);
      const commentReaction=action==='comment-option' && ['comment-like','comment-react'].includes(payload?.operation);
      if (!social && !commentReaction) throw Object.assign(Error('This action is unavailable to simulants.'),{status:403});
    }
    const before = portal ? await portal.worldFor(simulation) : state;
    if (portal && Number(request.headers['x-timeline']||0)!==(before._time?.epoch||0)) throw Object.assign(Error('Simulation time changed. Reload the feed.'),{status:409});
    if (portal) clock=portal.simulationTime(simulation,await readClock(),before);
    const updated = structuredClone(before);
    const result = apply(updated, action, payload, clock.toISOString(), actor);
    if(portal)trackChanges(before,updated,clock);
    await save(updated,portal ? portal.worldFile(simulation) : stateFile);
    if (!portal) state = updated;
    return {result, state: appState(updated, clock, actor, request.portalSession)};
  });
}

const server = http.createServer(async (request, response) => {
  response.sendDate = false;
  let clock;
  try {
    clock = await readClock();
  } catch {
    return json(response, 503, {error: 'Unable to read timeMachine.toml: set now to "realtime" or an integer Unix timestamp in range.'});
  }
  response.setHeader('Date', clock.toUTCString());
  const {pathname} = new URL(request.url, 'http://localhost');
  try {
    if (portal && await portal.route(request, response, pathname, clock)) return;
    const simulation=request.portalSession?.simulation;
    const readWorld=()=>portal ? portal.worldFor(simulation) : state;
    const requestTime=world=>{
      const time=simulation?portal.simulationTime(simulation,clock,world):clock;
      response.setHeader('Date',time.toUTCString());
      return time;
    };
    const share = /^\/p\/([^/]+)\/?$/.exec(pathname);
    if (request.method === 'GET' && share) {
      const id=decodeURIComponent(share[1]);
      if(!(await readWorld()).posts.some(post=>post.id===id))return json(response,404,{error:'Post unavailable'});
      response.writeHead(302,{Location:'/feed/update/'+encodeURIComponent(id)+'/'});
      return response.end();
    }
    if (request.method === 'GET' && pathname === '/api/messages') {
      const world=await readWorld();
      const actor=request.npcSession?.identity;
      return json(response,200,{simulationId:simulation,actor:actor?.id,timelineEpoch:world._time?.epoch||0,
        messages:mailbox(world,actor,requestTime(world).getTime())});
    }
    if (request.method === 'GET' && pathname === '/api/state') {
      const world=await readWorld();
      return json(response, 200, appState(world, requestTime(world), request.npcSession?.identity, request.portalSession));
    }
    if (request.method === 'POST' && pathname === '/api/action') {
      const {action, payload} = await readAction(request);
      return json(response, 200, await update(action, payload, clock, request));
    }
    if (request.method === 'GET' && pathname === '/api/profile.pdf') {
      const pdf = profilePDF((await readWorld()).profile);
      response.writeHead(200, {
        'content-type': 'application/pdf',
        'content-disposition': 'attachment; filename=Profile.pdf',
        'cache-control': 'no-store'
      });
      return response.end(pdf);
    }

    if (request.method === 'GET' && pathname.startsWith('/assets/')) {
      const name = pathname.slice('/assets/'.length);
      if (!Object.hasOwn(assets, name)) return json(response, 404, {error: 'Not found'});
      const {type, content} = assets[name];
      response.writeHead(200, {'content-type': type, 'cache-control': 'no-store'});
      return response.end(content);
    }

    const file = request.method === 'GET' && publicFile(pathname);
    if (!file) return json(response, 404, {error: 'Not found'});
    const content = await readFile(path.join(root, file));
    response.writeHead(200, {
      'content-type': types[path.extname(file)],
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'"
    });
    response.end(content);
  } catch (error) {
    const status = error.status || (error.code === 'ENOENT' ? 404 : error.code ? 500 : 400);
    json(response, status, {error: status === 500 ? 'Unable to save or read data' : error.message});
  }
});

function seedWorld(clock) {
  const world = structuredClone(starter);
  initializeInbox(world, clock);
  return world;
}

async function start() {
  if (process.env.RAILWAY_ENVIRONMENT_ID && !process.env.RAILWAY_VOLUME_MOUNT_PATH) {
    throw Error('Attach a persistent Railway volume before starting SimKedin.');
  }
  state = await loadOrCreateState();
  if (process.env.SIMKEDIN_PORTAL === '1' || process.env.RAILWAY_ENVIRONMENT_ID) {
    portal = await createPortal();
  } else if (initializeInbox(state, await readClock())) {
    await save(state);
  }
  const port = Number(process.env.PORT || 4173);
  server.listen(port, portal && process.env.RAILWAY_ENVIRONMENT_ID ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`SimKedin running at http://localhost:${server.address().port}/feed/`);
  });
}

// Participant views and simulation actions.
const clone = value => structuredClone(value);
const demand = (ok,message) => { if(!ok) throw Error(message); };
const findPost = (state,id,now) => state.posts.find(post => post.id===id)
  || state.scheduled.find(post => post.id===id && Date.parse(post.schedule)<=Date.parse(now));

function mailbox(world,actor,now) {
  const owner=actor?.id||'me';
  return (world.messages||[]).flatMap(message=>{
    const sender=message.sender||'me'; // Older messages were all sent by the user.
    if ((sender!==owner && message.recipient!==owner) || Date.parse(message.at)>now) return [];
    return [{...message,sender,peer:sender===owner?message.recipient:sender}];
  });
}

function appState(state, clock, actor, session) {
  const simulation=session?.simulation;
  const now = clock.getTime();
  const {seq, genesis, populationVersion, inboxInitialized, _time, ...publicWorld} = state;
  const view=clone(publicWorld);
  view.clock = clock.toISOString();
  if (simulation) {view.sessionRole=session.role;view.simulationId=simulation;view.feedPath=participantFeedPath(state,actor);view.timelineEpoch=_time?.epoch||0;}
  const due = view.scheduled.filter(post => Date.parse(post.schedule) <= now);
  view.scheduled = view.scheduled.filter(post => Date.parse(post.schedule) > now);
  view.posts.unshift(...due.sort((a,b) => Date.parse(b.schedule) - Date.parse(a.schedule)));
  for (const record of [...view.jobs,...view.posts,...view.scheduled]) delete record.fail;
  const drafts=view.npcDrafts||{};
  delete view.npcDrafts;
  for (const post of view.posts) {
    for (const comment of post.comments||[]) {
      if(actor && comment.memberReactions)comment.memberReactions=comment.memberReactions.filter(r=>!r.at || Date.parse(r.at)<=now);
      const entries=comment.memberReactions||[];
      if (actor) {
        const mine=entries.find(r=>r.author===actor.id);
        comment.otherReactions=(comment.otherReactions||0)+entries.length-(mine?1:0)+(comment.reaction||comment.liked?1:0);
        comment.reaction=mine?.kind||null;
        delete comment.liked;
      } else if (entries.length) comment.otherReactions=(comment.otherReactions||0)+entries.length;
    }
  }
  view.messages=mailbox(state,actor,now);
  const owner=actor?.id||'me';
  // Legacy invitations were sent by Ali and identify the recipient as person.
  const invitations=view.invitations.map(i=>({...i,sender:i.sender||'me',recipient:i.recipient||i.person}));
  view.invitations=invitations.filter(i=>i.sender===owner).map(i=>({...i,person:i.recipient}));
  view.receivedInvitations=invitations.filter(i=>i.recipient===owner && i.status==='pending');
  if (!actor) return view;
  const member=(actor.kind==='company'?view.companies:view.people).find(p=>p.id===actor.id);
  const userConnection=member.connection||'none';
  for(const person of view.people){
    for(const key of ['connection','degree','following','blocked'])delete person[key];
  }
  for(const org of view.companies){delete org.following;delete org.connection;}
  const candidate=view.profile;
  const profile={...member,slug:member.slug||member.id,headline:member.role||member.tagline||member.industry,
    firstName:member.name,lastName:'',city:member.city||member.location||'',country:member.country||'',
    skills:member.skills||[],interests:member.interests||[],services:[],experience:member.experience||[],education:member.education||''};
  const candidateId=candidate.slug;
  view.people.push({id:candidateId,slug:candidateId,name:candidate.name,role:candidate.headline,city:candidate.city,country:candidate.country,skills:candidate.skills,about:candidate.about,education:candidate.education,experience:candidate.experience,images:candidate.images});
  view.posts=view.posts.filter(p=>p.available && Date.parse(p.at)<=now).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  for (const post of view.posts) {
    // Keep legacy reply references stable when filtering the visible thread.
    post.comments=(post.comments||[]).map((c,i)=>({...c,id:c.id||'legacy-'+i})).filter(c=>!c.hidden && (!c.at || Date.parse(c.at)<=now));
    if(post.memberReactions)post.memberReactions=post.memberReactions.filter(r=>!r.at || Date.parse(r.at)<=now);
    if (post.author==='me') post.author=candidateId;
    if (post.reaction) (post.memberReactions??=[]).push({author:candidateId,kind:post.reaction});
    post.reaction=post.memberReactions?.find(r=>r.author===actor.id)?.kind||null;
    for (const comment of post.comments||[]) if(comment.author==='me') comment.author=candidateId;
  }
  return {actor:{id:actor.id,kind:actor.kind,name:member.name},profile,people:view.people,companies:view.companies,
    receivedInvitations:view.receivedInvitations,invitations:view.invitations,noteLength:view.limits.noteLength,
    messages:view.messages,messagingUser:{connection:userConnection,id:'me',name:candidate.name,slug:candidate.slug},
    posts:view.posts,draft:drafts[actor.id]||null,scheduled:view.scheduled.filter(p=>p.author===actor.id),
    clock:view.clock,sessionRole:view.sessionRole,simulationId:view.simulationId,feedPath:view.feedPath,timelineEpoch:view.timelineEpoch,
    companyOpenings:view.jobs.filter(job=>!job.closed)
      .map(({company,title,city,mode})=>({company,title,city,mode})),
    jobs:[],activity:[],applications:[],applicationDrafts:[],savedJobs:[],notifications:[]};

}

function validateMentions(state, text, mentions = []) {
  demand(Array.isArray(mentions), 'Invalid mentions');
  let end = 0;
  return mentions.map(({id, start}) => {
    const entity = [...state.people, ...state.companies].find(row => row.id === id) || (id===state.profile.slug && state.profile);
    demand(entity && Number.isInteger(start) && start >= end &&
      text.slice(start, start + entity.name.length) === entity.name, 'Invalid mention');
    end = start + entity.name.length;
    return {id, start};
  });
}

function setActorReaction(item,actor,kind,at) {
  if (!actor) {item.reaction=kind;return;}
  const others=(item.memberReactions||[]).filter(r=>r.author!==actor.id);
  if (kind) others.push({author:actor.id,authorType:actor.kind,kind,at});
  item.memberReactions=others;
}
function apply(s,action,p={},now,actor){
 const owner=actor ? (s.npcDrafts??={}) : s;
 const draftKey=actor?.id||'draft';
 const authorship=actor ? {author:actor.id,authorType:actor.kind} : {author:'me'};
 let result={};
 switch(action){
 case 'profile': {
  const allowed=['firstName','lastName','additionalName','headline','city','country','industry','about','skills','experience','education','interests','preferences'];
  for(const k of Object.keys(p)) demand(allowed.includes(k),'Unknown profile field');
  if('headline'in p)demand(p.headline.trim().length>0 && p.headline.length<=220,'Headline must contain 1–220 characters');
  if('about'in p)demand(p.about.length<=2600,'About is too long');
  Object.assign(s.profile,clone(p));s.profile.name=`${s.profile.firstName}${s.profile.additionalName?' ('+s.profile.additionalName+')':''} ${s.profile.lastName}`;break;
 }
 case 'profile-image': {
  demand(['avatar','cover'].includes(p.kind),'Unknown profile image');
  const image=p.image;
  demand(typeof image?.name==='string'&&image.name.trim(),'Choose an image');
  demand(typeof image.type==='string'&&/^image\/[a-z0-9.+-]+$/i.test(image.type),'Choose an image');
  const prefix='data:'+image.type+';base64,';
  const encoded=typeof image.data==='string'&&image.data.startsWith(prefix)?image.data.slice(prefix.length):'';
  demand(encoded.length>0&&/^[a-z0-9+/]+={0,2}$/i.test(encoded),'Choose an image');
  const size=Buffer.from(encoded,'base64').length;
  demand(size>0&&size<=5_000_000,'Choose an image smaller than 5 MB');
  s.profile.images??={};
  s.profile.images[p.kind]={name:image.name,type:image.type,size,data:image.data};
  break;
 }
 case 'save-job': {demand(s.jobs.some(j=>j.id===p.id),'Job not found');s.savedJobs=s.savedJobs.includes(p.id)?s.savedJobs.filter(j=>j!==p.id):[...s.savedJobs,p.id];break;}
 case 'application-note': {const a=s.applications.find(a=>a.id===p.id);demand(a,'Application not found');demand(typeof p.text==='string'&&p.text.length<=2000,'Note must be at most 2000 characters');a.note=p.text;break;}
 case 'save-application': {demand(s.jobs.some(j=>j.id===p.job),'Job not found');s.applicationDrafts??=[];s.applicationDrafts=s.applicationDrafts.filter(a=>a.job!==p.job);s.applicationDrafts.push({...clone(p),at:now});break;}
 case 'discard-application': s.applicationDrafts=(s.applicationDrafts||[]).filter(a=>a.job!==p.job);break;
 case 'apply': {
  const j=s.jobs.find(j=>j.id===p.job);demand(j,'Job not found');demand(!j.closed,'This job is no longer accepting applications');demand(j.easy,'Apply on company website');demand(!j.fail,'We could not submit your application. Please try again later.');
  demand(!s.applications.some(a=>a.job===j.id&&a.status==='submitted'),'You already applied to this job');
  demand(p.firstName?.trim()&&p.lastName?.trim()&&(!j.phoneRequired||p.phone?.trim())&&p.email?.includes('@'),'Complete your contact information');demand(p.resume?.name,'A résumé is required');
  if(j.requiresAnswer)demand(String(p.answer||'').trim(),'Answer the required screening question');
  if(p.followCompany===true)s.companies.find(c=>c.id===j.company).following=true;
  const a={...clone(p),id:`app-${++s.seq}`,requisition:j.requisition,status:'submitted',at:now};s.applications.push(a);s.applicationDrafts=(s.applicationDrafts||[]).filter(a=>a.job!==j.id);result={id:a.id};s.notifications.unshift({text:`Your application was sent to ${s.companies.find(c=>c.id===j.company).name}`,at:now});break;
 }
 case 'draft': {demand(typeof p.text==='string'&&p.text.length<=3000,'Post must be at most 3,000 characters');if(p.image)demand(p.image.type?.startsWith('image/'),'Choose an image');const draft={text:p.text,mentions:validateMentions(s,p.text,p.mentions),image:p.image||null,schedule:p.schedule||null};owner[draftKey]=draft;break;}
 case 'discard-draft': owner[draftKey]=null;break;
 case 'publish': {
  const d=owner[draftKey];demand(d?.text?.trim(),'Write a post first');
  if(d.schedule)demand(Date.parse(d.schedule)>Date.parse(now),'Choose a future date and time');
  const post={id:`post-${++s.seq}`,...authorship,...(actor?.kind==='company'?{company:actor.id}:{}),...clone(d),at:d.schedule||now,reaction:null,comments:[],available:true};
  if(d.schedule){post.createdAt=now;s.scheduled.push(post);}else s.posts.unshift(post);
  owner[draftKey]=null;result={id:post.id};break;
 }
 case 'invite': {
  const sender=actor?.id||'me', recipient=p.person;
  demand(!actor || recipient==='me','Choose the user in this simulation.');
  const peer=actor?.id||recipient;
  const member=s.people.find(x=>x.id===peer)||s.companies.find(x=>x.id===peer);
  demand(member,'Profile not found');
  demand(actor || member.canInvite!==false,'This member is not accepting invitations');
  demand((member.connection||'none')==='none','An invitation or connection already exists');
  demand(typeof p.note==='string'&&p.note.length<=s.limits.noteLength,`Your note must be at most ${s.limits.noteLength} characters`);
  if(!actor && p.note){demand(s.limits.notes>0,'You have reached your personalized invitation limit');s.limits.notes--;}
  member.connection='pending';
  s.invitations.push({id:`inv-${++s.seq}`,person:peer,sender,recipient,note:p.note,status:'pending',at:now});
  break;
 }
 case 'accept-invite':
 case 'withdraw': {
  const owner=actor?.id||'me',accept=action==='accept-invite';
  const inv=s.invitations.find(i=>i.status==='pending' && (accept
    ? (i.recipient||i.person)===owner && i.id===p.id
    : (i.sender||'me')===owner && (i.recipient||i.person)===p.person));
  demand(inv,'No pending invitation');
  const peer=inv.person;
  const member=s.people.find(x=>x.id===peer)||s.companies.find(x=>x.id===peer);
  inv.status=accept?'accepted':'withdrawn';
  member.connection=accept?'connected':'none';
  break;
 }
 case 'follow': {const c=s.companies.find(x=>x.id===p.company);demand(c,'Company not found');c.following=!c.following;break;}
 case 'react': {const post=findPost(s,p.post,now);demand(post?.available,'This post is no longer available');demand(!post.fail,'Your reaction could not be saved. Please try again later.');demand(['Like','Celebrate','Support','Love','Insightful','Funny',null].includes(p.reaction),'Unknown reaction');setActorReaction(post,actor,p.reaction,now);break;}
 case 'comment': {
  const post=findPost(s,p.post,now);demand(post?.available,'Post unavailable');demand(typeof p.text==='string' && (p.text.trim() || p.image),'Write a comment or add a photo');
  if(p.image)demand(p.image.type?.startsWith('image/') && typeof p.image.name==='string' &&
    typeof p.image.data==='string' && p.image.data.startsWith('data:'+p.image.type+';base64,') &&
    p.image.data.length<=6700000,'Invalid comment image');
  if(p.parent)demand(post.comments.some((c,i)=>(c.id||'legacy-'+i)===p.parent&&!c.hidden),'Comment unavailable');
  const comment={id:'comment-'+(++s.seq),...authorship,text:p.text,at:now};
  comment.mentions=validateMentions(s,p.text,p.mentions);
  if(p.image)comment.image=p.image;
  if(p.parent)comment.parent=p.parent;
  post.comments.push(comment);
  if (!actor) s.activity.push({id:'activity-'+(++s.seq),kind:'comment',post:p.post,text:p.text,at:now});break;
 }
 case 'comment-option': {
  const post=findPost(s,p.post,now),c=post?.comments.find((c,i)=>(c.id||'legacy-'+i)===p.comment);
  demand(post?.available&&c,'Comment unavailable');
  const author=(c.authorType==='company'?s.companies:s.people).find(member=>member.id===c.author);
  switch(p.operation){
   case 'comment-edit':demand(c.author==='me'&&p.text?.trim(),'Cannot edit this comment');c.text=p.text.trim();c.mentions=[];break;
   case 'comment-delete':demand(c.author==='me','Cannot delete this comment');c.hidden=true;break;
   case 'comment-like': {
    const previous=actor?c.memberReactions?.find(r=>r.author===actor.id):c.reaction||c.liked;
    setActorReaction(c,actor,previous?null:'Like',now);if(!actor)delete c.liked;break;
   }
   case 'comment-react':demand(['Like','Celebrate','Support','Love','Insightful','Funny'].includes(p.reaction),'Unknown reaction');setActorReaction(c,actor,p.reaction,now);if(!actor)delete c.liked;break;
   case 'comment-report':c.reported=true;break;
   case 'comment-feedback':c.feedback='ai';break;
   case 'comment-hide':c.hidden=true;break;
   case 'comment-unhide':demand(c.author!=='me','Cannot restore a deleted comment');c.hidden=false;break;
   case 'follow-comment-author':demand(author,'Member unavailable');author.following=!author.following;break;
   case 'comment-block':demand(author,'Member unavailable');author.blocked=true;break;
   default:throw Error('Unknown comment option');
  }
  break;
 }
 case 'hide-post': {
  demand(findPost(s,p.post,now)?.available,'Post unavailable');
  s.hiddenPosts ??= [];
  if(!s.hiddenPosts.includes(p.post))s.hiddenPosts.push(p.post);
  break;
 }
 case 'unhide-post':s.hiddenPosts=(s.hiddenPosts||[]).filter(id=>id!==p.post);break;
 case 'send-message': {
  const sender=actor?.id||'me', recipient=p.recipient;
  const organization=s.companies.some(c=>c.id===recipient);
  if(actor) demand(recipient==='me','Choose the user in this simulation.');
  else demand(organization || s.people.some(person=>person.id===recipient),'Choose a person or company.');
  const text=String(p.text||'').trim();
  const history=s.messages||[];
  const existing=history.some(m=>((m.sender||'me')===sender && m.recipient===recipient) ||
    ((m.sender||'me')===recipient && m.recipient===sender));
  if(organization && (p.topic || !existing))demand(['Service request','Request a demo','Support','Careers','Other'].includes(p.topic) && text.length>=25 && text.length<=750,'Choose a topic and enter 25–750 characters');
  demand(text || p.post,'Write a message or share a post');
  if(p.post)demand(findPost(s,p.post,now)?.available,'Post unavailable');
  (s.messages??=[]).push({id:'message-'+(++s.seq),sender,recipient,topic:p.topic||'',post:p.post||null,text,at:now});
  break;
 }
 case 'repost': {
  demand(findPost(s,p.post,now)?.available,'Post unavailable');
  const text=p.text||'';
  const alreadyReposted=!text && s.activity.some(a=>a.kind==='repost' && a.post===p.post && !a.text);
  if(!alreadyReposted)s.activity.push({id:'activity-'+(++s.seq),kind:'repost',post:p.post,text,at:now});
  result={alreadyReposted};break;
 }
 default: throw Error('Unknown action');
 }
 return result;
}

// Small dependency-free, one-page PDF of the current profile.
function profilePDF(p){
 const safe=x=>String(x||'').normalize('NFKD').replace(/[^\x20-\x7e]/g,' ').replace(/([\\()])/g,'\\$1');
 const lines=[p.name,p.headline,p.city+', '+p.country,p.email,'','Experience',...p.experience.flatMap(e=>[e.title+' - '+e.company,e.description||'']),'','Education',p.education,'','Skills',p.skills.join(', ')];
 const wrapped=lines.flatMap(line=>{const words=safe(line).split(' '),out=[];let row='';for(const word of words){if((row+' '+word).length>85){out.push(row);row=word;}else row+=(row?' ':'')+word;}out.push(row);return out;}).slice(0,46);
 const content='BT /F1 12 Tf 50 790 Td 16 TL '+wrapped.map((line,i)=>(i?'T* ':'')+'('+line+') Tj').join('\n')+' ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`];
 let pdf='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}const xref=Buffer.byteLength(pdf);pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Buffer.from(pdf);
}

// Simulation clock and rewind history.
const localFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dubai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const localTime=date=>localFormat.format(date).replace(' ','T');
function parseLocalTime(value){
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(value))throw Error('Enter a valid Dubai date and time.');
  const full=value.length===16?value+':00':value;
  const time=new Date(full+'+04:00');
  if(!Number.isFinite(time.getTime())||localTime(time)!==full)throw Error('Invalid Dubai date or time.');
  return time.getTime();
}
// Store undo operations for changed fields. A new feed post needs only one inverse splice.
function diff(old,next,path,ops){
  if(equal(old,next))return;
  if(Array.isArray(old)&&Array.isArray(next)){
    if(old.length===next.length){old.forEach((v,i)=>diff(v,next[i],[...path,i],ops));return;}
    let start=0,end=0;
    while(start<Math.min(old.length,next.length)&&equal(old[start],next[start]))start++;
    while(end<Math.min(old.length,next.length)-start&&equal(old.at(-1-end),next.at(-1-end)))end++;
    ops.push({path,splice:[start,next.length-start-end],items:old.slice(start,old.length-end)});return;
  }
  if(old && next && typeof old==='object' && typeof next==='object' && !Array.isArray(old)&&!Array.isArray(next)){
    for(const k of new Set([...Object.keys(old),...Object.keys(next)])){
      const child=[...path,k];
      if(!Object.hasOwn(old,k))ops.push({path:child,remove:true});
      else if(!Object.hasOwn(next,k))ops.push({path:child,value:old[k]});
      else diff(old[k],next[k],child,ops);
    }
    return;
  }
  ops.push({path,value:old});
}
function trackChanges(before,after,date){
  const {_time:oldTime,...previous}=before;
  const {_time,...current}=after;
  const ops=[];diff(previous,current,[],ops);
  if(!ops.length)return;
  const meta=after._time??={};
  (meta.history??=[]).push({at:date.getTime(),ops});
  meta.revision=(meta.revision||0)+1;
}
function undo(world,ops){
  for(const op of ops){
    const parent=op.path.slice(0,-1).reduce((obj,key)=>obj[key],world);
    const key=op.path.at(-1);
    if(op.splice)parent[key].splice(...op.splice,...op.items);
    else if(op.remove)delete parent[key];
    else Object.defineProperty(parent,key,{value:op.value,writable:true,configurable:true,enumerable:true});
  }
}
function pruneDatedRecords(world,target){
  const keep=(item,field='at')=>!(Date.parse(item[field])>target);
  for(const key of ['posts','scheduled','jobs','applications','applicationDrafts','invitations','activity','messages','notifications']){
    if(!Array.isArray(world[key]))continue;
    world[key]=world[key].filter(item=>keep(item,key==='jobs'?'postedAt':key==='scheduled'&&item.createdAt?'createdAt':'at'));
  }
  const posts=new Set([...world.posts,...world.scheduled].map(p=>p.id));
  const jobs=new Set(world.jobs.map(j=>j.id));
  for(const p of [...world.posts,...world.scheduled]){
    p.comments=(p.comments||[]).filter(c=>keep(c));
    if(p.memberReactions)p.memberReactions=p.memberReactions.filter(r=>keep(r));
    for(const c of p.comments)if(c.memberReactions)c.memberReactions=c.memberReactions.filter(r=>keep(r));
  }
  for(const key of ['activity','messages'])if(world[key])world[key]=world[key].filter(x=>!x.post||posts.has(x.post));
  if(world.hiddenPosts)world.hiddenPosts=world.hiddenPosts.filter(id=>posts.has(id));
  if(world.savedJobs)world.savedJobs=world.savedJobs.filter(id=>jobs.has(id));
  for(const key of ['applications','applicationDrafts'])if(world[key])world[key]=world[key].filter(x=>jobs.has(x.job));
  for(const person of [...world.people,...world.companies])if(person.connection==='pending'&&!world.invitations.some(i=>i.person===person.id && i.status==='pending'))person.connection='none';
}
function jump(world,now,target){
  const meta=world._time??={};
  let reverted=0;
  if(target<now){
    const history=meta.history||[];
    while(history.length && history.at(-1).at>target){undo(world,history.pop().ops);reverted++;}
    // A second, earlier rewind must start from the original seeded arrays.
    const {_time,...baseline}=world;
    const original=structuredClone(baseline);
    pruneDatedRecords(world,target);
    const {_time:ignored,...pruned}=world;
    const ops=[];diff(original,pruned,[],ops);
    if(ops.length)(meta.history??=[]).push({at:target,ops});
  }
  meta.offset=(meta.offset||0)+target-now;
  meta.epoch=(meta.epoch||0)+1;
  meta.revision=(meta.revision||0)+1;
  return reverted;
}
function counts(world){
  const posts=[...world.posts,...world.scheduled],comments=posts.flatMap(p=>p.comments||[]);
  return {posts:posts.length,comments:comments.length,jobs:world.jobs.length,
    reactions:[...posts,...comments].reduce((sum,x)=>sum+(x.memberReactions?.length||0)+Number(Boolean(x.reaction||x.liked)),0),
    applications:world.applications.length,invitations:world.invitations.length,messages:world.messages?.length||0};
}

// Login, roles, and simulation management.
const roles = ['admin', 'user', 'simulant'];
const ttl = 12 * 60 * 60 * 1000;
const escape = value => String(value??'').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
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
  res.end('<!doctype html><html lang="en" class="portal'+(adminTheme?' admin-portal':'')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' · SimKedin</title><link rel="stylesheet" href="/style.css"></head><body><header><a class="brand" href="/account">SimKedin</a>'+nav+'</header><main><h1>'+escape(title)+'</h1>'+body+'</main></body></html>');
}
function userLoginPage(res, simulation, forget=false, error='', status=200) {
  res.writeHead(status, {'Content-Type':'text/html; charset=utf-8'});
  res.end(`<!doctype html><html lang="en" class="portal admin-portal user-login-page"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>User login · SimKedin</title><link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script>
    </head><body><main class="user-login-card"><h1>Welcome to SImKedIn a place for professional social interactions, jobs and projects</h1>
    <form id="user-login" method="post" action="/user_login" ${forget?'data-forget':''}>
    ${hidden('simulation',simulation||'')}
    <label>Login<input name="username" autocomplete="username" required autofocus></label>
    <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
    <p role="alert">${escape(error)}</p><button>Sign in</button></form></main></body></html>`);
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
async function createPortal() {
  const passwords = new Map();
  for (const role of roles) {
    const password=process.env['SIMKEDIN_'+role.toUpperCase()+'_PASSWORD'];
    if (!password || password.length<12) throw Error('Set a password of at least 12 characters for '+role);
    passwords.set(role,digest(password));
  }
  const indexFile=path.join(dataDir,'simulations.json');
  let index=await readState(indexFile);
  if (!index) {
    index={active:'default',versions:[{id:'default',name:'First simulation',number:1,created:new Date().toISOString()}]};
    await save(index,indexFile);
  }
  const numberedFile = number => path.join(worldDirectory,'simulated-data-s'+number+'.json');
  let lastNumber = Math.max(1,...index.versions.map(v=>v.number||0));
  let numbered = false;
  for (const version of index.versions) {
    if (version.number) continue;
    version.number = version.id==='default' ? 1 : ++lastNumber;
    if (version.id!=='default') {
      await moveLegacyWorld(path.join(worldDirectory,version.id+'.json'),numberedFile(version.number));
    }
    delete version.seed;
    numbered = true;
  }
  if (numbered) await save(index,indexFile);
  const lookup=id=>index.versions.find(v=>v.id===id);
  const worldFile=id=>numberedFile(lookup(id).number);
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
    return '<section class="card login"><h2>'+title+'</h2>'+form('/simulations',context+'<label>Username<input name="username" autocomplete="username" required autofocus></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>'+button('Sign in'))+'</section><a href="/simulations">All active simulations</a>'+(version?'<script type="module" src="/app.js"></script>':'');
  }
  function simulationList(res) {
    const cards=index.versions.filter(v=>v.open).map(v=>'<article><a href="/simulations?simulation='+encodeURIComponent(v.id)+'">'+escape(v.name)+'</a></article>').join('');
    page(res,'Active simulations','<section>'+(cards||'<p>No simulations are active.</p>')+'</section><a href="/simulations?admin=1">Administrator sign-in</a>');
  }
  function adminPage(res,session) {
    const rows=index.versions.map(v=>{
      const id=hidden('id',v.id);
      const live=v.open;
      const edit='<details><summary>Edit version</summary>'+form('/admin/rename',id+'<label>Name<input required maxlength="80" name="name" value="'+escape(v.name)+'"></label>'+button('Rename'))+form('/admin/clone',id+'<label>Copy name<input required maxlength="80" name="name" placeholder="New version name"></label>'+button('Clone current data'))+'</details>';
      return '<article><div class="version-info"><div class="version-title"><h3>'+escape(v.name)+'</h3><span class="status '+(live?'active':'paused')+'">'+(live?'Active':'Paused')+'</span></div><small>S'+v.number+' · '+escape(v.created.slice(0,10))+'</small></div><div class="tools"><a href="/admin/time?id='+encodeURIComponent(v.id)+'">Time machine</a>'+form('/admin/open',id+button('Open feed'))+form(live?'/admin/pause':'/admin/activate',id+button(live?'Pause':'Activate'))+'</div>'+edit+'</article>';
    }).join('');
    page(res,'Simulations','<section class="card"><h2>Create a simulation</h2>'+form('/admin/create','<label>Name<input required maxlength="80" name="name" placeholder="December hiring run"></label>'+button('Create simulation'))+'</section><section><h2>Versions</h2>'+rows+'</section>',session);
  }
  async function manage(operation, data, clock) {
    const next=structuredClone(index);
    const now=clock.getTime();
    if (operation==='create' || operation==='clone') {
      const name=nameFrom(data.name);
      const source=lookup(data.id);
      if (operation==='clone' && !source) reject(404,'Simulation unavailable.');
      const world=operation==='create'?seedWorld(clock):await worldFor(source.id);
      const id=randomUUID();
      const number=Math.max(...next.versions.map(v=>v.number))+1;
      await save(world,numberedFile(number));
      next.versions.push({id,name,number,open:false,pausedAt:now,pausedMs:source && operation==='clone'?now-simulationTime(source.id,clock).getTime():0,created:new Date().toISOString()});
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
    if (url==='/login' || url==='/login/') {
      redirect(res,'/user_login');
      return true;
    }
    if (get && url==='/health') {res.end('ok');return true;}
    if (get && (url==='/style.css' || url==='/app.js')) return false;
    if (post) {
      let origin;
      try { origin=new URL(req.headers.origin); } catch {}
      if (origin?.host!==req.headers.host || !['https:','http:'].includes(origin?.protocol)) reject(403,'Same-origin request required.');
    }
    const token=/(?:^|;\s*)simkedin_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
    let session=sessions.get(token);
    if (session?.expires<=Date.now()) {sessions.delete(token);session=null;}
    const userLogin=url==='/user_login';
    if (userLogin && get) {
      if (session) redirect(res,session.role==='user'?await feedFor(session):'/account');
      else {
        const forget=(req.headers.cookie||'').split(';').some(c=>c.trim()==='simkedin_session=signed-out');
        if (forget) res.setHeader('Set-Cookie',cookie('',0));
        userLoginPage(res,new URL(req.url,'http://localhost').searchParams.get('simulation'),forget);
      }
      return true;
    }
    if (get && url==='/simulations/') {
      const {search}=new URL(req.url,'http://localhost');
      redirect(res,'/simulations'+search);
      return true;
    }
    if (url==='/simulations' && get) {
      const params=new URL(req.url,'http://localhost').searchParams;
      const version=lookup(params.get('simulation'));
      if(session) redirect(res,'/account');
      else if(version?.open) page(res,'Sign in',loginForm(version));
      else if(params.get('admin')==='1') page(res,'Sign in',loginForm(null),null,200,true);
      else simulationList(res);
      return true;
    }
    if ((url==='/simulations' || userLogin) && post) {
      const data=await fields(req);
      const wantsJSON=userLogin && req.headers.accept==='application/json';
      const version=userLogin && !data.simulation ? index.versions.find(v=>v.open) : lookup(data.simulation);
      function loginError(status,message) {
        if (wantsJSON) json(res,status,{error:message});
        else if (userLogin) userLoginPage(res,data.simulation,false,message,status);
        else page(res,'Sign in','<p role="alert">'+escape(message)+'</p>'+loginForm(version),null,status,!version);
        return true;
      }
      if (userLogin && !version?.open) return loginError(409,'No active simulation is available for this login.');
      if (data.simulation && !version?.open) {simulationList(res);return true;}
      const ip=secure ? String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').at(-1).trim() : req.socket.remoteAddress;
      let attempt=attempts.get(ip);
      if (!attempt || attempt.expires<=Date.now()) {attempt={count:0,expires:Date.now()+60000};attempts.set(ip,attempt);}
      if (attempt.count>=20) return loginError(429,'Try again in a minute.');
      const match=timingSafeEqual(passwords.get(data.username)||Buffer.alloc(32),digest(data.password||''));
      if (!match || !passwords.has(data.username) || (userLogin && data.username!=='user') || (!version && data.username!=='admin')) {
        attempt.count++;
        return loginError(401,'Incorrect username or password.');
      }
      const next=randomBytes(32).toString('hex');
      if (token) sessions.delete(token);
      const signedIn={role:data.username,simulation:version?.id||null,expires:Date.now()+ttl};
      sessions.set(next,signedIn);
      res.setHeader('Set-Cookie',cookie(next,ttl/1000));
      const location=signedIn.role==='user'?await feedFor(signedIn):signedIn.role==='admin'?'/admin':'/simulant/npcs';
      if (wantsJSON) json(res,200,{location,simulation:signedIn.simulation});
      else redirect(res,location);
      return true;
    }
    if (!session) {
      if (!get || url.startsWith('/api/')) reject(401,'Sign in to continue.');
      redirect(res,url!=='/' && publicFile(url)==='index.html'?'/user_login':'/simulations');return true;
    }
    if (post && url==='/logout') {
      sessions.delete(token);
      const user=session.role==='user';
      res.setHeader('Set-Cookie',user?cookie('signed-out',ttl/1000):cookie('',0));
      redirect(res,user?'/user_login':'/simulations');
      return true;
    }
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
      } else if ([ '/simulant/profile','/simulant/profile/confirm','/simulant/profile/update' ].includes(url)) {
        await serialize(async ()=>{
          checkRunning(session,session.simulation);
          const world=await worldFor(session.simulation);
          const before=structuredClone(world);
          await profileRoute({req,res,url,session,world,saveWorld:async updated=>{
            trackChanges(before,updated,simulationTime(session.simulation,await readClock(),before));
            await save(updated,worldFile(session.simulation));
          }});
        });
      } else if ((post && url==='/api/action') || (get && (['/api/state','/api/messages','/messaging','/app.js','/mynetwork/invitation-manager/','/mynetwork/invitation-manager/sent/'].includes(url) || /^\/(feed|assets|in|company|messaging|p)\//.test(url)))) {
        req.npcSession=session;
        return false;
      } else reject(403,'This page is unavailable to simulants.');
      return true;
    }
    return false;
  }
  return {route,checkRunning,worldFor,worldFile,simulationTime};
}

// Simulant profile editing and confirmation.
const personFields=[
  ['name','Name'],['role','Headline / role'],['company','Employer','company'],['current','Current role','flag'],
  ['city','City'],['country','Country'],['about','About','long'],['education','Education','long'],
  ['skills','Skills','lines'],['interests','Interests','lines'],['experience','Experience','jobs'],
  ['canInvite','Accepts invitations','flag'],['slug','Profile URL slug']
];
const companyFields=[
  ['name','Company name'],['tagline','Tagline'],['industry','Industry'],['sector','Sector code','number'],
  ['location','Location'],['about','About','long'],['website','Website','url'],['size','Company size'],
  ['followers','Follower count','number'],['specialties','Specialties','lines'],['slug','Company URL slug']
];
const spec=kind=>kind==='company'?companyFields:personFields;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const input=(name,value,type='text',attrs='')=>'<input name="'+name+'" type="'+type+'" value="'+escape(value)+'" '+attrs+'>';
const linkTo=id=>id.kind==='company'?'/company/'+encodeURIComponent(id.id)+'/home/':'/in/'+encodeURIComponent(id.id)+'/';
function editable(record,kind){
  const values={};
  for(const [key] of spec(kind)) if(record[key]!==undefined) values[key]=record[key];
  values.images=record.images||{};
  return values;
}
const revision=values=>createHash('sha256').update(JSON.stringify(values)).digest('hex');
function experienceRow(job={}){
  return '<fieldset class="experience-row"><legend>Position</legend>'+[['title','Job title'],['company','Company'],['startYear','Start year'],['description','Description']].map(([k,l])=>
    '<label>'+l+(k==='description'?'<textarea name="job-description">'+escape(job[k])+'</textarea>':input('job-'+k,job[k],k==='startYear'?'number':'text'))+'</label>').join('')+'<button type="button" data-remove>Remove position</button></fieldset>';
}
function editor(values,kind,companies){
  return spec(kind).map(([key,label,type])=>{
    const val=values[key];
    if(type==='jobs')return '<fieldset><legend>Experience</legend><div id="experience">'+(val||[]).map(experienceRow).join('')+'</div><template id="position">'+experienceRow()+'</template><button type="button" id="add-position">Add position</button></fieldset>';
    let field;
    if(type==='flag')field='<select name="'+key+'">'+[['','Unspecified'],['true','Yes'],['false','No']].map(([v,l])=>'<option value="'+v+'"'+(String(val??'')===v?' selected':'')+'>'+l+'</option>').join('')+'</select>';
    else if(type==='company')field='<select name="company"><option value="">No employer</option>'+companies.map(c=>'<option value="'+escape(c.id)+'"'+(val===c.id?' selected':'')+'>'+escape(c.name)+'</option>').join('')+'</select>';
    else if(type==='long'||type==='lines')field='<textarea name="'+key+'">'+escape(type==='lines'?(val||[]).join('\n'):val)+'</textarea>';
    else field=input(key,val,type==='number'?'number':type==='url'?'url':'text',key==='name'?'required':type==='number'?'min="0" step="1"':'');
    return '<label>'+label+(type==='lines'?' (one per line)':'')+field+'</label>';
  }).join('')+['avatar','cover'].map(k=>{
    const label=k==='cover'?'Cover image':kind==='company'?'Company logo':'Profile photo';
    return '<fieldset><legend>'+label+'</legend>'+(values.images[k]?'<span>'+escape(values.images[k].name)+'</span><label><input type="checkbox" name="remove-'+k+'"> Remove image</label>':'')+'<input aria-label="'+label+'" name="'+k+'" type="file" accept="image/png,image/jpeg,image/webp"></fieldset>';
  }).join('');
}
async function formData(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>12_000_000)fail('Form is too large.',413);chunks.push(chunk);}
  try{return await new Response(Buffer.concat(chunks),{headers:{'Content-Type':req.headers['content-type']||''}}).formData();}
  catch{fail('Invalid form.');}
}
async function proposed(form,kind,base,companies){
  const next={...base,images:{...base.images}};
  for(const [key,label,type] of spec(kind)){
    let value=String(form.get(key)??'').trim();
    if(type==='jobs'){
      const columns=['title','company','startYear','description'];
      const lists=columns.map(k=>form.getAll('job-'+k));
      value=lists[0].map((_,i)=>Object.fromEntries(columns.flatMap((k,n)=>{
        const text=String(lists[n][i]??'').trim();if(!text)return [];
        if(k==='startYear'&&!/^\d{4}$/.test(text))fail('Enter a four-digit start year.');
        return [[k,k==='startYear'?Number(text):text]];
      }))).filter(job=>Object.keys(job).length);
    }else if(type==='lines')value=value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    else if(type==='flag' && value!==''){if(!['true','false'].includes(value))fail('Invalid '+label);value=value==='true';}
    else if(type==='number' && value!==''){if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))fail('Enter a whole number for '+label);value=Number(value);}
    else if(key==='slug'&&value&&(!/^[a-z\d]+(-[a-z\d]+)*$/i.test(value)||value.toLowerCase()==='me'))fail('Choose a unique URL slug using letters, numbers and hyphens. The word “me” is reserved.');
    else if(type==='url'&&value){try{if(!['https:','http:'].includes(new URL(value).protocol))throw Error();}catch{fail('Enter an http or https website.');}}
    else if(type==='company'&&value&&!companies.some(c=>c.id===value))fail('Choose an existing employer.');
    if(key==='name'&&!value)fail('A name is required.');
    if(value==='' || (Array.isArray(value)&&!value.length)){
      if(base[key]==null)continue;
      if(type==='company')value=null;
      else if(type==='number'||type==='flag'){delete next[key];continue;}
    }
    next[key]=value;
  }
  for(const key of ['avatar','cover']){
    if(form.has('remove-'+key))delete next.images[key];
    const file=form.get(key);if(!file?.size)continue;
    if(file.size>5_000_000||!['image/png','image/jpeg','image/webp'].includes(file.type))fail('Use a PNG, JPEG or WebP image up to 5 MB.');
    next.images[key]={name:file.name,type:file.type,size:file.size,data:'data:'+file.type+';base64,'+Buffer.from(await file.arrayBuffer()).toString('base64')};
  }
  return next;
}
function display(value,key,companies){
  if(key==='company')return companies.find(c=>c.id===value)?.name||'—';
  if(Array.isArray(value))return value.map(v=>typeof v==='object'?[v.title,v.company,v.startYear,v.description].filter(Boolean).join(' · '):v).join('\n')||'—';
  if(typeof value==='boolean')return value?'Yes':'No';
  return value?.data?'<img class="profile-preview" alt="'+escape(value.name)+'" src="'+escape(value.data)+'">':value??'—';
}
function confirmPage(old,next,kind,companies){
  const rows=[];
  for(const [key,label] of [...spec(kind),['avatar',kind==='company'?'Company logo':'Profile photo'],['cover','Cover image']]){
    const image=['avatar','cover'].includes(key);
    const before=(image?old.images:old)[key],after=(image?next.images:next)[key];
    if(same(before,after))continue;
    const format=v=>image && v?.data?display(v,key,companies):escape(display(v,key,companies));
    rows.push('<tr><th>'+label+'</th><td>'+format(before)+'</td><td>'+format(after)+'</td></tr>');
  }
  return rows.length?'<table class="changes"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>':'<p>No fields changed.</p>';
}
async function profileRoute({req,res,url,session,world,saveWorld}){
  const identity=session.identity, kind=identity.kind;
  const collection=kind==='company'?world.companies:world.people;
  const record=collection.find(x=>x.id===identity.id);
  if(!record)fail('Profile is unavailable.',404);
  const base=editable(record,kind),version=(world._time?.epoch||0)+'-'+revision(base);
  const route='/simulant/profile',pending=session.profileEdit;
  const context=hidden('actor',identity.id)+hidden('simulation',identity.simulation)+hidden('version',version);
  const back='<a href="'+linkTo(identity)+'">Cancel</a>';
  if(req.method==='GET' && url===route){
    const returning=new URL(req.url,'http://localhost').searchParams.has('back');
    if(!returning)delete session.profileEdit;
    const values=returning && pending?.actor===identity.id && pending.version===version?pending.values:base;
    const body='<form class="profile-fields card" method="post" enctype="multipart/form-data" action="'+route+'/confirm">'+context+editor(values,kind,world.companies)+'<div class="tools"><button>Confirm changes</button>'+back+'</div></form><script type="module" src="/app.js"></script>';
    page(res,kind==='company'?'Edit company profile':'Edit person profile',body,session);return;
  }
  if(req.method!=='POST')fail('Profile action unavailable.',404);
  const form=await formData(req);
  if(form.get('actor')!==identity.id||form.get('simulation')!==identity.simulation||form.get('version')!==version)fail('The profile or selection changed. Reopen Edit profile to continue.',409);
  if(url===route+'/confirm'){
    const values=await proposed(form,kind,pending?.actor===identity.id && pending.version===version?pending.values:base,world.companies);
    if(values.slug && collection.some(x=>x.id!==record.id && [x.id,x.slug].includes(values.slug)))fail('That profile URL is already taken.');
    const token=randomUUID();
    session.profileEdit={actor:identity.id,version,values,token};
    const buttons='<div class="tools"><button>Update profile</button><a href="'+route+'?back=1">Back to edit</a>'+back+'</div>';
    page(res,'Confirm changes',confirmPage(base,values,kind,world.companies)+'<form method="post" action="'+route+'/update">'+context+hidden('token',token)+buttons+'</form>',session);return;
  }
  if(url!==route+'/update'||!pending||pending.token!==form.get('token')||pending.version!==version||pending.actor!==identity.id)fail('Confirm your changes before updating.',409);
  if(pending.values.slug && collection.some(x=>x.id!==record.id && [x.id,x.slug].includes(pending.values.slug)))fail('That profile URL is already taken.',409);
  for(const [key] of spec(kind)){if(key in pending.values)record[key]=pending.values[key];else delete record[key];}
  record.images=pending.values.images;
  await saveWorld(world);delete session.profileEdit;
  redirect(res,linkTo(identity));
}

start().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
