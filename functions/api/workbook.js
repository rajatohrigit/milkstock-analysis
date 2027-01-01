import {createRemoteJWKSet, jwtVerify, SignJWT, importPKCS8} from 'jose';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const limit = 25 * 1024 * 1024;
let keys, issuer, cached;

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

export async function onRequest({request,env}) {
  if (request.method !== 'GET') return fail(405);
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt || !env.ACCESS_AUD || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER)) return fail(403);
  let email;
  try {
    if (issuer !== env.ACCESS_ISSUER) {
      issuer = env.ACCESS_ISSUER;
      keys = createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs'));
    }
    const {payload} = await jwtVerify(jwt,keys,{
      issuer, audience:env.ACCESS_AUD, algorithms:['RS256'], requiredClaims:['exp','email']
    });
    email = payload.email.trim().toLowerCase();
    if (!email || !env.VIEWERS.toLowerCase().split(',').some(v=>v.trim()===email)) return fail(403);
  } catch { return fail(403); }

  const id = env.DRIVE_FILE_ID;
  if (!id || !/^[\w-]+$/.test(id) || !env.AUDIT) return fail(503);
  try {
    const token = await driveToken(env.GOOGLE_SERVICE_ACCOUNT);
    const url = 'https://www.googleapis.com/drive/v3/files/'+id;
    const get = path => fetch(url+path,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    const meta = await get('?supportsAllDrives=true&fields=name,mimeType,version,size,trashed,modifiedTime');
    if (!meta.ok) return fail(502);
    const file = await meta.json();
    if (file.trashed || !file.version) return fail(502);
    const sheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
    if (!sheet && !/\.(xlsx|csv)$/i.test(file.name)) return fail(415);
    if (!sheet && Number(file.size)>limit) return fail(413);
    const version = id+'.'+file.version;
    if (request.headers.get('X-Drive-Version')===version) return fail(204);
    const data = await get(sheet
      ? '/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : '?alt=media&supportsAllDrives=true');
    if (!data.ok) return fail(502);
    const bytes = await data.arrayBuffer();
    if (bytes.byteLength>limit) return fail(413);
    if (!bytes.byteLength) return fail(502);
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
