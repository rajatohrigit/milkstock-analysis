import {identity,membership} from './workbook.js';

const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function access(request,env){
 const email=await identity(request);
 if(!email)return reply({error:'Sign in again.'},403);
 try {
  const role=await membership(env,email);
  if(request.method==='GET'){
   if(role!=='admin')return reply({role});
   const {results}=await env.AUDIT.prepare('SELECT email,status,updated_at FROM access_requests ORDER BY updated_at DESC').all();
   const known=new Set(results.map(row=>row.email));
   const admins=String(env.ADMINS??'').toLowerCase().split(',').map(x=>x.trim());
   for(const viewer of String(env.VIEWERS??'').toLowerCase().split(',').map(x=>x.trim())){
    if(viewer&&!known.has(viewer)&&!admins.includes(viewer))results.push({email:viewer,status:'approved'});
   }
   return reply({role,users:results});
  }
  if(request.method!=='POST')return reply({},405);
  const {action,target}=await request.json();
  if(action==='request'){
   if(role==='new')await env.AUDIT.prepare("INSERT OR IGNORE INTO access_requests(email,status) VALUES (?,'pending')").bind(email).run();
   return reply({role:await membership(env,email)});
  }
  if(role!=='admin')return reply({},403);
  if(!['approved','revoked','denied'].includes(action)||typeof target!=='string'||await membership(env,target)==='admin')return reply({},400);
  const current=await membership(env,target);
  if((action==='approved'&&current!=='pending')||(action==='denied'&&current!=='pending')||(action==='revoked'&&current!=='approved'))return reply({},409);
  await env.AUDIT.prepare('INSERT INTO access_requests(email,status) VALUES (?,?) ON CONFLICT(email) DO UPDATE SET status=excluded.status,updated_at=CURRENT_TIMESTAMP WHERE access_requests.status=?').bind(target,action,current).run();
  return reply({ok:true});
 }catch{return reply({error:'Access service unavailable.'},503)}
}
