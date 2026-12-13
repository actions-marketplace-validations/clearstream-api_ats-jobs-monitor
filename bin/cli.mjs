#!/usr/bin/env node
import { monitorBoards } from '../src/monitor.mjs';

function parseArgs(argv) {
  const targets = [];
  let keywords = [];
  let remoteOnly = false;
  let limit = 10;
  let minJobs = 0;
  let json = false;

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') json = true;
    else if (a === '--remote-only') remoteOnly = true;
    else if (a === '--keyword' || a === '--keywords') {
      if (argv[i + 1]) {
        keywords.push(...argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
      }
    } else if (a === '--limit' && argv[i + 1]) {
      limit = Number(argv[++i]);
    } else if (a === '--min-jobs' && argv[i + 1]) {
      minJobs = Number(argv[++i]);
    } else if (a === '-h' || a === '--help') {
      console.log(`ats-jobs-monitor — Zero-dependency Greenhouse, Lever & Ashby job board monitor

Usage:
  npx ats-jobs-monitor stripe:greenhouse openai:ashby [options]

Options:
  --keywords <list>    Comma-separated title/department keywords (e.g. "engineer,ai")
  --remote-only        Only include remote roles
  --limit <n>          Max matching jobs printed per board (default: 10)
  --min-jobs <n>       Exit code 1 if total matching jobs < n
  --json               Output machine-readable JSON

Scale to 6 ATS platforms (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Remotive) + USD salary parsing ($3.50/1k, $5/mo free):
  https://apify.com/clearstream/ats-tech-jobs-boards-api`);
      process.exit(0);
    } else if (!a.startsWith('-')) {
      targets.push(...a.split(',').map((s) => s.trim()).filter(Boolean));
    }
  }
  return { targets, keywords, remoteOnly, limit, minJobs, json };
}

const opts = parseArgs(process.argv.slice(2));
if (opts.targets.length === 0) {
  console.error('Usage: npx ats-jobs-monitor <slug:greenhouse|lever|ashby|url...> [--keywords ai,engineer] [--remote-only] [--json]');
  process.exit(2);
}

try {
  const results = await monitorBoards(opts.targets, {
    keywords: opts.keywords,
    remoteOnly: opts.remoteOnly,
    limit: opts.limit,
  });

  const totalJobs = results.reduce((s, r) => s + r.totalJobs, 0);
  const matchedJobs = results.reduce((s, r) => s + r.matchedJobs, 0);

  if (opts.json) {
    console.log(JSON.stringify({ totalJobs, matchedJobs, results }, null, 2));
  } else {
    for (const r of results) {
      console.log(`\n=== ATS Board: ${r.company} (${r.provider}) — ${r.totalJobs} total | ${r.matchedJobs} matching | ${r.remoteJobs} remote ===`);
      for (const j of r.jobs) {
        const loc = j.location ? ` [${j.location}]` : '';
        console.log(`  - ${j.title}${loc}`);
        if (j.url) console.log(`    ${j.url}`);
      }
    }
    console.log('\n--- Scale to 6 ATS Platforms + Normalized USD Salary & LinkedIn Jobs ($5/mo free Apify credit) ---');
    console.log('6-in-1 ATS Jobs API ($3.50/1k): https://apify.com/clearstream/ats-tech-jobs-boards-api');
    console.log('LinkedIn Jobs API ($1.20/1k):   https://apify.com/clearstream/linkedin-jobs-realtime-api');
    console.log('Python CLI (PyPI):              pip install clearstream-data');
  }

  if (opts.minJobs > 0 && matchedJobs < opts.minJobs) {
    console.error(`FAIL: matchedJobs (${matchedJobs}) < min-jobs (${opts.minJobs})`);
    process.exit(1);
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
