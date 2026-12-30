import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "public/js/contact-form.js"), "utf8");

test("contact-form.js uses updated SMS copy and consent versions", () => {
  assert.match(source, /sms-2026-12-29/);
  assert.match(source, /terms-2026-12-29/);
  assert.match(
    source,
    /I agree to receive text messages from ATW\.Net about customer care/,
  );
  assert.match(source, /Please agree to the Terms of Service and Privacy Policy to continue/);
  assert.match(source, /\[Consent\] Terms accepted:/);
});

test("contact-form.js omits legacy SMS legal wording", () => {
  assert.doesNotMatch(source, /Twilio/i);
  assert.doesNotMatch(source, /mixed campaign/i);
  assert.doesNotMatch(source, /4 messages per week/i);
  assert.doesNotMatch(source, /marketing and customer care/i);
  assert.doesNotMatch(source, /\(version /);
});