/**
 * Cloudflare Pages Function: POST /api/v1/verify-turnstile
 *
 * Verifies a Cloudflare Turnstile response token server-side using
 * TURNSTILE_SECRET_KEY before granting client-side access.
 */

const ALLOWED_ORIGINS = new Set([
  'https://bitsforbrains.org',
  'https://www.bitsforbrains.org',
]);

const MAX_BODY_BYTES = 8 * 1024;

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
  return value.trim().slice(0, maxLen);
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

export async function onRequestGet({ request }) {
  const res = jsonResponse(
    { ok: false, error: 'Use POST with application/json.' },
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

  // Reject silent honeypot submissions
  if (typeof data.website === 'string' && data.website.trim().length > 0) {
    return jsonResponse({ ok: false, code: 'TURNSTILE_FAILED', error: 'Verification failed.' }, 403, request);
  }

  const token = cleanField(data['cf-turnstile-response'], 4096);
  if (!token) {
    return jsonResponse({ ok: false, code: 'TURNSTILE_MISSING', error: 'Complete verification to continue.' }, 400, request);
  }

  const secret = cleanField(env && env.TURNSTILE_SECRET_KEY, 256);
  if (!secret) {
    return jsonResponse(
      { ok: false, code: 'TURNSTILE_NOT_CONFIGURED', error: 'Verification service is not configured.' },
      503,
      request
    );
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  const result = await verifyTurnstile(token, secret, clientIp);
  if (!result || !result.success) {
    const errorCodes = Array.isArray(result && result['error-codes']) ? result['error-codes'] : [];
    return jsonResponse(
      {
        ok: false,
        code: 'TURNSTILE_FAILED',
        turnstile_errors: errorCodes,
        error: 'Verification failed. Please try again.',
      },
      403,
      request
    );
  }

  return jsonResponse({ ok: true }, 200, request);
}
