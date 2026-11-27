// Read deployment credentials from a single hidden stdin JSON line, not files or argv.
import {createInterface} from 'node:readline';
import {spawnSync} from 'node:child_process';
import {buildFunctionBundle} from '@neon/config-runtime/v1';
const project='ancient-dawn-41338903',branch='br-quiet-cell-bes3ggj8',slug='classroom';
const base=`https://console.neon.tech/api/v2/projects/${project}/branches/${branch}/functions/${slug}`;
if(process.stdin.isTTY)spawnSync('stty',['-echo'],{stdio:'inherit'});
console.log('Ready for deployment JSON on stdin (input is hidden).');
const rl=createInterface({input:process.stdin,terminal:false});
let input;for await(const line of rl){input=line;break;}rl.close();
if(process.stdin.isTTY)spawnSync('stty',['echo'],{stdio:'inherit'});
try{
 const c=JSON.parse(input);input='';
 if(typeof c.apiKey!=='string'||!c.apiKey||typeof c.adminSecret!=='string'||c.adminSecret.length<20||typeof c.signingSecret!=='string'||c.signingSecret.length<32||typeof c.hashPepper!=='string'||c.hashPepper.length<32)throw Error('Invalid secure input');
 const zip=await buildFunctionBundle({slug,name:'Evolution of Conflict API',source:new URL('./functions.js',import.meta.url).pathname,env:{},runtime:'nodejs24',bundler:'esbuild'});
 const form=new FormData();form.set('zip',new Blob([zip],{type:'application/zip'}),'function.zip');form.set('runtime','nodejs24');
 form.set('environment',JSON.stringify({ADMIN_SECRET:c.adminSecret,SIGNING_SECRET:c.signingSecret,HASH_PEPPER:c.hashPepper,PUBLIC_ORIGIN:'https://javazali.github.io'}));
 const headers={Authorization:`Bearer ${c.apiKey}`};
 const res=await fetch(base+'/deployments',{method:'POST',headers,body:form});
 if(!res.ok){console.error('Deployment request rejected. HTTP',res.status);process.exitCode=1;}
 else{
  console.log('Function upload accepted.');let state='pending';
  for(let attempt=0;attempt<36;attempt++){
   const check=await fetch(base,{headers});if(!check.ok){console.error('Deployment status unavailable. HTTP',check.status);process.exitCode=1;break;}
   const data=await check.json(),fn=data.function??data;
   const deployment=fn.current_deployment??fn.latest_deployment??fn.deployment??data.deployment;
   state=deployment?.status??fn.status??'pending';
   // Print only a bounded public status and URL, never the environment map.
   console.log(JSON.stringify({status:state,url:fn.invocation_url??null}));
   if(state==='completed'||state==='ready'||state==='active')break;
   if(state==='failed'){process.exitCode=1;break;}
   await new Promise(resolve=>setTimeout(resolve,4000));
  }
  if(!['completed','ready','active'].includes(state))process.exitCode=1;
 }
}catch{console.error('Deployment did not complete. Credentials and private data were not logged.');process.exitCode=1;}
