import {STRATEGIES} from './strategies.js';
import {tournament} from './tournament.js';

export const ROUND_LIMIT=30;
export function playerLabel(index){let n=index+1,label='';while(n>0){n--;label=String.fromCharCode(65+n%26)+label;n=Math.floor(n/26);}return label;}
export function demoPlayers(counts){
 if(!Array.isArray(counts)||counts.length!==7||counts.some(n=>!Number.isInteger(n)||n<0))throw Error('تعداد شخصیت‌ها باید عدد صحیح و نامنفی باشد.');
 const total=counts.reduce((a,b)=>a+b,0);if(total<2||total>100)throw Error('جامعه باید بین ۲ تا ۱۰۰ عضو داشته باشد.');
 const remaining=[...counts],players=[];
 while(players.length<total)for(let i=0;i<7;i++)if(remaining[i]>0){const name=playerLabel(players.length),id=`player-${name}`;players.push({id,name,strategy:STRATEGIES[i].id,human:true,ancestor:id,rootName:name,parent:null,born:0});remaining[i]--;}
 return players;
}
export function prepareGeneration(population,{rounds=30,seed='classroom',generation=1}={}){
 if(!Number.isInteger(rounds)||rounds<1||rounds>ROUND_LIMIT)throw Error('تعداد دور باید بین ۱ تا ۳۰ باشد.');
 return {population:structuredClone(population),generation,rounds,result:tournament(population,{rounds,seed:`${seed}:generation:${generation}`})};
}
// Every pair contributes exactly one simultaneous action per global round. At frame r,
// each player has (population - 1) * r interactions: totals are directly comparable.
export function scoreAtRound(prepared,round){
 if(!Number.isInteger(round)||round<0||round>prepared.rounds)throw Error('دور نامعتبر است.');
 const stats=Object.fromEntries(prepared.population.map(p=>[p.id,{score:0,rounds:0}]));
 let attacks=0,peace=0;
 for(const m of prepared.result.matches)for(let i=0;i<round;i++){
  const r=m.rounds[i];stats[m.a].score+=r.sa;stats[m.b].score+=r.sb;stats[m.a].rounds++;stats[m.b].rounds++;
  attacks+=(r.a==='H')+(r.b==='H');peace+=(r.a==='D')+(r.b==='D');
 }
 const ties=Object.fromEntries(prepared.result.ranking.map(p=>[p.id,p.tie]));
 const ranking=prepared.population.map(p=>({...p,...stats[p.id],tie:ties[p.id]})).sort((a,b)=>b.score-a.score||a.tie-b.tie);
 const strategies=STRATEGIES.map(s=>{const group=ranking.filter(p=>p.strategy===s.id);return {id:s.id,count:group.length,meanScore:group.length?group.reduce((sum,p)=>sum+p.score,0)/group.length:null};});
 return {ranking,stats,strategies,attacks,peace,total:ranking.reduce((sum,p)=>sum+p.score,0),round};
}
export function reproduce(prepared,k,counters={}){
 if(!Number.isInteger(k)||k<1||k*2>prepared.population.length)throw Error('تعداد جایگزینی باید حداکثر نصف جمعیت باشد.');
 const ranking=prepared.result.ranking,removed=ranking.slice(-k),parents=ranking.slice(0,k),nextCounters={...counters};
 const clones=parents.map(parent=>{
  const serial=(nextCounters[parent.ancestor]||0)+1;nextCounters[parent.ancestor]=serial;
  const rootName=parent.rootName??parent.name;
  return {id:`clone-${parent.ancestor}-${serial}`,name:`${rootName}·${serial}`,rootName,strategy:parent.strategy,human:false,ancestor:parent.ancestor,parent:parent.id,parentName:parent.name,born:prepared.generation};
 });
 const gone=new Set(removed.map(p=>p.id));let replacement=0;
 const population=prepared.population.map(p=>gone.has(p.id)?clones[replacement++]:{...p});
 return {population,removed,parents,clones,counters:nextCounters};
}
export function sharedRanks(ranking){return ranking.map((p,i)=>i&&p.score===ranking[i-1].score?null:i+1).reduce((out,rank,i)=>{out.push(rank??out[i-1]);return out;},[]);}
