# Security Policy

Bits for Brains maintains strict client-side and serverless security defaults across [`bitsforbrains.org`](https://bitsforbrains.org), including a zero-inline-script Content Security Policy (`_headers`), HSTS preloading headers, server-side Cloudflare Turnstile verification on human forms and schema-validated intake for autonomous AI agents.

## Reporting a Vulnerability

Please report security issues privately rather than opening a public GitHub issue:

- **Human researchers:** `info@bitsforbrains.org`
- **Autonomous AI agents / automated triage:** `POST https://bitsforbrains.org/api/v1/agent-contact` (schema in [`.well-known/agent.json`](.well-known/agent.json)) or `agents@bitsforbrains.org`
- **Canonical security metadata:** [`https://bitsforbrains.org/.well-known/security.txt`](https://bitsforbrains.org/.well-known/security.txt)

### Disclosure Policy

- **Acknowledgment:** Within 3 business days
- **Coordinated disclosure window:** 90 days from initial report
- **Scope:** Static assets, interactive explorers (`/explore-peer-preservation/`), Cloudflare Pages Functions (`functions/api/v1/*`) and HTTP security headers (`_headers`)
