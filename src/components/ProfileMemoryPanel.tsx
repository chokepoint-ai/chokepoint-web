"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { getOptionalAppCheckToken } from "@/lib/firebaseClient";

interface ProfileMemoryPanelProps {
  authenticated?: boolean;
  onSessionExpired?: () => void;
}

export function ProfileMemoryPanel({
  authenticated = false,
  onSessionExpired,
}: ProfileMemoryPanelProps) {
  const [memoryEnabled, setMemoryEnabled] = useState(false);
  const [savePrompts, setSavePrompts] = useState(false);
  const [factsText, setFactsText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function handleResponseError(status: number, fallback: string): Error {
    if (status === 401) {
      onSessionExpired?.();
      return new Error("Sessione scaduta, accedi di nuovo.");
    }
    return new Error(`${fallback} (${status})`);
  }

  async function handleSaveMemory() {
    setBusy(true);
    setFeedback(null);
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const facts = factsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await apiFetch(
        "/api/v1/profile/memory",
        "PATCH",
        {
          memory_enabled: memoryEnabled,
          save_prompts: savePrompts,
          facts,
        },
        { appCheckToken }
      );
      if (!res.ok) {
        throw handleResponseError(res.status, "Aggiornamento memoria non riuscito");
      }
      setFeedback("Preferenze di memoria aggiornate.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Errore aggiornamento memoria.");
    } finally {
      setBusy(false);
    }
  }

  async function handleClearMemory() {
    setBusy(true);
    setFeedback(null);
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const res = await apiFetch("/api/v1/profile/memory", "DELETE", undefined, {
        appCheckToken,
      });
      if (!res.ok) {
        throw handleResponseError(res.status, "Cancellazione memoria non riuscita");
      }
      setMemoryEnabled(false);
      setSavePrompts(false);
      setFactsText("");
      setFeedback("Memoria azzerata.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Errore cancellazione memoria.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportData() {
    setBusy(true);
    setFeedback(null);
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const res = await apiFetch("/api/v1/privacy/export", "GET", undefined, {
        appCheckToken,
      });
      if (!res.ok) {
        throw handleResponseError(res.status, "Esportazione non riuscita");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chokepoint-privacy-export.json";
      a.click();
      URL.revokeObjectURL(url);
      setFeedback("Esportazione JSON avviata.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Errore esportazione dati.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const res = await apiFetch("/api/v1/privacy/account", "DELETE", undefined, {
        appCheckToken,
      });
      if (!res.ok) {
        throw handleResponseError(res.status, "Cancellazione account non riuscita");
      }
      setConfirmDelete(false);
      onSessionExpired?.();
      setFeedback("Account e dati eliminati subito. I log tecnici, senza contenuti, si cancellano da soli entro 30 giorni.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Errore cancellazione account.");
    } finally {
      setBusy(false);
    }
  }

  const actionsDisabled = busy || !authenticated;

  return (
    <section
      aria-label="Profilo, Memoria e Privacy"
      className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-slate-100 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-slate-50">Profilo, Memoria e I Miei Dati</h2>
      <p className="mt-1 text-xs text-slate-300">
        Memoria e salvataggio prompt sono spenti di default (opt-in esplicito).
      </p>

      {!authenticated && (
        <p
          role="note"
          data-testid="profile-auth-required"
          className="mt-3 rounded-lg border border-amber-700 bg-amber-950/60 px-3 py-2 text-xs text-amber-200"
        >
          Accedi di nuovo per gestire memoria, esportazione e cancellazione account.
        </p>
      )}

      <div className="mt-4 space-y-3 text-sm text-slate-200">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={memoryEnabled}
            disabled={actionsDisabled}
            onChange={(e) => setMemoryEnabled(e.target.checked)}
            data-testid="checkbox-memory-enabled"
            className="accent-sky-500"
          />
          <span>Abilita memoria contestuale del profilo</span>
        </label>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={savePrompts}
            disabled={actionsDisabled}
            onChange={(e) => setSavePrompts(e.target.checked)}
            data-testid="checkbox-save-prompts"
            className="accent-sky-500"
          />
          <span>Salva i prompt</span>
        </label>

        <div>
          <label htmlFor="memory-facts" className="block text-xs font-medium text-slate-300">
            Note di contesto (una per riga)
          </label>
          <textarea
            id="memory-facts"
            rows={3}
            value={factsText}
            disabled={actionsDisabled}
            onChange={(e) => setFactsText(e.target.value)}
            placeholder="Aggiungi note di contesto..."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100 placeholder:text-slate-400 disabled:opacity-60"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleSaveMemory()}
          disabled={actionsDisabled}
          className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
        >
          Salva memoria
        </button>
        <button
          type="button"
          onClick={() => void handleClearMemory()}
          disabled={actionsDisabled}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-900 disabled:text-slate-400"
        >
          Cancella memoria
        </button>
        <button
          type="button"
          onClick={() => void handleExportData()}
          disabled={actionsDisabled}
          className="rounded-lg border border-sky-700 bg-sky-950/60 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-900/70 disabled:cursor-not-allowed disabled:bg-slate-900 disabled:text-slate-400"
        >
          Esporta i miei dati (JSON)
        </button>
        <button
          type="button"
          onClick={() => void handleDeleteAccount()}
          disabled={actionsDisabled}
          className="rounded-lg border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-900/70 disabled:cursor-not-allowed disabled:bg-slate-900 disabled:text-slate-400"
        >
          {confirmDelete ? "Conferma cancellazione definitiva" : "Cancella account"}
        </button>
      </div>

      {feedback && (
        <p role="status" className="mt-3 text-sm text-slate-200">
          {feedback}
        </p>
      )}
    </section>
  );
}
