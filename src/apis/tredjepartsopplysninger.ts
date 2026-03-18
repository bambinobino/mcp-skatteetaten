import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment } from "../types/index.js";

const SCOPE = "skatteetaten:tredjepartsopplysninger";

const BASE_URLS: Record<Environment, string> = {
  production: "https://tredjepartsopplysninger.api.skatteetaten.no",
  test: "https://tredjepartsopplysninger.api.skatteetaten-test.no",
};

export interface TredjepartsopplysningerRequest {
  oppgavetype: string;
  inntektsaar: number;
  leverandoeridentifikator?: string;
  oppgaver: Tredjepartsoppgave[];
}

export interface Tredjepartsoppgave {
  norskIdentifikator: string;
  beloep?: number;
  beskrivelse?: string;
  tilleggsopplysninger?: Record<string, unknown>;
}

export interface TredjepartsopplysningerResponse {
  innsendingId: string;
  mottattTidspunkt: string;
  status: "MOTTATT" | "UNDER_BEHANDLING" | "BEHANDLET" | "FEILET";
}

/**
 * Innrapportering Tredjepartsopplysninger API — third-party data reporting.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/anvendelsesomraader/innrapportering-tredjepartsopplysninger
 *
 * Used by third-party reporters (banks, insurance companies, brokers, etc.)
 * to report income, interest, dividends, and other financial information
 * about taxpayers directly to Skatteetaten.
 *
 * This data pre-populates the annual tax return (skattemelding).
 */
export class TredjepartsopplysningerApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Submit third-party information (tredjepartsopplysninger).
   *
   * @param data - Third-party report payload
   */
  async submit(
    data: TredjepartsopplysningerRequest
  ): Promise<TredjepartsopplysningerResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/tredjepartsopplysninger`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Tredjepartsopplysninger submission error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<TredjepartsopplysningerResponse>;
  }

  /**
   * Get the status of a submitted tredjepartsopplysninger report.
   *
   * @param innsendingId - ID from the submission response
   */
  async getStatus(
    innsendingId: string
  ): Promise<TredjepartsopplysningerResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/tredjepartsopplysninger/${innsendingId}/status`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Tredjepartsopplysninger status error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<TredjepartsopplysningerResponse>;
  }

  /**
   * Get a list of valid oppgavetyper (report types) for third-party reporting.
   */
  async getOppgavetyper(): Promise<string[]> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/tredjepartsopplysninger/oppgavetyper`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Tredjepartsopplysninger oppgavetyper error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<string[]>;
  }
}
