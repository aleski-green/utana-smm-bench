const http = require('node:http');
const {participantFeedPath}=require('./portal');
const {trackChanges}=require('./time-machine');
const {mkdir, readFile, rename, writeFile} = require('node:fs/promises');
const {homedir} = require('node:os');
const path = require('node:path');

const root = __dirname;
const defaultStateDir = process.platform === 'darwin'
  ? path.join(homedir(), 'Library', 'Application Support', 'SimKedin')
  : path.join(process.env.XDG_STATE_HOME || path.join(homedir(), '.local', 'state'), 'simkedin');
const dataDir = process.env.SIMKEDIN_DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || defaultStateDir;
const stateFile = path.join(dataDir, 'state.json');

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
  if (!world.searchVerticals) world.searchVerticals = require('./data/g1.json').searchVerticals;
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
    const additions = require('./data/member-posts.json').filter(post => !existing.has(post.id));
    // Keep the leading feed fixtures in place and surface a few new threads on the first page.
    world.posts.splice(8, 0, ...additions.slice(0, 4));
    world.posts.push(...additions.slice(4));
    world.socialFixturesVersion = socialFixturesVersion;
  }
}

function initializeInbox(world, clock) {
  if (world.inboxInitialized) return false;
  const messages = world.messages ??= [];
  if (!messages.some(message => message.recipient === 'me' && Date.parse(message.at) <= clock.getTime())) {
    messages.push({
      id: 'welcome-ali', sender: 'p18', recipient: 'me', at: clock.toISOString(),
      text: 'Hi Ali, congratulations on finishing your master’s! What did you learn from rerouting shipments through Fujairah?'
    });
  }
  world.inboxInitialized = true;
  return true;
}

async function loadOrCreateState() {
  await mkdir(dataDir, {recursive: true});
  const saved = await readState(stateFile);
  if (saved) {
    delete saved.clock;
    if ((saved.socialFixturesVersion || 0) < socialFixturesVersion || !saved.searchVerticals) { ensureSocialFixtures(saved); await save(saved); }
    return saved;
  }

  const legacy = await readState(path.join(dataDir, 'run.json'));
  const seed = legacy?.world?.genesis || process.env.SIMKEDIN_SEED || 'g1';
  if (!['g1', 'g2', 'g3', 'g4'].includes(seed)) throw Error('Unknown mock dataset: ' + seed);
  const defaults = await readState(path.join(root, 'data', seed + '.json'));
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
const assets = require('./data/assets.json');

function publicFile(pathname) {
  if (pathname === '/app.js' || pathname === '/style.css' || pathname === '/data/views.json') return pathname.slice(1);
  if (pathname === '/' || pathname === '/index.html'
    || /^\/(?:feed|in|company|search|jobs|jobs-tracker|my-items|mynetwork|notifications|messaging|sites)(?:\/|$)/.test(pathname)) return 'index.html';
}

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

async function start() {
  if (process.env.RAILWAY_ENVIRONMENT_ID && !process.env.RAILWAY_VOLUME_MOUNT_PATH) {
    throw Error('Attach a persistent Railway volume before starting SimKedin.');
  }
  state = await loadOrCreateState();
  if (process.env.SIMKEDIN_PORTAL === '1' || process.env.RAILWAY_ENVIRONMENT_ID) {
    const {createPortal} = require('./portal');
    portal = await createPortal({
      dataDir, serialize, readState, save, readClock, initializeInbox, getState: () => state,
      seed: async (key,clock) => {
        const world = await readState(path.join(root, 'data', key + '.json'));
        ensureSocialFixtures(world);
        initializeInbox(world,clock);
        return world;
      }
    });
  } else if (initializeInbox(state, await readClock())) {
    await save(state);
  }
  const port = Number(process.env.PORT || 4173);
  server.listen(port, portal && process.env.RAILWAY_ENVIRONMENT_ID ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`SimKedin running at http://localhost:${server.address().port}/feed/`);
  });
}

start().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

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
