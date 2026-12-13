/**
 * Next.js App Router blueprint — copy to `app/api/chat/route.ts`.
 *
 * Streams an OpenAI-compatible `/chat/completions` response as plain SSE `data:` frames
 * that `streamToChatTree` consumes directly. Set OPENAI_API_KEY in your environment.
 * The system prompt asks the model to emit <artifact> tags, which the client extracts.
 */

const MODEL = 'gpt-4o';
const API_URL = 'https://api.openai.com/v1/chat/completions';

const ARTIFACT_INSTRUCTIONS = [
  'You may wrap generated files in <artifact type="html|code|markdown|svg" title="name.ext" language="tsx">…</artifact>.',
  'Put only the file body inside the tag. Keep prose outside the tag. Never invent a closing tag.',
].join(' ');

/** Reads an env var without assuming a specific server runtime or adding a Node import. */
function env(name: string): string {
  const scope = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return scope.process?.env?.[name] ?? '';
}

/** One SSE frame; multi-line deltas use one `data:` line per line (the client joins them). */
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

export async function POST(request: Request): Promise<Response> {
  const messages = await request.json().then(
    (body) => (body as { messages?: IncomingMessage[] }).messages ?? [],
    () => null,
  );
  if (messages === null) return new Response('Expected a JSON body', { status: 400 });

  const apiKey = env('OPENAI_API_KEY');
  if (apiKey === '') return new Response('OPENAI_API_KEY is not configured', { status: 500 });

  const upstream = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      messages: [
        { role: 'system', content: ARTIFACT_INSTRUCTIONS },
        ...messages.filter((message) => ['user', 'assistant', 'system'].includes(message.role)),
      ],
    }),
    signal: request.signal,
  });

  if (!upstream.ok) {
    return new Response(`OpenAI returned ${upstream.status}`, { status: 502 });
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
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const delta = event.choices?.[0]?.delta?.content;
              if (delta !== undefined && delta !== '') controller.enqueue(encoder.encode(sseData(delta)));
            } catch {
              // Skip keep-alive/comments that are not JSON.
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
