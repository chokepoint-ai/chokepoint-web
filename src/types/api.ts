export type Stage = "acquisition" | "activation" | "conversion" | "retention";

export type BusinessStage = "idea" | "mvp" | "scaling";

export type StreamStatus = "draft" | "awaiting_proof" | "approved";

export type ProofType = "diff" | "html_preview" | "financial_table";

export type ProviderName =
  | "openrouter"
  | "openai"
  | "anthropic"
  | "custom_openai"
  | "custom_anthropic";

export type KeyStatus = "valid" | "invalid" | "quota_exceeded" | "unverified";

export interface FunnelStages {
  acquisition: string;
  activation: string;
  conversion: string;
  retention: string;
}

export interface UnitEconomics {
  aov: number;
  cac_estimate: number;
  gross_margin_pct: number;
}

export interface BusinessContext {
  id: string;
  user_id: string;
  stage: BusinessStage;
  funnel_stages: FunnelStages;
  active_bottleneck: Stage;
  unit_economics: UnitEconomics;
  created_at?: string;
}

export interface ProofArtifact {
  type: ProofType;
  payload_url: string;
  blind_test_passed: boolean | null;
}

export interface ExecutionStream {
  id: string;
  user_id: string;
  method_playbook_id: string;
  playbook_version: string;
  target_stage: Stage;
  status: StreamStatus;
  proof_artifact: ProofArtifact | null;
  created_at: string;
}

export interface PlaybookStep {
  order: number;
  title: string;
  instruction: string;
  strategic_rationale: string;
}

export interface Playbook {
  id: string;
  name: string;
  version: string;
  target_stage: Stage;
  steps: PlaybookStep[];
}

export interface ProviderModels {
  reasoning: string;
  light: string;
  blind_test: string;
}

export interface LlmSettingsRequest {
  provider: ProviderName;
  base_url?: string | null;
  models: ProviderModels;
  credential: string;
}

export interface ProviderConfigPublic {
  provider: ProviderName;
  base_url: string | null;
  models: ProviderModels;
  key_last4: string;
  key_status: KeyStatus;
  updated_at: string;
}
