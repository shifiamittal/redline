import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { readFixture } from "./support/fixtures.ts";
import { scriptedModel } from "./support/scripted-model.ts";
import type { ModelPoint } from "./support/scripted-model.ts";

async function summaryOf(point: Partial<ModelPoint>, text: string) {
  const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, scriptedModel({ points: [point] }));
  assert.ok(outcome.ok);
  const { points, someDropped } = outcome.analysis.summary;
  assert.equal(someDropped, points.length === 0);
  return points;
}

/** Whether a claim is shown when this one sentence is the whole contract. */
const isShown = async (claim: string, sentence: string) => (await summaryOf({ claim, quotes: [sentence] }, sentence)).length === 1;

const adhesion = readFixture("adhesion-contract").text;
const clean = readFixture("clean-contract").text;
const BEGINS = "This Agreement begins on the Start Date and has a first term of six months.";
const START_DATE = '"Start Date" means 16 March 2026.';

describe("a date the quoted sentence only names", () => {
  const claim = "The contract starts on 16 March 2026 and first runs for six months.";
  test("drops the point", async () => assert.deepEqual(await summaryOf({ claim, quotes: [BEGINS] }, adhesion), []));
  test("is fine beside the sentence that sets it", async () => {
    assert.equal((await summaryOf({ claim, quotes: [BEGINS], definitions: [START_DATE] }, adhesion)).length, 1);
  });
});

const shown: [string, string, string][] = [
  ["a word for a digit", "The client has five days to reply.", "The Client must reply within 5 days."],
  ["a digit for a word", "The client has 5 days to reply.", "The Client must reply within five days."],
  ["a word of two parts", "You have 45 days.", "The Freelancer has forty-five days."],
  ["a long number in words", "You are paid 1,250 pounds.", "The fee is one thousand two hundred and fifty pounds."],
  ["no comma in a thousand", "You pay 1200 pounds.", "The Freelancer must pay 1,200 pounds."],
  ["pennies that are nothing", "You pay £1,200.", "The Freelancer must pay £1,200.00."],
  ["a currency sign for its name", "You pay £1,200.", "The Freelancer must pay 1,200 pounds."],
  ["a short form of thousand", "You pay £1.2k.", "The Freelancer must pay £1,200."],
  ["millions in digits", "You must be insured for £1,500,000.", "The Freelancer must be insured for £1.5 million."],
  ["percent in words", "You pay 8 percent interest.", "Interest is charged at 8%."],
  ["per cent in words", "You pay five per cent.", "Interest is charged at 5%."],
  ["an ordinal for a day", "Rent is due on the 14th.", "Rent is due on day 14 of each month."],
  ["an ordinal in words", "You are paid on the fifteenth of each month.", "Payment is made on the 15th of each month."],
  ["a number written twice", "The client pays within 14 days.", "The Client will pay within fourteen (14) days."],
  ["a date the other way round", "It starts on 1 March 2026.", "This Agreement starts on March 1, 2026."],
  ["a date with an ordinal", "It starts on 1 March 2026.", "This Agreement starts on the 1st of March 2026."],
  ["a date with a short month", "It starts on 1 September 2026.", "This Agreement starts on 1 Sept 2026."],
  ["a date in figures that can be read only one way", "It starts on 16 March 2026.", "This Agreement starts on 16/03/2026."],
  ["a date with the year first", "It starts on 4 March 2026.", "This Agreement starts on 2026-03-04."],
  ["a day out of a pair", "Work is due on 3 June and 10 June.", "Work is due on 3 and 10 June 2026."],
  ["a date in May", "It starts on 18 May 2026.", "This Agreement begins on 18 May 2026."],
  ["one for a single", "One arbitrator decides.", "Disputes go to a single arbitrator."],
  ["a hyphen before the unit", "It renews for six months at a time.", "It renews for further six-month terms."],
  ["working days under a plain word", "The client has ten days to review it.", "The Client will review it within ten Working Days."],
  ["a line end inside a number in words", "You have 25 days.", "The Freelancer has twenty\nfive days to reply to the Client."],
];
describe("the same figure written another way is the same figure", () => {
  for (const [name, claim, sentence] of shown) test(name, async () => assert.ok(await isShown(claim, sentence)));
});

const ordinary: [string, string, string][] = [
  ["one of", "One of you must give notice.", "Either party must give notice."],
  ["no one, each one and one another", "No one else may see it, and you each tell one another.", "The parties will keep it private and will notify each other."],
  ["one side", "If one side breaks a promise, the other may end it.", "If a party is in breach, the other party may end it."],
  ["once", "The client owns the work once it has paid.", "Ownership passes when the Client has paid in full."],
  ["first and second as an order", "The client first reviews it, then gets a second look.", "The Client will review the work and may review it again."],
  ["third party", "You list any third party fonts.", "The Freelancer will list fonts owned by others."],
  ["may the verb", "You may work for others.", "The Freelancer is free to work for other customers."],
  ["May the verb at the start", "May you work for others? Yes.", "The Freelancer is free to work for other customers."],
  ["a month as a rate", "You are paid 2,400 pounds a month.", "The monthly fee is 2,400 pounds."],
  ["an hour as a rate", "Extra work is paid at 45 pounds an hour.", "The hourly rate for additional work is 45 pounds."],
  ["both and either", "Both sides can end it.", "Either party may end this Agreement."],
  ["a number inside a name", "You deliver HTML5 files.", "Files are delivered as web pages in HTML5."],
  ["words with a number inside them", "Someone often tends to weigh the tone.", "The parties will consider the style."],
];
describe("ordinary words aren't figures", () => {
  for (const [name, claim, sentence] of ordinary) test(name, async () => assert.ok(await isShown(claim, sentence)));
});

const dropped: [string, string, string][] = [
  ["another amount", "You pay 1,300 pounds.", "The Freelancer must pay 1,200 pounds."],
  ["another amount in words", "You have six days.", "The Freelancer has five days."],
  ["another percentage", "You pay 9% interest.", "Interest is charged at 8%."],
  ["another month", "It starts on 1 April 2026.", "This Agreement starts on 1 March 2026."],
  ["another day", "It starts on 2 March 2026.", "This Agreement starts on 1 March 2026."],
  ["another year", "It starts on 1 March 2027.", "This Agreement starts on 1 March 2026."],
  ["a day and a month from different dates", "Sketches are due on 3 June.", "Sketches are due on 5 June and files on 3 July."],
  ["May, when the sentence only says may", "You can start in May.", "The Freelancer may start at any time."],
  ["a month on its own", "You can start in April.", "The Freelancer may start in March."],
  ["a date in figures that can be read two ways", "It starts on 3 April 2026.", "This Agreement starts on 03/04/2026."],
  ["the same number of something else", "You have 14 months.", "The Freelancer has 14 days."],
  ["a day of the month for a number of days", "You have 30 days.", "Templates are due on 30 April 2026."],
  ["another currency", "You pay $500.", "The Freelancer must pay £500."],
  ["one when the sentence says two", "You get one round of changes.", "The Fees include two rounds of changes."],
  ["a year for twelve months", "It lasts one year.", "This Agreement lasts 12 months."],
  ["a year, without the number, for twelve months", "It lasts for a year.", "This Agreement lasts for 12 months."],
  ["a total nobody wrote", "You make 12 templates.", "The Freelancer will make six templates in April and six templates in June."],
  ["a first day for a last", "You send an invoice on the first day of each month.", "Invoices are sent on the last day of each month."],
  ["twice for once", "You are paid twice a month.", "Payment is made once a month."],
];
describe("a figure that isn't in the sentences drops the point", () => {
  for (const [name, claim, sentence] of dropped) test(name, async () => assert.ok(!(await isShown(claim, sentence))));
});

test("a figure may come from any of the point's sentences, and from nowhere else", async () => {
  const fee = "The monthly fee is 2,400 pounds.";
  const rate = "The hourly rate for additional work is 45 pounds.";
  const claim = "You are paid 2,400 pounds a month, and 45 pounds an hour for extra work.";
  assert.equal((await summaryOf({ claim, quotes: [fee, rate] }, adhesion)).length, 1);
  assert.equal((await summaryOf({ claim, quotes: [fee] }, adhesion)).length, 0);
});

test("a flag isn't held to this, because losing a true one does more harm", async () => {
  const outcome = await analyse(
    { text: adhesion, freelanceAgreement: "yes", redLines: STARTER_RED_LINES },
    scriptedModel({ flags: [{ claim: "You could owe 5 million pounds.", quotes: ["The monthly fee is 2,400 pounds."] }] }),
  );
  assert.ok(outcome.ok);
  assert.equal(outcome.analysis.flags.length, 1);
  assert.equal(outcome.analysis.droppedClaims, "none");
});

// Claims the real model wrote, with the sentences it gave.
const real: [string, string, string[]][] = [
  [adhesion, "You will design and build web page templates for the client's customer projects, with the first six due on 30 April 2026 and the second six due on 30 June 2026.", [
    "The Freelancer will design and build web page templates for the Client's customer projects.",
    "The first set of six templates is due on 30 April 2026.", "The second set of six templates is due on 30 June 2026."]],
  [adhesion, "You invoice on the last working day of each month. The client pays within 14 days only after its own customer pays for the related work.", [
    "The Freelancer will send an invoice on the last Working Day of each month for the Services performed in that month.",
    "The Client will pay each invoice within 14 days after the Client has received payment for the related work from its own customer."]],
  [adhesion, "The contract starts on 16 March 2026 for six months, and renews automatically for further six-month terms unless you give written notice at least 60 days before a term ends. If you leave mid-term, you must pay the client £1,200.", [
    BEGINS, START_DATE,
    "At the end of each term this Agreement renews automatically for another six months unless the Freelancer gives written notice at least 60 days before that term ends.",
    "If the Freelancer leaves before the end of a term, the Freelancer must pay the Client an early exit fee of 1,200 pounds."]],
  [adhesion, "The client can end the contract at any time with 5 days' written notice, paying you for work done up to the end date.", [
    "The Client may end this Agreement at any time by giving the Freelancer five days' written notice, and will pay the Freelancer for all Services performed up to the end date."]],
  [adhesion, "Any dispute is decided in private by one arbitrator, a private judge chosen by the client, and neither side may go to court.", [
    "Any dispute about this Agreement will be decided in private by a single arbitrator chosen by the Client, and neither party may take the dispute to a court."]],
  [clean, "You will be paid 900 pounds for sketches, 1,800 pounds for finished illustrations and 1,100 pounds for packaging files, 3,800 pounds in total.", [
    "Stage one, sketches: 900 pounds.", "Stage two, finished illustrations: 1,800 pounds.",
    "Stage three, print-ready packaging files: 1,100 pounds.", "The total of the Fees is 3,800 pounds."]],
  [clean, "Sketches are due 5 June, finished illustrations 3 July, and packaging files 24 July 2026.", [
    "Sketches for all four lanterns are due on 5 June 2026.", "Finished illustrations are due on 3 July 2026.", "Print-ready packaging files are due on 24 July 2026."]],
  [clean, "You and the client both keep each other's private information private, and this duty lasts two years after the contract ends.", [
    "Each party will keep the other party's confidential information private and will use it only for the purposes of this Agreement.",
    "The duty of confidentiality lasts for two years after this Agreement ends."]],
  [clean, "The contract starts on 18 May 2026 and ends when the last piece of work has been accepted and paid for. You may work for others.", [
    "This Agreement begins on 18 May 2026 and finishes when the last Deliverable has been accepted and paid for.",
    "The Freelancer may work for any other customer during and after this Agreement, including businesses that compete with the Client."]],
];
test("true points over both fixture contracts all pass", async () => {
  for (const [text, claim, quotes] of real) assert.equal((await summaryOf({ claim, quotes }, text)).length, 1, claim);
});
