import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,exportPKCS8,SignJWT} from 'jose';
import {onRequest} from '../functions/api/workbook.js';

const {privateKey,publicKey}=await generateKeyPair('RS256',{extractable:true});
const email='viewer@example.org';
const issuer='https://example.cloudflareaccess.com';
const logs=[];
const env={ACCESS_ISSUER:issuer,ACCESS_AUD:'dashboard',VIEWERS:email,DRIVE_FILE_ID:'abc',
 GOOGLE_SERVICE_ACCOUNT:JSON.stringify({client_email:'reader@example.org',private_key:await exportPKCS8(privateKey)}),
 AUDIT:{prepare:()=>({bind:(...args)=>({run:()=>{logs.push(args);return {success:true}}})})}};
let downloads=0,version='1';
globalThis.fetch=async input=>{
 const url=String(input);
 if(url.startsWith(issuer))return Response.json({keys:[await exportJWK(publicKey)]});
 if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'fake',expires_in:3600});
 if(url.includes('fields='))return Response.json({name:'stock.csv',version});
 assert.match(url,/abc\?alt=media/);
 downloads++;
 return new Response('a,b');
};
const call=(jwt='',previous='')=>onRequest({env,request:new Request('https://example.org/api/workbook',{headers:{
 'Cf-Access-Jwt-Assertion':jwt,'X-Drive-Version':previous}})});
const sign=aud=>new SignJWT({email}).setIssuer(issuer).setAudience(aud).setExpirationTime('2m').setProtectedHeader({alg:'RS256'}).sign(privateKey);
const token=await sign('dashboard');
assert.equal((await call()).status,403);
assert.equal((await call(await sign('other'))).status,403);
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
assert.equal((await call(token,previous)).status,200);
assert.deepEqual(logs[1],[email,'abc','2']);
env.AUDIT.prepare=()=>{throw Error()};
assert.equal((await call(token)).status,503);
console.log('Drive access, polling and audit checks passed.');
