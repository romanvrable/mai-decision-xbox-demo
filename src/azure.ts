import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);

export interface DeploymentMetadata {
  deployment: string;
  model: string;
  version: string;
  sku: string;
  state: string;
}

export class AzureAccess {
  private resourceEndpoint: string | null = null;
  private accessToken: string | null = null;
  private expiresAt = 0;
  private tokenPromise: Promise<string> | null = null;

  constructor(
    readonly subscription = process.env.AZURE_SUBSCRIPTION ?? "",
    readonly resourceGroup = process.env.AZURE_RESOURCE_GROUP ?? "",
    readonly accountName = process.env.AZURE_ACCOUNT_NAME ?? "",
    private configuredEndpoint = process.env.AZURE_ENDPOINT ?? "",
  ) {}

  get endpoint(): string {
    if (!this.resourceEndpoint) throw new Error("Foundry access was not prepared.");
    return this.resourceEndpoint;
  }

  private withSubscription(args: string[]): string[] {
    return this.subscription ? [...args, "--subscription", this.subscription] : args;
  }

  async prepare(): Promise<void> {
    if (!this.resourceEndpoint) {
      let endpoint = this.configuredEndpoint.trim();
      if (!endpoint) {
        if (!this.resourceGroup || !this.accountName) {
          throw new Error("Configure AZURE_ENDPOINT or AZURE_RESOURCE_GROUP + AZURE_ACCOUNT_NAME.");
        }
        endpoint = await this.command(this.withSubscription([
          "cognitiveservices", "account", "show",
          "--resource-group", this.resourceGroup,
          "--name", this.accountName,
          "--query", "properties.endpoint",
          "--output", "tsv",
        ]));
      }
      const url = new URL(endpoint);
      if (url.protocol !== "https:" || (!url.hostname.endsWith(".cognitiveservices.azure.com") && !url.hostname.endsWith(".services.ai.azure.com"))) {
        throw new Error(`Unexpected Foundry endpoint host: ${url.hostname}`);
      }
      this.resourceEndpoint = endpoint.replace(/\/$/, "");
    }
    await this.token();
  }

  async token(): Promise<string> {
    if (this.accessToken && Date.now() < this.expiresAt) return this.accessToken;
    if (this.tokenPromise) return this.tokenPromise;
    this.tokenPromise = (async () => {
      if (process.env.IDENTITY_ENDPOINT && process.env.IDENTITY_HEADER) {
        const miUrl = `${process.env.IDENTITY_ENDPOINT}?resource=${encodeURIComponent("https://cognitiveservices.azure.com")}&api-version=2019-08-01`;
        const res = await fetch(miUrl, {
          headers: { "X-IDENTITY-HEADER": process.env.IDENTITY_HEADER },
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) {
          throw new Error(`Managed Identity token HTTP ${res.status}`);
        }
        const parsed = (await res.json()) as Record<string, unknown>;
        const tok = typeof parsed.access_token === "string" ? parsed.access_token : "";
        const exp = Number(parsed.expires_on ?? 0);
        if (!tok || !Number.isFinite(exp) || exp <= 0) {
          throw new Error("Managed Identity returned an invalid token payload.");
        }
        this.accessToken = tok;
        this.expiresAt = exp * 1000 - 120_000;
        return this.accessToken;
      }

      const raw = await this.command(this.withSubscription([
        "account", "get-access-token",
        "--resource", "https://cognitiveservices.azure.com",
        "--query", "{token:accessToken,expires:expires_on}",
        "--output", "json",
      ]));
      const value: unknown = JSON.parse(raw);
      if (
        typeof value !== "object" || value === null ||
        !("token" in value) || typeof value.token !== "string" || !value.token ||
        !("expires" in value) || typeof value.expires !== "number"
      ) {
        throw new Error("Azure CLI did not return a valid Entra access token.");
      }
      this.accessToken = value.token;
      this.expiresAt = value.expires * 1000 - 120_000;
      return this.accessToken;
    })().finally(() => {
      this.tokenPromise = null;
    });
    return this.tokenPromise;
  }

  async inspectDeployment(deployment: string): Promise<DeploymentMetadata> {
    const raw = await this.command(this.withSubscription([
      "cognitiveservices", "account", "deployment", "show",
      "--resource-group", this.resourceGroup,
      "--name", this.accountName,
      "--deployment-name", deployment,
      "--query", "{model:properties.model.name,version:properties.model.version,sku:sku.name,state:properties.provisioningState}",
      "--output", "json",
    ]));
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      deployment,
      model: String(parsed.model ?? ""),
      version: String(parsed.version ?? ""),
      sku: String(parsed.sku ?? ""),
      state: String(parsed.state ?? ""),
    };
  }

  private async command(args: string[]): Promise<string> {
    try {
      const result = await execute("az", args, { timeout: 30_000, maxBuffer: 1024 * 1024 });
      return result.stdout.trim();
    } catch (error) {
      const firstLine = error instanceof Error ? error.message.split("\n")[0] : String(error);
      throw new Error(`Azure CLI failed (${firstLine})`);
    }
  }
}
