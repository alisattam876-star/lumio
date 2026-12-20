import { preflight, getToken, validateToken } from '../_lib.js';

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  try {
    const session = await validateToken(getToken(req));
    if (!session) return res.status(401).json({ error: 'unauthorized' });
    res.status(200).json({ ok: true, email: session.email });
  } catch (err) {
    res.status(500).json({ error: 'server_error' });
  }
}