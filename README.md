# AIPUSH

AIPUSH is a free AEO (Answer Engine Optimization) analyzer at [aipush.app](https://aipush.app). Paste a URL and it runs 43 checks (32 scored) that show how well the page can be found and cited by AI assistants such as ChatGPT, Perplexity, Gemini and Claude. The report lists each failed check with a concrete fix. The check catalog, weights and ladder are published at [aipush.app/methodology](https://aipush.app/methodology) (the canonical statement stays in the methodology section of the private repository's `docs/aeo-design-brief.md`); the list of check ids is also at [aipush.app/llms.txt](https://aipush.app/llms.txt). The console bullets of the methodology (Google Search Console and Bing Webmaster Tools) were re-checked against the vendors' pages on 14 December 2026 and are re-checked with the quarterly review. A scan that our request was refused on returns `access: blocked`, a scan that got no response returns `access: unreachable`; both have a null score, never 0 (see the methodology). Unlocking the full report takes a confirmed email address. This repository holds the public web frontend; the backend lives in a private repository.

## Links

- **Website:** [aipush.app](https://aipush.app)
- **X (Twitter):** [@aipush_app](https://x.com/aipush_app)

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Hosting:** Hetzner, Cloudflare

## License

Copyright (c) 2026 AIPUSH. All rights reserved.

The frontend code in this repository is provided for reference purposes. The backend systems are proprietary and not included in this repository.
