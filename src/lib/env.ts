import { z } from "zod";

export const ENV_CONFIG_ERROR_PREFIX = "[ENV_CONFIG]";

export class EnvConfigError extends Error {
  constructor(message: string) {
    super(`${ENV_CONFIG_ERROR_PREFIX} ${message}`);
    this.name = "EnvConfigError";
  }
}

function trimEnvString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function asAbsoluteUrl(value: unknown): string | undefined {
  const trimmed = trimEnvString(value);
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function isVercelRuntime() {
  return Boolean(process.env.VERCEL);
}

function publicEnvHelp() {
  if (isVercelRuntime()) {
    return "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel Environment Variables (Production and Preview), then Redeploy.";
  }
  return "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local in the project root, then restart npm run dev.";
}

function resolveSiteUrl(): string | undefined {
  const configured = asAbsoluteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) return configured;

  const vercelUrl = trimEnvString(process.env.VERCEL_URL);
  if (vercelUrl) return `https://${vercelUrl}`;

  if (process.env.NODE_ENV !== "production") {
    const port = trimEnvString(process.env.PORT) || "3000";
    return `http://localhost:${port}`;
  }

  return undefined;
}

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.preprocess(asAbsoluteUrl, z.string().url()),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.preprocess(trimEnvString, z.string().min(1)),
  NEXT_PUBLIC_SITE_URL: z.preprocess(asAbsoluteUrl, z.string().url()),
});

export type PublicEnv = z.infer<typeof publicSchema>;

function readPublicEnv() {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: resolveSiteUrl(),
  };
}

function formatConfigError(error: z.ZodError) {
  return error.issues.map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`).join("; ");
}

export function getPublicEnvOrNull(): PublicEnv | null {
  const parsed = publicSchema.safeParse(readPublicEnv());
  return parsed.success ? parsed.data : null;
}

export function getEnvConfigurationHint(): string | null {
  const parsed = publicSchema.safeParse(readPublicEnv());
  if (parsed.success) return null;
  return formatConfigError(parsed.error);
}

export function isEnvConfigErrorMessage(message: string | undefined) {
  if (!message) return false;
  return (
    message.includes(ENV_CONFIG_ERROR_PREFIX) ||
    message.includes("Invalid public environment variables") ||
    message.includes("Invalid environment variables") ||
    message.includes("SUPABASE_SERVICE_ROLE_KEY is required")
  );
}

export function getPublicEnv(): PublicEnv {
  const parsed = publicSchema.safeParse(readPublicEnv());
  if (!parsed.success) {
    throw new EnvConfigError(
      `Invalid public environment variables (${formatConfigError(parsed.error)}). ${publicEnvHelp()}`,
    );
  }
  return parsed.data;
}
