import {mascot} from '../mascots.js';
import {character} from '../engine/strategies.js';
import {element} from '../ui.js';
export function arena(container,population,result,stage='score',removed=[],clones=[]){
 container.replaceChildren();const bad=new Set(removed.map(a=>a.id));
 for(const a of population){const cell=element('div',`agent ${bad.has(a.id)&&stage==='eliminate'?'leaving':''}`);cell.dataset.agent=a.id;cell.title=`${a.name} · ${character(a.strategy).name}${a.human?'':' · NPC'}`;cell.style.setProperty('--agent-color',character(a.strategy).color);cell.innerHTML=mascot(a.strategy,{npc:!a.human,state:stage==='eliminate'&&bad.has(a.id)?'eliminate':stage==='clone'&&clones.some(c=>c.id===a.id)?'clone':'idle',size:60});cell.append(element('span','agent-name',a.name),element('span','agent-score',String(result?.stats[a.id]?.score??0)));container.append(cell);}
}
export function leaderboard(container,ranking,provisional=false){const title=element('h3','',provisional?'جدول موقت · امتیاز / دور':'جدول نهایی · امتیاز کل');container.replaceChildren(title);const list=element('ol','ranking');ranking.slice(0,12).forEach(a=>{const li=element('li');const image=element('span','rank-avatar');image.innerHTML=mascot(a.strategy,{npc:!a.human,size:32});li.append(image,element('span','rank-name',a.name),element('b','',provisional?(a.rounds?a.score/a.rounds:0).toFixed(2):String(a.score)));list.append(li);});container.append(list);}
export function podium(container,winners,title){container.replaceChildren(element('h2','',title));if(!winners?.length){container.append(element('p','','هنوز قهرمانی اعلام نشده.'));return;}const row=element('div','podium-row');winners.forEach((a,i)=>{const step=element('div',`podium-step place-${i+1}`);step.innerHTML=mascot(a.strategy,{state:'victory',size:i===0?120:90});step.append(element('strong','',a.name),element('small','',`${character(a.strategy).name} · ${a.score} امتیاز`),...(a.survival!==undefined?[element('small','',`${a.survival} نسل بقا · ${a.descendants} نواده`)]:[]),element('b','podium-number',String(i+1)));row.append(step);});container.append(row);}
export async function animateTournament(container,leader,result,speed=1,onMessage=()=>{},shouldContinue=()=>true){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,totals=Object.fromEntries(result.ranking.map(a=>[a.id,{...a,score:0,rounds:0}])),matches=result.matches,batch=Math.max(1,Math.ceil(matches.length/10));
 for(const cell of container.querySelectorAll('.agent')){const score=cell.querySelector('.agent-score');if(score)score.textContent='0';}
 for(let start=0;start<matches.length;start+=batch){
  if(!shouldContinue())return;
  const group=matches.slice(start,start+batch);
  for(const m of group){totals[m.a].score+=m.sa;totals[m.b].score+=m.sb;totals[m.a].rounds+=m.rounds.length;totals[m.b].rounds+=m.rounds.length;}
  leaderboard(leader,Object.values(totals).sort((a,b)=>(b.score/(b.rounds||1))-(a.score/(a.rounds||1))),true);
  for(const cell of container.querySelectorAll('.agent')){if(totals[cell.dataset.agent])cell.querySelector('.agent-score').textContent=String(totals[cell.dataset.agent].score);}
  const sample=group[Math.floor(group.length/2)],last=sample.rounds.at(-1);onMessage(`${totals[sample.a].name} و ${totals[sample.b].name} · ${last.a} / ${last.b}${last.a==='H'&&last.b==='H'?' · این دعوا برای جفتشون گرون تموم شد!':''}`);
  const pair=[...container.children].filter(e=>e.dataset.agent===sample.a||e.dataset.agent===sample.b);if(pair.length===2){const line=document.createElementNS('http://www.w3.org/2000/svg','svg');line.classList.add('encounter-line');line.setAttribute('viewBox',`0 0 ${container.clientWidth} ${container.clientHeight}`);const path=document.createElementNS(line.namespaceURI,'path');path.setAttribute('d',`M${pair[0].offsetLeft+pair[0].offsetWidth/2},${pair[0].offsetTop+30} L${pair[1].offsetLeft+pair[1].offsetWidth/2},${pair[1].offsetTop+30}`);line.append(path);container.append(line);setTimeout(()=>line.remove(),650/speed);}
  for(const[id,score,action]of [[sample.a,sample.sa,last.a],[sample.b,sample.sb,last.b]]){const cell=[...container.children].find(e=>e.dataset.agent===id);if(cell){cell.classList.add('encounter');if(last.a==='H'&&last.b==='H')cell.querySelector('.mascot').classList.add('conflict');const f=element('span','floating-score',`${action} ${score>0?'+':''}${score}`);cell.append(f);setTimeout(()=>{cell.classList.remove('encounter');cell.querySelector('.mascot')?.classList.remove('conflict');f.remove();},reduced?0:650/speed);}}
  if(!reduced)await new Promise(r=>setTimeout(r,350/speed));
 }
 leaderboard(leader,result.ranking);
}
