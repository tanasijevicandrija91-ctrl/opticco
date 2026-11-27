# opticco.tech

Static one-page site. No build step.

- `index.html`, `app.js` (page script, deferred), `images/`, `fonts/` (self-hosted, SIL OFL 1.1), favicons
- For AI agents: `llms.txt`, `llms-full.txt`, `ard.json` (also served at `/.well-known/ard.json`), `skills/opticco/SKILL.md`
- For crawlers: `robots.txt`, `sitemap.xml`
- `vercel.json`: redirects for the old image URLs, the ARD rewrite, cache headers

## Vercel

Import the repo, Framework Preset "Other", no build command, output directory = repo root.
Every push to `main` deploys to production; other branches get preview URLs.

## WebMCP (Lighthouse > Agentic Browsing)

The page registers WebMCP tools (`get_opticco_overview`, `get_section_details`, `get_faq`, `show_section`)
and the inquiry form is a declarative WebMCP tool (`compose_project_inquiry`). Chrome exposes WebMCP to a
site only with an origin trial token while the API is experimental:

1. Register opticco.tech at https://developer.chrome.com/origintrials (trial: WebMCP).
2. In `index.html`, put the token above `<link rel="ard" ...>`:
   `<meta http-equiv="origin-trial" content="YOUR_TOKEN">`
3. Push. Without the token the three WebMCP audits show as "not applicable"; nothing breaks.
