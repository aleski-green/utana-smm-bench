// Deterministic SVG artwork: no network requests or accessibility nodes added.
const artCache=new Map();
function visualImage(key,kind='avatar'){
 const cacheKey=kind+':'+key;if(artCache.has(cacheKey))return artCache.get(cacheKey);
 let seed=2166136261;for(const c of String(key))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const palettes=[['#e9e3ff','#8270bf','#42375c','#ffc985'],['#d8f1e9','#519e94','#214c58','#f5bf72'],['#ffe4df','#d27f85','#633e58','#ffd67e'],['#dfecff','#648ec0','#2b466a','#f7c674'],['#f5ebce','#aa9a62','#4b5848','#e78f70'],['#e6eafa','#8d94bd','#3c4266','#89d4cb']];
 const [bg,accent,ink,sun]=palettes[seed%palettes.length];
 const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
 let svg='';
 if(kind==='logo'){
  const mark=(seed>>>8)%3;const shapes=mark===0?rect(28,28,28,72,ink)+rect(56,28,44,24,accent)+rect(56,60,32,20,sun):mark===1?rect(24,52,24,48,ink)+rect(52,28,24,72,accent)+rect(80,40,24,60,sun):rect(28,28,72,72,ink)+rect(40,40,48,48,bg)+rect(52,52,24,24,accent);
  svg=`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" shape-rendering="crispEdges">${rect(0,0,128,128,bg)}${shapes}${rect(104,16,8,8,sun)}</svg>`;
 }else if(kind==='avatar'){
  const faces=['(^_^)','(o_o)','(>_<)','(*_*)','(-_-)','(^-^)','(u_u)','(=.=)','(•‿•)','(◕‿◕)','(⌐■_■)','(≧◡≦)'];
  const face=faces[(seed>>>8)%faces.length].replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  svg=`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">${rect(0,0,128,128,bg)}<g shape-rendering="crispEdges">${rect(12,16,8,8,sun)}${rect(106,28,6,6,accent)}${rect(20,94,88,34,accent)}${rect(34,84,60,14,accent)}${rect(24,30,80,54,ink)}${rect(30,24,68,66,ink)}${rect(28,34,72,46,'#fffaf0')}${rect(34,28,60,58,'#fffaf0')}${rect(34,67,8,5,'#efb4a7')}${rect(86,67,8,5,'#efb4a7')}${rect(59,98,10,7,sun)}${rect(59,112,10,7,sun)}</g><text x="64" y="60" text-anchor="middle" dominant-baseline="middle" font-family="monospace" font-size="19" font-weight="bold" fill="${ink}">${face}</text></svg>`;
 }else{
  let a=rect(0,0,240,144,bg)+rect(0,112,240,32,ink)+rect(184,16,24,24,sun)+rect(20,24,32,8,'#ffffff')+rect(12,32,52,8,'#ffffff')+rect(112,18,28,8,'#ffffff');
  const text=String(key).toLowerCase();
  const type=kind==='cover'?seed%6:/warehouse|inventory|supply|handoff/.test(text)?1:/logistic|freight|transport|route|delivery/.test(text)?0:/learn|quiz|education|question/.test(text)?4:/media|research|editor|newsletter/.test(text)?5:/agent|software|ai |workflow/.test(text)?3:seed%6;
  if(type===0){ // Harbor cranes, containers and a delivery truck.
   a+=rect(0,96,240,16,accent)+rect(26,36,6,60,ink)+rect(26,36,72,6,ink)+rect(90,42,3,32,ink)+rect(78,74,28,4,ink);
   for(let i=0;i<3;i++){a+=rect(8+i*44,80,40,20,[sun,accent,'#fffaf0'][i]);for(let j=0;j<4;j++)a+=rect(12+i*44+j*8,84,2,12,ink)}
   a+=rect(124,84,64,28,'#fffaf0')+rect(188,92,24,20,sun)+rect(188,84,16,12,sun)+rect(192,88,10,9,ink)+rect(124,108,92,8,accent)+rect(136,110,14,14,ink)+rect(192,110,14,14,ink)+rect(140,114,6,6,'#fffaf0')+rect(196,114,6,6,'#fffaf0');
   for(let i=0;i<6;i++)a+=rect(i*44,132,24,3,sun);
  }else if(type===1){ // Warehouse shelves and forklift.
   a+=rect(18,20,204,92,'#fffaf0')+rect(18,20,204,8,accent);
   for(let x=30;x<170;x+=54){a+=rect(x,36,4,76,ink);for(let y=42;y<100;y+=28){a+=rect(x,y+20,52,4,accent)+rect(x+8,y,18,20,sun)+rect(x+30,y+4,18,16,bg)+rect(x+15,y,4,20,'#fffaf0')}}
   a+=rect(168,88,40,24,sun)+rect(168,64,6,32,ink)+rect(168,64,28,5,ink)+rect(194,64,4,28,ink)+rect(212,70,4,46,accent)+rect(212,112,20,4,accent)+rect(172,108,12,12,ink)+rect(196,108,12,12,ink);
  }else if(type===2){ // Office skyline at golden hour.
   for(let i=0;i<5;i++){const x=12+i*44,h=40+((seed>>>(i*3))%5)*10;a+=rect(x,112-h,34,h,i%2?accent:ink);for(let y=120-h;y<108;y+=12)for(let k=0;k<2;k++)a+=rect(x+7+k*14,y,6,5,(y+i)%3?sun:bg)}
   a+=rect(0,114,240,4,sun);for(let x=6;x<240;x+=38)a+=rect(x,132,20,3,bg);
  }else if(type===3){ // Friendly robot at a workstation.
   a+=rect(16,98,208,8,accent)+rect(24,106,8,30,accent)+rect(208,106,8,30,accent)+rect(36,42,70,48,ink)+rect(42,48,58,34,'#fffaf0')+rect(64,90,12,8,ink);
   for(let i=0;i<4;i++)a+=rect(48,54+i*6,18+((seed>>i)%4)*8,3,accent);
   a+=rect(144,46,52,44,ink)+rect(150,52,40,30,'#fffaf0')+rect(168,32,4,14,ink)+rect(164,28,12,8,sun)+rect(156,60,8,8,accent)+rect(180,60,8,8,accent)+rect(164,74,16,4,ink)+rect(152,90,36,8,sun)+rect(134,62,10,16,accent)+rect(196,62,10,16,accent);
  }else if(type===4){ // Books, study desk and a leafy plant.
   a+=rect(16,100,208,8,accent)+rect(28,108,8,28,accent)+rect(204,108,8,28,accent)+rect(36,86,52,12,ink)+rect(40,72,48,12,sun)+rect(32,58,56,12,accent)+rect(96,46,72,48,ink)+rect(102,52,60,34,'#fffaf0')+rect(116,60,32,4,accent)+rect(116,70,24,4,sun)+rect(90,94,84,6,accent)+rect(190,76,24,24,sun)+rect(200,44,4,32,ink)+rect(182,44,18,12,accent)+rect(204,32,16,14,accent)+rect(188,26,12,10,accent);
  }else{ // Community recording studio.
   a+=rect(16,96,208,8,accent)+rect(32,104,8,32,accent)+rect(200,104,8,32,accent)+rect(30,40,82,48,ink)+rect(36,46,70,36,'#fffaf0');
   for(let i=0;i<8;i++){const h=8+((seed>>i)%5)*4;a+=rect(42+i*8,64-h/2,4,h,accent)}
   a+=rect(148,36,24,40,ink)+rect(152,40,16,32,sun)+rect(140,56,4,26,ink)+rect(176,56,4,26,ink)+rect(140,80,40,4,ink)+rect(158,84,4,12,ink)+rect(144,94,32,4,ink)+rect(194,74,20,22,sun)+rect(214,78,6,12,sun);
  }
  svg=`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="576" viewBox="0 0 240 144" preserveAspectRatio="${kind==='cover'?'none':'xMidYMid meet'}" shape-rendering="crispEdges">${a}</svg>`;
 }
 const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);artCache.set(cacheKey,uri);return uri;
}

// Reconstruct native accessibility hierarchy in HTML. No blindly4 path remapping.
async function loadAXTemplates(){
 const response=await fetch('/data/views.json');
 if(!response.ok) throw Error('Unable to load app views');
 return response.json();
}
function renderAX(scene,{profile,bind,fieldValues={},literalText=false}){
 function make(n,path=""){
  let name=n.title||n.description||'';
  let value=n.value||'';
  const replacements=literalText?{}:{'Professional Freelancer':profile.headline,'Muhammad (Abd al-Rahman) Ali':profile.name,'Ras al-Khaimah, United Arab Emirates':profile.city+', '+profile.country};
  if(n.role==='AXStaticText'){const text=document.createElement('span');text.className='ax-text';text.textContent=replacements[value]??replacements[name]??value??name;return text;}
  const tags={AXGroup:'div',AXList:'div',AXHeading:'h2',AXButton:'button',AXLink:'a',AXTextField:'input',AXTextArea:'textarea',AXCheckBox:'input',AXImage:'img',AXPopUpButton:'select',AXRadioButton:'input',AXScrollArea:'div',AXWebArea:'div',AXToolbar:'div',AXMenu:'div',AXMenuItem:'button'};
  const popupAction=n.role==='AXPopUpButton'&&['Media','Show Emoji Picker','Proofread','Expand content types'].includes(name);
  const el=document.createElement(popupAction?'button':tags[n.role]||'div');if(popupAction)el.setAttribute('aria-haspopup','menu');
  const roles={AXRadioGroup:'radiogroup',AXMenu:'menu',AXMenuItem:'menuitem',AXGroup:'group',AXList:'list',AXScrollArea:'group',AXWebArea:'group',AXToolbar:'toolbar'};
  if(roles[n.role])el.setAttribute('role',roles[n.role]);
  if(n.role==='AXLink')el.href='#';
  if(n.role==='AXCheckBox')el.type='checkbox';if(n.role==='AXRadioButton')el.type='radio';
  if(name)el.setAttribute('aria-label',replacements[name]??name);
  if(n.role==='AXImage'){el.alt=name;el.src=n.src||visualImage(name||profile.name,/View image|No alternative|Cover photo|Image Preview/i.test(name)?'scene':'avatar');}
  if(['AXTextField','AXTextArea'].includes(n.role)){el.value=fieldValues[name]?.value??value;if(fieldValues[name])el.id=fieldValues[name].id;}
  if(n.role==='AXPopUpButton'&&!popupAction){const opt=document.createElement('option');opt.textContent=value||name;el.append(opt);}
  if(n.role==='AXHeading')el.setAttribute('aria-level','2');
  for(const [i,c] of (n.children||[]).entries())el.append(make(c,path+"."+i));
  if(['AXButton','AXLink'].includes(n.role)&&!(n.children||[]).length){const span=document.createElement('span');span.setAttribute('aria-hidden','true');span.textContent=name||'·';el.append(span);}
  el.classList.add('ax-node');el.dataset.axrole=n.role;el.dataset.axpath=path;
  bind?.(el,n,name,path);return el;
 }
 return scene.children.map((n,i)=>make(n,String(i)));
}

// Search matching for jobs and people.
const fold = value => String(value ?? '').trim().toLowerCase();
function matches(query, ...fields) {
  const haystack = fields.filter(Boolean).join(' ').toLowerCase();
  return fold(query).split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}
function filterJobs(world, filters) {
  const values = key => (filters.get(key) || '').split(',').map(fold).filter(Boolean);
  const includes = (key, value) => !values(key).length || values(key).includes(fold(value));
  const age = filters.get('date');
  return world.jobs.filter(job => {
    const company = world.companies.find(c => c.id === job.company);
    if (!matches(filters.get('keywords') || filters.get('q'), job.title, job.description, company?.name, job.city, ...(job.skills || []))) return false;
    if ((filters.get('easy') || filters.get('f_AL') === 'true') && !job.easy) return false;
    if (!includes('city', job.city) || !includes('company', job.company) || !includes('mode', job.mode) || !includes('seniority', job.seniority) || !includes('type', job.employmentType || 'Full-time')) return false;
    if (age) {
      const ageMs = world.clock - job.postedAt;
      if (ageMs < 0 || ageMs > Number(age) * 86400000) return false;
    }
    if (filters.get('under10') === 'true' && (job.applicants ?? 20) >= 10) return false;
    if (filters.get('verified') === 'true' && !job.verified) return false;
    if(filters.get('network')==='true'&&!world.people.some(p=>p.company===job.company&&p.connection==='connected'))return false;
    if (filters.get('local') === 'true' && !['Dubai','Ras al-Khaimah','Abu Dhabi','Sharjah'].includes(job.city)) return false;
    if (filters.get('topics') && !values('topics').every(topic => matches(topic, job.title, job.description, ...(job.skills || [])))) return false;
    return true;
  });
}
function matchingPeople(world, filters) {
  const cities = (filters.get('city') || '').split(',').map(fold).filter(Boolean);
  const companies = (filters.get('company') || '').split(',').filter(Boolean);
  const degrees = (filters.get('degree') || '').split(',').filter(Boolean);
  return world.people.filter(person => {
    const company = world.companies.find(c => c.id === person.company);
    const degree = person.connection === 'connected' ? '1st' : (person.degree || '2nd');
    return matches(filters.get('keywords') || filters.get('q'), person.name, person.role, person.city, person.about, ...(person.skills || []), ...(person.interests || []), company?.name) &&
      (!cities.length || cities.includes(fold(person.city)) || cities.includes(fold(person.country||'United Arab Emirates')))  && (!companies.length || companies.includes(person.company)) && (!degrees.length || degrees.includes(degree)) && (!filters.get('industry') || (filters.get('industry').split(',').includes(company?.industry))) && matches(filters.get('person-first-name'),person.name.split(' ')[0]) && matches(filters.get('person-last-name'),person.name.split(' ').at(-1)) && matches(filters.get('person-title'),person.role) && matches(filters.get('person-company'),company?.name) && matches(filters.get('person-school'),person.education);
  });
}

let axTemplates;
const app=document.querySelector('#app'), modal=document.querySelector('#modal');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hiddenCommentFeedback=new Set();let hiddenPostFeedback=null;
const openComments=new Set();let ownMenuPost=null,companyMenuPost=null,searchTransition=false;
let s,toastTimer,jobDraft,postDraft,step=0,returnFocus;
const company=id=>s.companies.find(c=>c.id===id||c.slug===id);const person=id=>id==='me'?{...s.profile,role:s.profile.headline}:s.people.find(p=>p.id===id||p.slug===id);
const link=(name,url,aria=name)=>`<a href="${esc(url)}" aria-label="${esc(aria)}">${esc(name)}</a>`;
const btn=(name,action,id='',cls='',aria=name)=>`<button class="${cls}" data-action="${action}" data-id="${esc(id)}" aria-label="${esc(aria)}">${esc(name)}</button>`;
const field=(label,id,value='',type='text',required=false)=>`<label for="${id}">${esc(label)}</label><input id="${id}" name="${id}" aria-label="${esc(label)}" type="${type}" value="${esc(value)}" ${required?'required':''}>`;
const area=(label,id,value='',max=2600)=>`<label for="${id}">${esc(label)}</label><textarea id="${id}" aria-label="${esc(label)}" maxlength="${max}">${esc(value)}</textarea>`;
const userVisualKey=p=>'user:'+(p?.id&&p.id!=='me'?p.id:'me');
const avatar=p=>`<span class="avatar kaomoji-avatar" data-avatar-key="${esc(userVisualKey(p))}" aria-hidden="true"></span>`;
function identityForLabel(label){
 const name=label.replace(/^View company:\s*|^View\s+/i,'').replace(/(?:’s|'s)? profile(?: image)?$/i,'').trim();
 const c=s.companies.find(c=>c.name===name);if(c)return {key:'company:'+c.id,kind:'logo'};
 if([s.profile.name,s.profile.firstName+' '+s.profile.lastName,'Muhammad Ali'].includes(name))return {key:'user:me',kind:'avatar'};
 const p=s.people.find(p=>p.name===name);return {key:p?userVisualKey(p):'member:'+name,kind:'avatar'};
}
function identityImage(key,kind='avatar'){
 const [type,id]=key.split(':');
 const owner=id==='me'?s.profile:type==='company'?company(id):type==='user'?person(id):null;
 const image=owner?.images?.[kind==='logo'?'avatar':kind];
 if(image?.data)return image.data;
 return visualImage(key,kind);
}
function addDecoration(element, source, width) {
 if (element.querySelector(':scope > img[data-decoration]')) return;
 const image = document.createElement('img');
 image.src = source;
 image.width = width;
 image.alt = '';
 image.setAttribute('aria-hidden', 'true');
 image.dataset.decoration = '';
 element.prepend(image);
}
function decorateIdentityElements(root=document){
 for(const el of root.querySelectorAll('[data-avatar-key]')) addDecoration(el,identityImage(el.dataset.avatarKey),48);
 for(const el of root.querySelectorAll('[data-cover-key]')) addDecoration(el,identityImage(el.dataset.coverKey,'cover'),240);
}

function toast(t){document.querySelector('#toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>document.querySelector('#toast').textContent='',4500);}
async function load(){
 const r=await fetch('/api/state'), x=await r.json();
 if(!r.ok)throw Error(x.error);
 if(s?.actor && (x.actor?.id!==s.actor.id || x.simulationId!==s.simulationId)){location.reload();throw Error('Refreshing identity');}
 s=x;
 const accountLink=document.getElementById('portal-account');
 if(s.sessionRole!=='admin' && s.sessionRole!=='simulant'){
  accountLink?.remove();
 }else if(!accountLink){
  const link=document.createElement('a');
  link.id='portal-account';
  link.href=location.origin+(s.actor?'/simulant/npcs':'/account');
  link.textContent=s.actor?'Switch NPC':'Account';
  if(s.actor){
   const identity=document.createElement('span');
   identity.textContent=s.actor.name+' · ';
   link.prepend(identity);
   link.setAttribute('aria-label','Switch NPC');
  }
  document.body.append(link);
 }
}
async function action(name,payload){const r=await fetch('/api/action',{method:'POST',headers:{'content-type':'application/json',...(s.simulationId?{'x-simulation':s.simulationId}:{}),...(s.actor?{'x-actor':s.actor.id}:{})},body:JSON.stringify({action:name,payload})});const x=await r.json();if(!r.ok)throw Error(x.error);s=x.state;return x.result;}
function viewPath(){
 return s.feedPath===location.pathname?'/feed/':location.pathname;
}
function go(url){if(s.feedPath)url=url.replace(/^\/feed\/?(?=[?#]|$)/,s.feedPath);hiddenPostFeedback=null;hiddenCommentFeedback.clear();companyThreadToolbar=null;filterMenu=null;peopleFilter=null;searchTransition=url.startsWith('/search/');history.pushState({searchTransition},'',url);render();window.scrollTo(0,0);}
function close(){modal.close();modal.innerHTML='';returnFocus?.focus();}
function dialog(title,body,foot=''){modal.removeAttribute('aria-label');modal.classList.remove('ax-editor');returnFocus=document.activeElement;modal.innerHTML=`<div class="modal-head"><h2>${esc(title)}</h2>${btn('×','dismiss','','quiet','Dismiss')}</div><div class="modal-body"><div id="form-error" role="alert"></div>${body}</div><div class="modal-foot">${foot}</div>`;decorateIdentityElements(modal);if(!modal.open)modal.showModal();}
function fail(e){const target=modal.open?document.querySelector('#form-error'):null;if(target){target.className='error';target.textContent=e.message;}else toast(e.message);}
function nav(){return `<header><a class="skip" href="#main">Skip to main content</a><nav aria-label="Global Navigation">${btn('SL','home','','logo','SL — Simulated LinkedIn')}<form class="search" id="search"><input name="q" aria-label="Search" role="combobox" aria-expanded="false" placeholder="Search" value="${esc(new URLSearchParams(location.search).get('q')||'')}"><button aria-label="Search">⌕</button></form>${btn('Home','home','','quiet','Home, 1 new notification')}${link('Network','/mynetwork/','Network, 0 new notifications')}${link('Jobs','/jobs/','Jobs, 0 new notifications')}${link('Notifications','/notifications/','Notifications, 2 new notifications')}${btn('Me','me','','quiet')}</nav></header>`;}
function myPage(activity=false){
 if(s.actor?.kind==='company')return '/company/'+encodeURIComponent(s.actor.id)+(activity?'/posts/':'/home/');
 return '/in/'+encodeURIComponent(s.actor?.id||s.profile.slug)+(activity?'/recent-activity/all/':'/');
}
function side(){return `<aside class="left"><section class="card"><div class="banner art-cover" data-cover-key="user:me" aria-hidden="true"></div><span class="avatar large" data-avatar-key="user:me" aria-hidden="true"></span><h3>${link(s.actor?.name||'Muhammad Ali',myPage(),'View '+(s.actor?.name||'Muhammad Ali')+'’s profile')}</h3><p>${esc(s.profile.headline)}</p><p class="muted">${esc(s.profile.city)}</p><small>Freelance</small></section><section class="card stack">${link('Job tracker','/jobs-tracker/')}${link('Manage all invitations','/mynetwork/invitation-manager/')}${link('Following','/mynetwork/following/')}${link('Companies','/search/results/companies/')}${link(s.actor?.kind==='company'?'Company posts':'My activity',myPage(true))}</section></aside>`;}
function right(){return `<aside class="right"><section class="card"><h3>People you may know</h3>${s.people.slice(0,3).map(p=>`<p>${link(p.name,'/in/'+p.id+'/')}<br><span class="muted">${esc(p.role)}</span></p>`).join('')}</section><section class="card"><h3>Industry conversations</h3><p>Logistics and sustainable transportation</p>${link('Explore posts','/search/results/content/')}</section></aside>`;}
function postCard(p){const a=person(p.author)||{name:'Member',role:''};if(!p.available)return `<article class="card"><h2>Post unavailable</h2><p>This post is no longer available.</p></article>`;return `<article class="card" aria-label="Post by ${esc(a.name)}"><h2>Feed post</h2><div class="row">${avatar(a)}<div><strong>${link(a.name,p.author==='me'?'/in/'+s.profile.slug+'/':'/in/'+p.author+'/')}</strong><div class="muted">${esc(a.role)}${a.company?' at '+esc(company(a.company)?.name):''}</div><div class="muted">${esc(eventDate(p.at))} · Anyone</div></div></div><p class="post-text">${esc(p.text)}</p>${p.image?`<img class="post-image" alt="${esc(p.image.name)}" src="${esc(postArtwork(p))}">`:''}<p class="muted">${p.reaction?'You reacted · ':''}${p.comments.length} comments</p><div class="actions">${btn(p.reaction||'Like','like',p.id,p.reaction?'selected':'','Reaction button state: '+(p.reaction||'no reaction'))}${btn('Reactions','reactions',p.id,'','Open reactions menu')}${btn('Comment','comment',p.id)}${btn('Repost','repost',p.id)}${link('View post','/feed/update/'+p.id+'/')}</div>${openComments.has(p.id)?`<label for="comment-${p.id}">Add a comment</label><textarea id="comment-${p.id}" aria-label="Text editor for creating comment"></textarea>${btn('Post comment','comment-send',p.id)}`:''}${(openComments.has(p.id)?p.comments:[]).map(c=>`<p class="notice"><strong>${link(person(c.author)?.name||'Member','/in/'+(c.author==='me'?s.profile.slug:c.author)+'/')}</strong><br>${esc(c.text)}</p>`).join('')}</article>`;}
function profilePage(id){const own=id===s.profile.slug||id==='me';const p=own?s.profile:s.people.find(p=>p.id===id||p.slug===id);if(!p)return `<section class="card wide"><h1>Profile not found</h1></section>`;let html=`<section class="wide"><article class="card"><div class="banner">TRANSPORTATION & LOGISTICS</div><span class="avatar large" aria-hidden="true">${esc(p.name[0])}</span><div class="between"><h1>${esc(p.name)}</h1>${own?`<a href="#edit-intro" data-action="edit-intro" aria-label="Edit intro">Edit</a>`:''}</div><p>${esc(p.headline||p.role)}</p><p class="muted">${esc(p.city)}, ${esc(p.country||'United Arab Emirates')}</p>${p.company?link(company(p.company)?.name,'/company/'+p.company+'/'):''}<div class="row">${own?`<a href="#add-section" data-action="add-section">Add section</a>${btn('Open to','preferences')}`:p.connection==='none'?btn('Connect','connect',p.id,'primary','Invite '+p.name+' to connect'):btn(p.connection==='pending'?'Pending':'Message',p.connection==='pending'?'pending':'message',p.id)}${own?'':btn('More','person-more',p.id)}</div></article>`;
html+=`<article class="card"><div class="between"><h2>About</h2>${own?'<a href="#edit-about" data-action="edit-about" aria-label="Edit about">Edit</a>':''}</div><p class="post-text">${esc(p.about||'')}</p></article>`;
if(own){html+=`<article class="card"><h2>Services</h2><p>${esc(p.services.join(' · '))}</p></article><article class="card"><div class="between"><h2>Activity</h2><a href="#create-post" data-action="compose">Create a post</a></div>${s.posts.some(p=>p.author==='me')||s.activity.some(a=>a.kind==='repost')?`<p>${s.posts.filter(p=>p.author==='me').length+s.activity.filter(a=>a.kind==='repost').length} posts and reposts</p>`:'<p>You haven’t posted yet</p>'}${link('Show all posts','/in/'+p.slug+'/recent-activity/all/')}</article><article class="card"><div class="between"><h2>Experience</h2><a href="#edit-experience" data-action="edit-experience" aria-label="Edit experience">Edit</a></div>${p.experience.map(e=>`<h3>${esc(e.title)}</h3><p>${esc(e.company)} · Freelance</p><p>${esc(e.description)}</p>`).join('')}</article><article class="card"><h2>Education</h2><p>${esc(p.education)}</p></article>`;}
html+=`<article class="card"><div class="between"><h2>Skills</h2>${own?'<a href="#edit-skills" data-action="edit-skills" aria-label="Edit skills">Edit</a>':''}</div>${p.skills.map(k=>`<p>${esc(k)}</p>`).join('')}</article>`;
if(!own)html+=s.posts.filter(post=>post.author===p.id).map(postCard).join('');return html+'</section>';}
function jobsPage(selected){const q=new URLSearchParams(location.search).get('q')?.toLowerCase()||'';const city=new URLSearchParams(location.search).get('city')||'';const easy=new URLSearchParams(location.search).get('easy');const jobs=filterJobs(s,new URLSearchParams(location.search));const j=jobs.find(j=>j.id===selected)||jobs[0];return `<section class="wide"><div class="card"><h1>Jobs that match your profile</h1><form id="job-search" class="row"><input name="q" aria-label="Search by title, skill, or company" placeholder="Title, skill, or company" value="${esc(q)}"><select name="city" aria-label="City"><option value="">All locations</option>${['Ras al-Khaimah','Dubai'].map(c=>`<option ${city===c?'selected':''}>${c}</option>`).join('')}</select><label><input class="inline" type="checkbox" name="easy" ${easy?'checked':''}>Easy Apply</label><button>Search jobs</button></form><p>${link('Preferences','/jobs/preferences/')} · ${link('Job tracker','/jobs-tracker/')}</p></div><div class="job-grid"><div class="job-list">${jobs.map(x=>`<button data-action="job" data-id="${x.id}" class="${x.id===j?.id?'selected':''}"><strong>${esc(x.title)}</strong><br>${esc(company(x.company).name)}<br><span class="muted">${esc(x.city)} (${esc(x.mode)})<br>${x.closed?'No longer accepting applications':x.easy?'Easy Apply':'Apply on company website'}${s.applications.some(a=>a.job===x.id)?' · Applied':''}</span></button>`).join('')||'<p>No matching jobs found.</p>'}</div><div class="job-detail">${j?`<p>${link(company(j.company).name,'/company/'+j.company+'/')}</p><h2>${esc(j.title)}</h2><p>${esc(j.city)} (${esc(j.mode)})</p><p>${esc(j.seniority)} · AED ${j.salary}/month</p><p class="muted">Requisition ${esc(j.requisition)}</p><div class="row">${j.closed?'<p>This job is no longer accepting applications.</p>':s.applications.some(a=>a.job===j.id&&a.status==='submitted')?'<p>Applied</p>':btn(j.easy?'Easy Apply':'Apply',j.easy?'apply-start':'external',j.id,'primary',j.easy?'Easy Apply to this job':'Apply on company website')}${btn(s.savedJobs.includes(j.id)?'Saved':'Save','save-job',j.id,'','Save the job')}</div><div class="divider"></div><h2>About the job</h2><p>${esc(j.description)}</p><p>Skills: ${esc(j.skills.join(', '))}</p><h2>About the company</h2><p>${esc(company(j.company).about)}</p>${btn(company(j.company).following?'Following':'Follow','follow',j.company,'','Follow '+company(j.company).name)}`:'<p>Select a job to view details.</p>'}</div></div></section>`;}
function network(search=false){const q=new URLSearchParams(location.search).get('q')?.toLowerCase()||'', city=new URLSearchParams(location.search).get('city')||'';const list=s.people.filter(p=>(p.name+' '+p.role+' '+p.about+' '+p.city).toLowerCase().includes(q)&&(!city||p.city===city));return `<section class="wide"><section class="card"><h1>${search?'People':'My Network'}</h1><p>${s.people.filter(p=>p.connection==='connected').length} Connections · ${s.invitations.filter(i=>i.status==='pending').length} Invites sent</p>${link('Manage all invitations','/mynetwork/invitation-manager/')} · ${link('Search for people you know','/search/results/people/')} · ${link('Companies','/search/results/companies/?q='+encodeURIComponent(q))} · ${link('Posts','/search/results/content/?q='+encodeURIComponent(q))}<form id="people-search" class="row">${field('Search people','people-q',q)}<select name="city" aria-label="Location"><option value="">All locations</option>${['Ras al-Khaimah','Dubai','Abu Dhabi','London'].map(c=>`<option ${city===c?'selected':''}>${c}</option>`).join('')}</select><button>Search people</button></form></section><section class="card"><h2>People you may know based on your recent activity</h2><div class="people">${list.map(p=>`<article class="person art-person" data-cover-key="${esc(userVisualKey(p))}">${avatar(p)}<h3>${link(p.name,'/in/'+p.id+'/')}</h3><p>${esc(p.role)}</p><p class="muted">${esc(p.city)}</p>${btn(p.connection==='none'?'Connect':p.connection==='pending'?'Pending':'Message',p.connection==='none'?'connect':p.connection==='pending'?'pending':'message',p.id,'',p.connection==='none'?'Invite '+p.name+' to connect':p.connection==='pending'?'Pending':'Message')}</article>`).join('')||'<p>No people found.</p>'}</div></section></section>`;}
function trackerPage(){
 const stage=new URLSearchParams(location.search).get('stage')||'saved';const applied=s.applications.filter(a=>a.status==='submitted');
 const stages=[['saved','Saved',s.savedJobs.length],['in-progress','In Progress',0],['applied','Applied',applied.length],['archived','Archived',0]];
 const rows=stage==='applied'?applied.map(a=>({job:a.job,at:a.at,status:'Applied'})):stage==='saved'?s.savedJobs.map(job=>({job,status:'Saved'})):stage==='in-progress'?(s.applicationDrafts||[]).map(a=>({job:a.job,status:'In Progress',at:a.at})):[];
 return `<section class="wide card"><h1>Job tracker</h1><div class="row">${stages.map(([id,label,count])=>`<label><input type="checkbox" class="inline" data-stage="${id}" ${stage===id?'checked':''}>${label}${id==='archived'?'':' · '+count}</label>`).join('')}</div>${rows.map(r=>{const j=s.jobs.find(j=>j.id===r.job);return `<article class="card"><h2>${link(j?.title||r.job,'/jobs/view/'+r.job+'/')}</h2><p>${esc(company(j?.company)?.name||'')} · ${esc(j?.city||'')}</p><p>${r.status}${r.at!=null?' · '+esc(eventDate(r.at)):''}</p></article>`;}).join('')||`<h2>${stage==='saved'?'No jobs here':'No matches'}</h2>`}</section>`;
}
function invitePeer(id){
 return id==='me' && s.actor?s.messagingUser:company(id)||person(id);
}
function inviteProfile(id){
 return id==='me'?'/in/'+encodeURIComponent(s.messagingUser.slug)+'/':npcPath(id,!!company(id));
}
function invitationsPage(sent){
 const rows=sent?s.invitations.filter(i=>i.status==='pending'):s.receivedInvitations;
 const cards=rows.map(i=>{
  const id=sent?i.person:i.sender,name=invitePeer(id).name;
  return '<article class="card"><h2>'+link(name,inviteProfile(id))+'</h2>'+npcText(i.note||'No note')+
   (sent?btn('Withdraw','withdraw',id):btn('Accept','accept-invite',i.id,'','Accept invitation from '+name))+'</article>';
 });
 return '<section class="wide card"><h1>Manage invitations</h1><div class="row">'+link('Received','/mynetwork/invitation-manager/')+
  link('Sent','/mynetwork/invitation-manager/sent/')+'</div>'+(cards.join('')||(sent?'<p>No sent invitations</p>':'<p>No new invitations</p>'))+'</section>';
}
function bindProfileAX(el,n,name,path){
 const actions={'Edit intro':'edit-intro','Add section':'add-section','Open to':'preferences','Create a post':'compose','Home, 1 new notification':'home','Me':'me','Save':'save-profile','Dismiss':'dismiss','Resources':'profile-resources'};
 if(actions[name]){el.dataset.action=actions[name];if(name==='Save')el.dataset.id='intro';}
 const routes={'Show all posts':myPage(true),'Network, 0 new notifications':'/mynetwork/','Jobs, 0 new notifications':'/jobs/','Notifications, 0 new notifications':'/notifications/'};
 if(name.startsWith('Messaging') && n.role==='AXButton')el.dataset.action='open-messaging';
 if(name.startsWith('Messaging') && n.role==='AXLink')el.href='/messaging/';
 if(name==='Message'&&location.pathname.startsWith('/company/')){el.dataset.action='company-message';el.dataset.id=company(location.pathname.split('/')[2])?.id;}
 if(routes[name])el.href=routes[name];if(n.role==='AXLink' && (name.startsWith('View Muhammad Ali')||name==='Muhammad Ali'||(s.actor && [s.actor.name,'View '+s.actor.name+'’s profile'].includes(name))))el.href=myPage();
 if(name.startsWith('Skip to ')){el.addEventListener('click',()=>name==='Skip to search'?document.querySelector('[data-axpath="0.4.1.1.0.1"]')?.focus():document.querySelector('[data-ax-main]')?.scrollIntoView());}
 if(path==='0.1')el.classList.add('ax-skip');
 const viewedSlug=viewPath().split('/')[1]==='in'?location.pathname.split('/')[2]:null;
 const ownProfile=viewedSlug===s.profile.slug;
 const viewedPerson=ownProfile?s.profile:person(viewedSlug);
 const personKey=viewedPerson?userVisualKey(viewedPerson):'user:me';
 if(name==='Profile photo'){
  addDecoration(el,identityImage(personKey),96);
  if(ownProfile){el.dataset.action='profile-image';el.dataset.id='avatar';}
 }
 if(name==='Edit background image'&&ownProfile){el.dataset.action='profile-image';el.dataset.id='cover';}
 if(path==='0.5.0.0.0.0.0'&&viewedPerson) addDecoration(el,identityImage(personKey,'cover'),320);
 if(n.role==='AXImage'&&!n.src){
  const currentCompany=company(location.pathname.split('/')[2]);
  if(name==='Cover photo'&&currentCompany)el.src=identityImage('company:'+currentCompany.id,'cover');
  else if(!/View image|No alternative|Image Preview/i.test(name)){const identity=identityForLabel(name);el.src=identityImage(identity.key,identity.kind);}
 }
 if(name==='Page photo'&&company(location.pathname.split('/')[2])) addDecoration(el,identityImage('company:'+company(location.pathname.split('/')[2]).id,'logo'),64);

 if(n.role==='AXTextField'&&path==='0.4.1.1.0.1'){
  const showSearch=()=>{searchTransition=true;wrapSearchLayout();if(document.activeElement!==el)el.focus({preventScroll:true});};el.addEventListener('focus',showSearch);el.addEventListener('input',showSearch);
  el.value=new URLSearchParams(location.search).get('keywords')||new URLSearchParams(location.search).get('q')||'';
  el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const category=location.pathname.startsWith('/search/results/')?location.pathname.split('/')[3]:'all';go('/search/results/'+category+'/?keywords='+encodeURIComponent(el.value.trim()));}});
 }
 if(n.role==='AXTextField'&&location.pathname.startsWith('/jobs/')&&path==='0.4.1.0.1.0.1'){el.value=new URLSearchParams(location.search).get('keywords')||'logistics';el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();filterMenu=null;go('/jobs/search-results/?keywords='+encodeURIComponent(el.value.trim()));}});}
 if(path==='0.4'){el.classList.add('ax-global');}
 if(path==='0.4.0'){el.classList.add('logo');el.dataset.action='home';const mark=el.querySelector('[aria-hidden]');if(mark)mark.textContent='SL';}
 if(path==='0.5'){el.dataset.axMain='true';el.classList.add('ax-content');}
 if(path==='0.5.0')el.classList.add('ax-columns');
 if(path==='0.5.0.0')el.classList.add('ax-primary');
 if(path==='0.5.0.1')el.classList.add('ax-aside');
 if(path==='0.5.0.2')el.classList.add('ax-footer');
 if(/^0\.5\.0\.0\.0\.\d+$/.test(path))el.classList.add('ax-section');
}
function ownProfileScene(kind='profile'){const scene=structuredClone(axTemplates[kind]),count=s.people.filter(p=>p.connection==='connected').length;if(count){const name=count+' '+(count===1?'connection':'connections');axAt(scene,'0.5.0.0.0.0.0').children.splice(12,0,{role:'AXLink',title:name,href:'/mynetwork/invite-connect/connections/',children:[axText(name)]});}return scene;}
function profileAX(){
 const scene=ownProfileScene();
 const published=s.posts.filter(p=>p.author==='me').length+s.activity.filter(a=>a.kind==='repost').length;
 function activityText(n){if(published&&n.role==='AXStaticText'&&n.value==='You haven’t posted yet')n.value=published+' posts and reposts';for(const c of n.children||[])activityText(c);}activityText(scene);
 // Fill previously empty content slots without shifting captured sibling indexes.
 let sections=scene.children[0].children[5].children[0].children[0].children[0];
 const text=value=>({role:'AXStaticText',value});const group=children=>({role:'AXGroup',children});
 const heading=title=>({role:'AXHeading',title,children:[text(title)]});
 const edit=(title,action)=>({role:'AXLink',title,description:title,action,children:[text('Edit')]});
 for(const [slot,title,action,lines] of [[3,'Experience','edit-experience',s.profile.experience.flatMap(e=>[e.title,e.company,e.description])],[4,'Education',null,[s.profile.education]],[5,'Skills','edit-skills',s.profile.skills],[6,'About','edit-about',[s.profile.about]]]){
  if(sections.children[slot]&&JSON.stringify(sections.children[slot]).indexOf('AXHeading')===-1)sections.children[slot]=group([heading(title),...(action?[edit('Edit '+title.toLowerCase(),action)]:[]),...lines.map(x=>group([text(x)]))]);
 }
 if(sections.children[7]&&!sections.children[7].children?.length){sections.children[7]=group([heading('Interests'),...s.profile.interests.map(x=>group([text(x)])),...s.companies.filter(c=>c.following).map(c=>({role:'AXLink',title:c.name,href:'/company/'+c.id+'/home/',children:[text(c.name)]}))]);}
 const nodes=renderAX(scene,{profile:s.profile,bind:(el,n,name,path)=>{bindProfileAX(el,n,name,path);if(n.href)el.href=n.href;if(n.action)el.dataset.action=n.action;}});
 app.replaceChildren(...nodes);document.body.classList.add('ax-profile');
}
function eventDate(timestamp) {
  return new Date(timestamp).toLocaleDateString('en-CA', {timeZone:'Asia/Dubai'});
}
function eventDayLabel(timestamp) {
  const format = date => date.toLocaleDateString('en-US', {timeZone:'Asia/Dubai'});
  const day = format(new Date(timestamp));
  return day === format(new Date(s.clock)) ? 'today' : 'on ' + day;
}
function appliedNative(){
 const scene=structuredClone(axTemplates['applied-populated']),primary=axAt(scene,'0.5.0.0'),sample=primary.children.slice(7,14),tail=primary.children.slice(14),applications=s.applications.filter(a=>a.status==='submitted');
 primary.children=primary.children.slice(0,7);
 for(const a of applications){const j=s.jobs.find(j=>j.id===a.job),c=company(j.company),row=axGroup(structuredClone(sample));axReplace(row,{'Associate - Fleet Management (Logistics Experience Required)':j.title,'Shipa':c.name,'Dubai (On-site)':j.city+' ('+j.mode+')','Applied 37m ago':'Applied '+eventDayLabel(a.at),'(Posted 5mo ago)':'(Posted '+eventDayLabel(j.postedAt)+')'});row.children[1].href='/jobs/view/'+j.id+'/';row.children[2].action='application-note';row.children[2].id=a.id;row.children[6].action='application-options';row.children[6].id=a.id;primary.children.push(...row.children);}
 primary.children.push(...tail);axReplace(scene,{'Applied · 1':'Applied · '+applications.length,'Saved · 0':'Saved · '+s.savedJobs.length,'In Progress · 0':'In Progress · '+(s.applicationDrafts||[]).length});
 paintNative(scene,(el,n,name)=>{if(n.role==='AXCheckBox'){const label=name.split(' · ')[0],stage={Saved:'saved',Applied:'applied','In Progress':'in-progress',Archived:'archived'}[label];if(stage){el.dataset.stage=stage;el.checked=stage==='applied';}}});document.body.classList.add('ax-tracker');
}
function normalAX(kind){
 if(kind==='applied'&&(new URLSearchParams(location.search).get('stage')||'saved')==='applied'&&s.applications.some(a=>a.status==='submitted'))return appliedNative();
 const scene=structuredClone(axTemplates[kind]);
 const primary=scene.children[0].children[5].children[0].children[0];
 const text=value=>({role:'AXStaticText',value}),group=children=>({role:'AXGroup',children});
 const linkNode=(title,href)=>({role:'AXLink',title,href,children:[text(title)]});
 const heading=title=>({role:'AXHeading',title,children:[text(title)]});
 const stage=new URLSearchParams(location.search).get('stage')||'saved';
 if(kind==='tracker'||kind==='applied'){
  const rows=stage==='applied'?s.applications.filter(a=>a.status==='submitted').map(a=>({job:a.job,status:'Applied',at:a.at})):stage==='saved'?s.savedJobs.map(job=>({job,status:'Saved'})):stage==='in-progress'?(s.applicationDrafts||[]).map(a=>({job:a.job,status:'In Progress',at:a.at})):[];
  const counts={'In Progress':(s.applicationDrafts||[]).length,Saved:s.savedJobs.length,Applied:s.applications.filter(a=>a.status==='submitted').length};
  function update(n){for(const k of ['title','description','value'])if(typeof n[k]==='string')n[k]=n[k].replace(/(Saved|Applied|In Progress) · 0/g,(_,label)=>label+' · '+counts[label]);for(const c of n.children||[])update(c);}
  update(scene);
  if(rows.length){primary.children[3]=group(rows.map(r=>{const j=s.jobs.find(j=>j.id===r.job);return group([heading(j?.title||r.job),linkNode(j?.title||r.job,'/jobs/view/'+r.job+'/'),group([text(company(j?.company)?.name||'')]),group([text(r.status+(r.at!=null?' · '+eventDate(r.at):''))])]);}));if(kind==='tracker')primary.children[4]=group([]);}
 }else if(kind==='received'){
  const incoming=s.receivedInvitations||[];
  const rows=incoming.map(i=>{
   const name=invitePeer(i.sender).name;
   return group([linkNode(name,inviteProfile(i.sender)),text(i.note||'No note'),axButton('Accept invitation from '+name,'accept-invite',i.id)]);
  });
  const [empty,suggestions]=primary.children[2].children;
  if(!rows.length)rows.push(empty);
  else axReplace(primary.children[1],{'Focused 0':'Focused '+rows.length});
  primary.children[2].children=[...rows,suggestions].concat(s.people.map(p=>group([linkNode(p.name,'/in/'+p.id+'/'),group([text(p.role)]),{role:'AXButton',title:p.connection==='none'?'Invite '+p.name+' to connect':p.connection==='pending'?'Pending':'Message',action:p.connection==='none'?'connect':p.connection==='pending'?'pending':'message',id:p.id}])));
 }
 if(kind==='tracker'||kind==='applied')document.body.classList.add('ax-tracker');
 app.replaceChildren(...renderAX(scene,{profile:s.profile,bind:(el,n,name,path)=>{
  bindProfileAX(el,n,name,path);if(n.href)el.href=n.href;if(n.action){el.dataset.action=n.action;el.dataset.id=n.id;}
  if(name==='Sent')el.href='/mynetwork/invitation-manager/sent/';if(name==='Received')el.href='/mynetwork/invitation-manager/';if(name==='Find more jobs')el.href='/jobs/';if(name==='Back')el.dataset.action='home';
  if(n.role==='AXCheckBox'){
   const label=name.split(' · ')[0],id={Saved:'saved',Applied:'applied','In Progress':'in-progress',Archived:'archived'}[label];
   if(id){el.dataset.stage=id;el.checked=stage===id;}
  }
 }}));document.body.classList.add('ax-profile');
}
function introAX(){
 const names={'First name':'firstName','Last name':'lastName','Additional name':'additionalName','Headline':'headline','Country/Region':'country','City':'city','Industry':'industry'};
 const fieldValues=Object.fromEntries(Object.entries(names).map(([name,id])=>[name,{id,value:s.profile[id]}]));
 const [root]=renderAX(axTemplates['edit-intro'],{profile:s.profile,fieldValues,bind:bindProfileAX});
 modal.replaceChildren(...root.childNodes);modal.setAttribute('aria-label','Edit intro');modal.classList.add('ax-editor');
}
// Captured native scene helpers. The DOM itself carries the hierarchy.
let nativeOverlay=null, invitationPerson=null, repostOpen=false;
let filterMenu=null,filterDraft=null,filterCompanyQuery='';let peopleFilter=null;
const axAt=(scene,path)=>path.split('.').reduce((n,i)=>n?.children?.[+i],scene);
const axText=value=>({role:'AXStaticText',value:String(value??'')});
const axGroup=children=>({role:'AXGroup',children});
function axWalk(n,fn,path=''){fn(n,path);for(const [i,c] of (n.children||[]).entries())axWalk(c,fn,path?path+'.'+i:String(i));}
function axReplace(scene,map){axWalk(scene,n=>{for(const k of ['title','description','value'])if(typeof n[k]==='string')for(const [a,b]of Object.entries(map))n[k]=n[k].split(a).join(b??'');});}
function axSet(scene,path,text){const n=axAt(scene,path);if(!n)return;n.children=[axText(text)];if(['AXHeading','AXLink'].includes(n.role))n.title=text;}
function paintNative(scene,bind){
 document.body.dataset.nativeView=viewPath().split('/')[1]||'feed';
 const inbox=document.body.dataset.nativeView==='messaging';
 document.body.classList.remove('ax-tracker');document.body.classList.toggle('ax-profile',!inbox);
 app.replaceChildren(...renderAX(scene,{profile:s.profile,literalText:inbox,bind:(el,n,name,path)=>{if(!inbox)bindProfileAX(el,n,name,path);if(n.href)el.href=n.href;if(n.action){el.dataset.action=n.action;el.dataset.id=n.id||'';}if(n.composerField){el.dataset.composerField=n.composerField;if(!n.composerField.startsWith('reply-')&&(commentDrafts.get(n.composerField)?.trim()||commentImages.has(n.composerField)))el.setAttribute('role','none');}if(n.field)el.id=n.field;if(n.anchor)el.id='anchor-'+n.anchor;if(n.submitFor){el.dataset.submitFor=n.submitFor;el.hidden=!n.submitFor.startsWith('reply-')&&!commentDrafts.get(n.submitFor)?.trim()&&!commentImages.has(n.submitFor);}if(n.role==='AXMenuItem')el.setAttribute('role','menuitem');if(n.fieldValue!==undefined){el.value=n.fieldValue;el.dataset.previousText=n.fieldValue;}bind?.(el,n,name,path);}}));
 if(searchTransition&&location.pathname.startsWith('/search/'))wrapSearchLayout();
}
function wrapSearchLayout(){
 const header=app.querySelector('[data-axpath="0.4"]'),main=app.querySelector('[data-axpath="0.5"]');
 if(header&&main&&!header.closest('.search-navigation-layout')){const layout=document.createElement('div');layout.setAttribute('role','group');layout.className='search-navigation-layout';header.before(layout);layout.append(header,main);}
}
function nativeForm(kind,bind){nativeOverlay=kind;const scene=structuredClone(axTemplates[kind]);paintNative(scene,bind);window.scrollTo(0,0);}
const activityTabs = {Posts:'all', Images:'images', Reactions:'reactions', Comments:'comments'};
const activityURL = (slug,tab) => '/in/'+encodeURIComponent(slug)+'/recent-activity/'+tab+'/';
const activityLink = (title,href) => ({role:'AXLink',title,href,children:[axText(title)]});

function memberActivity(member,tab){
 const entries=[];
 for(const post of s.posts){
  if(!post.available || s.hiddenPosts?.includes(post.id))continue;
  if(tab==='comments'){
   for(const comment of post.comments){
    if(comment.author===member.id && comment.authorType!=='company' && visibleComment(comment))
     entries.push({post,comment,at:comment.at});
   }
  }else if(tab==='reactions'){
   const reaction=post.memberReactions?.find(entry=>entry.author===member.id);
   if(reaction)entries.push({post,reaction,at:reaction.at});
  }else if((tab==='all' || (tab==='images' && post.image)) && post.author===member.id && post.authorType!=='company'){
   entries.push({post,at:post.at});
  }
 }
 return entries.sort((a,b)=>b.at-a.at);
}

function memberActivityRow({post,comment,reaction}){
 const label=post.text || 'View post';
 const content=[];
 if(comment)content.push(axText(comment.text || 'Image comment'));
 if(comment?.image)content.push({role:'AXImage',title:comment.image.name,src:comment.image.data});
 if(reaction)content.push(axText(reaction.kind));
 if(post.image && !comment)content.push({role:'AXImage',title:post.image.name || 'Post image',src:postArtwork(post)});
 content.push(activityLink(label,'/feed/update/'+post.id+'/'));
 return axGroup(content);
}

function personNative(id){
 const p=person(id);if(!p)return false;
 const scene=structuredClone(axTemplates[p.connection==='connected'?'suite-connected-profile':p.connection==='pending'?'person-pending':p.layout==='colleague'?'person-colleague':'person']);
 axReplace(scene,{'Aleksei Pupyshev':p.name,'#agentic orchestration | Entrepreneur, Investor, Deep Learning Engineer, Researcher, ex-Quant, ex-Neuroscientist':p.role,'Gravity Protocol + 1 more':company(p.company)?.name||'Freelance','Fatmah Alqaisi':p.name,'Co-Founder & Chief Operating Officer | Agentic AI Solutions & AI-Native Transformation | Master’s & Bachelor’s Degrees in Business':p.role});
 axSet(scene,'0.5.0.0.0.0.0.3',p.name);const relationVisible=['connected','pending'].includes(p.connection)||p.layout==='colleague';axSet(scene,'0.5.0.0.0.0.0.'+(relationVisible?5:4),p.role);
 axSet(scene,'0.5.0.0.0.0.0.'+(relationVisible?6:5),(p.city||'Dubai')+', '+(p.country||'United Arab Emirates'));
 const related=axAt(scene,'0.5.0.1');if(related)related.children=[{role:'AXHeading',title:'People you may know',children:[axText('People you may know')]},...s.people.filter(x=>x.id!==p.id).slice(0,5).map(x=>({role:'AXLink',title:x.name,href:'/in/'+x.id+'/',children:[axText(x.name),axText(x.role)]}))];
 const sections=axAt(scene,'0.5.0.0.0');if(sections?.children?.[1])sections.children[1]=axGroup([{role:'AXHeading',title:'About',children:[axText('About')]},axGroup([axText(p.about)]),{role:'AXHeading',title:'Experience',children:[axText('Experience')]},...(p.experience||[{title:p.role,company:company(p.company)?.name,description:p.about}]).map(e=>axGroup([axText(e.title),axText(e.company),axText(e.description)])),{role:'AXHeading',title:'Skills',children:[axText('Skills')]},...p.skills.map(axText)]);
 const activityIndex=p.connection==='connected'?3:2;
 const section=structuredClone(axAt(axTemplates['suite-connected-profile'],'0.5.0.0.0.3'));
 const panel=axAt(section,'0.0');
 const recent=memberActivity(p,'all').slice(0,3);
 panel.children[1]=axGroup([]);
 panel.children[2]=axGroup([activityLink('Posts',activityURL(id,'all'))]);
 panel.children[3]=axGroup([activityLink('Comments',activityURL(id,'comments'))]);
 panel.children[4]=axGroup([axGroup(recent.length?recent.map(memberActivityRow):[axText('No posts yet')]),activityLink('Show all posts',activityURL(id,'all'))]);
 sections.children[activityIndex]=section;
 if(s.actor?.kind==='person' && s.actor.id===p.id){
   sections.children[0].children.push(axButton('Edit profile','npc-profile-edit'));
   const details=sections.children[1];
   if(p.education)details.children.push({role:'AXHeading',title:'Education',children:[axText('Education')]},axText(p.education));
   if(p.interests?.length)details.children.push({role:'AXHeading',title:'Interests',children:[axText('Interests')]},axText(p.interests.join(' · ')));
 }
 paintNative(scene,(el,n,name)=>{if(name.startsWith('Invite '+p.name)){el.dataset.action='connect';el.dataset.id=p.id;}if(name.startsWith('Pending,')||name==='Message'){el.dataset.action=p.connection==='pending'?'pending':'message';el.dataset.id=p.id;}if(name==='More'){el.dataset.action='person-more';el.dataset.id=p.id;}if(name===company(p.company)?.name){el.dataset.action='company-view';el.dataset.id=p.company;}});return true;
}
function inviteNative(id,note=false){
 if(s.actor){
  const name=s.messagingUser.name;
  dialog('Invite '+name+' to connect',note?area('Invitation note','invitation-note','',s.noteLength):'',
   note?btn('Send','send-note',id):btn('Add a note','add-note',id)+btn('Send without a note','send-plain',id));
  return;
 }
 invitationPerson=id;nativeOverlay=note?'invite-note':'invite';const scene=structuredClone(axTemplates[nativeOverlay]);
 axReplace(scene,{'Aleksei':invitePeer(id).name.split(' ')[0]});
 axWalk(scene,n=>{if(n.role==='AXTextArea'){n.field='invitation-note';n.value='';}if(n.role==='AXStaticText'&&String(n.value).includes('personalized invitation'))n.value=`${s.limits.notes} personalized invitations remaining`;});
 paintNative(scene,(el,n,name)=>{const a={'Dismiss':'native-close','Cancel':'native-close','Add a note':'add-note','Send without a note':'send-plain','Send':'send-note'}[name];if(a){el.dataset.action=a;el.dataset.id=id;}if(n.role==='AXTextArea')el.maxLength=s.limits.noteLength;});
}
function sentNative(){
 const pending=s.invitations.filter(i=>i.status==='pending');if(!pending.length)return normalAX('sent');
 const scene=structuredClone(axTemplates['sent-populated']),rows=axAt(scene,'0.5.0.0.2'),sample=rows.children.slice(0,6);
 rows.children=pending.flatMap(inv=>{const row=structuredClone(sample),p=invitePeer(inv.person),container=axGroup(row);axReplace(container,{'Sent today':'Sent '+eventDayLabel(inv.at),'Aleksei Pupyshev':p.name,'#agentic orchestration | Entrepreneur, Investor, Deep Learning Engineer, Researcher, ex-Quant, ex-Neuroscientist':p.role||p.industry,'Hi Aleksei, I’m testing the Utana LinkedIn workflow from this account. Let’s connect.':inv.note});row[0].href=inviteProfile(p.id);row[4].action='withdraw';row[4].id=p.id;return row;});
 axReplace(scene,{'People 2':'People '+pending.length});paintNative(scene,(el,n,name)=>{if(name==='Sent')el.href='/mynetwork/invitation-manager/sent/';if(name==='Received')el.href='/mynetwork/invitation-manager/';});
}

function connectionsNative(){
 const people=s.people.filter(p=>p.connection==='connected');if(!people.length){paintNative(structuredClone(axTemplates['suite-connections']));return;}
 const scene=structuredClone(axTemplates['suite-connected']),list=axAt(scene,'0.5.0.0.0'),sample=list.children[1];
 axReplace(scene,{'1 connection':people.length+' '+(people.length===1?'connection':'connections')});
 list.children=[list.children[0],...people.map(p=>{const row=structuredClone(sample);axReplace(row,{'Aleksei Pupyshev':p.name,'#agentic orchestration | Entrepreneur, Investor, Deep Learning Engineer, Researcher, ex-Quant, ex-Neuroscientist':p.role});axWalk(row,n=>{if(n.role==='AXLink'){if(String(n.title).startsWith('Send a message')){n.action='message';n.id=p.id;}else n.href='/in/'+p.id+'/';}});return row;})];paintNative(scene);
}
function contentSearchNative(){
 const scene=structuredClone(axTemplates['suite-search-content']),q=new URLSearchParams(location.search).get('keywords')||new URLSearchParams(location.search).get('q')||'',list=axAt(scene,'0.5.1.0'),sample=list.children[0];
 const matches=s.posts.filter(p=>(p.text+' '+company(p.company)?.name).toLowerCase().includes(q.toLowerCase()));
 list.children=matches.slice(0,10).map(p=>{const row=structuredClone(sample),card=row.children[0];card.children[5]=axGroup([axText(p.text)]);decoratePostImages(row,p);axWalk(row,n=>{if(n.role==='AXButton'&&['Repost','Comment','Open reactions menu'].includes(n.title)){n.action='open-post';n.id=p.id;}if(n.role==='AXButton'&&String(n.title).startsWith('Reaction button state:')){n.title='Reaction button state: '+(p.reaction||'no reaction');n.action='like';n.id=p.id;}});inlineDiscussion(card,p);return row;});paintNative(scene);
}

function postArtwork(p){
 const source=p.image?.data;
 if(source&&!/^\/assets\/(logistics|agentic|learning|media|operations)\.svg$/.test(source))return source;
 return visualImage(p.id+' '+p.text,'scene');
}
function decoratePostImages(row,p){const author=person(p.author)||s.profile;const org=company(p.company||author.company);const identity=p.authorType==='company'?(org?.name||author.name):author.name;axReplace(row,{'Utana Agentic Technologies LLC':identity,'Aleksei Pupyshev':author.name});axWalk(row,n=>{if(p.authorType!=='company'&&org){for(const k of ['title','description','value']){const v=n[k];if(typeof v==='string'&&(v.trim()===org.name||v.startsWith('View company: '+org.name)||v.startsWith('Open control menu for post by '+org.name)))n[k]=v.replace(org.name,author.name);}}if(['AXLink','AXImage'].includes(n.role)&&String(n.title).startsWith('View company: '+author.name)&&p.authorType!=='company'){n.title='View '+author.name+'’s profile';n.description=n.title;if(n.role==='AXLink')n.href='/in/'+(p.author==='me'?s.profile.slug:p.author)+'/';}if(n.role==='AXLink'&&String(n.title).trim()===identity&&p.authorType!=='company')n.href='/in/'+(p.author==='me'?s.profile.slug:p.author)+'/';});axWalk(row,n=>{if(n.role==='AXImage'&&/View image|No alternative|Image Preview/i.test(n.title||n.description||''))n.src=postArtwork(p);});}
function trendingCompanies(){
 const scene=structuredClone(axTemplates['suite-feed-trending']),card=scene.children[0];
 const keywords=[...s.profile.skills,...s.profile.interests];
 const scores=s.companies.map(c=>({company:c,score:s.posts.filter(p=>(p.company||person(p.author)?.company)===c.id&&p.available&&keywords.some(k=>matches(k,p.text,c.industry))).length})).sort((a,b)=>b.score-a.score||a.company.id.localeCompare(b.company.id));
 const sample=card.children[2];card.children.splice(2,3,...scores.slice(0,3).map(({company:c})=>{const row=structuredClone(sample);axReplace(row,{'DHL Global Forwarding':c.name,'Transportation, Logistics, Supply Chain and Storage':c.industry});row.href='/company/'+c.id+'/home/';const button=row.children[5];button.title=c.following?'Following, click to unfollow '+c.name:'Follow '+c.name;button.description=button.title;button.action='follow';button.id=c.id;return row;}));card.children.at(-1).href='/search/results/companies/?keywords='+encodeURIComponent(s.profile.industry);return scene;
}
let replyTarget=null, optionsTarget=null, feedRecent=false;
const expandedReplies=new Set();
const shownComments=new Map(), commentSort=new Map(), commentDrafts=new Map();
const axButton=(title,action,id)=>({role:'AXButton',title,action,id});
const commentImages = new Map();
const commentMentions = new Map();
let memberMenuPost = null;
let shareRecipient = null;

function mentionText(text) {
  return (text.match(/^\s+|\S(?:[\s\S]*\S)?|\s+$/g)||[]).map(axText);
}
function richText(record) {
  const nodes = [];
  let end = 0;
  for (const mention of record.mentions || []) {
    const organization = company(mention.id);
    const entity = organization || person(mention.id);
    if (!entity || record.text.slice(mention.start, mention.start + entity.name.length) !== entity.name) continue;
    if (end < mention.start) nodes.push(...mentionText(record.text.slice(end, mention.start)));
    nodes.push({role:'AXLink', title:organization?'View company: '+entity.name:'View '+entity.name+'’s profile', href:organization ? '/company/'+entity.id+'/home/' : '/in/'+entity.id+'/', children:[axGroup([axGroup([axText(entity.name)])])]});
    end = mention.start + entity.name.length;
  }
  if (!record.mentions?.length) return [axText(record.text)];
  nodes.push(...mentionText(record.text.slice(end)));
  return nodes;
}

function editorMentions(field) {
  if (field === 'post-text') return postDraft.mentions ??= [];
  if (!commentMentions.has(field)) commentMentions.set(field, []);
  return commentMentions.get(field);
}

function updateMentionChoices(input) {
  document.getElementById('mention-choices')?.remove();
  const mentions = editorMentions(input.id);
  const old = input.dataset.previousText ?? '';
  const value = input.value;
  let prefix = 0, tail = 0;
  while (prefix < old.length && prefix < value.length && old[prefix] === value[prefix]) prefix++;
  while (tail < old.length-prefix && tail < value.length-prefix && old.at(-1-tail) === value.at(-1-tail)) tail++;
  for (let i=mentions.length-1; i>=0; i--) {
    const m = mentions[i], entity = company(m.id) || person(m.id);
    if (m.start >= old.length-tail) m.start += value.length-old.length;
    else if (!entity || m.start+entity.name.length > prefix) mentions.splice(i,1);
  }
  input.dataset.previousText = value;
  const caret = input.selectionStart;
  const match = /(?:^|\s)@([^@\n]{1,60})$/.exec(value.slice(0,caret));
  if (!match) return;
  const choices = [...s.people,...s.companies].filter(entity=>entity.name.toLowerCase().includes(match[1].toLowerCase())).slice(0,8);
  if (!choices.length) return;
  const box=document.createElement('div');
  box.id='mention-choices';box.setAttribute('role','list');box.setAttribute('aria-label','Mention suggestions');
  const group=document.createElement('div'), rows=document.createElement('div');
  group.setAttribute('role','group');rows.setAttribute('role','group');group.append(rows);box.append(group);
  for (const entity of choices) {
    const option = document.createElement('button');
    option.type='button';option.textContent=entity.name;
    option.setAttribute('aria-label',s.actor?[entity.name,entity.role||entity.industry].filter(Boolean).join(' · '):entity.name+' '+(entity.industry?'Company • '+entity.industry:(entity.connection==='connected'?'1st':entity.degree||'2nd')+' • '+entity.role));
    option.addEventListener('click',()=>{
      const start = caret-match[1].length-1;
      input.setRangeText(entity.name+' ',start,caret,'end');
      input.dispatchEvent(new Event('input',{bubbles:true}));
      mentions.push({id:entity.id,start});
      mentions.sort((a,b)=>a.start-b.start);
      input.focus();
    });
    const row=document.createElement('div');row.setAttribute('role','group');row.append(option);rows.append(row);
  }
  let portal=document.querySelector('[data-axpath="0.6"]');
  if(input.id==='post-text' && !s.actor){
    const root=document.querySelector('[data-axpath="0"]');
    portal=root.querySelector(':scope > [data-mention-portal]');
    if(!portal){portal=document.createElement('div');portal.setAttribute('role','group');portal.dataset.mentionPortal='';root.append(portal);}
  }
  if(portal)portal.append(box);else input.after(box);
  const rect=input.getBoundingClientRect();
  box.style.left=Math.max(4,Math.min(rect.left,innerWidth-box.offsetWidth-4))+'px';
  box.style.top=(innerHeight-rect.bottom>=box.offsetHeight?rect.bottom:Math.max(4,rect.top-box.offsetHeight))+'px';
}

function bindSocialCard(card,post) {
  if(post.memberReactions?.length){
    const reactions=post.memberReactions.map(entry=>{
      const org=entry.authorType==='company';
      const member=org?company(entry.author):person(entry.author);
      return activityLink((member?.name||'Member')+' · '+entry.kind,org?'/company/'+entry.author+'/home/':'/in/'+entry.author+'/');
    });
    card.children.push(axGroup([axText(reactions.length+' member reactions'),...reactions]));
  }
  // Preserve the original control positions until the menu is opened.
  const trigger=card.children.find(n=>n.title?.startsWith('Open control menu for post by'));
  if(trigger && !trigger.action){
    trigger.title='Open control menu for post by '+postByline(post);
    trigger.description=trigger.title; trigger.action='member-menu'; trigger.id=post.id;
    if(memberMenuPost===post.id){
      const menu=structuredClone(axTemplates['member-menu']);
      axReplace(menu,{'Utana Agentic Technologies LLC':postByline(post)});
      axWalk(menu,n=>{
        if(n.title==='Copy link to post') Object.assign(n,{action:'copy-member-post',id:post.id});
        if(n.title==='Not interested') Object.assign(n,{action:'hide-post',id:post.id});
      });
      card.children.splice(card.children.indexOf(trigger)+1,0,menu);
    }
  }
  axWalk(card,n=>{
    if(n.title==='Send' && ['AXLink','AXButton'].includes(n.role))Object.assign(n,{action:'share-post',id:post.id});
    if(n.title==='Not interested' && n.role==='AXMenuItem')Object.assign(n,{action:'hide-post',id:post.id});
  });
  if(post.mentions?.length){
    axWalk(card,n=>{if(n.role==='AXGroup' && n.children?.some(c=>c.role==='AXStaticText' && c.value===post.text))n.children=richText(post);});
  }
}
function postByline(post) {
  return (post.authorType==='company'?company(post.company):person(post.author))?.name || 'Member';
}
function sharePost(postId,query=''){
  const post=s.posts.find(p=>p.id===postId);
  const scene=structuredClone(axTemplates['share-dialog']);
  axReplace(scene,{'Utana Agentic Technologies LLC':postByline(post)});
  const list=axAt(scene,'0.2.0'), sample=list.children[3];
  const contacts=s.people.filter(p=>p.connection==='connected' && matches(query,p.name,p.role));
  list.children.splice(3);
  for(const contact of contacts){
    const row=structuredClone(sample);
    row.title=contact.name; row.description=contact.name;
    row.children[0].children=[axText(contact.name)];row.children[1].children=[axText(contact.role)];
    row.action='choose-recipient';row.id=postId+'|'+contact.id;
    const checkbox=axAt(row,'2.0');checkbox.selected=shareRecipient===contact.id;
    if(shareRecipient===contact.id)list.children[2].children=[row];
    else list.children.push(row);
  }
  if(shareRecipient)axAt(scene,'0.2').children.splice(1,1,axGroup([{role:'AXTextArea',title:'Write a message…',field:'share-note'},axGroup([])]),axButton('Send','deliver-post',postId));
  paintNative(scene,(el,n,name,path)=>{
    if(n.role==='AXCheckBox')el.checked=Boolean(n.selected);
    if(path==='0.2.0.1.1'){
      el.setAttribute('aria-label','Search connections');el.value=query;
      el.oninput=()=>{sharePost(postId,el.value);document.querySelector('[aria-label="Search connections"]').focus();};
    }
    if(name==='Dismiss')el.dataset.action='native-close';
    if(name==='Copy link to post'){el.dataset.action='copy-member-post';el.dataset.id=postId;}
  });
  nativeOverlay='share';
}

const companyTopics=['Service request','Request a demo','Support','Careers','Other'];
function companyMessage(id){
  if ((s.messages || []).some(message => message.peer === id)) {
    companyContentNative(id,'home',true);
    return;
  }
  const scene=structuredClone(axTemplates['company-message']);
  axReplace(scene,{'Utana Agentic Technologies LLC':company(id).name});
  const fields=axAt(scene,'0.2.0').children;
  fields.splice(6,0,axGroup([{role:'AXTextArea',title:'Compose message*',field:'company-message'},axGroup([])]));
  paintNative(scene,(el,n,name,path)=>{
    if(name==='Conversation topic*' && el.tagName==='SELECT'){
      el.id='company-topic';el.options[0].value='';
      for(const topic of companyTopics)el.add(new Option(topic,topic));
    }
    if(path==='0.2.0.9.0')el.dataset.messageCount='';
    if(name==='Send message'){el.dataset.action='deliver-company';el.dataset.id=id;}
    if(name==='Dismiss')el.dataset.action='native-close';
  });
  nativeOverlay='company-message';
}

function messagingNative(recipient) {
  const all = s.messages || [];
  const owner=s.actor?.id||'me';
  const contacts=[...new Set(all.slice().reverse().map(m=>m.peer))];
  const entity=id=>id==='me'?(s.messagingUser||s.profile):company(id)||person(id);
  const selected=recipient || (s.actor?'me':contacts[0]);
  const peer=selected && selected!==owner && (!s.actor || selected==='me') && entity(selected);
  const group = (...children)=>axGroup(children);
  const heading = title=>({role:'AXHeading',title,children:[axText(title)]});
  const threadURL = id=>'/messaging/?recipient='+encodeURIComponent(id);
  const list = {role:'AXList',title:'Conversation List',children:[group()]};
  for(const id of contacts) {
    const last=all.filter(m=>m.peer===id).at(-1);
    const prefix=last.sender===owner?'You':entity(id)?.name||id;
    const summary=last.post?prefix+' sent a post':prefix+': '+last.text;
    const title=heading(entity(id)?.name || id);
    title.action='open-thread';title.id=id;
    const row=group(group(group(group(group(),title,group(),axText(eventDate(last.at)),group(axText(summary))))));
    row.action='open-thread';row.id=id;row.contactName=entity(id)?.name||id;
    list.children.push(row);
  }
  const messages={role:'AXList',children:[group()]};
  for(const m of all.filter(m=>m.peer===selected)){
    const post=s.posts.find(p=>p.id===m.post);
    const sender=entity(m.sender);
    const senderName=sender?.name||'Participant';
    const href=m.sender==='me'?'/in/'+encodeURIComponent(sender.slug)+'/':npcPath(m.sender,!!company(m.sender));
    const author={role:'AXLink',title:senderName,href};
    const body=group(group(axText(m.text)),group());
    const contents=group(author,group(author),body);
    if(post){
      const href='/feed/update/'+post.id+'/', by=postByline(post);
      const postLink=(title)=>({role:'AXLink',title,href,children:[axText(title)]});
      contents.children.push(group(group(postLink(by+', graphic.'),group(postLink('View: '+by)),group(postLink(post.text)))));
    }
    const messageRow=group(group(),axText(senderName+' sent a message'),contents);
    messageRow.message=m;
    messages.children.push(messageRow);
  }
  const name=peer?.name||'';
  const titleLink={role:'AXLink',title:name,href:threadURL(selected||''),children:[heading(name)]};
  const thread=group(group(group(group(group(titleLink)),group(),group(group(messages)))));
  const inbox=group(heading('Messaging'),group(),group(),group(),group(),group(),group(group(),group(list)),thread);
  const navBar=group({role:'AXLink',title:'Home',href:s.feedPath||'/feed/'});
  const shell=group(group(),group(),group(),group(),group(group(),navBar,group(group(inbox))));
  const oldHistory=app.querySelector('.message-history');
  const sameThread=oldHistory && oldHistory.dataset.peer===selected;
  const keepScroll=sameThread && oldHistory.scrollHeight-oldHistory.scrollTop-oldHistory.clientHeight>32;
  const scrollTop=oldHistory?.scrollTop||0;
  const switchLink=document.getElementById('portal-account');
  if(switchLink)document.body.append(switchLink);
  document.body.classList.remove('npc-feed');
  paintNative({role:'AXWebArea',children:[shell]},(el,n)=>{
    if(n===inbox)el.classList.add('message-inbox');
    if(n===navBar)el.classList.add('message-nav');
    if(n===inbox.children[6])el.classList.add('message-conversations');
    if(n===thread)el.classList.add('message-thread');
    if(n===messages){el.classList.add('message-history');el.dataset.peer=selected||'';}
    if(n.contactName){
      el.classList.add('message-contact-row');el.classList.toggle('current',n.id===selected);
      el.dataset.initials=n.contactName.split(/\s+/).slice(0,2).map(word=>word.match(/[\p{L}\p{N}]/u)?.[0]||'').join('').toUpperCase();
    }
    if(n.message){
      el.classList.add('message-entry');el.classList.toggle('outgoing',n.message.sender===owner);
      const stamp=document.createElement('time');stamp.dateTime=new Date(n.message.at).toISOString();
      stamp.textContent=new Date(n.message.at).toLocaleString('en-GB',{timeZone:'Asia/Dubai',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      el.append(stamp);
    }
    if(n.action==='open-thread' && n.role==='AXGroup' && n.id){el.tabIndex=0;el.onkeydown=e=>{if(e.key==='Enter')go(threadURL(n.id));};}
  });
  const bar=app.querySelector('.message-nav');
  bar.insertAdjacentHTML('beforeend','<strong class="message-brand">SimKedin</strong>');
  if(s.sessionRole==='user')bar.insertAdjacentHTML('beforeend',btn('Me','me','','quiet'));
  if(switchLink)bar.append(switchLink);
  const history=app.querySelector('.message-history');
  history.scrollTop=keepScroll?scrollTop:history.scrollHeight;
  if(!s.actor){
    const options=rows=>rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('');
    app.querySelector('.message-conversations').insertAdjacentHTML('beforeend','<label for="message-contact">New message</label><select id="message-contact"><option value="">Choose a recipient</option><optgroup label="People">'+options(s.people)+'</optgroup><optgroup label="Companies">'+options(s.companies)+'</optgroup></select>');
  }
  if(peer){
    const firstCompany=company(selected) && !contacts.includes(selected);
    const topic=firstCompany?'<label for="inbox-topic">Conversation topic</label><select id="inbox-topic">'+companyTopics.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select>':'';
    app.querySelector('.message-thread').insertAdjacentHTML('beforeend','<div class="message-compose" data-peer="'+esc(selected)+'">'+topic+
      area('Message to '+name,'inbox-text','',firstCompany?750:10000)+btn('Send','send-direct',selected,'primary')+'</div>');
  }else{
    app.querySelector('.message-thread').insertAdjacentHTML('beforeend','<p>Choose a recipient to start a conversation.</p>');
  }

}

function employerSite(c,job){
  const website=c.website || 'https://'+c.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.example';
  // Reserved fixture domains have their own navigable employer pages on localhost.
  const url=new URL(website);
  if(url.hostname.endsWith('.example') || url.hostname.endsWith('.test'))
    return '/sites/'+c.id+'/'+(job?'careers/'+job.id+'/':'');
  return job?.applyUrl || website;
}
function employerPage(parts){
  const c=company(parts[1]),job=s.jobs.find(j=>j.id===parts[3] && j.company===c?.id);
  if(!c)return '<section>Company unavailable</section>';
  return '<section class="wide card"><h1>'+esc(c.name)+'</h1><p>'+esc(c.about)+'</p>'+
    (job?'<h2>'+esc(job.title)+'</h2><p>'+esc(job.description)+'</p>':'<h2>Careers</h2>'+s.jobs.filter(j=>j.company===c.id&&!j.closed).map(j=>link(j.title,employerSite(c,j))).join('<br>'))+'</section>';
}

function attachCommentImage(field){
  const input=document.createElement('input');input.type='file';input.accept='image/*';
  input.onchange=async()=>{
    try {
      const file=input.files[0];if(!file)return;
      if(!file.type.startsWith('image/')||file.size>5000000)throw Error('Choose an image under 5 MB');
      commentImages.set(field,{name:file.name,type:file.type,size:file.size,data:await readFileData(file)});
      render();
    } catch(error){fail(error);}
  };
  input.click();
}

function commentComposer(post,replyKey){
 const field=replyKey?'reply-'+replyKey:'comment-'+post.id;
 const editor=structuredClone(axAt(axTemplates['suite-own-post'],'0.5.0.1.0.0.12'));
 if(s.actor) axReplace(editor,{'Muhammad Ali':s.actor.name});
 const input=axAt(editor,'1.0');
 input.field=field;
 input.fieldValue=commentDrafts.get(field)||'';
 const send=axButton(replyKey?'Reply':'Comment',replyKey?'reply-send':'comment-send',replyKey||post.id);
 const attachment=commentImages.get(field);
 axWalk(editor,n=>{if(n.title==='Share photo'){n.action='comment-photo';n.id=field;}});
 if(attachment)editor.children.splice(2,0,axGroup([{role:'AXLink',title:'',children:[axGroup([{role:'AXImage',title:'Preview',src:attachment.data}])]},axButton('Dismiss','remove-comment-photo',field)]));
 editor.children.push({...axGroup([send]),submitFor:field});
 editor.composerField=field;
 return editor;
}
function commentOptions(comment,key,name){
 const organization=comment.authorType==='company';
 const author=organization?company(comment.author):person(comment.author);
 const item=(title,action)=>({role:'AXMenuItem',title,action,id:key,children:[axGroup([axText(title)])]});
 const items=[item('Copy link to comment','copy-comment')];
 if(comment.author==='me')items.push(item('Edit','comment-edit'),item('Delete','comment-delete'));
 else{
  if(!organization)items.push(item('Message '+name,'message-comment-author'));
  items.push(item((author?.following?'Unfollow ':'Follow ')+name,'follow-comment-author'),
   item('Block '+name,'comment-block'),item('Seems like AI slop','comment-feedback'),item('Report comment','comment-report'),item('I don’t want to see this','comment-hide'));
 }
 let menu={role:'AXMenu',children:items};
 for(let i=0;i<5;i++)menu=axGroup([menu]);
 return menu;
}
function visibleComment(c){return !c.hidden&&!(c.authorType==='company'?company(c.author):person(c.author))?.blocked;}
let sortingPost=null;
const sortLabels={'Most relevant':'See most relevant comments','Popular':'See comments with the most reactions and replies','In network':'Only see comments from people in your network','Most recent':'See all comments, the most recent comments are first'};
function sortControls(id){
 const button=axButton(commentSort.get(id)||'Most relevant','comment-sort',id);
 if(sortingPost!==id)return [button];
 const items=Object.entries(sortLabels).map(([title,detail])=>({role:'AXMenuItem',title:title+' '+detail,action:'select-comment-sort',id:id+'|'+title,children:[axGroup([axText(title)]),axGroup([axText(detail)])]}));
 let menu={role:'AXMenu',children:items};
 for(let i=0;i<4;i++)menu=axGroup([menu]);
 return [button,menu];
}
function threadRows(post,limit=Infinity){
 const entries=post.comments.map((c,i)=>({comment:c,key:post.id+'|'+(c.id||'legacy-'+i)}));
 const rows=[];
 const showEntry=entry=>visibleComment(entry.comment)||hiddenCommentFeedback.has(entry.key);
 function append({comment,key}){
  if(hiddenCommentFeedback.has(key)){
   rows.push(axGroup([axGroup([axText('Comment hidden for you')]),axGroup([axText('Your feedback helps improve the feed')]),axButton('Comment hidden for you. Your feedback helps improve the feed. Undo','comment-unhide',key)]));
   return;
  }
  if(!visibleComment(comment))return;
  const organization=comment.authorType==='company';
  const author=organization?company(comment.author):person(comment.author),name=author?.name||'Member',slug=comment.author==='me'?s.profile.slug:comment.author;
  const href=organization?'/company/'+slug+'/home/':'/in/'+slug+'/',label=organization?'View company: '+name:'View '+name+'’s profile';
  const time=new Date(comment.at);
  const follow=axButton((author?.following?'Following ':'Follow ')+name,'follow-comment-author',key);
  const options=axButton('View more options for '+name+(/[sS]$/.test(name)?'’':'’s')+' comment.','comment-options',key);
  const reply=axButton('Reply','reply-open',key);
  const replies=entries.filter(x=>x.comment.parent===key.split('|')[1]&&showEntry(x));
  const children=[
   {role:'AXLink',href,children:[axGroup([{role:'AXImage',title:label}])]},
   {role:'AXLink',title:[name,author?.role].filter(Boolean).join(' '),href,children:[axGroup([axText(name)]),axGroup([axText(author?.role)])]},
   axGroup([axText(time.toLocaleDateString('en-GB',{timeZone:'Asia/Dubai'}))])
  ];
  if(comment.author!=='me' && author?.connection!=='connected')children.push(follow);
  children.push(options);
  if(optionsTarget===key)children.push(commentOptions(comment,key,name));
  children.push(axGroup(richText(comment)));
  if(comment.image)children.push({role:'AXLink',title:'',action:'view-comment-image',id:key,children:[axGroup([{role:'AXImage',title:'Image shared by '+name+', no description available',src:comment.image.data}])]});
  const kind=comment.reaction||(comment.liked?'Like':'no reaction');
  const count=(comment.otherReactions||0)+(kind==='no reaction'?0:1);
  const total=comment.otherReactions?(' '+count+(count===1?' reaction':' reactions')):'';
  children.push(
   axButton('Reaction button state: '+kind+total,'comment-like',key),
   axButton('Open reactions menu','comment-reactions',key),
   {...reply,title:replies.length?'Reply '+replies.length:'Reply',children:[reply]}, {role:'AXLink',title:'',href:'/feed/update/'+post.id+'/?comment='+encodeURIComponent(key.split('|')[1])});
  children.at(-1).anchor=key;
  const row=axGroup(children);
  rows.push(replyTarget===key||comment.parent||replies.length?axGroup([row]):row);
  if(replyTarget===key)rows.push(commentComposer(post,key));
  if(replies.length>1 && !expandedReplies.has(key)){
    rows.push(axGroup([axGroup([axButton('See previous replies','expand-replies',key)])]));
    append(replies.at(-1));
  }else for(const entry of replies)append(entry);
 }
 let roots=entries.filter(x=>!x.comment.parent&&showEntry(x));
 if(commentSort.get(post.id)==='In network')roots=roots.filter(x=>x.comment.author==='me'||person(x.comment.author)?.connection==='connected');
 if(commentSort.get(post.id)==='Popular')roots.sort((a,b)=>Number(Boolean(b.comment.reaction))-Number(Boolean(a.comment.reaction)));
 if(commentSort.get(post.id)==='Most recent')roots=roots.slice().sort((a,b)=>b.comment.at-a.comment.at);
 for(const entry of roots.slice(0,limit))append(entry);
 return rows;
}
function inlineDiscussion(card,post){
 bindSocialCard(card,post);
 const control=card.children.find(n=>n.role==='AXButton'&&n.title==='Comment');
 if(!control)return;
 Object.assign(control,{action:'comment',id:post.id});
 const editorIndex=card.children.findIndex(n=>n.role==='AXGroup'&&n.children?.some(c=>c.title==='Show Emoji Picker'));
 if(editorIndex>=0)card.children.splice(editorIndex,1);
 const count=post.comments.filter(visibleComment).length;
 if(!openComments.has(post.id)){
  card.children.push(axButton(count+(count===1?' comment':' comments'),'comment',post.id));
  return;
 }
 card.children.push(axGroup([commentComposer(post)]));
 const roots=post.comments.filter((c,i)=>!c.parent&&(visibleComment(c)||hiddenCommentFeedback.has(post.id+'|'+(c.id||'legacy-'+i)))).length;
 if(roots>1)card.children.push(...sortControls(post.id));
 const limit=shownComments.get(post.id)||2;
 card.children.push(axGroup(roots?threadRows(post,limit):[axText('No comments yet.')]));
 if(roots>limit)card.children.push(axGroup([axButton('See '+(roots-limit)+' more comments','more-comments',post.id)]));
}
function detailDiscussion(scene,post){
 const main=axAt(scene,'0.5.0.1.0'),card=main.children[0];
 bindSocialCard(card,post);
 const index=card.children.findIndex(n=>n.role==='AXGroup'&&n.children?.some(c=>c.title==='Show Emoji Picker'));
 if(index>=0)card.children[index]=commentComposer(post);
 const rows=threadRows(post);
 if(post.comments.filter((c,i)=>visibleComment(c)||hiddenCommentFeedback.has(post.id+'|'+(c.id||'legacy-'+i))).length>1)rows.unshift(...sortControls(post.id));
 main.children.splice(2,main.children.length,...rows);
 const comment=new URLSearchParams(location.search).get('comment');
 if(comment)requestAnimationFrame(()=>document.getElementById('anchor-'+post.id+'|'+comment)?.scrollIntoView({block:'center'}));
}
function commentRef(key){
 const [post,comment]=key.split('|');
 const record=s.posts.find(p=>p.id===post)?.comments.find((c,i)=>(c.id||'legacy-'+i)===comment);
 if(!record)throw Error('Comment unavailable');
 return {post,comment,record};
}
function hiddenPostRow(id){
 const text="Post hidden in feed. You'll get less like this.";
 return axGroup([axGroup([axText(text)]),axButton(text+', Undo','unhide-post',id)]);
}
function feedNative(){
 const scene=structuredClone(axTemplates['suite-feed']),posts=axAt(scene,'0.5.0.1.0');
 if(s.actor) axReplace(scene,{'Muhammad Ali':s.actor.name,'Professional Freelancer':s.profile.headline});
 const shell=posts.children[0],sample=axAt(axTemplates.post,'0.5.0.1.0.0');
 posts.children=[shell,axGroup([axButton('Sort by: '+(feedRecent?'Recent':'Top'),'feed-sort','')]),...(feedRecent?s.posts.slice().sort((a,b)=>b.at-a.at):s.posts).filter(p=>p.id===hiddenPostFeedback||!s.hiddenPosts?.includes(p.id)).slice(0,20).map(p=>{if(p.id===hiddenPostFeedback)return hiddenPostRow(p.id);const row=structuredClone(sample);axReplace(row,{'Aleksei Pupyshev':person(p.author)?.name||s.profile.name,'Utana Agentic Technologies LLC':p.authorType==='company'?(company(p.company)?.name||'Company'):(person(p.author)?.name||s.profile.name)});row.children[6]=axGroup([axText(p.text)]);axWalk(row,n=>{if(n.role==='AXButton'&&String(n.title).startsWith('Reaction button state:')){n.title='Reaction button state: '+(p.reaction||'no reaction');n.action='like';n.id=p.id;}if(['Repost','Comment','Open reactions menu'].includes(n.title)){n.action=n.title==='Comment'?'comment':s.actor && n.title==='Open reactions menu'?'reactions':'open-post';n.id=p.id;}});decoratePostImages(row,p);inlineDiscussion(row,p);return axGroup([row]);})];
 if(s.feedRecommendations!==false)posts.children.splice(2,0,trendingCompanies());
 paintNative(scene,(el,n,name)=>{if(name==='Start a post')el.dataset.action='compose';if(name==='Photo')el.dataset.action='compose-photo';});
}
function composerNative(){
 nativeOverlay='composer';const scene=structuredClone(axTemplates[postDraft.image?'suite-composer-uploaded':'suite-composer']);
 if(s.actor) axReplace(scene,{'Muhammad Ali':s.actor.name});
 paintNative(scene,(el,n,name)=>{if(n.role==='AXTextArea'){el.id='post-text';el.value=postDraft.text||'';el.dataset.previousText=el.value;el.maxLength=3000;}const a={'Dismiss':'composer-dismiss','Scheduled':'schedule','Media':'media','Post':'publish','Post to Anyone':'audience','Edit':'media','Close':'remove-image'}[name];if(a)el.dataset.action=a;});
 if(postDraft.image){
  const preview=document.querySelector('[data-axpath="0.1.1.2.0"]');
  if(preview) addDecoration(preview,postDraft.image.data,320);
 }
}
function scheduleNative(){
 nativeOverlay='schedule';
 const scene=structuredClone(axTemplates['suite-schedule']);
 const halfHour=30*60*1000;
 const time=postDraft.schedule ? new Date(postDraft.schedule) : new Date((Math.floor(s.clock/halfHour)+1)*halfHour);
 const zone={timeZone:'Asia/Dubai'};
 const dateText=time.toLocaleDateString('en-US',zone);
 const timeText=time.toLocaleTimeString('en-US',{...zone,hour:'numeric',minute:'2-digit'});
 const preview=time.toLocaleDateString('en-US',{...zone,weekday:'short',month:'short',day:'numeric'})+', '+timeText;
 axReplace(scene,{'Scheduled (0)':'Scheduled ('+s.scheduled.length+')','Posting at Wed, Dec 23, 5:30 PM':'Posting at '+preview});
 axWalk(scene,n=>{
  if(n.title==='Date*')n.value=dateText;
  if(n.title==='Time*')n.value=timeText;
 });
 paintNative(scene,(el,n,name)=>{
  const action={'Back':'composer-back','Dismiss':'composer-back','Confirm':'native-schedule-save'}[name];
  if(action)el.dataset.action=action;
  if(n.role==='AXTextField')el.id=name==='Date*'?'schedule-date':'schedule-time';
 });
}
function mediaNative(openPicker=true){
 nativeOverlay='media';const scene=structuredClone(axTemplates[postDraft.image?'suite-media-uploaded':'suite-media']);axWalk(scene,n=>{if(n.role==='AXImage'&&n.title==='Image Preview')n.src=postDraft.image?.data;});paintNative(scene,(el,n,name)=>{const a={'Dismiss':'composer-back','Back':'composer-back','Next':'composer-back','Upload from computer':'native-image-upload'}[name];if(a)el.dataset.action=a;});
 const input=document.createElement('input');input.type='file';input.accept='image/*';input.id='image-file';input.hidden=true;app.append(input);if(openPicker)input.click();
}
const searchMatches=matches;
function searchAllNative(){
 const scene=structuredClone(axTemplates['suite-search-all']),q=new URLSearchParams(location.search).get('keywords')||new URLSearchParams(location.search).get('q')||'';
 const body=axAt(scene,'0.5.1.1.0');
 // Saved search contexts can rank verticals differently. The logistics topic
 // has a different first row of filters from the default member/company search.
 const ranked=s.searchVerticals?.[fold(q)];
 if(ranked){
  const filters=axAt(scene,'0.5.0.0');
  const rank=node=>ranked.indexOf(axAt(node,'0.0')?.title?.replace('Filter by ',''));
  filters.children.sort((a,b)=>(rank(a)<0?ranked.length:rank(a))-(rank(b)<0?ranked.length:rank(b)));
 }
 const people=s.people.filter(p=>searchMatches(q,p.name,p.role,p.city,p.about,(p.skills||[]).join(' '),(p.interests||[]).join(' '),company(p.company)?.name));
 const companies=s.companies.filter(c=>searchMatches(q,c.name,c.industry,c.about,c.location));
 const posts=s.posts.filter(p=>searchMatches(q,p.text,company(p.company)?.name));
 const jobs=s.jobs.filter(j=>searchMatches(q,j.title,j.city,j.description,company(j.company)?.name));
 const personRow=p=>{const row=structuredClone(axAt(axTemplates['suite-search-people'],'0.5.1.0.0.0.0'));axReplace(row,{'Fatmah Alqaisi':p.name,'Co-Founder & Chief Operating Officer | Agentic AI Solutions & AI-Native Transformation | Master’s & Bachelor’s Degrees in Business':p.role,'Dubai, United Arab Emirates':p.city+', '+(p.country||'United Arab Emirates')});axWalk(row,n=>{if(n.role==='AXLink'){if(String(n.title).startsWith('Invite ')){if(p.connection==='pending'){n.title='Pending, click to withdraw invitation sent to '+p.name;n.description=n.title;n.action='pending';axWalk(n,c=>{if(c.role==='AXStaticText'&&c.value==='Connect')c.value='Pending';});}else if(p.connection==='connected'){n.title='Message';n.description='Message';n.action='message';axWalk(n,c=>{if(c.role==='AXStaticText'&&c.value==='Connect')c.value='Message';});}else n.action='connect';n.id=p.id;}else n.href='/in/'+p.id+'/';}});return row;};
 body.children[2].children=people.slice(0,3).map(personRow);body.children[19].children=people.slice(3,10).map(personRow);
 body.children[7].children=posts.slice(0,3).map(p=>{const row=structuredClone(axAt(axTemplates.post,'0.5.0.1.0.0'));row.children[6]=axGroup([axText(p.text)]);decoratePostImages(row,p);axWalk(row,n=>{if(n.role==='AXButton'&&['Repost','Comment','Open reactions menu'].includes(n.title)){n.action='open-post';n.id=p.id;}if(n.role==='AXButton'&&String(n.title).startsWith('Reaction button state:')){n.title='Reaction button state: '+(p.reaction||'no reaction');n.action='like';n.id=p.id;}});inlineDiscussion(row,p);return axGroup([row]);});
 body.children[15].children=companies.slice(0,3).map(c=>{const row=structuredClone(axAt(axTemplates['suite-search-companies'],'0.5.1.0.0.1'));axReplace(row,{'Utana Agentic Technologies LLC':c.name,'Artificial Intelligence':c.industry,'Dubai, Creek Harbour':c.location});row.href='/company/'+c.id+'/posts/';row.children[0].children[4]=axGroup([axText(c.about||'')]);axWalk(row,n=>{if(n.role==='AXLink')n.href=row.href;if(n.role==='AXButton'){n.title=c.following?'Following, click to unfollow '+c.name:'Follow '+c.name;n.action='follow';n.id=c.id;}});return row;});
 for(let i=0;i<3;i++){const j=jobs[i];body.children[10+i]=j?{role:'AXLink',title:j.title,href:'/jobs/view/'+j.id+'/',children:[axText(j.title),axGroup([axText(company(j.company)?.name||'')]),axGroup([axText(j.city)])]}:axGroup(i===0?[axText('No matching jobs')]:[]);}
 for(const [i,type]of [[3,'people'],[8,'content'],[13,'jobs'],[16,'companies']])body.children[i].href=type==='jobs'?'/jobs/search-results/?keywords='+encodeURIComponent(q):'/search/results/'+type+'/?keywords='+encodeURIComponent(q);
 for(const i of [2,7,15])if(!body.children[i].children.length)body.children[i].children=[axGroup([axText('No matching results')])];
 paintNative(scene,(el,n,name)=>{const type={'Filter by People':'people','Filter by Companies':'companies','Filter by Posts':'content','Filter by Jobs':'jobs'}[name];if(n.role==='AXCheckBox'&&type)el.addEventListener('change',()=>go(type==='jobs'?'/jobs/search-results/?keywords='+encodeURIComponent(q):'/search/results/'+type+'/?keywords='+encodeURIComponent(q)+'&origin=SWITCH_SEARCH_VERTICAL'));});
}
function peopleMenuScene(){
 const menu=structuredClone(axTemplates['people-filter-all']);
 const choices=axAt(menu,'0.2.0');
 const cities=['United Arab Emirates','Dubai','Ras al-Khaimah','Abu Dhabi','London'];
 for(const [i,city] of cities.entries()){const row=choices.children[5+i],old=axAt(row,'0.0').title;axReplace(row,{[old]:city});}
 for(const [i,c] of s.companies.slice(0,5).entries()){const row=choices.children[12+i],old=axAt(row,'0.0').title;axReplace(row,{[old]:c.name});}
 return menu;
}
function peopleQuickMenu(kind){
 const menu=structuredClone(axTemplates['filter-company']);const list=axAt(menu,'0.0.0.1.0'),sample=list.children[0];
 const values=kind==='locations'?['Dubai','Ras al-Khaimah','Abu Dhabi','Sharjah','London','United Arab Emirates']:s.companies.filter(c=>matches(filterCompanyQuery,c.name)).slice(0,10).map(c=>c.name);
 list.children=values.filter(v=>matches(filterCompanyQuery,v)).map(v=>{const row=structuredClone(sample);axReplace(row,{'talabat':v});return row;});
 if(kind==='locations')axReplace(menu,{'Add a company':'Add a location'});return menu;
}
function bindPeopleFilters(el,n,name,path){
 const toolbar=path.startsWith('0.5.0.0.');const drawer=path.startsWith('0.5.2.');
 if(toolbar&&n.role==='AXButton'){
  const option={'Filter by Locations':'locations','Filter by Current companies':'companies','All filters':'all'}[name];if(option){el.dataset.action='people-filter-open';el.dataset.id=option;}
 }
 const slot=peopleFilter==='locations'?5:6;
 const within=peopleFilter&&(drawer||peopleFilter!=='all'&&path.startsWith('0.5.0.0.'+slot+'.'));
 if(within){
  if(name==='Show results'){el.dataset.action='people-filter-apply';return;}
  if(name==='Reset'){el.dataset.action='people-filter-reset';return;}
  if(name==='Close'){el.dataset.action='people-filter-close';return;}
  if(n.role==='AXTextField'){
   if(peopleFilter!=='all'){el.value=filterCompanyQuery;el.addEventListener('input',()=>{filterCompanyQuery=el.value;searchNative('people');const input=document.querySelector('[data-axpath="'+path+'"]');input?.focus();input?.setSelectionRange(input.value.length,input.value.length);});}
   else{const key='person-'+name.toLowerCase().replace(' ','-');el.value=filterDraft.get(key)||'';el.addEventListener('input',()=>filterDraft.set(key,el.value.trim()));}return;
  }
  if(n.role==='AXCheckBox'){
   const c=s.companies.find(c=>c.name===name);let key,value;
   if(['1st','2nd','3rd+'].includes(name)){key='degree';value=name;}
   else if(c){key='company';value=c.id;}
   else if(peopleFilter==='locations'||['United Arab Emirates','Dubai','Ras al-Khaimah','Abu Dhabi','Sharjah','London'].includes(name)){key='city';value=name;}
   else if(s.companies.some(c=>c.industry===name)){key='industry';value=name;}
   else return;
   el.checked=filterValues(filterDraft,key).includes(value);el.addEventListener('change',()=>toggleFilter(filterDraft,key,value,el.checked));return;
  }
 }
 if(peopleFilter&&(path==='0.5.2'||path==='0.5.0.0.'+slot))el.classList.add('sim-filter-panel');
}
function searchNative(kind){
 const scene=structuredClone(axTemplates['suite-search-'+kind]),q=new URLSearchParams(location.search).get('keywords')||new URLSearchParams(location.search).get('q')||'';
 const input=axAt(scene,'0.4.1.1.0.1');if(input)input.value=q;
 if(kind==='people'){
  const rows=axAt(scene,'0.5.1.0.0.0'),sample=rows.children[0];
  rows.children=matchingPeople(s,new URLSearchParams(location.search)).slice(0,10).map(p=>{const row=structuredClone(sample);axReplace(row,{'Fatmah Alqaisi':p.name,'Co-Founder & Chief Operating Officer | Agentic AI Solutions & AI-Native Transformation | Master’s & Bachelor’s Degrees in Business':p.role,'Dubai, United Arab Emirates':p.city+', '+(p.country||'United Arab Emirates')});axWalk(row,n=>{if(n.role==='AXLink'){if(String(n.title).startsWith('Invite ')){if(p.connection==='pending'){n.title='Pending, click to withdraw invitation sent to '+p.name;n.description=n.title;n.action='pending';axWalk(n,c=>{if(c.role==='AXStaticText'&&c.value==='Connect')c.value='Pending';});}else if(p.connection==='connected'){n.title='Message';n.description='Message';n.action='message';axWalk(n,c=>{if(c.role==='AXStaticText'&&c.value==='Connect')c.value='Message';});}else n.action='connect';n.id=p.id;}else n.href='/in/'+p.id+'/';}});return row;});
 }else{
  const rows=axAt(scene,'0.5.1.0.0'),sample=rows.children[1];
  const results=s.companies.filter(c=>searchMatches(q,c.name,c.industry,c.about,c.location));rows.children[0]=axGroup([axText(results.length+' results')]);
  rows.children=[rows.children[0],...results.slice(0,10).map(c=>{const row=structuredClone(sample);axReplace(row,{'Utana Agentic Technologies LLC':c.name,'Artificial Intelligence':c.industry,'Dubai, Creek Harbour':c.location});row.href='/company/'+c.id+'/posts/';if(row.children[0]?.children[4])row.children[0].children[4]=axGroup([axText(c.about||'')]);axWalk(row,n=>{if(n.role==='AXLink')n.href=row.href;if(n.role==='AXButton'){n.title=c.following?'Following, click to unfollow '+c.name:'Follow '+c.name;n.action='follow';n.id=c.id;}});return row;})];
 }
 if(kind==='people'){const results=axAt(scene,'0.5.1.0.0.0');if(!results.children.length)results.children=[axGroup([axText('No people found.')])];if(peopleFilter==='all')axAt(scene,'0.5').children[2]=peopleMenuScene();else if(peopleFilter)axAt(scene,'0.5.0.0').children.splice(peopleFilter==='locations'?5:6,0,peopleQuickMenu(peopleFilter));}
 paintNative(scene,(el,n,name,path)=>{if(kind==='people')bindPeopleFilters(el,n,name,path);if(kind==='people'&&n.role==='AXCheckBox'&&/Filter by [123]/.test(name)){const degree=name.split(' ')[2],params=new URLSearchParams(location.search);el.checked=filterValues(params,'degree').includes(degree);el.addEventListener('change',()=>{toggleFilter(params,'degree',degree,el.checked);applyFilterURL(params,'/search/results/people/');});}if(kind==='companies'&&path.match(/^0\.5\.1\.0\.0\.\d+\.0\.0$/)){const id=company(el.textContent)?.id||s.companies.find(c=>c.name===el.textContent)?.id||el.textContent;addDecoration(el,visualImage('company:'+id,'logo'),48);}});
}
let companyThreadToolbar=null;
function updateCompanyToolbar(){
 const match=location.pathname.match(/^\/company\/([^/]+)\/posts\/?$/);
 if(!match||companyMenuPost)return;
 const id=match[1],header=document.querySelector('[aria-label="Primary content"]');
 if(!header?.firstElementChild)return;
 const bottom=header.firstElementChild.getBoundingClientRect().bottom;
 const next=bottom<0?id:bottom>140?null:companyThreadToolbar;
 if(next!==companyThreadToolbar){
  companyThreadToolbar=next;
  // Leave active editors and keyboard targets mounted while the page scrolls.
  const main=app.querySelector('[data-ax-main]'),bar=main?.querySelector(':scope > [role=toolbar]');
  if(bar&&!next)bar.remove();
  if(main&&!bar&&next){
   const toolbar=structuredClone(axAt(axTemplates['suite-company-menu'],'0.5.0'));
   axReplace(toolbar,{'Utana Agentic Technologies LLC':company(id).name});
   const [el]=renderAX(axGroup([toolbar]),{profile:s.profile,bind:(node,n,name)=>{
    if(n.role==='AXLink'&&['Home','About','Posts','Jobs','People'].includes(name))node.href='/company/'+id+'/'+name.toLowerCase()+'/';
   }});
   main.prepend(el);
  }
 }
}
function companyContentNative(id,tab,showConversation=false){
 const c=company(id),scene=structuredClone(axTemplates[tab==='home'?'suite-company-home':'suite-company-posts']);
 const mutual=s.people.find(p=>p.connection==='connected'&&p.company===id);const header=axAt(scene,'0.5.0.0.0.0');header.children=structuredClone(axAt(axTemplates[c.following?'company':'company-unfollowed'],'0.5.0.0.0.0').children);if(mutual){const row=structuredClone(axAt(axTemplates['suite-company-home'],'0.5.0.0.0.0.9'));axReplace(row,{'Aleksei':mutual.name.split(' ')[0]});header.children.splice(c.following?9:8,0,row);}
 axReplace(scene,{'Utana Agentic Technologies LLC':c.name});const offset=c.following?1:0;axSet(scene,'0.5.0.0.0.0.'+(3+offset),c.tagline||c.about);axSet(scene,'0.5.0.0.0.0.'+(4+offset),c.industry);axSet(scene,'0.5.0.0.0.0.'+(5+offset),c.location);
 if(s.simulationId && tab==='home')header.children.push(c.connection==='pending'?axText('Pending'):c.connection==='connected'?axText('Connected'):axButton('Invite '+c.name+' to connect','connect',c.id));
 if(showConversation){
  const group=(...children)=>axGroup(children);
  const title={role:'AXHeading',title:c.name,children:[{role:'AXLink',title:c.name,href:'/messaging/?recipient='+id,children:[axText(c.name)]}]};
  const history=(s.messages||[]).filter(m=>m.peer===id).map(m=>axGroup([axText(m.sender==='me'?m.text:c.name+': '+m.text)]));
  const editor={role:'AXTextArea',title:'Write a message…',field:'company-followup'};
  const compose=group(group(group(group(editor))),axButton('Send','send-company-followup',id));
  const panel=group(group(group(),axButton('Close conversation','native-close'),title),group(group(),group(...history),compose));
  axAt(scene,'0.7').children=[group(),group(group(group(group(),group(panel))))];
 }
 // Keep captured card hierarchy; each card is populated from the simulation world.
 if(tab==='home'){const about=axAt(scene,'0.5.0.0.1.0.1');about.children=[axText(c.about)];}
 else {const rows=axAt(scene,'0.5.0.0.3'),samples=rows.children.slice(1);const posts=s.posts.filter(p=>p.company===id||person(p.author)?.company===id);rows.children=[rows.children[0],...posts.map((p,i)=>{const original=i===0||p.authorType==='company',row=structuredClone(samples[original?0:Math.min(i,samples.length-1)]),card=row.children[0],text=card.children[original?4:6];if(text)text.children=[axText(p.text)];if(!c.following&&original)card.children.splice(3,0,axButton('Follow '+c.name,'follow',c.id));axWalk(row,n=>{if(n.role==='AXButton'){const title=n.title||'';if(title.startsWith('Reaction button state:')){n.title='Reaction button state: '+(p.reaction||'no reaction');n.action='like';n.id=p.id;}if(title==='Repost'){n.action='open-post';n.id=p.id;}if(title==='Comment'){n.action='open-post';n.id=p.id;}if(title.startsWith('Open control menu for post by')){n.action='company-post-menu';n.id=p.id;}}});if(companyMenuPost===p.id){const menu=structuredClone(axAt(axTemplates['suite-company-menu'],'0.5.1.0.3.2.0.4'));axWalk(menu,n=>{if(n.title==='Copy link to post'){n.action='copy-company-post';n.id=p.id;}});card.children.splice(card.children.findIndex(n=>n.action==='company-post-menu')+1,0,menu);}decoratePostImages(row,p);inlineDiscussion(card,p);return row;})];}
 if(tab==='posts'&&(companyMenuPost||companyThreadToolbar===id)){
  const toolbar=structuredClone(axAt(axTemplates['suite-company-menu'],'0.5.0'));
  axReplace(toolbar,{'Utana Agentic Technologies LLC':c.name});
  axAt(scene,'0.5').children.unshift(toolbar);
 }
 paintNative(scene,(el,n,name)=>{if(['Home','About','Posts','Jobs','People'].includes(name))el.href='/company/'+id+'/'+name.toLowerCase()+'/';if(name.startsWith('Following,')||name==='Follow '+c.name){el.dataset.action='follow';el.dataset.id=id;}});return true;
}

function ownCompanyPage(c,tab){
 const scene=structuredClone(axTemplates['suite-company-home']);
 const base='/company/'+encodeURIComponent(c.id)+'/';
 const heading=title=>({role:'AXHeading',title,children:[axText(title)]});
 const group=(title,items)=>axGroup([heading(title),...items]);
 const header=axAt(scene,'0.5.0.0.0.0');
 const [cover,logo]=header.children;
 header.children=[cover,logo,heading(c.name),axText(c.industry),axText(c.location),axButton('Edit profile','npc-profile-edit'),axButton('Create a post','compose')];
 const tabs=['Home','About','Posts','Jobs','People'];
 axAt(scene,'0.5.0.0.0.1').children=[{role:'AXList',children:tabs.map(t=>activityLink(t,base+t.toLowerCase()+'/'))}];
 const employees=s.people.filter(p=>p.company===c.id);
 const posts=s.posts.filter(p=>p.available && p.authorType==='company' && (p.company||p.author)===c.id);
 const postLinks=posts.map(p=>activityLink(p.text,'/feed/update/'+p.id+'/'));
 const jobs=s.companyOpenings||[];
 const overview=group('Overview',[axText(c.about||c.industry)]);
 const content={
  home:[overview,group('Recent posts',postLinks.length?[...postLinks.slice(0,3),activityLink('All company posts',base+'posts/')]:[axText('No company posts yet.')])],
  about:[overview,...[['Tagline',c.tagline],['Website',c.website],['Company size',c.size],['Followers',c.followers],['Specialties',c.specialties?.join(' · ')]].filter(([,v])=>v!=null && v!=='').map(([title,v])=>group(title,[axText(v)])),group('Industry',[axText(c.industry)]),group('Location',[axText(c.location)])],
  posts:[group('Company posts',postLinks.length?postLinks:[axText('No company posts yet.')])],
  people:[group('People',employees.length?employees.map(p=>activityLink(p.name+' · '+p.role,'/in/'+p.id+'/')):[axText('No employees listed.')])],
  jobs:[group('Open jobs',jobs.length?jobs.map(j=>axGroup([heading(j.title),axText(j.city+' · '+j.mode)])):[axText('No open jobs.')])]
 };
 axAt(scene,'0.5.0.0.1').children=content[tab]||content.home;
 axAt(scene,'0.5.0.1').children=[];
 paintNative(scene,(el,n,name)=>{
  if(name==='Page photo')addDecoration(el,identityImage('company:'+c.id,'logo'),80);
  if(n.role==='AXLink' && n.href===base+tab+'/')el.setAttribute('aria-current','page');
 });
 return true;
}
function companyNative(id,tab='home'){
 if(s.actor?.kind==='company' && company(id)?.id===s.actor.id)return ownCompanyPage(company(id),tab);
 if(['home','posts'].includes(tab)&&company(id))return companyContentNative(id,tab);
 const c=company(id);if(!c)return false;
 const scene=structuredClone(axTemplates[c.following?'company':'company-unfollowed']);axReplace(scene,{'Utana Agentic Technologies LLC':c.name});
 const mutual=s.people.find(p=>p.connection==='connected'&&p.company===id);if(mutual){const header=axAt(scene,'0.5.0.0.0.0');const row=structuredClone(axAt(axTemplates['suite-company-home'],'0.5.0.0.0.0.9'));axReplace(row,{'Aleksei':mutual.name.split(' ')[0]});header.children.splice(c.following?9:8,0,row);}
 const headerOffset=c.following?1:0;axSet(scene,'0.5.0.0.0.0.'+(3+headerOffset),c.tagline||c.about);axSet(scene,'0.5.0.0.0.0.'+(4+headerOffset),c.industry);axSet(scene,'0.5.0.0.0.0.'+(5+headerOffset),c.location);const followers=axAt(scene,'0.5.0.0.0.0.'+(6+headerOffset)+'.0');if(followers)followers.value=String(c.followers??973);axSet(scene,'0.5.0.0.0.0.'+(7+headerOffset)+'.0',c.size||'2-10 employees');
 const aside=axAt(scene,'0.5.0.1');if(aside)aside.children=[{role:'AXHeading',title:'People also viewed',children:[axText('People also viewed')]},...s.companies.filter(x=>x.id!==id).slice(0,5).map(x=>({role:'AXLink',title:x.name,href:'/company/'+x.id+'/home/',children:[axText(x.name),axText(x.industry)]}))];
 const body=axAt(scene,'0.5.0.0.1');
 if(tab!=='jobs'){body.children=[axGroup([{role:'AXHeading',title:tab==='people'?'People':tab==='posts'?'Posts':'Overview',children:[axText(tab==='people'?'People':tab==='posts'?'Posts':'Overview')]},axGroup([axText(c.about)])])];
  if(tab==='about'){const address=c.website||'https://'+c.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.example';body.children[0].children.push(axGroup([axText('Website')]),{role:'AXLink',title:address,href:employerSite(c),children:[axText(address)]});}
  if(tab==='people')body.children.push(...s.people.filter(p=>p.company===id).map(p=>({role:'AXLink',title:p.name+' · '+p.role,href:'/in/'+p.id+'/',children:[axText(p.name),axText(p.role)]})));
  else for(const p of s.posts.filter(p=>p.company===id||person(p.author)?.company===id)){body.children.push({role:'AXLink',title:p.text,href:'/feed/update/'+p.id+'/',children:[axText(person(p.author)?.name||c.name),axText(p.text)]});}
 }else {body.children=structuredClone(axAt(axTemplates.company,'0.5.0.0.1').children);axReplace(body,{'Utana Agentic Technologies LLC':c.name});const jobs=s.jobs.filter(j=>j.company===id&&!j.closed);if(jobs.length)body.children=[{role:'AXHeading',title:'Jobs',children:[axText('Jobs')]},...jobs.map(j=>({role:'AXLink',title:j.title,href:'/jobs/view/'+j.id+'/',children:[axText(j.title),axText(j.city)]}))];}
 axWalk(scene,n=>{if(n.role==='AXButton'&&String(n.title).includes('click to unfollow '+c.name))n.title=c.following?'Following, click to unfollow '+c.name:'Follow '+c.name;});
 paintNative(scene,(el,n,name)=>{if(name==='Follow '+c.name||name==='Following, click to unfollow '+c.name){el.dataset.action='follow';el.dataset.id=c.id;}if(name==='Search more employees')el.href='/company/'+id+'/people/';if(['Home','About','Posts','Jobs','People'].includes(name))el.href='/company/'+id+'/'+name.toLowerCase()+'/';});return true;
}

function ownCardBindings(card,p){
 axWalk(card,n=>{if(n.role==='AXButton'&&String(n.title).startsWith('Open control menu for post by')){n.action='own-post-menu';n.id=p.id;}});
 if(ownMenuPost===p.id){const menu=structuredClone(axAt(axTemplates['suite-own-menu'],'0.5.0.1.0.2.1.0.4'));axWalk(menu,n=>{if(n.title==='Copy link to post'){n.action='copy-post-link';n.id=p.id;}});card.children.splice(4,0,menu);}
}
function ownPostNative(p){
 const scene=structuredClone(axTemplates['suite-own-post']),card=axAt(scene,'0.5.0.1.0.0');card.children[4]=axGroup([axText(p.text)]);axWalk(card,n=>{if(n.role==='AXImage'&&n.title==='View image')n.src=postArtwork(p);});ownCardBindings(card,p);
 detailDiscussion(scene,p);
 paintNative(scene,(el,n,name)=>{const a=name.startsWith('Reaction button state:')?'like':{'Comment':'comment','Repost':'repost'}[name];if(a&&!n.action){el.dataset.action=a;el.dataset.id=p.id;}});return true;
}

function postNative(id){
 const p=s.posts.find(p=>p.id===id);if(!p||!p.available)return false;if(p.author==='me')return ownPostNative(p);
 const scene=structuredClone(axTemplates[repostOpen?'repost-menu':'post']),a=person(p.author)||s.profile,c=company(p.company||a.company);
 axReplace(scene,{'Utana Agentic Technologies LLC':p.authorType==='company'?(c?.name||a.name):a.name,'Aleksei Pupyshev':a.name});
 if(hiddenPostFeedback===id){
  axAt(scene,'0.5.0.1.0').children=[hiddenPostRow(id)];
  paintNative(scene);return true;
 }
 const body=axAt(scene,'0.5.0.1.0.0');body.children[6]=axGroup([axText(p.text)]);decoratePostImages(body,p);
 if(p.authorType!=='company' && p.layout!=='shared'){
   const profile='/in/'+p.author+'/';
   body.children[1].href=profile;
   body.children[2]=axGroup([axGroup([axText(a.name)]),axGroup([axText(a.role)]),axGroup([axText(eventDate(p.at))]),axGroup([]),
     {role:'AXLink',title:a.name+' '+(a.connection==='connected'?'1st':a.degree||'2nd'),href:profile,children:[axText(a.name)]}]);
   if(!p.image)body.children.splice(7,1);
   body.children.splice(4,2);
 }
 axWalk(body,n=>{if(n.role==='AXButton'&&String(n.title).startsWith('Reaction button state:')){n.title='Reaction button state: '+(p.reaction||'no reaction');n.description=n.title;}});
 detailDiscussion(scene,p);
 paintNative(scene,(el,n,name)=>{const actionName=name.startsWith('Reaction button state:')?'like':{'Repost':'native-repost-menu','Repost instantly':'native-repost-instant','Repost with thoughts':'repost','Comment':'comment','Open reactions menu':'reactions'}[name];if(actionName&&!n.action){el.dataset.action=actionName;el.dataset.id=id;}if(name.startsWith('View company:'))el.href='/company/'+c?.id+'/home/';if(p.authorType!=='company'&&name==='View '+a.name+'’s profile')el.href='/in/'+p.author+'/';});return true;
}
const jobMenus={'Date posted':'date-posted',Company:'company','Workplace type':'workplace-type','Experience level':'experience-level','Employment type':'employment-type','All filters':'all'};
const jobMenuSlots={'date-posted':3,company:4,'workplace-type':5,'experience-level':6,'employment-type':7};
const menuKeys={'date-posted':'date',company:'company','workplace-type':'mode','experience-level':'seniority','employment-type':'type'};
const topicNames=['Supply Chain','Transportation','Truck','Logistics','Highway'];
const specialFilters={'Easy Apply':'f_AL','Under 10 applicants':'under10','Verified':'verified','Local':'local','In my network':'network'};
const filterValues=(params,key)=>(params.get(key)||'').split(',').filter(Boolean);
function toggleFilter(params,key,value,checked){
 const values=filterValues(params,key).filter(v=>v!==value);
 if(checked)values.push(value);
 if(values.length)params.set(key,values.join(','));else params.delete(key);
}
function applyFilterURL(params,path='/jobs/search-results/'){
 filterMenu=null;filterDraft=null;filterCompanyQuery='';params.delete('currentJobId');
 go(path+'?'+params.toString());
}
function jobOption(label,defaultKey){
 if(label in specialFilters)return [specialFilters[label],'true'];
 if(topicNames.includes(label))return ['topics',label];
 if(['Any time','Past month','Past week','Past 24 hours'].includes(label))return ['date',{'Any time':'','Past month':'30','Past week':'7','Past 24 hours':'1'}[label]];
 if(['Hybrid','On-site','Remote'].includes(label))return ['mode',label];
 if(['Part-time','Contract','Internship','Full-time','Volunteer'].includes(label))return ['type',label];
 if(['Entry-level','Entry level','Senior','Manager','Director','Executive','Associate','Mid-Senior level'].includes(label))return ['seniority',label==='Entry-level'?'Entry level':label];
 const c=s.companies.find(x=>x.name===label);if(c)return ['company',c.id];
 return [defaultKey,label];
}
function menuScene(menuName){
 let menu=structuredClone(axTemplates['filter-'+menuName]||axTemplates['filter-workplace-type']);
 if(menuName==='date-posted'&&!axTemplates['filter-date-posted']){
  const list=axAt(menu,'0.0.0.0.0');const first=list.children[0];list.children=['Any time','Past month','Past week','Past 24 hours'].map(label=>{const row=structuredClone(first);axReplace(row,{'Hybrid':label});return row;});
 }
 if(menuName==='company'||menuName==='all'){
  const companies=s.companies.filter(c=>matches(filterCompanyQuery,c.name,c.industry)).slice(0,10);
  if(menuName==='company'){
   const list=axAt(menu,'0.0.0.1.0'),sample=list.children[0];list.children=companies.map(c=>{const row=structuredClone(sample);axReplace(row,{'talabat':c.name});return row;});
  }else{
   const list=axAt(menu,'2.1');for(const [i,c] of companies.slice(0,4).entries()){
    const row=list.children[35+i];const checkbox=axAt(row,'0.0');if(checkbox){const old=checkbox.title;axReplace(row,{[old]:c.name});}
   }
  }
 }
 return menu;
}
function bindJobFilters(el,n,name,path,params,id){
 if(filterMenu&&(path==='0.5.2'||path==='0.5.0.0.0.'+jobMenuSlots[filterMenu]))el.classList.add('sim-filter-panel');
 const toolbar=path.startsWith('0.5.0.0.0.'),drawer=path.startsWith('0.5.2.'),inside=filterMenu&&(drawer||toolbar&&path.startsWith('0.5.0.0.0.'+jobMenuSlots[filterMenu]+'.'));
 if(n.role==='AXButton'&&toolbar){const key=jobMenus[name.replace(/^Filter by /,'')];if(key){el.dataset.action='job-filter-open';el.dataset.id=key;}}
 if(name==='Reset'&&!inside&&toolbar&&n.role==='AXLink'){el.dataset.action='job-filter-reset';}
 if(inside){
  if(name==='Show results'){el.dataset.action='job-filter-apply';return;}
  if(name==='Reset'){el.dataset.action='job-filter-menu-reset';return;}
  if(name==='Close'){el.dataset.action='job-filter-close';return;}
  if(n.role==='AXTextField'){el.value=filterCompanyQuery;el.addEventListener('input',()=>{filterCompanyQuery=el.value;jobNative(id);const input=document.querySelector('[data-axpath="'+path+'"]');input?.focus();input?.setSelectionRange(input.value.length,input.value.length);});return;}
  if(n.role==='AXCheckBox'||n.role==='AXRadioButton'){
   const [key,value]=jobOption(name,menuKeys[filterMenu]);if(!key)return;
   el.checked=filterValues(filterDraft,key).includes(value);el.addEventListener('change',()=>{if(key==='date'){if(value)filterDraft.set(key,value);else filterDraft.delete(key);}else toggleFilter(filterDraft,key,value,el.checked);});return;
  }
 }
 if(toolbar&&n.role==='AXCheckBox'){
  const label=name.replace(/^Filter by /,'');if(label==='Jobs'){el.checked=true;return;}
  const [key,value]=jobOption(label,null);if(!key)return;
  el.checked=filterValues(params,key).includes(value);el.addEventListener('change',()=>{toggleFilter(params,key,value,el.checked);applyFilterURL(params);});
 }
}
function jobNative(id){
 const params=new URLSearchParams(location.search),isSearch=location.pathname.startsWith('/jobs/search-results'),matches=isSearch?filterJobs(s,params):s.jobs;
 const j=matches.find(j=>j.id===id)||matches[0];if(!j){const scene=structuredClone(axTemplates.job);axAt(scene,'0.5.1.0').children[0]=axGroup([axText('0 results')]);axAt(scene,'0.5.1.1').children=[{role:'AXHeading',title:'No matching jobs found',children:[axText('No matching jobs found')]}];axAt(scene,'0.5.1.2').children=[];if(filterMenu){const menu=menuScene(filterMenu);if(filterMenu==='all')axAt(scene,'0.5').children[2]=menu;else axAt(scene,'0.5.0.0.0').children.splice(jobMenuSlots[filterMenu],0,menu);}paintNative(scene,(el,n,name,path)=>bindJobFilters(el,n,name,path,params,id));return true;}id=j.id;
 const applied=s.applications.some(a=>a.job===id&&a.status==='submitted'),draft=s.applicationDrafts?.find(a=>a.job===id),scene=structuredClone(axTemplates[applied?'job-applied':'job']),c=company(j.company);
 axReplace(scene,{'Shipa':c.name,'Associate - Fleet Management (Logistics Experience Required)':j.title});
 const detail=axAt(scene,'0.5.1.2.0');axSet(scene,'0.5.1.2.0.3',j.city+', United Arab Emirates');
 detail.children[applied?15:11]=axGroup([axText(j.description+'\n'+j.seniority+' · '+(j.employmentType||'Full-time')+' · AED '+j.salary+'/month\nSkills: '+j.skills.join(', ')+'\nRequisition: '+j.requisition)]);
 if(isSearch)axAt(scene,'0.5.1.0').children[0]=axGroup([axText((matches.length>99?'99+':matches.length)+' results')]);
 if(filterMenu){const menu=menuScene(filterMenu);if(filterMenu==='all')axAt(scene,'0.5').children[2]=menu;else axAt(scene,'0.5.0.0.0').children.splice(jobMenuSlots[filterMenu],0,menu);}
 const list=axAt(scene,'0.5.1.1'),sample=list.children[0];list.children=matches.map(x=>{const row=structuredClone(sample);row.title=(x.id===id?'Selected, ':'')+x.title+' '+company(x.company).name+' '+x.city+' ('+x.mode+')';row.description=row.title;row.children=[axGroup([axText(x.title)]),axGroup([axText(company(x.company).name)]),axGroup([axText(x.city)]),{role:'AXButton',title:'Dismiss '+x.title+' job'},axGroup([axText(s.applications.some(a=>a.job===x.id)?'Applied':x.easy?'Easy Apply':'Apply')])];row.action='job';row.id=x.id;return row;});
 if(!applied){const b=detail.children[7];if(draft){b.role='AXLink';b.title='Continue';b.description='Continue';b.children=[axText('Continue')];}if(j.closed){b.title='No longer accepting applications';b.role='AXGroup';b.children=[axText(b.title)];}else if(!j.easy){b.role='AXLink';b.title='Apply on company website';b.description=b.title;b.href=employerSite(c,j);b.children=[axText('Apply')];}}
 paintNative(scene,(el,n,name,path)=>{bindJobFilters(el,n,name,path,params,id);if(['Easy Apply to this job','Continue','Apply on company website'].includes(name)){el.dataset.action=j.easy?'apply-start':'external';el.dataset.id=j.id;}if(name==='Save the job'){el.dataset.action='save-job';el.dataset.id=j.id;}if(name==='Follow '+c.name||name.startsWith('Following, click to unfollow '+c.name)){el.setAttribute('aria-label',c.following?'Following, click to unfollow '+c.name:'Follow '+c.name);el.dataset.action='follow';el.dataset.id=c.id;}if(name==='Company, '+c.name+'.'||name===c.name)el.href='/company/'+c.id+'/home/';if(name===j.title)el.href='/jobs/view/'+j.id+'/';});return true;
}
function applyNative(){
 const j=s.jobs.find(j=>j.id===jobDraft.job),c=company(j.company),kind=['apply-contact',jobDraft.resume?'apply-uploaded':'apply-resume','apply-work','apply-education','apply-review'][step];nativeOverlay=kind;
 const scene=structuredClone(axTemplates[kind]);axReplace(scene,{'Shipa':c.name,'Muhammad-Ali-LinkedIn-Profile.pdf':jobDraft.resume?.name||'','alexp@gton.capital':jobDraft.email,'Muhammad Ali':jobDraft.firstName+' '+jobDraft.lastName});
 const fields={'First name*':['firstName',jobDraft.firstName],'Last name*':['lastName',jobDraft.lastName],'Mobile phone number':['phone',jobDraft.phone],'Email address*':['email',jobDraft.email],'Headline':['headline',jobDraft.headline||''],'Summary':['summary',jobDraft.summary||''],'Cover letter':['coverLetter',jobDraft.coverLetter||'']};
 axWalk(scene,n=>{const f=fields[n.title];if(f&&['AXTextField','AXTextArea','AXPopUpButton'].includes(n.role)){n.field='apply-'+f[0];n.fieldValue=f[1];}});
 if(step===2){const row=axAt(scene,'0.2.2.1');const e=s.profile.experience[0];if(e){axSet(scene,'0.2.2.1.1',e.title);axSet(scene,'0.2.2.1.3',e.company);}}
 if(step===3){const [school,...degree]=s.profile.education.split(/[—–]/);axSet(scene,'0.2.2.1.1',school.trim());if(degree.length)axSet(scene,'0.2.2.1.3',degree.join('—').trim());}
 if(step===3&&j.requiresAnswer){axAt(scene,'0.2.2').children.push(axGroup([axText('How many years of logistics experience do you have?'),{role:'AXTextField',title:'How many years of logistics experience do you have?*',field:'apply-answer',fieldValue:jobDraft.answer||''}]));}
 paintNative(scene,(el,n,name)=>{if(n.role==='AXCheckBox'&&name.startsWith('Follow ')){el.id='apply-follow';el.checked=jobDraft.followCompany!==false;}const a={'Dismiss':'native-apply-dismiss','Next':'apply-next','Review':'apply-next','Back':'apply-back','Submit application':'apply-submit','Upload resume':'native-upload'}[name];if(a)el.dataset.action=a;const edits={'Edit Contact info':0,'Edit Resume':1,'Edit Cover letter':1,'Edit Work Experience':2,'Edit Education':3};if(name in edits){el.dataset.action='apply-edit';el.dataset.id=edits[name];}});
 if(step===1){const input=document.createElement('input');input.type='file';input.id='resume-file';input.accept='.pdf,.doc,.docx';input.hidden=true;app.append(input);}
}
function memberActivityNative(member,slug,kind){
 const scene=structuredClone(axTemplates['suite-own-activity']);
 const sidebar=axAt(scene,'0.5.0.0.0.0');
 sidebar.children=sidebar.children.slice(0,2);
 axReplace(sidebar,{'Muhammad Ali':member.name,'Professional Freelancer':member.role});
 axWalk(sidebar,n=>{if(n.role==='AXLink')n.href='/in/'+slug+'/';});
 const tabs=axAt(scene,'0.5.0.1.0.1.0');
 tabs.children=Object.entries(activityTabs).map(([label,tab])=>axGroup([activityLink(label,activityURL(slug,tab))]));
 const rows=memberActivity(member,kind).map(memberActivityRow);
 const empty={all:'No posts yet',images:'No images yet',reactions:'No reactions yet',comments:'No comments yet'};
 axAt(scene,'0.5.0.1.0.2').children=rows.length?rows:[axGroup([axText(empty[kind])])];
 paintNative(scene,(el,n)=>{if(n.href===activityURL(slug,kind))el.setAttribute('aria-current','page');});
}
function activityNative(kind='all'){
 const scene=structuredClone(axTemplates['suite-own-activity']),list=axAt(scene,'0.5.0.1.0.2'),repostSample=list.children[2],ownSample=list.children[1];
 const entries=[...s.activity.filter(a=>a.kind==='repost'),...s.posts.filter(p=>p.author==='me').map(p=>({id:p.id,kind:'post',post:p.id,at:p.at}))].sort((a,b)=>b.at-a.at||((Number(String(b.id).match(/(\d+)$/)?.[1])||0)-(Number(String(a.id).match(/(\d+)$/)?.[1])||0)));
 list.children=kind==='all'?list.children.slice(0,1):[];
 const activityEntries=kind==='images'?entries.filter(entry=>entry.kind==='post' && s.posts.find(post=>post.id===entry.post)?.image):kind==='reactions'?s.posts.filter(p=>p.reaction).map(p=>({kind:'reaction',post:p.id,at:p.at})):kind==='comments'?s.activity.filter(a=>a.kind==='comment').sort((a,b)=>b.at-a.at):entries;
 for(const entry of activityEntries){const p=s.posts.find(p=>p.id===entry.post);if(!p)continue;const own=entry.kind==='post',row=structuredClone(own?ownSample:repostSample),card=row.children[0],a=person(p.author)||s.profile;
 axReplace(row,{'Utana Agentic Technologies LLC':company(p.company||a.company)?.name||a.name,'Aleksei Pupyshev':a.name,'Muhammad Ali':s.profile.firstName+' '+s.profile.lastName});card.children[own?4:6]=axGroup([axText(p.text)]);if(entry.kind==='reaction')Object.assign(axAt(card,'2.2'),{value:String(p.reaction||'Like').toLowerCase()+'s this'});if(entry.kind==='comment'){Object.assign(axAt(card,'2.2'),{value:'commented on this'});card.children[6]=axGroup([axText(entry.text),axText(p.text)]);}if(entry.kind==='repost'&&entry.text)card.children[6]=axGroup([axText(entry.text),axText(p.text)]);if(!own&&p.authorType==='company'&&!company(p.company)?.following)card.children.splice(6,0,axButton('Follow '+company(p.company)?.name,'follow',p.company));if(own){axWalk(card.children[5],n=>{if(n.role==='AXImage')n.src=postArtwork(p);});ownCardBindings(card,p);}
 axWalk(card,n=>{if(n.role==='AXButton'&&String(n.title).startsWith('Reaction button state:')){n.title='Reaction button state: '+(p.reaction||'no reaction');n.description=n.title;n.action='like';n.id=p.id;}if(n.role==='AXButton'&&['Repost','Comment'].includes(n.title)){n.action='open-post';n.id=p.id;}if(n.role==='AXLink'&&!n.title)n.href='/feed/update/'+p.id+'/';});decoratePostImages(row,p);inlineDiscussion(card,p);list.children.push(row);}
 if(!list.children.length)list.children=[{role:'AXHeading',title:'Nothing to see for now',children:[axText('Nothing to see for now')]}];
 const tabs=axAt(scene,'0.5.0.1.0.1.0');if(s.activity.some(a=>a.kind==='comment')||kind==='comments')tabs.children.push(axGroup([{role:'AXLink',title:'Comments',children:[axText('Comments')]}]));
 paintNative(scene,(el,n,name)=>{if(n.role==='AXLink' && Object.hasOwn(activityTabs,name))el.href=activityURL(s.profile.slug,activityTabs[name]);});
}
let npcFeedLimit=20;
const reactionKinds=['Like','Celebrate','Support','Love','Insightful','Funny'];
const npcPath=(id,org)=>org?'/company/'+encodeURIComponent(id)+'/home/':'/in/'+encodeURIComponent(id)+'/';
const npcSection=(heading,html)=>html?'<section class="card"><h2>'+esc(heading)+'</h2>'+html+'</section>':'';
const npcText=value=>value?'<p class="post-text">'+esc(value)+'</p>':'';
const npcPicture=image=>image?.data?'<img class="post-image" src="'+esc(image.data)+'" alt="'+esc(image.name)+'">':'';
function npcRichText(record){
 const parts=[];
 let end=0;
 const text=record.text||'';
 for(const ref of record.mentions||[]){
  const org=company(ref.id),entity=org||person(ref.id);
  if(!entity||ref.start<end||!text.startsWith(entity.name,ref.start))continue;
  parts.push(esc(text.slice(end,ref.start)),link(entity.name,npcPath(entity.id,!!org)));
  end=ref.start+entity.name.length;
 }
 return parts.join('')+esc(text.slice(end));
}
function npcByline(record){
 const org=record.authorType==='company';
 const entity=org?company(record.company||record.author):person(record.author);
 if(!entity)return '';
 return link(entity.name,npcPath(entity.id,org));
}
function npcCommentEditor(post,key){
 const field=key?'reply-'+key:'comment-'+post.id;
 return '<div class="npc-editor">'+area(key?'Your reply':'Add a comment',field,commentDrafts.get(field)||'',10000)+npcPicture(commentImages.get(field))+
  '<div class="actions">'+btn('Add photo','comment-photo',field)+(commentImages.has(field)?btn('Remove photo','remove-comment-photo',field):'')+
  btn(key?'Post reply':'Post comment',key?'reply-send':'comment-send',key||post.id,'primary')+'</div></div>';
}
function npcDiscussion(post){
 const threads=new Map();
 for(const [i,c] of post.comments.entries()){
  if(c.hidden)continue;
  const parent=c.parent||'';
  if(!threads.has(parent))threads.set(parent,[]);
  threads.get(parent).push([c,c.id||'legacy-'+i]);
 }
 function replies(parent){
  return (threads.get(parent)||[]).map(([c,id])=>{
   const key=post.id+'|'+id,kind=c.reaction||'Like',count=(c.otherReactions||0)+(c.reaction?1:0);
   return '<div class="npc-comment"><strong>'+npcByline(c)+'</strong><p class="post-text">'+npcRichText(c)+'</p>'+npcPicture(c.image)+
    '<div class="actions">'+btn(kind+(count?' · '+count:''),'comment-like',key,c.reaction?'selected':'','Reaction button state: '+(c.reaction||'no reaction'))+
    btn('Reactions','comment-reactions',key)+btn('Reply','reply-open',key)+'</div>'+(replyTarget===key?npcCommentEditor(post,key):'')+replies(id)+'</div>';
  }).join('');
 }
 return npcCommentEditor(post)+replies('');
}
function npcPost(p,detail=false){
 const n=p.comments.filter(c=>!c.hidden).length, total=p.memberReactions?.length||0;
 return '<article class="card npc-post"><div class="between"><strong>'+npcByline(p)+'</strong>'+
  link(new Date(p.at).toLocaleDateString('en-GB',{timeZone:'Asia/Dubai'}),'/feed/update/'+encodeURIComponent(p.id)+'/','View post')+'</div>'+
  '<p class="post-text">'+npcRichText(p)+'</p>'+npcPicture(p.image)+'<div class="actions">'+
  btn((p.reaction||'Like')+(total?' · '+total:''),'like',p.id,p.reaction?'selected':'','Reaction button state: '+(p.reaction||'no reaction'))+
  btn('Reactions','reactions',p.id)+btn(n?'Comment · '+n:'Comment','comment',p.id)+'</div>'+
  (detail||openComments.has(p.id)?npcDiscussion(p):'')+'</article>';
}
function npcProfile(entity,org,tab,activity){
 if(!entity)return npcSection('Profile unavailable','<p>This profile is unavailable in this simulation.</p>');
 const own=entity.id===s.actor.id && org===(s.actor.kind==='company'), base='/company/'+encodeURIComponent(entity.id)+'/';
 const img=entity.images,employer=!org&&company(entity.company);
 let actions='';
 if(own){
  actions='<div class="row">'+btn('Edit profile','npc-profile-edit')+btn('Create a post','compose','','primary')+'</div>';
 }else if(entity.id===s.messagingUser.slug){
  const connection=s.messagingUser.connection;
  actions=connection==='none'?btn('Connect','connect','me','primary','Invite '+entity.name+' to connect'):
   npcText(connection==='pending'?'Pending':'Connected');
 }
 const header='<section class="card npc-profile">'+(img?.cover?'<img class="npc-cover" alt="" src="'+esc(img.cover.data)+'">':'')+
  (img?.avatar?'<img class="npc-avatar" alt="" src="'+esc(img.avatar.data)+'">':'')+'<h1>'+esc(entity.name)+'</h1>'+
  npcText(org?entity.tagline||entity.industry:entity.role)+(employer?link(employer.name,npcPath(employer.id,true)):'')+
  npcText(org?entity.location:[entity.city,entity.country].filter(Boolean).join(', '))+
  actions+'</section>';
 if(org){
  const tabs=['Home','About','Posts','Jobs','People'];
  const menu='<div class="card row">'+tabs.map(t=>link(t,base+t.toLowerCase()+'/')).join('')+'</div>';
  const posts=s.posts.filter(p=>p.authorType==='company'&&(p.company||p.author)===entity.id);
  const overview=npcSection('Overview',npcText(entity.about));
  let body;
  switch(tab){
   case 'people':body=npcSection('People',s.people.filter(p=>p.company===entity.id).map(p=>'<p>'+link(p.name,npcPath(p.id,false))+' '+esc(p.role)+'</p>').join('')||'<p>No employees listed.</p>');break;
   case 'jobs':body=npcSection('Open jobs',s.companyOpenings.filter(j=>j.company===entity.id).map(j=>'<h3>'+esc(j.title)+'</h3>'+npcText([j.city,j.mode].filter(Boolean).join(' · '))).join('')||'<p>No open jobs.</p>');break;
   case 'about':body=overview+[['Industry',entity.industry],['Location',entity.location],['Website',entity.website],['Company size',entity.size],['Followers',entity.followers?.toString()],['Specialties',entity.specialties?.join(' · ')]].map(([k,v])=>npcSection(k,npcText(v))).join('');break;
   case 'posts':body='<h2>Company posts</h2>'+(posts.map(p=>npcPost(p)).join('')||'<p>No company posts yet.</p>');break;
   default:body=overview+posts.slice(0,3).map(p=>npcPost(p)).join('');
  }
  return header+menu+body;
 }
 const activityBase='/in/'+encodeURIComponent(entity.id)+'/recent-activity/';
 const menu='<div class="card row">'+Object.entries(activityTabs).map(([label,key])=>link(label,activityBase+key+'/')).join('')+'</div>';
 if(activity){
  const entries=memberActivity(entity,tab);
  return header+menu+(entries.map(({post,comment,reaction})=>comment||reaction?npcSection(reaction?reaction.kind:'Comment',npcText(comment?.text)+npcPicture(comment?.image)+link(post.text,'/feed/update/'+post.id+'/')):npcPost(post)).join('')||'<p>No activity here yet.</p>');
 }
 const positions=(entity.experience||[]).map(job=>'<h3>'+esc(job.title)+'</h3>'+npcText([job.company,job.startYear].filter(Boolean).join(' · '))+npcText(job.description)).join('');
 return header+menu+npcSection('About',npcText(entity.about))+npcSection('Experience',positions)+npcSection('Education',npcText(entity.education))+
  npcSection('Skills',npcText(entity.skills?.join(' · ')))+npcSection('Interests',npcText(entity.interests?.join(' · ')));
}
function renderSimulant(parts){
 const npcSwitch=document.getElementById('portal-account');
 document.body.className='npc-feed';delete document.body.dataset.nativeView;
 let content,title;
 if(parts[0]==='mynetwork' && parts[1]==='invitation-manager'){
  title='Manage invitations';content=invitationsPage(parts[2]==='sent');
 }else if(parts[0]==='in'||parts[0]==='company'){
  const org=parts[0]==='company',entity=org?company(parts[1]):person(parts[1]);
  title=entity?.name||'Profile';
  content=npcProfile(entity,org,parts[2]==='recent-activity'?parts[3]||'all':parts[2],parts[2]==='recent-activity');
 }else if(parts[1]==='update'){
  title='Post';const post=s.posts.find(p=>p.id===parts[2]);
  content=post?npcPost(post,true):npcSection('Post unavailable','<p>This post is unavailable in this simulation.</p>');
 }else{
  title='Feed';
  content='<section class="card row"><h1>Feed</h1>'+btn('Start a post','compose','','primary')+'</section>'+
   (s.posts.slice(0,npcFeedLimit).map(p=>npcPost(p)).join('')||'<p>No posts yet.</p>')+
   (s.posts.length>npcFeedLimit?btn('Show more posts','npc-more'):'');
 }
 document.title=title+' · SimKedin';
 app.innerHTML='<header><nav>'+link('SimKedin',s.feedPath)+link('Feed',s.feedPath)+link('Messaging','/messaging/')+link('Invitations','/mynetwork/invitation-manager/')+btn('Me','me','','quiet')+'</nav></header>'+
  '<main><aside><section class="card"><strong>'+link(s.actor.name,myPage(),'View '+s.actor.name+'’s profile')+'</strong>'+npcText(s.profile.headline)+
  link(s.actor.kind==='company'?'Company posts':'My activity',myPage(true))+' · '+link(s.messagingUser.name,inviteProfile('me'))+'</section></aside><div>'+content+'</div></main>';
 document.querySelector('header nav').append(npcSwitch);
}
function npcComposer(){
 dialog('Create a post','<strong>'+esc(s.actor.name)+'</strong>'+area('Post text','post-text',postDraft.text,3000)+npcPicture(postDraft.image)+
  '<label for="image-file">Add photo</label><input type="file" id="image-file" accept="image/*">'+(postDraft.image?btn('Remove image','remove-image'):'')+
  '<label for="npc-schedule">Schedule in Dubai (optional)</label><input type="datetime-local" id="npc-schedule" value="'+
  (postDraft.schedule?new Date(postDraft.schedule+14400000).toISOString().slice(0,16):'')+'">',btn('Save draft','save-draft')+btn('Post','publish','','primary'));
 document.getElementById('post-text').dataset.previousText=postDraft.text||'';
}

function render(){nativeOverlay=null;
 const accountInInbox=app.querySelector('.message-nav #portal-account');
 if(accountInInbox)document.body.append(accountInInbox);
 if(s.feedPath && /^\/in\/[^/]+\/feed\/?$/.test(location.pathname) && location.pathname!==s.feedPath){
  history.replaceState(history.state,'',s.feedPath+location.search+location.hash);
 }
 const p=viewPath().split('/').filter(Boolean);
 if(s.actor && p[0]==='in' && (p[1]==='me'||(s.actor.kind==='company' && (p[1]===s.actor.id || (p[1]===s.profile.slug && !person(p[1])))))){
  history.replaceState({},'',myPage(p[2]==='recent-activity'));return render();
 }
 if(p[0]==='messaging'){document.title='Messaging | SimKedin';messagingNative(new URLSearchParams(location.search).get('recipient'));return;}
 if(s.actor)return renderSimulant(p);
 document.title=(p[0]==='in'?(p[2]==='recent-activity'?'Activity | ':'')+(person(p[1])?.name||s.profile.firstName+' '+s.profile.lastName):p[0]==='company'?(company(p[1])?.name||'Company')+': '+(p[2]||'Home'):p[0]==='jobs'&&p[1]==='view'?(s.jobs.find(j=>j.id===p[2])?.title||'Jobs'):p[0]==='jobs'?'Jobs':['jobs-tracker','my-items'].includes(p[0])?'Job tracker':p[0]==='mynetwork'&&p[1]==='invitation-manager'?'Invitation Manager':p[0]==='mynetwork'?'My Network':p[1]==='update'?'Post':'Feed')+' | LinkedIn';let content='';
if(p[0]==='in'&&p[2]==='recent-activity'){
 const member=person(p[1]),own=p[1]===s.profile.slug||p[1]==='me',tab=p[3]||'all';
 if((own||member) && Object.values(activityTabs).includes(tab)){
  if(own && !s.actor)activityNative(tab);else memberActivityNative(member,p[1],tab);
  decorateIdentityElements();
  return;
 }
 content='<section class="card"><h1>Activity not found</h1></section>';
}
else if(p[0]==='in')content=profilePage(p[1]);
else if(p[0]==='jobs')content=jobsPage(p[1]==='view'?p[2]:null);
else if(p[0]==='jobs-tracker'||p[0]==='my-items')content=trackerPage();
else if(p[0]==='mynetwork'&&p[1]==='invitation-manager')content=invitationsPage(p[2]==='sent');
else if(p[0]==='mynetwork'&&p[1]==='following')content=`<section class="wide card"><h1>Following</h1>${s.companies.filter(c=>c.following).map(c=>`<p>${link(c.name,'/company/'+c.id+'/')}</p>`).join('')||'<p>You are not following any companies.</p>'}</section>`;
else if(p[0]==='mynetwork'||p[0]==='search'&&p[2]==='people')content=network(p[0]==='search');
else if(p[0]==='company'){const c=company(p[1]);content=c?`<section class="wide"><article class="card"><h1>${esc(c.name)}</h1><p>${esc(c.industry)}</p><p>${esc(c.about)}</p>${btn(c.following?'Following':'Follow','follow',c.id,'','Follow '+c.name)}<h2>People</h2>${s.people.filter(p=>p.company===c.id).map(p=>`<p>${link(p.name,'/in/'+p.id+'/')} · ${esc(p.role)}</p>`).join('')}</article>${s.posts.filter(p=>person(p.author)?.company===c.id).map(postCard).join('')}</section>`:'<section class="card">Company not found</section>';}
else if(p[0]==='search'&&p[2]==='companies'){const q=(new URLSearchParams(location.search).get('q')||'').toLowerCase();content=`<section class="wide card"><h1>Companies</h1><p>${link('People','/search/results/people/?q='+encodeURIComponent(q))} · ${link('Posts','/search/results/content/?q='+encodeURIComponent(q))} · ${link('Jobs','/jobs/?q='+encodeURIComponent(q))}</p>${s.companies.filter(c=>(c.name+' '+c.industry+' '+c.about).toLowerCase().includes(q)).map(c=>`<article class="card"><h2>${link(c.name,'/company/'+c.id+'/home/')}</h2><p>${esc(c.industry)} · ${esc(c.location)}</p><p>${esc(c.about)}</p>${btn(c.following?'Following':'Follow','follow',c.id)}</article>`).join('')}</section>`;}
else if(p[0]==='search'&&p[2]==='content'){const q=(new URLSearchParams(location.search).get('q')||'').toLowerCase();content=`<section class="wide"><h1>Posts</h1>${s.posts.filter(p=>p.text.toLowerCase().includes(q)).map(postCard).join('')}</section>`;}
else if(p[0]==='sites')content=employerPage(p);
else if(p[0]==='notifications')content=`<section class="wide card"><h1>Notifications</h1>${s.notifications.map(n=>`<p>${esc(n.text)}</p>`).join('')||'<p>No new notifications</p>'}</section>`;
else if(p[0]==='feed'&&p[1]==='update'){const post=s.posts.find(x=>x.id===p[2]);content=`<section class="wide">${post?postCard(post):'<article class="card">Post unavailable</article>'}</section>`;}
else content=`<section><article class="card"><div class="row">${avatar(s.profile)}${btn('Start a post','compose')}</div><div class="actions">${btn('Photo','compose-photo')}</div></article>${s.posts.slice((Math.max(1,Number(new URLSearchParams(location.search).get('page'))||1)-1)*20,Math.max(1,Number(new URLSearchParams(location.search).get('page'))||1)*20).map(postCard).join('')}<p>${link('Next posts',(s.feedPath||'/feed/')+'?page='+(Math.max(1,Number(new URLSearchParams(location.search).get('page'))||1)+1))}</p></section>${right()}`;
document.body.classList.remove('ax-profile','ax-tracker');if(p[0]==='search'&&p[2]==='all')searchAllNative();else if(!s.actor&&p[0]==='in'&&p[1]===s.profile.slug&&!p[2])profileAX();else if(p[0]==='in'&&!p[2]&&personNative(p[1])){}else if(p[0]==='company'&&companyNative(p[1],p[2]||'home')){}else if(p[0]==='feed'&&p[1]==='update'&&postNative(p[2])){}else if(p[0]==='jobs'&&p[1]==='view'&&jobNative(p[2])){}else if(p[0]==='jobs-tracker'||p[0]==='my-items')normalAX((new URLSearchParams(location.search).get('stage')||'saved')==='saved'?'tracker':'applied');else if(p[0]==='mynetwork'&&p[1]==='invitation-manager')(p[2]==='sent'?sentNative():normalAX('received'));else if(p[0]==='feed'&&!p[1])feedNative();else if(p[0]==='search'&&['people','companies'].includes(p[2]))searchNative(p[2]);else if(location.pathname==='/mynetwork/invite-connect/connections/')connectionsNative();else if(p[0]==='search'&&p[2]==='content')contentSearchNative();else if(p[0]==='jobs'&&p[1]==='search-results')jobNative(new URLSearchParams(location.search).get('currentJobId')||s.jobs[0].id);else app.innerHTML=nav()+`<main id="main">${side()}${content}</main>`;decorateIdentityElements();if(location.pathname==='/jobs/preferences/')preferences();}
function edit(kind){const p=s.profile;let body='',title='',foot=btn('Save','save-profile',kind,'primary');if(kind==='intro'){title='Edit intro';body=field('First name','firstName',p.firstName)+field('Last name','lastName',p.lastName)+field('Additional name','additionalName',p.additionalName)+area('Headline','headline',p.headline,220)+field('Country/Region','country',p.country)+field('City','city',p.city)+field('Industry','industry',p.industry);}if(kind==='about'){title='Edit about';body=area('About','about',p.about);}if(kind==='skills'){title='Edit skills';body=area('Skills (one per line)','skills',p.skills.join('\n'));}if(kind==='experience'){title='Edit experience';body=field('Title','exp-title',p.experience[0]?.title)+field('Company name','exp-company',p.experience[0]?.company)+area('Description','exp-description',p.experience[0]?.description);}dialog(title,body,foot);if(kind==='intro')introAX();}
function preferences(){dialog('Job preferences',field('Job titles (comma separated)','roles',s.profile.preferences.roles.join(', '))+field('Locations (comma separated)','cities',s.profile.preferences.cities.join(', '))+field('Minimum salary (AED/month)','salary',s.profile.preferences.minimumSalary,'number'),btn('Save','save-preferences','','primary'));}
function showComposer(){if(s.actor)npcComposer();else composerNative();}
function showMedia(){mediaNative();}
function compose(){postDraft=structuredClone(s.draft||{text:'',image:null,schedule:null});showComposer();}
function capturePost(){const t=document.querySelector('#post-text');if(t)postDraft.text=t.value;const schedule=document.getElementById('npc-schedule');if(schedule)postDraft.schedule=schedule.value?Date.parse(schedule.value+':00+04:00'):null;}
function oldShowComposer(){dialog('Create a post',`<div class="row">${avatar(s.profile)}<strong>Muhammad Ali</strong>${btn('Post to Anyone','audience')}</div><textarea class="composer" id="post-text" aria-label="Text editor for creating content" placeholder="What do you want to talk about?" maxlength="3000">${esc(postDraft.text)}</textarea>${postDraft.image?`<img class="post-image" alt="${esc(postDraft.image.name)}" src="${esc(postDraft.image.data)}"><p>${esc(postDraft.image.name)}</p>${btn('Remove image','remove-image')}`:''}<p class="muted">${postDraft.schedule?'Scheduled: '+esc(new Date(postDraft.schedule).toLocaleString('en-GB',{timeZone:'Asia/Dubai'})):''}</p><button aria-haspopup="dialog" data-action="media">Media</button> <a href="#scheduled" data-action="schedule">Scheduled</a>`,btn('Save draft','save-draft')+btn('Post','publish','','primary'));}
function oldShowMedia(){dialog('Editor','<h3>Select files to begin</h3><p>Share images or a single video in your post.</p><label for="image-file">Select files</label><input id="image-file" type="file" accept="image/*">'+(postDraft.image?`<p>${esc(postDraft.image.name)}</p>`:''),btn('Back','composer-back')+btn('Next','composer-back','','primary'));}
function startApply(id){const j=s.jobs.find(j=>j.id===id);jobDraft={job:id,firstName:s.profile.firstName,lastName:s.profile.lastName,phone:s.profile.phone,email:s.profile.email,resume:s.profile.resume,answer:s.profile.answers.years||'',...(s.applicationDrafts?.find(a=>a.job===id)||{})};step=0;showApply(j);}
function captureApply(){const follow=document.querySelector('#apply-follow');if(follow)jobDraft.followCompany=follow.checked;for(const key of ['firstName','lastName','phone','email','answer','headline','summary','coverLetter']){const el=document.querySelector('#apply-'+key);if(el)jobDraft[key]=el.value;}}
function showApply(){applyNative();}
function readFileData(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(file);
 });
}
function chooseProfileImage(kind){
 const input=document.createElement('input');
 input.type='file';
 input.accept='image/*';
 input.hidden=true;
 input.addEventListener('cancel',()=>input.remove(),{once:true});
 input.addEventListener('change',async()=>{
  const [file]=input.files;
  input.remove();
  if(!file)return;
  try{
   if(!file.type.startsWith('image/'))throw Error('Choose an image');
   if(file.size>5_000_000)throw Error('Choose an image smaller than 5 MB');
   await action('profile-image',{kind,image:{name:file.name,type:file.type,size:file.size,data:await readFileData(file)}});
   render();
   toast(kind==='avatar'?'Profile photo updated.':'Cover image updated.');
  }catch(error){fail(error);}
 },{once:true});
 document.body.append(input);
 input.click();
}
async function handle(name,id){
 if(name.startsWith('edit-'))return edit(name.slice(5));
 switch(name){
 case 'member-menu':memberMenuPost=memberMenuPost===id?null:id;render();break;
 case 'copy-member-post':await navigator.clipboard.writeText(location.origin+'/p/'+encodeURIComponent(id));memberMenuPost=null;render();break;
 case 'hide-post':await action('hide-post',{post:id});memberMenuPost=null;companyMenuPost=null;hiddenPostFeedback=id;render();break;
 case 'unhide-post':await action('unhide-post',{post:id});hiddenPostFeedback=null;render();break;
 case 'share-post':shareRecipient=null;sharePost(id);break;
 case 'choose-recipient':{const [post,recipient]=id.split('|');shareRecipient=shareRecipient===recipient?null:recipient;sharePost(post);break;}
 case 'deliver-post':await action('send-message',{recipient:shareRecipient,post:id,text:document.getElementById('share-note')?.value});render();toast('Message sent');break;
 case 'open-thread':go('/messaging/?recipient='+encodeURIComponent(id));break;
 case 'open-messaging':await load();go('/messaging/');break;
 case 'send-direct':{
  const input=document.getElementById('inbox-text');
  await action('send-message',{recipient:id,text:input.value,topic:document.getElementById('inbox-topic')?.value});
  if(input.isConnected){history.replaceState(history.state,'','/messaging/?recipient='+encodeURIComponent(id));render();}
  break;
 }
 case 'company-message':companyMessage(id);break;
 case 'send-company-followup':await action('send-message',{recipient:id,text:document.getElementById('company-followup').value});companyMessage(id);break;
 case 'deliver-company':await action('send-message',{recipient:id,topic:document.getElementById('company-topic').value,text:document.getElementById('company-message').value});render();toast('Message sent');break;
 case 'view-comment-image':{const image=commentRef(id).record.image;dialog('Comment image','<img alt="'+esc(image.name)+'" src="'+esc(image.data)+'">',btn('Close','close'));break;}
 case 'comment-photo':attachCommentImage(id);break;
 case 'remove-comment-photo':commentImages.delete(id);render();break;
 case 'company-post-menu':companyMenuPost=companyMenuPost===id?null:id;render();break;
 case 'copy-company-post':await navigator.clipboard.writeText(location.origin+'/feed/update/'+id+'/');companyMenuPost=null;render();break;
 case 'own-post-menu':ownMenuPost=ownMenuPost===id?null:id;render();break;
 case 'copy-post-link':await navigator.clipboard.writeText(location.origin+'/feed/update/'+id+'/');ownMenuPost=null;render();break;
 case 'profile-image':chooseProfileImage(id);break;
 case 'profile-resources':nativeOverlay='profile-resources';paintNative(ownProfileScene('profile-resources'),(el,n,name)=>{if(name==='Save to PDF')el.dataset.action='profile-pdf';});break;
 case 'profile-pdf':{const response=await fetch('/api/profile.pdf');if(!response.ok)throw Error('Unable to export profile');const url=URL.createObjectURL(await response.blob());const a=document.createElement('a');a.href=url;a.download='Profile.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);render();break;}
 case 'apply-edit':step=Number(id);showApply();break;
 case 'application-note':{const a=s.applications.find(a=>a.id===id);dialog('Add note',area('Note','application-note',a.note||''),btn('Save','application-note-save',id));break;}
 case 'application-note-save':await action('application-note',{id,text:document.getElementById('application-note').value});close();render();break;
 case 'application-options':{const a=s.applications.find(a=>a.id===id);dialog('Application',link('View job','/jobs/view/'+a.job+'/')+btn('Add note','application-note',id));break;}
 case 'company-view':go('/company/'+id+'/home/');break;
 case 'open-post':repostOpen=false;go('/feed/update/'+id+'/');break;
 case 'native-close':nativeOverlay=null;render();break;
 case 'native-upload':document.getElementById('resume-file').click();break;
 case 'native-apply-dismiss':captureApply();nativeForm('apply-save',(el,n,name)=>{const a={'Save':'native-apply-save','Discard':'native-apply-discard','Dismiss':'apply-show'}[name];if(a)el.dataset.action=a;});break;
 case 'native-apply-save':await action('save-application',jobDraft);render();toast('Your answers were successfully saved.');break;
 case 'native-apply-discard':await action('discard-application',{job:jobDraft.job});render();break;
 case 'native-repost-menu':repostOpen=!repostOpen;postNative(id);break;
 case 'native-repost-instant':{
  const result=await action('repost',{post:id,text:''});
  repostOpen=false;render();toast(result.alreadyReposted?'This post has already been reposted.':'Repost successful.');break;
 }

 case 'refresh-state':await load();render();break;
 case 'npc-more':npcFeedLimit+=20;render();break;
 case 'home':go('/feed/');break;
 case 'npc-profile-edit':location.assign('/simulant/profile');break;
 case 'me':dialog('Me',`<div class="menu">${link(s.actor?.kind==='company'?'View company page':'View profile',myPage())}${link(s.actor?.kind==='company'?'Company posts':'My activity',myPage(true))}${s.sessionRole==='user'?btn('Logout','user-logout'):''}</div>`);break;
 case 'user-logout':dialog('Log out?', '',btn('No','close')+btn('Yes','confirm-user-logout','','primary'));break;
 case 'confirm-user-logout':{
  const response=await fetch('/logout',{method:'POST',redirect:'manual'});
  if(response.type!=='opaqueredirect' && response.status!==401)throw Error('Could not log out. Try again.');
  forgetUserLogin();
  location.replace('/user_login');
  break;
 }
 case 'dismiss':if(nativeOverlay){nativeOverlay=null;render();break;}if(modal.querySelector('#post-text')){capturePost();dialog('Save this post?', '<p>You can save your draft and finish it later.</p>',btn('Discard','discard-post')+btn('Save draft','save-draft','','primary'));}else if(modal.querySelector('[id^="apply-"]')||modal.querySelector('#resume-file')){dialog('Discard application?','<p>Your application has not been submitted.</p>',btn('Back','apply-show')+btn('Discard','close','','primary'));}else close();break;
 case 'close':close();break;
 case 'add-section':dialog('Add to profile',`<div class="menu">${btn('Add about','edit-about')}${btn('Add skills','edit-skills')}${btn('Add experience','edit-experience')}</div>`);break;
 case 'save-profile':{let data={};if(id==='intro')for(const k of ['firstName','lastName','additionalName','headline','country','city','industry'])data[k]=document.getElementById(k).value;if(id==='about')data.about=document.querySelector('#about').value;if(id==='skills')data.skills=document.querySelector('#skills').value.split('\n').map(x=>x.trim()).filter(Boolean);if(id==='experience')data.experience=[{title:document.querySelector('#exp-title').value,company:document.querySelector('#exp-company').value,description:document.querySelector('#exp-description').value}];await action('profile',data);close();render();toast('Your profile was updated.');break;}
 case 'preferences':preferences();break;
 case 'save-preferences':await action('profile',{preferences:{...s.profile.preferences,roles:document.querySelector('#roles').value.split(',').map(x=>x.trim()),cities:document.querySelector('#cities').value.split(',').map(x=>x.trim()),minimumSalary:Number(document.querySelector('#salary').value)}});close();toast('Preferences saved.');break;
 case 'compose':compose();break;
 case 'compose-photo':compose();showMedia();break;
 case 'media':capturePost();showMedia();break;
 case 'composer-back':showComposer();break;
 case 'remove-image':capturePost();postDraft.image=null;showComposer();break;
 case 'audience':capturePost();dialog('Post settings','<p>Anyone can view this post.</p>',btn('Done','composer-back','','primary'));break;
 case 'schedule':capturePost();scheduleNative();break;
 case 'native-image-upload':document.getElementById('image-file').click();break;
 case 'native-schedule-save':{const date=document.getElementById('schedule-date').value,time=document.getElementById('schedule-time').value;const [month,day,year]=date.split('/').map(Number),m=time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);if(!m||!month||!day||!year)throw Error('Enter a valid date and time');let hour=Number(m[1]);if(m[3])hour=hour%12+(m[3].toUpperCase()==='PM'?12:0);if(hour>23||Number(m[2])>59)throw Error('Enter a valid time');postDraft.schedule=Date.UTC(year,month-1,day,hour-4,Number(m[2]));}showComposer();break;
 case 'composer-dismiss':capturePost();if(postDraft.text||postDraft.image){dialog('Save this post?', '<p>You can save your draft and finish it later.</p>',btn('Discard','discard-post')+btn('Save draft','save-draft'));}else render();break;
 case 'schedule-save':postDraft.schedule=Date.parse(document.querySelector('#schedule').value+':00+04:00');showComposer();break;
 case 'save-draft':capturePost();await action('draft',postDraft);close();render();toast('Draft saved.');break;
 case 'discard-post':await action('discard-draft',{});close();render();toast('Draft discarded.');break;
 case 'publish':capturePost();await action('draft',postDraft);await action('publish',{});close();go('/feed/');toast(postDraft.schedule?'Your post was scheduled.':'Post successful.');break;
 case 'job':{filterMenu=null;if(location.pathname.startsWith('/jobs/search-results')){const p=new URLSearchParams(location.search);p.set('currentJobId',id);go('/jobs/search-results/?'+p);}else go('/jobs/view/'+id+'/');break;}
 case 'people-filter-open':peopleFilter=peopleFilter===id?null:id;filterDraft=new URLSearchParams(location.search);filterCompanyQuery='';searchNative('people');break;
 case 'people-filter-apply':applyFilterURL(filterDraft||new URLSearchParams(location.search),'/search/results/people/');break;
 case 'people-filter-reset':filterDraft=new URLSearchParams({keywords:filterDraft.get('keywords')||''});filterCompanyQuery='';searchNative('people');break;
 case 'people-filter-close':peopleFilter=null;render();break;
 case 'job-filter-open':filterMenu=filterMenu===id?null:id;filterDraft=new URLSearchParams(location.search);filterCompanyQuery='';jobNative(new URLSearchParams(location.search).get('currentJobId')||location.pathname.split('/')[3]);break;
 case 'job-filter-apply':applyFilterURL(filterDraft||new URLSearchParams(location.search));break;
 case 'job-filter-close':filterMenu=null;render();break;
 case 'job-filter-menu-reset':{if(filterMenu==='all')filterDraft=new URLSearchParams({keywords:filterDraft.get('keywords')||''});else filterDraft.delete(menuKeys[filterMenu]);jobNative(new URLSearchParams(location.search).get('currentJobId')||location.pathname.split('/')[3]);break;}
 case 'job-filter-reset':applyFilterURL(new URLSearchParams({keywords:new URLSearchParams(location.search).get('keywords')||''}));break;
 case 'save-job':await action('save-job',{id});render();break;
 case 'external':{const j=s.jobs.find(j=>j.id===id);location.assign(employerSite(company(j.company),j));break;}
 case 'apply-start':startApply(id);break;
 case 'apply-show':showApply();break;
 case 'apply-back':captureApply();step--;showApply();break;
 case 'apply-next':captureApply();if(step===0&&(!jobDraft.firstName.trim()||!jobDraft.lastName.trim()||(s.jobs.find(j=>j.id===jobDraft.job).phoneRequired&& !jobDraft.phone.trim())||!jobDraft.email.includes('@')))throw Error('Complete your contact information');if(step===1&&!jobDraft.resume)throw Error('Upload a résumé');if(step===3&&s.jobs.find(j=>j.id===jobDraft.job).requiresAnswer&&!jobDraft.answer.trim())throw Error('Answer the required question');step++;showApply();break;
 case 'apply-submit':captureApply();await action('apply',jobDraft);{const scene=structuredClone(axTemplates['apply-success']);axReplace(scene,{'Shipa':company(s.jobs.find(j=>j.id===jobDraft.job).company).name});nativeOverlay='apply-success';paintNative(scene,(el,n,name)=>{if(['Dismiss','Not now'].includes(name))el.dataset.action='apply-done';});}break;
 case 'apply-done':nativeOverlay=null;render();break;
 case 'connect':inviteNative(id);break;
 case 'add-note':inviteNative(id,true);break;
 case 'send-plain':case 'send-note':await action('invite',{person:id,note:name==='send-note'?document.querySelector('#invitation-note').value:''});close();render();toast('Invitation sent.');break;
 case 'pending':dialog('Invitation pending','<p>Your invitation is awaiting a response.</p>',btn('Close','close'));break;
 case 'message':go('/messaging/?recipient='+encodeURIComponent(id));break;
 case 'person-more':dialog('More',btn('Connect','connect',id));break;
 case 'accept-invite':await action('accept-invite',{id});render();toast('Invitation accepted.');break;
 case 'withdraw':await action('withdraw',{person:id});render();toast('Invitation withdrawn.');break;
 case 'follow':await action('follow',{company:id});render();break;
 case 'like':{const p=s.posts.find(p=>p.id===id);await action('react',{post:id,reaction:p.reaction?null:'Like'});render();break;}
 case 'reactions':dialog('Reactions',`<div class="row">${['Like','Celebrate','Support','Love','Insightful','Funny'].map(r=>btn(r,'reaction',id+'|'+r)).join('')}</div>`);break;
 case 'reaction':{const [post,reaction]=id.split('|');await action('react',{post,reaction});close();render();break;}
 case 'comment':if(location.pathname.startsWith('/company/'))companyThreadToolbar=location.pathname.split('/')[2];openComments.add(id);render();document.getElementById('comment-'+id)?.focus();break;
 case 'comment-send':case 'reply-send':{
  const reply=name==='reply-send',ref=reply?commentRef(id):{post:id};
  const field=(reply?'reply-':'comment-')+id;
  await action('comment',{post:ref.post,parent:ref.comment,text:document.getElementById(field).value,mentions:editorMentions(field),image:commentImages.get(field)});
  commentImages.delete(field);commentMentions.delete(field);
  commentDrafts.delete(field);replyTarget=null;shownComments.set(ref.post,Infinity);render();break;
 }
 case 'expand-replies':expandedReplies.add(id);render();break;
 case 'reply-open':replyTarget=id;optionsTarget=null;render();document.getElementById('reply-'+id)?.focus();break;
 case 'comment-reactions':{
  if(s.actor){dialog('Reactions',reactionKinds.map(r=>btn(r,'comment-react',id+'|'+r)).join(' '));break;}
  nativeOverlay='comment-reactions';
  const dismiss=axButton('Dismiss','native-close');
  const picker=axGroup([dismiss,{role:'AXList',children:['Like','Celebrate','Support','Love','Insightful','Funny'].map(r=>axButton(r,'comment-react',id+'|'+r))},dismiss]);
  paintNative(axGroup([axGroup([axGroup([axGroup([axGroup([])])]),axGroup([axGroup([])]),axGroup([picker])])]));
  document.querySelector('[data-action=comment-react]')?.focus();break;
 }
 case 'comment-react':{
  const [post,comment,reaction]=id.split('|');await action('comment-option',{post,comment,operation:'comment-react',reaction});if(s.actor)close();render();break;
 }
 case 'comment-options':optionsTarget=optionsTarget===id?null:id;render();break;
 case 'more-comments':shownComments.set(id,Infinity);render();break;
 case 'feed-sort':feedRecent=!feedRecent;render();break;
 case 'comment-sort':sortingPost=sortingPost===id?null:id;render();break;
 case 'select-comment-sort':{const [post,mode]=id.split('|');commentSort.set(post,mode);sortingPost=null;render();break;}
 case 'copy-comment':{const ref=commentRef(id);await navigator.clipboard.writeText(location.origin+'/feed/update/'+ref.post+'/?comment='+encodeURIComponent(ref.comment));optionsTarget=null;render();break;}
 case 'message-comment-author':{const ref=commentRef(id);optionsTarget=null;go('/messaging/?recipient='+encodeURIComponent(ref.record.author));break;}
 case 'comment-edit':case 'comment-delete':case 'comment-report':case 'comment-block':{
  const ref=commentRef(id),title={'comment-edit':'Edit comment','comment-delete':'Delete comment','comment-report':'Report comment','comment-block':'Block member'}[name];
  optionsTarget=null;render();dialog(title,name==='comment-edit'?area('Comment','edited-comment',ref.record.text):'<p>'+esc(ref.record.text)+'</p>',btn(title,'save-comment-option',name+'|'+id));break;
 }
 case 'save-comment-option':{
  const [operation,...parts]=id.split('|');const ref=commentRef(parts.join('|'));
  await action('comment-option',{post:ref.post,comment:ref.comment,operation,text:document.getElementById('edited-comment')?.value});close();render();break;
 }
 case 'comment-like':case 'comment-hide':case 'comment-unhide':case 'comment-feedback':case 'follow-comment-author':{
  const ref=commentRef(id);await action('comment-option',{post:ref.post,comment:ref.comment,operation:name});if(name==='comment-hide')hiddenCommentFeedback.add(id);if(name==='comment-unhide')hiddenCommentFeedback.delete(id);optionsTarget=null;render();break;
 }
 case 'repost':dialog('Repost',area('Share your thoughts','repost-text',''),btn('Repost','repost-send',id,'primary'));break;
 case 'repost-send':await action('repost',{post:id,text:document.querySelector('#repost-text').value});close();toast('Reposted.');break;
 }
}
let checkingInbox=false;
async function refreshInbox(){
 if(checkingInbox || !s || !/^\/messaging\/?$/.test(location.pathname))return;
 const before=s,url=location.href;
 checkingInbox=true;
 try{
  const response=await fetch('/api/messages');
  if(before!==s || location.href!==url)return;
  if([401,409].includes(response.status)){location.reload();return;}
  if(!response.ok)return;
  const next=await response.json();
  if(before!==s || location.href!==url)return;
  if(next.actor!==s.actor?.id || next.simulationId!==s.simulationId){location.reload();return;}
  if(JSON.stringify(next.messages)===JSON.stringify(s.messages))return;
  const composer=document.querySelector('.message-compose'),input=document.getElementById('inbox-text');
  if(composer?.querySelector('button:disabled'))return;
  const draft=input?.value,focus=document.activeElement?.id,topic=document.getElementById('inbox-topic')?.value;
  const start=input?.selectionStart,end=input?.selectionEnd;
  s.messages=next.messages;
  messagingNative(new URLSearchParams(location.search).get('recipient')||composer?.dataset.peer);
  const field=document.getElementById('inbox-text'),select=document.getElementById('inbox-topic');
  if(field && draft!=null){field.value=draft;field.setSelectionRange(start,end);}
  if(topic && select)select.value=topic;
  if(focus)document.getElementById(focus)?.focus({preventScroll:true});
 }catch{}finally{checkingInbox=false;}
}

const userLoginKey='simkedin.userLogin';
function forgetUserLogin() {
  try { localStorage.removeItem(userLoginKey); } catch {}
}

function bindUserLogin(form) {
  const dedicated=form.id==='user-login';
  let busy=false;
  async function signIn(username,password,simulation,automatic=false) {
    if (busy) return;
    busy=true;
    const submit=form.querySelector('button');
    submit.disabled=true;
    let alert=form.querySelector('[role="alert"]');
    if (!alert) {
      alert=document.createElement('p');
      alert.setAttribute('role','alert');
      form.insertBefore(alert,submit);
    }
    alert.textContent='';
    try {
      const response=await fetch('/user_login',{method:'POST',headers:{Accept:'application/json'},
        body:new URLSearchParams({username,password,simulation})});
      const result=await response.json();
      if (!response.ok) {
        if (automatic && (response.status===401 || response.status===409)) forgetUserLogin();
        throw Error(result.error||'Sign-in failed. Try again.');
      }
      try { localStorage.setItem(userLoginKey,JSON.stringify({username,password,simulation:result.simulation})); } catch {}
      location.replace(result.location);
    } catch (error) {
      alert.textContent=error.message;
      submit.disabled=false;
      busy=false;
    }
  }
  form.addEventListener('submit',event=>{
    if (!dedicated && form.elements.username.value!=='user') return;
    event.preventDefault();
    signIn(form.elements.username.value,form.elements.password.value,form.elements.simulation.value);
  });
  if (!dedicated) return;
  if (form.hasAttribute('data-forget')) { forgetUserLogin(); return; }
  let saved;
  try { saved=JSON.parse(localStorage.getItem(userLoginKey)); } catch { forgetUserLogin(); }
  if (saved?.username==='user' && typeof saved.password==='string' && saved.password)
    signIn(saved.username,saved.password,form.elements.simulation.value||saved.simulation||'',true);
}

const loginForm=document.querySelector('#user-login, .login form[action="/simulations"]');
if (loginForm) bindUserLogin(loginForm);
// The server-rendered profile form and the feed share this browser entry point.
if (app) {
  document.addEventListener('click',async e=>{const el=e.target.closest('[data-action],a');if(!el)return;if(el.dataset.action){e.preventDefault();
   const submitting=['send-direct','send-company-followup','deliver-company','deliver-post','comment-send','reply-send'].includes(el.dataset.action);
   if(submitting && el.disabled)return;
   if(submitting)el.disabled=true;
   handle(el.dataset.action,el.dataset.id).catch(fail).finally(()=>{if(submitting && el.isConnected)el.disabled=false;});
  }else if(el.tagName==='A'&&el.getAttribute('href').startsWith('/')){e.preventDefault();if(modal.open)close();try{await load();go(el.getAttribute('href'));}catch(e){fail(e);}}});
  document.addEventListener('input',e=>{if(/^(comment-|reply-)/.test(e.target.id)){commentDrafts.set(e.target.id,e.target.value);const composer=e.target.closest('[data-composer-field]');if(composer&&!e.target.id.startsWith('reply-'))composer.setAttribute('role',e.target.value.trim()?'none':'group');const controls=document.querySelector('[data-submit-for="'+CSS.escape(e.target.id)+'"]');if(controls)controls.hidden=!e.target.value.trim()&&!e.target.id.startsWith('reply-')&&!commentImages.has(e.target.id);}});
  document.addEventListener('input',e=>{if(e.target.id==='company-message'){const count=document.querySelector('[data-message-count]');if(count)count.textContent=e.target.value.length+'/750';}if(e.target.id==='post-text'||/^(comment-|reply-)/.test(e.target.id))updateMentionChoices(e.target);});
  document.addEventListener('keydown',e=>{
   const box=document.getElementById('mention-choices');
   if(!box)return;
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const options=Array.from(box.querySelectorAll('button')),i=options.indexOf(document.activeElement);
    options[(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
   }
  });
  document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,fd=new FormData(f);if(f.id==='search')go('/search/results/all/?keywords='+encodeURIComponent(fd.get('q')));if(f.id==='job-search')go('/jobs/?'+new URLSearchParams([...fd.entries()]));if(f.id==='people-search')go('/search/results/people/?'+new URLSearchParams({q:fd.get('people-q'),city:fd.get('city')}));});
  document.addEventListener('change',e=>{
   if(e.target.id==='message-contact' && e.target.value)go('/messaging/?recipient='+encodeURIComponent(e.target.value));
  });
  document.addEventListener('change',async e=>{if(e.target.dataset.stage){await load();go('/jobs-tracker/?stage='+e.target.dataset.stage);return;}if(!['image-file','resume-file'].includes(e.target.id))return;try{const file=e.target.files[0];if(!file)return;if(file.size>(e.target.id==='resume-file'?2_000_000:5_000_000))throw Error(e.target.id==='resume-file'?'Choose a résumé smaller than 2 MB':'Choose a file smaller than 5 MB');if(e.target.id==='image-file'&&!file.type.startsWith('image/'))throw Error('Choose an image');const data=await readFileData(file);const asset={name:file.name,type:file.type,size:file.size,data};if(e.target.id==='image-file'){if(s.actor)capturePost();postDraft.image=asset;if(s.actor)npcComposer();else mediaNative(false);}else{jobDraft.resume=asset;showApply();}}catch(e){fail(e);}});
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||modal.open)return;if(document.getElementById('mention-choices')){document.getElementById('mention-choices').remove();return;}if(memberMenuPost){memberMenuPost=null;render();return;}if(optionsTarget){const key=optionsTarget;optionsTarget=null;render();document.querySelector('[data-action=comment-options][data-id="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});}else if(ownMenuPost||companyMenuPost){ownMenuPost=null;companyMenuPost=null;render();}else if(repostOpen){repostOpen=false;render();}else if(nativeOverlay?.startsWith('apply-'))handle('native-apply-dismiss').catch(fail);else if(nativeOverlay){nativeOverlay=null;render();}});
  modal.addEventListener('cancel',e=>{e.preventDefault();handle('dismiss').catch(fail);});window.addEventListener('popstate',()=>{searchTransition=Boolean(history.state?.searchTransition);if(modal.open)close();render();});
  window.addEventListener('scroll',updateCompanyToolbar,{passive:true});
  setInterval(refreshInbox,3500);
  window.addEventListener('focus',refreshInbox);
  try{await load();if(!s.actor)axTemplates=await loadAXTemplates();render();}catch(e){app.innerHTML='<main><section class="card full"><h1>Unable to load</h1><p>'+esc(e.message)+'</p></section></main>';}
} else if (document.querySelector('.profile-fields')) {
  document.getElementById('add-position')?.addEventListener('click',()=>{
    const list=document.getElementById('experience');
    list.append(document.getElementById('position').content.cloneNode(true));
    list.lastElementChild.querySelector('input').focus();
  });
  document.querySelector('.profile-fields').addEventListener('click',event=>{
    if(event.target.matches('[data-remove]'))event.target.closest('fieldset').remove();
  });
}
