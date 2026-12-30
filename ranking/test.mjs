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
import {Arena,eloDelta} from './arena.js';
test('Elo random and private share scores and reject duplicates',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const arena=new Arena({sql:{exec:(q,...a)=>({toArray:()=>db.prepare(q).all(...a)})},transactionSync:fn=>fn()});
 function join(uid,action,code){
   db.prepare('INSERT OR IGNORE INTO players VALUES (?,?)').run(uid,uid);
   db.prepare('INSERT OR IGNORE INTO sessions VALUES(?,?,?)').run(uid,uid,Date.now()+999999);
   const p={ws:{send:m=>p.lastMessage=JSON.parse(m),close:()=>{}}};
   arena.join(p,{token:uid,action,code});return p;
 }
 const waiting=join('a','random');
 assert.equal(join('a','random').closed,true);
 arena.drop(waiting);assert.equal(arena.queue.size,0);
 const host=join('a','create');assert.equal(join('b','join','000000').closed,true);
 const guest=join('b','join',host.code);
 assert.equal(host.game,guest.game);
 arena.end(host.game,[45,20],'played');
 arena.end(host.game,[0,20],'played');
 assert.equal(host.lastMessage.elo,1016);assert.equal(guest.lastMessage.elo,984);
 const a=join('a','random'),b=join('b','random');
 assert.equal(a.game,b.game);assert.equal(a.elo,1016);
 arena.end(a.game,null,'invalid');
 assert.equal(db.prepare('SELECT SUM(games) n FROM ratings').get().n,2);
 assert.equal(eloDelta(1000,1000,0.5),0);
 assert.ok(eloDelta(800,1200,1)>16);
});
