import {CONFIG} from './config.js';
import {uuid} from './identity.js';
export class ApiError extends Error {constructor(message,code,retryable=false){super(message);this.code=code;this.retryable=retryable;}}
export const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function api(action,payload={},options={}){
 if(CONFIG.demo)return demo(action,payload);
 if(!CONFIG.apiUrl)throw new ApiError('نشانی سرور تنظیم نشده.','CONFIG');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),options.timeout??16000);
 try{
  const res=await fetch(CONFIG.apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,...payload}),redirect:'follow',signal:controller.signal});
  if(!res.ok)throw new ApiError('سرور موقتاً در دسترس نیست.','HTTP',res.status===429||res.status>=500);
  const data=await res.json();if(!data.ok)throw new ApiError(data.message||data.code,data.code,data.retryable);return data.data;
 }catch(e){if(e instanceof ApiError)throw e;throw new ApiError('ارتباط برقرار نشد؛ انتخابت محفوظ است.','NETWORK',true);}finally{clearTimeout(timer);}
}
export async function reliable(action,payload,onStatus=()=>{},attempts=12,options={}){
 const now=options.now||Date.now,wait=options.wait||delay,random=options.random||Math.random;
 const startedAt=options.startedAt??now(),deadline=startedAt+(options.budgetMs??90000);
 const exhausted=()=>new ApiError('مهلت تلاش خودکار تمام شد؛ انتخابت محفوظ است.','RETRY_EXHAUSTED',true);
 if(now()>=deadline)throw exhausted();
 await wait(Math.min(random()*5000,Math.max(0,deadline-now())));
 for(let i=0;i<attempts;i++){
  const remaining=deadline-now();if(remaining<=0)throw exhausted();
  try{return await api(action,payload,{timeout:Math.min(16000,remaining)});}
  catch(e){if(!e.retryable)throw e;if(i===attempts-1||now()>=deadline)throw exhausted();onStatus('سرور کمی شلوغه؛ دوباره تلاش می‌کنیم.');await wait(Math.min(Math.min(12000,650*2**i)*(.5+random()),Math.max(0,deadline-now())));}
 }
 throw exhausted();
}
const DEMO_KEY='conflict.demo.db';
function readDemo(){return JSON.parse(localStorage.getItem(DEMO_KEY)||'null')||{sessions:{demo:{id:'demo',name:'جامعهٔ آزمایشی',status:'open',participants:[],testOnly:true}},results:{}};}
function demo(action,p){
 const db=readDemo(),s=db.sessions[p.sessionId||'demo'];let result;
 const requireAdmin=()=>{if(p.token!=='demo-local')throw new ApiError('ورود مدرس لازم است.','UNAUTHORIZED');};
 switch(action){
 case 'login':result={token:'demo-local',expiresAt:Date.now()+3600000};break;
 case 'session':result=s?{id:s.id,name:s.name,status:s.status}:null;break;
 case 'createSession':requireAdmin();{const id=uuid();db.sessions[id]={id,name:p.name,status:'open',participants:[],testOnly:!!p.testOnly};result=db.sessions[id];}break;
 case 'register':{
  if(!s)throw new ApiError('جلسه پیدا نشد.','SESSION');const old=s.participants.find(a=>a.browserId===p.browserId||a.key===p.key);if(old){if(old.browserId!==p.browserId)throw new ApiError('درخواست نامعتبر.','CONFLICT');result=old;break;}
  if(s.status!=='open')throw new ApiError('ثبت‌نام بسته شده است.','LOCKED');
  result={id:uuid(),name:p.name,strategy:p.strategy,receipt:uuid(),browserId:p.browserId,key:p.key,fullName:p.fullName,studentId:p.studentId,registeredAt:new Date().toISOString()};s.participants.push(result);break;}
 case 'recover':result=s?.participants.find(a=>a.browserId===p.browserId)||null;break;
 case 'participants':requireAdmin();result=s;break;
 case 'remove':requireAdmin();if(s.status!=='open')throw new ApiError('لابی بسته است.','LOCKED');s.participants=s.participants.filter(a=>a.id!==p.participantId);result=true;break;
 case 'reopen':requireAdmin();if(s.started)throw new ApiError('بازی شروع شده است.','STARTED');s.status='open';s.snapshot=null;result=s;break;
 case 'lock':requireAdmin();s.status='locked';s.snapshot ||= {id:uuid(),participants:s.participants.map(({id,name,strategy})=>({id,name,strategy}))};result=s.snapshot;break;
 case 'publish':requireAdmin();s.started=true;db.results[s.id]=p.result;result=true;break;
 case 'results':result=db.results[p.sessionId]||null;break;
 default:throw new ApiError('عملیات ناشناخته.','ACTION');
 }
 localStorage.setItem(DEMO_KEY,JSON.stringify(db));return Promise.resolve(structuredClone(result));
}
