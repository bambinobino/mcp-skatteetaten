import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment } from "../types/index.js";

const SCOPE = "skatteetaten:skattemelding";

const BASE_URLS: Record<Environment, string> = {
  production: "https://idporten.api.skatteetaten.no",
  test: "https://idporten.api.skatteetaten-test.no",
};

export interface SkattemeldingResponse {
  norskIdentifikator: string;
  inntektsaar: number;
  skattemeldingdokument?: SkattemeldingDokument[];
}

export interface SkattemeldingDokument {
  id: string;
  type: string;
  opprettetTidspunkt?: string;
}

export interface SkattemeldingValidationResult {
  valideringResultat: "OK" | "UGYLDIG";
  feil?: ValidationError[];
  avvik?: ValidationError[];
  advarsel?: ValidationError[];
}

export interface ValidationError {
  kategori: string;
  kode: string;
  sti?: string;
  melding: string;
}

/**
 * Skattemelding API — tax return (personal tax assessment).
 *
 * GitHub: https://github.com/Skatteetaten/skattemeldingen
 *
 * Provides:
 * - Retrieval of the tax return for a person
 * - Validation of submitted tax returns
 * - Property value calculator
 * - Attachment retrieval
 */
export class SkattemeldingApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  /**
   * Get the tax return for a person in a given year.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param inntektsaar - Income year (YYYY)
   */
  async getSkattemelding(
    norskIdentifikator: string,
    inntektsaar: number
  ): Promise<SkattemeldingResponse> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/skattemelding/v2/${inntektsaar}/${norskIdentifikator}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Skattemelding API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<SkattemeldingResponse>;
  }

  /**
   * Validate a tax return document.
   *
   * @param inntektsaar - Income year
   * @param xmlContent - The skattemelding XML document to validate
   */
  async validateSkattemelding(
    inntektsaar: number,
    xmlContent: string
  ): Promise<SkattemeldingValidationResult> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/skattemelding/v2/valider/${inntektsaar}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/xml",
        Accept: "application/json",
      },
      body: xmlContent,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Skattemelding validation error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<SkattemeldingValidationResult>;
  }

  /**
   * Get an attachment from a tax return.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param inntektsaar - Income year
   * @param dokumentId - Document ID of the attachment
   */
  async getAttachment(
    norskIdentifikator: string,
    inntektsaar: number,
    dokumentId: string
  ): Promise<ArrayBuffer> {
    const auth = await this.maskinporten.authHeader(SCOPE);
    const url = `${this.baseUrl}/api/skattemelding/v2/${inntektsaar}/${norskIdentifikator}/vedlegg/${dokumentId}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Skattemelding attachment error (${response.status}): ${text}`
      );
    }

    return response.arrayBuffer();
  }
}
