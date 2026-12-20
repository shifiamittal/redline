// Serves the review page on this computer only, and saves answers.json.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const at = (name) => fileURLToPath(new URL(name, import.meta.url));
const HOST = "127.0.0.1";
const ANSWERS = at("answers.json");
const sampleText = readFileSync(at("sample.json"), "utf8");
const { run, flags } = JSON.parse(sampleText);
/** Ties the answers to these flags, so they can't end up on others. */
const sampleId = createHash("sha256").update(sampleText).digest("hex").slice(0, 16);
/** What each question can be answered with. Null means not answered yet. */
const CHOICES = { reading: ["correct", "wrong", "opposite"], offerInvents: ["no", "yes"], worthWarning: ["yes", "harmless"] };

let state = { run, sampleId, answers: [] };
if (existsSync(ANSWERS)) {
  state = JSON.parse(readFileSync(ANSWERS, "utf8"));
  if (state.sampleId !== sampleId) {
    console.error("answers.json belongs to different flags. Move it somewhere else, then start again. Nothing in it was changed.");
    process.exit(1);
  }
}

/** One flag's answers with only the fields we keep, or an error. */
function checked(sent) {
  if (sent?.sampleId !== sampleId) throw new Error("This page is showing different flags. Reload it.");
  if (!flags.some(({ number }) => number === sent.number)) throw new Error("That flag isn't in the list.");
  if (typeof sent.note !== "string" || sent.note.length > 5000) throw new Error("The note is too long.");
  const answer = { number: sent.number, id: flags.find(({ number }) => number === sent.number).id };
  for (const [question, choices] of Object.entries(CHOICES)) {
    const value = sent[question] ?? null;
    if (value !== null && !choices.includes(value)) throw new Error("An answer isn't one of the choices.");
    answer[question] = value;
  }
  return { ...answer, note: sent.note, updatedAt: new Date().toISOString() };
}

/** Writes beside the file, then swaps it in, so a crash can't leave half a file. */
function save(answer) {
  const answers = [...state.answers.filter(({ number }) => number !== answer.number), answer].sort((a, b) => a.number - b.number);
  const next = { ...state, answers };
  writeFileSync(`${ANSWERS}.tmp`, `${JSON.stringify(next, null, 2)}\n`);
  renameSync(`${ANSWERS}.tmp`, ANSWERS);
  state = next;
}

async function bodyOf(request) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > 100_000) throw new Error("Too much was sent.");
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}

let port = 4327;
const server = createServer(async (request, response) => {
  const reply = (status, type, body) => {
    response.writeHead(status, { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    response.end(body);
  };
  const json = (status, value) => reply(status, "application/json", JSON.stringify(value));
  // Other websites open in the browser must not be able to read or change the answers.
  const ownHosts = [`${HOST}:${port}`, `localhost:${port}`];
  const { host, origin } = request.headers;
  if (!ownHosts.includes(host) || (origin && !ownHosts.some((own) => origin === `http://${own}`))) return json(403, { error: "Not allowed." });

  const route = `${request.method} ${request.url.split("?")[0]}`;
  if (route === "GET /") return reply(200, "text/html", readFileSync(at("index.html"), "utf8"));
  if (route === "GET /sample.json") return reply(200, "application/json", sampleText);
  if (route === "GET /answers.json") return json(200, state);
  if (route === "POST /answer") {
    if (!request.headers["content-type"]?.startsWith("application/json")) return json(415, { error: "Send JSON." });
    let answer;
    try {
      answer = checked(await bodyOf(request));
    } catch (error) {
      return json(400, { error: error.message });
    }
    try {
      save(answer);
    } catch (error) {
      return json(500, { error: error.message });
    }
    return json(200, { saved: true });
  }
  return json(404, { error: "Nothing here." });
});
server.on("error", (error) => {
  if (error.code !== "EADDRINUSE" || port >= 65535) throw error;
  port += 1;
  server.listen(port, HOST);
});
server.on("listening", () => console.log(`Review page: http://${HOST}:${port}/`));
server.listen(port, HOST);
