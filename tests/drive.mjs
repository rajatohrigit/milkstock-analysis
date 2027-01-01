import config from '../google-client.json' with {type:'json'};
import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,exportPKCS8,SignJWT} from 'jose';
import worker from '../worker.js';

const {privateKey,publicKey}=await generateKeyPair('RS256',{extractable:true});
const email='viewer@example.org';
const issuer='https://accounts.google.com';
const logs=[];
const sessions=new Map();
const accessTokens=new Map();
const env={VIEWERS:email,DRIVE_FILE_ID:'abc',
 GOOGLE_SERVICE_ACCOUNT:JSON.stringify({client_email:'reader@example.org',private_key:await exportPKCS8(privateKey)}),
 AUDIT:{batch:async statements=>statements.map(statement=>statement.run()),prepare:sql=>sql.startsWith('INSERT INTO login_access_tokens')?{bind:(token,session)=>({run:()=>accessTokens.set(token,session)})}:sql.startsWith('DELETE FROM login_access_tokens')?{bind:()=>({run:()=>{}})}:sql.startsWith('SELECT email FROM login_access_tokens')?{bind:hash=>({first:()=>({email:sessions.get(accessTokens.get(hash))})})}:sql.startsWith('INSERT INTO login_sessions')?{bind:(hash,email)=>({run:()=>sessions.set(hash,email)})}:sql.startsWith('DELETE FROM login_sessions WHERE token_hash')?{bind:hash=>({run:()=>sessions.delete(hash)})}:sql.startsWith('DELETE FROM login_sessions')?{bind:()=>({run:()=>{}})}:sql.startsWith('SELECT email FROM login_sessions')?{bind:hash=>({first:()=>({email:sessions.get(hash)})})}:sql.startsWith('INSERT INTO viewer_activity')?{bind:()=>({run:()=>({success:true})})}:sql.startsWith('SELECT')?{bind:()=>({first:()=>null})}:({bind:(...args)=>({run:()=>{logs.push(args);return {success:true}}})})}};
let downloads=0,version='1',checksum;
globalThis.fetch=async input=>{
 const url=String(input);
 if(url==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[await exportJWK(publicKey)]});
 if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'fake',expires_in:3600});
 if(url.includes('fields='))return Response.json({name:'stock.csv',version,sha256Checksum:checksum});
 assert.match(url,/abc\?alt=media/);
 downloads++;
 return new Response('a,b');
};
const call=(jwt='',previous='')=>worker.fetch(new Request('https://example.org/api/workbook',{headers:{
 Cookie:jwt,'X-Drive-Version':previous}}),env);
const sign=(aud,verified=true,iss=issuer)=>new SignJWT({email,email_verified:verified}).setSubject('123').setIssuer(iss).setAudience(aud).setExpirationTime('2m').setProtectedHeader({alg:'RS256'}).sign(privateKey);
const requestSession=(method,credential='',cookie='',origin='https://example.org')=>worker.fetch(new Request('https://example.org/api/session',{method,headers:{Origin:origin,Authorization:'Bearer '+credential,Cookie:cookie}}),env);
assert.equal((await requestSession('POST',await sign(config.clientId,false))).status,403);
assert.equal((await requestSession('POST',await sign(config.clientId,true,'https://example.org'))).status,403);
assert.equal((await requestSession('POST',await sign('other'))).status,403);
assert.equal((await requestSession('POST',await sign(config.clientId),'','https://other.example')).status,403);
const login=await requestSession('POST',await sign(config.clientId));
assert.equal(login.status,204);
assert.match(login.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict/);
const cookies=login.headers.getSetCookie().map(cookie=>cookie.split(';')[0]);
const refreshCookie=cookies.find(cookie=>cookie.startsWith('__Host-milkstock='));
const renewed=await requestSession('GET','',refreshCookie);
assert.equal(renewed.status,204);
const token=refreshCookie+'; '+renewed.headers.get('Set-Cookie').split(';')[0];
assert.equal((await requestSession('GET','',token)).status,204);
assert.equal((await call()).status,403);
env.VIEWERS='other@example.org';
assert.equal((await call(token)).status,403);
assert.equal(downloads,0);
env.VIEWERS=email;
const first=await call(token);
assert.equal(await first.text(),'a,b');
const previous=first.headers.get('X-Drive-Version');
assert.equal((await call(token,previous)).status,204);
assert.equal(downloads,1);
assert.deepEqual(logs,[[email,'abc','1']]);
version='2';
checksum='0'.repeat(64);
assert.equal((await call(token,previous)).status,503);
assert.equal(logs.length,1);
checksum=undefined;
assert.equal((await call(token,previous)).status,200);
assert.deepEqual(logs[1],[email,'abc','2']);
assert.equal((await requestSession('DELETE','',''+token)).status,204);
assert.equal((await call(token)).status,403);
console.log('Drive access, polling and audit checks passed.');

