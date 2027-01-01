const cookieName='__Host-milkstock';
const maxAge=400*86400;
const accessAge=15*60;

function sessionToken(request,name=cookieName){
 const cookie=request.headers.get('Cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith(name+'='));
 const token=cookie?.slice(name.length+1);
 return /^[0-9a-f]{64}$/.test(token??'')?token:null;
}

const accessName='__Host-milkstock-access';
function setCookie(headers,name,value,age){
 headers.append('Set-Cookie',name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age);
}

async function issueAccess(env,refreshHash,headers){
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 await env.AUDIT.prepare('INSERT INTO login_access_tokens(token_hash,session_hash,expires_at) VALUES (?,?,?)')
  .bind(await tokenHash(token),refreshHash,Date.now()+accessAge*1000).run();
 setCookie(headers,accessName,token,accessAge);
}

function hex(bytes){
 return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
}

async function tokenHash(token){
 return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
}

export async function sessionEmail(request,env){
 const token=sessionToken(request,accessName);
 if(!token)return null;
 const result=await env.AUDIT.prepare('SELECT email FROM login_access_tokens a JOIN login_sessions s ON a.session_hash=s.token_hash WHERE a.token_hash=? AND min(a.expires_at,s.expires_at)>?')
  .bind(await tokenHash(token),Date.now()).first();
 return result?.email??null;
}

export async function session(request,env,verifyGoogle){
 const headers=new Headers({'Cache-Control':'private, no-store'});
 if(request.method==='GET'){
  if(await sessionEmail(request,env))return new Response(null,{status:204,headers});
  const refresh=sessionToken(request);
  if(!refresh)return new Response(null,{status:401,headers});
  const hash=await tokenHash(refresh);
  const session=await env.AUDIT.prepare('SELECT email FROM login_sessions WHERE token_hash=? AND expires_at>?').bind(hash,Date.now()).first();
  if(!session?.email)return new Response(null,{status:401,headers});
  await issueAccess(env,hash,headers);
  return new Response(null,{status:204,headers});
 }
 if(request.method!=='POST'&&request.method!=='DELETE')return new Response(null,{status:405,headers});
 if(request.headers.get('Origin')!==new URL(request.url).origin)return new Response(null,{status:403,headers});
 const oldToken=sessionToken(request);
 if(request.method==='DELETE'){
  if(oldToken)await env.AUDIT.prepare('DELETE FROM login_sessions WHERE token_hash=?').bind(await tokenHash(oldToken)).run();
  setCookie(headers,cookieName,'',0);
  setCookie(headers,accessName,'',0);
  return new Response(null,{status:204,headers});
 }
 const email=await verifyGoogle(request);
 if(!email)return new Response(null,{status:403,headers});
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 const statements=[env.AUDIT.prepare('INSERT INTO login_sessions(token_hash,email,expires_at) VALUES (?,?,?)')
  .bind(await tokenHash(token),email,Date.now()+maxAge*1000),
  env.AUDIT.prepare('DELETE FROM login_sessions WHERE expires_at<=?').bind(Date.now()),
  env.AUDIT.prepare('DELETE FROM login_access_tokens WHERE expires_at<=?').bind(Date.now())];
 if(oldToken)statements.push(env.AUDIT.prepare('DELETE FROM login_sessions WHERE token_hash=?').bind(await tokenHash(oldToken)));
 await env.AUDIT.batch(statements);
 await issueAccess(env,await tokenHash(token),headers);
 setCookie(headers,cookieName,token,maxAge);
 return new Response(null,{status:204,headers});
}
