import { apiFetch } from "./apiClient.ts";

const MAGIC_LINK_EMAIL_KEY = "chokepoint_magic_link_email";

export function savePendingMagicLinkEmail(email: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const trimmed = email.trim();
  if (trimmed) {
    window.localStorage.setItem(MAGIC_LINK_EMAIL_KEY, trimmed);
  }
}

export function readPendingMagicLinkEmail(): string {
  if (typeof window === "undefined") {
    return "";
  }
  return (window.localStorage.getItem(MAGIC_LINK_EMAIL_KEY) ?? "").trim();
}

export function clearPendingMagicLinkEmail(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(MAGIC_LINK_EMAIL_KEY);
}

export interface IdTokenUser {
  getIdToken(forceRefresh?: boolean): Promise<string>;
}

export interface BootstrapSessionOptions {
  usResidenceDeclared: boolean;
  termsAccepted: boolean;
  declarationTextVersion: string;
  appCheckToken?: string | null;
}

async function readSafeDetail(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: unknown };
    if (typeof data?.detail === "string") {
      return data.detail;
    }
  } catch {
    // ignore non-JSON error bodies
  }
  return "";
}

export function formatAuthErrorMessage(status: number, detail = ""): string {
  const lower = detail.toLowerCase();
  if (status === 401) {
    return "Sessione non valida o scaduta (401). Ripeti l'accesso.";
  }
  if (status === 403) {
    if (lower.includes("email") && lower.includes("verif")) {
      return "Email non verificata (403): verifica il tuo indirizzo email prima di accedere.";
    }
    if (lower.includes("tenant") || lower.includes("bootstrap")) {
      return "Account non ancora inizializzato (claim tenant mancante, 403): completa la registrazione.";
    }
    if (lower.includes("origin") || lower.includes("csrf")) {
      return "Richiesta bloccata dal controllo Origin/CSRF (403): ricarica la pagina.";
    }
    if (lower.includes("residence") || lower.includes("terms")) {
      return "Conferma la dichiarazione di residenza USA e l'accettazione dei termini (403).";
    }
    return "Accesso negato (403).";
  }
  if (status === 422) {
    return "Dati della richiesta non validi (422): controlla i campi inseriti.";
  }
  if (status === 429) {
    return "Troppe richieste (429): attendi qualche secondo e riprova.";
  }
  if (status === 503) {
    return "Servizio di autenticazione temporaneamente non disponibile (503).";
  }
  return `Errore durante l'autenticazione (${status}).`;
}

/**
 * Bootstrap a new/existing user first (with Bearer ID token), force-refresh the
 * ID token so custom claims (tenant_id, role) are present, then exchange for
 * the __session HttpOnly cookie.
 */
export async function bootstrapAndCreateSession(
  user: IdTokenUser,
  options: BootstrapSessionOptions
): Promise<void> {
  const initialToken = await user.getIdToken(false);
  const resBoot = await apiFetch(
    "/api/v1/auth/bootstrap",
    "POST",
    {
      us_residence_declared: options.usResidenceDeclared,
      terms_accepted: options.termsAccepted,
      declaration_text_version: options.declarationTextVersion,
    },
    {
      bearerToken: initialToken,
      appCheckToken: options.appCheckToken,
    }
  );
  if (!resBoot.ok) {
    const detail = await readSafeDetail(resBoot);
    throw new Error(formatAuthErrorMessage(resBoot.status, detail));
  }

  const refreshedToken = await user.getIdToken(true);
  const resSession = await apiFetch(
    "/api/v1/auth/session",
    "POST",
    { id_token: refreshedToken },
    { appCheckToken: options.appCheckToken }
  );
  if (!resSession.ok) {
    const detail = await readSafeDetail(resSession);
    throw new Error(formatAuthErrorMessage(resSession.status, detail));
  }
}
