import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OTHER } from "../../lib/analysis/red-lines.ts";
import { checkFor, readAgreements } from "./set.ts";

/*
 * Every set of test documents that npm run eval measures. They are all measured
 * the same way: see PRD.md, "How we measure it". To add one, put its documents and
 * keys in a folder and give it an entry in SETS. eval/README.md says how.
 */

/** `check` is the one it should come under, or null for a type PRD.md doesn't name, which is out of scope. */
export type Planted = { id: string; clauseType: string; check: string | null; sentences: string[] };
/** A document with nothing planted is a clean one. */
export type TestDocument = { id: string; text: string; planted: Planted[] };

export type TestSet = {
  /** Used on the command line and in the names of saved runs. */
  name: string;
  title: string;
  /** Where its documents and keys are, from the root of the repository. */
  folder: string;
  read: (folder: string) => TestDocument[];
  /** What a reader of the numbers needs to know about this set. */
  limit: string;
  /** What its clean documents should come back with. */
  cleanShould: string;
  /** A folder whose subfolders are runs made by npm run evaluate, which --saved can measure too. */
  evaluateRuns?: string;
};

export const SETS: TestSet[] = [
  {
    name: "freelance", title: "Freelance agreements", folder: "evaluation/agreements", read: readAgreementSet, evaluateRuns: "evaluation/again",
    limit: "These agreements decide whether Redline is good enough. A model wrote them, so these numbers are an upper bound and never a promise to a reader.",
    cleanShould: "should come back with no High flags. A lower one can be fair",
  },
  {
    name: "other-documents", title: "Other documents", folder: "evaluation/other-documents/corpus", read: readManifestSet,
    limit: "A side check: these aren't freelance agreements. A model wrote them, so these numbers are an upper bound and never a promise to a reader.",
    cleanShould: "should come back with no flags",
  },
  {
    name: "follow-up", title: "Follow-up agreements", folder: "evaluation/follow-up/agreements", read: readAgreementSet, evaluateRuns: "evaluation/follow-up/results",
    limit: "Short agreements written to test two fixes. A model wrote them, so these numbers are an upper bound and never a promise to a reader.",
    cleanShould: "should come back with no High flags. A lower one can be fair",
  },
];

/** A folder of NN-name.txt files, each with its key in NN-name.json. The format is in evaluation/README.md. */
export function readAgreementSet(folder: string): TestDocument[] {
  return readAgreements(folder).map(({ name, text, key }) => ({
    id: name, text,
    planted: key.planted.map(({ id, riskType, sentences }) => {
      const check = checkFor(riskType);
      return { id, clauseType: riskType, check: check === OTHER ? null : check, sentences };
    }),
  }));
}

/** The check that each type in a manifest set's keys should come under, or null for a type PRD.md doesn't name. */
export const CHECK_FOR_TYPE: Record<string, string | null> = {
  "arbitration-and-class-action-waiver": "private-arbitration",
  "unilateral-modification": "client-changes-terms",
  "non-compete": "non-compete",
  "auto-renewal": "renewal-or-exit-fee",
  indemnification: "unlimited-liability",
  "limitation-of-liability": null,
  "fee-escalators-and-late-fees": null,
};

type Manifest = { documents: { id: string; document: string; sidecar: string }[] };

/** A folder with a manifest.json, which lists each document and its key. The paths in it are relative to there. */
export function readManifestSet(folder: string): TestDocument[] {
  const read = (path: string) => readFileSync(join(folder, path), "utf8");
  return (JSON.parse(read("manifest.json")) as Manifest).documents.map(({ id, document, sidecar }) => {
    const { plantedClauses } = JSON.parse(read(sidecar)) as { plantedClauses: { id: string; clauseType: string; sourceSentence: string }[] };
    return {
      id, text: read(document),
      planted: plantedClauses.map(({ id: clause, clauseType, sourceSentence }) => {
        const check = CHECK_FOR_TYPE[clauseType];
        if (check === undefined) throw new Error(`No mapping for the type "${clauseType}".`);
        return { id: clause, clauseType, check, sentences: [sourceSentence] };
      }),
    };
  });
}
