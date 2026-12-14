import { createHmac, timingSafeEqual } from 'node:crypto';

const buckets = new Map();

const allowedTopics = new Set([
  'mission', 'teaming', 'technology', 'government', 'accessibility',
  'privacy', 'terms', 'correction', 'general'
]);

function text(value, max) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

function emailIsValid(value) {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function verifyChallenge(token, answer, secret) {
  if (!secret || secret.length < 32 || typeof token !== 'string' || token.length > 500) return false;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))) return false;
  const expected = createHmac('sha256', secret)
    .update(`kpg-challenge-v1.${parts[0]}`)
    .digest();
  const supplied = Buffer.from(parts[1], 'base64url');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return false;
  try {
    const challenge = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const age = Date.now() - challenge.issuedAt;
    return Number.isInteger(challenge.a) && challenge.a >= 2 && challenge.a <= 9 &&
      Number.isInteger(challenge.b) && challenge.b >= 2 && challenge.b <= 9 &&
      typeof challenge.nonce === 'string' && /^[a-f0-9]{32}$/.test(challenge.nonce) &&
      Number.isFinite(age) && age >= 2500 && age <= 15 * 60 * 1000 &&
      Number.isInteger(Number(answer)) && Number(answer) === challenge.a + challenge.b;
  } catch (_) {
    return false;
  }
}

function rateLimited(key) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const recent = (buckets.get(key) || []).filter((time) => now - time < windowMs);
  recent.push(now);
  buckets.set(key, recent);
  return recent.length > 5;
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const allowedOrigin = process.env.ALLOWED_ORIGIN;
  const challengeSecret = process.env.CHALLENGE_SECRET;
  if (!allowedOrigin || !challengeSecret || challengeSecret.length < 32) {
    return response.status(503).json({ ok: false, error: 'Feedback service unavailable' });
  }
  const origin = request.headers.origin;
  if (origin !== allowedOrigin) {
    return response.status(403).json({ ok: false, error: 'Origin not allowed' });
  }
  if (!String(request.headers['content-type'] || '').startsWith('application/json')) {
    return response.status(415).json({ ok: false, error: 'JSON required' });
  }
  if (Number(request.headers['content-length'] || 0) > 16000) {
    return response.status(413).json({ ok: false, error: 'Submission too large' });
  }

  const ip = text(request.headers['x-forwarded-for']?.split(',')[0] || request.socket?.remoteAddress || 'unknown', 100);
  if (rateLimited(ip)) {
    return response.status(429).json({ ok: false, error: 'Too many requests' });
  }

  let body;
  try {
    body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : (request.body || {});
  } catch (_) {
    return response.status(400).json({ ok: false, error: 'Invalid JSON' });
  }
  const honeypot = text(body.company_website, 200);
  const name = text(body.name, 100).replace(/[\r\n]+/g, ' ');
  const replyEmail = text(body.reply_email, 254);
  const organization = text(body.organization, 160).replace(/[\r\n]+/g, ' ');
  const topic = text(body.topic, 40);
  const message = text(body.message, 4000);
  const consent = body.feedback_consent === 'on' || body.feedback_consent === true;
  const challengeToken = body.challenge_token;
  const captchaAnswer = body.captcha_answer;

  if (honeypot) {
    return response.status(400).json({ ok: false, error: 'Verification failed' });
  }
  if (!allowedTopics.has(topic) || !message || !consent || !emailIsValid(replyEmail)) {
    return response.status(400).json({ ok: false, error: 'Invalid submission' });
  }
  if (!verifyChallenge(challengeToken, captchaAnswer, challengeSecret)) {
    return response.status(400).json({ ok: false, error: 'CAPTCHA failed' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const destination = process.env.FEEDBACK_TO;
  const sender = process.env.FEEDBACK_FROM;
  if (!apiKey || !destination || !sender) {
    return response.status(503).json({ ok: false, error: 'Feedback service unavailable' });
  }

  const lines = [
    'KEY PLAYER GROUP WEBSITE FEEDBACK',
    '',
    `Topic: ${topic}`,
    `Name or alias: ${name || 'Not provided'}`,
    `Reply email: ${replyEmail || 'Not provided'}`,
    `Organization: ${organization || 'Not provided'}`,
    `Submitted page: ${text(body.page, 200).replace(/[\r\n]+/g, ' ') || 'Not provided'}`,
    '',
    'Message:',
    message
  ];

  let mailResponse;
  try {
    mailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: sender,
        to: [destination],
        reply_to: replyEmail || undefined,
        subject: `KPG website feedback: ${topic}`,
        text: lines.join('\n')
      })
    });
  } catch (_) {
    return response.status(502).json({ ok: false, error: 'Delivery failed' });
  }

  if (!mailResponse.ok) {
    return response.status(502).json({ ok: false, error: 'Delivery failed' });
  }

  return response.status(200).json({ ok: true });
}
