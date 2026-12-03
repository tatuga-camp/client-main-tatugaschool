import { test } from "node:test";
import assert from "node:assert/strict";
import { isPlainClick, sameTabPath } from "./sameTab";

const ORIGIN = "http://localhost:8181";

const link = (href: string, target = "_blank", attributes: string[] = []) => ({
  href,
  target,
  hasAttribute: (name: string) => attributes.includes(name),
});

test("sameTabPath: a new-tab link to a page of this site opens in this tab", () => {
  assert.equal(
    sameTabPath(link(`${ORIGIN}/subject/abc/reports/def`), ORIGIN),
    "/subject/abc/reports/def",
  );
  assert.equal(
    sameTabPath(link(`${ORIGIN}/subject/abc?menu=Grade#top`, "_BLANK"), ORIGIN),
    "/subject/abc?menu=Grade#top",
  );
  // A relative href, as an attribute rather than the resolved property.
  assert.equal(sameTabPath(link("/subject/abc"), ORIGIN), "/subject/abc");
});

test("sameTabPath: everything else is left to the browser", () => {
  // Same-tab links: the app's own navigation handles them.
  assert.equal(sameTabPath(link(`${ORIGIN}/subject/abc`, ""), ORIGIN), null);
  assert.equal(sameTabPath(link(`${ORIGIN}/subject/abc`, "_self"), ORIGIN), null);
  // Another site, another port, a file to save, a non-page address.
  assert.equal(sameTabPath(link("https://tatugaschool.com/how-to"), ORIGIN), null);
  assert.equal(sameTabPath(link("http://localhost:8080/how-to"), ORIGIN), null);
  assert.equal(
    sameTabPath(link(`${ORIGIN}/file.pdf`, "_blank", ["download"]), ORIGIN),
    null,
  );
  assert.equal(sameTabPath(link("blob:http://localhost:8181/1234"), ORIGIN), null);
  assert.equal(sameTabPath(link("mailto:someone@example.com"), ORIGIN), null);
  assert.equal(sameTabPath(link("http://"), ORIGIN), null);
});

test("isPlainClick: only an unhandled left click without modifier keys", () => {
  const click = (over: Partial<Parameters<typeof isPlainClick>[0]> = {}) => ({
    defaultPrevented: false,
    button: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...over,
  });
  assert.equal(isPlainClick(click()), true);
  assert.equal(isPlainClick(click({ defaultPrevented: true })), false);
  assert.equal(isPlainClick(click({ button: 1 })), false);
  assert.equal(isPlainClick(click({ ctrlKey: true })), false);
  assert.equal(isPlainClick(click({ metaKey: true })), false);
  assert.equal(isPlainClick(click({ shiftKey: true })), false);
  assert.equal(isPlainClick(click({ altKey: true })), false);
});
