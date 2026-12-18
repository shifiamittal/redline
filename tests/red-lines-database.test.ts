import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { MAX_RED_LINE_LENGTH, MAX_RED_LINES } from "../lib/red-line-list.ts";
import { startDatabase } from "./support/database.ts";
import type { Query } from "./support/database.ts";

let database: Awaited<ReturnType<typeof startDatabase>>;
before(async () => { database = await startDatabase(); });
after(() => database.stop());

type Row = { id: string; user_id: string; starter_key: string | null; text: string; severity: string };
const DENIED = { code: "42501" };

/** A new account whose list has been started. */
async function person() {
  const { id, query } = await database.signUp();
  await query("select public.start_red_lines()");
  return { id, query, list: () => listOf(query) };
}
const listOf = async (query: Query) =>
  (await query<Row>("select id, user_id, starter_key, text, severity from public.red_lines order by created_at, id")).rows;
const stored = async (userId: string) =>
  (await database.asOwner<Row>("select id, user_id, starter_key, text, severity from public.red_lines where user_id = $1 order by created_at, id", [userId])).rows;
const add = async (query: Query, text: string) =>
  (await query<Row>("insert into public.red_lines (text) values ($1) returning id, user_id, starter_key, text, severity", [text])).rows[0]!;

describe("one person's red lines", () => {
  test("can't be read by anyone else", async () => {
    const [sam, alex] = [await person(), await person()];
    const secret = await add(sam.query, "Nothing about the Harbour job");
    assert.equal((await sam.list()).length, STARTER_RED_LINES.length + 1);
    assert.ok((await alex.list()).every((row) => row.user_id === alex.id));
    assert.deepEqual((await alex.query("select text from public.red_lines where id = $1", [secret.id])).rows, []);
    assert.deepEqual((await alex.query("select text from public.red_lines where user_id = $1", [sam.id])).rows, []);
  });

  test("can't be changed or removed by anyone else", async () => {
    const [sam, alex] = [await person(), await person()];
    const before = await stored(sam.id);
    assert.equal(before.length, STARTER_RED_LINES.length);
    for (const { id } of before) {
      assert.equal((await alex.query("update public.red_lines set text = 'Taken over' where id = $1", [id])).affectedRows, 0);
      assert.equal((await alex.query("delete from public.red_lines where id = $1", [id])).affectedRows, 0);
    }
    // With no condition at all, only their own rows are reached.
    await alex.query("delete from public.red_lines");
    assert.deepEqual(await stored(alex.id), []);
    assert.deepEqual(await stored(sam.id), before);
  });

  // Reading isn't involved without a condition, so this is the update policy by itself.
  test("aren't reached by a change that names no row", async () => {
    const [sam, alex] = [await person(), await person()];
    for (const { query } of [sam, alex]) {
      await query("delete from public.red_lines");
      await add(query, "Weekend work");
    }
    await alex.query("update public.red_lines set text = 'Taken over'");
    assert.deepEqual((await stored(alex.id)).map(({ text }) => text), ["Taken over"]);
    assert.deepEqual((await stored(sam.id)).map(({ text }) => text), ["Weekend work"]);
  });

  test("can't be added by anyone else, or handed to them", async () => {
    const [sam, alex] = [await person(), await person()];
    const mine = await add(alex.query, "Weekend work");
    await assert.rejects(alex.query("insert into public.red_lines (user_id, text) values ($1, 'Planted')", [sam.id]), DENIED);
    await assert.rejects(alex.query("update public.red_lines set user_id = $1 where id = $2", [sam.id, mine.id]), DENIED);
    assert.equal((await stored(sam.id)).length, STARTER_RED_LINES.length);
  });

  test("stay theirs by policy even if every column could be written", async (t) => {
    const [sam, alex] = [await person(), await person()];
    const mine = await add(alex.query, "Weekend work");
    await database.asOwner("grant insert, update on public.red_lines to authenticated");
    t.after(async () => {
      await database.asOwner("revoke insert, update on public.red_lines from authenticated");
      await database.asOwner("grant insert (text), update (text) on public.red_lines to authenticated");
    });
    await assert.rejects(alex.query("insert into public.red_lines (user_id, text) values ($1, 'Planted')", [sam.id]), DENIED);
    await assert.rejects(alex.query("update public.red_lines set user_id = $1 where id = $2", [sam.id, mine.id]), DENIED);
    await alex.query("delete from public.red_lines where id <> $1", [mine.id]);
    await assert.rejects(alex.query("update public.red_lines set user_id = $1", [sam.id]), DENIED);
    assert.equal((await alex.query("update public.red_lines set text = 'Evening work' where id = $1", [mine.id])).affectedRows, 1);
  });

  test("can't be reached by someone who isn't signed in", async () => {
    const sam = await person();
    for (const sql of [
      "select * from public.red_lines",
      "insert into public.red_lines (text) values ('Planted')",
      "update public.red_lines set text = 'Taken over'",
      "delete from public.red_lines",
      "select * from public.red_line_lists",
      "select public.start_red_lines()",
      "select public.restore_starter_red_line('non-compete')",
    ]) await assert.rejects(database.asVisitor(sql), DENIED, sql);
    assert.equal((await stored(sam.id)).length, STARTER_RED_LINES.length);
  });

  test("go when the account does, and nobody else's do", async () => {
    const [sam, alex] = [await person(), await person()];
    await database.asOwner("delete from auth.users where id = $1", [sam.id]);
    assert.deepEqual(await stored(sam.id), []);
    assert.equal((await alex.list()).length, STARTER_RED_LINES.length);
  });
});

describe("severity", () => {
  test("of a red line someone writes is Medium, and can't be sent", async () => {
    const { query } = await person();
    const { severity, starter_key } = await add(query, "Weekend work");
    assert.deepEqual({ severity, starter_key }, { severity: "Medium", starter_key: null });
    await assert.rejects(query("insert into public.red_lines (text, severity) values ('Evening work', 'High')"), DENIED);
    await assert.rejects(query("insert into public.red_lines (text, starter_key) values ('Evening work', 'late-payment')"), DENIED);
    await assert.rejects(query("update public.red_lines set severity = 'Low'"), DENIED);
    await assert.rejects(query("update public.red_lines set starter_key = 'late-payment'"), DENIED);
  });

  test("of a red line in someone's own words can't be stored as anything else, whoever writes it", async () => {
    const { id } = await person();
    await assert.rejects(
      database.asOwner("insert into public.red_lines (user_id, text, severity) values ($1, 'Evening work', 'High')", [id]),
      { code: "23514", constraint: "red_lines_own_is_medium" },
    );
  });

  test("becomes Medium when a starter red line is reworded, and stays when it is only rewritten the same", async () => {
    const { query, list } = await person();
    const [late, , nonCompete, , shortNotice] = await list();
    await query("update public.red_lines set text = text where id = $1", [nonCompete!.id]);
    await query("update public.red_lines set text = 'Less than 60 days of notice' where id = $1", [shortNotice!.id]);
    await query("update public.red_lines set text = 'Payment later than 14 days after invoice' where id = $1", [late!.id]);
    const rows = new Map((await list()).map((row) => [row.id, row]));
    assert.deepEqual([rows.get(nonCompete!.id)!.severity, rows.get(nonCompete!.id)!.starter_key], ["High", "non-compete"]);
    for (const { id } of [late!, shortNotice!]) {
      assert.deepEqual([rows.get(id)!.severity, rows.get(id)!.starter_key], ["Medium", null]);
    }
  });
});

describe("the starter red lines", () => {
  const asRows = (rows: Row[]) => rows.map(({ starter_key: id, text, severity }) => ({ id, text, severity }));

  test("are the same in the database as in the code, in the same order", async () => {
    assert.deepEqual(asRows(await (await person()).list()), STARTER_RED_LINES);
  });

  test("don't come twice, or come back once removed", async () => {
    const { query, list } = await person();
    await query("delete from public.red_lines where starter_key = 'non-compete'");
    await query("select public.start_red_lines()");
    assert.deepEqual((await list()).map((row) => row.starter_key), STARTER_RED_LINES.map(({ id }) => id).filter((id) => id !== "non-compete"));
    await query("delete from public.red_lines");
    await query("select public.start_red_lines()");
    assert.deepEqual(await list(), []);
  });

  test("aren't needed for an account to be created", async () => {
    const { query } = await database.signUp();
    assert.deepEqual(await listOf(query), []);
  });

  test("can be put back as they were, where they were, and only once", async () => {
    const { query, list } = await person();
    await add(query, "Weekend work");
    const before = asRows(await list());
    await query("delete from public.red_lines where starter_key = 'non-compete'");
    for (const _ of [1, 2]) await query("select public.restore_starter_red_line('non-compete')");
    assert.deepEqual(asRows(await list()), before);
    await query("select public.restore_starter_red_line('unlimited-liability')");
    assert.deepEqual(asRows(await list()), before);
  });
});

describe("what can be stored", () => {
  test(`is up to ${MAX_RED_LINES} red lines, however they are added`, async () => {
    const { query, list } = await person();
    const room = MAX_RED_LINES - STARTER_RED_LINES.length;
    const full = { code: "RL030" };
    await assert.rejects(query("insert into public.red_lines (text) select 'Number ' || n from generate_series(1, $1::int) n", [room + 1]), full);
    await query("insert into public.red_lines (text) select 'Number ' || n from generate_series(1, $1::int) n", [room]);
    assert.equal((await list()).length, MAX_RED_LINES);
    await assert.rejects(add(query, "One more"), full);

    await query("delete from public.red_lines where starter_key = 'non-compete'");
    await add(query, "One more");
    await assert.rejects(query("select public.restore_starter_red_line('non-compete')"), full);
    // Someone else's list being full is no concern of theirs.
    await add((await person()).query, "One more");
  });

  test(`is up to ${MAX_RED_LINE_LENGTH} characters of words on one line`, async () => {
    const { query } = await person();
    await add(query, "a".repeat(MAX_RED_LINE_LENGTH));
    for (const text of ["a".repeat(MAX_RED_LINE_LENGTH + 1), "", "   ", "Weekend\nwork"]) {
      await assert.rejects(add(query, text), { code: "23514" }, JSON.stringify(text));
      await assert.rejects(query("update public.red_lines set text = $1", [text]), { code: "23514" });
    }
  });

  test("doesn't include the same red line twice on one list", async () => {
    const [sam, alex] = [await person(), await person()];
    await add(sam.query, "Weekend work");
    await assert.rejects(add(sam.query, "weekend WORK"), { code: "23505" });
    await add(alex.query, "Weekend work");
  });
});
