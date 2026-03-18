export type Environment = "production" | "test";

export interface MaskinportenConfig {
  clientId: string;
  privateKey: string | object; // PEM string or JWK object
  issuer: string;
  tokenEndpoint: string;
}

export interface SkatteetatenConfig {
  environment: Environment;
  maskinporten: MaskinportenConfig;
  folkeregisteret?: {
    authPackage: "offentlig-med-hjemmel" | "offentlig-uten-hjemmel" | "privat";
  };
}

export interface TokenCache {
  accessToken: string;
  expiresAt: number;
  scope: string;
}

// Common response types
export interface SkatteetatenError {
  kode: string;
  melding: string;
  korrelasjonsId?: string;
}

export interface Periode {
  inntektsaar?: number;
  stadie?: string;
  gjelderPeriodeFra?: string;
  gjelderPeriodeTil?: string;
}

// Inntekt types
export interface InntektResponse {
  norskIdentifikator: string;
  inntektsmottaker: Inntektsmottaker;
}

export interface Inntektsmottaker {
  arbeidsforholdId?: string;
  inntekt?: Inntekt[];
  forskuddstrekk?: Forskuddstrekk[];
  fradrag?: Fradrag[];
}

export interface Inntekt {
  beloep: number;
  fordelstype?: string;
  inntektstype: string;
  tilleggsinformasjon?: Record<string, unknown>;
}

export interface Forskuddstrekk {
  beloep: number;
  beskrivelse?: string;
}

export interface Fradrag {
  beloep: number;
  beskrivelse?: string;
}

// Beregnet Skatt types
export interface BeregnetSkattResponse {
  personIdentifikator: string;
  inntektsaar: number;
  stadie: string;
  skjermet: boolean;
  beregnetSkatt?: BeregnetSkattDetaljer;
}

export interface BeregnetSkattDetaljer {
  beregnetSkatt: number;
  beregnetSkattFoerSkattefradrag?: number;
  skatteklasse?: string;
  inntektsskattTilKommune?: number;
  inntektsskattTilFylkeskommune?: number;
  fellesskatt?: number;
  trinnskatt?: number;
  trygdeavgift?: number;
  sumSkattefradrag?: number;
}

// Summert Skattegrunnlag types
export interface SummertSkattegrunnlagResponse {
  personIdentifikator: string;
  inntektsaar: number;
  stadie: string;
  skjermet: boolean;
  grunnlag?: Skattegrunnlag[];
  svalbardGrunnlag?: Skattegrunnlag[];
  kildeskattPaaLoennGrunnlag?: Skattegrunnlag[];
}

export interface Skattegrunnlag {
  tekniskNavn: string;
  beloep: number;
  kategori?: string[];
  spesifisering?: Spesifisering[];
}

export interface Spesifisering {
  type: string;
  [key: string]: unknown;
}

// Restanse types
export interface RestanseResponse {
  personIdentifikator: string;
  restanser?: Restanse[];
}

export interface Restanse {
  kravtype: string;
  kravperiode: string;
  beloep: number;
  forfallsdato?: string;
  opprettetDato?: string;
}

// Formuesobjekt Fast Eiendom types
export interface EiendomResponse {
  personIdentifikator: string;
  inntektsaar: number;
  eiendom?: Eiendom[];
}

export interface Eiendom {
  eiendomsidentifikator: Eiendomsidentifikator;
  eiendomstype?: string;
  eierforhold?: string;
  eierandel?: number;
  boligtype?: string;
}

export interface Eiendomsidentifikator {
  kommunenummer?: string;
  gaardsnummer?: string;
  bruksnummer?: string;
  festenummer?: string;
  seksjonsnummer?: string;
}

// Formuesgrunnlag Eiendomsskatt types
export interface FormuesgrunnlagEiendomsskattResponse {
  eiendomsidentifikator: Eiendomsidentifikator;
  formuesverdi?: number;
  beregnetMarkedsverdi?: number;
  boareal?: number;
  boligtype?: string;
  byggeaar?: number;
}

// Folkeregisteret types
export interface PersonResponse {
  foedselsEllerDNummer: string;
  status?: string;
  navn?: Navn[];
  foedsel?: Foedsel[];
  statsborgerskap?: Statsborgerskap[];
  sivilstand?: Sivilstand[];
  bostedsadresse?: Adresse[];
  kontaktadresse?: Adresse[];
  oppholdsadresse?: Adresse[];
  folkeregisterpersonstatus?: FolkeregisterPersonstatus[];
  identifikasjonsnummer?: IdentifikasjonsnummerInfo[];
}

export interface Navn {
  fornavn: string;
  mellomnavn?: string;
  etternavn: string;
  gyldighetstidspunkt?: string;
}

export interface Foedsel {
  foedselsdato?: string;
  foedekommune?: string;
  foedeland?: string;
  gyldighetstidspunkt?: string;
}

export interface Statsborgerskap {
  land: string;
  gyldighetstidspunkt?: string;
  bekreftelsesdato?: string;
}

export interface Sivilstand {
  type: string;
  gyldighetstidspunkt?: string;
  relatertVedSivilstand?: string;
}

export interface Adresse {
  adressenavn?: string;
  husnummer?: string;
  husbokstav?: string;
  postnummer?: string;
  poststedsnavn?: string;
  kommunenummer?: string;
  gyldighetstidspunkt?: string;
}

export interface FolkeregisterPersonstatus {
  status: string;
  gyldighetstidspunkt?: string;
}

export interface IdentifikasjonsnummerInfo {
  foedselsEllerDNummer: string;
  status: string;
  type: string;
  gyldighetstidspunkt?: string;
}

// A-Melding types
export interface AMeldingRequest {
  innsendingstype: "ordinaer" | "erstatning" | "tillegg";
  kalendermaaned: string; // YYYY-MM
  arbeidsgiver: ArbeidsgiverAmelding;
}

export interface ArbeidsgiverAmelding {
  norskIdentifikator: string;
  arbeidstaker?: ArbeidstakerAmelding[];
}

export interface ArbeidstakerAmelding {
  norskIdentifikator: string;
  arbeidsforhold?: ArbeidsforholdAmelding[];
  inntekt?: InntektAmelding[];
  fradrag?: FradragAmelding[];
  forskuddstrekk?: ForskuddstrekkAmelding[];
}

export interface ArbeidsforholdAmelding {
  arbeidsforholdId: string;
  typeArbeidsforhold: string;
  startdato?: string;
  sluttdato?: string;
  antallTimerPerUke?: number;
  avloenningstype?: string;
  arbeidstidsordning?: string;
  stillingsprosent?: number;
}

export interface InntektAmelding {
  inntektstype: string;
  beloep: number;
  fordelstype?: string;
  startdato?: string;
  sluttdato?: string;
  arbeidsforholdId?: string;
}

export interface FradragAmelding {
  beskrivelse: string;
  beloep: number;
}

export interface ForskuddstrekkAmelding {
  beskrivelse: string;
  beloep: number;
}

// MVA types
export interface MvaMeldingRequest {
  skattleggingsperiode: Skattleggingsperiode;
  fastsattMerverdiavgift: number;
  mvaSpesifikasjonslinje?: MvaSpesifikasjonslinje[];
}

export interface Skattleggingsperiode {
  periode: string;
  skattleggingsperiodetype: string;
}

export interface MvaSpesifikasjonslinje {
  mvaKode: string;
  grunnlag?: number;
  sats?: number;
  merverdiavgift: number;
  merknad?: Merknad;
}

export interface Merknad {
  beskrivelse?: string;
}

export interface MvaValideringsresultat {
  status: "UGYLDIG_SKATTEMELDING" | "OK" | "AVVIK";
  valideringsfeil?: Valideringsfeil[];
}

export interface Valideringsfeil {
  feiltype: string;
  mvaKode?: string;
  beregnetVerdi?: number;
  oppgittVerdi?: number;
  sti: string;
  beskrivelse: string;
}

// Skattekort types
export interface SkattekortRequest {
  arbeidsgiveridentifikator: string;
  arbeidstakeridentifikator: string;
  arbeidsgivernavn?: string;
  trekkaar: number;
}

export interface SkattekortResponse {
  arbeidstaker: ArbeidstakerSkattekort;
  trekkaar: number;
  skattekort?: Skattekort;
}

export interface ArbeidstakerSkattekort {
  norskIdentifikator: string;
  navn?: string;
}

export interface Skattekort {
  trekktype: "tabellTrekk" | "prosentTrekk" | "frikort";
  tabellnummer?: string;
  prosentsats?: number;
  trekkode?: string;
}

// Krav og Betalinger types
export interface KravResponse {
  kravIdentifikator: string;
  kravtype: string;
  kravperiode: string;
  opprinneligBeloep: number;
  gjenstaendeBeloep: number;
  forfallsdato?: string;
  kravStatus: string;
}

export interface BetalingResponse {
  betalingsIdentifikator: string;
  betalingsdato: string;
  beloep: number;
  kravIdentifikator?: string;
}

// Tenor test data types
export interface TenorSearchParams {
  identifikator?: string;
  navn?: string;
  inntektsaar?: number;
  antall?: number;
  fraDato?: string;
  tilDato?: string;
}
