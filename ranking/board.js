import {Arena} from './arena.js';
import {DurableObject} from 'cloudflare:workers';
import worker from './worker.js';
import schema from './schema.sql';

export class Leaderboard extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    const storage=ctx.storage;
    storage.sql.exec(schema);
    this.arena=new Arena(storage);
    this.config={ORIGINS:env.ORIGINS,GOOGLE_CLIENT_ID:env.GOOGLE_CLIENT_ID,DB:{
      prepare:query=>({bind:(...args)=>{
        const exec=()=>storage.sql.exec(query,...args).toArray();
        return {first:()=>exec()[0],all:()=>({results:exec()}),run:exec};
      }}),
      batch:ops=>storage.transactionSync(()=>ops.map(op=>op.run()))
    }};
  }
  fetch(request){
    if(new URL(request.url).pathname==='/duel' && request.headers.get('Upgrade')==='websocket'){
      if(!this.config.ORIGINS.split(',').includes(request.headers.get('Origin')))return new Response(null,{status:403});
      const [client,server]=Object.values(new WebSocketPair());
      this.arena.attach(server);
      return new Response(null,{status:101,webSocket:client});
    }
    return worker.fetch(request,this.config);
  }
}
export default {
  fetch(request,env){
    const board=env.BOARD.get(env.BOARD.idFromName('solo-v1'));
    return board.fetch(request);
  }
};
