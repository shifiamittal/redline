import { readFileSync } from "node:fs";

export type Fixture = {
  text: string;
  planted: { id: string; severity: string; sentences: string[] }[];
};

export function readFixture(name: "adhesion-contract" | "clean-contract"): Fixture {
  const read = (extension: string) =>
    readFileSync(new URL(`../fixtures/${name}.${extension}`, import.meta.url), "utf8");
  return { text: read("txt"), planted: JSON.parse(read("json")).planted };
}
