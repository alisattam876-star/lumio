// ============================================================
// Lumio — Shared library
// ============================================================

const GEMINI_MODEL = 'gemini-2.0-flash';
const SESSION_TTL = 60 * 60 * 12;

// ---------- Upstash Redis (REST) ----------
export async function redis(...args) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) throw new Error('upstash_env_missing');

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });

  if (!res.ok) throw new Error(`redis_${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(`redis:${data.error}`);
  return data.result;
}

// ---------- Base64URL ----------
export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------- Crypto ----------
export async function hashPassword(password, salt, pepper) {
  const enc = new TextEncoder();
  const data = enc.encode(`${salt}:${password}:${pepper}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return b64url(new Uint8Array(buf));
}

export async function sign(payload, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return b64url(new Uint8Array(sig));
}

export async function verify(payload, sig, secret) {
  const expected = await sign(payload, secret);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  }
  return diff === 0;
}

// ---------- JWT ----------
export async function issueToken(email) {
  const jti = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ email, exp, jti })));
  const sig = await sign(payload, process.env.JWT_SECRET);

  await redis('SET', `session:${jti}`, JSON.stringify({ email, exp }), 'EX', SESSION_TTL);
  return `${payload}.${sig}`;
}

export async function validateToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!(await verify(payload, sig, process.env.JWT_SECRET))) return null;

  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
  } catch { return null; }

  if (Math.floor(Date.now() / 1000) > data.exp) return null;
  const session = await redis('GET', `session:${data.jti}`);
  if (!session) return null;
  return data;
}

// ---------- Rate limiting ----------
export async function checkRate(ip, cfg) {
  const key = `rate:${ip}`;
  const now = Math.floor(Date.now() / 1000);
  const raw = await redis('GET', key);
  let rec = raw ? JSON.parse(raw) : { count: 0, reset: now + cfg.window };
  if (now > rec.reset) rec = { count: 0, reset: now + cfg.window };
  rec.count++;
  await redis('SET', key, JSON.stringify(rec), 'EX', Math.max(60, rec.reset - now + 60));
  return rec.count <= cfg.limit;
}

// ---------- Gemini ----------
const SYSTEM_PROMPTS = {
  assistant: 'أنت Lumio، مساعد ذكي هادئ ودقيق. أجب بإيجاز ووضوح وباللغة التي يكتب بها المستخدم.',
  write: 'أنت مساعد كتابة محترف. اكتب محتوى عالي الجودة ومنظم.',
  research: 'أنت محلل بحثي. قدّم تحليلاً منظماً بنقاط واضحة.',
  image: 'أنت مساعد تصميم. صف الصور واقترح أفكاراً بصرية عملية.',
  pdf: 'أنت مساعد ملفات. ساعد في تحليل وتلخيص المحتوى.',
  code: 'أنت مساعد برمجة. اكتب كوداً نظيفاً مع شرح مختصر.',
};

export async function callGemini(prompt, tool) {
  const system = SYSTEM_PROMPTS[tool] || SYSTEM_PROMPTS.assistant;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': process.env.GEMINI_KEY,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${system}\n\nطلب المستخدم: ${prompt}` }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`gemini_${res.status}: ${body.slice(0, 150)}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || 'لا توجد استجابة';
}

// ---------- Helpers ----------
export function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() ||
         req.headers['x-real-ip'] || 'unknown';
}

export function getToken(req) {
  const a = req.headers.authorization || '';
  return a.startsWith('Bearer ') ? a.slice(7) : null;
}

export function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export function preflight(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}