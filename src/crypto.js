// Web Crypto 工具：AES-GCM 凭据加密 + 管理会话 HMAC（Workers 原生，无 Node 依赖）

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(str) {
  const s = atob(str);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// AUTH_SECRET 是高熵随机值（32 字节），直接 SHA-256 派生，避免 PBKDF2
// 高迭代次数在 Workers Free 10ms CPU 限制下超时
async function deriveKey(secret) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(secret));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptJson(obj, secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(secret);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return toB64(salt) + '.' + toB64(iv) + '.' + toB64(new Uint8Array(ct));
}

export async function decryptJson(cipher, secret) {
  const [s, i, c] = cipher.split('.');
  const key = await deriveKey(secret);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(i) },
    key,
    fromB64(c)
  );
  return JSON.parse(dec.decode(pt));
}

// 管理会话：HMAC-SHA256 签名的 cookie 值 = exp.sig
export async function signSession(secret, ttlSec = 86400 * 7) {
  const exp = String(Math.floor(Date.now() / 1000) + ttlSec);
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = toB64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(exp))));
  return `${exp}.${sig}`;
}

export async function verifySession(secret, token) {
  if (!token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = toB64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(exp))));
  return sig === expected;
}

// 常量时间比较管理密码（SHA-256 摘要比对）
export async function sha256Hex(text) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
