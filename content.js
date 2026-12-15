(() => {
  "use strict";

  // Persisted-query hash for the site's own "Price trend" chart; a redeploy can
  // rotate it, in which case the fetch fails and we fall back to seller info only.
  const PRICE_CHART_OPERATION_PATH = "/graphql/o/f845dae8b41b0d9cb3b9654dd331f428/priceChartQuery";
  const HISTORY_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
  const RECENT_LOW_WINDOW_DAYS = 30;
  const HIKE_THRESHOLD_PERCENT = 20;
  const URGENT_THRESHOLD_PERCENT = 50;
  const LONG_DELIVERY_THRESHOLD_DAYS = 14;
  const VAGUE_WINDOW_MILD_DAYS = 7;
  const VAGUE_WINDOW_NOTABLE_DAYS = 14;
  const VAGUE_WINDOW_SEVERE_DAYS = 21;
  const PANEL_ID = "phd-price-panel";

  // Only "en" is populated; de/fr/it fall back to it via t().
  const SUPPORTED_LOCALES = ["en", "de", "fr", "it"];
  const MESSAGES = {
    en: {
      panelTitle: "Marketplace Watchdog",
      alertThirdParty: "⚠ Not sold by {retailer} directly",
      alertPriceUrgentMultiple: "⚠ Costs {multiple}× the typical price",
      alertPriceNotableMultiple: "▲ Costs {multiple}× the typical price",
      alertPriceUrgentLow: "⚠ Up {percent}% from its recent low",
      alertPriceNotableLow: "▲ Up {percent}% from its recent low",
      alertDeliveryComboDated: "⚠ Delivery could take until {date}",
      alertDeliveryCombo: "⚠ Delivery isn't guaranteed either",
      neutralSummary: "Current price {current} · 3-month typical {baseline} ({signedPercent}% vs. typical)",
      labelSeller: "Seller",
      valueSellerThirdParty: "{merchant}{countrySuffix}",
      valueSellerRetail: "{retailer} (official)",
      labelHistory: "History",
      historySegmentLast: "Last {price}",
      historySegmentLastTitle: "Last recorded {price} on {date}",
      historySegmentLow: "{days}d low {price}",
      historySegmentLowTitle: "{days}-day low: {price} on {date}",
      historySegmentWindowLow: "3mo low {price}",
      historySegmentWindowLowTitle: "3-month low: {price} on {date}",
      historySegmentTypical: "Typical {price}",
      historySegmentTypicalTitle: "3-month median price: {price}",
      labelDelivery: "Delivery",
      deliverySegmentUnknown: "Unknown",
      deliverySegmentUnknownTitle: "Availability is unknown",
      deliverySegmentDays: "Up to {days}d",
      deliverySegmentDaysTitle: "Delivery can take up to {days} days",
      deliverySegmentDaysAtLeast: "{days}+d",
      deliverySegmentDaysAtLeastTitle: "Delivery is expected to take more than {days} days",
      deliverySegmentVague: "{spanDays}d window",
      deliverySegmentVagueTitle: "Delivery window spans {spanDays} days: {from} – {to}",
      comboExplanation: "Inflated price plus uncertain delivery is a common dark pattern.",
      noHistory: "No price history recorded yet for this listing.",
    },
    de: {
      panelTitle: "Marketplace Watchdog",
      alertThirdParty: "⚠ Wird nicht direkt von {retailer} verkauft.",
      alertPriceUrgentMultiple: "⚠ Angebot {multiple}× so teuer wie der typische Preis",
      alertPriceNotableMultiple: "▲ Angebot {multiple}× so teuer wie der typische Preis",
      alertPriceUrgentLow: "⚠ {percent}% über dem jüngsten Tiefstand",
      alertPriceNotableLow: "▲ {percent}% über dem jüngsten Tiefstand",
      alertDeliveryComboDated: "⚠ Lieferung möglicherweise erst am {date}",
      alertDeliveryCombo: "⚠ Lieferung ist ebenfalls nicht garantiert",
      neutralSummary: "Aktueller Preis {current} · üblich (3 Monate) {baseline} ({signedPercent}% vgl. üblich)",
      labelSeller: "Verkäufer",
      valueSellerThirdParty: "{merchant}{countrySuffix}",
      valueSellerRetail: "{retailer} (offiziell)",
      labelHistory: "Verlauf",
      historySegmentLast: "Zuletzt {price}",
      historySegmentLastTitle: "Zuletzt erfasst {price} am {date}",
      historySegmentLow: "{days}T-Tief {price}",
      historySegmentLowTitle: "{days}-Tage-Tief: {price} am {date}",
      historySegmentWindowLow: "3-Mt.-Tief {price}",
      historySegmentWindowLowTitle: "3-Monats-Tief: {price} am {date}",
      historySegmentTypical: "Üblich {price}",
      historySegmentTypicalTitle: "Median-Preis (3 Monate): {price}",
      labelDelivery: "Lieferung",
      deliverySegmentUnknown: "Unbekannt",
      deliverySegmentUnknownTitle: "Verfügbarkeit unbekannt",
      deliverySegmentDays: "Bis zu {days}T",
      deliverySegmentDaysTitle: "Lieferung kann bis zu {days} Tage dauern",
      deliverySegmentDaysAtLeast: "{days}+T",
      deliverySegmentDaysAtLeastTitle: "Lieferung dauert voraussichtlich mehr als {days} Tage",
      deliverySegmentVague: "{spanDays}T-Fenster",
      deliverySegmentVagueTitle: "Lieferfenster umfasst {spanDays} Tage: {from} – {to}",
      comboExplanation: "Überhöhter Preis plus unsichere Lieferung ist ein gängiges Dark Pattern.",
      noHistory: "Für dieses Angebot ist noch kein Preisverlauf erfasst.",
    },
    fr: {
      panelTitle: "Marketplace Watchdog",
      alertThirdParty: "⚠ Pas vendu directement par {retailer}",
      alertPriceUrgentMultiple: "⚠ Coûte {multiple}× le prix habituel",
      alertPriceNotableMultiple: "▲ Coûte {multiple}× le prix habituel",
      alertPriceUrgentLow: "⚠ {percent}% au-dessus de son plus bas récent",
      alertPriceNotableLow: "▲ {percent}% au-dessus de son plus bas récent",
      alertDeliveryComboDated: "⚠ Livraison potentiellement pas avant le {date}",
      alertDeliveryCombo: "⚠ Livraison pas garantie non plus",
      neutralSummary: "Prix actuel {current} · habituel (3 mois) {baseline} ({signedPercent}% vs habituel)",
      labelSeller: "Vendeur",
      valueSellerThirdParty: "{merchant}{countrySuffix}",
      valueSellerRetail: "{retailer} (officiel)",
      labelHistory: "Historique",
      historySegmentLast: "Dernier {price}",
      historySegmentLastTitle: "Dernier prix enregistré {price} le {date}",
      historySegmentLow: "Plus bas {days}j {price}",
      historySegmentLowTitle: "Plus bas sur {days} jours : {price} le {date}",
      historySegmentWindowLow: "Plus bas 3 mois {price}",
      historySegmentWindowLowTitle: "Plus bas sur 3 mois : {price} le {date}",
      historySegmentTypical: "Habituel {price}",
      historySegmentTypicalTitle: "Prix médian sur 3 mois : {price}",
      labelDelivery: "Livraison",
      deliverySegmentUnknown: "Inconnue",
      deliverySegmentUnknownTitle: "Disponibilité inconnue",
      deliverySegmentDays: "Jusqu'à {days}j",
      deliverySegmentDaysTitle: "La livraison peut prendre jusqu'à {days} jours",
      deliverySegmentDaysAtLeast: "{days}+ j",
      deliverySegmentDaysAtLeastTitle: "La livraison devrait prendre plus de {days} jours",
      deliverySegmentVague: "Fenêtre de {spanDays}j",
      deliverySegmentVagueTitle: "La fenêtre de livraison s'étend sur {spanDays} jours : {from} – {to}",
      comboExplanation: "Prix gonflé et livraison incertaine : un dark pattern courant.",
      noHistory: "Aucun historique de prix enregistré pour cette offre.",
    },
    it: {
      panelTitle: "Marketplace Watchdog",
      alertThirdParty: "⚠ Non venduto direttamente da {retailer}",
      alertPriceUrgentMultiple: "⚠ Costa {multiple}× il prezzo abituale",
      alertPriceNotableMultiple: "▲ Costa {multiple}× il prezzo abituale",
      alertPriceUrgentLow: "⚠ {percent}% sopra il minimo recente",
      alertPriceNotableLow: "▲ {percent}% sopra il minimo recente",
      alertDeliveryComboDated: "⚠ Consegna forse non prima del {date}",
      alertDeliveryCombo: "⚠ Nemmeno la consegna è garantita",
      neutralSummary: "Prezzo attuale {current} · abituale (3 mesi) {baseline} ({signedPercent}% vs abituale)",
      labelSeller: "Venditore",
      valueSellerThirdParty: "{merchant}{countrySuffix}",
      valueSellerRetail: "{retailer} (ufficiale)",
      labelHistory: "Cronologia",
      historySegmentLast: "Ultimo {price}",
      historySegmentLastTitle: "Ultimo prezzo registrato {price} il {date}",
      historySegmentLow: "Min {days}g {price}",
      historySegmentLowTitle: "Minimo su {days} giorni: {price} il {date}",
      historySegmentWindowLow: "Min 3 mesi {price}",
      historySegmentWindowLowTitle: "Minimo su 3 mesi: {price} il {date}",
      historySegmentTypical: "Abituale {price}",
      historySegmentTypicalTitle: "Prezzo mediano su 3 mesi: {price}",
      labelDelivery: "Consegna",
      deliverySegmentUnknown: "Sconosciuta",
      deliverySegmentUnknownTitle: "Disponibilità sconosciuta",
      deliverySegmentDays: "Fino a {days}g",
      deliverySegmentDaysTitle: "La consegna può richiedere fino a {days} giorni",
      deliverySegmentDaysAtLeast: "{days}+ g",
      deliverySegmentDaysAtLeastTitle: "La consegna dovrebbe richiedere più di {days} giorni",
      deliverySegmentVague: "Finestra di {spanDays}g",
      deliverySegmentVagueTitle: "La finestra di consegna copre {spanDays} giorni: {from} – {to}",
      comboExplanation: "Prezzo gonfiato e consegna incerta: un dark pattern comune.",
      noHistory: "Nessuno storico prezzi registrato per questa offerta.",
    },
  };

  function t(locale, key, params = {}) {
    const template = MESSAGES[locale]?.[key] ?? MESSAGES.en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name) => (params[name] != null ? params[name] : `{${name}}`));
  }

  function getLocale(nextData) {
    const iso = (nextData?.props?.lang?.iso || document.documentElement.lang || "en").split("-")[0].toLowerCase();
    return SUPPORTED_LOCALES.includes(iso) ? iso : "en";
  }

  function parseNextData(root) {
    const script = root.getElementById("__NEXT_DATA__");
    if (!script) return null;
    try {
      return JSON.parse(script.textContent);
    } catch {
      return null;
    }
  }

  function getNextData() {
    return parseNextData(document);
  }

  // #__NEXT_DATA__ is a one-time hydration payload; Next.js doesn't rewrite it on
  // client-side navigation, so after switching products it still describes the
  // first one. Detect the mismatch by path + offer so we know to re-fetch.
  function nextDataMatchesUrl(nextData) {
    const variables = nextData?.props?.pageProps?.preloadedQuery?.variables;
    if (!variables?.slug || variables.slug !== location.pathname) return false;
    const urlOfferId = new URLSearchParams(location.search).get("offerid");
    const dataOfferId = variables.offer?.id ?? null;
    return (urlOfferId ?? null) === (dataOfferId ?? null);
  }

  async function fetchNextData() {
    try {
      const response = await fetch(location.href, { credentials: "same-origin" });
      if (!response.ok) return null;
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      return parseNextData(doc);
    } catch {
      return null;
    }
  }

  async function getNextDataForCurrentUrl() {
    const domData = getNextData();
    if (domData && nextDataMatchesUrl(domData)) return domData;
    return fetchNextData();
  }

  function getProduct(nextData) {
    return nextData?.props?.pageProps?.preloadedQuery?.rawResponse?.data?.product ?? null;
  }

  function deepFind(obj, key, seen = new Set()) {
    if (obj == null || typeof obj !== "object" || seen.has(obj)) return undefined;
    seen.add(obj);
    if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
    for (const value of Object.values(obj)) {
      if (value && typeof value === "object") {
        const found = deepFind(value, key, seen);
        if (found !== undefined) return found;
      }
    }
    return undefined;
  }

  // Scope to the unambiguous container: a blind deepFind for a generic leaf like
  // "displayName" collides with community posts / user profiles elsewhere.
  function findShopClientConfig(nextData) {
    return (
      nextData?.props?.pageProps?.globalStateInitialValues?.shopClientConfig ??
      deepFind(nextData, "shopClientConfig") ??
      null
    );
  }

  function getMetadataOwner(nextData) {
    const metadata = nextData?.props?.pageProps?.preloadedQuery?.params?.metadata ?? deepFind(nextData, "metadata");
    return metadata?.owner;
  }

  function buildRequestContext(nextData) {
    const shopClientConfig = findShopClientConfig(nextData);
    const globalState = nextData?.props?.pageProps?.globalStateInitialValues;
    return {
      portalId: shopClientConfig?.portalId,
      clientVersion: shopClientConfig?.buildNumber,
      language: nextData?.props?.lang?.ietf ?? deepFind(nextData, "ietf"),
      routeName: nextData?.page,
      teamOwner: getMetadataOwner(nextData),
      experimentationId: globalState?.experimentationId ?? deepFind(nextData, "experimentationId"),
    };
  }

  async function fetchPriceHistory(productId, context) {
    const isoWindowStart = new Date(Date.now() - HISTORY_WINDOW_MS).toISOString();
    const url = `${location.origin}${PRICE_CHART_OPERATION_PATH}`;
    const headers = {
      "content-type": "application/json",
      accept: "application/graphql-response+json; charset=utf-8, application/json; charset=utf-8",
      "x-dg-graphql-client-name": "isomorph",
    };
    if (context.portalId != null) headers["x-dg-portal"] = String(context.portalId);
    if (context.clientVersion) headers["x-dg-graphql-client-version"] = context.clientVersion;
    if (context.language) headers["x-dg-language"] = context.language;
    if (context.routeName) headers["x-dg-routename"] = context.routeName;
    if (context.teamOwner) {
      headers["x-dg-routeowner"] = context.teamOwner;
      headers["x-dg-team"] = context.teamOwner;
    }
    if (context.experimentationId) headers["x-dg-xpid"] = context.experimentationId;
    if (crypto?.randomUUID) headers["x-dg-correlation-id"] = crypto.randomUUID();

    const response = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers,
      body: JSON.stringify({
        variables: {
          id: productId,
          olderThan3MonthTimestamp: isoWindowStart,
          historyFrom: isoWindowStart,
        },
      }),
    });
    if (!response.ok) throw new Error(`priceChartQuery HTTP ${response.status}`);
    const json = await response.json();
    return json?.data?.productById ?? null;
  }

  function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function findLowestPoint(points) {
    if (points.length === 0) return null;
    return points.reduce((min, p) => (p.amount < min.amount ? p : min), points[0]);
  }

  function findRecentLow(validPoints, windowDays) {
    const windowStart = Date.now() - windowDays * 24 * 60 * 60 * 1000;
    return findLowestPoint(validPoints.filter((p) => p.validFrom.getTime() >= windowStart));
  }

  // Compares the current price against four references — the last recorded
  // point, the 3-month median ("typical"), the 30-day low, and the whole-window
  // low. The window-low check is the only one that catches a slow sustained
  // climb, so it's kept out of `isSuddenHike` (see below).
  function analyzePriceTrend(productById) {
    const currentPrice = productById?.price?.amountInclusive;
    const currency = productById?.price?.currency;
    if (typeof currentPrice !== "number" || !currency) return null;

    const points = productById?.priceHistory?.points ?? [];
    const validPoints = points
      .filter((p) => p?.price?.amountInclusive != null)
      .map((p) => ({ amount: p.price.amountInclusive, validFrom: new Date(p.validFrom) }))
      .sort((a, b) => a.validFrom - b.validFrom);

    if (validPoints.length === 0) {
      return { currentPrice, currency, hasHistory: false, isHike: false, isUrgent: false };
    }

    const lastPoint = validPoints[validPoints.length - 1];
    const baseline = median(validPoints.map((p) => p.amount));
    const recentLow = findRecentLow(validPoints, RECENT_LOW_WINDOW_DAYS);
    const windowLow = findLowestPoint(validPoints);

    const percentVsLast = ((currentPrice - lastPoint.amount) / lastPoint.amount) * 100;
    const percentVsBaseline = ((currentPrice - baseline) / baseline) * 100;
    const percentVsRecentLow = recentLow ? ((currentPrice - recentLow.amount) / recentLow.amount) * 100 : null;
    const percentVsWindowLow = ((currentPrice - windowLow.amount) / windowLow.amount) * 100;

    const suddenMovePercent = Math.max(percentVsLast, percentVsBaseline, percentVsRecentLow ?? -Infinity);
    const topPercent = Math.max(suddenMovePercent, percentVsWindowLow);

    return {
      currentPrice,
      currency,
      hasHistory: true,
      lastPoint,
      baseline,
      recentLow,
      windowLow,
      percentVsBaseline,
      multipleVsTypical: currentPrice / baseline,
      topPercent,
      isHike: topPercent >= HIKE_THRESHOLD_PERCENT,
      // Excludes the window-low check, so a gradual climb can't trigger the
      // "inflated price + shaky delivery" combo (which implies a deliberate jump).
      isSuddenHike: suddenMovePercent >= HIKE_THRESHOLD_PERCENT,
      // Pure magnitude, so a large-but-gradual climb still reads as urgent.
      isUrgent: topPercent >= URGENT_THRESHOLD_PERCENT,
    };
  }

  function getSellerInfo(nextData) {
    const product = getProduct(nextData);
    if (!product) return null;

    const retailer = findShopClientConfig(nextData)?.displayName || "the retailer";
    const merchant = product.merchant;
    if (merchant?.name) {
      return {
        isThirdParty: true,
        retailer,
        merchant: merchant.name,
        countrySuffix: merchant.country?.isoCode ? ` (${merchant.country.isoCode})` : "",
      };
    }
    return { isThirdParty: false, retailer };
  }

  // Two independent tells, either or both of which can fire: the ETA is far out
  // (or unknown), and/or the quoted window is suspiciously wide.
  function getDeliveryRisk(product) {
    const availability = product?.availability;
    const classification = availability?.mail?.classification;
    const expected = availability?.mailDetail?.expectedDelivery;
    const reasons = [];

    if (classification === "UNKNOWN") {
      reasons.push({ kind: "unknown" });
    } else if (classification) {
      // WITHIN(n)_DAYS is an upper bound; MORE_THAN(n)_DAYS is open-ended and so
      // treated as severe regardless of n (the wait could be far worse).
      const withinMatch = /^WITHIN(\d+)_DAYS$/.exec(classification);
      const moreThanMatch = /^MORE_THAN(\d+)_DAYS$/.exec(classification);
      if (withinMatch && Number(withinMatch[1]) >= LONG_DELIVERY_THRESHOLD_DAYS) {
        reasons.push({ kind: "days", days: Number(withinMatch[1]) });
      } else if (moreThanMatch) {
        reasons.push({ kind: "days", days: Number(moreThanMatch[1]), atLeast: true });
      }
    }

    // Far end of the window, captured even when it isn't wide enough to flag,
    // so the combo alert can name a concrete date.
    const expectedTo = expected?.to ? new Date(expected.to) : null;

    if (expected?.from && expected?.to) {
      const from = new Date(expected.from);
      const spanDays = Math.round((expectedTo - from) / (24 * 60 * 60 * 1000));
      if (spanDays > VAGUE_WINDOW_MILD_DAYS) {
        reasons.push({ kind: "vague", spanDays, from, to: expectedTo });
      }
    }

    if (reasons.length === 0) return { isUncertain: false };
    return { isUncertain: true, reasons, expectedTo };
  }

  function formatMoney(amount, currency, locale) {
    try {
      return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
    } catch {
      return `${amount.toFixed(2)} ${currency}`;
    }
  }

  function formatDate(date, locale) {
    try {
      return new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric" }).format(date);
    } catch {
      return date.toDateString();
    }
  }

  const HEADER_STYLES = {
    info: "background:#52606d",
    notable: "background:#b45309",
    urgent: "background:#8c1d1d",
  };

  function getSeverity(priceTrend, comboRisk, isThirdParty) {
    if (comboRisk || priceTrend?.isUrgent) return "urgent";
    if (priceTrend?.isHike) return "notable";
    if (isThirdParty) return "info";
    return "neutral";
  }

  const DELIVERY_WARN_DAYS = 21;
  const DELIVERY_SEVERE_DAYS = 30;
  const DELIVERY_VALUE_STYLES = {
    mild: "color:#1f2933;font-weight:600;",
    notable: "color:#b45309;font-weight:700;",
    severe: "color:#b91c1c;font-weight:700;",
  };
  const SEVERITY_RANK = { mild: 1, notable: 2, severe: 3 };

  function severityOfReason(reason) {
    if (reason.kind === "unknown") return "severe";
    if (reason.kind === "days") {
      if (reason.atLeast) return "severe"; // open-ended lower bound
      if (reason.days >= DELIVERY_SEVERE_DAYS) return "severe";
      if (reason.days >= DELIVERY_WARN_DAYS) return "notable";
      return "mild";
    }
    if (reason.spanDays >= VAGUE_WINDOW_SEVERE_DAYS) return "severe";
    if (reason.spanDays >= VAGUE_WINDOW_NOTABLE_DAYS) return "notable";
    return "mild";
  }

  function getDeliverySeverity(deliveryRisk) {
    if (!deliveryRisk?.isUncertain) return null;
    return deliveryRisk.reasons.reduce((worst, reason) => {
      const severity = severityOfReason(reason);
      return SEVERITY_RANK[severity] > SEVERITY_RANK[worst] ? severity : worst;
    }, "mild");
  }

  // Below this, "costs N× the typical price" reads awkwardly, so the hike is
  // phrased as a percentage above its recent low instead.
  const MULTIPLE_ALERT_MIN = 1.5;

  function buildAlertLines(locale, sellerInfo, priceTrend, deliveryRisk, comboRisk) {
    const lines = [];

    if (sellerInfo?.isThirdParty) {
      lines.push(t(locale, "alertThirdParty", { retailer: sellerInfo.retailer }));
    }
    if (priceTrend?.hasHistory && priceTrend.isHike) {
      if (priceTrend.multipleVsTypical >= MULTIPLE_ALERT_MIN) {
        lines.push(
          t(locale, priceTrend.isUrgent ? "alertPriceUrgentMultiple" : "alertPriceNotableMultiple", {
            multiple: priceTrend.multipleVsTypical.toFixed(1),
          }),
        );
      } else {
        lines.push(
          t(locale, priceTrend.isUrgent ? "alertPriceUrgentLow" : "alertPriceNotableLow", {
            percent: Math.round(priceTrend.topPercent),
          }),
        );
      }
    }
    if (comboRisk) {
      lines.push(
        deliveryRisk?.expectedTo
          ? t(locale, "alertDeliveryComboDated", { date: formatDate(deliveryRisk.expectedTo, locale) })
          : t(locale, "alertDeliveryCombo"),
      );
    }

    return lines;
  }

  function buildNeutralSummary(locale, priceTrend) {
    if (!priceTrend?.hasHistory) return null;
    const signed = Math.round(priceTrend.percentVsBaseline);
    return t(locale, "neutralSummary", {
      current: formatMoney(priceTrend.currentPrice, priceTrend.currency, locale),
      baseline: formatMoney(priceTrend.baseline, priceTrend.currency, locale),
      signedPercent: `${signed >= 0 ? "+" : ""}${signed}`,
    });
  }

  function buildDetailRows(locale, sellerInfo, priceTrend, deliveryRisk, comboRisk) {
    const rows = [];
    const notes = [];

    if (sellerInfo) {
      rows.push({
        label: t(locale, "labelSeller"),
        value: sellerInfo.isThirdParty
          ? t(locale, "valueSellerThirdParty", { merchant: sellerInfo.merchant, countrySuffix: sellerInfo.countrySuffix })
          : t(locale, "valueSellerRetail", { retailer: sellerInfo.retailer }),
      });
    }

    if (deliveryRisk?.isUncertain) {
      const segments = deliveryRisk.reasons.map((reason) => {
        if (reason.kind === "unknown") {
          return { text: t(locale, "deliverySegmentUnknown"), title: t(locale, "deliverySegmentUnknownTitle") };
        }
        if (reason.kind === "days") {
          return reason.atLeast
            ? {
                text: t(locale, "deliverySegmentDaysAtLeast", { days: reason.days }),
                title: t(locale, "deliverySegmentDaysAtLeastTitle", { days: reason.days }),
              }
            : {
                text: t(locale, "deliverySegmentDays", { days: reason.days }),
                title: t(locale, "deliverySegmentDaysTitle", { days: reason.days }),
              };
        }
        return {
          text: t(locale, "deliverySegmentVague", { spanDays: reason.spanDays }),
          title: t(locale, "deliverySegmentVagueTitle", {
            spanDays: reason.spanDays,
            from: formatDate(reason.from, locale),
            to: formatDate(reason.to, locale),
          }),
        };
      });
      rows.push({
        label: t(locale, "labelDelivery"),
        segments,
        valueStyle: DELIVERY_VALUE_STYLES[getDeliverySeverity(deliveryRisk)],
      });
    }

    if (priceTrend?.hasHistory) {
      const segments = [
        {
          text: t(locale, "historySegmentLast", {
            price: formatMoney(priceTrend.lastPoint.amount, priceTrend.currency, locale),
          }),
          title: t(locale, "historySegmentLastTitle", {
            price: formatMoney(priceTrend.lastPoint.amount, priceTrend.currency, locale),
            date: formatDate(priceTrend.lastPoint.validFrom, locale),
          }),
        },
      ];
      if (priceTrend.recentLow) {
        segments.push({
          text: t(locale, "historySegmentLow", {
            days: RECENT_LOW_WINDOW_DAYS,
            price: formatMoney(priceTrend.recentLow.amount, priceTrend.currency, locale),
          }),
          title: t(locale, "historySegmentLowTitle", {
            days: RECENT_LOW_WINDOW_DAYS,
            price: formatMoney(priceTrend.recentLow.amount, priceTrend.currency, locale),
            date: formatDate(priceTrend.recentLow.validFrom, locale),
          }),
        });
      }
      // Skip when it's the same point as the 30-day low already shown.
      if (
        priceTrend.windowLow &&
        (!priceTrend.recentLow || priceTrend.windowLow.validFrom.getTime() !== priceTrend.recentLow.validFrom.getTime())
      ) {
        segments.push({
          text: t(locale, "historySegmentWindowLow", {
            price: formatMoney(priceTrend.windowLow.amount, priceTrend.currency, locale),
          }),
          title: t(locale, "historySegmentWindowLowTitle", {
            price: formatMoney(priceTrend.windowLow.amount, priceTrend.currency, locale),
            date: formatDate(priceTrend.windowLow.validFrom, locale),
          }),
        });
      }
      segments.push({
        text: t(locale, "historySegmentTypical", { price: formatMoney(priceTrend.baseline, priceTrend.currency, locale) }),
        title: t(locale, "historySegmentTypicalTitle", { price: formatMoney(priceTrend.baseline, priceTrend.currency, locale) }),
      });
      rows.push({ label: t(locale, "labelHistory"), segments });
    } else if (priceTrend && !priceTrend.hasHistory) {
      notes.push(t(locale, "noHistory"));
    }

    if (comboRisk) {
      notes.push(t(locale, "comboExplanation"));
    }

    return { rows, notes };
  }

  // Wordmark strip so the panel doesn't read as a native part of the shop page.
  function buildTitleBar(locale) {
    const bar = document.createElement("div");
    bar.style.cssText = [
      "display:flex",
      "align-items:center",
      "gap:6px",
      "padding:6px 12px",
      "background:#f5f7fa",
      "border-bottom:1px solid #e4e7eb",
      "font-size:11px",
      "font-weight:700",
      "letter-spacing:0.04em",
      "text-transform:uppercase",
      "color:#7b8794",
    ].join(";");

    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "12");
    svg.setAttribute("height", "12");
    svg.setAttribute("aria-hidden", "true");
    for (const [x, y, w, h] of [
      [2, 8, 3, 5],
      [6.5, 5, 3, 8],
      [11, 2, 3, 11],
    ]) {
      const rect = document.createElementNS(NS, "rect");
      rect.setAttribute("x", x);
      rect.setAttribute("y", y);
      rect.setAttribute("width", w);
      rect.setAttribute("height", h);
      rect.setAttribute("fill", "#7b8794");
      svg.appendChild(rect);
    }

    const label = document.createElement("span");
    label.textContent = t(locale, "panelTitle");

    bar.append(svg, label);
    return bar;
  }

  function buildPanel(sellerInfo, priceTrend, deliveryRisk, locale) {
    const comboRisk = Boolean(priceTrend?.isSuddenHike && deliveryRisk?.isUncertain);
    const severity = getSeverity(priceTrend, comboRisk, sellerInfo?.isThirdParty);
    const alertLines = buildAlertLines(locale, sellerInfo, priceTrend, deliveryRisk, comboRisk);

    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.setAttribute("data-extension", "marketplace-watchdog");
    panel.style.cssText = [
      "display:flex",
      "flex-direction:column",
      "margin:8px 0",
      "border:1px solid #d6dade",
      "border-radius:6px",
      "overflow:hidden",
      "font:400 13px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif",
      "max-width:480px",
      "background:#ffffff",
      "color:#1f2933",
    ].join(";");

    panel.appendChild(buildTitleBar(locale));

    if (alertLines.length > 0) {
      const header = document.createElement("div");
      header.style.cssText = [
        "display:flex",
        "flex-direction:column",
        "gap:2px",
        "padding:8px 12px",
        "color:#ffffff",
        "font-weight:700",
        "font-size:13px",
        HEADER_STYLES[severity] ?? HEADER_STYLES.info,
      ].join(";");
      for (const text of alertLines) {
        const line = document.createElement("span");
        line.textContent = text;
        header.appendChild(line);
      }
      panel.appendChild(header);
    }

    const body = document.createElement("div");
    body.style.cssText = "display:flex;flex-direction:column;gap:8px;padding:10px 12px;";

    if (alertLines.length === 0) {
      const summary = buildNeutralSummary(locale, priceTrend);
      if (summary) {
        const summaryLine = document.createElement("div");
        summaryLine.textContent = summary;
        summaryLine.style.cssText = "font-weight:600;";
        body.appendChild(summaryLine);
      }
    }

    const { rows, notes } = buildDetailRows(locale, sellerInfo, priceTrend, deliveryRisk, comboRisk);
    if (rows.length > 0) {
      const grid = document.createElement("div");
      grid.style.cssText = "display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;font-size:12px;color:#52606d;";
      for (const { label, value, segments, valueStyle } of rows) {
        const labelEl = document.createElement("span");
        labelEl.textContent = label;
        labelEl.style.cssText = "color:#7b8794;white-space:nowrap;";

        const valueEl = document.createElement("span");
        valueEl.style.cssText = valueStyle || "color:#1f2933;";
        if (segments) {
          segments.forEach((segment, index) => {
            if (index > 0) valueEl.appendChild(document.createTextNode(" · "));
            const abbr = document.createElement("abbr");
            abbr.textContent = segment.text;
            abbr.title = segment.title;
            abbr.style.cssText = "text-decoration:underline dotted;text-underline-offset:2px;cursor:help;";
            valueEl.appendChild(abbr);
          });
        } else {
          valueEl.textContent = value;
        }
        grid.append(labelEl, valueEl);
      }
      body.appendChild(grid);
    }

    for (const note of notes) {
      const noteEl = document.createElement("span");
      noteEl.textContent = note;
      noteEl.style.cssText = "font-size:12px;color:#52606d;font-style:italic;";
      body.appendChild(noteEl);
    }

    if (body.childElementCount > 0) panel.appendChild(body);

    return panel;
  }

  // The ratings/brand row sits under the price on every product page and is
  // reachable via a stable in-page link, so it's the primary anchor; the offer
  // banner and price-trend section are less reliable fallbacks.
  function findAnchor() {
    const ratingsLink = document.querySelector('a[href="#productRatingsBlock"]');
    if (ratingsLink) {
      const row = ratingsLink.parentElement?.parentElement ?? ratingsLink.parentElement ?? ratingsLink;
      return { el: row, position: "beforebegin" };
    }

    const buttons = Array.from(document.querySelectorAll("button"));
    const offerBanner = buttons.find((btn) => /save\s/i.test(btn.textContent) && /offer for/i.test(btn.textContent));
    if (offerBanner) return { el: offerBanner.parentElement ?? offerBanner, position: "afterend" };

    const priceTrendButton = document.getElementById("priceHistoryBlock");
    if (priceTrendButton) return { el: priceTrendButton.closest("section") ?? priceTrendButton, position: "afterend" };

    return null;
  }

  function insertPanel(panel, anchor) {
    if (document.getElementById(PANEL_ID)) return;
    anchor.el.insertAdjacentElement(anchor.position, panel);
  }

  // Everything the panel needs for the current URL; null means nothing to show.
  async function computeState() {
    const nextData = await getNextDataForCurrentUrl();
    const product = getProduct(nextData);
    if (!product?.id) return null;

    const locale = getLocale(nextData);
    const sellerInfo = getSellerInfo(nextData);
    const deliveryRisk = getDeliveryRisk(product);

    let priceTrend = null;
    try {
      const context = buildRequestContext(nextData);
      const productById = await fetchPriceHistory(product.id, context);
      priceTrend = analyzePriceTrend(productById);
    } catch (err) {
      console.debug("[marketplace-watchdog] price history fetch failed", err);
    }

    if (!sellerInfo && !priceTrend) return null;
    return { sellerInfo, priceTrend, deliveryRisk, locale };
  }

  // A single poll handles both SPA quirks: client-side navigation never re-runs
  // the content script (and history.pushState can't be patched from our isolated
  // world, but reading location.href works), and React re-renders wipe the panel
  // out. So each tick recomputes on URL change and re-inserts if the panel is
  // missing / the anchor only just rendered.
  const POLL_INTERVAL_MS = 500;
  let currentKey = null;
  let currentState = null;
  let computing = false;

  function getRunKey() {
    return location.pathname + location.search;
  }

  async function tick() {
    const key = getRunKey();

    if (key !== currentKey) {
      if (computing) return;
      computing = true;
      currentKey = key;
      currentState = null;
      document.getElementById(PANEL_ID)?.remove();
      try {
        const state = await computeState();
        if (getRunKey() === key) currentState = state; // ignore if URL changed meanwhile
      } finally {
        computing = false;
      }
      return; // insert on a later tick, once the new DOM has settled
    }

    if (!currentState || document.getElementById(PANEL_ID)) return;

    const anchor = findAnchor();
    if (!anchor) return;

    insertPanel(buildPanel(currentState.sellerInfo, currentState.priceTrend, currentState.deliveryRisk, currentState.locale), anchor);
  }

  // Only bootstrap in a real browser. Under Node (the test runner) the file is
  // required just to reach the pure functions exported below, and the browser
  // globals the loop touches don't exist.
  if (typeof document !== "undefined" && typeof location !== "undefined") {
    tick();
    setInterval(tick, POLL_INTERVAL_MS);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      MESSAGES,
      SUPPORTED_LOCALES,
      t,
      median,
      findLowestPoint,
      findRecentLow,
      analyzePriceTrend,
      getDeliveryRisk,
      severityOfReason,
      getDeliverySeverity,
      getSeverity,
    };
  }
})();
