// Run with node scripts/test-receivers.mjs. No browser or match data required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('index.html');
assert.equal(html,read('pass_advisor.html'));
const model=html.slice(html.indexOf('function initTeams'),html.indexOf('function plasma'));
const run=new Function('assert', 'const L=105,W=68,GOAL=[105,34];'+model+`
const auto=rankReceivers('auto');
assert.equal(auto.length,10);
assert.equal(auto[0].i,7);
assert.equal(rankReceivers('raw')[0].i,1);
assert.equal(auto.filter(r=>r.reason==='Offside').length,3);
for(const row of auto.filter(r=>!r.reason)){
  assert.notEqual(row.i,S.ballOwner);
  assert.equal(row.p,Math.max(...heights.map(h=>row.estimates[h])));
  const route=S.red[row.i];
  const p=physicalSuccess(route);
  let sum=0;
  for(let i=0;i<S.red.length;i++)sum+=controlRace(route,physics.step,i).first;
  assert(Math.abs(sum-p)<1e-10);
  for(const h of heights){
    const fixed=rankReceivers(h).find(r=>r.i===row.i);
    assert.equal(fixed.p,row.estimates[h]);
    assert(fixed.p>=0 && fixed.p<=calibrate(p,h));
  }
}
S={red:[[10,34],[30,34],[50,34]],blue:[[75,8],[82,20]],ballOwner:0};
const distant=controlRace(S.red[2],physics.step,2);
assert(distant.team>.99 && distant.first<.1);
assert.equal(rankReceivers('auto')[0].i,1);
S.red[1]=S.red[0];
S.red[2]=[90,34];
assert(rankReceivers('auto').every(row=>row.reason));
OFFSIDE=false;
assert.equal(rankReceivers('auto')[0].i,2);
`);
run(assert);
console.log('Receiver tests passed');
