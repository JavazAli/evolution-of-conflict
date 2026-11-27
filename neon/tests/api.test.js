import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createApi} from '../server.js';
import {createExperiment,next,DEFAULT_CONFIG} from '../../js/engine/evolution.js';
import {compact} from '../../js/simulation.js';

const env={ADMIN_SECRET:'test-only-instructor-password',SIGNING_SECRET:'test-signing-key-not-for-production-123456',HASH_PEPPER:'test-pepper-not-for-production-123456789'};
const db=new PGlite();
await db.exec(await readFile(new URL('../schema.sql',import.meta.url),'utf8'));
const api=createApi({query:(sql,params)=>db.query(sql,params),env});
const call=async p=>(await api.fetch(new Request('https://example.test/',{method:'POST',headers:{Origin:'https://javazali.github.io'},body:JSON.stringify(p)}))).json();
const logged=await call({action:'login',secret:env.ADMIN_SECRET});
assert.equal(logged.ok,true);
const token=logged.data.token;
const admin=(action,p={})=>call({action,token,...p});
const session=async()=>{const s=await admin('createSession',{name:'آزمایش دیتابیس',testOnly:true});assert.equal(s.ok,true);return s.data.id;};
const registration=(sid,overrides={})=>({action:'register',sessionId:sid,browserId:crypto.randomUUID(),key:crypto.randomUUID(),name:'فندق',strategy:'dove',fullName:'دانشجوی آزمایشی',studentId:'۱۲۳۴۵۶۷۸۹',...overrides});

test('signed instructor sessions protect every administrative operation',async()=>{
 for(const action of ['participants','createSession','remove','lock','reopen','publish']){
  const out=await call({action,sessionId:crypto.randomUUID(),name:'کلاس',participantId:crypto.randomUUID()});assert.equal(out.code,'UNAUTHORIZED',action);
 }
 assert.equal((await call({action:'login',secret:'wrong'})).code,'UNAUTHORIZED');
 const bad=await call({action:'participants',sessionId:crypto.randomUUID(),token:token.slice(0,-5)+'abcde'});assert.equal(bad.code,'UNAUTHORIZED');
 const expired=createApi({query:(s,p)=>db.query(s,p),env,now:()=>Date.now()+7200001});
 assert.equal((await (await expired.fetch(new Request('https://test/',{method:'POST',body:JSON.stringify({action:'participants',sessionId:crypto.randomUUID(),token})}))).json()).code,'UNAUTHORIZED');
});
test('server receipt, private identity, Persian digits and session-scoped browser uniqueness',async()=>{
 const sid=await session(),p=registration(sid),first=await call(p);assert.equal(first.ok,true);assert.ok(first.data.receipt);
 assert.deepEqual(Object.keys(first.data).sort(),['id','name','receipt','registeredAt','strategy']);
 assert.deepEqual(await call({...p,key:crypto.randomUUID(),name:'نام دوم'}),first);
 assert.deepEqual(await call({action:'recover',sessionId:sid,browserId:p.browserId}),first);
 const list=await admin('participants',{sessionId:sid});assert.equal(list.data.participants.length,1);assert.equal(list.data.participants[0].studentId,'123456789');
 assert.equal(list.data.participants[0].fullName,p.fullName);
 const other=await session();assert.equal((await call({...p,sessionId:other})).ok,true);
 const row=(await db.query('SELECT browser_hash,idempotency_hash FROM conflict.participants WHERE id=$1',[first.data.id])).rows[0];
 assert.match(row.browser_hash,/^[a-f0-9]{64}$/);assert.notEqual(row.browser_hash,p.browserId);
 assert.equal((await call({...p,browserId:crypto.randomUUID()})).code,'CONFLICT');
});
test('repeated requests including changed invalid fields return the same committed receipt',async()=>{
 const p=registration(await session()),responses=await Promise.all(Array.from({length:20},()=>call(p)));
 for(const out of responses)assert.deepEqual(out,responses[0]);
 assert.equal((await admin('participants',{sessionId:p.sessionId})).data.participants.length,1);
 assert.deepEqual(await call({...p,name:null,strategy:null,fullName:null,studentId:null}),responses[0]);
});
test('invalid identities fail without writes',async()=>{
 const sid=await session();for(const bad of [{studentId:'12345678'},{studentId:'1234567890'},{fullName:'دانشجو'},{name:'<script>'},{strategy:'other'}])assert.equal((await call(registration(sid,bad))).code,'VALIDATION');
 assert.equal((await admin('participants',{sessionId:sid})).data.participants.length,0);
});
test('teacher reset invalidates old request key and permits a fresh registration',async()=>{
 const p=registration(await session()),first=await call(p);
 assert.equal((await admin('remove',{sessionId:p.sessionId,participantId:first.data.id})).ok,true);
 assert.equal((await call(p)).code,'RESET');
 assert.equal((await call({action:'recover',sessionId:p.sessionId,browserId:p.browserId})).data,null);
 assert.equal((await call({...p,key:crypto.randomUUID()})).ok,true);
});
test('capacity is exactly 100 and snapshot remains fixed; receipt replay works after close',async()=>{
 const sid=await session(),p=registration(sid);await call(p);
 for(let i=1;i<100;i++)assert.equal((await call(registration(sid))).ok,true);
 assert.equal((await call(registration(sid))).code,'CAPACITY');
 const snapshot=await admin('lock',{sessionId:sid});assert.equal(snapshot.data.participants.length,100);
 assert.deepEqual(await admin('lock',{sessionId:sid}),snapshot);
 assert.equal((await call(registration(sid))).code,'LOCKED');
 assert.equal((await call(p)).ok,true);
 assert.equal((await admin('remove',{sessionId:sid,participantId:snapshot.data.participants[0].id})).code,'LOCKED');
 assert.equal(JSON.stringify(snapshot).includes('studentId'),false);
 assert.equal((await admin('reopen',{sessionId:sid})).ok,true);
 const second=await admin('lock',{sessionId:sid});assert.notEqual(second.data.id,snapshot.data.id);
 assert.equal((await db.query('SELECT count(*)::int AS n FROM conflict.snapshots WHERE session_id=$1',[sid])).rows[0].n,2);
});
test('publish matches locked snapshot, strips private injected fields and prevents reopening after start',async()=>{
 const sid=await session();await call(registration(sid));await call(registration(sid));
 const snap=(await admin('lock',{sessionId:sid})).data;
 const exp=createExperiment(snap.participants,{...DEFAULT_CONFIG,eliminations:1},'integration');next(exp);
 const result=compact(exp,snap.id);result.fullName='PRIVATE';result.initial[0].studentId='123456789';result.initial[0].browserId='PRIVATE';
 assert.equal((await admin('publish',{sessionId:sid,result:{...result,snapshotId:crypto.randomUUID()}})).code,'SNAPSHOT');
 const published=await admin('publish',{sessionId:sid,result});assert.equal(published.ok,true,JSON.stringify(published));
 const read=await call({action:'results',sessionId:sid});assert.equal(read.ok,true);assert.equal(read.data.seed,'integration');
 assert.equal(JSON.stringify(read).includes('PRIVATE'),false);assert.equal(JSON.stringify(read).includes('studentId'),false);
 assert.equal((await admin('reopen',{sessionId:sid})).code,'STARTED');
});
test('CORS, malformed requests and bounded bodies are enforced',async()=>{
 const res=await api.fetch(new Request('https://test/',{method:'POST',headers:{Origin:'https://attacker.test'},body:'{}'}));assert.equal(res.status,403);assert.equal(res.headers.has('access-control-allow-origin'),false);
 const opts=await api.fetch(new Request('https://test/',{method:'OPTIONS',headers:{Origin:'https://javazali.github.io'}}));assert.equal(opts.status,204);
 const bad=await api.fetch(new Request('https://test/',{method:'POST',body:'{'}));assert.equal((await bad.json()).code,'VALIDATION');
 const huge=await api.fetch(new Request('https://test/',{method:'POST',body:' '.repeat(350001)}));assert.equal((await huge.json()).code,'SIZE');
});
test('database lock errors become retryable BUSY without database details',async()=>{
 const unavailable=createApi({query:async()=>{throw Object.assign(Error('private DB info'),{code:'55P03'});},env});
 const result=await (await unavailable.fetch(new Request('https://test/',{method:'POST',body:JSON.stringify({action:'session',sessionId:crypto.randomUUID()})}))).json();
 assert.equal(result.code,'BUSY');assert.equal(result.retryable,true);assert.equal(JSON.stringify(result).includes('private'),false);
});
test.after(async()=>db.close());
