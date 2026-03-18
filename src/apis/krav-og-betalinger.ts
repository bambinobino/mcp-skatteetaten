import type { MaskinportenClient } from "../auth/maskinporten.js";
import type {
  Environment,
  KravResponse,
  BetalingResponse,
} from "../types/index.js";

const SCOPE = "skatteetaten:kravogbetalinger";

const BASE_URLS: Record<Environment, string> = {
  production: "https://kravogbetalinger.api.skatteetaten.no",
  test: "https://kravogbetalinger.api.skatteetaten-test.no",
};

export interface KravListeResponse {
  antall: number;
  krav: KravResponse[];
}

export interface BetalingListeResponse {
  antall: number;
  betalinger: BetalingResponse[];
}

export interface KravFilter {
  kravtype?: string;
  kravStatus?: string;
  forfallsdatoFra?: string;
  forfallsdatoTil?: string;
}

/**
 * Krav og Betalinger API — claims and payments.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/anvendelsesomraader/kravogbetalinger
 *
 * Part of the "Fremtidens innkreving" (Future Collection) program.
 * Provides access to outstanding claims and payment history.
 *
 * Status: In pilot/beta phase as of 2024.
 */
export class KravOgBetalingerApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Get all outstanding claims (krav) for a person or organisation.
   *
   * @param identifikator - Norwegian identity number (person or organisation)
   * @param filter - Optional filtering criteria
   */
  async getKrav(
    identifikator: string,
    filter?: KravFilter
  ): Promise<KravListeResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const params = new URLSearchParams();
    if (filter?.kravtype) params.set("kravtype", filter.kravtype);
    if (filter?.kravStatus) params.set("kravStatus", filter.kravStatus);
    if (filter?.forfallsdatoFra) params.set("forfallsdatoFra", filter.forfallsdatoFra);
    if (filter?.forfallsdatoTil) params.set("forfallsdatoTil", filter.forfallsdatoTil);

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const url = `${this.baseUrl}/api/v1/krav/${identifikator}${queryString}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Krav API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<KravListeResponse>;
  }

  /**
   * Get a specific claim by its identifier.
   *
   * @param kravIdentifikator - The claim identifier
   */
  async getKravById(kravIdentifikator: string): Promise<KravResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/krav/${kravIdentifikator}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Krav by ID error (${response.status}): ${text}`);
    }

    return response.json() as Promise<KravResponse>;
  }

  /**
   * Get payment history for a person or organisation.
   *
   * @param identifikator - Norwegian identity number
   * @param fraDate - From date (ISO 8601)
   * @param tilDate - To date (ISO 8601)
   */
  async getBetalinger(
    identifikator: string,
    fraDate?: string,
    tilDate?: string
  ): Promise<BetalingListeResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const params = new URLSearchParams();
    if (fraDate) params.set("fra", fraDate);
    if (tilDate) params.set("til", tilDate);

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const url = `${this.baseUrl}/api/v1/betalinger/${identifikator}${queryString}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Betalinger API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<BetalingListeResponse>;
  }
}
