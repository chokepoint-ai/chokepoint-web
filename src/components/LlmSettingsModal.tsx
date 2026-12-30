"use client";

import React, { useState } from "react";
import type { LlmSettingsRequest, ProviderConfigPublic, ProviderName } from "@/types/api";

interface LlmSettingsModalProps {
  open: boolean;
  currentConfig: ProviderConfigPublic | null;
  onClose: () => void;
  onSave: (payload: LlmSettingsRequest) => Promise<void>;
  onRevoke: () => Promise<void>;
}

export function LlmSettingsModal({
  open,
  currentConfig,
  onClose,
  onSave,
  onRevoke,
}: LlmSettingsModalProps) {
  const [provider, setProvider] = useState<ProviderName>(
    currentConfig?.provider ?? "openrouter"
  );
  const [reasoningModel, setReasoningModel] = useState<string>(
    currentConfig?.models.reasoning ?? "model-reasoning"
  );
  const [lightModel, setLightModel] = useState<string>(
    currentConfig?.models.light ?? "model-light"
  );
  const [blindTestModel, setBlindTestModel] = useState<string>(
    currentConfig?.models.blind_test ?? "model-blind-test"
  );
  const [credential, setCredential] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSave({
        provider,
        models: {
          reasoning: reasoningModel,
          light: lightModel,
          blind_test: blindTestModel,
        },
        credential,
      });
      setCredential("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore salvataggio credenziale BYOK");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Impostazioni LLM BYOK"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h3 className="text-base font-semibold text-slate-100">
          Configurazione LLM BYOK
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          La credenziale resta cifrata sul backend. Nessun fallback automatico.
        </p>

        {currentConfig && (
          <div className="mt-3 rounded border border-slate-800 bg-slate-950 p-2 text-xs text-slate-300">
            Stato attuale: ****{currentConfig.key_last4} ({currentConfig.key_status})
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-300">
            Provider
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as ProviderName)}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            >
              <option value="openrouter">OpenRouter</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-300">
            Modello Reasoning
            <input
              type="text"
              value={reasoningModel}
              onChange={(e) => setReasoningModel(e.target.value)}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              Modello Light
              <input
                type="text"
                value={lightModel}
                onChange={(e) => setLightModel(e.target.value)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              Modello Blind-Test
              <input
                type="text"
                value={blindTestModel}
                onChange={(e) => setBlindTestModel(e.target.value)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-slate-300">
            Credenziale BYOK (mai mostrata in chiaro)
            <input
              type="password"
              data-testid="byok-key-input"
              required
              minLength={4}
              value={credential}
              onChange={(e) => setCredential(e.target.value)}
              placeholder="token-..."
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            />
          </label>

          {error && (
            <div className="rounded bg-red-950/60 p-2 text-xs text-red-300">{error}</div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            {currentConfig ? (
              <button
                type="button"
                data-testid="revoke-byok-btn"
                onClick={() => void onRevoke().then(onClose)}
                className="rounded border border-red-800 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950"
              >
                Revoca Credenziale
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
              >
                Annulla
              </button>
              <button
                type="submit"
                data-testid="save-byok-btn"
                disabled={busy}
                className="rounded bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                {busy ? "Verifica..." : "Salva & Verifica"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
