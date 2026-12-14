/**
 * Cloudflare Pages Function: POST /api/v1/contact
 *
 * Receives human contact form submissions from bitsforbrains.org,
 * verifies the Cloudflare Turnstile token server-side, validates input,
 * and delivers the message to info@bitsforbrains.org via Resend (and/or
 * an optional intake webhook).
 *
 * Required Cloudflare Pages Environment Variables (Secrets):
 *   TURNSTILE_SECRET_KEY  - Secret key from Cloudflare Turnstile dashboard
 *   RESEND_API_KEY        - API key from resend.com (with bitsforbrains.org verified)
 *
 * Optional Environment Variables:
 *   CONTACT_TO_EMAIL      - Defaults to "info@bitsforbrains.org"
 *   MAIL_FROM             - Defaults to "Bits for Brains <noreply@bitsforbrains.org>"
 *   INTAKE_WEBHOOK_URL    - Optional Slack/Discord/Zapier webhook URL for backup logging
 */

const ALLOWED_ORIGINS = new Set([
  'https://bitsforbrains.org',
  'https://www.bitsforbrains.org',
]);

const MAX_BODY_BYTES = 32 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  let allowOrigin = 'https://bitsforbrains.org';
  if (
    ALLOWED_ORIGINS.has(origin) ||
    origin.endsWith('.pages.dev') ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  ) {
    allowOrigin = origin;
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Vary': 'Origin',
  };
}

function jsonResponse(payload, status, request) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...getCorsHeaders(request),
    },
  });
}

function cleanField(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function verifyTurnstile(token, secret, ip) {
  const formData = new FormData();
  formData.append('secret', String(secret).trim());
  formData.append('response', String(token).trim());
  if (ip) formData.append('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: formData,
  });
  let parsed = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = null;
  }
  if (parsed && typeof parsed === 'object') {
    return parsed;
  }
  return { success: false, 'error-codes': ['siteverify-http-' + res.status] };
}

export async function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function onRequestHead({ request }) {
  return new Response(null, {
    status: 405,
    headers: {
      Allow: 'POST, OPTIONS',
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...getCorsHeaders(request),
    },
  });
}

export async function onRequestGet({ request }) {
  const res = jsonResponse(
    { ok: false, error: 'Use POST with application/json to submit a contact inquiry.' },
    405,
    request
  );
  res.headers.set('Allow', 'POST, OPTIONS');
  return res;
}

export async function onRequestPost({ request, env }) {
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return jsonResponse({ ok: false, error: 'Content-Type must be application/json.' }, 415, request);
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: 'Unable to read request body.' }, 400, request);
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Payload too large.' }, 413, request);
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400, request);
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return jsonResponse({ ok: false, error: 'Expected a JSON object.' }, 400, request);
  }

  // Silent honeypot trap for automated spam bots
  if (typeof data.website === 'string' && data.website.trim().length > 0) {
    return jsonResponse(
      { ok: true, id: 'b4b-accepted', received_at: new Date().toISOString() },
      200,
      request
    );
  }

  const firstName = cleanField(data.firstName, 80);
  const lastName = cleanField(data.lastName, 80);
  const email = cleanField(data.email, 160);
  const organization = cleanField(data.organization, 140);
  const topic = cleanField(data.topic, 80) || 'Research Collaboration';
  const fleet = cleanField(data.fleet, 120);
  const message = cleanField(data.message, 8000);
  const turnstileToken = cleanField(data['cf-turnstile-response'], 4096);

  if (!firstName || !lastName) {
    return jsonResponse({ ok: false, error: 'Please enter your first and last name.' }, 400, request);
  }
  if (!EMAIL_RE.test(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid email address.' }, 400, request);
  }
  if (!message) {
    return jsonResponse({ ok: false, error: 'Please include a message.' }, 400, request);
  }

  // Server-side Cloudflare Turnstile verification
  const turnstileSecret = cleanField(env && env.TURNSTILE_SECRET_KEY, 256);
  if (!turnstileSecret) {
    return jsonResponse(
      {
        ok: false,
        code: 'TURNSTILE_NOT_CONFIGURED',
        error: 'Server verification is not yet configured. Please email info@bitsforbrains.org directly.',
      },
      503,
      request
    );
  }
  if (!turnstileToken) {
    return jsonResponse(
      { ok: false, error: 'Please complete the Cloudflare verification check.' },
      400,
      request
    );
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  const verifyResult = await verifyTurnstile(turnstileToken, turnstileSecret, clientIp);
  if (!verifyResult || !verifyResult.success) {
    const errorCodes = Array.isArray(verifyResult && verifyResult['error-codes'])
      ? verifyResult['error-codes']
      : [];
    const isSecretError =
      errorCodes.includes('invalid-input-secret') || errorCodes.includes('missing-input-secret');
    return jsonResponse(
      {
        ok: false,
        code: isSecretError ? 'TURNSTILE_SECRET_INVALID' : 'TURNSTILE_FAILED',
        turnstile_errors: errorCodes,
        error: isSecretError
          ? 'Server Turnstile secret key is invalid (check TURNSTILE_SECRET_KEY in Cloudflare Pages Secrets).'
          : 'Cloudflare verification failed or expired. Please verify again.',
      },
      isSecretError ? 500 : 403,
      request
    );
  }

  const intakeId = 'b4b-msg-' + crypto.randomUUID().slice(0, 8);
  const receivedAt = new Date().toISOString();
  const recipient = (env && env.CONTACT_TO_EMAIL) || 'info@bitsforbrains.org';
  const fromAddress = (env && env.MAIL_FROM) || 'Bits for Brains <noreply@bitsforbrains.org>';
  const subject = `[Bits for Brains · ${topic}] ${organization ? organization + ' — ' : ''}${firstName} ${lastName}`;

  const textBody = [
    `Intake ID: ${intakeId}`,
    `Received: ${receivedAt}`,
    `Name: ${firstName} ${lastName}`,
    `Email: ${email}`,
    organization ? `Organization: ${organization}` : null,
    `Topic: ${topic}`,
    fleet ? `Setup / Context: ${fleet}` : null,
    '',
    'Message:',
    message,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;color:#1A1A18;line-height:1.6;max-width:620px;">
      <p style="font-size:12px;color:#62615A;margin:0 0 12px;">Bits for Brains Contact Intake &middot; ${escapeHtml(intakeId)} &middot; ${escapeHtml(receivedAt)}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:14px;">
        <tr><td style="padding:6px 10px 6px 0;color:#62615A;width:130px;"><strong>Name</strong></td><td style="padding:6px 0;">${escapeHtml(firstName)} ${escapeHtml(lastName)}</td></tr>
        <tr><td style="padding:6px 10px 6px 0;color:#62615A;"><strong>Email</strong></td><td style="padding:6px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
        ${organization ? `<tr><td style="padding:6px 10px 6px 0;color:#62615A;"><strong>Organization</strong></td><td style="padding:6px 0;">${escapeHtml(organization)}</td></tr>` : ''}
        <tr><td style="padding:6px 10px 6px 0;color:#62615A;"><strong>Topic</strong></td><td style="padding:6px 0;">${escapeHtml(topic)}</td></tr>
        ${fleet ? `<tr><td style="padding:6px 10px 6px 0;color:#62615A;"><strong>Context</strong></td><td style="padding:6px 0;">${escapeHtml(fleet)}</td></tr>` : ''}
      </table>
      <div style="padding:14px 16px;background:#FAF9F5;border:1px solid #C7C3B7;border-radius:6px;white-space:pre-wrap;font-size:14px;">${escapeHtml(message)}</div>
    </div>
  `.trim();

  let delivered = false;
  const deliveryErrors = [];

  if (env && env.RESEND_API_KEY) {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [recipient],
        reply_to: email,
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (emailRes.ok) {
      delivered = true;
    } else {
      deliveryErrors.push('resend-' + emailRes.status);
    }
  }

  if (env && env.INTAKE_WEBHOOK_URL) {
    const whRes = await fetch(env.INTAKE_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'human_contact',
        intake_id: intakeId,
        received_at: receivedAt,
        firstName,
        lastName,
        email,
        organization,
        topic,
        fleet,
        message,
      }),
    });
    if (whRes.ok) {
      delivered = true;
    } else {
      deliveryErrors.push('webhook-' + whRes.status);
    }
  }

  if (!delivered) {
    const hasProvider = Boolean((env && env.RESEND_API_KEY) || (env && env.INTAKE_WEBHOOK_URL));
    return jsonResponse(
      {
        ok: false,
        code: hasProvider ? 'DELIVERY_FAILED' : 'DELIVERY_NOT_CONFIGURED',
        error: 'Unable to deliver message right now. Please use the Email App fallback to reach info@bitsforbrains.org.',
        details: deliveryErrors,
      },
      hasProvider ? 502 : 503,
      request
    );
  }

  return jsonResponse(
    {
      ok: true,
      id: intakeId,
      received_at: receivedAt,
      recipient,
    },
    200,
    request
  );
}
