import {rng} from './rng.js';
import {move,STRATEGIES} from './strategies.js';
import {payoff,DEFAULT_PAYOFF} from './payoff.js';
export function encounter(a,b,{rounds=10,error=0,payoffs=DEFAULT_PAYOFF,seed='class'}={}){
 const random=rng(seed),history=[];let own=null,other=null,ga=false,gb=false;
 for(let r=0;r<rounds;r++){
  let x=move(a,own,other,ga,random),y=move(b,other,own,gb,random);
  if(random()<error)x=x==='H'?'D':'H';if(random()<error)y=y==='H'?'D':'H';
  history.push({a:x,b:y,sa:payoff(x,y,payoffs),sb:payoff(y,x,payoffs)});
  ga ||= y==='H';gb ||= x==='H';own=x;other=y;
 }return history;
}
export function tournament(agents,config={}){
 const stats=Object.fromEntries(agents.map(a=>[a.id,{score:0,rounds:0,H:0,D:0}])),matchups=Object.fromEntries(STRATEGIES.map(s=>[s.id,Object.fromEntries(STRATEGIES.map(t=>[t.id,{score:0,rounds:0}]))]));
 const outcomes={hh:0,dd:0,asym:0,alternating:0,transitions:0},matches=[];
 for(let i=0;i<agents.length;i++)for(let j=i+1;j<agents.length;j++){
  const a=agents[i],b=agents[j],rounds=encounter(a.strategy,b.strategy,{...config,seed:`${config.seed}:${a.id}:${b.id}`});let sa=0,sb=0;
  rounds.forEach((r,k)=>{sa+=r.sa;sb+=r.sb;stats[a.id][r.a]++;stats[b.id][r.b]++;outcomes[r.a===r.b?(r.a==='H'?'hh':'dd'):'asym']++;
   if(k){outcomes.transitions++;const prev=rounds[k-1];if(r.a!==r.b&&prev.a!==prev.b&&r.a!==prev.a)outcomes.alternating++;}
  });
  for(const [x,y,s] of [[a,b,sa],[b,a,sb]]){stats[x.id].score+=s;stats[x.id].rounds+=rounds.length;matchups[x.strategy][y.strategy].score+=s;matchups[x.strategy][y.strategy].rounds+=rounds.length;}
  matches.push({a:a.id,b:b.id,sa,sb,rounds});
 }
 const tie=rng(`${config.seed}:ties`),keys=Object.fromEntries(agents.map(a=>[a.id,tie()]));
 const ranking=agents.map(a=>({...a,...stats[a.id],tie:keys[a.id]})).sort((a,b)=>b.score-a.score||a.tie-b.tie);
 const strategyStats=Object.fromEntries(STRATEGIES.map(s=>{const entries=ranking.filter(a=>a.strategy===s.id);const r=entries.reduce((n,a)=>n+a.rounds,0);return[s.id,{count:entries.length,average:r?entries.reduce((n,a)=>n+a.score,0)/r:null}];}));
 const total=Object.values(stats).reduce((n,a)=>n+a.rounds,0);
 return {ranking,stats,matchups,outcomes,strategyStats,matches,welfare:total?ranking.reduce((n,a)=>n+a.score,0)/total:0};
}
