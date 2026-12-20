import {
  preflight, getIp, checkRate, hashPassword, redis, issueToken
} from '../_lib.js';

const RATE = { limit: 8, window: 60 };

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  try {
    const ip = getIp(req);
    if (!(await checkRate(`auth:${ip}`, RATE)))
      return res.status(429).json({ error: 'too_many_requests' });

    const { email, password } = req.body || {};
    const raw = await redis('GET', `user:${(email || '').toLowerCase()}`);
    if (!raw) return res.status(401).json({ error: 'invalid_credentials' });

    const user = JSON.parse(raw);
    const hash = await hashPassword(password, user.salt, process.env.PASSWORD_PEPPER);
    if (hash !== user.hash)
      return res.status(401).json({ error: 'invalid_credentials' });

    const token = await issueToken(email);
    res.status(200).json({ token, email });
  } catch (err) {
    res.status(500).json({ error: 'server_error', detail: err.message });
  }
}