import { useEffect } from "react";

// Re-exported types from the original liveShared.ts (as we recall)
export type ChatroomMessage = {
  id: string;
  room: string;
  author: string;
  message: string;
  createdAt: string;
};

export type ContinuitySnapshot = {
  id: string;
  timestamp: string;
  note: string;
};

export type RuntimeStatus = {
  host: string;
  os: string;
  node: string;
  model: string;
  default_model: string;
  shell: string;
  channel: string;
  capabilities: string[];
  thinking: string;
};

export type SessionPayload = {
  user: string;
  timezone: string;
};

export type ScoreEntry = {
  rank: number;
  score: number;
  player: string;
};

// New types for Mission Control provenance data
export type Provenance = {
  source: string;
  sourceLabel: string;
  lastUpdated: string;
  fetchStatus: "success" | "error";
  fallback: boolean;
  sourcePath?: string | null;
  environment?: string; // e.g., 'local', 'production'
};

export type AgentHeartbeat = {
  // We don't know the exact structure of heartbeat data, so we'll keep it flexible
  [key: string]: any;
};

export type OllamaModel = {
  name: string;
  modified_at?: string;
  size?: number;
  digest?: string;
  details?: Record<string, any>;
};

export type OllamaUsageData = {
  models: OllamaModel[];
  note: string;
};

export type SkillExecutionLog = {
  // Placeholder for skill execution logs - currently not implemented
  [key: string]: any;
};

export type CouncilMember = {
  id: string;
  name: string;
  file: string;
  lastUpdated: string;
};

export type CouncilRegistryData = {
  council: CouncilMember[];
  count: number;
};

export const PIXEL_STORAGE_KEY = "prismtek-pixel-studio-v1";

// Utility functions
export function formatDate(dateString: string): string {
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" };
  return new Date(dateString).toLocaleString(undefined, options);
}

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

// Original fetchJson (kept for compatibility)
export async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

// New function to fetch JSON with provenance
export async function fetchJsonWithProvenance<T>(url: string, init?: RequestInit): Promise<{ data: T | null; provenance: Provenance; error: string | null }> {
  const checkedAt = new Date().toISOString();
  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        ...(init?.headers || {})
      },
      ...init
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    return {
      data,
      provenance: {
        source: "api",
        sourceLabel: `Endpoint: ${url}`,
        lastUpdated: checkedAt,
        fetchStatus: "success",
        fallback: false,
        sourcePath: url
      },
      error: null
    };
  } catch (err) {
    return {
      data: null,
      provenance: {
        source: "none",
        sourceLabel: `Failed to fetch from ${url}`,
        lastUpdated: checkedAt,
        fetchStatus: "error",
        fallback: true,
        sourcePath: null
      },
      error: err instanceof Error ? err.message : "Unknown error"
    };
  }
}