# Contributing to `bits4brains/website`

Thank you for helping improve [`bitsforbrains.org`](https://bitsforbrains.org) and our open interactive research explorers.

## Engineering & Editorial Standards

1. **Preserve Strict CSP (`_headers`):** Never relax `Content-Security-Policy` directives (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`). All interactive explorers must load external scripts with delegated `data-*` event handlers and zero inline `<script>` blocks or inline `on*` attributes.
2. **Keep Interactive Bundles Lightweight & Accessible:** Verify zero console errors, zero CSP violations and zero horizontal overflow at `375px`, `390px`, `430px` and `1280px` viewports before opening a PR.
3. **Maintain Agent-Readable Parity:** When adding or updating a published study or interactive explorer, update [`llms.txt`](llms.txt), [`llms-full.txt`](llms-full.txt) and [`sitemap.xml`](sitemap.xml) alongside the web page.
4. **House Style:** Use clear, non-hyperbolic academic language, AP style (no Oxford commas) and explicit distinction between pre-registered confirmatory results and exploratory extensions.
5. **No Secrets or PII:** Never commit API keys, Turnstile secrets or personally identifiable information.

## Reporting Bugs or Data Corrections

Open a GitHub issue with the affected URL, viewport size (if visual) and reproduction steps. For security disclosures, follow [`SECURITY.md`](SECURITY.md).
