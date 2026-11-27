import {createInterface} from 'node:readline';
import {spawnSync} from 'node:child_process';
if(process.stdin.isTTY)spawnSync('stty',['-echo'],{stdio:'inherit'});
console.log('Ready for load-test JSON on stdin (input is hidden).');
const rl=createInterface({input:process.stdin,terminal:false});let input;
for await(const line of rl){input=line;break;}rl.close();
if(process.stdin.isTTY)spawnSync('stty',['echo'],{stdio:'inherit'});
try{const p=JSON.parse(input);input='';process.env.API_URL=p.apiUrl;process.env.ADMIN_SECRET=p.adminSecret;process.env.SCENARIO=p.scenario;await import('../scripts/load-test.js');}
catch{console.error('Load test did not complete. Credentials were not logged.');process.exitCode=1;}
