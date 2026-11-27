import {$,text,element} from './ui.js';
import {STRATEGIES,character} from './engine/strategies.js';
import {demoPlayers,prepareGeneration,scoreAtRound,reproduce,sharedRanks} from './engine/classroom-demo.js';
import {mascot} from './mascots.js';
import {arena} from './visualization/arena.js';
import {lineChart} from './visualization/charts.js';

const fa=n=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:1}).format(n);
let mode='match',base,settings,states,timer=null,arenaSignature='',building=false;
const state=()=>states[mode];
const defaultCounts=[8,7,7,7,7,7,7];
for(const [i,strategy] of STRATEGIES.entries()){
 const card=element('div','strategy-count');card.innerHTML=mascot(strategy.id,{size:50});
 const label=element('label','',strategy.name),input=element('input');input.type='number';input.min='0';input.max='100';input.step='1';input.required=true;input.value=String(defaultCounts[i]);input.id=`count-${strategy.id}`;label.htmlFor=input.id;
 card.append(label,input);$('strategy-counts').append(card);
}
function fresh(){const prepared=prepareGeneration(base,{...settings,generation:1});return {prepared,generation:1,round:0,views:[scoreAtRound(prepared,0)],phase:'rounds',changes:null,counters:{},history:[],populationHistory:[STRATEGIES.map(s=>base.filter(p=>p.strategy===s.id).length)]};}
function viewAt(s,round){for(let i=s.views.length;i<=round;i++)s.views.push(scoreAtRound(s.prepared,i));return s.views[round];}
function currentPopulation(s){return s.phase==='replaced'?s.changes.population:s.prepared.population;}
function nameList(players){return players.slice(0,5).map(p=>p.name).join('، ')+(players.length>5?` و ${fa(players.length-5)} نفر دیگر`:'');}
function stop(){if(timer!==null)clearTimeout(timer);timer=null;updateControls();}
function updateControls(){if(!states)return;const s=state(),complete=s.round===settings.rounds,intermission=s.phase!=='rounds';
 $('demo-play').disabled=timer!==null||complete||intermission;$('demo-pause').disabled=timer===null;$('demo-next').disabled=timer!==null||complete||intermission;$('demo-last').disabled=complete||intermission;
 $('demo-timeline').disabled=intermission;$('demo-reset').disabled=building;
}
function renderArena(s,view){
 const pop=currentPopulation(s),signature=`${mode}:${s.generation}:${s.phase}:${base.length}`;
 if(signature!==arenaSignature){arenaSignature=signature;arena($('demo-arena'),pop,{stats:view.stats});}
 const removed=new Set(s.changes?.removed.map(p=>p.id)||[]),parents=new Set(s.changes?.parents.map(p=>p.id)||[]),born=new Set(s.changes?.clones.map(p=>p.id)||[]);
 for(const cell of $('demo-arena').querySelectorAll('.agent')){
  const p=pop.find(p=>p.id===cell.dataset.agent),score=cell.querySelector('.agent-score'),next=s.phase==='replaced'?'—':String(view.stats[p.id]?.score??0),old=Number(score.textContent);
  cell.classList.toggle('vacant',s.phase==='removed'&&removed.has(p.id));cell.classList.toggle('parent-highlight',s.phase==='removed'&&parents.has(p.id));cell.classList.toggle('newborn',s.phase==='replaced'&&born.has(p.id));
  cell.querySelector('.mascot').classList.toggle('eliminate',s.phase==='removed'&&removed.has(p.id));
  cell.classList.toggle('score-up',next!=='—'&&Number(next)>old);cell.classList.toggle('score-down',next!=='—'&&Number(next)<old);score.textContent=next;
  cell.querySelector('.agent-name').dir='ltr';
  cell.title=`${p.name} · ${character(p.strategy).name}${p.human?' · بازیکن اصلی':` · جایگزین از تبار ${p.rootName} · والد ${p.parentName}`}`;
  if(!p.human&&!cell.querySelector('.lineage'))cell.append(element('span','lineage','کپی'));
 }
}
function renderRanking(s,view){
 const ranks=sharedRanks(view.ranking),removed=new Set(s.changes?.removed.map(p=>p.id)||[]),parents=new Set(s.changes?.parents.map(p=>p.id)||[]);
 const scroll=$('demo-ranking').parentElement.parentElement.scrollTop;
 $('demo-ranking').replaceChildren(...view.ranking.map((p,i)=>{
  const row=element('tr',s.phase!=='rounds'&&removed.has(p.id)?'removed-row':s.phase!=='rounds'&&parents.has(p.id)?'parent-row':'');
  const person=element('td'),who=element('span','rank-person'),icon=element('span');icon.innerHTML=mascot(p.strategy,{npc:!p.human,size:27});
  const name=element('bdi','',p.name);name.dir='ltr';who.append(icon,name);if(!p.human)who.append(element('small','','کپی'));if(s.phase!=='rounds'&&removed.has(p.id))who.append(element('small','','خارج شد'));
  person.append(who);row.append(element('td','',fa(ranks[i])),person,element('td','',fa(p.score)));return row;
 }));
 $('demo-ranking').parentElement.parentElement.scrollTop=scroll;
 text('ranking-count',`هر ${fa(view.ranking.length)} نفر`);
 text('ranking-caption',mode==='evolution'?`امتیاز کل نسل ${fa(s.generation)}${s.phase==='replaced'?' · پیش از جایگزینی':''}`:'امتیاز کل تا دور انتخاب‌شده');
}
function renderSample(s){
 $('sample-pair').replaceChildren();
 for(const cell of $('demo-arena').querySelectorAll('.encounter'))cell.classList.remove('encounter');
 $('demo-arena').querySelector('.encounter-line')?.remove();
 if(!s.round){text('sample-caption','با شروع دور اول، یک جفت را از نزدیک می‌بینی.');return;}
 const matches=s.prepared.result.matches,m=matches[(s.round*17+s.generation*3)%matches.length],r=m.rounds[s.round-1];
 const a=s.prepared.population.find(p=>p.id===m.a),b=s.prepared.population.find(p=>p.id===m.b);
 text('sample-caption',`دور ${fa(s.round)} · این فقط یکی از ${fa(matches.length)} برخورد است؛ همهٔ جفت‌ها هم‌زمان در امتیازها حساب شده‌اند.`);
 [[a,r.a,r.sa],[b,r.b,r.sb]].forEach(([p,action,score],i)=>{
  if(i)$('sample-pair').append(element('span','sample-vs','↔'));
  const person=element('div','sample-person');person.innerHTML=mascot(p.strategy,{npc:!p.human,state:r.a==='H'&&r.b==='H'?'conflict':'idle',size:44});
  const name=element('bdi','',p.name);name.dir='ltr';person.append(name,element('small','',`${action==='H'?'حمله':'صلح'} · ${score>0?'+':''}${fa(score)}`));$('sample-pair').append(person);
  if(s.phase==='rounds'){
   const cell=[...$('demo-arena').querySelectorAll('.agent')].find(e=>e.dataset.agent===p.id);
   if(cell){cell.classList.add('encounter');cell.querySelector('.floating-score')?.remove();const label=element('span','floating-score',`${score>0?'+':''}${score}`);cell.append(label);setTimeout(()=>label.remove(),600);}
  }
 });
 if(s.phase==='rounds'){
  const pair=[...$('demo-arena').querySelectorAll('.agent')].filter(e=>e.dataset.agent===a.id||e.dataset.agent===b.id);
  if(pair.length===2){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.classList.add('encounter-line');svg.setAttribute('viewBox',`0 0 ${$('demo-arena').clientWidth} ${$('demo-arena').clientHeight}`);path.setAttribute('d',`M${pair[0].offsetLeft+pair[0].offsetWidth/2},${pair[0].offsetTop+25} L${pair[1].offsetLeft+pair[1].offsetWidth/2},${pair[1].offsetTop+25}`);svg.append(path);$('demo-arena').append(svg);}
 }
}
function renderCharts(s){
 $('population-chart-card').hidden=mode!=='evolution';
 if(mode==='evolution')lineChart($('demo-population-chart'),STRATEGIES.map((strategy,i)=>({name:strategy.name,color:strategy.color,values:s.populationHistory.map(counts=>counts[i])})),{label:'تعداد هر شخصیت پس از جایگزینی؛ نقطهٔ صفر جامعهٔ اولیه است'});
 const observed=s.views.slice(0,s.round+1);
 lineChart($('demo-score-chart'),STRATEGIES.map((strategy,i)=>({name:strategy.name,color:strategy.color,values:observed.map(v=>v.strategies[i].meanScore)})),{label:'میانگین امتیاز کل هر شخصیت تا دور انتخاب‌شده'});
 text('score-chart-title',mode==='evolution'?`امتیازگیری همین نسل · نسل ${fa(s.generation)}`:'روند میانگین امتیاز کل شخصیت‌ها');
 text('score-chart-caption',mode==='evolution'?'هر نقطه یک دور است. امتیاز هر نسل از صفر شروع می‌شود؛ از نسل قبل جمع نمی‌شود.':'هر نقطه یک دور است؛ امتیاز همهٔ برخوردها از صفر جمع می‌شود.');
}
function render(){
 const s=state(),view=viewAt(s,s.round),pop=currentPopulation(s),evolving=mode==='evolution',finished=s.round===settings.rounds;
 $('match-tab').setAttribute('aria-selected',String(!evolving));$('evolution-tab').setAttribute('aria-selected',String(evolving));$('experiment-view').setAttribute('aria-labelledby',evolving?'evolution-tab':'match-tab');
 text('chapter-kicker',evolving?'بخش دوم · حذف و جایگزینی':'بخش اول · بدون حذف و جایگزینی');
 text('chapter-title',evolving?`نسل ${fa(s.generation)} · امتیاز، انتخاب، جایگزینی`:'همه با هم، تا دور آخر');
 text('chapter-description',evolving?'هر نسل یک مسابقهٔ تازه است. انتخاب فقط با امتیازهای همان نسل انجام می‌شود.':'امتیازها در هر دور جمع می‌شوند؛ هیچ‌کس از جامعه بیرون نمی‌رود.');
 text('round-number',fa(s.round));text('round-denominator',`از ${fa(settings.rounds)} دور`);
 $('evolution-rule').hidden=!evolving;$('evolution-rule').children[0].textContent=`① همه ${fa(settings.rounds)} دور بازی می‌کنند`;
 text('removal-rule',`② ${fa(settings.replacements)} کم‌امتیاز خارج می‌شوند`);text('clone-rule',`③ ${fa(settings.replacements)} برتر یک جایگزین می‌سازند`);
 const active=pop.filter(p=>s.phase!=='removed'||!s.changes.removed.some(r=>r.id===p.id));
 text('demo-population',s.phase==='removed'?`${fa(active.length)} فعال + ${fa(settings.replacements)} جای خالی`:`${fa(pop.length)} عضو`);
 text('demo-originals',`${fa(active.filter(p=>p.human).length)} بازیکن اصلی`);text('demo-copies',`${fa(active.filter(p=>!p.human).length)} جایگزین`);
 text('demo-interactions',s.phase==='replaced'?'نسل بعد از صفر شروع می‌شود':`${fa(s.round*(pop.length-1))} برخورد برای هر نفر`);
 text('arena-title',evolving?'جامعهٔ ما · نشان کوچک «کپی» یعنی جایگزین':'جامعهٔ ما · هیچ‌کس حذف نمی‌شود');text('generation-label',evolving?`نسل ${fa(s.generation)}`:'مسابقهٔ اول');
 let event,explanation;
 if(!evolving){event=finished?`${fa(settings.rounds)} دور تمام شد. هر ${fa(base.length)} بازیکن سر جایش ماند.`:s.round?`دور ${fa(s.round)} کامل شد؛ امتیازهای همهٔ ${fa(base.length)} نفر به‌روز شدند.`:'پخش را بزن یا دورها را یکی‌یکی جلو ببر.';explanation=finished?'حالا می‌توانی با همین جامعه وارد بخش تکامل شوی. این نتیجه هیچ‌کس را حذف نکرده است.':'در این بخش فقط امتیاز جمع می‌کنیم؛ جمعیت ثابت می‌ماند.';}
 else if(s.phase==='removed'){event=`خارج شدند: ${nameList(s.changes.removed)}. جای آن‌ها را در جامعه می‌بینی.`;explanation=`${fa(settings.replacements)} عضو کم‌امتیاز خارج شدند. از هرکدام از ${fa(settings.replacements)} نفر برتر، یک جایگزین با همان شخصیت وارد می‌شود.`;}
 else if(s.phase==='replaced'){event=`${nameList(s.changes.clones)} وارد شدند؛ جمعیت دوباره ${fa(base.length)} نفر شد.`;explanation=`جایگزین‌ها فقط شخصیت را به ارث می‌برند، نه امتیاز را. در نسل ${fa(s.generation+1)} امتیاز همه دوباره صفر می‌شود.`;}
 else{event=finished?`امتیازگیری نسل ${fa(s.generation)} تمام شد؛ هنوز کسی حذف نشده است.`:s.round?`نسل ${fa(s.generation)}، دور ${fa(s.round)}؛ همه با امتیازهای همین نسل رقابت می‌کنند.`:`نسل ${fa(s.generation)} از امتیاز صفر شروع می‌شود.`;explanation=finished?`دکمه را بزن تا ${fa(settings.replacements)} کم‌امتیاز این نسل خارج شوند. ترتیب انتخاب در تساوی با قرعهٔ بذر ثابت مشخص می‌شود.`:`اول ${fa(settings.rounds)} دور را کامل می‌کنیم؛ بعد نوبت حذف و جایگزینی است.`;}
 text('demo-event',event);text('next-explanation',explanation);
 $('demo-action').hidden=!finished;text('demo-action',!evolving?'برو به بخش تکامل ←':s.phase==='rounds'?`${fa(settings.replacements)} کم‌امتیاز را خارج کن ←`:s.phase==='removed'?`${fa(settings.replacements)} جایگزین را وارد کن ←`:`نسل ${fa(s.generation+1)} را از صفر شروع کن ←`);
 $('demo-timeline').max=String(settings.rounds);$('demo-timeline').value=String(s.round);text('timeline-caption',`دور ${fa(s.round)}`);
 renderArena(s,view);renderRanking(s,view);renderSample(s);renderCharts(s);updateControls();
 $('demo-outcome').hidden=evolving||!finished;if(!evolving&&finished){const top=view.ranking[0],equal=view.ranking.filter(p=>p.score===top.score);text('outcome-description',equal.length===1?`${top.name} با ${fa(top.score)} امتیاز در صدر است. فاصلهٔ بیشترین و کمترین امتیاز ${fa(top.score-view.ranking.at(-1).score)} است.`:`${fa(equal.length)} بازیکن با ${fa(top.score)} امتیاز مشترکاً در صدرند؛ همهٔ رتبه‌ها در جدول آمده‌اند.`);}
 $('generation-log').hidden=!evolving||!s.history.length;
 $('generation-records').replaceChildren(...s.history.slice().reverse().map(h=>{const row=element('div','generation-record');row.append(element('strong','',`نسل ${fa(h.generation)} · ${fa(h.rounds)} دور کامل`),element('p','',`خارج شدند: ${h.removed.map(p=>p.name).join('، ')}`));const births=element('small');for(const [i,p]of h.clones.entries()){if(i)births.append(document.createTextNode(' · '));births.append(element('bdi','',`${p.name} ← ${p.parentName}`));}row.append(births);return row;}));
}
function chooseMode(next){stop();mode=next;arenaSignature='';text('demo-status','');render();}
function advanceRound(){const s=state();if(s.phase!=='rounds'||s.round>=settings.rounds)return;s.round++;viewAt(s,s.round);render();}
function play(){if(timer!==null||state().round>=settings.rounds||state().phase!=='rounds')return;const tick=()=>{timer=null;advanceRound();if(state().round<settings.rounds){timer=setTimeout(tick,560/Number($('demo-speed').value));}updateControls();};timer=setTimeout(tick,0);updateControls();}
function rebuild(){
 stop();const counts=STRATEGIES.map(s=>Number($(`count-${s.id}`).value)),players=demoPlayers(counts),rounds=Number($('demo-rounds').value),requested=Number($('demo-replacements').value);
 if(!Number.isInteger(rounds)||rounds<1||rounds>30)throw Error('تعداد دور باید بین ۱ تا ۳۰ باشد.');
 if(!Number.isInteger(requested)||requested<1)throw Error('حداقل یک جایگزینی انتخاب کن.');
 const replacements=Math.min(requested,Math.floor(players.length/2)),seed=$('demo-seed').value.trim();if(!seed)throw Error('یک بذر بازی وارد کن.');
 base=players;settings={rounds,replacements,seed};states={match:fresh(),evolution:fresh()};arenaSignature='';$('demo-replacements').max=String(Math.floor(base.length/2));$('demo-replacements').value=String(replacements);text('setup-summary',`${fa(base.length)} بازیکن · ${fa(rounds)} دور`);$('builder').open=false;text('demo-status',replacements!==requested?`برای این جمعیت، جایگزینی روی ${fa(replacements)} نفر تنظیم شد.`:'');render();
}
$('builder-form').onsubmit=e=>{e.preventDefault();try{rebuild();}catch(error){text('demo-status',error.message);}};
$('match-tab').onclick=()=>chooseMode('match');$('evolution-tab').onclick=()=>chooseMode('evolution');
$('demo-play').onclick=play;$('demo-pause').onclick=stop;$('demo-next').onclick=advanceRound;
$('demo-last').onclick=()=>{stop();const s=state();if(s.phase!=='rounds')return;s.round=settings.rounds;render();};
$('demo-timeline').oninput=()=>{stop();state().round=Number($('demo-timeline').value);render();};
$('demo-reset').onclick=()=>{stop();states[mode]=fresh();arenaSignature='';render();};
$('demo-action').onclick=()=>{
 stop();if(mode==='match'){chooseMode('evolution');return;}const s=state();if(s.round!==settings.rounds)return;
 if(s.phase==='rounds'){s.changes=reproduce(s.prepared,settings.replacements,s.counters);s.phase='removed';}
 else if(s.phase==='removed'){
  s.phase='replaced';s.counters=s.changes.counters;s.history.push({generation:s.generation,rounds:settings.rounds,removed:s.changes.removed,clones:s.changes.clones});
  s.populationHistory.push(STRATEGIES.map(strategy=>s.changes.population.filter(p=>p.strategy===strategy.id).length));
 }else{s.generation++;s.prepared=prepareGeneration(s.changes.population,{...settings,generation:s.generation});s.phase='rounds';s.round=0;s.views=[scoreAtRound(s.prepared,0)];s.changes=null;}
 render();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
rebuild();
