const assert=require('node:assert/strict'),test=require('node:test');
require('../rules.js');
const {field,overlap,garden,pins}=globalThis.BioRules;
test('Flower partial balls, split owners and no Nectar',()=>{
 const f={x:0,y:0},ball=(k,z)=>({...f,z,k,r:k?.046:.0355});
 const balls=[ball(0,.0355),ball(0,.107),ball(1,.2),ball(2,.3),ball(0,.55)];
 const {R,B}=field(balls,[f]);
 assert.equal(R.bottom,5);assert.equal(B.flower,8);assert.equal(R.flower,0);
 assert.equal(field(balls.filter(b=>!b.k),[f]).R.flower,0);
});
test('Partial garden and rotated PARK even with no corner inside',()=>{
 assert.ok(garden({x:1.5,y:1.71,r:.0355},'B'));
 assert.ok(!garden({x:1.17,y:1.70,r:.0355},'B'));
 assert.ok(overlap({x:1.65,y:-.9,th:Math.PI/2,arm:1},[1.501,1.795,-1.184,-.607],{hl:.18,hw:.174,nose:.232}));
});
test('G421 thresholds, pause, release and reversal',()=>{
 const pin=pins(),a={x:0,y:0,th:0},b={x:.36,y:0,th:0};
 const run=(n,dir=1)=>Array.from({length:n},()=>pin(a,b,dir,1/240)).filter(Boolean).length;
 assert.equal(run(720),0);assert.equal(run(1),1);
 b.x=1.1;assert.equal(run(300,0),0);b.x=.36;
 assert.equal(run(720),1);
 b.x=1.1;run(730,0);b.x=.36;assert.equal(run(720),0);
 run(1,-1);assert.equal(run(720),0);assert.equal(run(1),1);
});
