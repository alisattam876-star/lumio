import { setCors, redis } from './_lib.js';

export default async function handler(req, res) {
  setCors(res);

  const required = [
    'GEMINI_KEY',
    'JWT_SECRET',
    'PASSWORD_PEPPER',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
  ];

  const issues = [];
  required.forEach(k => {
    if (!process.env[k]) issues.push(`${k} missing`);
  });

  let redisOK = false;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      await redis('PING');
      redisOK = true;
    } catch (e) {
      issues.push(`redis: ${e.message}`);
    }
  }

  res.status(issues.length === 0 ? 200 : 500).json({
    ok: issues.length === 0,
    issues,
    redis: redisOK,
    timestamp: Date.now(),
  });
}