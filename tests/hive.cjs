const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../rules.js');
function simulation(){
 const src=fs.readFileSync(require.resolve('../game.js'),'utf8');
 const sim=vm.runInNewContext(src.slice(src.indexOf('const $ ='),src.indexOf('/* ---------- 3.'))+
  ';reset();({S,stepRobot,stepHive,ball,toWorld,HV,IDLE,stepBalls,SPEC})',
  {BioRules,NET:{cl:false},mode:null,toast(){},sfx(){}});
 return sim;
}
const dt=1/240;
test('Seven including three Nectar do not tip. Eighth must settle continuously.',()=>{
 const {S,stepHive,ball,toWorld}=simulation(),h=S.hive.R;
 const add=i=>ball(0,...toWorld(h,.074*(i-2),-.4,.01));
 for(let i=0;i<4;i++)S.balls.push(add(i));
 for(let i=0;i<480;i++)stepHive(dt);
 assert.equal(h.count,7);assert.equal(h.tip,0);assert.equal(h.tips,0);
 const eighth=add(4);S.balls.push(eighth);
 for(let i=0;i<59;i++)stepHive(dt);
 assert.equal(h.tip,0);
 eighth.vz=1;stepHive(dt);eighth.vz=0;
 for(let i=0;i<59;i++)stepHive(dt);
 assert.equal(h.tip,0);stepHive(dt);assert.equal(h.tip,1);
 for(let i=0;i<270;i++)stepHive(dt);
 assert.equal(h.tips,1);
});
test('Held trigger waits for correct yaw, hood and tag then fires at the new cadence',()=>{
 const {S,stepRobot,IDLE}=simulation(),r=S.rb;
 const tick=()=>stepRobot(r,{...IDLE,fire:1},dt);
 for(let i=0;i<480;i++){r.tu=Math.PI;tick()}
 assert.equal(r.held.length,4);
 for(let i=0;i<240;i++){r.hood=0;tick()}
 assert.equal(r.held.length,4);
 let shots=[];
 for(let i=0;i<600;i++){
  let n=r.held.length;tick();
  if(n>r.held.length){assert.ok(r.lock&&r.tags&&r.ready);shots.push(i*dt)}
 }
 console.log('shot times',shots);
 assert.equal(shots.length,4);assert.ok(shots[3]-shots[0]<1);
});
test('Tipping HIVE cancels lock between rounds, no forced shot after timeout',()=>{
 const {S,stepRobot,IDLE}=simulation(),r=S.rb;
 const tick=()=>stepRobot(r,{...IDLE,fire:1},dt);
 for(let i=0;i<720&&r.held.length===4;i++)tick();
 assert.equal(r.held.length,3);
 S.hive.R.tip=1;
 for(let i=0;i<300;i++)tick();
 assert.equal(r.lock,false);assert.equal(r.held.length,3);
 S.hive.R.tip=0;
 for(let i=0;i<480;i++)tick();
 assert.equal(r.held.length,0);
});
test('Mixed physical stack stays upright at 7 and tips at 8',()=>{
 const {S,stepHive,stepBalls,ball,toWorld}=simulation(),h=S.hive.R;
 function run(n){for(let i=0;i<n;i++){stepHive(dt);stepBalls(dt)}}
 for(let i=0;i<4;i++)S.balls.push(ball(0,...toWorld(h,.078*(i-1.5),-.405,.045)));
 run(480);assert.equal(h.count,7);assert.equal(h.tips,0);
 S.balls.push(ball(0,...toWorld(h,0,-.44,.115)));
 run(720);assert.equal(h.tips,1);
});
