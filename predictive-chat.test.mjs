import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const code = await readFile(new URL("./predictive-chat.js", import.meta.url), "utf8");
assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|sendBeacon/);
assert.match(code, /https:\/\/copilot\.cloud\.microsoft\/chat\/agent\//);
console.log("Copilot link tests passed.");
