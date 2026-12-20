import { preflight, getToken, b64urlDecode, redis } from '../_lib.js';

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  try {
    const token = getToken(req);
    if (token) {
      try {
        const [payload] = token.split('.');
        const data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
        await redis('DEL', `session:${data.jti}`);
      } catch {}
    }
    res.status(200).json({ ok: true });
  } catch {
    res.status(200).json({ ok: true });
  }
}