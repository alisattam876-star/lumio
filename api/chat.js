import {
  preflight, getIp, getToken, validateToken,
  checkRate, callGemini
} from './_lib.js';

const RATE = { limit: 20, window: 60 };

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  try {
    const session = await validateToken(getToken(req));
    if (!session) return res.status(401).json({ error: 'unauthorized' });

    const ip = getIp(req);
    if (!(await checkRate(`chat:${ip}`, RATE)))
      return res.status(429).json({ error: 'too_many_requests' });

    const { prompt, tool } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || prompt.length > 8000)
      return res.status(400).json({ error: 'invalid_prompt' });

    const text = await callGemini(prompt, tool || 'assistant');
    res.status(200).json({ text });
  } catch (err) {
    res.status(500).json({ error: 'server_error', detail: err.message });
  }
}