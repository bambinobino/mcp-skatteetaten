import type { MaskinportenClient } from "../auth/maskinporten.js";
import type {
  Environment,
  MvaMeldingRequest,
  MvaValideringsresultat,
} from "../types/index.js";

const SCOPE = "skatteetaten:mvameldingapi";

const VALIDATION_URLS: Record<Environment, string> = {
  production: "https://idporten.api.skatteetaten.no",
  test: "https://idporten.api.skatteetaten-test.no",
};

export interface MvaMeldingInfo {
  meldingsId: string;
  organisasjonsnummer: string;
  skattleggingsperiode: {
    periode: string;
    skattleggingsperiodetype: string;
  };
  fastsattMerverdiavgift: number;
  registreringstidspunkt: string;
  status: string;
}

export interface MvaMeldingListeResponse {
  antall: number;
  meldinger: MvaMeldingInfo[];
}

/**
 * MVA-Melding API — VAT return (merverdiavgift).
 *
 * Docs: https://skatteetaten.github.io/mva-meldingen/english/api/
 * GitHub: https://github.com/Skatteetaten/mva-meldingen
 *
 * Covers:
 * - Validation of VAT returns (RF-0002/0004, RF-0005, RF-0009)
 * - Submission via Altinn3 Instance API
 * - Lookup of submitted VAT returns
 *
 * Note: Submission itself uses Altinn3 and requires the Altinn integration
 * in addition to Maskinporten tokens.
 */
export class MvaApi {
  constructor(
    private maskinporten: MaskinportenClient,
    private environment: Environment
  ) {}

  /**
   * Validate a MVA melding before submission.
   * Returns errors, warnings, and deviations.
   *
   * @param meldingstype - Type of MVA melding (e.g., "alminnelig", "primær", "kildeskatt")
   * @param mvaXmlContent - The MVA melding XML to validate
   */
  async validateMvaMelding(
    meldingstype: string,
    mvaXmlContent: string
  ): Promise<MvaValideringsresultat> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const baseUrl = VALIDATION_URLS[this.environment];
    const url = `${baseUrl}/api/mva/grensesnittstoette/mva-melding/valider`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/xml",
        "meldingstype": meldingstype,
        Accept: "application/json",
      },
      body: mvaXmlContent,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`MVA validation error (${response.status}): ${text}`);
    }

    return response.json() as Promise<MvaValideringsresultat>;
  }

  /**
   * Validate a MVA melding provided as JSON.
   *
   * @param melding - MVA melding in JSON format
   */
  async validateMvaMeldingJson(
    melding: MvaMeldingRequest
  ): Promise<MvaValideringsresultat> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const baseUrl = VALIDATION_URLS[this.environment];
    const url = `${baseUrl}/api/mva/grensesnittstoette/mva-melding/valider`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(melding),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`MVA validation error (${response.status}): ${text}`);
    }

    return response.json() as Promise<MvaValideringsresultat>;
  }

  /**
   * Get VAT coding list (MVA-koder) — valid VAT codes for reporting.
   */
  async getMvaKoder(): Promise<Record<string, unknown>> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const baseUrl = VALIDATION_URLS[this.environment];
    const url = `${baseUrl}/api/mva/grensesnittstoette/mva-koder`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`MVA koder error (${response.status}): ${text}`);
    }

    return response.json() as Promise<Record<string, unknown>>;
  }
}
