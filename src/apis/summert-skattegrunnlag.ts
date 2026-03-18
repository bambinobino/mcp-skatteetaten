import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment, SummertSkattegrunnlagResponse } from "../types/index.js";

const SCOPE = "skatteetaten:summertskattegrunnlag";

const BASE_URLS: Record<Environment, string> = {
  production: "https://summertskattegrunnlag.api.skatteetaten.no",
  test: "https://summertskattegrunnlag.api.skatteetaten-test.no",
};

/**
 * Summert Skattegrunnlag API — aggregated tax basis.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/api/summertskattegrunnlag
 *
 * Returns aggregated information about income, assets, and deductions
 * (without item-level specifications).
 *
 * Note: Merged with Spesifisert summert skattegrunnlag API in May 2024.
 */
export class SummertSkattegrunnlagApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Get aggregated tax basis for a person in a given year.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param inntektsaar - Income year (YYYY)
   * @param rettighetspakke - Rights package granted by Skatteetaten
   * @param stadie - Tax stage: "oppgjoer" (settled) or "utkast" (draft)
   */
  async getSummertSkattegrunnlag(
    norskIdentifikator: string,
    inntektsaar: number,
    rettighetspakke: string,
    stadie?: string
  ): Promise<SummertSkattegrunnlagResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const params = new URLSearchParams();
    if (stadie) params.set("stadie", stadie);

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const url = `${this.baseUrl}/v2/${rettighetspakke}/summertskattegrunnlag/${inntektsaar}/${norskIdentifikator}${queryString}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Summert Skattegrunnlag API error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<SummertSkattegrunnlagResponse>;
  }
}
