import {sessionEmail} from './session.js';
import config from '../../google-client.json' with {type:'json'};
import {createRemoteJWKSet, jwtVerify, SignJWT, importPKCS8} from 'jose';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const limit = 25 * 1024 * 1024;
let cached;
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

async function driveToken(secret) {
  const account = JSON.parse(secret);
  if (cached?.email === account.client_email && cached.until > Date.now()) return cached.token;
  const key = await importPKCS8(account.private_key, 'RS256');
  const assertion = await new SignJWT({scope:'https://www.googleapis.com/auth/drive.readonly'})
    .setProtectedHeader({alg:'RS256'}).setIssuer(account.client_email)
    .setAudience(tokenUrl).setIssuedAt().setExpirationTime('5m').sign(key);
  const response = await fetch(tokenUrl, {
    method:'POST', body:new URLSearchParams({
      grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion
    })
  });
  const {access_token:token, expires_in} = await response.json();
  if (!response.ok || !token) throw Error();
  cached = {token, email:account.client_email, until:Date.now() + (expires_in-120)*1000};
  return token;
}

const headers = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'};
const fail = status => new Response(null,{status,headers});

export async function verifyGoogle(request){
  const jwt = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!jwt) return null;
  let email;
  try {
    const {payload} = await jwtVerify(jwt,keys,{
      issuer:['https://accounts.google.com','accounts.google.com'],
      audience:config.clientId, algorithms:['RS256'], requiredClaims:['sub','exp','email']
    });
    if (payload.email_verified !== true) return null;
    email = payload.email.trim().toLowerCase();
    return email || null;
  } catch { return null; }
}

export async function identity(request,env){
  return sessionEmail(request,env);
}

export async function membership(env,email){
  const listed=(value)=>String(value??'').split(',').some(v=>v.trim().toLowerCase()===email);
  if(listed(env.ADMINS)) return 'admin';
  const row=await env.AUDIT.prepare('SELECT status FROM access_requests WHERE email=?').bind(email).first();
  return row?.status ?? (listed(env.VIEWERS)?'approved':'new');
}

export async function onRequest({request,env}) {
  if (request.method !== 'GET') return fail(405);
  const email=await identity(request,env);
  if(!email)return fail(403);
  try {
    const role=await membership(env,email);
    if(role!=='admin'&&role!=='approved')return fail(403);
    if(role==='approved')await env.AUDIT.prepare('INSERT INTO viewer_activity(email) VALUES (?) ON CONFLICT(email) DO UPDATE SET last_seen=CURRENT_TIMESTAMP').bind(email).run();
  } catch {return fail(503)}
  const id = env.DRIVE_FILE_ID;
  if (!id || !/^[\w-]+$/.test(id) || !env.AUDIT) return fail(503);
  try {
    const token = await driveToken(env.GOOGLE_SERVICE_ACCOUNT);
    const url = 'https://www.googleapis.com/drive/v3/files/'+id;
    const get = path => fetch(url+path,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    const meta = await get('?supportsAllDrives=true&fields=name,mimeType,version,size,trashed,modifiedTime,sha256Checksum');
    if (!meta.ok) return fail(502);
    const file = await meta.json();
    if (file.trashed || !file.version) return fail(502);
    const sheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
    if (!sheet && !/\.(xlsx|csv)$/i.test(file.name)) return fail(415);
    if (!sheet && Number(file.size)>limit) return fail(413);
    const version = ['v2',id,file.version,file.sha256Checksum].filter(Boolean).join('.');
    if (request.headers.get('X-Drive-Version')===version) return fail(204);
    const data = await get(sheet
      ? '/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : '?alt=media&supportsAllDrives=true');
    if (!data.ok) return fail(502);
    const bytes = await data.arrayBuffer();
    if (bytes.byteLength>limit) return fail(413);
    if (!bytes.byteLength) return fail(502);
    if (!sheet && file.sha256Checksum) {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      const checksum = Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
      if (checksum !== file.sha256Checksum.toLowerCase()) return fail(503);
    }
    const result = await env.AUDIT.prepare('INSERT INTO deliveries(email,file_id,version) VALUES (?,?,?)')
      .bind(email,id,file.version).run();
    if (!result.success) return fail(503);
    return new Response(bytes,{headers:{...headers,
      'Content-Type':'application/octet-stream',
      'X-Drive-Version':version,
      'X-Drive-Name':encodeURIComponent(file.name+(sheet?'.xlsx':'')),
      'X-Drive-Modified':file.modifiedTime
    }});
  } catch { return fail(503); }
}
