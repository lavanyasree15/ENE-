export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

const FALLBACK_GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'qwen/qwen3-32b',
  'moonshotai/kimi-k2-instruct',
];

let cachedWorkingModel: string | null = null;
let cachedKeyFingerprint = '';

function keyFingerprint(apiKey: string): string {
  return `${apiKey.slice(0, 8)}:${apiKey.slice(-4)}:${apiKey.length}`;
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export function getGroqModel(): string {
  const apiKey = process.env.GROQ_API_KEY?.trim() || '';
  if (cachedWorkingModel && apiKey && keyFingerprint(apiKey) === cachedKeyFingerprint) {
    return cachedWorkingModel;
  }
  return process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function modelRank(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes('llama-3.3-70b')) return 1;
  if (lower.includes('llama-4-maverick')) return 2;
  if (lower.includes('llama-4-scout')) return 3;
  if (lower.includes('gpt-oss-120b')) return 4;
  if (lower.includes('qwen3-32b')) return 5;
  if (lower.includes('kimi-k2')) return 6;
  if (lower.includes('gpt-oss-20b')) return 7;
  if (lower.includes('llama-3.1-8b-instant')) return 8;
  if (lower.includes('llama')) return 9;
  if (lower.includes('qwen')) return 10;
  return 20;
}

async function fetchAvailableGroqChatModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
    const excludePattern = /(whisper|tts|guard|embed|audio|playai|orpheus|distil|rerank|compound|allam|safeguard|prompt-guard)/i;
    return (data?.data || [])
      .filter((m) => m?.id && m.active !== false && !excludePattern.test(m.id))
      .map((m) => String(m.id))
      .sort((a, b) => modelRank(a) - modelRank(b));
  } catch {
    return [];
  }
}

function isModelUnavailableError(status: number, rawMessage: string): boolean {
  const lower = rawMessage.toLowerCase();
  if (status === 404) return true;
  return (
    lower.includes('does not exist') ||
    lower.includes('do not have access') ||
    lower.includes('model_not_found') ||
    lower.includes('decommissioned') ||
    lower.includes('no longer supported') ||
    lower.includes('model is not available')
  );
}

function isResponseFormatError(status: number, rawMessage: string): boolean {
  const lower = rawMessage.toLowerCase();
  return (
    status === 400 &&
    (lower.includes('response_format') || lower.includes('json_object') || lower.includes('failed to generate json'))
  );
}

async function attemptGroqCompletion(
  apiKey: string,
  model: string,
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown> | undefined,
  useJsonMode: boolean
): Promise<{ ok: true; content: string } | { ok: false; status: number; detail: string }> {
  const schemaHint = schema
    ? `\n\nReturn ONLY a valid JSON object strictly matching this JSON Schema (no markdown fences, no commentary):\n${JSON.stringify(schema)}`
    : '\n\nReturn ONLY a valid JSON object (no markdown fences, no commentary).';

  const body: Record<string, unknown> = {
    model,
    temperature: 0.4,
    messages: [
      { role: 'system', content: `${systemInstruction}${schemaHint}` },
      { role: 'user', content: input },
    ],
  };
  if (useJsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    let detail = `HTTP ${response.status}`;
    if (response.status === 401 || response.status === 403) {
      detail = 'GROQ_API_KEY was rejected. Check your key in Settings > Secrets.';
    } else if (response.status === 429) {
      detail = 'Groq rate limit reached. Please retry in a moment.';
    } else {
      try {
        const parsed = JSON.parse(bodyText) as { error?: { message?: string } };
        if (parsed?.error?.message) {
          detail = parsed.error.message.slice(0, 180);
        }
      } catch {
        // Use HTTP status fallback
      }
    }
    return { ok: false, status: response.status, detail };
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    return { ok: false, status: 502, detail: 'Groq AI returned an empty response.' };
  }
  return { ok: true, content };
}

export async function callGroqStructuredJson<T>(
  systemInstruction: string,
  input: string,
  schema?: Record<string, unknown>
): Promise<T> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured.');
  }

  const fp = keyFingerprint(apiKey);
  if (fp !== cachedKeyFingerprint) {
    cachedWorkingModel = null;
    cachedKeyFingerprint = fp;
  }

  const queue: string[] = [];
  const pushUnique = (model?: string | null) => {
    const clean = model?.trim();
    if (clean && !queue.includes(clean)) queue.push(clean);
  };

  pushUnique(cachedWorkingModel);
  pushUnique(process.env.GROQ_MODEL);
  for (const m of FALLBACK_GROQ_MODELS) pushUnique(m);

  let discoveredModels = false;
  let lastError = 'Groq AI request failed.';

  for (let i = 0; i < queue.length; i++) {
    const model = queue[i];
    let result = await attemptGroqCompletion(apiKey, model, systemInstruction, input, schema, true);

    if (!result.ok && isResponseFormatError(result.status, result.detail)) {
      result = await attemptGroqCompletion(apiKey, model, systemInstruction, input, schema, false);
    }

    if (result.ok) {
      cachedWorkingModel = model;
      cachedKeyFingerprint = fp;
      return JSON.parse(extractJsonObject(result.content)) as T;
    }

    lastError = result.detail;

    // Stop immediately on auth or rate-limit errors (trying other models won't fix bad key)
    if (result.status === 401 || result.status === 403 || result.status === 429) {
      throw new Error(`Groq AI error: ${result.detail}`);
    }

    if (isModelUnavailableError(result.status, result.detail)) {
      if (cachedWorkingModel === model) cachedWorkingModel = null;
      if (!discoveredModels) {
        discoveredModels = true;
        const liveModels = await fetchAvailableGroqChatModels(apiKey);
        for (const lm of liveModels) pushUnique(lm);
      }
      continue;
    }

    // Retry next model only if a model-level error occurred; otherwise surface it
    if (result.status >= 500 && i < queue.length - 1) {
      continue;
    }
    throw new Error(`Groq AI error: ${result.detail}`);
  }

  throw new Error(`Groq AI error: ${lastError}`);
}
