import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_UNAVAILABLE_MESSAGE } from "./server/responses";
import { localizeDemoAlert } from "./swalGuard";

test("an alert carrying the demo's 501 message becomes the localized notice", () => {
  const replaced = localizeDemoAlert(
    [
      {
        title: "Something Went Wrong",
        text: DEMO_UNAVAILABLE_MESSAGE,
        footer: "Code Error: 501",
        icon: "error",
      },
    ],
    "th",
  );
  assert.deepEqual(replaced, [
    {
      icon: "info",
      title: "ใช้ในโหมดทดลองไม่ได้",
      text: "ส่วนนี้ใช้ได้เมื่อสมัครบัญชีจริงแล้ว ในโหมดทดลองจะไม่มีการส่งข้อมูลออกไปไหน",
    },
  ]);
});

test("the title, text, icon form is covered too", () => {
  const replaced = localizeDemoAlert(
    ["Error", DEMO_UNAVAILABLE_MESSAGE, "error"],
    "en",
  ) as Array<{ title: string }>;
  assert.equal(replaced[0].title, "Not available in the demo");
});

test("other alerts are left alone", () => {
  assert.equal(
    localizeDemoAlert([{ title: "Saved", icon: "success" }], "en"),
    null,
  );
  assert.equal(localizeDemoAlert(["Error", "Class number has reached the limit", "error"], "en"), null);
  assert.equal(localizeDemoAlert([], "en"), null);
});

test("the message already in Thai (as the adapter hands it over) is recognised", () => {
  const replaced = localizeDemoAlert(
    [{ title: "Error", text: "ใช้ในโหมดทดลองไม่ได้", icon: "error" }],
    "th",
  ) as Array<{ icon: string; title: string }>;
  assert.equal(replaced[0].icon, "info");
  assert.equal(replaced[0].title, "ใช้ในโหมดทดลองไม่ได้");
});
