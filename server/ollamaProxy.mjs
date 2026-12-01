const OLLAMA_BASE_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const HEALTH_TIMEOUT_MS = 2500;
const GENERATE_TIMEOUT_MS = 20000;

export async function checkOllamaHealth(preferredModel = 'llama3.2') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: 200,
        payload: { reachable: false, hasModel: false, error: `HTTP ${response.status}` },
      };
    }

    const data = await response.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const hasModel = models.some(
      (m) => typeof m?.name === 'string' && (m.name === preferredModel || m.name.startsWith(`${preferredModel}:`))
    );

    return {
      status: 200,
      payload: {
        reachable: true,
        hasModel,
        models: models.map((m) => m.name).filter(Boolean),
      },
    };
  } catch {
    return {
      status: 200,
      payload: { reachable: false, hasModel: false, error: 'Ollama unreachable' },
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function forwardOllamaGenerate(bodyPayload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...bodyPayload,
        stream: false,
      }),
    });

    if (!response.ok) {
      return {
        status: 502,
        payload: { ok: false, error: `Ollama returned HTTP ${response.status}` },
      };
    }

    const data = await response.json();
    return {
      status: 200,
      payload: { ok: true, response: data.response || '' },
    };
  } catch (err) {
    const isTimeout = err.name === 'AbortError';
    return {
      status: isTimeout ? 504 : 502,
      payload: { ok: false, error: isTimeout ? 'Ollama generation timed out' : 'Ollama unreachable' },
    };
  } finally {
    clearTimeout(timer);
  }
}