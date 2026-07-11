"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  t,
  median,
  findLowestPoint,
  findRecentLow,
  analyzePriceTrend,
  getDeliveryRisk,
  severityOfReason,
  getDeliverySeverity,
} = require("../content.js");

const DAY = 24 * 60 * 60 * 1000;
const isoDaysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();

// points: [{ amount, daysAgo }]
function makeProduct(currentPrice, points, currency = "CHF") {
  return {
    price: { amountInclusive: currentPrice, currency },
    priceHistory: {
      points: points.map((p) => ({
        price: { amountInclusive: p.amount, currency },
        validFrom: isoDaysAgo(p.daysAgo),
      })),
    },
  };
}

test("median", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([42]), 42);
});

test("findLowestPoint", () => {
  assert.equal(findLowestPoint([{ amount: 5 }, { amount: 2 }, { amount: 9 }]).amount, 2);
  assert.equal(findLowestPoint([]), null);
});

test("findRecentLow ignores points outside the window", () => {
  const points = [
    { amount: 50, validFrom: new Date(Date.now() - 5 * DAY) },
    { amount: 30, validFrom: new Date(Date.now() - 40 * DAY) }, // outside 30d
    { amount: 70, validFrom: new Date(Date.now() - 10 * DAY) },
  ];
  assert.equal(findRecentLow(points, 30).amount, 50);
});

test("analyzePriceTrend: no history", () => {
  const trend = analyzePriceTrend(makeProduct(100, []));
  assert.equal(trend.hasHistory, false);
  assert.equal(trend.isHike, false);
  assert.equal(trend.isUrgent, false);
});

test("analyzePriceTrend: multipleVsTypical is current / median", () => {
  const trend = analyzePriceTrend(
    makeProduct(200, [
      { amount: 100, daysAgo: 60 },
      { amount: 100, daysAgo: 30 },
      { amount: 100, daysAgo: 5 },
    ]),
  );
  assert.equal(trend.baseline, 100);
  assert.ok(Math.abs(trend.multipleVsTypical - 2) < 1e-9);
  assert.equal(trend.isHike, true);
  assert.equal(trend.isUrgent, true);
});

test("analyzePriceTrend: sudden spike is a hike, sudden, and urgent", () => {
  const trend = analyzePriceTrend(
    makeProduct(4594.95, [
      { amount: 1096, daysAgo: 80 },
      { amount: 899, daysAgo: 60 },
      { amount: 912, daysAgo: 20 },
      { amount: 1299, daysAgo: 2 },
    ]),
  );
  assert.equal(trend.isHike, true);
  assert.equal(trend.isSuddenHike, true);
  assert.equal(trend.isUrgent, true);
  assert.ok(trend.multipleVsTypical > 4);
});

test("analyzePriceTrend: small gradual climb is notable but neither sudden nor urgent", () => {
  const trend = analyzePriceTrend(
    makeProduct(123, [
      { amount: 100, daysAgo: 85 },
      { amount: 105, daysAgo: 70 },
      { amount: 110, daysAgo: 50 },
      { amount: 115, daysAgo: 35 },
      { amount: 120, daysAgo: 20 },
      { amount: 122, daysAgo: 5 },
    ]),
  );
  assert.equal(trend.isHike, true); // ~23% above the 3-month low
  assert.equal(trend.isSuddenHike, false); // no single recent reference jumped
  assert.equal(trend.isUrgent, false); // gradual, so not red
});

test("analyzePriceTrend: large gradual climb is urgent by magnitude but still not sudden", () => {
  // Most points sit near the current price (so median is close and the
  // sudden-move checks stay small), while the lone early point is far below.
  const trend = analyzePriceTrend(
    makeProduct(196, [
      { amount: 100, daysAgo: 85 },
      { amount: 190, daysAgo: 70 },
      { amount: 192, daysAgo: 55 },
      { amount: 193, daysAgo: 40 },
      { amount: 194, daysAgo: 25 },
      { amount: 195, daysAgo: 10 },
    ]),
  );
  assert.equal(trend.isUrgent, true); // ~96% above the window low
  assert.equal(trend.isSuddenHike, false); // but no sudden jump -> no combo flag
});

test("getDeliveryRisk: fast, definite delivery is not uncertain", () => {
  const risk = getDeliveryRisk({ availability: { mail: { classification: "WITHIN5_DAYS" } } });
  assert.equal(risk.isUncertain, false);
});

test("getDeliveryRisk: WITHIN bucket at/above threshold flags days", () => {
  const risk = getDeliveryRisk({ availability: { mail: { classification: "WITHIN14_DAYS" } } });
  assert.equal(risk.isUncertain, true);
  assert.deepEqual(risk.reasons, [{ kind: "days", days: 14 }]);
  assert.equal(getDeliverySeverity(risk), "mild");
});

test("getDeliveryRisk: MORE_THAN bucket is open-ended and severe", () => {
  const risk = getDeliveryRisk({ availability: { mail: { classification: "MORE_THAN39_DAYS" } } });
  assert.equal(risk.isUncertain, true);
  assert.equal(risk.reasons[0].kind, "days");
  assert.equal(risk.reasons[0].atLeast, true);
  assert.equal(getDeliverySeverity(risk), "severe");
});

test("getDeliveryRisk: unknown availability is severe", () => {
  const risk = getDeliveryRisk({ availability: { mail: { classification: "UNKNOWN" } } });
  assert.equal(getDeliverySeverity(risk), "severe");
});

test("getDeliveryRisk: wide window flags vague and captures the end date", () => {
  const from = "2026-09-17T22:00:00.000Z";
  const to = "2026-10-25T23:00:00.000Z";
  const risk = getDeliveryRisk({
    availability: {
      mail: { classification: "MORE_THAN39_DAYS" },
      mailDetail: { expectedDelivery: { from, to } },
    },
  });
  const kinds = risk.reasons.map((r) => r.kind);
  assert.ok(kinds.includes("days"));
  assert.ok(kinds.includes("vague"));
  assert.equal(risk.expectedTo.getTime(), new Date(to).getTime());
  assert.equal(getDeliverySeverity(risk), "severe");
});

test("getDeliveryRisk: narrow window on a fast bucket is not uncertain", () => {
  const risk = getDeliveryRisk({
    availability: {
      mail: { classification: "WITHIN3_DAYS" },
      mailDetail: {
        expectedDelivery: { from: isoDaysAgo(-1), to: isoDaysAgo(-3) }, // 2-day spread
      },
    },
  });
  assert.equal(risk.isUncertain, false);
});

test("severityOfReason", () => {
  assert.equal(severityOfReason({ kind: "unknown" }), "severe");
  assert.equal(severityOfReason({ kind: "days", days: 39, atLeast: true }), "severe");
  assert.equal(severityOfReason({ kind: "days", days: 35 }), "severe");
  assert.equal(severityOfReason({ kind: "days", days: 25 }), "notable");
  assert.equal(severityOfReason({ kind: "days", days: 14 }), "mild");
  assert.equal(severityOfReason({ kind: "vague", spanDays: 25 }), "severe");
  assert.equal(severityOfReason({ kind: "vague", spanDays: 15 }), "notable");
  assert.equal(severityOfReason({ kind: "vague", spanDays: 10 }), "mild");
});

test("t: substitution, English fallback, and missing values", () => {
  assert.equal(t("en", "panelTitle"), "Marketplace Watchdog");
  assert.equal(t("en", "alertThirdParty", { retailer: "Galaxus" }), "⚠ Not sold by Galaxus directly");
  assert.equal(t("de", "panelTitle"), "Marketplace Watchdog"); // de falls back to en
  assert.equal(t("en", "totallyMadeUpKey"), "totallyMadeUpKey"); // unknown key -> key
  assert.match(t("en", "alertThirdParty", {}), /\{retailer\}/); // missing param left as-is
});
