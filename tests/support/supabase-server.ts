/**
 * Enough of Supabase's web API, in front of the real migrations, to run the real
 * Supabase client against: it checks tokens, then turns each request into one
 * statement run with that person's role. It decides nothing itself, so every
 * refusal is the database's.
 */
import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { text } from "node:stream/consumers";
import { startDatabase } from "./database.ts";

type Answer = { status: number; body: unknown };

export async function startSupabase() {
  const database = await startDatabase();
  const people = new Map<string, string>();
  const seen: { method: string; path: string }[] = [];
  let outage: ((path: string) => Answer | null) | null = null;

  const server = createServer(async (request, response) => {
    const { status, body } = await answer(request).catch((error) => refusal(error));
    response.writeHead(status, { "content-type": "application/json" });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  });

  async function answer(request: IncomingMessage): Promise<Answer> {
    const url = new URL(request.url!, "http://localhost");
    const body = await text(request);
    seen.push({ method: request.method!, path: url.pathname });
    const down = outage?.(url.pathname);
    if (down) return down;

    const user = people.get(request.headers.authorization?.replace("Bearer ", "") ?? "");
    if (url.pathname === "/auth/v1/user") {
      return user ? { status: 200, body: { id: user, aud: "authenticated" } } : { status: 403, body: { code: 403, error_code: "bad_jwt", msg: "invalid JWT" } };
    }
    if (!user) return { status: 401, body: { code: "PGRST301", message: "JWT invalid", details: null, hint: null } };

    const { sql, values } = statement(request.method!, url, body ? JSON.parse(body) : {});
    const { rows } = await database.asUser(user)(sql, values);
    const wanted = request.method === "GET" || request.headers.prefer?.includes("return=representation");
    return wanted ? { status: 200, body: rows } : { status: 204, body: undefined };
  }

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    database,
    /** Every request, in order. */
    seen,
    /** An account and a token that signs it in. */
    async signUp(token: string = crypto.randomUUID()) {
      const { id } = await database.signUp();
      people.set(token, id);
      return { id, token };
    },
    signOut: (token: string) => people.delete(token),
    /** Answers for the database where this gives something back. */
    breakWith: (fault: typeof outage) => { outage = fault; },
    async stop() {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await database.stop();
    },
  };
}

function statement(method: string, url: URL, body: Record<string, unknown>): { sql: string; values: unknown[] } {
  const values: unknown[] = [];
  const put = (value: unknown) => `$${values.push(value)}`;
  const target = url.pathname.replace("/rest/v1/", "");
  if (target.startsWith("rpc/")) {
    const given = Object.entries(body).map(([name, value]) => `${named(name)} => ${put(value)}`);
    return { sql: `select public.${named(target.slice(4))}(${given.join(", ")})`, values };
  }

  const table = `public.${named(target)}`;
  const columns = url.searchParams.get("select")?.split(",").map((name) => named(name.trim())).join(", ") ?? null;
  const returning = columns ? ` returning ${columns}` : "";
  const where = () => {
    const tests = [...url.searchParams].filter(([name]) => !["select", "order", "columns"].includes(name)).map(([name, test]) => {
      if (!test.startsWith("eq.")) throw new Error(`No such filter here: ${test}`);
      return `${named(name)} = ${put(test.slice(3))}`;
    });
    return tests.length > 0 ? ` where ${tests.join(" and ")}` : "";
  };
  const names = Object.keys(body).map(named);
  switch (method) {
    case "GET": {
      const order = url.searchParams.get("order")?.split(",").map((term) => named(term.replace(/\.(?:asc|desc)$/, "")) + (term.endsWith(".desc") ? " desc" : "")).join(", ");
      return { sql: `select ${columns} from ${table}${where()}${order ? ` order by ${order}` : ""}`, values };
    }
    case "POST":
      return { sql: `insert into ${table} (${names.join(", ")}) values (${Object.values(body).map(put).join(", ")})${returning}`, values };
    case "PATCH":
      return { sql: `update ${table} set ${Object.entries(body).map(([name, value]) => `${named(name)} = ${put(value)}`).join(", ")}${where()}${returning}`, values };
    case "DELETE":
      return { sql: `delete from ${table}${where()}${returning}`, values };
    default:
      throw new Error(`No such method here: ${method}`);
  }
}

function named(name: string): string {
  if (!/^[a-z_]+$/.test(name)) throw new Error(`Not a name: ${name}`);
  return name;
}

/** The statuses Supabase gives for these Postgres errors. */
function refusal(error: { code?: string; message: string }): Answer {
  const status = { "23505": 409, "23503": 409, "42501": 403 }[error.code ?? ""] ?? 400;
  return { status, body: { code: error.code, message: error.message, details: null, hint: null } };
}
