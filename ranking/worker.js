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
  const headers={'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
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
    const cookie=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ftcRemember=([a-f0-9-]{72})(?:;|$)/)?.[1]||'';
    const lifetime=30*86400;
    const setCookie=value=>{
      headers['Set-Cookie']='__Host-ftcRemember='+value+'; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age='+(value?lifetime:0);
    };
    const random=()=>crypto.randomUUID()+crypto.randomUUID();
    const forget=()=>[
      sql('DELETE FROM sessions WHERE token IN (SELECT access FROM remembered WHERE cookie=? AND origin=?)',cookie,origin),
      sql('DELETE FROM remembered WHERE cookie=? AND origin=?',cookie,origin)
    ];
    const access=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]||'';
    if(path==='/logout'){
      await env.DB.batch([...forget(),sql('DELETE FROM remembered WHERE access=?',access),sql('DELETE FROM sessions WHERE token=?',access)]);
      setCookie('');return send({});
    }
    if(path==='/restore'){
      if(!cookie)return send({remembered:false});
      const row=await sql('SELECT r.uid,name,access,r.expires AS untilTime,s.expires AS deadline FROM remembered r JOIN players p ON p.uid=r.uid LEFT JOIN sessions s ON s.token=r.access WHERE cookie=? AND origin=? AND r.expires>?',cookie,origin,time).first();
      if(!row){setCookie('');return send({remembered:false})}
      if(row.deadline>time)return send({name:row.name,token:row.access,expires:row.deadline,remembered:true});
      const fresh=random(),expires=Math.min(time+3600000,row.untilTime);
      await env.DB.batch([
        sql('DELETE FROM sessions WHERE token=?',row.access),
        sql('UPDATE remembered SET access=? WHERE cookie=? AND access=?',fresh,cookie,row.access),
        sql('INSERT INTO sessions SELECT access,uid,? FROM remembered WHERE cookie=? AND access=?',expires,cookie,fresh)
      ]);
      const renewed=await sql('SELECT access FROM remembered WHERE cookie=? AND origin=?',cookie,origin).first();
      return send(renewed?{token:renewed.access,name:row.name,expires,remembered:true}:{remembered:false});
    }
    if(path==='/login'){
      let player;
      try{player=await verify(body.credential,env.GOOGLE_CLIENT_ID)}
      catch{return fail('Không xác minh được tài khoản Google.',401)}
      const token=random(),saved=body.remember===true?random():null;
      await env.DB.batch([
        ...forget(),
        sql('DELETE FROM remembered WHERE expires<=?',time),
        sql('DELETE FROM sessions WHERE expires<=?',time),
        sql('INSERT INTO players VALUES (?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name',player.uid,player.name),
        sql('INSERT INTO sessions VALUES (?,?,?)',token,player.uid,time+3600000),
        ...(saved?[sql('INSERT INTO remembered VALUES(?,?,?,?,?)',saved,player.uid,token,time+lifetime*1000,origin)]:[])
      ]);
      setCookie(saved||'');
      return send({token,name:player.name,expires:time+3600000,remembered:!!saved});
    }
    const token=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]||'';
    const user=await sql('SELECT uid FROM sessions WHERE token=? AND expires>?',token,time).first();
    if(!user)return fail('Hãy đăng nhập Google lại.',401);
    const {uid}=user;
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
