"use client";

import React, { useState } from "react";
import type { ExecutionStream, Playbook, Stage } from "@/types/api";

interface StreamWorkspaceProps {
  activeBottleneck: Stage;
  playbooks: Playbook[];
  streams: ExecutionStream[];
  selectedStreamId: string | null;
  errorMsg: string | null;
  onSelectStream: (id: string) => void;
  onCreateStream: (payload: {
    id: string;
    method_playbook_id: string;
    target_stage: Stage;
    prompt: string;
  }) => Promise<void>;
  onGenerateProof: (streamId: string) => Promise<void>;
}

export function StreamWorkspace({
  activeBottleneck,
  playbooks,
  streams,
  selectedStreamId,
  errorMsg,
  onSelectStream,
  onCreateStream,
  onGenerateProof,
}: StreamWorkspaceProps) {
  const [targetStage, setTargetStage] = useState<Stage>(activeBottleneck);
  const [playbookId, setPlaybookId] = useState<string>(
    playbooks[0]?.id ?? "landing-page-pas"
  );
  const [prompt, setPrompt] = useState<string>(
    "Migliora headline e CTA della landing page"
  );
  const [busy, setBusy] = useState<boolean>(false);

  const activeCount = streams.filter((s) => s.status !== "approved").length;
  const selectedStream = streams.find((s) => s.id === selectedStreamId) ?? streams[0] ?? null;
  const activePlaybook =
    playbooks.find((p) => p.id === (selectedStream?.method_playbook_id ?? playbookId)) ??
    playbooks[0] ??
    null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateStream({
        id: `stream-${Date.now()}`,
        method_playbook_id: playbookId,
        target_stage: targetStage,
        prompt,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-400">
          Stream Orchestrator
        </h2>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300" data-testid="active-streams-count">
          {activeCount} / 3 attivi
        </span>
      </div>

      <div className="flex gap-2 border-b border-slate-800 pb-2">
        {streams.slice(0, 3).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectStream(s.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              selectedStream?.id === s.id
                ? "bg-sky-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            {s.method_playbook_id} ({s.status})
          </button>
        ))}
        {streams.length === 0 && (
          <span className="text-xs text-slate-500">Nessuno stream attivo.</span>
        )}
      </div>

      <form onSubmit={handleCreate} className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Fase target
            <select
              data-testid="stream-stage-select"
              value={targetStage}
              onChange={(e) => setTargetStage(e.target.value as Stage)}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
            >
              <option value="acquisition">acquisition</option>
              <option value="activation">activation</option>
              <option value="conversion">conversion</option>
              <option value="retention">retention</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Playbook Validato
            <select
              data-testid="stream-playbook-select"
              value={playbookId}
              onChange={(e) => setPlaybookId(e.target.value)}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
            >
              {playbooks.map((pb) => (
                <option key={pb.id} value={pb.id}>
                  {pb.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Richiesta operativa
          <input
            type="text"
            data-testid="stream-prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
          />
        </label>

        <button
          type="submit"
          data-testid="create-stream-btn"
          disabled={busy || activeCount >= 3}
          className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
        >
          {activeCount >= 3 ? "Limite 3 Stream Raggiunto" : "Avvia ExecutionStream"}
        </button>
      </form>

      {errorMsg && (
        <div
          data-testid="stream-error-banner"
          className="rounded-lg border border-red-800 bg-red-950/60 p-2.5 text-xs text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {activePlaybook && activePlaybook.steps[0] && (
        <div
          data-testid="skill-up-card"
          className="rounded-lg border border-emerald-800/60 bg-emerald-950/20 p-3"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Skill-Up — Strategic Rationale ({activePlaybook.version})
          </div>
          <div className="mt-1 text-sm font-medium text-slate-100">
            {activePlaybook.steps[0].title}
          </div>
          <p className="mt-1 text-xs text-slate-300">
            {activePlaybook.steps[0].strategic_rationale}
          </p>
        </div>
      )}

      {selectedStream && selectedStream.status === "draft" && (
        <button
          type="button"
          data-testid="generate-proof-btn"
          onClick={() => void onGenerateProof(selectedStream.id)}
          className="rounded-lg border border-sky-500 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
        >
          Genera Proof Artifact (draft → awaiting_proof)
        </button>
      )}
    </main>
  );
}
