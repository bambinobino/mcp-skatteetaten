import type { MaskinportenClient } from "../auth/maskinporten.js";
import type {
  Environment,
  SkattekortRequest,
  SkattekortResponse,
} from "../types/index.js";

const SCOPE = "skatteetaten:skattekorttilarbeidsgiver";

const BASE_URLS: Record<Environment, string> = {
  production: "https://skattekorttilarbeidsgiver.api.skatteetaten.no",
  test: "https://skattekorttilarbeidsgiver.api.skatteetaten-test.no",
};

export interface SkattekortOrdreResponse {
  ordreId: string;
  mottattTidspunkt: string;
  status: "MOTTATT" | "UNDER_BEHANDLING" | "FULLFORT";
}

export interface SkattekortResultatResponse {
  ordreId: string;
  arbeidstakere: SkattekortResponse[];
}

/**
 * Skattekorttilarbeidsgiver API — tax deduction cards for employers.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/anvendelsesomraader/skattekorttilarbeidsgiver
 *
 * Replaces the old Altinn RF-1211 integration.
 * Employers use this to retrieve employees' tax deduction cards (skattekort),
 * which specify how much tax to withhold from wages.
 *
 * Flow:
 * 1. Order skattekort for a list of employees → get ordreId
 * 2. Poll for order completion
 * 3. Retrieve skattekort results
 */
export class SkattekortApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Order tax deduction cards for one or more employees.
   *
   * @param requests - List of skattekort requests (employer + employee combos)
   * @param trekkaar - Tax year for the deduction card
   */
  async orderSkattekort(
    requests: SkattekortRequest[],
    trekkaar: number
  ): Promise<SkattekortOrdreResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/skattekort/ordre`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ trekkaar, arbeidstakere: requests }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Skattekort order error (${response.status}): ${text}`);
    }

    return response.json() as Promise<SkattekortOrdreResponse>;
  }

  /**
   * Check the status of a skattekort order.
   *
   * @param ordreId - Order ID from orderSkattekort
   */
  async getOrdreStatus(ordreId: string): Promise<SkattekortOrdreResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/skattekort/ordre/${ordreId}/status`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Skattekort order status error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<SkattekortOrdreResponse>;
  }

  /**
   * Retrieve the skattekort results for a completed order.
   *
   * @param ordreId - Order ID from orderSkattekort
   */
  async getSkattekortResultat(
    ordreId: string
  ): Promise<SkattekortResultatResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/skattekort/ordre/${ordreId}/resultat`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Skattekort resultat error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<SkattekortResultatResponse>;
  }

  /**
   * Get a single employee's skattekort directly.
   *
   * @param arbeidsgiveridentifikator - Employer organisation number
   * @param arbeidstakeridentifikator - Employee national identity number
   * @param trekkaar - Tax year
   */
  async getSkattekort(
    arbeidsgiveridentifikator: string,
    arbeidstakeridentifikator: string,
    trekkaar: number
  ): Promise<SkattekortResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/v1/skattekort/${trekkaar}/${arbeidsgiveridentifikator}/${arbeidstakeridentifikator}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Skattekort lookup error (${response.status}): ${text}`);
    }

    return response.json() as Promise<SkattekortResponse>;
  }
}
