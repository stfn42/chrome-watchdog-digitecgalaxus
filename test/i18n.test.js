"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { MESSAGES, SUPPORTED_LOCALES } = require("../content.js");

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const enKeys = Object.keys(MESSAGES.en).sort();
const otherLocales = SUPPORTED_LOCALES.filter((l) => l !== "en");

test("every supported locale has a message catalog", () => {
  for (const locale of SUPPORTED_LOCALES) {
    assert.ok(MESSAGES[locale], `missing catalog for ${locale}`);
  }
});

for (const locale of otherLocales) {
  test(`${locale}: has exactly the same keys as en`, () => {
    assert.deepEqual(Object.keys(MESSAGES[locale]).sort(), enKeys);
  });

  test(`${locale}: every string keeps the same placeholders as en`, () => {
    for (const key of enKeys) {
      assert.deepEqual(
        placeholders(MESSAGES[locale][key]),
        placeholders(MESSAGES.en[key]),
        `placeholder mismatch in ${locale}.${key}`,
      );
    }
  });

  test(`${locale}: no string was left untranslated except the brand`, () => {
    for (const key of enKeys) {
      if (key === "panelTitle" || key === "valueSellerThirdParty") continue;
      assert.notEqual(MESSAGES[locale][key], MESSAGES.en[key], `${locale}.${key} is still English`);
    }
  });
}
