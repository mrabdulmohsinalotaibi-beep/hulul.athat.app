import { normalizeEmail } from './roles.mjs';

const encoder = new TextEncoder();
const bytes = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
const decoded = value => JSON.parse(new TextDecoder().decode(bytes(value)));
let cached = null;

// Configuration is read only from Worker bindings, not the request or JWT.
export async function verifiedAccessEmail(request, env, fetchKeys = fetch) {
  try {
    const { ACCESS_ISSUER: issuer, ACCESS_AUD: audience } = env;
    if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer || '') || typeof audience !== 'string' || !audience) return null;
    const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
    const cookies = (request.headers.get('Cookie') || '').split(';').map(x=>x.trim()).filter(x=>x.startsWith('CF_Authorization='));
    // Cloudflare's browser cookie contains the same signed application JWT.
    // Never use unsigned email headers, and do not fall back from an invalid header.
    const token = assertion || (cookies.length===1 ? cookies[0].slice('CF_Authorization='.length) : '');
    if (token.length > 16000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
    const [h,p,s] = token.split('.');
    const header = decoded(h), claims = decoded(p), now = Date.now()/1000;
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || claims.iss !== issuer ||
        !(typeof claims.aud==='string' ? claims.aud===audience : Array.isArray(claims.aud)&&claims.aud.includes(audience)) ||
        !Number.isFinite(claims.exp) || claims.exp <= now || (claims.iat!==undefined&&(!Number.isFinite(claims.iat)||claims.iat>now+60)) || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now))) return null;
    const email = normalizeEmail(claims.email);
    if (!email) return null;
    if (!cached || cached.issuer !== issuer || cached.until <= now || (!cached.keys.some(k=>k.kid===header.kid)&&cached.loaded+60<=now)) {
      const response = await fetchKeys(issuer + '/cdn-cgi/access/certs',{redirect:'error'});
      if (!response.ok) return null;
      const {keys} = await response.json();
      if (!Array.isArray(keys)) return null;
      cached = {issuer, loaded:now, until:now+300, keys};
    }
    const jwk = cached.keys.find(k => k.kid === header.kid && k.kty === 'RSA' && (!k.alg || k.alg === 'RS256'));
    if (!jwk) return null;
    const alg = {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
    const key = await crypto.subtle.importKey('jwk',jwk,alg,false,['verify']);
    return await crypto.subtle.verify(alg,key,bytes(s),encoder.encode(h+'.'+p)) ? email : null;
  } catch { return null; }
}

// Cloudflare, not an HTTP header or client input, creates the authenticated
// execution context. Also keep JWT verification for routes without ctx.access.
export async function accessIdentityEmail(request, env, ctx) {
  const auth=ctx?.access;
  const expected=env.ACCESS_AUD;
  if (auth && typeof expected==='string' && expected && auth.aud===expected) {
    try {
      const email=normalizeEmail((await auth.getIdentity())?.email);
      if(email)return email;
    } catch { /* Fall back only to a verifiable, signed application token. */ }
  }
  return verifiedAccessEmail(request,env);
}
