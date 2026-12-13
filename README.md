# Greenhouse, Lever & Ashby ATS Jobs Monitor (`ats-jobs-monitor`)

Zero-dependency Node.js CLI & GitHub Action to track hiring velocity, department growth, and open roles directly from public **Greenhouse**, **Lever**, and **Ashby** JSON job boards — **zero login, zero API key**.

## Quick Start (CLI)

```bash
# Monitor Stripe (Greenhouse) and Linear (Ashby) engineering roles
npx -y ats-jobs-monitor stripe:greenhouse linear:ashby --keywords engineer,ai

# JSON output for hiring-signal pipelines, Clay.com & n8n
npx -y ats-jobs-monitor stripe:greenhouse --remote-only --json
```

## GitHub Actions Usage (Scheduled Competitor Hiring Tracker)

```yaml
name: Competitor Hiring Monitor
on:
  schedule:
    - cron: '0 14 * * 1-5'
  workflow_dispatch:

jobs:
  ats-monitor:
    runs-on: ubuntu-latest
    steps:
      - uses: clearstream-api/ats-jobs-monitor@v1
        with:
          boards: 'stripe:greenhouse linear:ashby'
          keywords: 'engineer,ai,sales'
          limit: '10'
```

### Inputs

| Input | Required | Default | Description |
| --- | :---: | --- | --- |
| `boards` | Yes | — | Space/comma-separated `<slug>:<provider>` (`greenhouse`, `lever`, `ashby`) or full board URLs |
| `keywords` | No | `""` | Comma-separated title/department filter keywords |
| `remote-only` | No | `false` | Filter to remote roles only |
| `limit` | No | `10` | Max sample roles returned per board |

### Outputs
- `total-jobs` — Total live open positions across monitored boards
- `matching-jobs` — Total matching positions after keyword/remote filters
- `report-json` — Structured JSON report with per-board counts and sample listings

---

## Need All 6 ATS Platforms + Normalized USD Salary & LinkedIn Jobs?

Scale to hundreds of companies with ClearStream's pure-HTTP Apify Actors (`81 MB` RAM, **`$5/mo` free Apify credit** — no card required):

- **6-in-1 ATS Tech Jobs API (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Remotive — `$3.50/1k`):** https://apify.com/clearstream/ats-tech-jobs-boards-api
- **Cookie-Free LinkedIn Jobs Scraper (`$1.20/1k`):** https://apify.com/clearstream/linkedin-jobs-realtime-api
- **Python CLI & 20-Actor SDK (PyPI, 0 deps):** `pip install clearstream-data` ([PyPI](https://pypi.org/project/clearstream-data/))
- **All 20 Pure-HTTP Scrapers & Cost Calculator:** https://clearstream-api.github.io/greenhouse-lever-ashby-ats-jobs-api.html
