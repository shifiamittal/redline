// Serves the labelling page on this computer only, and saves labels.json.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const at = (name) => fileURLToPath(new URL(name, import.meta.url));
/** Later sets each have their own folder here. With no name, it's the first ten. */
const set = process.argv[2] ?? "";
if (!/^[a-z0-9-]*$/.test(set) || !existsSync(at(`./${set && `${set}/`}flags.json`))) {
  console.error(`There is no set of flags called "${set}".`);
  process.exit(1);
}
const inSet = (name) => at(`./${set && `${set}/`}${name}`);
const command = `npm run label${set && ` -- ${set}`}`;
const HOST = "127.0.0.1";
const LABELS = inSet("labels.json");
const flagsText = readFileSync(inSet("flags.json"), "utf8");
const { run, flags } = JSON.parse(flagsText);
/** Ties the labels to these ten flags, so they can't end up on another ten. */
const flagsId = createHash("sha256").update(flagsText).digest("hex").slice(0, 16);

let state = { run, flagsId, labels: [], reflection: { text: "", updatedAt: "" } };
if (existsSync(LABELS)) {
  try {
    state = checked(JSON.parse(readFileSync(LABELS, "utf8")));
  } catch (error) {
    console.error(`labels.json can't be used: ${error.message} Move it somewhere else, then start again. Nothing in it was changed.`);
    process.exit(1);
  }
}

/** Returns only the fields we keep, or throws. */
function checked(sent) {
  const text = (value) => {
    if (typeof value !== "string" || value.length > 20_000) throw new Error("A field isn't the text it should be.");
    return value;
  };
  const verdict = (value) => {
    if (value !== "PASS" && value !== "FAIL") throw new Error("A label isn't PASS or FAIL.");
    return value;
  };
  if (sent?.flagsId !== flagsId) throw new Error("It belongs to a different set of flags.");
  if (!Array.isArray(sent.labels)) throw new Error("It has no list of labels.");
  const labels = sent.labels.map((entry) => {
    if (!flags.some(({ number }) => number === entry?.number)) throw new Error("It labels a flag that isn't in the list.");
    if (!Array.isArray(entry.previous)) throw new Error("A label has no list of earlier labels.");
    return {
      number: entry.number,
      label: entry.label === null ? null : verdict(entry.label),
      note: text(entry.note),
      labelledAt: text(entry.labelledAt),
      updatedAt: text(entry.updatedAt),
      previous: entry.previous.map((old) => ({ label: verdict(old?.label), labelledAt: text(old.labelledAt), changedAt: text(old.changedAt) })),
    };
  });
  if (new Set(labels.map(({ number }) => number)).size !== labels.length) throw new Error("It labels one flag twice.");
  return { run, flagsId, labels, reflection: { text: text(sent.reflection?.text), updatedAt: text(sent.reflection.updatedAt) } };
}

/** Keeps the later version of each flag, so an old tab can't undo newer work. Earlier labels from both are kept. */
function merge(ours, theirs) {
  const labels = flags.flatMap(({ number }) => {
    const both = [ours, theirs].flatMap(({ labels }) => labels.filter((entry) => entry.number === number));
    if (!both.length) return [];
    const latest = both.reduce((a, b) => (b.updatedAt >= a.updatedAt ? b : a));
    const previous = new Map(both.flatMap((entry) => entry.previous).map((old) => [old.changedAt, old]));
    return [{ ...latest, previous: [...previous.values()].sort((a, b) => (a.changedAt < b.changedAt ? -1 : 1)) }];
  });
  return { ...ours, labels, reflection: theirs.reflection.updatedAt >= ours.reflection.updatedAt ? theirs.reflection : ours.reflection };
}

/** Writes beside the file, then swaps it in, so a crash can't leave half a file. */
function save(next) {
  const changesOfMind = next.labels.reduce((sum, { previous }) => sum + previous.length, 0);
  writeFileSync(`${LABELS}.tmp`, `${JSON.stringify({ ...next, changesOfMind }, null, 2)}\n`);
  renameSync(`${LABELS}.tmp`, LABELS);
  state = next;
}

async function bodyOf(request) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > 1_000_000) throw new Error("Too much was sent.");
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}

let port = 4317;

const server = createServer(async (request, response) => {
  const reply = (status, type, body) => {
    response.writeHead(status, { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    response.end(body);
  };
  const json = (status, value) => reply(status, "application/json", JSON.stringify(value));
  // Other websites open in the browser must not be able to read or change the labels.
  const ownHosts = [`${HOST}:${port}`, `localhost:${port}`];
  const { host, origin } = request.headers;
  if (!ownHosts.includes(host) || (origin && !ownHosts.some((own) => origin === `http://${own}`))) return json(403, { error: "Not allowed." });

  const route = `${request.method} ${request.url.split("?")[0]}`;
  if (route === "GET /") return reply(200, "text/html", readFileSync(at("index.html"), "utf8").replaceAll("npm run label", command));
  if (route === "GET /flags.json") return reply(200, "application/json", flagsText);
  if (route === "GET /labels.json") return json(200, state);
  if (route === "POST /labels.json") {
    if (!request.headers["content-type"]?.startsWith("application/json")) return json(415, { error: "Send JSON." });
    let next;
    try {
      next = merge(state, checked(await bodyOf(request)));
    } catch (error) {
      return json(400, { error: error.message });
    }
    try {
      save(next);
    } catch (error) {
      return json(500, { error: error.message });
    }
    return json(200, state);
  }
  return json(404, { error: "Nothing here." });
});

server.on("error", (error) => {
  if (error.code !== "EADDRINUSE" || port >= 65535) throw error;
  port += 1;
  server.listen(port, HOST);
});
server.on("listening", () => console.log(`Labelling page: http://${HOST}:${port}/`));
server.listen(port, HOST);
