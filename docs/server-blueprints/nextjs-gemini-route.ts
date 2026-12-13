/**
 * Next.js App Router blueprint — copy to `app/api/chat/route.ts`.
 *
 * Streams Google Gemini `streamGenerateContent?alt=sse` as plain `data:` frames that
 * `streamToChatTree` already understands. Set GEMINI_API_KEY in your environment.
 */

const MODEL = 'gemini-2.5-flash';
const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models';

const ARTIFACT_INSTRUCTIONS = [
  'You may wrap generated files in <artifact type="html|code|markdown|svg" title="name.ext" language="tsx">…</artifact>.',
  'Put only the file body inside the tag. Keep prose outside the tag.',
].join(' ');

function env(name: string): string {
  const scope = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return scope.process?.env?.[name] ?? '';
}

function sseData(text: string): string {
  return `${text
    .split('\n')
    .map((line) => `data: ${line}`)
    .join('\n')}\n\n`;
}

interface IncomingMessage {
  role: string;
  content: string;
}

interface GeminiPart {
  text?: string;
}

function mapRole(role: string): 'user' | 'model' {
  return role === 'assistant' ? 'model' : 'user';
}

export async function POST(request: Request): Promise<Response> {
  const messages = await request.json().then(
    (body) => (body as { messages?: IncomingMessage[] }).messages ?? [],
    () => null,
  );
  if (messages === null) return new Response('Expected a JSON body', { status: 400 });

  const apiKey = env('GEMINI_API_KEY');
  if (apiKey === '') return new Response('GEMINI_API_KEY is not configured', { status: 500 });

  const upstream = await fetch(`${API_ROOT}/${MODEL}:streamGenerateContent?alt=sse&key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: ARTIFACT_INSTRUCTIONS }] },
      contents: messages
        .filter((message) => message.role !== 'system')
        .map((message) => ({
          role: mapRole(message.role),
          parts: [{ text: message.content }],
        })),
    }),
    signal: request.signal,
  });

  if (!upstream.ok) {
    return new Response(`Gemini returned ${upstream.status}`, { status: 502 });
  }
  const reader = upstream.body?.getReader();
  if (reader === undefined) return new Response('Upstream returned no body', { status: 502 });

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.split('\n').find((item) => item.startsWith('data:'));
            const payload = line?.slice(5).trim() ?? '';
            if (payload === '' || payload === '[DONE]') continue;
            try {
              const event = JSON.parse(payload) as {
                candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
              };
              const text = event.candidates?.[0]?.content?.parts
                ?.map((part) => part.text ?? '')
                .join('');
              if (text !== undefined && text !== '') controller.enqueue(encoder.encode(sseData(text)));
            } catch {
              // Skip malformed keep-alive frames.
            }
          }
        }
        controller.enqueue(encoder.encode(sseData('[DONE]')));
      } catch (error) {
        controller.enqueue(
          encoder.encode(`event: error\ndata: ${error instanceof Error ? error.message : 'stream failed'}\n\n`),
        );
      } finally {
        reader.releaseLock();
        controller.close();
      }
    },
    cancel() {
      void reader.cancel().catch(() => undefined);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
