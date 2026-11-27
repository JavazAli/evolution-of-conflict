import {STRATEGIES,character} from './engine/strategies.js';
import {CONFIG} from './config.js';
import {mascot} from './mascots.js';
import {api,reliable} from './api.js';
import {uuid,browserId,validateIdentity,normalizeDigits} from './identity.js';
import {$,text,element,sessionId,navigation} from './ui.js';
const session= new URLSearchParams(location.search).get('session')||CONFIG.defaultSession;
const storageKey=`conflict.registration.${session}`,browser=browserId();let busy=false;
const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel(`conflict.${session}`):null;
const read=()=>JSON.parse(localStorage.getItem(storageKey)||'null');
const write=value=>{localStorage.setItem(storageKey,JSON.stringify(value));channel?.postMessage('changed');};
for(const s of STRATEGIES){const label=element('label','character-card');label.innerHTML=`<input type="radio" name="strategy" value="${s.id}" required>${mascot(s.id)}<strong>${s.name}</strong><span class="english" dir="ltr">${s.english}</span>`;label.title=s.rule;$('characters').append(label);label.querySelector('input').addEventListener('change',()=>text('selected-rule',`${s.quote} — ${s.rule}`));}
$('student-id').addEventListener('input',e=>{e.target.value=normalizeDigits(e.target.value).replace(/\D/g,'').slice(0,9);});
function waiting(receipt){const s=character(receipt.strategy);$('registration').hidden=true;$('waiting').hidden=false;$('waiting-avatar').innerHTML=mascot(s.id,{size:190});text('waiting-title',`${receipt.name}، تو با شخصیت ${s.name} وارد بازی شدی!`);text('receipt',`رسید ثبت: ${receipt.receipt}`);}
function apply(){const state=read();if(state?.receipt)waiting(state.receipt);else if(!busy){$('waiting').hidden=true;$('registration').hidden=false;}}
window.addEventListener('storage',e=>{if(e.key===storageKey)apply();});if(channel)channel.onmessage=apply;
async function send(pending,manual=false){if(busy)return;if(manual||!pending.retryStartedAt){pending.retryStartedAt=Date.now();write({pending});}busy=true;$('submit').disabled=true;$('retry').hidden=true;text('status','در حال ثبت انتخاب...');
 try{const receipt=await reliable('register',pending,m=>text('status',m),12,{startedAt:pending.retryStartedAt,budgetMs:90000});write({receipt});waiting(receipt);}
 catch(e){if(e.code==='RESET'||e.code==='VALIDATION'){localStorage.removeItem(storageKey);channel?.postMessage('changed');}text('status',e.message+(e.retryable?' ثبت انتخاب هنوز تأیید نشده؛ لطفاً دوباره تلاش کن.':''));$('retry').hidden=!e.retryable;}
 finally{busy=false;$('submit').disabled=false;}
}
$('choice-form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;let state=read();if(state?.receipt){waiting(state.receipt);return;}
 try{if(!state?.pending){const strategy=new FormData(e.target).get('strategy');const p=validateIdentity({fullName:$('full-name').value.trim(),studentId:$('student-id').value,name:$('nickname').value.trim(),strategy});state={pending:{...p,browserId:browser,key:uuid(),sessionId:session}};write(state);}await send(state.pending,true);}catch(e){text('status',e.message);}
});
$('retry').addEventListener('click',()=>{const state=read();if(state?.pending)send(state.pending,true);});
async function recover(manual=false){try{const receipt=await reliable('recover',{sessionId:session,browserId:browser},()=>{},3);if(receipt){write({receipt});waiting(receipt);}else if(manual||read()?.receipt){localStorage.removeItem(storageKey);$('waiting').hidden=true;$('registration').hidden=false;channel?.postMessage('changed');text('status','ثبت‌نامت بازنشانی شده؛ دوباره انتخاب کن.');}else if(read()?.pending)await send(read().pending);}catch(e){if(!read()?.receipt){text('status',e.message);$('retry').hidden=!read()?.pending;}}}
$('check-reset').addEventListener('click',()=>recover(true));
if(CONFIG.demo)$('demo-banner').hidden=false;
navigation();apply();
api('session',{sessionId:session}).then(s=>{if(s)text('session-name',s.name+(s.status==='open'?' · درِ جامعه بازه':' · ثبت‌نام بسته شده'));else text('status','جلسه پیدا نشد.');}).catch(e=>text('status',e.message));
recover();
