import type { MaskinportenClient } from "../auth/maskinporten.js";
import type {
  Environment,
  EiendomResponse,
  FormuesgrunnlagEiendomsskattResponse,
  Eiendomsidentifikator,
} from "../types/index.js";

const SCOPES = {
  formuesobjekt: "skatteetaten:formuesobjektfasteiendom",
  formuesgrunnlag: "skatteetaten:formuesgrunnlageiendomsskatt",
};

const BASE_URLS: Record<string, Record<Environment, string>> = {
  formuesobjekt: {
    production: "https://formuesobjektfasteiendom.api.skatteetaten.no",
    test: "https://formuesobjektfasteiendom.api.skatteetaten-test.no",
  },
  formuesgrunnlag: {
    production: "https://formuesgrunnlageiendomsskatt.api.skatteetaten.no",
    test: "https://formuesgrunnlageiendomsskatt.api.skatteetaten-test.no",
  },
};

/**
 * Eiendom APIs — property asset and valuation information.
 *
 * Covers two APIs:
 * 1. Formuesobjekt Fast Eiendom — classification and ownership of properties
 *    Docs: https://skatteetaten.github.io/api-dokumentasjon/en/api/formuesobjektfasteiendom
 *
 * 2. Formuesgrunnlag for Eiendomsskatt — property value basis for taxation
 *    Docs: https://skatteetaten.github.io/api-dokumentasjon/en/api/formuesgrunnlageiendomsskatt
 */
export class EiendomApi {
  constructor(
    private maskinporten: MaskinportenClient,
    private environment: Environment
  ) {}

  /**
   * Get property assets (formuesobjekter) for a person in a given year.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param inntektsaar - Income year (YYYY)
   * @param rettighetspakke - Rights package granted by Skatteetaten
   */
  async getFormuesobjektFastEiendom(
    norskIdentifikator: string,
    inntektsaar: number,
    rettighetspakke: string
  ): Promise<EiendomResponse> {
    const auth = await this.maskinporten.authHeader(SCOPES.formuesobjekt);
    const baseUrl = BASE_URLS.formuesobjekt[this.environment];
    const url = `${baseUrl}/api/${rettighetspakke}/v1/formuesobjektfasteiendom/${inntektsaar}/${norskIdentifikator}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Formuesobjekt Fast Eiendom API error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<EiendomResponse>;
  }

  /**
   * Get property value basis for property tax (eiendomsskatt).
   *
   * @param eiendomsidentifikator - Property identifier (municipality + cadastral numbers)
   * @param inntektsaar - Income year (YYYY)
   * @param rettighetspakke - Rights package
   */
  async getFormuesgrunnlagEiendomsskatt(
    eiendomsidentifikator: Eiendomsidentifikator,
    inntektsaar: number,
    rettighetspakke: string
  ): Promise<FormuesgrunnlagEiendomsskattResponse> {
    const auth = await this.maskinporten.authHeader(SCOPES.formuesgrunnlag);
    const baseUrl = BASE_URLS.formuesgrunnlag[this.environment];

    const params = new URLSearchParams();
    if (eiendomsidentifikator.kommunenummer)
      params.set("kommunenummer", eiendomsidentifikator.kommunenummer);
    if (eiendomsidentifikator.gaardsnummer)
      params.set("gaardsnummer", eiendomsidentifikator.gaardsnummer);
    if (eiendomsidentifikator.bruksnummer)
      params.set("bruksnummer", eiendomsidentifikator.bruksnummer);
    if (eiendomsidentifikator.festenummer)
      params.set("festenummer", eiendomsidentifikator.festenummer);
    if (eiendomsidentifikator.seksjonsnummer)
      params.set("seksjonsnummer", eiendomsidentifikator.seksjonsnummer);

    const url = `${baseUrl}/api/${rettighetspakke}/v1/formuesgrunnlageiendomsskatt/${inntektsaar}?${params.toString()}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Formuesgrunnlag Eiendomsskatt API error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<FormuesgrunnlagEiendomsskattResponse>;
  }
}
