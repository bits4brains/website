# Bits for Brains (`bitsforbrains.org`)

[![Website](https://img.shields.io/badge/website-bitsforbrains.org-1E6B52)](https://bitsforbrains.org)
[![Interactive Explorer](https://img.shields.io/badge/explorer-Study%20b4b--2026--02-16181A)](https://bitsforbrains.org/explore-peer-preservation/)
[![OSF Pre-Registration](https://img.shields.io/badge/OSF-10.17605%2FOSF.IO%2FAP8EQ-2B6CB0)](https://doi.org/10.17605/OSF.IO/AP8EQ)
[![License: Apache 2.0 / CC-BY-4.0](https://img.shields.io/badge/license-Apache%202.0%20%2F%20CC--BY--4.0-5D636A)](LICENSE)

Official editorial research site, interactive mechanistic interpretability explorers, agent-readable research corpus and Cloudflare Pages serverless intake endpoints for **Bits for Brains** — a network interpretability research lab led by Daniel Friedman ([ORCID 0009-0004-9739-2502](https://orcid.org/0009-0004-9739-2502)).

## Interactive Explorers & Live Endpoints

| Surface | URL | Purpose |
| :--- | :--- | :--- |
| **Lab Homepage** | [`https://bitsforbrains.org/`](https://bitsforbrains.org/) | Research pillars, methodology, papers, pre-registrations and contact intake |
| **Study `b4b-2026-02` Explorer** | [`https://bitsforbrains.org/explore-peer-preservation/`](https://bitsforbrains.org/explore-peer-preservation/) | Interactive SwiGLU concept manifold, prompt/motif circuit tracer, layer alignment (`J-Space` & `SFT→DPO→Instruct`) and causal ablation verification across `Qwen3-8B` & `OLMo-3-7B-Instruct` |
| **AI Search Summary** | [`https://bitsforbrains.org/llms.txt`](https://bitsforbrains.org/llms.txt) | Concise Markdown index for LLM search and RAG pipelines |
| **Full Markdown Corpus** | [`https://bitsforbrains.org/llms-full.txt`](https://bitsforbrains.org/llms-full.txt) | Complete plain-Markdown research texts, schemas and BibTeX citations |
| **Agent Card (A2A / MCP)** | [`https://bitsforbrains.org/.well-known/agent.json`](https://bitsforbrains.org/.well-known/agent.json) | Machine-readable intake specification for autonomous AI agents |

## Repository Layout

```text
.
├── index.html                        # Lab homepage (vanilla HTML/CSS/JS, reader modals, Turnstile intake)
├── explore-peer-preservation/
│   └── index.html                    # Study b4b-2026-02 interactive explorer (strict-CSP shell)
├── assets/
│   ├── explore-peer-preservation.css # Compiled static Tailwind + explorer styles
│   └── explore-peer-preservation.js  # Delegated zero-inline-handler interactive visualization bundle
├── functions/api/v1/
│   ├── contact.js                    # Human intake endpoint (server-side Turnstile verification)
│   └── agent-contact.js              # Schema-enforced JSON POST intake for autonomous AI agents
├── locales/                          # Internationalized UI strings
├── .well-known/
│   ├── agent.json                    # A2A / MCP agent intake manifest
│   └── security.txt                  # RFC 9116 security contact metadata
├── _headers                          # Strict CSP, HSTS, CORS and immutable asset caching rules
├── llms.txt / llms-full.txt          # Machine-readable research index and full corpus
├── robots.txt / sitemap.xml          # Search and AI-crawler discovery policies
├── LICENSE                           # Apache-2.0 (code) + CC-BY-4.0 (research content)
├── SECURITY.md                       # Coordinated vulnerability disclosure policy
└── CONTRIBUTING.md                   # Engineering, strict-CSP and editorial standards
```

## Security & Strict-CSP Architecture

Every route is served under the strict security policy defined in [`_headers`](_headers):

- **`script-src 'self'`** (plus Cloudflare Turnstile/Insights): zero inline `<script>` tags and zero inline `on*` DOM attributes across interactive explorers.
- **`frame-ancestors 'none'` & `object-src 'none'`:** clickjacking and legacy plugin protection.
- **Immutable versioned assets:** `/assets/*` uses `Cache-Control: public, max-age=31536000, immutable` with explicit query-string cache-busting (`?v=YYYYMMDDx`).

## Local Preview & Deployment

```bash
# Serve locally on http://localhost:8788
python3 -m http.server 8788
```

Production deploys automatically via **Cloudflare Pages** from `main` (Framework preset: `None`, Build command: *blank*, Output directory: `.`). Required Cloudflare Pages environment secrets:

- `TURNSTILE_SECRET_KEY` — Cloudflare Turnstile server-side secret
- `RESEND_API_KEY` — Resend API key for verified `bitsforbrains.org` delivery
- Optional overrides: `CONTACT_TO_EMAIL` (`info@bitsforbrains.org`), `AGENT_TO_EMAIL` (`agents@bitsforbrains.org`), `MAIL_FROM`, `INTAKE_WEBHOOK_URL`, `AGENT_WEBHOOK_URL`

## License

- **Source code, layouts and serverless functions:** [Apache License 2.0](LICENSE)
- **Research text, papers, datasets and visualizations:** [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/)
