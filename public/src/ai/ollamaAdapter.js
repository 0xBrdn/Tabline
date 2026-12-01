export function computeContentHash(item) {
  const input = `${item.title || ''}\n${(item.content || item.excerpt || '').slice(0, 2000)}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function createOllamaAdapter(options = {}) {
  const model = options.model || 'llama3.2';

  async function checkHealth() {
    try {
      const response = await fetch(`/api/ai/health?model=${encodeURIComponent(model)}`);
      if (!response.ok) {
        return { reachable: false, hasModel: false };
      }
      const data = await response.json();
      return {
        reachable: Boolean(data.reachable),
        hasModel: Boolean(data.hasModel),
      };
    } catch {
      return { reachable: false, hasModel: false };
    }
  }

  async function enrichItem(item, availableTopics) {
    const allowedTopics = availableTopics.length > 0 ? availableTopics : ['uncategorized'];
    const snippet = (item.content || item.excerpt || '').slice(0, 2200);

    const prompt = [
      'Classify the article below into exactly one topic from the allowed enum and write a concise 1 to 2 sentence takeaway.',
      `Allowed topics: ${allowedTopics.join(', ')}`,
      `Title: ${item.title}`,
      `Domain: ${item.domain}`,
      `Content:\n${snippet}`,
    ].join('\n\n');

    const schema = {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: allowedTopics,
        },
        takeaway: {
          type: 'string',
        },
      },
      required: ['topic', 'takeaway'],
    };

    try {
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt,
          format: schema,
          options: {
            temperature: 0.1,
            num_predict: 160,
          },
        }),
      });

      if (!response.ok) return null;

      const data = await response.json();
      if (!data?.ok || !data.response) return null;

      const parsed = JSON.parse(data.response);
      const topic = allowedTopics.includes(parsed.topic) ? parsed.topic : null;
      const takeaway = typeof parsed.takeaway === 'string' ? parsed.takeaway.trim() : '';

      if (!topic && !takeaway) return null;

      return {
        topic,
        takeaway: takeaway || null,
        contentHash: computeContentHash(item),
      };
    } catch {
      return null;
    }
  }

  return {
    checkHealth,
    enrichItem,
  };
}