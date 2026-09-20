import assert from 'node:assert/strict';
import {registerHooks,createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),ts=createRequire(import.meta.url)('typescript');
globalThis.__accessTestEnv={
 GOOGLE_CLIENT_ID:'test-client.apps.googleusercontent.com',
 GOOGLE_CLIENT_SECRET:'test-google-secret',
 GOOGLE_SESSION_SECRET:'test-session-secret-at-least-32-chars',
 GOOGLE_REDIRECT_URI:'https://snowglo.test/auth/google/callback',
};
globalThis.__accessTestHeaders=new Headers();
registerHooks({
 resolve(specifier,context,next){
  if(['cloudflare:workers','next/headers','next/navigation'].includes(specifier))return {url:'test:'+specifier,shortCircuit:true};
  if(specifier.startsWith('@/'))specifier=pathToFileURL(root+specifier.slice(2)).href;
  try{return next(specifier,context);}catch(error){if(specifier.startsWith('.')||specifier.startsWith('file:')){for(const extension of ['.ts','.js'])try{return next(specifier+extension,context);}catch{}}throw error;}
 },
 load(url,context,next){
  if(url==='test:cloudflare:workers')return {format:'module',source:'export const env=globalThis.__accessTestEnv;',shortCircuit:true};
  if(url==='test:next/headers')return {format:'module',source:'export async function headers(){return globalThis.__accessTestHeaders;}',shortCircuit:true};
  if(url==='test:next/navigation')return {format:'module',source:'export function redirect(url){throw new Error("Redirect: "+url);}',shortCircuit:true};
  if(url.startsWith('file:')&&url.endsWith('.ts')&&!url.includes('/node_modules/'))return {format:'module',source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};
  return next(url,context);
 }
});

const google=await import('../app/google-auth.ts');
const site=await import('../app/site-auth.ts');
const chatgpt=await import('../app/chatgpt-auth.ts');

assert.equal(google.googleUserKey('118234'),'google:118234');
assert.equal(google.GOOGLE_CALLBACK_PATH,'/auth/google/callback');
assert.notEqual(google.GOOGLE_CALLBACK_PATH,'/callback');
assert.equal(google.googleSignInPath('/account'),'/auth/google?return_to=%2Faccount');
assert.equal(google.googleSignInPath('https://evil.test'),'/auth/google?return_to=%2F');
assert.equal(chatgpt.safeRelativeReturnPath('/auth/google/callback'),'/');
assert.equal(chatgpt.safeRelativeReturnPath('/callback'),'/');

const user=google.userFromGoogleClaims({
 sub:'118234',
 email:'ada@example.test',
 email_verified:true,
 name:'Ada Example',
});
assert.equal(user.userId,'google:118234');
assert.equal(user.email,'ada@example.test');
assert.equal(user.displayName,'Ada Example');
assert.equal(user.provider,'google');
assert.throws(()=>google.userFromGoogleClaims({sub:'118234',email:'ada@example.test',email_verified:false}),/not verified/);
assert.throws(()=>google.userFromGoogleClaims({sub:'118234',email_verified:true}),/missing an email/);

const cookie=await google.issueGoogleSessionCookie(user);
assert.match(cookie,/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
globalThis.__accessTestHeaders=new Headers({cookie:`${google.GOOGLE_SESSION_COOKIE}=${cookie}`});
const fromCookie=await google.getGoogleUser();
assert.equal(fromCookie?.userId,'google:118234');
assert.equal(fromCookie?.email,'ada@example.test');

const siteUser=await site.getSiteUser();
assert.equal(siteUser?.provider,'google');
assert.equal(siteUser?.userId,'google:118234');

globalThis.__accessTestHeaders=new Headers({
 'oai-authenticated-user-id':'chatgpt-user',
 'oai-authenticated-user-email':'chatgpt@example.test',
 cookie:`${google.GOOGLE_SESSION_COOKIE}=${cookie}`,
});
// The oai-authenticated-user-* headers are untrusted client input and never
// confer identity, even when present: the verified Google session wins.
const verifiedWins=await site.getSiteUser();
assert.equal(verifiedWins?.provider,'google');
assert.equal(verifiedWins?.userId,'google:118234');

const tampered=cookie.slice(0,-2)+'aa';
globalThis.__accessTestHeaders=new Headers({cookie:`${google.GOOGLE_SESSION_COOKIE}=${tampered}`});
assert.equal(await google.getGoogleUser(),null);

const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
jwk.kid='test-key';jwk.alg='RS256';jwk.use='sig';
function b64url(bytes){let bin='';for(const b of bytes)bin+=String.fromCharCode(b);return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');}
async function signJwt(payload){
 const header=b64url(new TextEncoder().encode(JSON.stringify({alg:'RS256',kid:'test-key',typ:'JWT'})));
 const body=b64url(new TextEncoder().encode(JSON.stringify(payload)));
 const sig=new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(header+'.'+body)));
 return header+'.'+body+'.'+b64url(sig);
}
const now=Math.floor(Date.now()/1000);
const idToken=await signJwt({
 iss:'https://accounts.google.com',aud:'test-client.apps.googleusercontent.com',sub:'118234',
 email:'ada@example.test',email_verified:true,name:'Ada Example',nonce:'abc123',exp:now+300,iat:now,
});
const claims=await google.verifyGoogleIdToken(idToken,{audience:'test-client.apps.googleusercontent.com',nonce:'abc123',jwks:{keys:[jwk]}});
assert.equal(claims.sub,'118234');
await assert.rejects(google.verifyGoogleIdToken(idToken,{audience:'test-client.apps.googleusercontent.com',nonce:'wrong',jwks:{keys:[jwk]}}),/nonce/);

globalThis.__accessTestEnv.GOOGLE_CLIENT_ID='';
globalThis.__accessTestEnv.GOOGLE_CLIENT_SECRET='';
assert.equal(google.isGoogleConfigured(),false);
const unconfigured=await google.startGoogleAuthorization(new Request('https://snowglo.test/auth/google?return_to=/account'));
assert.equal(unconfigured.status,302);
assert.match(unconfigured.headers.get('location'),/error=google_unconfigured/);
assert.match(unconfigured.headers.get('location'),/\/signin/);

globalThis.__accessTestEnv.GOOGLE_CLIENT_ID='test-client.apps.googleusercontent.com';
globalThis.__accessTestEnv.GOOGLE_CLIENT_SECRET='test-google-secret';
const started=await google.startGoogleAuthorization(new Request('https://snowglo.test/auth/google?return_to=/account'));
assert.equal(started.status,302);
const location=new URL(started.headers.get('location'));
assert.equal(location.origin,'https://accounts.google.com');
assert.equal(location.searchParams.get('client_id'),'test-client.apps.googleusercontent.com');
assert.equal(location.searchParams.get('redirect_uri'),'https://snowglo.test/auth/google/callback');
assert.equal(location.searchParams.get('response_type'),'code');
assert.equal(location.searchParams.get('code_challenge_method'),'S256');
assert.ok(location.searchParams.get('state'));
assert.ok(location.searchParams.get('nonce'));
assert.doesNotMatch(location.pathname,/^\/callback$/);
const setCookie=started.headers.getSetCookie?.()||[started.headers.get('set-cookie')];
assert.ok(setCookie.some(v=>v&&v.startsWith(google.GOOGLE_OIDC_COOKIE+'=')));

const prefetch=await google.startGoogleAuthorization(new Request('https://snowglo.test/auth/google',{headers:{'next-router-prefetch':'1'}}));
assert.equal(prefetch.status,204);

const crossSite=await google.startGoogleAuthorization(new Request('https://snowglo.test/auth/google',{headers:{'sec-fetch-site':'cross-site'}}));
assert.equal(crossSite.status,403);

const missingState=await google.finishGoogleAuthorization(new Request('https://snowglo.test/auth/google/callback?code=abc&state=nope'));
assert.equal(missingState.status,302);
assert.match(missingState.headers.get('location'),/error=google_state/);

console.log('Passed: Google sub mapping; verified email; session cookie; SIWC precedence; reserved callback avoided; OIDC start; ID token verify; unconfigured and CSRF failure paths.');
