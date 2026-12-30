"use client";

import React, { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/apiClient";
import {
  getOptionalAppCheckToken,
  sendEmailMagicLink,
  signInWithGoogleInMemory,
} from "@/lib/firebaseClient";
import {
  TERMS_ACCEPTANCE_PLACEHOLDER,
  TERMS_VERSION,
  US_RESIDENCE_PLACEHOLDER,
} from "@/lib/legalPlaceholders";

export function AuthPanel() {
  const [email, setEmail] = useState("");
  const [usResidence, setUsResidence] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canProceed = usResidence && termsAccepted;

  async function exchangeAndBootstrap(idToken: string) {
    const appCheckToken = await getOptionalAppCheckToken();
    const resSession = await apiFetch(
      "/api/v1/auth/session",
      "POST",
      { id_token: idToken },
      { appCheckToken }
    );
    if (!resSession.ok) {
      throw new Error(`Session exchange failed (${resSession.status})`);
    }
    const resBoot = await apiFetch(
      "/api/v1/auth/bootstrap",
      "POST",
      {
        us_residence_declared: usResidence,
        terms_accepted: termsAccepted,
        declaration_text_version: TERMS_VERSION,
      },
      { appCheckToken }
    );
    if (!resBoot.ok) {
      throw new Error(`Bootstrap failed (${resBoot.status})`);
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
      const idToken = await cred.user.getIdToken();
      await exchangeAndBootstrap(idToken);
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
      const continueUrl =
        typeof window !== "undefined" ? `${window.location.origin}/` : "https://chokepoint-ai-dev.web.app/";
      await sendEmailMagicLink(email.trim(), continueUrl);
      setStatusMsg("Link di accesso inviato via email (controlla la tua casella).");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Errore invio link email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Autenticazione e Registrazione"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-slate-900">Accesso e Registrazione</h2>
      <p className="mt-1 text-xs text-slate-500">
        Google o link via email (senza password, nessun token salvato in localStorage).
      </p>

      <div className="mt-4 space-y-2 text-sm text-slate-700">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={usResidence}
            onChange={(e) => setUsResidence(e.target.checked)}
            data-testid="checkbox-us-residence"
            className="mt-1"
          />
          <span>{US_RESIDENCE_PLACEHOLDER}</span>
        </label>

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            data-testid="checkbox-terms"
            className="mt-1"
          />
          <span>
            {TERMS_ACCEPTANCE_PLACEHOLDER}{" "}
            <Link href="/terms" className="text-sky-700 underline">
              Terms
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="text-sky-700 underline">
              Privacy
            </Link>{" "}
            ·{" "}
            <Link href="/cookie" className="text-sky-700 underline">
              Cookie
            </Link>
          </span>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleGoogleLogin()}
          disabled={busy || !canProceed}
          data-testid="btn-google-login"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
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
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !canProceed}
            data-testid="btn-magic-link"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Invia link email
          </button>
        </form>
      </div>

      {statusMsg && (
        <p role="status" className="mt-3 text-sm text-emerald-700">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {errorMsg}
        </p>
      )}
    </section>
  );
}
