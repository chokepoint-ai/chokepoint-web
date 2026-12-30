"use client";

import React, { useEffect, useState } from "react";
import { AuthPanel } from "@/components/AuthPanel";
import { BottleneckMapper } from "@/components/BottleneckMapper";
import { LlmSettingsModal } from "@/components/LlmSettingsModal";
import { ProfileMemoryPanel } from "@/components/ProfileMemoryPanel";
import { ProofInspector } from "@/components/ProofInspector";
import { StreamWorkspace } from "@/components/StreamWorkspace";
import { UsageForecastPanel } from "@/components/UsageForecastPanel";
import { getApiBaseUrl } from "@/lib/config";
import type {
  BusinessContext,
  ExecutionStream,
  LlmSettingsRequest,
  Playbook,
  ProviderConfigPublic,
  Stage,
  UnitEconomics,
  UsageForecastResponse,
  UsageSummaryResponse,
} from "@/types/api";

const API_BASE = getApiBaseUrl();
const DEV_USER_ID = "local-dev-user";

const DEMO_USAGE_SUMMARY: UsageSummaryResponse = {
  tenant_id: DEV_USER_ID,
  month: "2026-12",
  pricing_version: "2026-12-30.v3",
  disclaimer:
    "Stima indicativa basata sui prezzi di listino pubblici; il conto reale è quello del tuo provider BYOK.",
  current_month: {
    calls: 12,
    errors: 0,
    input_tokens: 150000,
    output_tokens: 30000,
    estimated_cost_usd: 1.25,
    cost_status: "estimated",
  },
  by_provider_model: [
    {
      provider: "openai",
      model: "gpt-4o-mini",
      calls: 10,
      errors: 0,
      input_tokens: 100000,
      output_tokens: 20000,
      estimated_cost_usd: 0.45,
      cost_status: "estimated",
    },
  ],
  monthly_history: [],
};

const DEMO_USAGE_FORECAST: UsageForecastResponse = {
  tenant_id: DEV_USER_ID,
  month: "2026-12",
  status: "ok",
  status_label: "stima attiva",
  warning: null,
  disclaimer:
    "Stima indicativa basata sui prezzi di listino pubblici; il conto reale è quello del tuo provider BYOK.",
  linear_pace_projection: 2.4,
  interval: { low: 2.1, expected: 2.5, high: 2.9 },
  end_of_current_month: { low: 2.1, expected: 2.5, high: 2.9 },
  end_of_next_month: { low: 2.3, expected: 2.8, high: 3.4 },
};

const DEFAULT_CONTEXT: BusinessContext = {
  id: "ctx-local-1",
  user_id: DEV_USER_ID,
  stage: "mvp",
  funnel_stages: {
    acquisition: "SEO & Content",
    activation: "Lead magnet",
    conversion: "Landing page",
    retention: "Email onboarding",
  },
  active_bottleneck: "conversion",
  unit_economics: { aov: 120, cac_estimate: 30, gross_margin_pct: 75 },
};

export default function HomePage() {
  const [context, setContext] = useState<BusinessContext>(DEFAULT_CONTEXT);
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [streams, setStreams] = useState<ExecutionStream[]>([]);
  const [selectedStreamId, setSelectedStreamId] = useState<string | null>(null);
  const [byokConfig, setByokConfig] = useState<ProviderConfigPublic | null>(null);
  const [byokOpen, setByokOpen] = useState<boolean>(false);
  const [savingCtx, setSavingCtx] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [usageSummary, setUsageSummary] = useState<UsageSummaryResponse | null>(null);
  const [usageForecast, setUsageForecast] = useState<UsageForecastResponse | null>(null);

  useEffect(() => {
    void fetch(`${API_BASE}/api/v1/playbooks`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Playbook[]) => setPlaybooks(data))
      .catch(() => setPlaybooks([]));
    void fetch(`${API_BASE}/api/usage/summary`, {
      headers: { "X-User-Id": DEV_USER_ID },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UsageSummaryResponse | null) => setUsageSummary(data))
      .catch(() => setUsageSummary(DEMO_USAGE_SUMMARY));
    void fetch(`${API_BASE}/api/usage/forecast`, {
      headers: { "X-User-Id": DEV_USER_ID },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UsageForecastResponse | null) => setUsageForecast(data))
      .catch(() => setUsageForecast(DEMO_USAGE_FORECAST));
  }, []);

  async function handleSaveContext() {
    setSavingCtx(true);
    setStreamError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/context`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": DEV_USER_ID,
        },
        body: JSON.stringify(context),
      });
      if (res.ok) {
        const saved = (await res.json()) as BusinessContext;
        setContext(saved);
      }
    } finally {
      setSavingCtx(false);
    }
  }

  async function handleSaveByok(payload: LlmSettingsRequest) {
    const res = await fetch(`${API_BASE}/api/v1/settings/llm`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": DEV_USER_ID,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = (await res.json()) as { detail?: string };
      throw new Error(errBody.detail ?? "Verifica credenziale BYOK fallita");
    }
    const saved = (await res.json()) as ProviderConfigPublic;
    setByokConfig(saved);
  }

  async function handleRevokeByok() {
    await fetch(`${API_BASE}/api/v1/settings/llm`, {
      method: "DELETE",
      headers: { "X-User-Id": DEV_USER_ID },
    });
    setByokConfig(null);
  }

  async function handleCreateStream(payload: {
    id: string;
    method_playbook_id: string;
    target_stage: Stage;
    prompt: string;
  }) {
    setStreamError(null);
    const res = await fetch(`${API_BASE}/api/v1/streams`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": DEV_USER_ID,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = (await res.json()) as { detail?: string };
      setStreamError(errBody.detail ?? "Richiesta bloccata dal guardrail backend");
      return;
    }
    const created = (await res.json()) as ExecutionStream;
    setStreams((prev) => [...prev, created]);
    setSelectedStreamId(created.id);
  }

  async function handleGenerateProof(streamId: string) {
    setStreamError(null);
    const res = await fetch(`${API_BASE}/api/v1/streams/${streamId}/advance`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": DEV_USER_ID,
      },
      body: JSON.stringify({ target_status: "awaiting_proof" }),
    });
    if (!res.ok) {
      const errBody = (await res.json()) as { detail?: string };
      setStreamError(errBody.detail ?? "Errore generazione Proof Artifact");
      return;
    }
    const updated = (await res.json()) as ExecutionStream;
    setStreams((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  async function handleApproveStream(streamId: string) {
    setStreamError(null);
    const res = await fetch(`${API_BASE}/api/v1/streams/${streamId}/advance`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": DEV_USER_ID,
      },
      body: JSON.stringify({ target_status: "approved", human_approved: true }),
    });
    if (!res.ok) {
      const errBody = (await res.json()) as { detail?: string };
      setStreamError(errBody.detail ?? "Approvazione bloccata");
      return;
    }
    const updated = (await res.json()) as ExecutionStream;
    setStreams((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  const selectedStream =
    streams.find((s) => s.id === selectedStreamId) ?? streams[0] ?? null;

  const byokSummary = byokConfig
    ? `${byokConfig.provider} (****${byokConfig.key_last4}, ${byokConfig.key_status})`
    : "non configurata";

  return (
    <div className="min-h-screen bg-slate-950 p-4 text-slate-100">
      <header className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-50">
            ChokePoint AI
          </h1>
          <p className="text-xs text-slate-400">
            Smetti di costruire la cosa sbagliata 10 volte più velocemente.
          </p>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
          Bottleneck attivo:{" "}
          <strong className="text-amber-400">{context.active_bottleneck}</strong>
        </span>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <BottleneckMapper
            context={context}
            onChangeBottleneck={(stage: Stage) =>
              setContext((prev) => ({ ...prev, active_bottleneck: stage }))
            }
            onChangeUnitEconomics={(ue: UnitEconomics) =>
              setContext((prev) => ({ ...prev, unit_economics: ue }))
            }
            onSaveContext={() => void handleSaveContext()}
            onOpenLlmSettings={() => setByokOpen(true)}
            byokSummary={byokSummary}
            saving={savingCtx}
          />
        </div>

        <div className="lg:col-span-5">
          <StreamWorkspace
            activeBottleneck={context.active_bottleneck}
            playbooks={playbooks}
            streams={streams}
            selectedStreamId={selectedStreamId}
            errorMsg={streamError}
            onSelectStream={setSelectedStreamId}
            onCreateStream={handleCreateStream}
            onGenerateProof={handleGenerateProof}
          />
        </div>

        <div className="lg:col-span-4">
          <ProofInspector
            stream={selectedStream}
            unitEconomics={context.unit_economics}
            onApproveStream={handleApproveStream}
          />
        </div>
      </div>

      <LlmSettingsModal
        open={byokOpen}
        currentConfig={byokConfig}
        onClose={() => setByokOpen(false)}
        onSave={handleSaveByok}
        onRevoke={handleRevokeByok}
      />

      <UsageForecastPanel summary={usageSummary} forecast={usageForecast} />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AuthPanel />
        <ProfileMemoryPanel />
      </div>
    </div>
  );
}
