import {createRemoteJWKSet,jwtVerify} from 'jose';
const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
async function google(credential,audience){
  const {payload}=await jwtVerify(credential,googleKeys,{
    algorithms:['RS256'],audience,issuer:['https://accounts.google.com','accounts.google.com'],
    requiredClaims:['sub','exp','iat','name']
  });
  if(typeof payload.name!=='string'||!payload.name.trim()||!payload.sub)throw Error();
  return {uid:payload.sub,name:payload.name.trim().slice(0,100)};
}

export function handler(verify=google,now=Date.now){
 return async function handle(request,env){
  const origin=request.headers.get('Origin');
  const allowed=env.ORIGINS.split(',').map(s=>s.trim());
  if(!allowed.includes(origin))return new Response(null,{status:403});
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
  const send=(data,status=200)=>Response.json(data,{status,headers});
  const fail=(message,status=400)=>send({message},status);
  if(request.method==='OPTIONS')return new Response(null,{headers});
  if(request.method!=='POST'||request.headers.get('Content-Type')!=='application/json')return fail('Yêu cầu không hợp lệ.');
  const path=new URL(request.url).pathname;
  const sql=(q,...args)=>env.DB.prepare(q).bind(...args);
  const time=now();
  try{
    const raw=await request.text();
    if(raw.length>8192)return fail('Dữ liệu quá dài.');
    const body=JSON.parse(raw);
    if(path==='/login'){
      let player;
      try{player=await verify(body.credential,env.GOOGLE_CLIENT_ID)}
      catch{return fail('Không xác minh được tài khoản Google.',401)}
      const token=crypto.randomUUID()+crypto.randomUUID();
      await env.DB.batch([
        sql('DELETE FROM sessions WHERE expires<=?',time),
        sql('INSERT INTO players VALUES (?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name',player.uid,player.name),
        sql('INSERT INTO sessions VALUES (?,?,?)',token,player.uid,time+3600000)
      ]);
      return send({token,name:player.name});
    }
    const token=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]||'';
    const user=await sql('SELECT uid FROM sessions WHERE token=? AND expires>?',token,time).first();
    if(!user)return fail('Hãy đăng nhập Google lại.',401);
    const {uid}=user;
    if(path==='/logout'){
      await sql('DELETE FROM sessions WHERE token=?',token).run();return send({});
    }
    if(path==='/start'){
      const id=crypto.randomUUID();
      await env.DB.batch([
        sql('DELETE FROM matches WHERE uid=? AND finished IS NULL',uid),
        sql('INSERT INTO matches(id,uid,started) VALUES(?,?,?)',id,uid,time)
      ]);
      return send({id});
    }
    if(path==='/finish'){
      const {id,tips,balls,park,garden=0,flower=0,bottom=0}=body;
      if(![garden,flower,bottom].every(n=>Number.isInteger(n)&&n>=0)||garden>64||flower%2||bottom%5||bottom>20||garden+flower/2+balls>64)return fail('Điểm sân không hợp lệ.');
      if(typeof id!=='string'||!Number.isInteger(tips)||tips<0||tips>120||
        !Number.isInteger(balls)||balls<0||balls>64||![0,1].includes(park))return fail('Thống kê không hợp lệ.');
      const match=await sql('SELECT started,finished FROM matches WHERE uid=? AND id=?',uid,id).first();
      if(!match)return fail('Trận đã bị hủy hoặc thay thế.',409);
      if(match.finished===null){
        if(time-match.started<120000)return fail('Chưa đủ 120 giây. Hãy thử lại.',409);
        if(time-match.started>1800000)return fail('Trận đã hết hạn.',410);
        await env.DB.batch([
          sql('INSERT OR IGNORE INTO field_scores SELECT id,?,?,? FROM matches WHERE uid=? AND id=? AND finished IS NULL',garden,flower,bottom,uid,id),
          sql('UPDATE matches SET tips=?,balls=?,park=?,finished=? WHERE uid=? AND id=? AND finished IS NULL',tips,balls,park,time,uid,id)
        ]);
      }
      const saved=await sql('SELECT points+COALESCE(garden+flower+bottom,0) AS points FROM matches LEFT JOIN field_scores USING(id) WHERE id=? AND uid=?',id,uid).first();
      if(!saved)return fail('Trận đã bị thay thế.',409);
      const me=await sql('SELECT place,best FROM standings_v2 WHERE uid=?',uid).first();
      return send({...saved,...me});
    }
    if(path==='/elo'){
      const {results}=await sql('SELECT place,name,elo,games,wins,draws,uid=? AS mine FROM elo_board ORDER BY place,name,uid LIMIT 100',uid).all();
      const me=await sql('SELECT place,elo,games,wins,draws FROM elo_board WHERE uid=?',uid).first();
      return send({results,me:me||{elo:1000,games:0,wins:0,draws:0}});
    }
    if(path==='/board'){
      const {results}=await sql('SELECT place,name,best,games,uid=? AS mine FROM standings_v2 ORDER BY place,name,uid LIMIT 100',uid).all();
      const me=await sql('SELECT place,best,games FROM standings_v2 WHERE uid=?',uid).first();
      return send({results,me});
    }
    return fail('Không tìm thấy.',404);
  }catch{return fail('Máy chủ không xử lý được yêu cầu.',503)}
 };
}
export default {fetch:handler()};
