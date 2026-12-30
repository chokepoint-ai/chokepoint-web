"use client";

import React from "react";
import type { UsageForecastResponse, UsageSummaryResponse } from "@/types/api";

interface UsageForecastPanelProps {
  summary: UsageSummaryResponse | null;
  forecast: UsageForecastResponse | null;
  isDemoData?: boolean;
}

function formatCost(cost: number | null, status: "estimated" | "unknown"): string {
  if (status === "unknown" || cost === null) {
    return "non stimato";
  }
  return `$${cost.toFixed(4)}`;
}

export function UsageForecastPanel({
  summary,
  forecast,
  isDemoData,
}: UsageForecastPanelProps) {
  if (!summary && !forecast) {
    return null;
  }

  const showDemoBadge =
    isDemoData ??
    (summary?.tenant_id === "local-dev-user" ||
      forecast?.tenant_id === "local-dev-user");

  return (
    <section
      data-testid="usage-forecast-section"
      className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-violet-400">
              Consumo BYOK, Costo Stimato & Previsione
            </h2>
            {showDemoBadge && (
              <span
                data-testid="demo-data-badge"
                className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300"
              >
                Dati dimostrativi
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400" data-testid="usage-byok-disclaimer">
            {forecast?.disclaimer ??
              summary?.disclaimer ??
              "Stima indicativa: il conto reale è quello del tuo provider BYOK."}
          </p>
        </div>
        {forecast && (
          <span
            data-testid="forecast-status-badge"
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              forecast.status === "ok"
                ? "bg-violet-500/20 text-violet-300"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            {forecast.status_label}
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Mese corrente */}
        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <div className="text-xs font-semibold text-slate-400">
            Mese corrente ({summary?.month ?? "-"})
          </div>
          {summary ? (
            <div className="mt-2 flex flex-col gap-1 text-xs text-slate-200">
              <div>
                Token:{" "}
                <span className="font-mono">
                  {summary.current_month.input_tokens.toLocaleString()} in /{" "}
                  {summary.current_month.output_tokens.toLocaleString()} out
                </span>
              </div>
              <div data-testid="current-month-cost">
                Costo stimato:{" "}
                <span className="font-mono text-violet-300">
                  {formatCost(
                    summary.current_month.estimated_cost_usd,
                    summary.current_month.cost_status
                  )}
                </span>
              </div>
              <div className="mt-2 border-t border-slate-800 pt-2">
                {summary.by_provider_model.map((pm) => (
                  <div
                    key={`${pm.provider}:${pm.model}`}
                    className="flex justify-between text-[11px] text-slate-400"
                  >
                    <span>
                      {pm.provider}/{pm.model}
                    </span>
                    <span className="font-mono">
                      {formatCost(pm.estimated_cost_usd, pm.cost_status)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-500">Nessun dato disponibile.</div>
          )}
        </div>

        {/* Previsione fine mese corrente */}
        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <div className="text-xs font-semibold text-slate-400">
            Stima Fine Mese Corrente
          </div>
          {!forecast ? (
            <div className="mt-2 text-xs text-slate-400" data-testid="forecast-unavailable-msg">
              Previsione non disponibile.
            </div>
          ) : forecast.status === "ok" && forecast.end_of_current_month ? (
            <div className="mt-2 flex flex-col gap-1 text-xs text-slate-200" data-testid="forecast-current-interval">
              <div>Basso: ${forecast.end_of_current_month.low.toFixed(2)}</div>
              <div className="font-semibold text-violet-300">
                Atteso: ${forecast.end_of_current_month.expected.toFixed(2)}
              </div>
              <div>Alto: ${forecast.end_of_current_month.high.toFixed(2)}</div>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-1 text-xs text-amber-300" data-testid="forecast-insufficient-msg">
              <div>{forecast.warning ?? "Storico insufficiente."}</div>
              {forecast.linear_pace_projection !== null &&
                forecast.linear_pace_projection !== undefined && (
                  <div className="font-mono text-slate-300">
                    Proiezione ritmo lineare: ${forecast.linear_pace_projection.toFixed(2)}
                  </div>
                )}
            </div>
          )}
        </div>

        {/* Previsione fine mese prossimo */}
        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <div className="text-xs font-semibold text-slate-400">
            Stima Fine Mese Prossimo
          </div>
          {!forecast ? (
            <div className="mt-2 text-xs text-slate-400">
              Previsione non disponibile.
            </div>
          ) : forecast.status === "ok" && forecast.end_of_next_month ? (
            <div className="mt-2 flex flex-col gap-1 text-xs text-slate-200" data-testid="forecast-next-interval">
              <div>Basso: ${forecast.end_of_next_month.low.toFixed(2)}</div>
              <div className="font-semibold text-violet-300">
                Atteso: ${forecast.end_of_next_month.expected.toFixed(2)}
              </div>
              <div>Alto: ${forecast.end_of_next_month.high.toFixed(2)}</div>
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-500">
              Intervallo disponibile con almeno 3 mesi di storico e 7 giorni nel mese.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
