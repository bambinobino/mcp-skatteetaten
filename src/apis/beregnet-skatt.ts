import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment, BeregnetSkattResponse } from "../types/index.js";

const SCOPE = "skatteetaten:beregnetskatt";

const BASE_URLS: Record<Environment, string> = {
  production: "https://beregnetskatt.api.skatteetaten.no",
  test: "https://beregnetskatt.api.skatteetaten-test.no",
};

/**
 * Beregnet Skatt API — calculated tax information.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/api/beregnetskatt
 *
 * Returns income, deductions, assets, debt, and calculated tax for a
 * given person and tax year.
 */
export class BeregnetSkattApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Get calculated tax for a person in a given year.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param inntektsaar - Income year (YYYY)
   * @param rettighetspakke - Rights package granted by Skatteetaten
   * @param stadie - Tax processing stage (e.g., "oppgjoer", "utkast")
   */
  async getBeregnetSkatt(
    norskIdentifikator: string,
    inntektsaar: number,
    rettighetspakke: string,
    stadie?: string
  ): Promise<BeregnetSkattResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const stadieParam = stadie ? `?stadie=${stadie}` : "";
    const url = `${this.baseUrl}/api/${rettighetspakke}/v2/beregnetskatt/${inntektsaar}/${norskIdentifikator}${stadieParam}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Beregnet Skatt API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<BeregnetSkattResponse>;
  }
}
