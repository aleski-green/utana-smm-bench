const {createHash,randomUUID}=require('node:crypto');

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
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const input=(name,value,type='text',attrs='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>';
const hidden=(name,value)=>input(name,value,'hidden');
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
    '<label>'+l+(k==='description'?'<textarea name="job-description">'+esc(job[k])+'</textarea>':input('job-'+k,job[k],k==='startYear'?'number':'text'))+'</label>').join('')+'<button type="button" data-remove>Remove position</button></fieldset>';
}
function editor(values,kind,companies){
  return spec(kind).map(([key,label,type])=>{
    const val=values[key];
    if(type==='jobs')return '<fieldset><legend>Experience</legend><div id="experience">'+(val||[]).map(experienceRow).join('')+'</div><template id="position">'+experienceRow()+'</template><button type="button" id="add-position">Add position</button></fieldset>';
    let field;
    if(type==='flag')field='<select name="'+key+'">'+[['','Unspecified'],['true','Yes'],['false','No']].map(([v,l])=>'<option value="'+v+'"'+(String(val??'')===v?' selected':'')+'>'+l+'</option>').join('')+'</select>';
    else if(type==='company')field='<select name="company"><option value="">No employer</option>'+companies.map(c=>'<option value="'+esc(c.id)+'"'+(val===c.id?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select>';
    else if(type==='long'||type==='lines')field='<textarea name="'+key+'">'+esc(type==='lines'?(val||[]).join('\n'):val)+'</textarea>';
    else field=input(key,val,type==='number'?'number':type==='url'?'url':'text',key==='name'?'required':type==='number'?'min="0" step="1"':'');
    return '<label>'+label+(type==='lines'?' (one per line)':'')+field+'</label>';
  }).join('')+['avatar','cover'].map(k=>{
    const label=k==='cover'?'Cover image':kind==='company'?'Company logo':'Profile photo';
    return '<fieldset><legend>'+label+'</legend>'+(values.images[k]?'<span>'+esc(values.images[k].name)+'</span><label><input type="checkbox" name="remove-'+k+'"> Remove image</label>':'')+'<input aria-label="'+label+'" name="'+k+'" type="file" accept="image/png,image/jpeg,image/webp"></fieldset>';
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
  return value?.data?'<img class="profile-preview" alt="'+esc(value.name)+'" src="'+esc(value.data)+'">':value??'—';
}
function confirmPage(old,next,kind,companies){
  const rows=[];
  for(const [key,label] of [...spec(kind),['avatar',kind==='company'?'Company logo':'Profile photo'],['cover','Cover image']]){
    const image=['avatar','cover'].includes(key);
    const before=(image?old.images:old)[key],after=(image?next.images:next)[key];
    if(same(before,after))continue;
    const format=v=>image && v?.data?display(v,key,companies):esc(display(v,key,companies));
    rows.push('<tr><th>'+label+'</th><td>'+format(before)+'</td><td>'+format(after)+'</td></tr>');
  }
  return rows.length?'<table class="changes"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>':'<p>No fields changed.</p>';
}
async function profileRoute({req,res,url,session,world,saveWorld,page,redirect}){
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
    const body='<form class="profile-fields card" method="post" enctype="multipart/form-data" action="'+route+'/confirm">'+context+editor(values,kind,world.companies)+'<div class="tools"><button>Confirm changes</button>'+back+'</div></form><script src="/profile-form.js" defer></script>';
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
module.exports={profileRoute};
