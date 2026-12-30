import { DatabaseSync } from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {handler} from './worker.js';

export function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const DB={prepare:q=>({bind:(...args)=>{
   const stmt=db.prepare(q);
   return {first:()=>stmt.get(...args),run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)})};
 }}),batch:ops=>ops.map(o=>o.run())};
 let time=0;
 const handle=handler(async credential=>{
   if(!['one','two'].includes(credential))throw Error();
   return {uid:credential,name:credential==='one'?'Minh Huy':'Nguyễn An'};
 },()=>time);
 const env={DB,ORIGINS:'http://localhost:8080',GOOGLE_CLIENT_ID:'test'};
 const call=async(path,token='',body={})=>{
   const response=await handle(new Request('https://test/'+path,{method:'POST',headers:{Origin:env.ORIGINS,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
   return {status:response.status,...await response.json()};
 };
 return {call,advance:()=>time+=120000};
}
test('identity, match validation, replay, personal best, ties and logout',async()=>{
 const {call,advance}=fixture();
 assert.equal((await call('login','',{credential:'invalid'})).status,401);
 assert.equal((await call('board')).status,401);
 const a=(await call('login','',{credential:'one'})).token;
 const b=(await call('login','',{credential:'two'})).token;
 const play=async(token,balls)=>{
   const {id}=await call('start',token);
   const stats={id,balls,tips:2,park:1,name:'Fake',points:800};
   assert.equal((await call('finish',token,stats)).status,409);
   advance();
   assert.equal((await call('finish',token,{...stats,balls:-1})).status,400);
   assert.equal((await call('finish',token===a?b:a,stats)).status,409);
   assert.equal((await call('finish',token,stats)).points,45+balls*2);
   assert.equal((await call('finish',token,{...stats,tips:7})).points,45+balls*2);
 };
 await play(a,3);await play(a,0);await play(b,3);
 const board=await call('board',a);
 assert.deepEqual(board.me,{best:51,games:2,place:1});
 assert.equal(board.results[1].place,1);
 assert.equal(board.results.find(r=>r.mine).name,'Minh Huy');
 await play(b,5);
 assert.equal((await call('board',a)).me.place,2);
 await call('logout',a);
 assert.equal((await call('start',a)).status,401);
});
