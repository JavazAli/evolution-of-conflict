import {$,text,element,saveFile,csv} from './ui.js';
import {mascot} from './mascots.js';
import {STRATEGIES,character} from './engine/strategies.js';
import {insights,ecology} from './engine/analytics.js';
import {arena,leaderboard,podium,animateTournament} from './visualization/arena.js';
import {charts} from './visualization/charts.js';
import {saveCheckpoint} from './checkpoints.js';
export const demoPopulation=(n=50,hawkCount=null)=>Array.from({length:n},(_,i)=>({id:`student-${i+1}`,name:['پسته','دارچین','نخودچی','فندق','زعفرون','بادوم','سنجد'][i%7]+' '+(i+1),strategy:hawkCount===null?STRATEGIES[i%7].id:i<hawkCount?'hawk':'dove'}));
export function compact(exp,snapshotId){return {version:1,snapshotId,seed:exp.seed,config:exp.config,initial:exp.initial,steps:exp.history.length,champions:exp.champions,history:exp.history.map(h=>({index:h.index,generation:h.generation,counts:STRATEGIES.map(s=>h.result.strategyStats[s.id].count),humans:h.population.filter(a=>a.human).length,welfare:h.result.welfare,outcomes:h.result.outcomes,averages:STRATEGIES.map(s=>h.result.strategyStats[s.id].average)}))};}
export function mountSimulation({key,onChange=()=>{},canCompute=true}){
 const worker=new Worker(new URL('./engine/worker.js',import.meta.url),{type:'module'});let experiment=null,index=0,stage='score',working=false,playing=false,animating=false,requestResolve=null;
 const speed=()=>Number($('speed').value);
 worker.onmessage=async({data})=>{if(!data.ok){working=false;text('status',data.message);requestResolve?.(null);requestResolve=null;return;}experiment=data.experiment;index=Math.max(0,experiment.history.length-1);stage='score';$('simulation').hidden=false;render();try{await saveCheckpoint(typeof key==='function'?key():key,experiment);}catch(e){text('status','ذخیرهٔ محلی انجام نشد؛ فایل JSON بگیر.');}onChange(experiment);working=false;requestResolve?.(experiment);requestResolve=null;};
 const request=data=>new Promise(resolve=>{if(working){resolve(null);return;}working=true;requestResolve=resolve;worker.postMessage(data);});
 function render(){if(!experiment)return;const h=experiment.history[index];if(!h)return;
  const pop=stage==='clone'?h.nextPopulation:h.population;
  arena($('arena'),pop,h.result,stage,h.removed,h.clones);leaderboard($('leaderboard'),h.result.ranking);
  text('generation',`نسل ${h.generation}`);text('phase',h.isFinal?'فینال انسانی':stage==='eliminate'?'خداحافظیِ باشکوه':stage==='clone'?'نسل جدید':h.index<experiment.config.warmups?'گرم‌کردن':'امتیازگیری');
  text('population-count',`${pop.length} عضو`);text('human-count',`${pop.filter(a=>a.human).length} دانشجو · ${pop.filter(a=>!a.human).length} NPC`);text('seed-label',`SEED / ${experiment.seed}`);
  text('event',stage==='eliminate'?`${h.removed.length} عضو چمدون‌هاشون رو بستن…`:stage==='clone'?`${h.clones.length} نسخهٔ تازه وارد جامعه شدن!`:'امتیازها واقعی‌اند؛ آینده هنوز معلوم نیست.');
  $('history').max=String(experiment.history.length-1);$('history').value=String(index);text('history-label',`تورنمنت ${index+1}`);
  $('insights').replaceChildren(...insights(experiment,h).map(s=>element('p','insight',s)));
  charts(document,experiment.history,index);
  const observed=ecology(experiment.history.slice(0,index+1));$('ecology-summary').replaceChildren(element('strong','',observed.label),...observed.details.map(v=>element('p','',v)));
  if(experiment.champions&&index>=experiment.championshipAt){$('podium').hidden=false;podium($('podium'),experiment.champions.map(a=>({...a,survival:experiment.history[experiment.championshipAt].generation,descendants:experiment.history.slice(0,experiment.championshipAt+1).reduce((n,h)=>n+h.clones.filter(c=>c.ancestor===a.id).length,0)})),'قهرمان‌های انسانیِ این جامعه');}else if(index===0){$('podium').hidden=false;podium($('podium'),h.result.ranking.filter(a=>a.human).slice(0,3),'صدرنشین‌های تورنمنت اول · هنوز حذفی نداریم');}else $('podium').hidden=true;
  for(const id of ['encounter-a','encounter-b']){const select=$(id),old=select.value;select.replaceChildren(...h.population.map(a=>{const o=element('option','',a.name);o.value=a.id;return o;}));if(h.population.some(a=>a.id===old))select.value=old;}
  if($('encounter-a').value===$('encounter-b').value&&h.population.length>1)$('encounter-b').selectedIndex=1;
  const initial=experiment.history[0].result.ranking,surviving=new Set(h.nextPopulation.map(a=>a.id));
  $('survival').replaceChildren(...experiment.initial.map(a=>{const gone=experiment.eliminated.find(e=>e.id===a.id),goneVisible=gone&&gone.eliminationGeneration<=h.nextGeneration&&!surviving.has(a.id),tr=element('tr');[a.name,character(a.strategy).name,initial.findIndex(s=>s.id===a.id)+1,goneVisible?gone.eliminationGeneration:'هنوز در بازی',goneVisible?gone.eliminationGeneration:h.nextGeneration,h.nextPopulation.filter(c=>!c.human&&c.ancestor===a.id).length,experiment.champions&&index>=experiment.championshipAt?(experiment.champions.findIndex(c=>c.id===a.id)+1||'—'):'—'].forEach(v=>tr.append(element('td','',String(v))));return tr;}));
 }
 async function step(){if(working||animating||!experiment)return;if(index<experiment.history.length-1){index++;stage='score';render();return;}if(!canCompute){text('status','به آخرین نتیجهٔ منتشرشده رسیدی.');playing=false;return;}await request({action:'next'});}
 async function play(){
  if(!experiment?.history.length)return;playing=true;
  while(playing){
   const h=experiment.history[index];
   if(stage==='score'){animating=true;await animateTournament($('arena'),$('leaderboard'),h.result,speed(),m=>text('event',m),()=>playing);animating=false;if(!playing)break;if(h.isFinal){playing=false;render();break;}if(!h.removed.length){stage='score';await step();continue;}stage='eliminate';render();beep();await new Promise(r=>setTimeout(r,1000/speed()));}
   if(!playing)break;
   if(stage==='eliminate'){stage='clone';render();beep();await new Promise(r=>setTimeout(r,1000/speed()));}
   if(!playing)break;
   if(h.isFinal){playing=false;break;}
   stage='score';await step();await new Promise(r=>setTimeout(r,400/speed()));
  }
 }
 $('next').onclick=step;$('previous').onclick=()=>{playing=false;index=Math.max(0,index-1);stage='score';render();};$('history').oninput=()=>{playing=false;index=Number($('history').value);stage='score';render();};$('play').onclick=()=>{if(!playing)play();};$('pause').onclick=()=>playing=false;
 $('jump').onclick=async()=>{playing=false;for(let i=0;i<5;i++){await step();if(experiment?.history.at(-1)?.isFinal)break;}};
 $('stage').onclick=async()=>{if(!experiment||working||animating)return;const h=experiment.history[index];if(stage==='score'){animating=true;await animateTournament($('arena'),$('leaderboard'),h.result,speed(),m=>text('event',m));animating=false;stage='eliminate';}else if(stage==='eliminate')stage='clone';else{stage='score';await step();}render();beep();};
 $('names').onchange=()=>document.body.classList.toggle('no-names',!$('names').checked);
 $('restart').onclick=async()=>{if(!experiment)return;playing=false;await request({action:'create',participants:experiment.initial,config:experiment.config,seed:experiment.seed});await request({action:'next'});};
 $('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(e=>text('status',e.message));
 function beep(){if(!$('sound').checked)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;const ctx=new Audio(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.type='square';osc.frequency.value=260;gain.gain.value=.025;osc.start();osc.stop(ctx.currentTime+.09);osc.onended=()=>ctx.close();}
 $('show-encounter').onclick=()=>{const h=experiment?.history[index];if(!h)return;const a=$('encounter-a').value,b=$('encounter-b').value,m=h.result.matches.find(m=>m.a===a&&m.b===b||m.a===b&&m.b===a);if(!m){$('encounter-view').replaceChildren(element('p','','هر شخصیت با خودش بازی نمی‌کند.'));return;}$('encounter-view').replaceChildren(...m.rounds.map((r,i)=>{const flip=m.a!==a,box=element('div','round-box');box.append(element('small','',`دور ${i+1}`),element('div','',flip?`${r.b} / ${r.a}`:`${r.a} / ${r.b}`),element('b','',flip?`${r.sb} : ${r.sa}`:`${r.sa} : ${r.sb}`));return box;}));};
 $('export-json').onclick=()=>experiment&&saveFile('conflict-experiment.json',JSON.stringify(experiment));
 $('export-csv').onclick=()=>{if(!experiment)return;const h=experiment.history[index];saveFile('conflict-leaderboard.csv',csv([['nickname','strategy','human','score','rounds','generation','parent','ancestor'],...h.result.ranking.map(a=>[a.name,a.strategy,a.human,a.score,a.rounds,h.generation,a.parent,a.ancestor])]),'text/csv;charset=utf-8');};
 $('export-charts').onclick=()=>experiment&&saveFile('conflict-chart-data.json',JSON.stringify(compact(experiment,'local').history));
 $('import-json').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>50000000)throw Error('فایل بیش از حد بزرگ است.');const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.initial)||!Array.isArray(data.history)||data.initial.length>100||data.history.length>250)throw Error('فایل آزمایش معتبر نیست.');await request({action:'import',experiment:data});}catch(e){text('status',e.message);}};
 return {get experiment(){return experiment;},get busy(){return working;},async create(participants,config,seed){await request({action:'create',participants,config,seed});return request({action:'next'});},async restore(exp){return request({action:'restore',experiment:exp});},async fromPublic(data){await request({action:'create',participants:data.initial,config:data.config,seed:data.seed});for(let i=0;i<data.steps;i++)await request({action:'next'});},destroy(){playing=false;worker.terminate();}};
}
