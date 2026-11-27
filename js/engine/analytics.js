import {STRATEGIES} from './strategies.js';
export function insights(exp,record=exp.history.at(-1)){
 if(!record)return [];const out=[],r=record.result,o=r.outcomes,total=o.hh+o.dd+o.asym;
 out.push(`در این تورنمنت ${Math.round(100*o.hh/(total||1))}٪ برخوردها به درگیری دوطرفه رسید.`);
 const leader=[...STRATEGIES].sort((a,b)=>r.strategyStats[b.id].count-r.strategyStats[a.id].count)[0];
 out.push(`${leader.name} با ${r.strategyStats[leader.id].count} عضو، پرجمعیت‌ترین شخصیت این نسل است.`);
 if(exp.history.length>1){const first=exp.history[0].result.strategyStats;const extinct=STRATEGIES.filter(s=>first[s.id].count&&!r.strategyStats[s.id].count);if(extinct.length)out.push(`${extinct.map(s=>s.name).join(' و ')} فعلاً از این جامعه ناپدید شده‌اند.`);}
 if(r.ranking.length>1&&r.ranking[0].score===r.ranking[1].score)out.push('صدر جدول مساوی است؛ ترتیبِ هم‌امتیازها با قرعهٔ بازتولیدپذیر تعیین شده.');
 out.push('این مشاهدهٔ یک اجرای محدود است؛ اثبات پایداری تکاملی نیست.');return out;
}
export function ecology(history){
 if(!history.length)return {label:'داده کافی نیست',details:[]};
 const first=history[0],last=history.at(-1),recent=history.slice(-8),signature=h=>STRATEGIES.map(s=>h.result.strategyStats[s.id].count).join(','),signatures=recent.map(signature);
 let label='الگوی روشن هنوز دیده نمی‌شود';
 if(recent.length>=6){
  const varied=new Set(signatures).size>1,neutral=recent.every(h=>{const v=STRATEGIES.map(s=>h.result.strategyStats[s.id].average).filter(v=>v!==null);return v.length>1&&Math.max(...v)-Math.min(...v)<1e-9;});
  if(varied&&neutral)label='تغییر ترکیب همراه با پرداخت‌های برابر؛ سازگار با رانش خنثی در این بازه';
  else if(new Set(signatures).size===1)label='ترکیب جمعیت در ۸ مشاهدهٔ اخیر ثابت مانده؛ همگراییِ مشاهده‌شده';
  else if(signatures.length===8&&[2,3,4].some(period=>signatures.every((v,i)=>i<period||v===signatures[i-period])))label='ترکیب جامعه در این بازه به‌صورت دوره‌ای تکرار شده؛ نوسانِ مشاهده‌شده';
 }
 const details=[],growth=STRATEGIES.map(s=>({s,n:last.result.strategyStats[s.id].count-first.result.strategyStats[s.id].count})).sort((a,b)=>b.n-a.n),reproductions=Object.fromEntries(STRATEGIES.map(s=>[s.id,0]));
 for(const h of history)for(const clone of h.clones)reproductions[clone.strategy]++;
 if(growth[0].n>0)details.push(`بیشترین رشد نسبت به شروع: ${growth[0].s.name}، ${growth[0].n} عضو بیشتر.`);
 const reproducer=STRATEGIES.slice().sort((a,b)=>reproductions[b.id]-reproductions[a.id])[0];if(reproductions[reproducer.id])details.push(`بیشترین نسخه‌های متولدشده: ${reproducer.name}، ${reproductions[reproducer.id]} کلون.`);
 for(const s of STRATEGIES)if(first.result.strategyStats[s.id].count&&!last.result.strategyStats[s.id].count){const h=history.find(h=>h.result.strategyStats[s.id].count===0);details.push(`${s.name}: ناپدیدشدن در نسل ${h.generation}.`);}
 details.push('این توصیفِ همین بازه است؛ پایداری ریاضی را اثبات نمی‌کند.');return {label,details};
}
