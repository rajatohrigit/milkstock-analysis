import {identity,membership} from './workbook.js';

const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function access(request,env){
 const email=await identity(request,env);
 if(!email)return reply({error:'Sign in again.'},403);
 try {
  const role=await membership(env,email);
  if(request.method==='GET'){
   if(role!=='admin')return reply({role,email});
   const {results}=await env.AUDIT.prepare('SELECT email,status,updated_at FROM access_requests ORDER BY updated_at DESC').all();
   const known=new Set(results.map(row=>row.email));
   const admins=String(env.ADMINS??'').toLowerCase().split(',').map(x=>x.trim());
   for(const viewer of String(env.VIEWERS??'').toLowerCase().split(',').map(x=>x.trim())){
    if(viewer&&!known.has(viewer)&&!admins.includes(viewer))results.push({email:viewer,status:'approved'});
   }
   const {results:activity}=await env.AUDIT.prepare("SELECT email,last_seen,last_seen >= datetime('now','-2 minutes') AS online FROM viewer_activity").all();
   const {results:history}=await env.AUDIT.prepare('SELECT email,MAX(issued_utc) AS last_delivery FROM deliveries GROUP BY email').all();
   const activityByEmail=new Map(activity.map(row=>[row.email,row]));
   const historyByEmail=new Map(history.map(row=>[row.email,row.last_delivery]));
   return reply({role,email,users:results.map(row=>({...row,...activityByEmail.get(row.email),last_delivery:historyByEmail.get(row.email)}))});
  }
  if(request.method!=='POST')return reply({},405);
  const {action,target}=await request.json();
  if(action==='request'){
   if(role==='new')await env.AUDIT.prepare("INSERT OR IGNORE INTO access_requests(email,status) VALUES (?,'pending')").bind(email).run();
   return reply({role:await membership(env,email)});
  }
  if(role!=='admin')return reply({},403);
  if(action==='grant'){
   const viewer=typeof target==='string'?target.trim().toLowerCase():'';
   if(viewer.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(viewer))return reply({error:'Enter a valid email address.'},400);
   if(await membership(env,viewer)==='admin')return reply({error:'This account already has administrator access.'},409);
   await env.AUDIT.prepare("INSERT INTO access_requests(email,status) VALUES (?,'approved') ON CONFLICT(email) DO UPDATE SET status='approved',updated_at=CURRENT_TIMESTAMP").bind(viewer).run();
   return reply({ok:true});
  }
  if(!['approved','revoked','denied'].includes(action)||typeof target!=='string'||await membership(env,target)==='admin')return reply({},400);
  const current=await membership(env,target);
  if((action==='approved'&&current!=='pending')||(action==='denied'&&current!=='pending')||(action==='revoked'&&current!=='approved'))return reply({},409);
  await env.AUDIT.prepare('INSERT INTO access_requests(email,status) VALUES (?,?) ON CONFLICT(email) DO UPDATE SET status=excluded.status,updated_at=CURRENT_TIMESTAMP WHERE access_requests.status=?').bind(target,action,current).run();
  return reply({ok:true});
 }catch{return reply({error:'Access service unavailable.'},503)}
}
