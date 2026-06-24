export type MissionControlIssueSummary = {
  issueId: string;
  title: string;
  status: "backlog" | "todo" | "in-progress" | "in-review" | "blocked" | "done" | "cancelled";
  priority: "low" | "medium" | "high" | "critical";
  ownerLabel: string;
  approvalState: "not-required" | "required" | "approved" | "rejected";
  accessClassification: "full-analysis" | "partial-access" | "transcript-based" | "visual-only-fallback" | "metadata-only" | "inaccessible";
  updatedAt: string;
};

export type MissionControlHeartbeatRun = {
  heartbeatRunId: string;
  issueId: string;
  trigger: "schedule" | "assignment" | "comment" | "mention" | "manual-invoke" | "approval-resolved";
  status: "queued" | "running" | "blocked" | "completed" | "cancelled" | "failed";
  workerProfile?: string;
  updatedAt: string;
};

export type MissionControlApprovalQueueItem = {
  approvalId: string;
  title: string;
  state: "required" | "approved" | "rejected";
  requestedBy: string;
  updatedAt: string;
};

export type MissionControlBudgetSummary = {
  scopeId: string;
  label: string;
  spent: number;
  budget: number;
  status: "healthy" | "warning" | "hard-stop";
};

export type MissionControlActivityEvent = {
  eventId: string;
  actor: string;
  tone: "secondary" | "warn" | "muted";
  title: string;
  detail: string;
  at: string;
};
