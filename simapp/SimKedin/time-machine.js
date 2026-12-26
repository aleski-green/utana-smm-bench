const {isDeepStrictEqual:equal}=require('node:util');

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
module.exports={localTime,parseLocalTime,trackChanges,jump,counts};
