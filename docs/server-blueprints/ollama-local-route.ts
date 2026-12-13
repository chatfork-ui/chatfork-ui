/**
 * Next.js App Router blueprint — copy to `app/api/chat/route.ts`.
 *
 * 100% free, fully local streaming through Ollama. Start `ollama serve` and pull a
 * model (`ollama pull llama3.2`) first. Override OLLAMA_MODEL / OLLAMA_URL if needed.
 */

const DEFAULT_MODEL = 'llama3.2';
const DEFAULT_URL = 'http://127.0.0.1:11434/api/generate';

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

function buildPrompt(messages: IncomingMessage[]): string {
  const transcript = messages
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join('\n');
  return `${ARTIFACT_INSTRUCTIONS}\n\n${transcript}\n\nASSISTANT:`;
}

export async function POST(request: Request): Promise<Response> {
  const messages = await request.json().then(
    (body) => (body as { messages?: IncomingMessage[] }).messages ?? [],
    () => null,
  );
  if (messages === null) return new Response('Expected a JSON body', { status: 400 });

  const upstream = await fetch(env('OLLAMA_URL') || DEFAULT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env('OLLAMA_MODEL') || DEFAULT_MODEL,
      prompt: buildPrompt(messages),
      stream: true,
    }),
    signal: request.signal,
  });

  if (!upstream.ok) {
    return new Response(`Ollama returned ${upstream.status} — is "ollama serve" running?`, {
      status: 502,
    });
  }
  const reader = upstream.body?.getReader();
  if (reader === undefined) return new Response('Upstream returned no body', { status: 502 });

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';

  // Ollama streams newline-delimited JSON, not SSE frames.
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (line.trim() === '') continue;
            try {
              const event = JSON.parse(line) as { response?: string; done?: boolean };
              if (event.response !== undefined && event.response !== '') {
                controller.enqueue(encoder.encode(sseData(event.response)));
              }
              if (event.done === true) controller.enqueue(encoder.encode(sseData('[DONE]')));
            } catch {
              // Ignore malformed or partial NDJSON lines.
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
