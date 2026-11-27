import {tournament} from './tournament.js';
import {DEFAULT_PAYOFF} from './payoff.js';
export const DEFAULT_CONFIG={rounds:10,error:0,payoffs:DEFAULT_PAYOFF,eliminations:5,warmups:2,maxGenerations:40,humanThreshold:10};
export function validateConfig(c,n){if(!Number.isInteger(c.rounds)||c.rounds<1||c.rounds>100)throw Error('تعداد دور باید ۱ تا ۱۰۰ باشد.');if(c.error<0||c.error>1)throw Error('احتمال خطا نامعتبر است.');if(!Number.isInteger(c.eliminations)||c.eliminations<1||c.eliminations*2>n)throw Error('تعداد حذف باید حداکثر نصف جمعیت باشد.');if(c.warmups<1||c.maxGenerations<1)throw Error('تنظیمات نسل نامعتبر است.');}
export function createExperiment(participants,config={},seed='classroom'){
 const c={...DEFAULT_CONFIG,...config,payoffs:{...DEFAULT_PAYOFF,...config.payoffs}};validateConfig(c,participants.length);
 if(new Set(participants.map(p=>p.id)).size!==participants.length)throw Error('Duplicate agent IDs');
 return {version:1,seed,config:c,initial:participants.map(p=>({id:p.id,name:p.name,strategy:p.strategy,human:true,ancestor:p.id,parent:null,born:0})),history:[],eliminated:[],champions:null,championshipAt:null};
}
export function advance(exp){
 const index=exp.history.length,previous=exp.history.at(-1),population=structuredClone(previous?.nextPopulation??exp.initial),generation=previous?.nextGeneration??0;
 const result=tournament(population,{...exp.config,seed:`${exp.seed}:tournament:${index}`});
 const isFinal=!exp.champions&&index>=exp.config.warmups&&(population.filter(a=>a.human).length<=exp.config.humanThreshold||generation>=exp.config.maxGenerations);
 if(isFinal){exp.champions=result.ranking.filter(a=>a.human).slice(0,5);exp.championshipAt=index;}
 const evolve=index>=exp.config.warmups-1&&!isFinal,k=exp.config.eliminations;
 const removed=evolve?result.ranking.slice(-k):[],parents=evolve?result.ranking.slice(0,k):[];
 const clones=parents.map((a,i)=>({id:`npc-${index}-${i}`,name:`${exp.initial.find(p=>p.id===a.ancestor)?.name??a.name}·${index*k+i+1}`,strategy:a.strategy,human:false,parent:a.id,ancestor:a.ancestor,born:generation+1}));
 const removedIds=new Set(removed.map(a=>a.id));
 const nextPopulation=[...population.filter(a=>!removedIds.has(a.id)),...clones];
 for(const a of removed.filter(a=>a.human))exp.eliminated.push({...a,eliminationGeneration:generation+1});
 const record={index,generation,population,result,removed,clones,nextPopulation,nextGeneration:generation+(evolve?1:0),isFinal};
 exp.history.push(record);
 // Next tournament uses the population produced by this record.
 record.generation=generation;record.nextPopulation=nextPopulation;
 return record;
}
export const next=advance;
export function exportExperiment(exp){return JSON.stringify(exp);}
export function replay(saved){const exp=createExperiment(saved.initial,saved.config,saved.seed);for(let i=0;i<saved.history.length;i++)next(exp);return exp;}
