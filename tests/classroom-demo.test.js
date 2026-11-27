import test from 'node:test';
import assert from 'node:assert/strict';
import {demoPlayers,playerLabel,prepareGeneration,scoreAtRound,reproduce,sharedRanks} from '../js/engine/classroom-demo.js';

test('distinct readable names continue A..Z, AA..AZ and BA',()=>{
 assert.deepEqual([0,25,26,51,52].map(playerLabel),['A','Z','AA','AZ','BA']);
 const pop=demoPlayers([15,15,14,14,14,14,14]);assert.equal(new Set(pop.map(p=>p.name)).size,100);
 assert.throws(()=>demoPlayers([0,0,0,0,0,0,0]));
});
test('one displayed round adds exactly one interaction with every other player, with no elimination',()=>{
 const pop=demoPlayers([0,4,0,0,0,0,0]),g=prepareGeneration(pop,{rounds:30});
 for(const r of [0,1,10,20,30]){const view=scoreAtRound(g,r);assert.equal(view.ranking.length,4);assert.ok(view.ranking.every(p=>p.score===3*3*r&&p.rounds===3*r));assert.equal(view.peace,4*3*r);assert.deepEqual(g.population,pop);}
 assert.throws(()=>prepareGeneration(pop,{rounds:31}));assert.throws(()=>scoreAtRound(g,31));
});
test('partial-round totals converge exactly to the seeded complete tournament, including negative scores',()=>{
 const g=prepareGeneration(demoPlayers([2,2,2,2,2,2,2]),{rounds:30,seed:'proof'}),last=scoreAtRound(g,30);
 assert.deepEqual(last.ranking.map(p=>[p.id,p.score,p.rounds]),g.result.ranking.map(p=>[p.id,p.score,p.rounds]));
 assert.ok(scoreAtRound(prepareGeneration(demoPlayers([3,0,0,0,0,0,0])),30).ranking.every(p=>p.score===-240));
});
test('selection removes the bottom k, clones distinct top k, keeps population constant and resets scores',()=>{
 const g=prepareGeneration(demoPlayers([4,4,4,4,4,4,4])),out=reproduce(g,4);
 assert.deepEqual(out.removed.map(p=>p.id),g.result.ranking.slice(-4).map(p=>p.id));
 assert.deepEqual(out.parents.map(p=>p.id),g.result.ranking.slice(0,4).map(p=>p.id));
 assert.equal(out.population.length,28);assert.equal(new Set(out.population.map(p=>p.id)).size,28);
 assert.ok(out.clones.every(c=>!c.human&&!('score' in c)&&out.parents.some(p=>p.id===c.parent&&p.strategy===c.strategy)));
 const next=prepareGeneration(out.population,{generation:2});assert.ok(scoreAtRound(next,0).ranking.every(p=>p.score===0));
 assert.equal(g.population.filter(p=>p.human).length,28);
});
test('clone descendants have unique compact names and retain their original family without nested names',()=>{
 let pop=demoPlayers([0,12,0,0,0,0,0]),counters={};const names=new Set(pop.map(p=>p.name));let clonedClone=false;
 for(let gen=1;gen<=30;gen++){
  const g=prepareGeneration(pop,{generation:gen}),out=reproduce(g,3,counters);
  for(const c of out.clones){assert.ok(!names.has(c.name));names.add(c.name);assert.match(c.name,/^[A-Z]+·\d+$/);assert.equal(c.rootName,c.name.split('·')[0]);if(c.parent.startsWith('clone-'))clonedClone=true;}
  pop=out.population;counters=out.counters;
 }
 assert.equal(clonedClone,true);
});
test('equal scores share their visible rank rather than presenting a seeded tie-break as superiority',()=>{
 assert.deepEqual(sharedRanks([{score:10},{score:10},{score:7},{score:-2},{score:-2}]),[1,1,3,4,4]);
});
