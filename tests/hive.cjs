const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../rules.js');
function simulation(){
 const src=fs.readFileSync(require.resolve('../game.js'),'utf8');
 const sim=vm.runInNewContext(src.slice(src.indexOf('const $ ='),src.indexOf('/* ---------- 3.'))+
  ';reset();({S,stepRobot,stepHive,ball,toWorld,HV,IDLE,stepBalls,SPEC,FLOW,hitCell})',
  {BioRules,NET:{cl:false},mode:null,toast(){},sfx(){}});
 return sim;
}
const dt=1/240;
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

function loadCell(n,speed=0,al='R'){
 const {S,stepHive,stepBalls,ball,toWorld,HV}=simulation(),h=S.hive[al];
 S.balls=[];
 for(let i=0;i<n;i++){
   const last=i===n-1;
   const b=ball(0,...toWorld(h,last?0:(i===6?.12:.075*(i-2.5)),h.side*(last?.45:i===6?.37:.285),HV.b0+.0355));
   if(last){b.vy=Math.sin(h.phi)*speed;b.vz=-Math.cos(h.phi)*speed}
   S.balls.push(b);
 }
 for(let i=0;i<480;i++){stepHive(dt);stepBalls(dt)}
 return h.tips;
}
test('Seven soft vs seven hard balls on both alliances',()=>{
 for(const side of ['R','B']){
   assert.equal(loadCell(7,0,side),0);
   assert.equal(loadCell(7,.4,side),0);
   assert.equal(loadCell(7,3,side),1);
   assert.equal(loadCell(6,4,side),0);
   assert.equal(loadCell(8,0,side),1);
 }
});
test('Nectar and Pollen contribute their individual masses',()=>{
 const {S,stepHive,stepBalls,ball,toWorld}=simulation(),h=S.hive.R;
 for(let i=0;i<3;i++)S.balls.push(ball(0,...toWorld(h,.078*(i-1),-.405,.005)));
 for(let i=0;i<480;i++){stepHive(dt);stepBalls(dt)}
 assert.equal(h.tips,1);
});
test('Flower responds at offset contact, drains in half a second, never at a distance',()=>{
 const {S,stepRobot,stepBalls,FLOW,IDLE}=simulation(),r=S.rb,f=FLOW[1];
 Object.assign(r,{x:f.x-.345,y:f.y-.125,th:0,held:[]});
 const run=n=>{for(let i=0;i<n;i++){stepRobot(r,{...IDLE,intake:1},dt);stepBalls(dt)}};
 run(50);assert.equal(r.held.length,0);
 r.x=f.x-.307;
 run(1);assert.equal(r.held.length,1);
 run(119);assert.equal(r.held.length,4);
});
