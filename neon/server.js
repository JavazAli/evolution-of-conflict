// The public Fetch API is shared by the Neon Function and local integration tests.
// No database credentials or student identities are sent to the static frontend.
const strategies=['hawk','dove','tft','grim','random','anti','turn'];
const enc=new TextEncoder();
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(code,message,retryable=false)=>({ok:false,code,message,retryable});
class InputError extends Error{constructor(message,code='VALIDATION'){super(message);this.code=code;}}
function text(value,max){if(typeof value!=='string'||!value.trim()||value.length>max||/[<>\u0000-\u001f\u007f]/.test(value))throw new InputError('اطلاعات ورودی نامعتبر است.');return value.trim();}
function id(value){if(typeof value!=='string'||!uuidPattern.test(value))throw new InputError('شناسهٔ جلسه نامعتبر است.');return value;}
function number(value,min,max,integer=false){if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw new InputError('نتیجه نامعتبر است.');return value;}
const base64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function unbase64(value){if(!/^[A-Za-z0-9_-]+$/.test(value))throw Error('Invalid encoding');return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
async function key(secret){return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
async function sign(secret,value){return new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),enc.encode(value)));}
async function verify(secret,value,signature){try{return await crypto.subtle.verify('HMAC',await key(secret),unbase64(signature),enc.encode(value));}catch{return false;}}
async function hash(secret,value){return Array.from(await sign(secret,value),n=>n.toString(16).padStart(2,'0')).join('');}

// Whitelist the public replay payload; ignore any injected real names, IDs or credentials.
export function cleanResult(p){
 if(!p||!Array.isArray(p.initial)||p.initial.length<2||p.initial.length>100||!Array.isArray(p.history)||p.history.length>250||!p.config)throw new InputError('نتیجه نامعتبر است.');
 const agent=a=>{if(!a||!strategies.includes(a.strategy))throw new InputError('شخصیت نامعتبر است.');return {id:text(a.id,80),name:text(a.name,60),strategy:a.strategy,human:!!a.human,parent:a.parent?text(a.parent,80):null,ancestor:a.ancestor?text(a.ancestor,80):null,born:number(a.born??0,0,1000,true),score:number(a.score??0,-1e12,1e12),rounds:number(a.rounds??0,0,1e9,true)};};
 const list=(v,nullable=false)=>{if(!Array.isArray(v)||v.length!==7)throw new InputError('نتیجه نامعتبر است.');return v.map(n=>nullable&&n===null?null:number(n,-1e12,1e12));};
 const c=p.config;
 const out={version:1,snapshotId:id(p.snapshotId),seed:text(p.seed,100),config:{rounds:number(c.rounds,1,1000,true),error:number(c.error,0,1),eliminations:number(c.eliminations,0,100,true),warmups:number(c.warmups,0,100,true),maxGenerations:number(c.maxGenerations,1,250,true),humanThreshold:number(c.humanThreshold,0,100,true),payoffs:Object.fromEntries(['hh','hd','dh','dd'].map(k=>[k,number(c.payoffs?.[k],-1e6,1e6)]))},initial:p.initial.map(agent),history:p.history.map(h=>({index:number(h.index,0,1000,true),generation:number(h.generation,0,1000,true),counts:list(h.counts),humans:number(h.humans,0,100,true),welfare:number(h.welfare,-1e12,1e12),outcomes:Object.fromEntries(['hh','dd','asym','alternating','transitions'].map(k=>[k,number(h.outcomes?.[k],0,1e12)])),averages:list(h.averages,true)})),champions:p.champions==null?null:(Array.isArray(p.champions)&&p.champions.length<=100?p.champions.map(agent):(()=>{throw new InputError('نتیجه نامعتبر است.');})()),steps:number(p.steps,0,250,true)};
 if(out.steps!==out.history.length)throw new InputError('تعداد مراحل نتیجه نامعتبر است.');
 return out;
}

export function createApi({query,env,now=Date.now}){
 const origin=env.PUBLIC_ORIGIN||'https://javazali.github.io';
 const configured=()=>typeof env.ADMIN_SECRET==='string'&&env.ADMIN_SECRET.length>=20&&typeof env.SIGNING_SECRET==='string'&&env.SIGNING_SECRET.length>=32&&typeof env.HASH_PEPPER==='string'&&env.HASH_PEPPER.length>=32;
 const db=async(fn,args=[])=>{const placeholders=args.map((_,i)=>`$${i+1}`).join(',');const result=await query(`SELECT conflict.${fn}(${placeholders}) AS response`,args);return result.rows[0].response;};
 async function auth(token){
  if(typeof token!=='string'||token.length>1200)throw new InputError('ورود مدرس لازم است.','UNAUTHORIZED');
  const parts=token.split('.');if(parts.length!==2||!await verify(env.SIGNING_SECRET,parts[0],parts[1]))throw new InputError('نشست مدرس معتبر نیست.','UNAUTHORIZED');
  let p;try{p=JSON.parse(new TextDecoder().decode(unbase64(parts[0])));}catch{throw new InputError('نشست مدرس معتبر نیست.','UNAUTHORIZED');}
  if(p.role!=='admin'||p.aud!=='conflict-neon-v1'||!Number.isFinite(p.exp)||p.exp<=now()||p.exp>now()+7200000)throw new InputError('نشست مدرس منقضی شده.','UNAUTHORIZED');
 }
 async function dispatch(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.action!=='string')throw new InputError('درخواست نامعتبر است.');
  if(!configured())return fail('CONFIG','تنظیمات امن سرور کامل نیست.');
  if(p.action==='login'){
   const valid=typeof p.secret==='string'&&p.secret.length<=500&&await verify(env.SIGNING_SECRET,p.secret,base64(await sign(env.SIGNING_SECRET,env.ADMIN_SECRET)));
   const gate=await db('login_attempt',[valid,Math.floor(now()/300000)]);if(!gate.ok)return gate;
   if(!valid)return fail('UNAUTHORIZED','رمز مدرس صحیح نیست.');
   const expiresAt=now()+3600000,body=base64(enc.encode(JSON.stringify({role:'admin',aud:'conflict-neon-v1',exp:expiresAt,nonce:crypto.randomUUID()})));
   return {ok:true,data:{token:body+'.'+base64(await sign(env.SIGNING_SECRET,body)),expiresAt}};
  }
  if(p.action==='createSession'){await auth(p.token);return db('create_session',[text(p.name,100),p.testOnly===true]);}
  const sid=id(p.sessionId);
  if(p.action==='session')return db('get_session',[sid]);
  if(p.action==='results')return db('get_results',[sid]);
  if(p.action==='register'||p.action==='recover'){
   const browser=text(p.browserId,80);if(!uuidPattern.test(browser))throw new InputError('شناسهٔ مرورگر نامعتبر است.');
   const bh=await hash(env.HASH_PEPPER,'browser:'+browser);
   if(p.action==='recover')return db('recover',[sid,bh]);
   const ik=text(p.key,80);if(!uuidPattern.test(ik))throw new InputError('کلید درخواست نامعتبر است.');
   // Names are validated in the transaction after replay checks; this permits a lost receipt to
   // recover even if the student has since edited the form or the instructor closed the lobby.
   const digits=typeof p.studentId==='string'?p.studentId.replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)):'';
   return db('register',[sid,bh,await hash(env.HASH_PEPPER,'request:'+ik),typeof p.name==='string'?p.name:null,typeof p.strategy==='string'?p.strategy:null,typeof p.fullName==='string'?p.fullName:null,digits]);
  }
  await auth(p.token);
  switch(p.action){
   case 'participants':return db('get_participants',[sid]);
   case 'remove':return db('remove_participant',[sid,id(p.participantId)]);
   case 'lock':return db('lock_lobby',[sid]);
   case 'reopen':return db('reopen_lobby',[sid]);
   case 'publish':return db('publish_result',[sid,JSON.stringify(cleanResult(p.result))]);
   default:return fail('ACTION','عملیات ناشناخته.');
  }
 }
 return {async fetch(request){
  const headers={'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const caller=request.headers.get('Origin');
  if(caller&&caller!==origin)return new Response(JSON.stringify(fail('ORIGIN','Origin is not allowed.')),{status:403,headers});
  if(caller)headers['Access-Control-Allow-Origin']=origin;
  headers['Access-Control-Allow-Methods']='GET,POST,OPTIONS';headers['Access-Control-Allow-Headers']='Content-Type';
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method==='GET')return new Response(JSON.stringify({ok:true,service:'Evolution of Conflict',backend:'neon-postgres',version:1}),{headers});
  if(request.method!=='POST')return new Response(JSON.stringify(fail('METHOD','Use POST.')),{status:405,headers});
  let output;
  try{
   if(Number(request.headers.get('Content-Length'))>350000)throw new InputError('حجم درخواست نامعتبر است.','SIZE');
   // Read a bounded stream rather than allocate an unlimited request before checking its size.
   const reader=request.body?.getReader();let size=0,chunks=[];
   if(reader){while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>350000){await reader.cancel();throw new InputError('حجم درخواست نامعتبر است.','SIZE');}chunks.push(value);}}
   const body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.byteLength;}
   let p;try{p=JSON.parse(new TextDecoder().decode(body));}catch{throw new InputError('درخواست نامعتبر است.');}
   output=await dispatch(p);
  }catch(e){
   if(e instanceof InputError)output=fail(e.code,e.message);
   else if(['55P03','40001','40P01','53300','57014'].includes(e.code))output=fail('BUSY','سرور کمی شلوغه؛ دوباره تلاش می‌کنیم.',true);
   else output=fail('SERVER','سرور موقتاً در دسترس نیست.',true);
  }
  return new Response(JSON.stringify(output),{headers});
 }};
}
