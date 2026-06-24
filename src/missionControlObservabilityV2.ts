export type ProvenanceMode = "live" | "fallback" | "mock" | "unavailable" | "partial";

export type Provenance = {
  source: string;
  sourceLabel: string;
  lastUpdated: string;
  fetchStatus: "success" | "error";
  fallback: boolean;
  sourcePath: string | null;
  environment: string;
  mode: ProvenanceMode;
  note?: string;
};

export type ProvenanceEnvelope<T> = {
  ok: boolean;
  data: T | null;
  provenance: Provenance;
  error?: string | null;
};

export type AgentHeartbeat = {
  id: string;
  label: string;
  status: "healthy" | "warn" | "offline" | string;
  lastSeen: string;
};

export type AgentHeartbeatsData = {
  heartbeats: AgentHeartbeat[];
  count: number;
};

export type CouncilRegistryMember = {
  id: string;
  name: string;
  role: string;
  job?: string;
  department?: string;
  authority?: string;
  profile?: string;
  status: "active" | "ready" | "watch" | "idle" | string;
  currentAssignment?: string;
  focus?: string[];
  spawnable?: boolean;
  spawnSurface?: string;
  spawnProfile?: string;
  hostImpact?: string;
  throughputNote?: string;
  spawnStrategy?: string;
  evidenceBoundary?: string;
  lastHeartbeatAt?: string;
  lastSeen?: string;
  lastUpdated: string;
};

export type CouncilWorkerMetadata = {
  id: string;
  label: string;
  surface: string;
  profile: string;
  status: string;
  note?: string;
};

export type CouncilSpawnPolicy = {
  primaryHostSeats: string[];
  workerDefaultSurface: string;
  localConcurrencyGuardrail: string;
  verifierPolicy: string;
  heavyWorkPolicy: string;
  preferredExpensiveSurfaces: string[];
  note: string;
};

export type CouncilRegistryData = {
  council: CouncilRegistryMember[];
  workers?: CouncilWorkerMetadata[];
  spawnPolicy?: CouncilSpawnPolicy;
  count: number;
};

export type OllamaModel = {
  name: string;
  size?: number | null;
  modifiedAt?: string | null;
};

export type OllamaModelsData = {
  models: OllamaModel[];
  note: string;
};

export type SkillCatalogEntry = {
  id: string;
  title: string;
  summary: string;
  status?: string | null;
  executedAt?: string | null;
};

export type SkillCatalogData = {
  skills: SkillCatalogEntry[];
  count: number;
  mode: string;
  note: string;
};

export function createUnavailableEnvelope<T>(
  sourceLabel: string,
  sourcePath: string,
  note: string
): ProvenanceEnvelope<T> {
  return {
    ok: false,
    data: null,
    error: note,
    provenance: {
      source: "none",
      sourceLabel,
      lastUpdated: new Date().toISOString(),
      fetchStatus: "error",
      fallback: true,
      sourcePath,
      environment: "browser",
      mode: "unavailable",
      note
    }
  };
}

export function formatFileSize(size?: number | null) {
  if (!size || size <= 0) {
    return "unknown size";
  }

  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}
