import {
  preflight, getIp, checkRate, hashPassword,
  b64url, redis, issueToken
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
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ error: 'invalid_email' });
    if (!password || password.length < 8)
      return res.status(400).json({ error: 'weak_password' });

    const key = `user:${email.toLowerCase()}`;
    if (await redis('GET', key))
      return res.status(409).json({ error: 'email_exists' });

    const salt = b64url(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPassword(password, salt, process.env.PASSWORD_PEPPER);
    await redis('SET', key, JSON.stringify({ salt, hash, createdAt: Date.now() }));

    const token = await issueToken(email);
    res.status(201).json({ token, email });
  } catch (err) {
    res.status(500).json({ error: 'server_error', detail: err.message });
  }
}