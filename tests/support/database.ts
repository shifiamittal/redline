/**
 * A Postgres running inside the test, with the real migration files applied in
 * order. Only what Supabase itself provides is made up here: the sign-in tables,
 * `auth.uid()`, the roles its API uses, and its habit of letting those roles at
 * everything new in `public` until a migration says otherwise.
 */
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Results } from "@electric-sql/pglite";

const MIGRATIONS = new URL("../../supabase/migrations/", import.meta.url);

const SUPABASE = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;

  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid
  $$;

  grant usage on schema public, auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

type Row = Record<string, unknown>;
/** Runs one statement and gives back its rows. Rejects with Postgres's own error. */
export type Query = <T = Row>(sql: string, values?: unknown[]) => Promise<Results<T>>;

export async function startDatabase() {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }

  /** Each statement is its own transaction with the role and token set, as Supabase's API does it. */
  const asRole = (role: "anon" | "authenticated", userId?: string): Query => (sql, values) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role, sub: userId })]);
      await tx.exec(`set local role ${role}`);
      return tx.query(sql, values);
    });

  return {
    /** Past every rule, for looking at what is really stored. */
    asOwner: ((sql, values) => db.query(sql, values)) as Query,
    asVisitor: asRole("anon"),
    asUser: (id: string) => asRole("authenticated", id),
    /** Creates an account, as signing up does. */
    signUp: async (id: string = crypto.randomUUID()) => {
      await db.query("insert into auth.users (id) values ($1)", [id]);
      return { id, query: asRole("authenticated", id) };
    },
    stop: () => db.close(),
  };
}
