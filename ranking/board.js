import {DurableObject} from 'cloudflare:workers';
import worker from './worker.js';
import schema from './schema.sql';

export class Leaderboard extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    const storage=ctx.storage;
    storage.sql.exec(schema);
    this.config={ORIGINS:env.ORIGINS,GOOGLE_CLIENT_ID:env.GOOGLE_CLIENT_ID,DB:{
      prepare:query=>({bind:(...args)=>{
        const exec=()=>storage.sql.exec(query,...args).toArray();
        return {first:()=>exec()[0],all:()=>({results:exec()}),run:exec};
      }}),
      batch:ops=>storage.transactionSync(()=>ops.map(op=>op.run()))
    }};
  }
  fetch(request){return worker.fetch(request,this.config)}
}
export default {
  fetch(request,env){
    const board=env.BOARD.get(env.BOARD.idFromName('solo-v1'));
    return board.fetch(request);
  }
};
