"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/apiClient";
import {
  bootstrapAndCreateSession,
  clearPendingMagicLinkEmail,
  formatAuthErrorMessage,
  readPendingMagicLinkEmail,
  savePendingMagicLinkEmail,
} from "@/lib/authFlow";
import {
  completeEmailMagicLink,
  getOptionalAppCheckToken,
  sendEmailMagicLink,
  signInWithGoogleInMemory,
} from "@/lib/firebaseClient";
import {
  TERMS_ACCEPTANCE_PLACEHOLDER,
  TERMS_VERSION,
  US_RESIDENCE_PLACEHOLDER,
} from "@/lib/legalPlaceholders";

interface AuthPanelProps {
  authenticated?: boolean;
  onSessionChange?: (active: boolean) => void;
}

export function AuthPanel({ authenticated = false, onSessionChange }: AuthPanelProps) {
  const [email, setEmail] = useState("");
  const [usResidence, setUsResidence] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [pendingMagicLink, setPendingMagicLink] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canProceed = usResidence && termsAccepted;

  async function runBootstrapAndSession(user: {
    getIdToken(forceRefresh?: boolean): Promise<string>;
  }) {
    const appCheckToken = await getOptionalAppCheckToken();
    await bootstrapAndCreateSession(user, {
      usResidenceDeclared: usResidence,
      termsAccepted,
      declarationTextVersion: TERMS_VERSION,
      appCheckToken,
    });
  }

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    if (window.location.href.includes("oobCode=")) {
      setPendingMagicLink(true);
      const saved = readPendingMagicLinkEmail();
      if (saved) {
        setEmail((prev) => prev || saved);
      }
      setStatusMsg(
        "Link email rilevato: conferma indirizzo email, residenza USA e termini, poi clicca Completa accesso."
      );
    }
  }, []);

  async function handleCompleteMagicLink() {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!canProceed) {
      setErrorMsg("Conferma la residenza USA e accetta i termini prima di continuare.");
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Inserisci l'indirizzo email usato per richiedere il link di accesso.");
      return;
    }
    setBusy(true);
    try {
      const cred = await completeEmailMagicLink(email.trim(), window.location.href);
      if (!cred) {
        throw new Error("Link email non valido o già utilizzato.");
      }
      await runBootstrapAndSession(cred.user);
      clearPendingMagicLinkEmail();
      window.history.replaceState({}, document.title, window.location.pathname);
      setPendingMagicLink(false);
      onSessionChange?.(true);
      setStatusMsg("Accesso con link email completato con session cookie HttpOnly.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Errore durante il completamento accesso.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!canProceed) {
      setErrorMsg("Conferma la residenza USA e accetta i termini prima di continuare.");
      return;
    }
    setBusy(true);
    try {
      const cred = await signInWithGoogleInMemory();
      await runBootstrapAndSession(cred.user);
      onSessionChange?.(true);
      setStatusMsg("Accesso Google completato con session cookie HttpOnly.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Errore durante l'accesso Google.");
    } finally {
      setBusy(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!canProceed) {
      setErrorMsg("Conferma la residenza USA e accetta i termini prima di continuare.");
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Inserisci un indirizzo email valido.");
      return;
    }
    setBusy(true);
    try {
      const trimmed = email.trim();
      const continueUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/`
          : "https://chokepoint-ai-dev.web.app/";
      await sendEmailMagicLink(trimmed, continueUrl);
      savePendingMagicLinkEmail(trimmed);
      setStatusMsg("Link di accesso inviato via email (controlla la tua casella).");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Errore invio link email.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const res = await apiFetch("/api/v1/auth/logout", "POST", undefined, { appCheckToken });
      if (!res.ok) {
        throw new Error(formatAuthErrorMessage(res.status));
      }
      onSessionChange?.(false);
      setStatusMsg("Disconnessione completata.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Errore durante il logout.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeSessions() {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const res = await apiFetch("/api/v1/auth/revoke", "POST", undefined, { appCheckToken });
      if (!res.ok) {
        throw new Error(formatAuthErrorMessage(res.status));
      }
      onSessionChange?.(false);
      setStatusMsg("Tutte le sessioni attive sono state revocate.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Errore durante la revoca sessioni.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Autenticazione e Registrazione"
      className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-slate-100 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-50">
          {pendingMagicLink ? "Completa l'accesso" : "Accesso e Registrazione"}
        </h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            authenticated
              ? "bg-emerald-950 text-emerald-200 border border-emerald-700"
              : "bg-slate-800 text-slate-200 border border-slate-700"
          }`}
        >
          {authenticated ? "Sessione attiva" : "Non autenticato"}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-300">
        Google o link via email (senza password, nessun token salvato in localStorage).
      </p>

      <div className="mt-4 space-y-2 text-sm text-slate-200">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={usResidence}
            onChange={(e) => setUsResidence(e.target.checked)}
            data-testid="checkbox-us-residence"
            className="mt-1 accent-sky-500"
          />
          <span>{US_RESIDENCE_PLACEHOLDER}</span>
        </label>

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            data-testid="checkbox-terms"
            className="mt-1 accent-sky-500"
          />
          <span>
            {TERMS_ACCEPTANCE_PLACEHOLDER}{" "}
            <Link href="/terms" className="text-sky-400 underline hover:text-sky-300">
              Terms
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="text-sky-400 underline hover:text-sky-300">
              Privacy
            </Link>{" "}
            ·{" "}
            <Link href="/cookie" className="text-sky-400 underline hover:text-sky-300">
              Cookie
            </Link>
          </span>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {pendingMagicLink ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@azienda.com"
              aria-label="Email per completare il link di accesso"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={() => void handleCompleteMagicLink()}
              disabled={busy || !canProceed}
              data-testid="btn-complete-magic-link"
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
            >
              Completa accesso
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={busy || !canProceed}
              data-testid="btn-google-login"
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
            >
              Continua con Google
            </button>

            <form onSubmit={(e) => void handleMagicLink(e)} className="flex items-center gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@azienda.com"
                aria-label="Email per link di accesso"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={busy || !canProceed}
                data-testid="btn-magic-link"
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-900 disabled:text-slate-400"
              >
                Invia link email
              </button>
            </form>
          </>
        )}

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={busy || !authenticated}
          data-testid="btn-logout"
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-900 disabled:text-slate-400"
        >
          Esci
        </button>

        <button
          type="button"
          onClick={() => void handleRevokeSessions()}
          disabled={busy || !authenticated}
          data-testid="btn-revoke-sessions"
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-900 disabled:text-slate-400"
        >
          Revoca sessioni
        </button>
      </div>

      {statusMsg && (
        <p role="status" className="mt-3 text-sm text-emerald-300">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="mt-3 text-sm text-rose-300">
          {errorMsg}
        </p>
      )}
    </section>
  );
}
