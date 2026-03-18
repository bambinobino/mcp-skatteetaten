import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment, InntektResponse } from "../types/index.js";

const SCOPE = "skatteetaten:inntekt";

const BASE_URLS: Record<Environment, string> = {
  production: "https://inntekt.api.skatteetaten.no",
  test: "https://inntekt.api.skatteetaten-test.no",
};

/**
 * Inntekt API — income information reported by employers.
 *
 * Docs: https://skatteetaten.github.io/api-dokumentasjon/en/api/inntekt
 *
 * Returns income, deductions, and withholding tax for a given person
 * and income period (year + month).
 */
export class InntektApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Get income for a person in a given month.
   *
   * @param norskIdentifikator - Norwegian national identity number (fødselsnummer / D-nummer)
   * @param inntektsaar - Income year (YYYY)
   * @param inntektsmåned - Income month (MM)
   * @param rettighetspakke - Rights package granted by Skatteetaten
   */
  async getInntekt(
    norskIdentifikator: string,
    inntektsaar: number,
    inntektsmåned: string,
    rettighetspakke: string
  ): Promise<InntektResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/${rettighetspakke}/v3/inntekt/${norskIdentifikator}/${inntektsaar}/${inntektsmåned}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Inntekt API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<InntektResponse>;
  }

  /**
   * Get income for a person over a full year (all 12 months).
   */
  async getInntektForYear(
    norskIdentifikator: string,
    inntektsaar: number,
    rettighetspakke: string
  ): Promise<InntektResponse[]> {
    const months = Array.from({ length: 12 }, (_, i) =>
      String(i + 1).padStart(2, "0")
    );

    const results = await Promise.allSettled(
      months.map((m) =>
        this.getInntekt(norskIdentifikator, inntektsaar, m, rettighetspakke)
      )
    );

    return results
      .filter((r): r is PromiseFulfilledResult<InntektResponse> => r.status === "fulfilled")
      .map((r) => r.value);
  }
}
