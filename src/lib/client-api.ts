export async function postForm(url: string, formData: FormData, method: "POST" | "PATCH" | "DELETE" = "POST") {
  const response = await fetch(url, { method, body: formData });
  const payload = (await response.json().catch(() => null)) as { ok?: boolean; error?: string; [key: string]: unknown } | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Request failed.");
  }
  return payload;
}

export function mapSchemaMissingError(message: string, migrationHint: string) {
  const lower = message.toLowerCase();
  if (lower.includes("schema cache") || lower.includes("could not find the table") || lower.includes("does not exist")) {
    return migrationHint;
  }
  return message;
}

export function hoursAgoFromTimestamp(value: string | null | undefined, now = Date.now()) {
  if (!value) return 0;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return 0;
  return Math.max(0, (now - time) / (60 * 60 * 1000));
}

export function asNumber(value: unknown, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
