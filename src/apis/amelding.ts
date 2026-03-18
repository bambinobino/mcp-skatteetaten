import type { MaskinportenClient } from "../auth/maskinporten.js";
import type {
  Environment,
  AMeldingRequest,
} from "../types/index.js";

const SCOPES = {
  innrapportering: "skatteetaten:innrapporteringamelding",
  tilbakemelding: "skatteetaten:ameldingstilbakemelding",
};

const BASE_URLS: Record<string, Record<Environment, string>> = {
  innrapportering: {
    production: "https://innrapporteringamelding.api.skatteetaten.no",
    test: "https://innrapporteringamelding.api.skatteetaten-test.no",
  },
  tilbakemelding: {
    production: "https://ameldingstilbakemelding.api.skatteetaten.no",
    test: "https://ameldingstilbakemelding.api.skatteetaten-test.no",
  },
};

export interface AMeldingResponse {
  innsendingId: string;
  mottattTidspunkt: string;
  status: "MOTTATT" | "UNDER_BEHANDLING" | "BEHANDLET" | "FEILET";
}

export interface TilbakemeldingResponse {
  innsendingId: string;
  kalendermaaned: string;
  status: string;
  avvik?: AMeldingAvvik[];
}

export interface AMeldingAvvik {
  avvikstype: string;
  norskIdentifikator?: string;
  beskrivelse: string;
  felt?: string;
}

/**
 * A-Melding APIs — wage and personnel reporting.
 *
 * Swagger (innrapportering): https://app.swaggerhub.com/apis/skatteetaten/innrapportering-amelding-api
 * Swagger (tilbakemelding): https://app.swaggerhub.com/apis/skatteetaten/amelding-tilbakemelding-api
 *
 * IMPORTANT: All payroll and personnel systems must use these APIs in
 * production by April 1, 2026 (replaces Altinn A02 form).
 *
 * Request body limit: 10 MB (~1,000 income recipients per request).
 */
export class AMeldingApi {
  constructor(
    private maskinporten: MaskinportenClient,
    private environment: Environment
  ) {}

  /**
   * Submit an A-melding (wage/personnel report) to Skatteetaten.
   *
   * @param amelding - A-melding payload
   */
  async submitAMelding(amelding: AMeldingRequest): Promise<AMeldingResponse> {
    const auth = await this.maskinporten.authHeader(SCOPES.innrapportering);
    const baseUrl = BASE_URLS.innrapportering[this.environment];
    const url = `${baseUrl}/api/v1/amelding`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(amelding),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`A-Melding submission error (${response.status}): ${text}`);
    }

    return response.json() as Promise<AMeldingResponse>;
  }

  /**
   * Get the status of a submitted A-melding.
   *
   * @param innsendingId - ID returned from submitAMelding
   */
  async getStatus(innsendingId: string): Promise<AMeldingResponse> {
    const auth = await this.maskinporten.authHeader(SCOPES.innrapportering);
    const baseUrl = BASE_URLS.innrapportering[this.environment];
    const url = `${baseUrl}/api/v1/amelding/${innsendingId}/status`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`A-Melding status error (${response.status}): ${text}`);
    }

    return response.json() as Promise<AMeldingResponse>;
  }

  /**
   * Get tilbakemelding (feedback) for a submitted A-melding.
   * Tilbakemeldinger contain errors and deviations found by Skatteetaten.
   *
   * @param innsendingId - ID returned from submitAMelding
   */
  async getTilbakemelding(
    innsendingId: string
  ): Promise<TilbakemeldingResponse> {
    const auth = await this.maskinporten.authHeader(SCOPES.tilbakemelding);
    const baseUrl = BASE_URLS.tilbakemelding[this.environment];
    const url = `${baseUrl}/api/v1/tilbakemelding/${innsendingId}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `A-Melding tilbakemelding error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<TilbakemeldingResponse>;
  }

  /**
   * List all A-meldinger submitted for a given calendar month.
   *
   * @param organisasjonsnummer - The employer's organisation number
   * @param kalendermaaned - Month in YYYY-MM format
   */
  async listForMaaned(
    organisasjonsnummer: string,
    kalendermaaned: string
  ): Promise<AMeldingResponse[]> {
    const auth = await this.maskinporten.authHeader(SCOPES.innrapportering);
    const baseUrl = BASE_URLS.innrapportering[this.environment];
    const url = `${baseUrl}/api/v1/amelding?organisasjonsnummer=${organisasjonsnummer}&kalendermaaned=${kalendermaaned}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `A-Melding list error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<AMeldingResponse[]>;
  }
}
