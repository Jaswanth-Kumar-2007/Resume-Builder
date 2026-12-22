import { z } from 'zod';
import { json, methodNotAllowed, readJson, sameOrigin } from '../server/http.js';
import { createRateLimiter } from '../server/rateLimit.js';
import { sessionUserId } from '../server/session.js';

const schema = z.object({
  system: z.string().max(4000),
  prompt: z.string().min(1).max(40_000),
});

const limited = createRateLimiter({ windowMs: 60_000, max: 12 });

// Server-side Gemini proxy so the API key never ships in the browser bundle.
export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });
  try {
    const userId = await sessionUserId(req);
    if (!userId) return json(res, 401, { error: 'Sign in to use AI features.' });
    if (limited(userId)) return json(res, 429, { error: 'Rate limit reached. Wait a moment and try again.' });

    const parsed = schema.safeParse(await readJson(req));
    if (!parsed.success) return json(res, 400, { error: 'Send a system instruction and a prompt.' });

    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) return json(res, 503, { error: 'Gemini is not configured. Set GEMINI_API_KEY in the server environment.' });
    const model = process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash';

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(45_000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: parsed.data.system }] },
        contents: [{ role: 'user', parts: [{ text: parsed.data.prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
      }),
    });
    if (!response.ok) {
      console.error('Gemini provider returned status:', response.status);
      const status = response.status === 429 ? 429 : 503;
      return json(res, status, { error: status === 429 ? 'Rate limit or quota reached. Wait a moment and try again.'
        : 'Gemini is temporarily unavailable or the server key is invalid.' });
    }
    const body = await response.json().catch(() => null);
    const text = (body?.candidates?.[0]?.content?.parts || []).map((part) => part.text || '').join('');
    if (!text) return json(res, 502, { error: body?.promptFeedback?.blockReason ? 'Gemini blocked this request.' : 'Gemini returned an empty answer.' });
    return json(res, 200, { text });
  } catch (error) {
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    console.error('AI request failed:', error);
    return json(res, 502, { error: 'The AI request could not be completed. Please try again.' });
  }
}
