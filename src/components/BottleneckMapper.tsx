"use client";

import React from "react";
import type { BusinessContext, Stage, UnitEconomics } from "@/types/api";

const STAGES: { key: Stage; label: string; desc: string }[] = [
  { key: "acquisition", label: "1. Acquisizione", desc: "Come ti scoprono" },
  { key: "activation", label: "2. Attivazione", desc: "Primo valore e fiducia" },
  { key: "conversion", label: "3. Conversione", desc: "Offerta e checkout" },
  { key: "retention", label: "4. Retention", desc: "Riacquisto ed espansione" },
];

interface BottleneckMapperProps {
  context: BusinessContext;
  onChangeBottleneck: (stage: Stage) => void;
  onChangeUnitEconomics: (ue: UnitEconomics) => void;
  onSaveContext: () => void;
  onOpenLlmSettings: () => void;
  byokSummary: string;
  saving: boolean;
}

export function BottleneckMapper({
  context,
  onChangeBottleneck,
  onChangeUnitEconomics,
  onSaveContext,
  onOpenLlmSettings,
  byokSummary,
  saving,
}: BottleneckMapperProps) {
  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
          Bottleneck Mapper
        </h2>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
          1 solo attivo
        </span>
      </div>

      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Active Bottleneck">
        {STAGES.map((st) => {
          const active = context.active_bottleneck === st.key;
          return (
            <button
              key={st.key}
              type="button"
              data-testid={`bottleneck-${st.key}`}
              aria-pressed={active}
              onClick={() => onChangeBottleneck(st.key)}
              className={`rounded-lg border p-2.5 text-left transition ${
                active
                  ? "border-amber-500 bg-amber-500/10 text-amber-200"
                  : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
              }`}
            >
              <div className="text-sm font-medium">{st.label}</div>
              <div className="text-xs text-slate-400">{st.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-slate-800 pt-3">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          AOV (€)
          <input
            type="number"
            aria-label="AOV"
            value={context.unit_economics.aov}
            onChange={(e) =>
              onChangeUnitEconomics({
                ...context.unit_economics,
                aov: Number(e.target.value) || 0,
              })
            }
            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          CAC (€)
          <input
            type="number"
            aria-label="CAC"
            value={context.unit_economics.cac_estimate}
            onChange={(e) =>
              onChangeUnitEconomics({
                ...context.unit_economics,
                cac_estimate: Number(e.target.value) || 0,
              })
            }
            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Margine %
          <input
            type="number"
            aria-label="Margine"
            value={context.unit_economics.gross_margin_pct}
            onChange={(e) =>
              onChangeUnitEconomics({
                ...context.unit_economics,
                gross_margin_pct: Number(e.target.value) || 0,
              })
            }
            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
          />
        </label>
      </div>

      <button
        type="button"
        data-testid="save-context-btn"
        disabled={saving}
        onClick={onSaveContext}
        className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
      >
        {saving ? "Salvataggio..." : "Salva Contesto"}
      </button>

      <div className="border-t border-slate-800 pt-3">
        <div className="mb-2 text-xs text-slate-400" data-testid="byok-status-summary">
          LLM BYOK: <span className="text-slate-200">{byokSummary}</span>
        </div>
        <button
          type="button"
          data-testid="open-byok-btn"
          onClick={onOpenLlmSettings}
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Configura Credenziale BYOK
        </button>
      </div>
    </aside>
  );
}
