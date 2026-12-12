import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

export type Reply = { status: number; body: unknown } | "hang";

/**
 * A local HTTP server standing in for Supabase's sign-in service, so tests run
 * the real Supabase client over a real connection.
 */
export async function startAuthServer(reply: (request: IncomingMessage) => Reply) {
  const server = createServer((request, response) => {
    request.resume();
    const answer = reply(request);
    if (answer === "hang") return;
    response.writeHead(answer.status, { "content-type": "application/json" });
    response.end(typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    async stop() {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
