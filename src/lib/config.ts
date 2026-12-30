export function getApiBaseUrl(raw?: string | undefined): string {
  const value = (raw ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim();
  if (!value) {
    return "http://127.0.0.1:8000";
  }
  return value.replace(/\/+$/, "");
}
