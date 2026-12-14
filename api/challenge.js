import { createHmac, randomBytes, randomInt } from 'node:crypto';

export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const secret = process.env.CHALLENGE_SECRET;
  if (!secret || secret.length < 32 || !process.env.ALLOWED_ORIGIN ||
      !process.env.FEEDBACK_TO || !process.env.FEEDBACK_FROM || !process.env.RESEND_API_KEY) {
    return response.status(503).json({ error: 'Verification service unavailable' });
  }

  const a = randomInt(2, 10);
  const b = randomInt(2, 10);
  const payload = Buffer.from(JSON.stringify({
    a,
    b,
    issuedAt: Date.now(),
    nonce: randomBytes(16).toString('hex')
  })).toString('base64url');
  const signature = createHmac('sha256', secret)
    .update(`kpg-challenge-v1.${payload}`)
    .digest('base64url');

  return response.status(200).json({
    question: `What is ${a} + ${b}?`,
    token: `${payload}.${signature}`
  });
}
