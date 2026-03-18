import jwt from "jsonwebtoken";
import { readFileSync } from "fs";
import type { MaskinportenConfig, TokenCache } from "../types/index.js";

const TOKEN_EXPIRY_BUFFER_SECONDS = 30;

/**
 * Maskinporten OAuth2 client for server-to-server authentication.
 *
 * All Skatteetaten APIs require a valid Maskinporten token.
 * This client handles JWT grant creation, token fetching, and caching.
 *
 * Docs: https://docs.digdir.no/docs/Maskinporten/maskinporten_guide_apikonsument
 */
export class MaskinportenClient {
  private tokenCache: Map<string, TokenCache> = new Map();
  private privateKey: string;

  constructor(private config: MaskinportenConfig) {
    if (typeof config.privateKey === "string") {
      // Could be a file path or a PEM string
      if (config.privateKey.startsWith("-----BEGIN")) {
        this.privateKey = config.privateKey;
      } else {
        this.privateKey = readFileSync(config.privateKey, "utf-8");
      }
    } else {
      // JWK object — convert to PEM not needed for jwt.sign with RS256 but
      // node-jose can be used for JWK-based signing. For now store as JSON.
      this.privateKey = JSON.stringify(config.privateKey);
    }
  }

  /**
   * Returns a valid Maskinporten token for the given scope.
   * Uses cached token if still valid.
   */
  async getToken(scope: string): Promise<string> {
    const cached = this.tokenCache.get(scope);
    if (cached && Date.now() / 1000 < cached.expiresAt - TOKEN_EXPIRY_BUFFER_SECONDS) {
      return cached.accessToken;
    }

    const token = await this.fetchToken(scope);
    return token;
  }

  private async fetchToken(scope: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const jwtGrant = jwt.sign(
      {
        aud: this.config.issuer,
        iss: this.config.clientId,
        scope,
        iat: now,
        exp: now + 120, // JWT grant valid for 2 minutes
        jti: crypto.randomUUID(),
      },
      this.privateKey,
      { algorithm: "RS256" }
    );

    const body = new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwtGrant,
    });

    const response = await fetch(this.config.tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Maskinporten token request failed (${response.status}): ${text}`
      );
    }

    const data = (await response.json()) as {
      access_token: string;
      expires_in: number;
    };

    const expiresAt = Math.floor(Date.now() / 1000) + data.expires_in;
    this.tokenCache.set(scope, {
      accessToken: data.access_token,
      expiresAt,
      scope,
    });

    return data.access_token;
  }

  /**
   * Returns Authorization header value for the given scope.
   */
  async authHeader(scope: string): Promise<string> {
    const token = await this.getToken(scope);
    return `Bearer ${token}`;
  }
}
