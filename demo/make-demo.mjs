import fs from 'node:fs';
const base = Date.now();
const at = (h) => new Date(base - h * 3600e3).toISOString();

const feeds = [
  { id: 'feed_demo_1', url: 'https://northwind.engineering/feed.xml', title: 'Northwind Engineering', defaultTopic: 'engineering', lastFetchedAt: at(3), lastError: null, createdAt: at(900) },
  { id: 'feed_demo_2', url: 'https://marginnotes.design/atom.xml', title: 'Margin Notes', defaultTopic: 'design', lastFetchedAt: at(26), lastError: null, createdAt: at(800) },
  { id: 'feed_demo_3', url: 'https://releaseradar.dev/changelogs.rss', title: 'Release Radar', defaultTopic: 'changelogs', lastFetchedAt: at(5), lastError: null, createdAt: at(700) },
  { id: 'feed_demo_4', url: 'https://localmodels.blog/rss', title: 'Local Models Weekly', defaultTopic: null, lastFetchedAt: at(52), lastError: 'Upstream responded with HTTP 503', createdAt: at(600) },
];

const long1 = [
  'For three years our job queue lived in Redis. It was fast, it was simple, and it lost about one job in ten thousand whenever a node restarted at the wrong moment. For most features that was acceptable. For invoicing it was not.',
  'The obvious fix was to add acknowledgements and retries on top of Redis streams. We built that, and then spent two quarters debugging the edge cases: consumers that died between claiming and acknowledging, duplicate deliveries after a failover, and a dead-letter list nobody read.',
  'Moving the queue into Postgres felt like a step backwards until we wrote down what we actually needed. We needed jobs to be created in the same transaction as the row that caused them. We needed to inspect a stuck job with a SELECT. We needed throughput of a few hundred jobs per second, not a few hundred thousand.',
  'SELECT ... FOR UPDATE SKIP LOCKED gives every worker its own slice of the table without coordination. A partial index on pending rows keeps the claim query under a millisecond, even with ten million completed jobs sitting in the same table.',
  'The migration took two weeks, mostly spent on the boring parts: backfilling in-flight jobs, teaching the dashboards a new schema, and writing a runbook. Since the cutover we have not lost a single job, and our on-call pages for the queue dropped to zero.',
  'Would we do it again? For our scale, yes. If you need fan-out to thousands of consumers or sub-millisecond latency, keep your broker. If you need correctness first, put the queue where your data already is.',
].join('\n\n');

const long2 = [
  'Most breaches that involve signing keys are not clever. A key is generated once, copied into three environments, and never changed, because rotating it means a deploy window nobody wants to schedule.',
  'The way out is to stop treating a key as a single value. Publish a set of public keys, tag every token with the identifier of the key that signed it, and let verifiers pick the right one. Once that is in place, rotation is just adding a new key to the set.',
  'The sequence matters. First publish the new public key everywhere and wait for caches to expire. Only then start signing with it. Keep the old public key around until every token it signed has expired, then remove it.',
].join('\n\n');

const items = [
  ['engineering', 'Why we moved our job queue from Redis to Postgres', 'northwind.engineering', 9, 'Northwind Engineering', long1, 'A transactional queue in Postgres removed lost jobs and made stuck work inspectable, at the cost of raw throughput.', 'inbox', 2],
  ['security', 'Rotating signing keys without downtime', 'keyring.press', 7, null, long2, 'Publish the new public key first, sign with it later, retire the old one after the last token expires.', 'inbox', 5],
  ['ai', 'Running small language models on a laptop: what actually works', 'localmodels.blog', 11, 'Local Models Weekly', 'Quantized models under 4 GB are now good enough for classification and short summaries. The surprise was not quality but latency: a warm model answers in under a second, while a cold start takes ten.\n\nWe measured four models on the same set of 200 articles and compared their topic assignments with a human reviewer.', 'Small quantized models are accurate enough for topic labels and short summaries if you keep them warm.', 'inbox', 8],
  ['design', 'Spacing systems that survive a redesign', 'marginnotes.design', 6, 'Margin Notes', 'A spacing scale is a promise about rhythm. Pick a base unit, derive every gap from it, and resist the urge to add a value for one awkward screen.', null, 'inbox', 11],
  ['changelogs', 'Harbor 2.11 changelog: faster replication, new retention rules', 'releaseradar.dev', 3, 'Release Radar', 'Replication jobs now run in parallel per project. Retention rules can match on tag patterns. The legacy token endpoint is deprecated and will be removed in 2.13.', null, 'inbox', 14],
  ['engineering', 'A practical guide to SQLite WAL mode', 'lowlevel.press', 8, null, 'Write-ahead logging lets readers and a single writer work at the same time. It is the right default for most local-first apps, with three caveats about checkpoints, network filesystems and backups.', null, 'inbox', 20],
  ['security', 'Reading a TLS 1.3 handshake in a packet capture', 'keyring.press', 12, null, 'A walkthrough of the ClientHello, the key share and the encrypted extensions, with annotated captures.', null, 'inbox', 27],
  ['ai', 'Prompt caching explained with a diagram', 'localmodels.blog', 5, 'Local Models Weekly', 'Caching the shared prefix of a prompt cuts cost and latency. The trick is keeping that prefix byte-identical between calls.', 'Reuse an identical prompt prefix across calls and the provider skips recomputing it.', 'inbox', 30],
  ['design', 'Type scales for dense interfaces', 'marginnotes.design', 4, 'Margin Notes', 'Dense tools need a tighter ratio than marketing pages. A 1.125 scale with two weights covers almost everything.', null, 'inbox', 36],
  ['engineering', 'Postmortem: the cache stampede at 03:12', 'northwind.engineering', 10, 'Northwind Engineering', 'A single expired key triggered four thousand identical database queries. Request coalescing and jittered expiry fixed it.', null, 'inbox', 40],
  ['uncategorized', 'Notes on keeping a commonplace book', 'fieldnotes.page', 6, null, 'Copy what you want to remember, in your own handwriting, and index it as you go.', null, 'inbox', 52],
  ['changelogs', 'Deskpad 3.4: sync conflicts finally get a diff view', 'releaseradar.dev', 2, 'Release Radar', 'Conflicts open in a side-by-side view. Offline edits merge by paragraph instead of by file.', null, 'inbox', 60],
  ['engineering', 'Designing idempotent webhooks', 'northwind.engineering', 8, 'Northwind Engineering', 'Every delivery carries a stable event id. Receivers store it and ignore repeats.', null, 'saved', 70],
  ['design', 'The case for fewer colors', 'marginnotes.design', 5, 'Margin Notes', 'A restrained palette makes the few colors you keep carry meaning.', null, 'saved', 80],
  ['security', 'Threat modeling in thirty minutes', 'keyring.press', 9, null, 'Draw the data flow, mark the trust boundaries, ask what can go wrong at each crossing.', null, 'saved', 90],
  ['ai', 'Evaluating summaries without a gold set', 'localmodels.blog', 7, 'Local Models Weekly', 'Use pairwise comparison against a stronger reference and track disagreement over time.', null, 'archived', 120],
  ['engineering', 'Zero-downtime schema migrations, revisited', 'lowlevel.press', 13, null, 'Expand, migrate, contract. Never rename a column in one step.', null, 'archived', 140],
  ['changelogs', 'Tailbridge 0.9 release notes', 'releaseradar.dev', 3, 'Release Radar', 'A new CLI, smaller binaries and a fix for IPv6 reconnects.', null, 'archived', 160],
].map(([topic, title, domain, min, sourceTitle, content, aiSummary, status, hoursAgo], i) => {
  const excerpt = content.split('\n\n')[0].slice(0, 220);
  return {
    id: `itm_demo_${String(i + 1).padStart(2, '0')}`,
    canonicalUrl: `https://${domain}/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`,
    originalUrl: `https://${domain}/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`,
    title, domain, content, excerpt, readingTimeMin: min, topic, tags: [],
    aiSummary,
    aiContentHash: null, status,
    sourceId: null, sourceTitle, publishedAt: at(hoursAgo), createdAt: at(hoursAgo), updatedAt: at(hoursAgo),
  };
});

const backup = { exportedAt: at(0), version: 1, items, feeds, topics: ['engineering','security','design','ai','changelogs','uncategorized'], settings: { aiEnabled: false, ollamaModel: 'llama3.2' } };
const outFile = new URL('./tabline-demo.json', import.meta.url);
fs.writeFileSync(outFile, JSON.stringify(backup, null, 2));
console.log(`Wrote ${items.length} demo items to demo/tabline-demo.json`);
