"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { getOptionalAppCheckToken } from "@/lib/firebaseClient";

export function ProfileMemoryPanel() {
  const [memoryEnabled, setMemoryEnabled] = useState(false);
  const [savePrompts, setSavePrompts] = useState(false);
  const [factsText, setFactsText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
        throw new Error(`Aggiornamento memoria non riuscito (${res.status})`);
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
        throw new Error(`Cancellazione memoria non riuscita (${res.status})`);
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
        throw new Error(`Esportazione non riuscita (${res.status})`);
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
        throw new Error(`Cancellazione account non riuscita (${res.status})`);
      }
      setConfirmDelete(false);
      setFeedback("Account e dati associati eliminati (scadenza retention 30 giorni).");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Errore cancellazione account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Profilo, Memoria e Privacy"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-slate-900">Profilo, Memoria e I Miei Dati</h2>
      <p className="mt-1 text-xs text-slate-500">
        Memoria e salvataggio prompt sono spenti di default (opt-in esplicito).
      </p>

      <div className="mt-4 space-y-3 text-sm text-slate-700">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={memoryEnabled}
            onChange={(e) => setMemoryEnabled(e.target.checked)}
            data-testid="checkbox-memory-enabled"
          />
          <span>Abilita memoria contestuale del profilo</span>
        </label>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={savePrompts}
            onChange={(e) => setSavePrompts(e.target.checked)}
            data-testid="checkbox-save-prompts"
          />
          <span>Salva i prompt</span>
        </label>

        <div>
          <label htmlFor="memory-facts" className="block text-xs font-medium text-slate-600">
            Note di contesto (una per riga)
          </label>
          <textarea
            id="memory-facts"
            rows={3}
            value={factsText}
            onChange={(e) => setFactsText(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleSaveMemory()}
          disabled={busy}
          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white"
        >
          Salva memoria
        </button>
        <button
          type="button"
          onClick={() => void handleClearMemory()}
          disabled={busy}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800"
        >
          Cancella memoria
        </button>
        <button
          type="button"
          onClick={() => void handleExportData()}
          disabled={busy}
          className="rounded-lg border border-sky-300 px-3 py-2 text-xs font-medium text-sky-800"
        >
          Esporta i miei dati (JSON)
        </button>
        <button
          type="button"
          onClick={() => void handleDeleteAccount()}
          disabled={busy}
          className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-medium text-rose-800"
        >
          {confirmDelete ? "Conferma cancellazione definitiva" : "Cancella account"}
        </button>
      </div>

      {feedback && (
        <p role="status" className="mt-3 text-sm text-slate-700">
          {feedback}
        </p>
      )}
    </section>
  );
}
