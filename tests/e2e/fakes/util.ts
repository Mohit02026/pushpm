import http from "node:http";
import type { AddressInfo } from "node:net";

export type Listening = { server: http.Server; port: number; url: string; close: () => Promise<void> };

export async function listen(handler: http.RequestListener, port = 0): Promise<Listening> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const bound = (server.address() as AddressInfo).port;
  return {
    server,
    port: bound,
    url: `http://127.0.0.1:${bound}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

export async function readBody(req: http.IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) });
  res.end(text);
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const SYLLABLES = ["ba", "ko", "ri", "mu", "te", "sa", "lo", "vi", "na", "pe", "du", "fo", "gi", "ha", "ju", "ke", "mi", "ro", "ti", "zu"];

// Pseudo-words keep generated captions unique, so the duplicate check never trips by accident,
// and they cannot collide with any banned word list.
export function randomWord(): string {
  const count = 2 + Math.floor(Math.random() * 2);
  return Array.from({ length: count }, () => SYLLABLES[Math.floor(Math.random() * SYLLABLES.length)]).join("");
}

export function randomWords(count: number): string[] {
  return Array.from({ length: count }, randomWord);
}
