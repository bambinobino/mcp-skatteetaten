import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment, RestanseResponse } from "../types/index.js";

const SCOPE = "skatteetaten:restanse";

const BASE_URLS: Record<Environment, string> = {
  production: "https://restanse.api.skatteetaten.no",
  test: "https://restanse.api.skatteetaten-test.no",
};

/**
 * Restanse API — outstanding tax debts and arrears.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/api/restanse
 *
 * Returns information about outstanding claims (fordringer) that
 * Skatteetaten holds against the taxpayer.
 */
export class RestanseApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Get outstanding tax debt for a person.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param rettighetspakke - Rights package granted by Skatteetaten
   */
  async getRestanse(
    norskIdentifikator: string,
    rettighetspakke: string
  ): Promise<RestanseResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/${rettighetspakke}/v1/restanse/${norskIdentifikator}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Restanse API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<RestanseResponse>;
  }
}
