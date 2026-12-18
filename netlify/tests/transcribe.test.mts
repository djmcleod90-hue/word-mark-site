import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanEntries, INSTRUCTIONS } from "../lib/transcribe.mts";

test("a clearly written rare word comes back with nothing unsure", () => {
  assert.deepEqual(cleanEntries({ entries: [{ word: "Sillage:", definition: "the scent left behind", unsure: [] }] }),
    [{ word: "Sillage", definition: "the scent left behind", unsure: [] }]);
});

test("an unsure word keeps its alternatives, without repeats or itself", () => {
  const [entry] = cleanEntries({ entries: [{ word: "Distrait", definition: "absent-minded", unsure: [
    { text: "Distrait", alternatives: ["Distrail", "distrait", "Distrail", "Distract", "Detrait"] },
  ] }] });
  assert.deepEqual(entry.unsure, [{ text: "Distrait", alternatives: ["Distrail", "Distract", "Detrait"] }]);
});

test("unsure text that isn't in the entry is dropped", () => {
  const [entry] = cleanEntries({ entries: [{ word: "Argot", definition: "jargon of a group", unsure: [
    { text: "slang", alternatives: ["slung"] }, { text: "jargon", alternatives: ["jangon"] }, { text: "jargon", alternatives: [] },
  ] }] });
  assert.deepEqual(entry.unsure, [{ text: "jargon", alternatives: ["jangon"] }]);
});

test("a reply without unsure lists still reads", () => {
  assert.deepEqual(cleanEntries({ entries: [{ word: "Cabal", definition: "secret group" }, { word: " ", definition: "" }] }),
    [{ word: "Cabal", definition: "secret group", unsure: [] }]);
  assert.deepEqual(cleanEntries(null), []);
});

test("the instructions say a rare word isn't unsure by being rare", () => {
  assert.match(INSTRUCTIONS, /a clearly written word you don't recognise is not unsure/);
});
