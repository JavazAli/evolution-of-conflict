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
