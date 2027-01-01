import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "public/js/contact-form.js"), "utf8");

test("contact-form.js has required terms checkbox and consent fields", () => {
  assert.match(source, /terms-2026-12-29/);
  assert.match(
    source,
    /I agree to the <a href="\/terms"[^>]*>Terms of Service<\/a> and <a href="\/privacy-policy"[^>]*>Privacy Policy<\/a>\. \*<\/label>/,
  );
  assert.match(source, /id="cf-terms"/);
  assert.match(source, /Please agree to the Terms of Service and Privacy Policy to continue/);
  assert.match(source, /\[Consent\] Terms accepted: yes \(\$\{TERMS_CONSENT_VERSION\}\)/);
  assert.match(source, /smsConsent: false/);
  assert.match(source, /smsConsentVersion: "sms-2026-11-01"/);
  assert.match(source, /termsAccepted: true/);
});

test("contact-form.js has no SMS opt-in checkbox or legacy SMS copy", () => {
  assert.doesNotMatch(source, /cf-sms/);
  assert.doesNotMatch(source, /Twilio/i);
  assert.doesNotMatch(source, /mixed campaign/i);
  assert.doesNotMatch(source, /opt in to SMS/i);
  assert.doesNotMatch(source, /I agree to receive (SMS|text messages)/i);
  assert.doesNotMatch(source, /smsConsent: true/);
});