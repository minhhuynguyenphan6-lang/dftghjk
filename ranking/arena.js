// Calculate from the winner's side so rounding never depends on alliance colour.
function expected(a,b){return 1/(1+10**((b-a)/400))}
function rounded(x){return Math.sign(x)*Math.round(Math.abs(x))||0}
export function eloDelta(a,b,result){
  return rounded(32*(result-expected(a,b)));
}
export function ratingChange(red,blue,result,scores){
  const sign=result===1?1:result===0?-1:0;
  const base=eloDelta(red,blue,result);
  const [a,b,redPenalty=0,bluePenalty=0]=scores||[0,0];
  const pointsA=a-bluePenalty, pointsB=b-redPenalty;
  let adjusted=base;
  if(scores && sign){
    const lead=Math.max(0,sign*(pointsA-pointsB));
    const factor=.75+.5*(lead/(lead+30)+lead/(pointsA+pointsB+40));
    const upset=sign>0?expected(blue,red):expected(red,blue);
    adjusted=sign*Math.max(1,Math.min(40,Math.round(32*upset*factor)));
  }else if(sign)adjusted=sign*Math.max(1,Math.abs(base));
  const discipline=Math.max(-6,Math.min(6,(bluePenalty-redPenalty)/10));
  const raw=adjusted+discipline;
  const delta=sign?sign*Math.max(1,Math.min(40,sign*raw)):raw;
  return {delta,detail:[base,adjusted-base,delta-adjusted]};
}
export class Arena {
  constructor(storage){
    this.storage=storage;
    this.users=new Map();
    this.rooms=new Map();
    this.queue=new Set();
  }
  sql(q,...args){return this.storage.sql.exec(q,...args).toArray()}
  attach(ws){
    const p={ws,last:Date.now()};
    ws.accept();
    const timer=setInterval(()=>{
      if(Date.now()-p.last>20000||(!p.uid&&Date.now()-p.last>8000))this.drop(p);
      else if(p.game&&Date.now()-p.game.start>600000)this.end(p.game,null,'timeout');
    },5000);
    p.timer=timer;
    ws.addEventListener('close',()=>this.drop(p));
    ws.addEventListener('error',()=>this.drop(p));
    ws.addEventListener('message',e=>{
      if(p.closed)return;
      try{
        if(typeof e.data!=='string'||e.data.length>12000)throw Error();
        const msg=JSON.parse(e.data);
        if(!p.uid)return this.join(p,msg);
        p.last=Date.now();
        if(msg.leave)return this.drop(p);
        if(msg.ping)return this.send(p,{pong:true});
        const g=p.game;
        if(!g||g.done)return;
        if(p===g.red && msg.s && !g.final){
          const s=msg.s;
          if(!Array.isArray(s.r)||s.r.length!==2||!s.r.every(Array.isArray)||!Array.isArray(s.h)||s.h.length!==2||!s.h.every(Array.isArray)||typeof s.b!=='string')throw Error();
          if(s.e){
            if(Date.now()-g.start<120000||!this.score(msg.score))return this.end(g,null,'invalid');
            g.final=msg.score;
            g.confirmTimer=setTimeout(()=>this.end(g,null,'timeout'),12000);
          }
          this.send(g.blue,{s,score:g.final});
        }else if(p===g.blue && Array.isArray(msg.i)&&msg.i.length===8&&msg.i.every(Number.isFinite)){
          this.send(g.red,{i:msg.i});
        }else if(p===g.blue&&msg.confirm&&g.final){
          const ok=this.score(msg.confirm)&&msg.confirm.length===g.final.length&&msg.confirm.every((v,i)=>v===g.final[i]);
          this.end(g,ok?g.final:null,ok?'played':'invalid');
        }
      }catch{this.drop(p)}
    });
  }
  score(s){return Array.isArray(s)&&[2,4].includes(s.length)&&s.every(n=>Number.isInteger(n)&&n>=0&&n<=2600)&&
    (s.length===2||(s[2]%20===0&&s[3]%20===0&&s[2]<=s[1]&&s[3]<=s[0]))}
  send(p,m){try{p.ws.send(JSON.stringify(m))}catch{}}
  reject(p,error){this.send(p,{error});this.drop(p)}
  join(p,{token,action,code}){
    const record=this.sql('SELECT uid,name FROM sessions JOIN players USING(uid) WHERE token=? AND expires>?',token,Date.now())[0];
    if(!record)return this.reject(p,'Hãy đăng nhập Google lại.');
    if(this.users.has(record.uid))return this.reject(p,'Tài khoản đang ở một trận hoặc hàng chờ khác.');
    Object.assign(p,record);this.users.set(p.uid,p);
    this.sql('INSERT OR IGNORE INTO ratings(uid) VALUES(?)',p.uid);
    p.elo=this.sql('SELECT elo FROM ratings WHERE uid=?',p.uid)[0].elo;
    if(action==='create'){
      do{p.code=String(Math.floor(Math.random()*900000)+100000)}while(this.rooms.has(p.code));
      this.rooms.set(p.code,p);this.send(p,{code:p.code});
    }else if(action==='join'){
      const host=this.rooms.get(code);
      if(!host)return this.reject(p,'Mã phòng không đúng hoặc phòng đã đầy.');
      this.rooms.delete(code);this.pair(host,p,'room');
    }else if(action==='random'){
      const pool=[...this.queue];
      if(!pool.length){this.queue.add(p);this.send(p,{waiting:true});return}
      const other=pool[Math.floor(Math.random()*pool.length)];
      this.queue.delete(other);
      if(Math.random()<.5)this.pair(other,p,'random');else this.pair(p,other,'random');
    }else this.reject(p,'Không có chế độ này.');
  }
  pair(red,blue,kind){
    const g={red,blue,kind,id:crypto.randomUUID(),start:Date.now()};
    for(const p of [red,blue]){
      p.game=g;
      this.send(p,{match:g.id,side:p===red?'R':'B',players:[red,blue].map(({name,elo})=>({name,elo}))});
    }
  }
  end(g,scores,reason,loser){
    if(g.done)return;
    const {red,blue}=g;
    const result=loser?Number(loser===blue):scores? (scores[0]===scores[1] ? 0.5 : Number(scores[0]>scores[1])):null;
    const {delta,detail}=result===null?{delta:0,detail:[0,0,0]}:ratingChange(red.elo,blue.elo,result,scores);
    this.storage.transactionSync(()=>{
      this.sql('INSERT INTO duels VALUES(?,?,?,?,?,?,?,?,?)',g.id,red.uid,blue.uid,g.kind,scores?.[0]??null,scores?.[1]??null,delta,Date.now(),reason);
      if(scores)this.sql('INSERT INTO duel_rules VALUES(?,?,?,?,?,?)',g.id,scores[2]||0,scores[3]||0,...detail);
      if(result!==null)for(const p of [red,blue]){
        const r=p===red?result:1-result;
        this.sql('UPDATE ratings SET elo=elo+?,games=games+1,wins=wins+?,draws=draws+? WHERE uid=?',p===red?delta:-delta,Number(r===1),Number(r===.5),p.uid);
      }
    });
    clearTimeout(g.confirmTimer);
    g.done=true;
    for(const p of [red,blue]){
      const change=p===red?delta:-delta;
      this.send(p,{ended:true,reason,change,detail:detail.map(v=>p===red?v:-v),elo:p.elo+change,won:loser?loser!==p:null});
      this.drop(p);
    }
  }
  drop(p){
    if(p.closed)return;
    p.closed=true;
    clearInterval(p.timer);
    if(p.uid)this.users.delete(p.uid);
    this.queue.delete(p);
    if(p.code&&this.rooms.get(p.code)===p)this.rooms.delete(p.code);
    if(p.game&&!p.game.done){
      const valid=Date.now()-p.game.start>=3000;
      this.end(p.game,null,valid?'forfeit':'cancel',valid?p:null);
    }
    try{p.ws.close(1000,'done')}catch{}
  }
}
