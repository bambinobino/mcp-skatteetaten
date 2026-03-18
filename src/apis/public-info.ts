/**
 * Public information from skatteetaten.no — no authentication required.
 * Fetches publicly available tax rules, rates, thresholds and deadlines.
 */

const BASE = "https://www.skatteetaten.no";

/** Strip HTML tags and collapse whitespace from a raw HTML string. */
function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&ndash;/g, "–")
    .replace(/&#8211;/g, "–")
    .replace(/&#160;/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function fetchPage(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "Accept-Language": "no,en;q=0.9",
      "User-Agent": "mcp-skatteetaten/0.1.0",
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  const html = await response.text();
  return stripHtml(html);
}

function extractMainContent(text: string, maxLength = 4000): string {
  // Cut off at common footer markers
  const markers = ["Sist oppdatert", "Del denne siden", "Kontakt oss", "Fant du det du lette"];
  let content = text;
  for (const marker of markers) {
    const idx = content.indexOf(marker);
    if (idx > 500) content = content.substring(0, idx);
  }
  return content.substring(0, maxLength).trim();
}

// ─── Public API methods ────────────────────────────────────────────────────────

/** Index of all rate pages on skatteetaten.no/satser/ */
export async function getSkattesatserIndex(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/`);
  return extractMainContent(text, 6000);
}

/**
 * Get current Norwegian tax rates (skattesatser).
 * Covers income tax (alminnelig inntekt), bracket tax (trinnskatt), social security (trygdeavgift).
 */
export async function getSkattesatser(): Promise<string> {
  const [alminnelig, trinnskatt, trygde] = await Promise.all([
    fetchPage(`${BASE}/satser/alminnelig-inntekt/`),
    fetchPage(`${BASE}/satser/trinnskatt/`),
    fetchPage(`${BASE}/satser/trygdeavgift/`),
  ]);
  return [
    "=== ALMINNELIG INNTEKT ===",
    extractMainContent(alminnelig, 1500),
    "\n=== TRINNSKATT ===",
    extractMainContent(trinnskatt, 1500),
    "\n=== TRYGDEAVGIFT ===",
    extractMainContent(trygde, 1500),
  ].join("\n");
}

/**
 * Get trinnskatt (bracket tax) rates and income thresholds for each bracket.
 */
export async function getTrinnskattSatser(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/trinnskatt/`);
  return extractMainContent(text, 4000);
}

/**
 * Get MVA (merverdiavgift / VAT) rates.
 * Standard 25%, food 15%, transport/hotel/culture 12%.
 */
export async function getMvaSatser(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/merverdiavgift/`);
  return extractMainContent(text, 4000);
}

/**
 * Get the frikortgrense — income threshold below which no tax is withheld.
 */
export async function getFrikortgrense(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/fribelop-for-ungdom/`);
  const frikort = await fetchPage(`${BASE}/person/skatt/skattekort/frikort/`);
  return extractMainContent(frikort, 4000);
}

/**
 * Get tax return (skattemelding) deadlines and important dates.
 */
export async function getSkattemeldingFrister(): Promise<string> {
  const text = await fetchPage(`${BASE}/person/skatt/skatteoppgjoer/`);
  return extractMainContent(text, 4000);
}

/**
 * Get personfradrag (personal allowance) amounts.
 */
export async function getPersonfradrag(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/personfradrag/`);
  return extractMainContent(text, 4000);
}

/**
 * Get minstefradrag (standard employment deduction) rates and maximum amounts.
 */
export async function getMinstefradrag(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/minstefradrag/`);
  return extractMainContent(text, 4000);
}

/**
 * Get formuesskatt (wealth tax) rates and thresholds.
 */
export async function getFormuesskatt(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/formuesskatt/`);
  return extractMainContent(text, 4000);
}

/**
 * Get employer social security contribution (arbeidsgiveravgift) rates by zone.
 */
export async function getArbeidsgiveravgift(): Promise<string> {
  const [rates, zones] = await Promise.all([
    fetchPage(`${BASE}/satser/arbeidsgiveravgift/`),
    fetchPage(`${BASE}/satser/arbeidsgiveravgift-soneinndeling/`),
  ]);
  return [
    "=== ARBEIDSGIVERAVGIFT SATSER ===",
    extractMainContent(rates, 2000),
    "\n=== SONEINNDELING ===",
    extractMainContent(zones, 2000),
  ].join("\n");
}

/**
 * Get corporate income tax (selskapsskatt) rates.
 */
export async function getSelskapsskatt(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/alminnelig-inntekt/`);
  return extractMainContent(text, 4000);
}

/**
 * Get depreciation rates (avskrivningssatser) for business assets.
 */
export async function getAvskrivningssatser(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/avskrivningssatser/`);
  return extractMainContent(text, 4000);
}

/**
 * Get interest deduction rules (rentefradrag / gjeldsrenter).
 */
export async function getRenteFradrag(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/normrente-for-beskatning-av-rimelige-lan-hos-arbeidsgiver/`);
  return extractMainContent(text, 4000);
}

/**
 * Get Skatteetaten's interest rates (forsinkelsesrenter, tilgodehavende, restskatt).
 */
export async function getSkatteetatenRenter(): Promise<string> {
  const [forsinkel, tilgode] = await Promise.all([
    fetchPage(`${BASE}/satser/forsinkelsesrenter/`),
    fetchPage(`${BASE}/satser/rentesatser-pa-tilgodebelop-restskatt-og-resterende-skatt/`),
  ]);
  return [
    "=== FORSINKELSESRENTER ===",
    extractMainContent(forsinkel, 2000),
    "\n=== RENTESATSER PÅ TILGODEBELØP, RESTSKATT ===",
    extractMainContent(tilgode, 2000),
  ].join("\n");
}

/**
 * Get home office deduction (hjemmekontor standardfradrag) rates.
 */
export async function getHjemmekontorFradrag(): Promise<string> {
  const [standard, godtgjorelse] = await Promise.all([
    fetchPage(`${BASE}/satser/hjemmekontor-standardfradrag/`),
    fetchPage(`${BASE}/satser/hjemmekontor--sats-for-trekkfri-og-skattefri-utgiftsgodtgjorelse/`),
  ]);
  return [
    "=== STANDARDFRADRAG HJEMMEKONTOR ===",
    extractMainContent(standard, 2000),
    "\n=== SKATTEFRI GODTGJØRELSE ===",
    extractMainContent(godtgjorelse, 2000),
  ].join("\n");
}

/**
 * Get commuter/travel deduction (reisefradrag) rates.
 */
export async function getReisefradrag(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/fradrag-for-reiser-mellom-hjem-og-arbeid/`);
  return extractMainContent(text, 4000);
}

/**
 * Get car mileage rates (kilometergodtgjørelse / bilgodtgjørelse).
 */
export async function getBilgodtgjorelse(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/bilgodtgjorelse-kilometergodtgjorelse/`);
  return extractMainContent(text, 4000);
}

/**
 * Get BSU (Boligsparing for ungdom) deduction limits.
 */
export async function getBsuFradrag(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/fradrag-for-boligsparing-for-ungdom-bsu/`);
  return extractMainContent(text, 4000);
}

/**
 * Get social security (trygdeavgift) rates by income type.
 */
export async function getTrygdeavgift(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/trygdeavgift/`);
  return extractMainContent(text, 4000);
}

/**
 * Get pension income tax credit (skattefradrag for pensjonsinntekt).
 */
export async function getSkattefradragPensjon(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/Skattefradrag-for-pensjonsinntekt/`);
  return extractMainContent(text, 4000);
}

/**
 * Get union membership deduction (fagforeningsfradrag).
 */
export async function getFagforeningsfradrag(): Promise<string> {
  const text = await fetchPage(`${BASE}/satser/fagforeningsfradrag/`);
  return extractMainContent(text, 3000);
}

/**
 * Search Skatteetaten's public website for a topic.
 *
 * @param query - Search query (Norwegian or English)
 */
export async function searchSkatteetaten(query: string): Promise<string> {
  const encoded = encodeURIComponent(query);
  const text = await fetchPage(`${BASE}/sok/?query=${encoded}`);
  return extractMainContent(text, 4000);
}

/**
 * Fetch any public page from skatteetaten.no by path.
 *
 * @param path - Page path, e.g. "/satser/trinnskatt/" or full URL
 */
export async function getSkatteetatenPage(path: string): Promise<string> {
  const url = path.startsWith("http") ? path : `${BASE}${path}`;
  const text = await fetchPage(url);
  return extractMainContent(text, 5000);
}
