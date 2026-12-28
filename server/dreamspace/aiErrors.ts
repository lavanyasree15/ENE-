export function formatGeminiError(err: unknown, fallback = 'AI service unavailable.'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const status =
    typeof err === 'object' && err !== null && 'statusCode' in err
      ? Number((err as { statusCode?: unknown }).statusCode)
      : typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  const combined = `${status ?? ''} ${raw}`.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    combined.includes('401') ||
    combined.includes('unauthenticated') ||
    combined.includes('authenticationerror') ||
    combined.includes('api_key_invalid') ||
    combined.includes('api key not valid') ||
    combined.includes('access_token_type_unsupported') ||
    combined.includes('permission_denied')
  ) {
    return 'Selected GEMINI_API_KEY was rejected (401/403). Please select a valid Gemini API key in Settings > Secrets and click Apply changes.';
  }

  if (
    status === 429 ||
    combined.includes('429') ||
    combined.includes('resource_exhausted') ||
    combined.includes('quota')
  ) {
    return 'Gemini API quota reached. Retry shortly or select a billing-enabled key in Settings > Secrets.';
  }

  // Strip raw SDK httpMeta JSON payloads before showing to end users
  const cleaned = raw.replace(/\s*\{["']httpMeta["'][\s\S]*$/i, '').trim();
  return cleaned || fallback;
}
