import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBoardTarget,
  normalizeGreenhouseJobs,
  normalizeLeverJobs,
  normalizeAshbyJobs,
  filterJobs,
  fetchBoard,
} from '../src/monitor.mjs';

test('parseBoardTarget handles slug:provider, provider:slug, bare slug, and full URLs', () => {
  assert.deepEqual(parseBoardTarget('stripe:greenhouse'), { provider: 'greenhouse', slug: 'stripe' });
  assert.deepEqual(parseBoardTarget('ashby:openai'), { provider: 'ashby', slug: 'openai' });
  assert.deepEqual(parseBoardTarget('https://boards.greenhouse.io/airbnb/jobs/123'), { provider: 'greenhouse', slug: 'airbnb' });
  assert.deepEqual(parseBoardTarget('https://jobs.lever.co/netlify'), { provider: 'lever', slug: 'netlify' });
  assert.deepEqual(parseBoardTarget('https://jobs.ashbyhq.com/linear'), { provider: 'ashby', slug: 'linear' });
});

test('normalizers produce unified schema across Greenhouse, Lever, and Ashby', () => {
  const gh = normalizeGreenhouseJobs('stripe', {
    jobs: [{ id: 1, title: 'Staff AI Engineer', location: { name: 'Remote - US' }, departments: [{ name: 'Engineering' }], updated_at: '2026-12-10', absolute_url: 'https://boards.greenhouse.io/stripe/jobs/1' }],
  });
  assert.equal(gh[0].isRemote, true);
  assert.equal(gh[0].department, 'Engineering');

  const lv = normalizeLeverJobs('netlify', [
    { id: 'abc', text: 'Account Executive', categories: { location: 'San Francisco', department: 'Sales' }, workplaceType: 'remote', hostedUrl: 'https://jobs.lever.co/netlify/abc', createdAt: 1765497600000 },
  ]);
  assert.equal(lv[0].provider, 'lever');
  assert.equal(lv[0].isRemote, true);

  const ab = normalizeAshbyJobs('linear', {
    jobs: [{ id: 'x1', title: 'Product Designer', location: 'Europe', department: 'Design', isRemote: true, publishedAt: '2026-12-11', jobUrl: 'https://jobs.ashbyhq.com/linear/x1' }],
  });
  assert.equal(ab[0].provider, 'ashby');
  assert.equal(ab[0].isRemote, true);
});

test('filterJobs filters by keyword and remoteOnly with limit', () => {
  const jobs = [
    { title: 'AI Engineer', department: 'Eng', location: 'Remote', isRemote: true },
    { title: 'AI Researcher', department: 'Research', location: 'NYC', isRemote: false },
    { title: 'Account Executive', department: 'Sales', location: 'Remote', isRemote: true },
  ];
  const out = filterJobs(jobs, { keywords: ['ai'], remoteOnly: true, limit: 5 });
  assert.equal(out.totalCount, 3);
  assert.equal(out.matchedCount, 1);
  assert.equal(out.jobs[0].title, 'AI Engineer');
});

test('fetchBoard queries official Ashby endpoint with mocked fetch', async () => {
  const fakeFetch = async (url) => {
    assert.equal(url, 'https://api.ashbyhq.com/posting-api/job-board/linear');
    return {
      ok: true,
      json: async () => ({
        jobs: [
          { id: '1', title: 'Backend Engineer', location: 'Remote', department: 'Engineering', isRemote: true, jobUrl: 'https://jobs.ashbyhq.com/linear/1' },
          { id: '2', title: 'Recruiter', location: 'SF', department: 'People', isRemote: false, jobUrl: 'https://jobs.ashbyhq.com/linear/2' },
        ],
      }),
    };
  };
  const r = await fetchBoard('linear:ashby', { keywords: ['engineer'], fetchImpl: fakeFetch });
  assert.equal(r.totalJobs, 2);
  assert.equal(r.matchedJobs, 1);
  assert.equal(r.remoteJobs, 1);
});
