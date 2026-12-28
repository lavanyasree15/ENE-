export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export function getGroqModel(): string {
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

export async function callGroqStructuredJson<T>(
  systemInstruction: string,
  input: string,
  schema?: Record<string, unknown>
): Promise<T> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured.');
  }
  const model = getGroqModel();
  const schemaHint = schema
    ? `\n\nReturn ONLY a valid JSON object strictly matching this JSON Schema:\n${JSON.stringify(schema)}`
    : '\n\nReturn ONLY a valid JSON object.';

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `${systemInstruction}${schemaHint}`,
        },
        {
          role: 'user',
          content: input,
        },
      ],
    }),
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
          detail = parsed.error.message.slice(0, 140);
        }
      } catch {
        // Use HTTP status fallback
      }
    }
    throw new Error(`Groq AI error: ${detail}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('Groq AI returned an empty response.');
  }
  return JSON.parse(extractJsonObject(content)) as T;
}
