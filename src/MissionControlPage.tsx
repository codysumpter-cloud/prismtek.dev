import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import workstationManifest from "./data/workstation-manifest.json";
import {
  fetchJson,
  formatDate,
  type ChatroomMessage,
  type ContinuitySnapshot,
  type RuntimeStatus,
  type SessionPayload,
  type ScoreEntry,
  type AgentHeartbeat,
  type OllamaUsageData,
  type SkillExecutionLog,
  type CouncilRegistryData,
  type Provenance,
  fetchJsonWithProvenance,
  useDocumentTitle
} from "./liveShared";

export default function MissionControlPage() {
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [leaders, setLeaders] = useState<ScoreEntry[]>([]);
  const [lobbyMessages, setLobbyMessages] = useState<ChatroomMessage[]>([]);
  // New state for Mission Control panels with provenance
  const [agentHeartbeats, setAgentHeartbeats] = useState<{ data: AgentHeartbeat[] | null; provenance: Provenance } | null>(null);
  const [ollamaUsage, setOllamaUsage] = useState<{ data: OllamaUsageData | null; provenance: Provenance } | null>(null);
  const [skillLogs, setSkillLogs] = useState<{ data: SkillExecutionLog[] | null; provenance: Provenance } | null>(null);
  const [councilRegistry, setCouncilRegistry] = useState<{ data: CouncilRegistryData | null; provenance: Provenance } | null>(null);
  const [selectedManifestId, setSelectedManifestId] = useState<string>("runbook");
  const [diagnosticOutput, setDiagnosticOutput] = useState<string>("Run a diagnostic to inspect a live site surface.");
  const [diagnosticBusyId, setDiagnosticBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        // Existing fetches
        const [runtime, sessionPayload, leaderboardPayload, chatroomPayload] = await Promise.all([
          fetchJson<RuntimeStatus>("/api/runtime-status"),
          fetchJson<SessionPayload>("/wp-json/prismtek/v1/session"),
          fetchJson<{ entries: ScoreEntry[] }>("/wp-json/prismtek/v1/leaderboards?game=flappy-pixel&window=weekly"),
          fetchJson<{ messages: ChatroomMessage[] }>("/wp-json/prismtek/v1/chatroom?room=lobby&limit=5")
        ]);

        // New fetches for Mission Control panels
        const [heartbeatsResp, ollamaResp, skillsResp, councilResp] = await Promise.all([
          fetchJsonWithProvenance<AgentHeartbeat[]>("/api/agent-heartbeats"),
          fetchJsonWithProvenance<OllamaUsageData>("/api/ollama-usage"),
          fetchJsonWithProvenance<SkillExecutionLog[]>("/api/skill-execution-logs"),
          fetchJsonWithProvenance<CouncilRegistryData>("/api/council-registry")
        ]);

        if (!cancelled) {
          setRuntimeStatus(runtime);
          setSession(sessionPayload);
          setLeaders(leaderboardPayload.entries || []);
          setLobbyMessages(chatroomPayload.messages || []);
          setAgentHeartbeats(heartbeatsResp);
          setOllamaUsage(ollamaResp);
          setSkillLogs(skillsResp);
          setCouncilRegistry(councilResp);
          setError(null);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Mission Control could not load.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // We don't actually run a diagnostic in this example, but we leave the UI for it.
  const runDiagnostic = async (action: string) => {
    setDiagnosticBusyId(action);
    setDiagnosticOutput(`Running ${action}...`);
    try {
      // In a real app, we would call an API or run a function.
      // For now, we simulate.
      await new Promise(resolve => setTimeout(resolve, 1000));
      setDiagnosticOutput(`Diagnostic ${action} completed. (This is a placeholder.)`);
    } catch (err) {
      setDiagnosticOutput(`Diagnostic ${action} failed: ${err}`);
    } finally {
      setDiagnosticBusyId(null);
    }
  };

  // Helper function to determine panel status based on provenance
  const getPanelStatus = (provenance: Provenance | null): string => {
    if (!provenance) return "unavailable";
    if (provenance.fetchStatus === "error") return "unavailable";
    if (provenance.fallback) {
      if (provenance.source === "fixture") return "mock";
      return "fallback";
    }
    return "live";
  };

  // Helper function to get status badge class
  const getStatusBadgeClass = (status: string): string => {
    switch (status) {
      case "live": return "status-live";
      case "fallback": return "status-fallback";
      case "mock": return "status-mock";
      case "unavailable": return "status-unavailable";
      case "partial": return "status-partial";
      default: return "status-unknown";
    }
  };

  // Helper function to get status label
  const getStatusLabel = (status: string): string => {
    switch (status) {
      case "live": return "Live";
      case "fallback": return "Fallback";
      case "mock": return "Mock (Fixture)";
      case "unavailable": return "Unavailable";
      case "partial": return "Partial";
      default: return "Unknown";
    }
  };

  return (
    <div className="mission-control">
      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Mission Control</h2>
            <p className="section-body">
              Monitor the health and status of the BMO stack and related services.
            </p>
          </div>
        </div>
        <div className="diagnostic-actions">
          <button
            onMouseDown={() => runDiagnostic("runtime-status")}
            disabled={diagnosticBusyId === "runtime-status"}
          >
            Runtime Status
          </button>
          <button
            onMouseDown={() => runDiagnostic("session")}
            disabled={diagnosticBusyId === "session"}
          >
            Session
          </button>
          <button
            onMouseDown={() => runDiagnostic("leaderboards")}
            disabled={diagnosticBusyId === "leaderboards"}
          >
            Leaderboards
          </button>
          <button
            onMouseDown={() => runDiagnostic("chatroom")}
            disabled={diagnosticBusyId === "chatroom"}
          >
            Chatroom
          </button>
          {/* New diagnostic buttons for the new panels */}
          <button
            onMouseDown={() => runDiagnostic("agent-heartbeats")}
            disabled={diagnosticBusyId === "agent-heartbeats"}
          >
            Agent Heartbeats
          </button>
          <button
            onMouseDown={() => runDiagnostic("ollama-models")}
            disabled={diagnosticBusyId === "ollama-models"}
          >
            Ollama Models
          </button>
          <button
            onMouseDown={() => runDiagnostic("skill-catalog")}
            disabled={diagnosticBusyId === "skill-catalog"}
          >
            Skill Catalog
          </button>
          <button
            onMouseDown={() => runDiagnostic("council-registry")}
            disabled={diagnosticBusyId === "council-registry"}
          >
            Council Registry
          </button>
        </div>
      </section>

      {error && (
        <section className="panel">
          <div className="game-platform-card-top">
            <div>
              <h2 className="section-title">Error</h2>
            </div>
          </div>
          <p className="chat-error">{error}</p>
        </section>
      )}

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Runtime Status</h2>
            <p className="section-body">
              Current status of the NemoClaw / OpenShell worker.
            </p>
          </div>
        </div>
        {runtimeStatus ? (
          <>
            <div className="diagnostic-console">
              <strong>Host:</strong> {runtimeStatus.host}
            </div>
            <div className="diagnostic-console">
              <strong>OS:</strong> {runtimeStatus.os}
            </div>
            <div className="diagnostic-console">
              <strong>Node:</strong> {runtimeStatus.node}
            </div>
            <div className="diagnostic-console">
              <strong>Model:</strong> {runtimeStatus.model}
            </div>
            <div className="diagnostic-console">
              <strong>Default model:</strong> {runtimeStatus.default_model}
            </div>
            <div className="diagnostic-console">
              <strong>Shell:</strong> {runtimeStatus.shell}
            </div>
            <div className="diagnostic-console">
              <strong>Channel:</strong> {runtimeStatus.channel}
            </div>
            <div className="diagnostic-console">
              <strong>Capabilities:</strong> {runtimeStatus.capabilities.join(", ")}
            </div>
            <div className="diagnostic-console">
              <strong>Thinking:</strong> {runtimeStatus.thinking}
            </div>
          </>
        ) : (
          <p className="chat-error">Failed to load runtime status.</p>
        )}
      </section>

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Session</h2>
            <p className="section-body">
              Information about the current user session.
            </p>
          </div>
        </div>
        {session ? (
          <>
            <div className="diagnostic-console">
              <strong>User:</strong> {session.user}
            </div>
            <div className="diagnostic-console">
              <strong>Timezone:</strong> {session.timezone}
            </div>
          </>
        ) : (
          <p className="chat-error">Failed to load session.</p>
        )}
      </section>

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Leaderboards (Flappy Pixel, Weekly)</h2>
            <p className="section-body">
              Top scores for Flappy Pixel in the weekly window.
            </p>
          </div>
        </div>
        {leaders.length > 0 ? (
          <ol className="leaderboard">
            {leaders.map((entry) => (
              <li key={entry.rank}>
                <span className="rank">#{entry.rank}</span>
                <span className="player">{entry.player}</span>
                <span className="score">{entry.score}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="chat-error">No leaderboard data available.</p>
        )}
      </section>

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Lobby Chat</h2>
            <p className="section-body">
              Recent messages from the #lobby room.
            </p>
          </div>
        </div>
        {lobbyMessages.length > 0 ? (
          <ul className="chatroom">
            {lobbyMessages.map((msg) => (
              <li key={msg.id}>
                <strong>{msg.author}:</strong> {msg.message}
                <span className="timestamp"> ({formatDate(msg.createdAt)})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="chat-error">No chat messages available.</p>
        )}
      </section>

      {/* New section for BMO-stack Mission Control panels with truthful labels and status */}
      <section className="panel mission-control-grid">
        {/* Agent Heartbeats Panel */}
        <div className="mission-control-column">
          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">
                  Agent Heartbeats 
                  <span className={`status-badge ${getStatusBadgeClass(getPanelStatus(agentHeartbeats?.provenance))}`}>
                    {getStatusLabel(getPanelStatus(agentHeartbeats?.provenance))}
                  </span>
                </h2>
                <p className="section-body">
                  {agentHeartbeats?.provenance?.sourceLabel || 'Heartbeat data from BMO stack'}
                </p>
              </div>
            </div>
            {agentHeartbeats ? (
              <>
                <div className="mission-control-provenance">
                  <p>
                    <strong>Source:</strong> {agentHeartbeats.provenance.sourceLabel}
                  </p>
                  <p>
                    <strong>Environment:</strong> {agentHeartbeats.provenance.environment || 'unknown'}
                  </p>
                  <p>
                    <strong>Last updated:</strong> {formatDate(agentHeartbeats.provenance.lastUpdated)}
                  </p>
                  <p>
                    <strong>Fetch status:</strong> {agentHeartbeats.provenance.fetchStatus}
                    {agentHeartbeats.provenance.fallback ? " (fallback)" : ""}
                  </p>
                  {agentHeartbeats.provenance.sourcePath && (
                    <p>
                      <strong>Source path:</strong> {agentHeartbeats.provenance.sourcePath}
                    </p>
                  )}
                </div>
                {agentHeartbeats.data ? (
                  <pre className="diagnostic-console">{JSON.stringify(agentHeartbeats.data, null, 2)}</pre>
                ) : (
                  <p className="chat-error">No heartbeat data available.</p>
                )}
              </>
            ) : (
              <p className="chat-error">Failed to load heartbeat data.</p>
            )}
          </div>
        </div>

        {/* Ollama Models Panel (renamed from Token Usage) */}
        <div className="mission-control-column">
          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">
                  Ollama Models 
                  <span className={`status-badge ${getStatusBadgeClass(getPanelStatus(ollamaUsage?.provenance))}`}>
                    {getStatusLabel(getPanelStatus(ollamaUsage?.provenance))}
                  </span>
                </h2>
                <p className="section-body">
                  {ollamaUsage?.provenance?.sourceLabel || 'Ollama model inventory'}
                  {ollamaUsage?.data?.note && <br />{ollamaUsage.data.note}}
                </p>
              </div>
            </div>
            {ollamaUsage ? (
              <>
                <div className="mission-control-provenance">
                  <p>
                    <strong>Source:</strong> {ollamaUsage.provenance.sourceLabel}
                  </p>
                  <p>
                    <strong>Environment:</strong> {ollamaUsage.provenance.environment || 'unknown'}
                  </p>
                  <p>
                    <strong>Last updated:</strong> {formatDate(ollamaUsage.provenance.lastUpdated)}
                  </p>
                  <p>
                    <strong>Fetch status:</strong> {ollamaUsage.provenance.fetchStatus}
                    {ollamaUsage.provenance.fallback ? " (fallback)" : ""}
                  </p>
                  {ollamaUsage.provenance.sourcePath && (
                    <p>
                      <strong>Source path:</strong> {ollamaUsage.provenance.sourcePath}
                    </p>
                  )}
                </div>
                {ollamaUsage.data ? (
                  <>
                    {ollamaUsage.data.note && <p className="section-body">{ollamaUsage.data.note}</p>}
                    <pre className="diagnostic-console">{JSON.stringify(ollamaUsage.data.models, null, 2)}</pre>
                  )
                : (
                  <p className="chat-error">No Ollama data available.</p>
                )}
              </>
            ) : (
              <p className="chat-error">Failed to load Ollama data.</p>
            )}
          </div>
        </div>

        {/* Skill Catalog Panel (renamed from Execution Logs) */}
        <div className="mission-control-column">
          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">
                  Skill Catalog 
                  <span className={`status-badge ${getStatusBadgeClass(getPanelStatus(skillLogs?.provenance))}`}>
                    {getStatusLabel(getPanelStatus(skillLogs?.provenance))}
                  </span>
                </h2>
                <p className="section-body">
                  {skillLogs?.provenance?.sourceLabel || 'Available skills from BMO stack'}
                  {skillLogs?.data?.note && <br />{skillLogs.data.note}}
                </p>
              </div>
            </div>
            {skillLogs ? (
              <>
                <div className="mission-control-provenance">
                  <p>
                    <strong>Source:</strong> {skillLogs.provenance.sourceLabel}
                  </p>
                  <p>
                    <strong>Environment:</strong> {skillLogs.provenance.environment || 'unknown'}
                  </p>
                  <p>
                    <strong>Last updated:</strong> {formatDate(skillLogs.provenance.lastUpdated)}
                  </p>
                  <p>
                    <strong>Fetch status:</strong> {skillLogs.provenance.fetchStatus}
                    {skillLogs.provenance.fallback ? " (fallback)" : ""}
                  </p>
                  {skillLogs.provenance.sourcePath && (
                    <p>
                      <strong>Source path:</strong> {skillLogs.provenance.sourcePath}
                    </p>
                  )}
                </div>
                {skillLogs.data ? (
                  <>
                    {skillLogs.data.note && <p className="section-body">{skillLogs.data.note}</p>}
                    <pre className="diagnostic-console">{JSON.stringify(skillLogs.data.availableSkills || [], null, 2)}</pre>
                  )
                : (
                  <p className="chat-error">No skill data available.</p>
                )}
              </>
            ) : (
              <p className="chat-error">Failed to load skill data.</p>
            )}
          </div>
        </div>

        {/* Council Registry Panel */}
        <div className="mission-control-column">
          <div className="game-platform-card">
            <div className="game-platform-card-top">
              <div>
                <h2 className="section-title">
                  Council Registry 
                  <span className={`status-badge ${getStatusBadgeClass(getPanelStatus(councilRegistry?.provenance))}`}>
                    {getStatusLabel(getPanelStatus(councilRegistry?.provenance))}
                  </span>
                </h2>
                <p className="section-body">
                  {councilRegistry?.provenance?.sourceLabel || 'Registry of BMO agent council members'}
                </p>
              </div>
            </div>
            {councilRegistry ? (
              <>
                <div className="mission-control-provenance">
                  <p>
                    <strong>Source:</strong> {councilRegistry.provenance.sourceLabel}
                  </p>
                  <p>
                    <strong>Environment:</strong> {councilRegistry.provenance.environment || 'unknown'}
                  </p>
                  <p>
                    <strong>Last updated:</strong> {formatDate(councilRegistry.provenance.lastUpdated)}
                  </p>
                  <p>
                    <strong>Fetch status:</strong> {councilRegistry.provenance.fetchStatus}
                    {councilRegistry.provenance.fallback ? " (fallback)" : ""}
                  </p>
                  {councilRegistry.provenance.sourcePath && (
                    <p>
                      <strong>Source path:</strong> {councilRegistry.provenance.sourcePath}
                    </p>
                  )}
                </div>
                {councilRegistry.data ? (
                  <>
                    <p className="section-body">Found {councilRegistry.data.count} council member(s).</p>
                    <pre className="diagnostic-console">{JSON.stringify(councilRegistry.data.council, null, 2)}</pre>
                  )
                : (
                  <p className="chat-error">No council data available.</p>
                )}
              </>
            ) : (
              <p className="chat-error">Failed to load council data.</p>
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="game-platform-card-top">
          <div>
            <h2 className="section-title">Diagnostic output</h2>
            <p className="section-body">
              Raw JSON output from the selected diagnostic action.
            </p>
          </div>
        </div>
        <pre className="diagnostic-console">{diagnosticOutput}</pre>
      </section>
    </div>
  );
}