import 'server-only';

// Same-origin JSON only, bounded even for chunked requests without a length.
export async function readJsonObject(request: Request, maxBytes = 12_288): Promise<Record<string, unknown> | null> {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '') ||
      request.headers.get('sec-fetch-site') === 'cross-site' ||
      Number(request.headers.get('content-length')) > maxBytes || !request.body) return null;

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(raw + decoder.decode());
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
