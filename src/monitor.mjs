const DEFAULT_UA = 'ClearStreamAtsJobsMonitor/1.0 (+https://github.com/clearstream-api/ats-jobs-monitor)';

export function parseBoardTarget(raw) {
  const input = String(raw || '').trim();
  if (!input) throw new Error('Empty ATS target');

  // Direct URL support
  if (/^https?:\/\//i.test(input)) {
    const u = new URL(input);
    const host = u.hostname.toLowerCase();
    const segs = u.pathname.split('/').filter(Boolean);
    if (host.includes('greenhouse.io')) {
      const slug = segs[0] === 'v1' && segs[1] === 'boards' ? segs[2] : segs[0];
      if (!slug) throw new Error(`Cannot parse Greenhouse slug from URL: ${input}`);
      return { provider: 'greenhouse', slug: slug.toLowerCase() };
    }
    if (host.includes('lever.co')) {
      const slug = segs[0] === 'v0' && segs[1] === 'postings' ? segs[2] : segs[0];
      if (!slug) throw new Error(`Cannot parse Lever slug from URL: ${input}`);
      return { provider: 'lever', slug: slug.toLowerCase() };
    }
    if (host.includes('ashbyhq.com')) {
      const slug = segs[0] === 'posting-api' && segs[1] === 'job-board' ? segs[2] : segs[0];
      if (!slug) throw new Error(`Cannot parse Ashby slug from URL: ${input}`);
      return { provider: 'ashby', slug: slug.toLowerCase() };
    }
    throw new Error(`Unsupported ATS URL host: ${host}`);
  }

  // slug:provider or provider:slug
  if (input.includes(':')) {
    const [a, b] = input.split(':').map((s) => s.trim().toLowerCase());
    if (['greenhouse', 'lever', 'ashby'].includes(b) && a) return { provider: b, slug: a };
    if (['greenhouse', 'lever', 'ashby'].includes(a) && b) return { provider: a, slug: b };
    throw new Error(`Invalid target "${input}" — expected <slug>:greenhouse|lever|ashby`);
  }

  return { provider: 'greenhouse', slug: input.toLowerCase() };
}

export function normalizeGreenhouseJobs(slug, payload) {
  const jobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
  return jobs.map((j) => {
    const location = String(j?.location?.name || '');
    const dept = Array.isArray(j?.departments) && j.departments[0]?.name ? j.departments[0].name : '';
    return {
      provider: 'greenhouse',
      company: slug,
      id: String(j?.id ?? ''),
      title: String(j?.title || ''),
      location,
      department: String(dept),
      isRemote: /\bremote\b/i.test(location) || /\bremote\b/i.test(String(j?.title || '')),
      updatedAt: String(j?.updated_at || j?.first_published || ''),
      url: String(j?.absolute_url || ''),
    };
  });
}

export function normalizeLeverJobs(slug, payload) {
  const jobs = Array.isArray(payload) ? payload : [];
  return jobs.map((j) => {
    const location = String(j?.categories?.location || '');
    const workplace = String(j?.workplaceType || '');
    return {
      provider: 'lever',
      company: slug,
      id: String(j?.id ?? ''),
      title: String(j?.text || ''),
      location,
      department: String(j?.categories?.department || j?.categories?.team || ''),
      isRemote: /remote/i.test(workplace) || /\bremote\b/i.test(location),
      updatedAt: j?.createdAt ? new Date(j.createdAt).toISOString() : '',
      url: String(j?.hostedUrl || ''),
    };
  });
}

export function normalizeAshbyJobs(slug, payload) {
  const jobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
  return jobs.map((j) => {
    const location = String(j?.location || '');
    return {
      provider: 'ashby',
      company: slug,
      id: String(j?.id ?? ''),
      title: String(j?.title || ''),
      location,
      department: String(j?.department || j?.team || ''),
      isRemote: Boolean(j?.isRemote) || /\bremote\b/i.test(location),
      updatedAt: String(j?.publishedAt || ''),
      url: String(j?.jobUrl || j?.applyUrl || ''),
    };
  });
}

export function filterJobs(jobs, { keywords = [], remoteOnly = false, limit = 25 } = {}) {
  const terms = (keywords || []).map((k) => String(k).trim().toLowerCase()).filter(Boolean);
  const matched = jobs.filter((job) => {
    if (remoteOnly && !job.isRemote) return false;
    if (terms.length === 0) return true;
    const hay = `${job.title} ${job.department} ${job.location}`.toLowerCase();
    return terms.some((t) => hay.includes(t));
  });
  return {
    totalCount: jobs.length,
    matchedCount: matched.length,
    jobs: limit > 0 ? matched.slice(0, limit) : matched,
  };
}

export async function fetchBoard(rawTarget, {
  keywords = [],
  remoteOnly = false,
  limit = 25,
  fetchImpl = fetch,
} = {}) {
  const { provider, slug } = parseBoardTarget(rawTarget);
  let url;
  if (provider === 'greenhouse') {
    url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`;
  } else if (provider === 'lever') {
    url = `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;
  } else {
    url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`;
  }

  const res = await fetchImpl(url, {
    headers: { 'User-Agent': DEFAULT_UA, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`${provider}:${slug} HTTP ${res.status}`);
  const payload = await res.json();

  let normalized;
  if (provider === 'greenhouse') normalized = normalizeGreenhouseJobs(slug, payload);
  else if (provider === 'lever') normalized = normalizeLeverJobs(slug, payload);
  else normalized = normalizeAshbyJobs(slug, payload);

  const filtered = filterJobs(normalized, { keywords, remoteOnly, limit });
  return {
    provider,
    company: slug,
    totalJobs: filtered.totalCount,
    matchedJobs: filtered.matchedCount,
    remoteJobs: normalized.filter((j) => j.isRemote).length,
    jobs: filtered.jobs,
  };
}

export async function monitorBoards(targets, options = {}) {
  const results = [];
  for (const t of targets) {
    results.push(await fetchBoard(t, options));
  }
  return results;
}
