// Run with Node and the path to the data directory of StatsBomb Open Data.
// Fit on all 48 group matches. No knockout results enter the fit.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

if (!process.argv[2]) throw Error('Usage: node scripts/calibrate.mjs /path/to/open-data/data');
const read = file => JSON.parse(readFileSync(join(process.argv[2], file), 'utf8'));
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// Reuse the simulator's physics with its default speed. No simulated offside mask.
const model = html.slice(html.indexOf('function initTeams'), html.indexOf('function reward('));
const {score, calibration, calibrate} = new Function(model + `
  return {calibration, calibrate, score(state, end) {
    S = state;
    return physicalSuccess(end);
  }};
`)();
const point = ([x,y]) => [+((x*105/120).toFixed(4)), +(((80-y)*68/80).toFixed(4))];

function passes({match_id:id}) {
  const frames = new Map(read(`three-sixty/${id}.json`).map(f=>[f.event_uuid,f.freeze_frame]));
  const rows = [];
  for (const event of read(`events/${id}.json`)) {
    const frame = frames.get(event.id);
    if (event.type.name !== 'Pass' || event.period > 2 || !frame) continue;
    const outcome = event.pass.outcome?.name;
    if (outcome === 'Unknown') continue;
    const red = [point(event.location)], blue = [];
    for (const player of frame) {
      if (player.teammate && player.actor) continue;
      (player.teammate ? red : blue).push(point(player.location));
    }
    if (red.length < 2 || !blue.length) continue;
    const p = score({red, blue, ballOwner:0},point(event.pass.end_location));
    assert(p >= 0 && p <= 1);
    rows.push({id,p,y:Number(!outcome),height:event.pass.height?.name});
  }
  assert(rows.length > 0, 'No usable passes in ' + id);
  return rows;
}

// Maximize Bernoulli likelihood using Newton's method for the intercept and slope.
function fit(rows) {
  // Fixed boundary predictions (including zero distance) have no free parameters.
  const data = rows.filter(r=>r.p>0 && r.p<1).map(r=>[Math.log(r.p/(1-r.p)), r.y]);
  let a=0, b=1;
  for(let iteration=0; iteration<40; iteration++) {
    let g0=0, g1=0, h00=0, h01=0, h11=0;
    for(const [x,y] of data) {
      const q=1/(1+Math.exp(-a-b*x)), w=q*(1-q);
      g0+=y-q; g1+=x*(y-q);
      h00+=w; h01+=w*x; h11+=w*x*x;
    }
    const det=h00*h11-h01*h01;
    const da=(g0*h11-g1*h01)/det, db=(g1*h00-g0*h01)/det;
    a+=da; b+=db;
    if(Math.max(Math.abs(da),Math.abs(db))<1e-10) {
      assert(b>0);
      return {intercept:+a.toFixed(6), slope:+b.toFixed(6), fitted:data.length};
    }
  }
  throw Error('Calibration did not converge');
}

const matches=read('matches/43/106.json');
const isGroup=m=>m.competition_stage.name==='Group Stage';
assert.equal(new Set(matches.map(m=>m.match_id)).size,64);
assert.equal(matches.filter(isGroup).length,48);
const train=matches.filter(isGroup).flatMap(passes);
const heights=['Ground Pass','Low Pass','High Pass'];
const params=Object.fromEntries(heights.map(h=>[h, fit(train.filter(r=>r.height===h))]));
console.table(params);
assert(train.every(r=>heights.includes(r.height)));
for (const height of heights) {
  const {intercept, slope}=params[height];
  assert.deepEqual(calibration[height], {intercept, slope}, 'Check embedded coefficients for '+height);
}
const test=matches.filter(m=>!isGroup(m)).flatMap(passes);
const final=test.filter(r=>r.id===3869685);
assert.equal(final.length,805);
function auc(rows, predict) {
  const sorted=rows.map(r=>[predict(r), r.y]).sort((x,y)=>x[0]-y[0]);
  let wins=0, negatives=0;
  for(let i=0; i<sorted.length;) {
    const value=sorted[i][0];
    let good=0, bad=0;
    while(i<sorted.length && sorted[i][0]===value) {
      if(sorted[i++][1]) good++;
      else bad++;
    }
    wins+=good*(negatives+bad/2);
    negatives+=bad;
  }
  return +(wins/(negatives*(rows.length-negatives))).toFixed(6);
}
const adjust=r=>calibrate(r.p,r.height);
function report(rows) {
  const avg=f=>+(rows.reduce((s,r)=>s+f(r),0)/rows.length).toFixed(6);
  return {n:rows.length, actual:avg(r=>r.y), raw:avg(r=>r.p), adjusted:avg(r=>adjust(r)),
    rawAUC:auc(rows,r=>r.p), adjustedAUC:auc(rows,adjust),
    rawBrier:avg(r=>(r.y-r.p)**2), adjustedBrier:avg(r=>(r.y-adjust(r))**2)};
}
const results={groups:report(train),knockouts:report(test),final:report(final)};
for(const height of heights) {
  results['knockouts '+height]=report(test.filter(r=>r.height===height));
  results['final '+height]=report(final.filter(r=>r.height===height));
}
console.table(results);
const byMatch=matches.filter(m=>!isGroup(m)).map(m=>report(test.filter(r=>r.id===m.match_id)));
console.log('Lower Brier in', byMatch.filter(r=>r.adjustedBrier<r.rawBrier).length, 'of', byMatch.length, 'knockout matches');
