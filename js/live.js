import {CONFIG} from './config.js';
import {api} from './api.js';
import {$,text,navigation} from './ui.js';
import {mountSimulation,demoPopulation} from './simulation.js';
import {DEFAULT_CONFIG} from './engine/evolution.js';
const session=new URLSearchParams(location.search).get('session')||CONFIG.defaultSession;let fetching=false,signature='',local=false;
const sim=mountSimulation({key:`live:${session}`,canCompute:CONFIG.demo});
async function refresh(){if(fetching||document.hidden||sim.busy||local)return;fetching=true;try{const result=await api('results',{sessionId:session});if(result){const next=`${result.snapshotId}:${result.seed}:${result.steps}:${JSON.stringify(result.config)}`;if(next!==signature){signature=next;$('empty-state').hidden=true;await sim.fromPublic(result);text('status','نمایش آخرین مرحلهٔ منتشرشدهٔ مدرس.');}}}catch(e){text('status',e.message);}finally{fetching=false;}}
$('refresh-public').onclick=refresh;$('demo-start').onclick=async()=>{if(!CONFIG.demo){const u=new URL(location.href);u.searchParams.set('demo','1');u.searchParams.delete('session');location.assign(u);return;}local=true;$('empty-state').hidden=true;$('demo-banner').hidden=false;await sim.create(demoPopulation(),DEFAULT_CONFIG,'classroom-1405');};
if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel('conflict.projection');channel.onmessage=async({data})=>{if(data.session===session&&!sim.busy){$('empty-state').hidden=true;await sim.restore(data.experiment);text('status','پخش زنده از اتاق فرمان همین مرورگر.');}};}
if(CONFIG.demo)$('demo-banner').hidden=false;navigation();await refresh();
async function poll(){await refresh();setTimeout(poll,18000+Math.random()*14000);}setTimeout(poll,18000+Math.random()*14000);
