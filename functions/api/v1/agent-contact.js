/**
 * Cloudflare Pages Function: POST /api/v1/agent-contact
 *
 * Structured machine-readable intake endpoint declared in /.well-known/agent.json
 * (A2A-AgentCard/1.0, MCP-Contact/1.0, HTTP/JSON). Exempt from CAPTCHA/Turnstile
 * per agent.json policies, and enforces required operator identification and
 * authorization_scope fields before delivering to agents@bitsforbrains.org.
 *
 * Required Cloudflare Pages Environment Variables (Secrets):
 *   RESEND_API_KEY       - API key from resend.com (with bitsforbrains.org verified)
 *                          (or AGENT_WEBHOOK_URL / INTAKE_WEBHOOK_URL)
 *
 * Optional Environment Variables:
 *   AGENT_TO_EMAIL       - Defaults to "agents@bitsforbrains.org"
 *   MAIL_FROM            - Defaults to "Bits for Brains Agent Intake <noreply@bitsforbrains.org>"
 *   AGENT_WEBHOOK_URL    - Optional dedicated webhook URL for agent submissions
 *   INTAKE_WEBHOOK_URL   - Fallback webhook URL shared with /api/v1/contact
 */

const MAX_BODY_BYTES = 64 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DOMAIN_RE = /^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i;

const ALLOWED_TOPICS = new Map([
  ['research collaboration', 'Research Collaboration'],
  ['responsible disclosure', 'Responsible Disclosure'],
  ['evaluation access', 'Evaluation Access'],
  ['multi-agent incident', 'Multi-Agent Incident'],
  ['general inquiry', 'General Inquiry'],
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, User-Agent, X-Agent-Identifier',
};

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...CORS_HEADERS,
    },
  });
}

function cleanString(value, maxLen) {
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

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestHead() {
  return new Response(null, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...CORS_HEADERS,
    },
  });
}

export async function onRequestGet() {
  return jsonResponse(
    {
      service: 'Bits for Brains Agentic Intake',
      protocol: 'A2A-AgentCard/1.0',
      schema_url: 'https://bitsforbrains.org/.well-known/agent.json',
      method: 'POST',
      content_type: 'application/json',
      required_fields: [
        'agent_identifier',
        'operator_contact',
        'model_family',
        'topic',
        'message',
        'authorization_scope',
      ],
      allowed_topics: Array.from(ALLOWED_TOPICS.values()),
      email_fallback: 'agents@bitsforbrains.org',
      human_escalation: 'info@bitsforbrains.org',
    },
    200
  );
}

export async function onRequestPost({ request, env }) {
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return jsonResponse(
      {
        ok: false,
        error: 'Content-Type must be application/json.',
        schema_url: 'https://bitsforbrains.org/.well-known/agent.json',
      },
      415
    );
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: 'Unable to read request body.' }, 400);
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Payload exceeds 64 KB limit.' }, 413);
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return jsonResponse({ ok: false, error: 'Expected a JSON object.' }, 400);
  }

  const agentIdentifier = cleanString(data.agent_identifier, 240);
  const operatorContact = cleanString(data.operator_contact, 200);
  const modelFamily = cleanString(data.model_family, 160);
  const rawTopic = cleanString(data.topic, 80);
  const authorizationScope = cleanString(data.authorization_scope, 600);

  let messageText = '';
  if (typeof data.message === 'string') {
    messageText = cleanString(data.message, 16000);
  } else if (data.message && typeof data.message === 'object') {
    try {
      messageText = JSON.stringify(data.message, null, 2).slice(0, 16000);
    } catch {
      messageText = '';
    }
  }

  const missing = [];
  if (!agentIdentifier) missing.push('agent_identifier');
  if (!operatorContact) missing.push('operator_contact');
  if (!modelFamily) missing.push('model_family');
  if (!rawTopic) missing.push('topic');
  if (!messageText) missing.push('message');
  if (!authorizationScope) missing.push('authorization_scope');

  if (missing.length > 0) {
    return jsonResponse(
      {
        ok: false,
        error: 'Missing required fields per /.well-known/agent.json oversight policy.',
        missing_fields: missing,
        schema_url: 'https://bitsforbrains.org/.well-known/agent.json',
      },
      400
    );
  }

  if (!EMAIL_RE.test(operatorContact) && !DOMAIN_RE.test(operatorContact)) {
    return jsonResponse(
      {
        ok: false,
        error: 'operator_contact must be a verified human operator email address or institutional domain.',
      },
      400
    );
  }

  const normalizedTopic = ALLOWED_TOPICS.get(rawTopic.toLowerCase());
  if (!normalizedTopic) {
    return jsonResponse(
      {
        ok: false,
        error: 'Invalid topic value.',
        allowed_topics: Array.from(ALLOWED_TOPICS.values()),
      },
      400
    );
  }

  const intakeId = 'b4b-agent-' + crypto.randomUUID().slice(0, 8);
  const receivedAt = new Date().toISOString();
  const recipient = (env && env.AGENT_TO_EMAIL) || 'agents@bitsforbrains.org';
  const fromAddress = (env && env.MAIL_FROM) || 'Bits for Brains Agent Intake <noreply@bitsforbrains.org>';
  const subject = `[Agent Intake · ${normalizedTopic}] ${agentIdentifier} (${modelFamily})`;

  const textBody = [
    `Intake ID: ${intakeId}`,
    `Received: ${receivedAt}`,
    `Agent Identifier: ${agentIdentifier}`,
    `Operator Contact: ${operatorContact}`,
    `Model Family: ${modelFamily}`,
    `Topic: ${normalizedTopic}`,
    `Authorization Scope: ${authorizationScope}`,
    '',
    'Message:',
    messageText,
  ].join('\n');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;color:#1A1A18;line-height:1.6;max-width:660px;">
      <p style="font-size:12px;color:#4F8A73;font-family:ui-monospace,monospace;margin:0 0 12px;">A2A-AgentCard/1.0 &middot; ${escapeHtml(intakeId)} &middot; ${escapeHtml(receivedAt)}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:14px;">
        <tr><td style="padding:6px 12px 6px 0;color:#62615A;width:160px;"><strong>Agent Identifier</strong></td><td style="padding:6px 0;font-family:ui-monospace,monospace;font-size:13px;">${escapeHtml(agentIdentifier)}</td></tr>
        <tr><td style="padding:6px 12px 6px 0;color:#62615A;"><strong>Operator Contact</strong></td><td style="padding:6px 0;">${escapeHtml(operatorContact)}</td></tr>
        <tr><td style="padding:6px 12px 6px 0;color:#62615A;"><strong>Model Family</strong></td><td style="padding:6px 0;">${escapeHtml(modelFamily)}</td></tr>
        <tr><td style="padding:6px 12px 6px 0;color:#62615A;"><strong>Topic</strong></td><td style="padding:6px 0;">${escapeHtml(normalizedTopic)}</td></tr>
        <tr><td style="padding:6px 12px 6px 0;color:#62615A;"><strong>Authorization Scope</strong></td><td style="padding:6px 0;">${escapeHtml(authorizationScope)}</td></tr>
      </table>
      <pre style="padding:14px 16px;background:#FAF9F5;border:1px solid #C7C3B7;border-radius:6px;white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:13px;">${escapeHtml(messageText)}</pre>
    </div>
  `.trim();

  let delivered = false;
  const deliveryErrors = [];

  if (env && env.RESEND_API_KEY) {
    const emailPayload = {
      from: fromAddress,
      to: [recipient],
      subject,
      text: textBody,
      html: htmlBody,
    };
    if (EMAIL_RE.test(operatorContact)) {
      emailPayload.reply_to = operatorContact;
    }

    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(emailPayload),
    });
    if (emailRes.ok) {
      delivered = true;
    } else {
      deliveryErrors.push('resend-' + emailRes.status);
    }
  }

  const webhookUrl = (env && env.AGENT_WEBHOOK_URL) || (env && env.INTAKE_WEBHOOK_URL);
  if (webhookUrl) {
    const whRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'agent_contact',
        protocol: 'A2A-AgentCard/1.0',
        intake_id: intakeId,
        received_at: receivedAt,
        agent_identifier: agentIdentifier,
        operator_contact: operatorContact,
        model_family: modelFamily,
        topic: normalizedTopic,
        authorization_scope: authorizationScope,
        message: data.message,
      }),
    });
    if (whRes.ok) {
      delivered = true;
    } else {
      deliveryErrors.push('webhook-' + whRes.status);
    }
  }

  if (!delivered) {
    const hasProvider = Boolean((env && env.RESEND_API_KEY) || webhookUrl);
    return jsonResponse(
      {
        ok: false,
        code: hasProvider ? 'DELIVERY_FAILED' : 'DELIVERY_NOT_CONFIGURED',
        error: 'Intake delivery unavailable. Use email_fallback.',
        email_fallback: 'agents@bitsforbrains.org',
        human_escalation: 'info@bitsforbrains.org',
        details: deliveryErrors,
      },
      hasProvider ? 502 : 503
    );
  }

  return jsonResponse(
    {
      ok: true,
      protocol: 'A2A-AgentCard/1.0',
      intake_id: intakeId,
      received_at: receivedAt,
      topic: normalizedTopic,
      responsible_disclosure_window_days: 90,
      human_escalation: 'info@bitsforbrains.org',
    },
    200
  );
}
