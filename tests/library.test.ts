/** Saving, reopening and deleting, through the real Supabase client and the real migrations. */
import assert from "node:assert/strict";
import { after, afterEach, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { analyse } from "../lib/analysis/analyse.ts";
import { handleQuestionRequest } from "../lib/analysis/question-endpoint.ts";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import type { RedLine } from "../lib/analysis/red-lines.ts";
import type { Analysis, FreelanceAnswer } from "../lib/analysis/types.ts";
import {
  deleteDocument, explainSaveError, listDocuments, MAX_NAME_LENGTH, MAX_SAVED_DOCUMENTS, openDocument,
  problemWithName, reasonOf, saveDocument, suggestName, tidyName,
} from "../lib/library.ts";
import type { DocumentToSave } from "../lib/library.ts";
import { addRedLine, loadRedLines } from "../lib/red-line-list.ts";
import { readFixture } from "./support/fixtures.ts";
import { renderResult, wordsIn } from "./support/render.ts";
import { scriptedModel } from "./support/scripted-model.ts";
import { startSupabase } from "./support/supabase-server.ts";

const { text, planted } = readFixture("adhesion-contract");
const clean = readFixture("clean-contract");
const sentences = (id: string) => planted.find((risk) => risk.id === id)!.sentences;
const LIABILITY = sentences("unlimited-liability")[0]!;
const SHORT_NOTICE = sentences("short-notice-ending")[0]!;
const PAY = "The monthly fee is 2,400 pounds.";
const INVENTED = "The Client may keep the Freelancer's laptop.";
const OWN: RedLine = { id: "mine-1", text: "Weekend work", severity: "Medium" };

let supabase: Awaited<ReturnType<typeof startSupabase>>;
before(async () => { supabase = await startSupabase(); });
after(() => supabase.stop());
afterEach(() => supabase.breakWith(null));

async function person() {
  const { id, token } = await supabase.signUp();
  return { id, token, client: createClient(supabase.url, "anon-key", { accessToken: async () => token }) };
}
type Person = Awaited<ReturnType<typeof person>>;

/** A result with everything in it: own red lines, a second match, a dropped flag and a dropped summary point. */
async function fullResult(freelanceAgreement: FreelanceAnswer = "no"): Promise<Analysis> {
  const outcome = await analyse({ text, freelanceAgreement, redLines: [...STARTER_RED_LINES, OWN] }, scriptedModel({
    flags: [
      { quotes: [LIABILITY], checkId: "unlimited-liability", ownRedLines: ["mine-1"], claim: "You pay without a limit.", notCovered: "insurance", dependsOn: "the job is big" },
      { quotes: [SHORT_NOTICE], checkId: "short-notice-ending" },
      { quotes: [INVENTED], severity: "Low" },
    ],
    points: [{ quotes: [PAY], claim: "You are paid 2,400 pounds a month." }, { quotes: [INVENTED] }],
  }));
  assert.ok(outcome.ok);
  return outcome.analysis;
}
const toSave = (analysis: Analysis, changes: Partial<DocumentToSave> = {}): DocumentToSave => ({
  id: crypto.randomUUID(), name: "Harbour job.pdf", text, freelanceAgreement: "no", notes: ["footnotes", "headers"], analysis, ...changes,
});
/** Someone with that result saved. */
async function saver(changes: Partial<DocumentToSave> = {}) {
  const who = await person();
  const document = toSave(await fullResult(), changes);
  await saveDocument(who.client, who.id, document);
  return { ...who, document };
}
const why = (attempt: Promise<unknown>) => attempt.then(() => assert.fail("it should have been refused"), reasonOf);
const open = ({ client, id }: Pick<Person, "client" | "id">, documentId: string) => openDocument(client, id, documentId);

describe("saving and reopening", () => {
  test("gives back everything that was shown, as it was shown", async () => {
    const { document, ...who } = await saver();
    const { savedAt, ...reopened } = await open(who, document.id);
    assert.deepEqual(reopened, document);
    assert.ok(Math.abs(Date.parse(savedAt) - Date.now()) < 60_000);
    assert.equal(renderResult(reopened), renderResult(document));
    assert.deepEqual([document.analysis.droppedClaims, document.analysis.summary.someDropped, document.analysis.flags[0]!.alsoUnder], ["minor", true, ["mine-1"]]);
  });

  test("keeps the text to the character", async () => {
    const odd = `  1.\tPay\r\n\r\n“Fees” are due​ now.\n\n\f  ${clean.text}\r\n `;
    const { document, ...who } = await saver({ text: odd, analysis: await cleanResult(odd), freelanceAgreement: "yes" });
    assert.equal((await open(who, document.id)).text, odd);
  });

  test("shows the checks that were run then, whatever the list says now", async () => {
    const { document, ...who } = await saver();
    await loadRedLines(who.client, who.id);
    await addRedLine(who.client, "Nothing after 6pm");
    const words = wordsIn(renderResult(await open(who, document.id)));
    assert.ok(words.includes("Weekend work") && !words.includes("Nothing after 6pm"));
  });

  test("lists what is there, newest first, without fetching any text", async () => {
    const { document, ...who } = await saver();
    const second = toSave(document.analysis, { name: "Second job" });
    await saveDocument(who.client, who.id, second);
    const list = await listDocuments(who.client, who.id);
    assert.deepEqual(list.map(({ id, name }) => ({ id, name })), [second, document].map(({ id, name }) => ({ id, name })));
    assert.ok(!JSON.stringify(list).includes("Freelancer"));
  });

  test("leaves a question answerable from the saved text", async () => {
    const { document, ...who } = await saver();
    const reopened = await open(who, document.id);
    const response = await handleQuestionRequest(new Request("http://localhost/api/question", {
      method: "POST",
      headers: { authorization: `Bearer ${who.token}` },
      body: JSON.stringify({ text: reopened.text, question: "What is the fee?" }),
    }), {
      env: { NEXT_PUBLIC_SUPABASE_URL: supabase.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" },
      model: () => scriptedModel({ answer: { coverage: "all", claims: [{ quotes: [PAY], claim: "It is 2,400 pounds a month." }] } }),
    });
    const answer = await response.json();
    assert.equal(answer.outcome, "answered");
    assert.equal(answer.claims[0].sources[0].text, PAY);
  });
});

async function cleanResult(of = clean.text): Promise<Analysis> {
  const outcome = await analyse({ text: of, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, scriptedModel());
  assert.ok(outcome.ok && outcome.analysis.noSeriousRisks);
  return outcome.analysis;
}

describe("a saved row that was changed behind Redline's back", () => {
  /** Edits the stored row past every rule, then tries to reopen it. */
  async function reopenAfter(set: string, values: unknown[], changes: Partial<DocumentToSave> = {}) {
    const { document, ...who } = await saver(changes);
    const { affectedRows } = await supabase.database.asOwner(`update public.saved_documents set ${set} where id = $1`, [document.id, ...values]);
    assert.equal(affectedRows, 1);
    return open(who, document.id);
  }
  const withAnalysis = (analysis: unknown) => reopenAfter("analysis = $2", [JSON.stringify(analysis)]);

  test("still opens if the change was to the name", async () => {
    assert.equal((await reopenAfter("name = $2", ["New name"])).name, "New name");
  });

  test("isn't opened with a claim whose sentence isn't in the saved text", async () => {
    const real = await fullResult();
    const [flag, ...rest] = real.flags;
    const [point] = real.summary.points;
    const [source] = flag!.sources;
    const fragment = "pay for all losses";
    const at = text.indexOf("the Freelancer");
    const flags = (sources: unknown) => ({ ...real, flags: [{ ...flag, claim: "A FALSE CLAIM", sources }, ...rest] });
    const bad = [
      flags([{ start: 0, end: INVENTED.length, text: INVENTED }]),
      flags([{ ...source, text: INVENTED }]),
      flags([{ ...source, text: source!.text.replace("no", "an") }]),
      flags([{ ...source, start: source!.start + 1 }]),
      flags([...flag!.sources, { start: 0, end: INVENTED.length, text: INVENTED }]),
      // Word for word, but only a piece of a sentence, which alone can say the opposite.
      flags([{ start: at, end: at + fragment.length, text: text.slice(at, at + fragment.length) }]),
      flags([]), flags(null), flags([null]), flags("words"),
      { ...real, summary: { ...real.summary, points: [{ ...point, sources: [{ start: 0, end: INVENTED.length, text: INVENTED }] }] } },
      { ...real, summary: { ...real.summary, points: [{ ...point, claim: "You are paid 9,900 pounds a month." }] } },
    ];
    for (const analysis of bad) assert.equal(await why(withAnalysis(analysis)), "damaged", JSON.stringify(analysis).slice(0, 300));
  });

  test("isn't opened when the text no longer has the sentences", async () => {
    assert.equal(await why(reopenAfter("text = $2", [text.replace(LIABILITY, "The Freelancer's liability is capped.")])), "damaged");
  });

  test("never passes for a fine contract", async () => {
    const real = await fullResult();
    for (const changes of [
      { noSeriousRisks: true },
      { noSeriousRisks: true, droppedClaims: "serious", flags: [] },
      { flags: [] },
      { flags: undefined }, { checks: undefined }, { checks: [] }, { summary: undefined },
      { droppedClaims: undefined }, { droppedClaims: "some" },
      { untuned: false },
    ]) assert.equal(await why(withAnalysis({ ...real, ...changes })), "damaged", JSON.stringify(changes));
    assert.equal(await why(withAnalysis({})), "damaged");
  });

  test("isn't opened with a part missing or of the wrong kind", async () => {
    const real = await fullResult();
    const [flag, ...rest] = real.flags;
    for (const changes of [
      { severity: "None" }, { severity: "Low" }, { claim: " " }, { gist: 3 }, { counterOffer: null }, { notCovered: {} }, { dependsOn: ["x"] },
      { checkId: "made-up" }, { alsoUnder: ["made-up"] }, { alsoUnder: "mine-1" },
    ]) assert.equal(await why(withAnalysis({ ...real, flags: [{ ...flag, ...changes }, ...rest] })), "damaged", JSON.stringify(changes));
    assert.equal(await why(withAnalysis({ ...real, checks: [...real.checks, { id: "x", text: {} }] })), "damaged");
    assert.equal(await why(withAnalysis({ ...real, checks: [...real.checks, real.checks[0]] })), "damaged");
    assert.equal(await why(reopenAfter("reading_notes = $2", ['["made-up"]'])), "damaged");
    assert.equal(await why(reopenAfter("reading_notes = $2", ['["toString"]'])), "damaged");
    assert.equal(await why(reopenAfter("freelance_agreement = $2", ["yes"])), "damaged");
  });
});

describe("someone else's saved document", () => {
  test("looks the same as one that was never there", async () => {
    const { document } = await saver();
    const alex = await person();
    for (const id of [document.id, crypto.randomUUID(), "not-an-id", "../red_lines"]) assert.equal(await why(open(alex, id)), "gone");
    assert.deepEqual(await listDocuments(alex.client, alex.id), []);
  });

  test("isn't deleted by asking", async () => {
    const { document, ...sam } = await saver();
    const alex = await person();
    await deleteDocument(alex.client, alex.id, document.id);
    assert.equal((await open(sam, document.id)).name, document.name);
  });

  // Another account can sign in on the same browser while a save is under way.
  test("can't be made by a save that started under another account", async () => {
    const [sam, alex] = [await person(), await person()];
    assert.equal(await why(saveDocument(alex.client, sam.id, toSave(await fullResult()))), "unexpected");
    for (const who of [sam, alex]) assert.deepEqual(await listDocuments(who.client, who.id), []);
  });
});

describe("saving", () => {
  test("twice makes one copy", async () => {
    const { document, ...who } = await saver();
    await saveDocument(who.client, who.id, document);
    assert.equal((await listDocuments(who.client, who.id)).length, 1);
  });

  test("at the same id as someone else's document is a failure, not a save", async () => {
    const { document } = await saver();
    const alex = await person();
    assert.equal(await why(saveDocument(alex.client, alex.id, document)), "unexpected");
  });

  test("again after a lost reply works in a library that is now full", async () => {
    const { document, ...who } = await saver();
    await supabase.database.asOwner(
      "insert into public.saved_documents (user_id, name, freelance_agreement, text, analysis) select $1, 'Job', 'yes', 'Words', '{}' from generate_series(1, $2::int)",
      [who.id, MAX_SAVED_DOCUMENTS - 1],
    );
    await saveDocument(who.client, who.id, document);
    assert.equal(await why(saveDocument(who.client, who.id, { ...document, id: crypto.randomUUID() })), "full");
  });

  test("refuses text the database can't keep exactly, and never changes it", async () => {
    const who = await person();
    for (const bad of ["\u0000", "\ud800"]) {
      assert.equal(await why(saveDocument(who.client, who.id, toSave(await fullResult(), { text: text + bad }))), "unstorable");
    }
    assert.deepEqual(await listDocuments(who.client, who.id), []);
  });

  test("says what went wrong, in words that fit it", async () => {
    const who = await person();
    const document = toSave(await fullResult());
    const said = () => saveDocument(who.client, who.id, document).then(() => assert.fail("it should have been refused"), explainSaveError);

    supabase.breakWith(() => ({ status: 500, body: { code: "XX000", message: "secret detail" } }));
    assert.match(await said(), /wasn't saved/);
    assert.doesNotMatch(await said(), /secret/);
    supabase.breakWith(null);
    supabase.signOut(who.token);
    assert.match(await said(), /signed out/);
    const nowhere = createClient("http://127.0.0.1:1", "anon-key", { accessToken: async () => "token" });
    // The save may have arrived and only the answer been lost, so it doesn't claim either way.
    assert.match(await saveDocument(nowhere, who.id, document).then(() => "", explainSaveError), /can't tell whether/);
  });
});

describe("deleting", () => {
  test("removes the text and the analysis, and can be repeated", async () => {
    const { document, ...who } = await saver();
    await deleteDocument(who.client, who.id, document.id);
    const { rows } = await supabase.database.asOwner("select 1 from public.saved_documents where id = $1 or user_id = $2", [document.id, who.id]);
    assert.equal(rows.length, 0);
    assert.equal(await why(open(who, document.id)), "gone");
    await deleteDocument(who.client, who.id, document.id);
  });

  test("never says it worked while the document is still there", async () => {
    const { document, ...who } = await saver();
    await supabase.database.asOwner(`alter policy "Delete your own saved documents" on public.saved_documents using (false)`);
    try {
      assert.equal(await why(deleteDocument(who.client, who.id, document.id)), "unexpected");
    } finally {
      await supabase.database.asOwner(`alter policy "Delete your own saved documents" on public.saved_documents using ((select auth.uid()) = user_id)`);
    }
    supabase.signOut(who.token);
    assert.equal(await why(deleteDocument(who.client, who.id, document.id)), "signed-out");
  });
});

describe("a saved document's name", () => {
  test("starts as the file's name, or the first words of pasted text", () => {
    assert.equal(suggestName("Harbour job.pdf", text), "Harbour job.pdf");
    assert.equal(suggestName(null, "\n \n  SERVICES\tAGREEMENT \r\nBetween us"), "SERVICES AGREEMENT");
    assert.equal([...suggestName(null, "😀".repeat(300))].length, 80);
    assert.equal(problemWithName(suggestName("a".repeat(255), text)), null);
  });

  test("has to be there, and fit", () => {
    assert.equal(tidyName(" Harbour\n job\u0000 "), "Harbour job");
    assert.match(problemWithName(" \n ")!, /name/);
    assert.match(problemWithName("a".repeat(MAX_NAME_LENGTH + 1))!, /201 characters/);
    assert.equal(problemWithName("a".repeat(MAX_NAME_LENGTH)), null);
  });
});
