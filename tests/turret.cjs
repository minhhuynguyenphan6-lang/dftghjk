const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require.resolve('../game.js'), 'utf8');
const D = Math.PI / 180;
const vision = vm.runInNewContext(code.slice(code.indexOf('const TURRET_STOP'), code.indexOf('\n}',code.indexOf('function vision('))+2)+'\nvision', {
  D, cl:(x,a,b)=>Math.max(a,Math.min(b,x)), wrap:a=>Math.atan2(Math.sin(a),Math.cos(a)),
  SPEC:{own:{tur:165}}, RB:{tx:0,lensZ:0}, HV:{z:0,a0:0,b0:0}, TW:[], TA:0,
  S:{hive:{R:{side:1,phi:0}}}, toWorld:()=>[1,0,0]
});
for(const sign of [1,-1])test('Return through zero from '+sign*180+' degrees',()=>{
  const r={al:'R',aim:true,x:0,y:0,tilt:0,th:sign*175*D,tu:sign*Math.PI};
  let crossed=false;
  for(let i=0;i<600;i++){
    const old=r.tu;
    vision(r,{tl:0},1/240);
    assert.ok(Math.abs(r.tu-old)<=165*D/240+1e-9);
    if(old*r.tu<=0)crossed=true;
  }
  assert.ok(crossed);
  assert.ok(Math.abs(r.tu+sign*175*D)<1e-9);
  for(let i=0;i<1000;i++)vision(r,{tl:sign},1/240);
  assert.equal(r.tu,sign*Math.PI);
  r.th=sign*Math.PI;
  vision(r,{tl:0},1/240);
  assert.equal(r.tu,sign*Math.PI);
});
