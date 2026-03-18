import type { MaskinportenClient } from "../auth/maskinporten.js";
import type { Environment, PersonResponse } from "../types/index.js";

const SCOPE = "folkeregister:deling/offentligmedhjemmel";

const BASE_URLS: Record<Environment, string> = {
  production: "https://folkeregisteret.api.skatteetaten.no",
  test: "https://folkeregisteret-api-konsument.sits.no",
};

export type FolkeregisterAuthPackage =
  | "offentlig-med-hjemmel"
  | "offentlig-uten-hjemmel"
  | "privat";

export interface HendelseFeed {
  sekvensnummer: number;
  hendelser: Hendelse[];
}

export interface Hendelse {
  sekvensnummer: number;
  endringstype: string;
  hendelsetype: string;
  personidentifikasjon?: string;
  opprettet?: string;
}

export interface SokPersonRequest {
  kjoenn?: "MANN" | "KVINNE";
  foedselsdatoFra?: string;
  foedselsdatoTil?: string;
  kommunenummer?: string;
  statsborgerskapLand?: string;
  sivilstand?: string;
  status?: string;
  antall?: number;
}

/**
 * Folkeregisteret API — Norwegian Population Register.
 *
 * Docs: https://skatteetaten.github.io/folkeregisteret-api-dokumentasjon/
 *
 * Covers:
 * - Person lookup (oppslag)
 * - Event feed (hendelsesliste)
 * - Person search
 */
export class FolkeregisteretApi {
  private baseUrl: string;

  constructor(
    private maskinporten: MaskinportenClient,
    environment: Environment,
    private authPackage: FolkeregisterAuthPackage = "offentlig-med-hjemmel"
  ) {
    this.baseUrl = BASE_URLS[environment];
  }

  private get scopeForPackage(): string {
    const scopeMap: Record<FolkeregisterAuthPackage, string> = {
      "offentlig-med-hjemmel": "folkeregister:deling/offentligmedhjemmel",
      "offentlig-uten-hjemmel": "folkeregister:deling/offentligutenhjemmel",
      privat: "folkeregister:deling/privat",
    };
    return scopeMap[this.authPackage];
  }

  /**
   * Look up a person by national identity number.
   *
   * @param norskIdentifikator - Norwegian national identity number
   * @param part - Which parts of the person record to retrieve (default: all)
   */
  async getPerson(
    norskIdentifikator: string,
    part?: string[]
  ): Promise<PersonResponse> {
    const auth = await this.maskinporten.authHeader(this.scopeForPackage);
    const params = new URLSearchParams();
    if (part && part.length > 0) {
      part.forEach((p) => params.append("part", p));
    }

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const url = `${this.baseUrl}/folkeregisteret/${this.authPackage}/api/v1/personer/${norskIdentifikator}${queryString}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Folkeregisteret oppslag error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<PersonResponse>;
  }

  /**
   * Get event feed from the population register (hendelsesliste).
   * Use this to track changes to person records.
   *
   * @param fraSekvens - Start at this sequence number
   * @param antall - Number of events to retrieve (max 1000)
   */
  async getHendelser(
    fraSekvens: number,
    antall: number = 100
  ): Promise<HendelseFeed> {
    const auth = await this.maskinporten.authHeader(this.scopeForPackage);
    const url = `${this.baseUrl}/folkeregisteret/${this.authPackage}/api/v1/hendelser/feed?seq=${fraSekvens}&antall=${antall}`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Folkeregisteret hendelsesliste error (${response.status}): ${text}`
      );
    }

    return response.json() as Promise<HendelseFeed>;
  }

  /**
   * Get the current sequence number for the event feed.
   * Use this to start subscribing to changes from "now".
   */
  async getCurrentSekvens(): Promise<number> {
    const auth = await this.maskinporten.authHeader(this.scopeForPackage);
    const url = `${this.baseUrl}/folkeregisteret/${this.authPackage}/api/v1/hendelser/feed/siste`;

    const response = await fetch(url, {
      headers: {
        Authorization: auth,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Folkeregisteret siste sekvens error (${response.status}): ${text}`
      );
    }

    const data = (await response.json()) as { sekvensnummer: number };
    return data.sekvensnummer;
  }

  /**
   * Search for persons matching given criteria.
   *
   * @param criteria - Search criteria
   */
  async searchPersoner(criteria: SokPersonRequest): Promise<PersonResponse[]> {
    const auth = await this.maskinporten.authHeader(this.scopeForPackage);
    const url = `${this.baseUrl}/folkeregisteret/${this.authPackage}/api/v1/personer/sok`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(criteria),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Folkeregisteret person search error (${response.status}): ${text}`
      );
    }

    const data = (await response.json()) as { hits: PersonResponse[] };
    return data.hits;
  }
}
