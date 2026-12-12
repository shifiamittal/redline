import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { MAX_DOCUMENT_LENGTH } from "../lib/analysis/types.ts";
import { MAX_NAME_LENGTH, MAX_SAVED_DOCUMENTS } from "../lib/library.ts";
import { startDatabase } from "./support/database.ts";
import type { Query } from "./support/database.ts";

let database: Awaited<ReturnType<typeof startDatabase>>;
before(async () => { database = await startDatabase(); });
after(() => database.stop());

type Row = Record<"id" | "user_id" | "name" | "freelance_agreement" | "text", string> & { analysis: unknown; reading_notes: unknown };
const DENIED = { code: "42501" };
const REFUSED = { code: "23514" };

const ROW = { name: "Harbour job", freelance_agreement: "yes", text: "The Client is Harbour Lane Studio.", analysis: "{}", reading_notes: "[]" };
/** `analysis` and `reading_notes` are given as JSON. */
async function save(query: Query, changes: Partial<Record<keyof Row, string>> = {}): Promise<Row> {
  const row = { ...ROW, ...changes };
  const places = Object.keys(row).map((_, i) => `$${i + 1}`);
  return (await query<Row>(`insert into public.saved_documents (${Object.keys(row).join(", ")}) values (${places.join(", ")}) returning *`, Object.values(row))).rows[0]!;
}
/** Asks for nothing back, because the read policy would refuse the row even if the insert policy let it in. */
const plant = (query: Query, userId: string) =>
  query("insert into public.saved_documents (user_id, name, freelance_agreement, text, analysis) values ($1, 'Planted', 'yes', 'Planted', '{}')", [userId]);
const stored = async (userId: string) =>
  (await database.asOwner<Row>("select * from public.saved_documents where user_id = $1", [userId])).rows;
/** Two people with one saved document each. */
async function people() {
  const [sam, alex] = [await database.signUp(), await database.signUp()];
  return { sam, alex, sams: await save(sam.query), alexs: await save(alex.query, { name: "Other job", text: "Something else." }) };
}

describe("one person's saved documents", () => {
  test("can be read by them, and by nobody else", async () => {
    const { sam, alex, sams, alexs } = await people();
    assert.deepEqual((await sam.query("select * from public.saved_documents")).rows, [sams]);
    assert.deepEqual((await alex.query("select * from public.saved_documents")).rows, [alexs]);
    assert.deepEqual((await alex.query("select text from public.saved_documents where id = $1", [sams.id])).rows, []);
    assert.deepEqual((await alex.query("select text from public.saved_documents where user_id = $1", [sam.id])).rows, []);
  });

  test("can't be deleted by anyone else", async () => {
    const { sam, alex, sams } = await people();
    assert.equal((await alex.query("delete from public.saved_documents where id = $1", [sams.id])).affectedRows, 0);
    // With no condition at all, only their own row is reached.
    assert.equal((await alex.query("delete from public.saved_documents")).affectedRows, 1);
    assert.deepEqual(await stored(alex.id), []);
    assert.deepEqual(await stored(sam.id), [sams]);
  });

  test("can't be planted by anyone else", async () => {
    const { sam, alex, sams } = await people();
    await assert.rejects(plant(alex.query, sam.id), DENIED);
    await assert.rejects(save(alex.query, { id: sams.id }), { code: "23505" });
    assert.deepEqual(await stored(sam.id), [sams]);
  });

  test("can't be changed by anyone, their owner included", async () => {
    const { sam, alex, sams } = await people();
    for (const { query } of [sam, alex]) {
      for (const change of ["text = 'Changed'", "analysis = '{}'", "name = 'Changed'", `user_id = '${alex.id}'`, "saved_at = now()"]) {
        await assert.rejects(query(`update public.saved_documents set ${change}`), DENIED, change);
      }
    }
    assert.deepEqual(await stored(sam.id), [sams]);
  });

  test("stay theirs, unchanged, by policy even if every column could be written", async (t) => {
    const { sam, alex, sams } = await people();
    await database.asOwner("grant insert, update on public.saved_documents to authenticated");
    t.after(async () => {
      await database.asOwner("revoke insert, update on public.saved_documents from authenticated");
      await database.asOwner("grant insert (id, user_id, name, freelance_agreement, text, analysis, reading_notes) on public.saved_documents to authenticated");
    });
    await assert.rejects(plant(alex.query, sam.id), DENIED);
    for (const { query } of [sam, alex]) {
      assert.equal((await query("update public.saved_documents set text = 'Changed'")).affectedRows, 0);
      assert.equal((await query("update public.saved_documents set user_id = $1", [alex.id])).affectedRows, 0);
    }
    assert.deepEqual(await stored(sam.id), [sams]);
  });

  test("can't be reached by someone who isn't signed in", async () => {
    const { sam, sams } = await people();
    for (const sql of [
      "select * from public.saved_documents",
      "select count(*) from public.saved_documents",
      "insert into public.saved_documents (name, freelance_agreement, text, analysis) values ('Planted', 'yes', 'Planted', '{}')",
      "update public.saved_documents set text = 'Changed'",
      "delete from public.saved_documents",
    ]) await assert.rejects(database.asVisitor(sql), DENIED, sql);
    assert.deepEqual(await stored(sam.id), [sams]);
  });

  test("get the date they were saved, and can't be given another", async () => {
    const { query } = await database.signUp();
    await assert.rejects(query("insert into public.saved_documents (name, freelance_agreement, text, analysis, saved_at) values ('Job', 'yes', 'Words', '{}', '2001-01-01')"), DENIED);
    const { id } = await save(query);
    const { rows } = await query("select 1 from public.saved_documents where id = $1 and saved_at > now() - interval '1 minute'", [id]);
    assert.equal(rows.length, 1);
  });
});

describe("deleting", () => {
  /** Every column of every row in every table of the app's own. */
  const everything = async () => {
    const { rows: tables } = await database.asOwner<{ name: string }>("select tablename as name from pg_tables where schemaname = 'public'");
    assert.ok(tables.length >= 3);
    const dumps = await Promise.all(tables.map(({ name }) => database.asOwner(`select t::text from public."${name}" t`)));
    return JSON.stringify(dumps.map(({ rows }) => rows));
  };

  test("a document leaves none of its text or analysis anywhere", async () => {
    const { id, query } = await database.signUp();
    const row = await save(query, { text: "Pelican clause in full.", analysis: JSON.stringify({ flags: [{ claim: "Heron claim." }] }) });
    const before = await everything();
    assert.ok(before.includes("Pelican") && before.includes("Heron"));
    await query("delete from public.saved_documents where id = $1", [row.id]);
    const after = await everything();
    assert.ok(!after.includes("Pelican") && !after.includes("Heron"));
    assert.deepEqual(await stored(id), []);
  });

  test("an account takes its documents with it, and nobody else's", async () => {
    const { sam, alex, alexs } = await people();
    await database.asOwner("delete from auth.users where id = $1", [sam.id]);
    assert.deepEqual(await stored(sam.id), []);
    assert.deepEqual(await stored(alex.id), [alexs]);
  });
});

describe("what can be saved", () => {
  test("is a name, a known answer, some text and a whole analysis, within limits", async () => {
    const { query } = await database.signUp();
    await save(query, { text: "a".repeat(MAX_DOCUMENT_LENGTH), name: "a".repeat(MAX_NAME_LENGTH) });
    const bad: Parameters<typeof save>[1][] = [
      { text: "a".repeat(MAX_DOCUMENT_LENGTH + 1) }, { text: " \n " },
      { name: "a".repeat(MAX_NAME_LENGTH + 1) }, { name: "  " }, { name: "Two\nlines" },
      { freelance_agreement: "maybe" },
      { analysis: "[]" }, { analysis: "null" }, { analysis: JSON.stringify({ flags: "a".repeat(1_000_000) }) },
      { reading_notes: "{}" }, { reading_notes: JSON.stringify(["a".repeat(1000)]) },
    ];
    for (const changes of bad) await assert.rejects(save(query, changes), REFUSED, JSON.stringify(changes).slice(0, 60));
  });

  test(`is up to ${MAX_SAVED_DOCUMENTS} documents for each person`, async () => {
    const [sam, alex] = [await database.signUp(), await database.signUp()];
    const many = "insert into public.saved_documents (name, freelance_agreement, text, analysis) select 'Job ' || n, 'yes', 'Words', '{}' from generate_series(1, $1::int) n";
    const full = { code: "SD200" };
    await assert.rejects(sam.query(many, [MAX_SAVED_DOCUMENTS + 1]), full);
    await sam.query(many, [MAX_SAVED_DOCUMENTS]);
    await assert.rejects(save(sam.query), full);
    await save(alex.query);
    await sam.query("delete from public.saved_documents where name = 'Job 7'");
    await save(sam.query);
  });
});
