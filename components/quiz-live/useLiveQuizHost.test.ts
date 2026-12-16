import { test } from "node:test";
import assert from "node:assert/strict";
import { liveSocketUrl } from "./useLiveQuizHost";

test("liveSocketUrl strips trailing slashes from the server URL", () => {
  assert.equal(liveSocketUrl("https://api.example.com"), "https://api.example.com/live-quiz");
  assert.equal(liveSocketUrl("https://api.example.com/"), "https://api.example.com/live-quiz");
  assert.equal(liveSocketUrl("https://api.example.com//"), "https://api.example.com/live-quiz");
});
