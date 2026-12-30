"use client";

import React, { useState } from "react";
import type { ExecutionStream, UnitEconomics } from "@/types/api";

interface ProofInspectorProps {
  stream: ExecutionStream | null;
  unitEconomics: UnitEconomics;
  onApproveStream: (streamId: string) => Promise<void>;
}

export function ProofInspector({
  stream,
  unitEconomics,
  onApproveStream,
}: ProofInspectorProps) {
  const [humanChecked, setHumanChecked] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  const ltv = unitEconomics.aov * (unitEconomics.gross_margin_pct / 100);
  const ratio =
    unitEconomics.cac_estimate > 0 ? (ltv / unitEconomics.cac_estimate).toFixed(2) : "N/A";

  const canApprove =
    stream !== null &&
    stream.status === "awaiting_proof" &&
    stream.proof_artifact !== null &&
    humanChecked &&
    !busy;

  async function handleApprove() {
    if (!stream) return;
    setBusy(true);
    try {
      await onApproveStream(stream.id);
      setHumanChecked(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-400">
        Ispettore Proof Artifact
      </h2>

      <div className="rounded-lg border border-slate-800 bg-slate-950 p-3" data-testid="proof-diff-viewer">
        <div className="text-xs font-semibold text-slate-400">Diff Viewer</div>
        {stream?.proof_artifact ? (
          <div className="mt-2 flex flex-col gap-1 text-xs text-slate-200">
            <div>
              Tipo: <span className="font-mono text-emerald-300">{stream.proof_artifact.type}</span>
            </div>
            <div className="truncate font-mono text-slate-400">
              {stream.proof_artifact.payload_url}
            </div>
            <div className="mt-1 rounded bg-slate-900 p-2 font-mono text-[11px] text-emerald-300">
              - Vecchio copy generico{"\n"}+ Nuovo copy ancorato a PAS + Proof
            </div>
          </div>
        ) : (
          <div className="mt-2 text-xs text-slate-500">
            Nessun Proof Artifact generato. Impossibile approvare solo su testo.
          </div>
        )}
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
        <div className="mb-2 text-xs font-semibold text-slate-400">
          Tabella Unit Economics
        </div>
        <table className="w-full text-left text-xs text-slate-300">
          <tbody>
            <tr className="border-b border-slate-800">
              <td className="py-1">AOV</td>
              <td className="py-1 text-right font-mono">€{unitEconomics.aov.toFixed(2)}</td>
            </tr>
            <tr className="border-b border-slate-800">
              <td className="py-1">CAC stimato</td>
              <td className="py-1 text-right font-mono">
                €{unitEconomics.cac_estimate.toFixed(2)}
              </td>
            </tr>
            <tr className="border-b border-slate-800">
              <td className="py-1">Margine lordo</td>
              <td className="py-1 text-right font-mono">{unitEconomics.gross_margin_pct}%</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Margine / CAC</td>
              <td className="py-1 text-right font-mono text-emerald-400">{ratio}x</td>
            </tr>
          </tbody>
        </table>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-300">
        <input
          type="checkbox"
          data-testid="human-approval-checkbox"
          checked={humanChecked}
          onChange={(e) => setHumanChecked(e.target.checked)}
        />
        Confermo revisione umana (Spot Sampling)
      </label>

      <button
        type="button"
        data-testid="approve-stream-btn"
        disabled={!canApprove}
        onClick={() => void handleApprove()}
        className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
      >
        {stream?.status === "approved" ? "Stream Approvato" : "Approva Proof Artifact"}
      </button>
    </aside>
  );
}
