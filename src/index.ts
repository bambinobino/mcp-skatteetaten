#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { MaskinportenClient } from "./auth/maskinporten.js";
import { InntektApi } from "./apis/inntekt.js";
import { BeregnetSkattApi } from "./apis/beregnet-skatt.js";
import { SummertSkattegrunnlagApi } from "./apis/summert-skattegrunnlag.js";
import { SkattemeldingApi } from "./apis/skattemelding.js";
import { RestanseApi } from "./apis/restanse.js";
import { EiendomApi } from "./apis/eiendom.js";
import { FolkeregisteretApi } from "./apis/folkeregisteret.js";
import { AMeldingApi } from "./apis/amelding.js";
import { MvaApi } from "./apis/mva.js";
import { SkattekortApi } from "./apis/skattekort.js";
import { KravOgBetalingerApi } from "./apis/krav-og-betalinger.js";
import { TredjepartsopplysningerApi } from "./apis/tredjepartsopplysninger.js";
import * as publicInfo from "./apis/public-info.js";
import type { Environment } from "./types/index.js";

// ─── Configuration ────────────────────────────────────────────────────────────

function getEnvOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

const environment = (process.env.SKATTEETATEN_ENV ?? "test") as Environment;
const maskinportenIssuer =
  process.env.MASKINPORTEN_ISSUER ??
  (environment === "production"
    ? "https://maskinporten.no/"
    : "https://test.maskinporten.no/");
const maskinportenTokenEndpoint =
  process.env.MASKINPORTEN_TOKEN_ENDPOINT ??
  `${maskinportenIssuer}token`;

let maskinportenClient: MaskinportenClient;

try {
  const clientId = getEnvOrThrow("MASKINPORTEN_CLIENT_ID");
  const privateKey =
    process.env.MASKINPORTEN_PRIVATE_KEY_JWK
      ? JSON.parse(process.env.MASKINPORTEN_PRIVATE_KEY_JWK)
      : getEnvOrThrow("MASKINPORTEN_PRIVATE_KEY_PATH");

  maskinportenClient = new MaskinportenClient({
    clientId,
    privateKey,
    issuer: maskinportenIssuer,
    tokenEndpoint: maskinportenTokenEndpoint,
  });
} catch (error) {
  // In demo/dry-run mode without credentials, we create a stub client
  // that will throw informative errors when tools are actually called.
  maskinportenClient = {
    getToken: async () => {
      throw new Error(
        "No Maskinporten credentials configured. Set MASKINPORTEN_CLIENT_ID and MASKINPORTEN_PRIVATE_KEY_PATH (or MASKINPORTEN_PRIVATE_KEY_JWK)."
      );
    },
    authHeader: async () => {
      throw new Error(
        "No Maskinporten credentials configured. Set MASKINPORTEN_CLIENT_ID and MASKINPORTEN_PRIVATE_KEY_PATH (or MASKINPORTEN_PRIVATE_KEY_JWK)."
      );
    },
  } as unknown as MaskinportenClient;
}

const folkeregisterAuthPackage = (
  process.env.FOLKEREGISTERET_AUTH_PACKAGE ?? "offentlig-med-hjemmel"
) as "offentlig-med-hjemmel" | "offentlig-uten-hjemmel" | "privat";

// ─── API Clients ──────────────────────────────────────────────────────────────

const inntektApi = new InntektApi(maskinportenClient, environment);
const beregnetSkattApi = new BeregnetSkattApi(maskinportenClient, environment);
const summertSkattegrunnlagApi = new SummertSkattegrunnlagApi(maskinportenClient, environment);
const skattemeldingApi = new SkattemeldingApi(maskinportenClient, environment);
const restanseApi = new RestanseApi(maskinportenClient, environment);
const eiendomApi = new EiendomApi(maskinportenClient, environment);
const folkeregisteretApi = new FolkeregisteretApi(maskinportenClient, environment, folkeregisterAuthPackage);
const aMeldingApi = new AMeldingApi(maskinportenClient, environment);
const mvaApi = new MvaApi(maskinportenClient, environment);
const skattekortApi = new SkattekortApi(maskinportenClient, environment);
const kravOgBetalingerApi = new KravOgBetalingerApi(maskinportenClient, environment);
const tredjepartsopplysningerApi = new TredjepartsopplysningerApi(maskinportenClient, environment);

// ─── MCP Server ───────────────────────────────────────────────────────────────

const server = new Server(
  { name: "mcp-skatteetaten", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

// ─── Tool Definitions ─────────────────────────────────────────────────────────

const TOOLS = [
  // ── Income ──────────────────────────────────────────────────────────────────
  {
    name: "get_inntekt",
    description:
      "Get income information for a person in a given month. Returns employer-reported income, deductions, and withholding tax (forskuddstrekk).",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: {
          type: "string",
          description: "Norwegian national identity number (fødselsnummer or D-nummer)",
        },
        inntektsaar: {
          type: "number",
          description: "Income year (YYYY)",
        },
        inntektsmåned: {
          type: "string",
          description: "Income month (01-12)",
        },
        rettighetspakke: {
          type: "string",
          description: "Rights package granted by Skatteetaten for your use case",
        },
      },
      required: ["norskIdentifikator", "inntektsaar", "inntektsmåned", "rettighetspakke"],
    },
  },
  {
    name: "get_inntekt_for_year",
    description:
      "Get all income for a person across all 12 months in a given year. Aggregates monthly data.",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
        rettighetspakke: { type: "string", description: "Rights package" },
      },
      required: ["norskIdentifikator", "inntektsaar", "rettighetspakke"],
    },
  },

  // ── Tax Calculation ──────────────────────────────────────────────────────────
  {
    name: "get_beregnet_skatt",
    description:
      "Get calculated tax details for a person. Returns income, deductions, assets, debt, and final calculated tax (trinnskatt, trygdeavgift, fellesskatt, etc.).",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
        rettighetspakke: { type: "string", description: "Rights package" },
        stadie: {
          type: "string",
          description: "Tax processing stage: 'oppgjoer' (settled) or 'utkast' (draft)",
        },
      },
      required: ["norskIdentifikator", "inntektsaar", "rettighetspakke"],
    },
  },

  // ── Tax Basis ────────────────────────────────────────────────────────────────
  {
    name: "get_summert_skattegrunnlag",
    description:
      "Get aggregated tax basis (summert skattegrunnlag) for a person. Returns total income, assets, and deductions without item-level detail.",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
        rettighetspakke: { type: "string", description: "Rights package" },
        stadie: { type: "string", description: "Tax stage: 'oppgjoer' or 'utkast'" },
      },
      required: ["norskIdentifikator", "inntektsaar", "rettighetspakke"],
    },
  },

  // ── Tax Return ───────────────────────────────────────────────────────────────
  {
    name: "get_skattemelding",
    description:
      "Retrieve the tax return (skattemelding) for a person in a given year.",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
      },
      required: ["norskIdentifikator", "inntektsaar"],
    },
  },
  {
    name: "validate_skattemelding",
    description:
      "Validate a tax return XML document before submission. Returns errors, warnings, and deviations.",
    inputSchema: {
      type: "object",
      properties: {
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
        xmlContent: { type: "string", description: "Tax return XML document content" },
      },
      required: ["inntektsaar", "xmlContent"],
    },
  },

  // ── Tax Debt ─────────────────────────────────────────────────────────────────
  {
    name: "get_restanse",
    description:
      "Get outstanding tax debts (restanse) for a person. Returns unpaid claims held by Skatteetaten.",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        rettighetspakke: { type: "string", description: "Rights package" },
      },
      required: ["norskIdentifikator", "rettighetspakke"],
    },
  },

  // ── Property ─────────────────────────────────────────────────────────────────
  {
    name: "get_formuesobjekt_fast_eiendom",
    description:
      "Get property assets (fast eiendom) for a person. Returns classification and ownership of real properties.",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
        rettighetspakke: { type: "string", description: "Rights package" },
      },
      required: ["norskIdentifikator", "inntektsaar", "rettighetspakke"],
    },
  },
  {
    name: "get_formuesgrunnlag_eiendomsskatt",
    description:
      "Get property value basis for property tax (eiendomsskatt). Returns market value and calculated tax basis.",
    inputSchema: {
      type: "object",
      properties: {
        kommunenummer: { type: "string", description: "Municipality number" },
        gaardsnummer: { type: "string", description: "Farm number (gårdsnummer)" },
        bruksnummer: { type: "string", description: "Plot number (bruksnummer)" },
        festenummer: { type: "string", description: "Leasehold number (optional)" },
        seksjonsnummer: { type: "string", description: "Section number (optional)" },
        inntektsaar: { type: "number", description: "Income year (YYYY)" },
        rettighetspakke: { type: "string", description: "Rights package" },
      },
      required: ["kommunenummer", "gaardsnummer", "bruksnummer", "inntektsaar", "rettighetspakke"],
    },
  },

  // ── Population Register ───────────────────────────────────────────────────────
  {
    name: "get_person_folkeregisteret",
    description:
      "Look up a person in the Norwegian Population Register (Folkeregisteret). Returns name, birth date, address, civil status, citizenship, and more.",
    inputSchema: {
      type: "object",
      properties: {
        norskIdentifikator: { type: "string", description: "Norwegian national identity number" },
        part: {
          type: "array",
          items: { type: "string" },
          description: "Which parts to retrieve (e.g. ['navn', 'adresse', 'foedsel']). Omit for all.",
        },
      },
      required: ["norskIdentifikator"],
    },
  },
  {
    name: "search_personer_folkeregisteret",
    description:
      "Search for persons in the Population Register by criteria such as gender, birth date range, municipality, citizenship, or civil status.",
    inputSchema: {
      type: "object",
      properties: {
        kjoenn: { type: "string", enum: ["MANN", "KVINNE"], description: "Gender filter" },
        foedselsdatoFra: { type: "string", description: "Birth date from (ISO 8601)" },
        foedselsdatoTil: { type: "string", description: "Birth date to (ISO 8601)" },
        kommunenummer: { type: "string", description: "Municipality number" },
        statsborgerskapLand: { type: "string", description: "Country of citizenship (ISO 3166-1 alpha-2)" },
        sivilstand: { type: "string", description: "Civil status" },
        status: { type: "string", description: "Register status" },
        antall: { type: "number", description: "Max results to return" },
      },
    },
  },
  {
    name: "get_folkeregisteret_hendelser",
    description:
      "Get population register change events (hendelsesliste). Use to track changes to person records.",
    inputSchema: {
      type: "object",
      properties: {
        fraSekvens: { type: "number", description: "Start sequence number" },
        antall: { type: "number", description: "Number of events (max 1000, default 100)" },
      },
      required: ["fraSekvens"],
    },
  },
  {
    name: "get_folkeregisteret_current_sekvens",
    description:
      "Get the current (latest) sequence number for the population register event feed.",
    inputSchema: { type: "object", properties: {} },
  },

  // ── A-Melding ────────────────────────────────────────────────────────────────
  {
    name: "submit_amelding",
    description:
      "Submit an A-melding (wage and personnel report) to Skatteetaten. Required for all employers monthly.",
    inputSchema: {
      type: "object",
      properties: {
        amelding: {
          type: "object",
          description: "A-melding payload (see AMeldingRequest type)",
        },
      },
      required: ["amelding"],
    },
  },
  {
    name: "get_amelding_status",
    description: "Check the status of a submitted A-melding by its innsendingId.",
    inputSchema: {
      type: "object",
      properties: {
        innsendingId: { type: "string", description: "ID from submission" },
      },
      required: ["innsendingId"],
    },
  },
  {
    name: "get_amelding_tilbakemelding",
    description:
      "Get feedback (tilbakemelding) for a processed A-melding. Contains errors and deviations found by Skatteetaten.",
    inputSchema: {
      type: "object",
      properties: {
        innsendingId: { type: "string", description: "ID from submission" },
      },
      required: ["innsendingId"],
    },
  },
  {
    name: "list_amelding_for_maaned",
    description: "List all A-meldinger submitted for a given calendar month.",
    inputSchema: {
      type: "object",
      properties: {
        organisasjonsnummer: { type: "string", description: "Employer organisation number" },
        kalendermaaned: { type: "string", description: "Month in YYYY-MM format" },
      },
      required: ["organisasjonsnummer", "kalendermaaned"],
    },
  },

  // ── VAT ──────────────────────────────────────────────────────────────────────
  {
    name: "validate_mva_melding_xml",
    description:
      "Validate a VAT return (MVA-melding) XML document. Returns validation errors, warnings, and deviations.",
    inputSchema: {
      type: "object",
      properties: {
        meldingstype: {
          type: "string",
          description: "Type: 'alminnelig', 'primær', 'kildeskatt', etc.",
        },
        xmlContent: { type: "string", description: "MVA melding XML content" },
      },
      required: ["meldingstype", "xmlContent"],
    },
  },
  {
    name: "validate_mva_melding_json",
    description:
      "Validate a VAT return (MVA-melding) provided as JSON. Returns validation result.",
    inputSchema: {
      type: "object",
      properties: {
        melding: {
          type: "object",
          description: "MVA melding object",
        },
      },
      required: ["melding"],
    },
  },
  {
    name: "get_mva_koder",
    description: "Get the list of valid VAT codes (MVA-koder) for reporting.",
    inputSchema: { type: "object", properties: {} },
  },

  // ── Tax Deduction Cards ───────────────────────────────────────────────────────
  {
    name: "get_skattekort",
    description:
      "Get the tax deduction card (skattekort) for an employee. Returns table number, percentage rate, or frikort status.",
    inputSchema: {
      type: "object",
      properties: {
        arbeidsgiveridentifikator: { type: "string", description: "Employer organisation number" },
        arbeidstakeridentifikator: { type: "string", description: "Employee identity number" },
        trekkaar: { type: "number", description: "Tax year for the deduction card" },
      },
      required: ["arbeidsgiveridentifikator", "arbeidstakeridentifikator", "trekkaar"],
    },
  },
  {
    name: "order_skattekort",
    description:
      "Order tax deduction cards (skattekort) for multiple employees at once.",
    inputSchema: {
      type: "object",
      properties: {
        requests: {
          type: "array",
          description: "List of skattekort requests",
          items: { type: "object" },
        },
        trekkaar: { type: "number", description: "Tax year" },
      },
      required: ["requests", "trekkaar"],
    },
  },
  {
    name: "get_skattekort_ordre_status",
    description: "Check the status of a skattekort order.",
    inputSchema: {
      type: "object",
      properties: {
        ordreId: { type: "string", description: "Order ID from order_skattekort" },
      },
      required: ["ordreId"],
    },
  },
  {
    name: "get_skattekort_resultat",
    description: "Retrieve skattekort results for a completed order.",
    inputSchema: {
      type: "object",
      properties: {
        ordreId: { type: "string", description: "Order ID from order_skattekort" },
      },
      required: ["ordreId"],
    },
  },

  // ── Claims & Payments ─────────────────────────────────────────────────────────
  {
    name: "get_krav",
    description:
      "Get outstanding tax claims (krav) for a person or organisation. Part of Fremtidens innkreving.",
    inputSchema: {
      type: "object",
      properties: {
        identifikator: { type: "string", description: "Norwegian identity number" },
        kravtype: { type: "string", description: "Filter by claim type" },
        kravStatus: { type: "string", description: "Filter by claim status" },
        forfallsdatoFra: { type: "string", description: "Due date from (ISO 8601)" },
        forfallsdatoTil: { type: "string", description: "Due date to (ISO 8601)" },
      },
      required: ["identifikator"],
    },
  },
  {
    name: "get_betalinger",
    description: "Get payment history for a person or organisation.",
    inputSchema: {
      type: "object",
      properties: {
        identifikator: { type: "string", description: "Norwegian identity number" },
        fraDate: { type: "string", description: "From date (ISO 8601)" },
        tilDate: { type: "string", description: "To date (ISO 8601)" },
      },
      required: ["identifikator"],
    },
  },

  // ── Third-Party Reporting ─────────────────────────────────────────────────────
  {
    name: "submit_tredjepartsopplysninger",
    description:
      "Submit third-party information (tredjepartsopplysninger) to Skatteetaten. Used by banks, insurance companies, and brokers to report taxpayer data.",
    inputSchema: {
      type: "object",
      properties: {
        data: {
          type: "object",
          description: "Tredjepartsopplysninger payload",
        },
      },
      required: ["data"],
    },
  },
  {
    name: "get_tredjepartsopplysninger_status",
    description: "Check the processing status of a submitted tredjepartsopplysninger report.",
    inputSchema: {
      type: "object",
      properties: {
        innsendingId: { type: "string", description: "ID from the submission" },
      },
      required: ["innsendingId"],
    },
  },
  {
    name: "get_tredjepartsopplysninger_oppgavetyper",
    description: "Get the list of valid oppgavetyper (report types) for third-party data reporting.",
    inputSchema: { type: "object", properties: {} },
  },

  // ── Public Info (no auth required) ───────────────────────────────────────────
  {
    name: "get_skattesatser",
    description:
      "Get current Norwegian tax rates from skatteetaten.no. Covers income tax, bracket tax (trinnskatt), and social security (trygdeavgift). No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_trinnskatt_satser",
    description:
      "Get trinnskatt (bracket/step tax) rates and income thresholds for each bracket. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_mva_satser",
    description:
      "Get Norwegian VAT (merverdiavgift) rates: standard 25%, reduced 15% (food), 12% (transport/hotel/culture). No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_frikortgrense",
    description:
      "Get the frikortgrense — the income threshold below which no tax is withheld. Employees earning less than this get a frikort. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_skattemelding_frister",
    description:
      "Get tax return (skattemelding) deadlines and key dates for the tax year. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_personfradrag",
    description:
      "Get personfradrag (personal allowance) — the standard deduction applied to all taxpayers before income tax is calculated. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_minstefradrag",
    description:
      "Get minstefradrag (standard employment deduction) rates and maximum amounts. Applied automatically to wage income. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_formuesskatt",
    description:
      "Get formuesskatt (wealth tax) rates and net wealth thresholds. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_arbeidsgiveravgift",
    description:
      "Get employer social security contribution (arbeidsgiveravgift) rates by geographic zone. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_selskapsskatt",
    description:
      "Get corporate income tax (selskapsskatt) rates for limited companies and other entities. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_avskrivningssatser",
    description:
      "Get depreciation rates (avskrivningssatser) for different classes of business assets (machinery, buildings, vehicles, etc.). No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_rentefradrag",
    description:
      "Get rules and limits for interest deduction (rentefradrag / gjeldsrentefradrag) on mortgage and other loans. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_skatteetaten_renter",
    description:
      "Get Skatteetaten's current interest rates for underpayment, overpayment, and late payment of taxes. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_hjemmekontor_fradrag",
    description:
      "Get rules and rates for the home office deduction (hjemmekontorfradrag). No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_reisefradrag",
    description:
      "Get rules for commuter/travel deduction (reisefradrag / pendlerfradrag) — deduction for work travel above the minimum threshold. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "search_skatteetaten",
    description:
      "Search skatteetaten.no for any tax-related topic. Returns content from the most relevant public page. No authentication required.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query (Norwegian or English)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_skatteetaten_page",
    description:
      "Fetch any public page from skatteetaten.no by its path. Use this for topics not covered by specific tools. No authentication required.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Page path relative to skatteetaten.no, e.g. '/satser/trinnskatt/'",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "get_bilgodtgjorelse",
    description:
      "Get car mileage reimbursement rates (kilometergodtgjørelse / bilgodtgjørelse) — tax-free rates per km. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_bsu_fradrag",
    description:
      "Get BSU (Boligsparing for Ungdom) deduction limits — home savings scheme for young people. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_trygdeavgift",
    description:
      "Get social security contribution (trygdeavgift) rates by income type (wage, self-employed, pension). No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_skattefradrag_pensjon",
    description:
      "Get pension income tax credit (skattefradrag for pensjonsinntekt) amounts. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_fagforeningsfradrag",
    description:
      "Get union membership deduction (fagforeningsfradrag) — maximum deductible union fee. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_skattesatser_index",
    description:
      "Get the full index of all rate pages on skatteetaten.no/satser/ — useful for discovering what topics are available. No authentication required.",
    inputSchema: { type: "object", properties: {} },
  },
];

// ─── Tool Handlers ────────────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    let result: unknown;

    switch (name) {
      // Income
      case "get_inntekt":
        result = await inntektApi.getInntekt(
          args.norskIdentifikator as string,
          args.inntektsaar as number,
          args.inntektsmåned as string,
          args.rettighetspakke as string
        );
        break;

      case "get_inntekt_for_year":
        result = await inntektApi.getInntektForYear(
          args.norskIdentifikator as string,
          args.inntektsaar as number,
          args.rettighetspakke as string
        );
        break;

      // Tax Calculation
      case "get_beregnet_skatt":
        result = await beregnetSkattApi.getBeregnetSkatt(
          args.norskIdentifikator as string,
          args.inntektsaar as number,
          args.rettighetspakke as string,
          args.stadie as string | undefined
        );
        break;

      // Tax Basis
      case "get_summert_skattegrunnlag":
        result = await summertSkattegrunnlagApi.getSummertSkattegrunnlag(
          args.norskIdentifikator as string,
          args.inntektsaar as number,
          args.rettighetspakke as string,
          args.stadie as string | undefined
        );
        break;

      // Tax Return
      case "get_skattemelding":
        result = await skattemeldingApi.getSkattemelding(
          args.norskIdentifikator as string,
          args.inntektsaar as number
        );
        break;

      case "validate_skattemelding":
        result = await skattemeldingApi.validateSkattemelding(
          args.inntektsaar as number,
          args.xmlContent as string
        );
        break;

      // Tax Debt
      case "get_restanse":
        result = await restanseApi.getRestanse(
          args.norskIdentifikator as string,
          args.rettighetspakke as string
        );
        break;

      // Property
      case "get_formuesobjekt_fast_eiendom":
        result = await eiendomApi.getFormuesobjektFastEiendom(
          args.norskIdentifikator as string,
          args.inntektsaar as number,
          args.rettighetspakke as string
        );
        break;

      case "get_formuesgrunnlag_eiendomsskatt":
        result = await eiendomApi.getFormuesgrunnlagEiendomsskatt(
          {
            kommunenummer: args.kommunenummer as string,
            gaardsnummer: args.gaardsnummer as string,
            bruksnummer: args.bruksnummer as string,
            festenummer: args.festenummer as string | undefined,
            seksjonsnummer: args.seksjonsnummer as string | undefined,
          },
          args.inntektsaar as number,
          args.rettighetspakke as string
        );
        break;

      // Population Register
      case "get_person_folkeregisteret":
        result = await folkeregisteretApi.getPerson(
          args.norskIdentifikator as string,
          args.part as string[] | undefined
        );
        break;

      case "search_personer_folkeregisteret":
        result = await folkeregisteretApi.searchPersoner(
          args as Parameters<typeof folkeregisteretApi.searchPersoner>[0]
        );
        break;

      case "get_folkeregisteret_hendelser":
        result = await folkeregisteretApi.getHendelser(
          args.fraSekvens as number,
          args.antall as number | undefined
        );
        break;

      case "get_folkeregisteret_current_sekvens":
        result = { sekvensnummer: await folkeregisteretApi.getCurrentSekvens() };
        break;

      // A-Melding
      case "submit_amelding":
        result = await aMeldingApi.submitAMelding(
          args.amelding as Parameters<typeof aMeldingApi.submitAMelding>[0]
        );
        break;

      case "get_amelding_status":
        result = await aMeldingApi.getStatus(args.innsendingId as string);
        break;

      case "get_amelding_tilbakemelding":
        result = await aMeldingApi.getTilbakemelding(args.innsendingId as string);
        break;

      case "list_amelding_for_maaned":
        result = await aMeldingApi.listForMaaned(
          args.organisasjonsnummer as string,
          args.kalendermaaned as string
        );
        break;

      // VAT
      case "validate_mva_melding_xml":
        result = await mvaApi.validateMvaMelding(
          args.meldingstype as string,
          args.xmlContent as string
        );
        break;

      case "validate_mva_melding_json":
        result = await mvaApi.validateMvaMeldingJson(
          args.melding as Parameters<typeof mvaApi.validateMvaMeldingJson>[0]
        );
        break;

      case "get_mva_koder":
        result = await mvaApi.getMvaKoder();
        break;

      // Skattekort
      case "get_skattekort":
        result = await skattekortApi.getSkattekort(
          args.arbeidsgiveridentifikator as string,
          args.arbeidstakeridentifikator as string,
          args.trekkaar as number
        );
        break;

      case "order_skattekort":
        result = await skattekortApi.orderSkattekort(
          args.requests as Parameters<typeof skattekortApi.orderSkattekort>[0],
          args.trekkaar as number
        );
        break;

      case "get_skattekort_ordre_status":
        result = await skattekortApi.getOrdreStatus(args.ordreId as string);
        break;

      case "get_skattekort_resultat":
        result = await skattekortApi.getSkattekortResultat(args.ordreId as string);
        break;

      // Claims & Payments
      case "get_krav":
        result = await kravOgBetalingerApi.getKrav(args.identifikator as string, {
          kravtype: args.kravtype as string | undefined,
          kravStatus: args.kravStatus as string | undefined,
          forfallsdatoFra: args.forfallsdatoFra as string | undefined,
          forfallsdatoTil: args.forfallsdatoTil as string | undefined,
        });
        break;

      case "get_betalinger":
        result = await kravOgBetalingerApi.getBetalinger(
          args.identifikator as string,
          args.fraDate as string | undefined,
          args.tilDate as string | undefined
        );
        break;

      // Third-Party Reporting
      case "submit_tredjepartsopplysninger":
        result = await tredjepartsopplysningerApi.submit(
          args.data as Parameters<typeof tredjepartsopplysningerApi.submit>[0]
        );
        break;

      case "get_tredjepartsopplysninger_status":
        result = await tredjepartsopplysningerApi.getStatus(args.innsendingId as string);
        break;

      case "get_tredjepartsopplysninger_oppgavetyper":
        result = await tredjepartsopplysningerApi.getOppgavetyper();
        break;

      // Public Info (no auth)
      case "get_skattesatser":
        result = await publicInfo.getSkattesatser();
        break;
      case "get_trinnskatt_satser":
        result = await publicInfo.getTrinnskattSatser();
        break;
      case "get_mva_satser":
        result = await publicInfo.getMvaSatser();
        break;
      case "get_frikortgrense":
        result = await publicInfo.getFrikortgrense();
        break;
      case "get_skattemelding_frister":
        result = await publicInfo.getSkattemeldingFrister();
        break;
      case "get_personfradrag":
        result = await publicInfo.getPersonfradrag();
        break;
      case "get_minstefradrag":
        result = await publicInfo.getMinstefradrag();
        break;
      case "get_formuesskatt":
        result = await publicInfo.getFormuesskatt();
        break;
      case "get_arbeidsgiveravgift":
        result = await publicInfo.getArbeidsgiveravgift();
        break;
      case "get_selskapsskatt":
        result = await publicInfo.getSelskapsskatt();
        break;
      case "get_avskrivningssatser":
        result = await publicInfo.getAvskrivningssatser();
        break;
      case "get_rentefradrag":
        result = await publicInfo.getRenteFradrag();
        break;
      case "get_skatteetaten_renter":
        result = await publicInfo.getSkatteetatenRenter();
        break;
      case "get_hjemmekontor_fradrag":
        result = await publicInfo.getHjemmekontorFradrag();
        break;
      case "get_reisefradrag":
        result = await publicInfo.getReisefradrag();
        break;
      case "search_skatteetaten":
        result = await publicInfo.searchSkatteetaten(args.query as string);
        break;
      case "get_skatteetaten_page":
        result = await publicInfo.getSkatteetatenPage(args.path as string);
        break;
      case "get_bilgodtgjorelse":
        result = await publicInfo.getBilgodtgjorelse();
        break;
      case "get_bsu_fradrag":
        result = await publicInfo.getBsuFradrag();
        break;
      case "get_trygdeavgift":
        result = await publicInfo.getTrygdeavgift();
        break;
      case "get_skattefradrag_pensjon":
        result = await publicInfo.getSkattefradragPensjon();
        break;
      case "get_fagforeningsfradrag":
        result = await publicInfo.getFagforeningsfradrag();
        break;
      case "get_skattesatser_index":
        result = await publicInfo.getSkattesatserIndex();
        break;

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${message}` }],
      isError: true,
    };
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `mcp-skatteetaten running in ${environment} mode (stdio transport)`
  );
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
