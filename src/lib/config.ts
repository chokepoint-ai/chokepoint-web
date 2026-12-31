export function getApiBaseUrl(
  raw?: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): string {
  const value = (raw ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim();
  if (value) {
    return value.replace(/\/+$/, "").replace(/\/api$/, "");
  }
  if (process.env.NODE_ENV !== "production" && nodeEnv === "development") {
    return "http://127.0.0.1:8000";
  }
  return "";
}
