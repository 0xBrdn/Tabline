const DOMAIN_TOPIC_RULES = [
  { pattern: /(^|\.)cve\.org$|krebsonsecurity\.com$|schneier\.com$|bleepingcomputer\.com$|thehackernews\.com$/, topic: 'security' },
  { pattern: /(^|\.)smashingmagazine\.com$|alistapart\.com$|nngroup\.com$|css-tricks\.com$|figma\.com$/, topic: 'design' },
  { pattern: /(^|\.)openai\.com$|anthropic\.com$|huggingface\.co$|arxiv\.org$|simonwillison\.net$/, topic: 'ai' },
  { pattern: /(^|\.)github\.com$/, pathPattern: /\/releases|\/changelog/i, topic: 'changelogs' },
  { pattern: /(^|\.)martinfowler\.com$|lwn\.net$|infoq\.com$|news\.ycombinator\.com$|lobste\.rs$/, topic: 'engineering' },
];

const TOPIC_KEYWORDS = {
  security: [
    'vulnerability', 'cve-', 'exploit', 'zero-day', '0day', 'ransomware', 'malware',
    'phishing', 'authentication', 'oauth', 'encryption', 'tls', 'xss', 'csrf',
    'sql injection', 'supply chain', 'breach', 'privilege escalation', 'pentest',
  ],
  ai: [
    'llm', 'large language model', 'transformer', 'embedding', 'fine-tuning', 'rag',
    'inference', 'neural network', 'diffusion', 'agentic', 'prompt', 'token',
    'ollama', 'pytorch', 'benchmark', 'reasoning model', 'weights',
  ],
  changelogs: [
    'release notes', 'changelog', 'breaking change', 'deprecat', 'v1.', 'v2.', 'v3.',
    'v4.', 'v5.', 'released', 'upgrade guide', 'migration guide', 'patch notes',
  ],
  design: [
    'typography', 'design system', 'accessibility', 'a11y', 'wcag', 'usability',
    'layout', 'grid', 'color palette', 'interaction design', 'figjam', 'wireframe',
    'user research', 'ui/ux', 'visual hierarchy',
  ],
  engineering: [
    'architecture', 'distributed', 'database', 'postgres', 'sqlite', 'kubernetes',
    'compiler', 'runtime', 'latency', 'throughput', 'concurrency', 'algorithm',
    'refactoring', 'observability', 'benchmark', 'typescript', 'rust', 'linux',
  ],
};

function matchDomainRule(urlString) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  for (const rule of DOMAIN_TOPIC_RULES) {
    if (!rule.pattern.test(host)) continue;
    if (rule.pathPattern && !rule.pathPattern.test(pathname)) continue;
    return rule.topic;
  }

  return null;
}

export function classifyItem(candidate, options = {}) {
  const { feedDefaultTopic = null, availableTopics = [] } = options;

  if (feedDefaultTopic && availableTopics.includes(feedDefaultTopic)) {
    return feedDefaultTopic;
  }

  const domainMatch = matchDomainRule(candidate.canonicalUrl || candidate.originalUrl || '');
  if (domainMatch && (availableTopics.length === 0 || availableTopics.includes(domainMatch))) {
    return domainMatch;
  }

  const titleLower = (candidate.title || '').toLowerCase();
  const bodyLower = `${candidate.excerpt || ''} ${(candidate.content || '').slice(0, 2500)}`.toLowerCase();

  let bestTopic = 'uncategorized';
  let bestScore = 0;

  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    if (availableTopics.length > 0 && !availableTopics.includes(topic)) continue;

    let score = 0;
    for (const kw of keywords) {
      if (titleLower.includes(kw)) {
        score += 3;
      } else if (bodyLower.includes(kw)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  return bestScore >= 2 ? bestTopic : 'uncategorized';
}