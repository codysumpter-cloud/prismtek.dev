import { json } from "../lib/legacy-origin.js";
import { stat, readFile } from "node:fs/promises";
import { join } from "node:path";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const deploymentMode = context.env?.DEPLOYMENT_MODE || 'local';
  let bmoStackPath = context.env?.BMO_STACK_PATH || '/Users/prismtek/bmo-stack';

  if (deploymentMode === 'production') {
    // Use fixtures in deployed mode
    bmoStackPath = join(__dirname, '..', 'fixtures', 'bmo-stack');
  }

  const heartbeatStatePath = join(bmoStackPath, "memory", "heartbeat-state.json");
  const heartbeatMdPath = join(bmoStackPath, "HEARTBEAT.md");

  try {
    // Check if the heartbeat state file exists
    const stateStat = await stat(heartbeatStatePath);
    const data = await readFile(heartbeatStatePath, "utf8");
    let heartbeats = [];
    let source = "heartbeat-state.json";
    let lastUpdated = stateStat.mtime.toISOString();

    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        heartbeats = parsed;
      } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.heartbeats)) {
        heartbeats = parsed.heartbeats;
      }
    } catch (parseError) {
      // If JSON parsing fails, fall back to reading the HEARTBEAT.md as text
      source = "HEARTBEAT.md";
      const mdData = await readFile(heartbeatMdPath, "utf8");
      heartbeats = [{ raw: mdData }];
      lastUpdated = (await stat(heartbeatMdPath)).mtime.toISOString();
    }

    return json(
      {
        ok: true,
        data: {
          heartbeats,
          count: heartbeats.length
        },
        provenance: {
          source: "filesystem",
          sourceLabel: deploymentMode === 'production' 
            ? "BMO Stack Heartbeat State (fixtures)" 
            : "BMO Stack Heartbeat State",
          lastUpdated,
          fetchStatus: "success",
          fallback: false,
          sourcePath: heartbeatStatePath,
          environment: deploymentMode
        }
      },
      200
    );
  } catch (error) {
    // If the state file doesn't exist, try to read the HEARTBEAT.md as a fallback
    try {
      const mdData = await readFile(heartbeatMdPath, "utf8");
      const mdStat = await stat(heartbeatMdPath);
      return json(
        {
          ok: true,
          data: {
            heartbeats: [{ raw: mdData }],
            count: 1
          },
          provenance: {
            source: "filesystem",
            sourceLabel: deploymentMode === 'production' 
              ? "BMO Stack Heartbeat Checklist (fixtures fallback)" 
              : "BMO Stack Heartbeat Checklist (fallback)",
            lastUpdated: mdStat.mtime.toISOString(),
            fetchStatus: "success",
            fallback: true,
            sourcePath: heartbeatMdPath,
            environment: deploymentMode
          }
        },
        200
      );
    } catch (mdError) {
      return json(
        {
          ok: false,
          error: "Heartbeat data not available",
          provenance: {
            source: "none",
            sourceLabel: "No heartbeat data found",
            lastUpdated: checkedAt,
            fetchStatus: "error",
            fallback: true,
            sourcePath: null,
            environment: deploymentMode
          }
        },
        404
      );
    }
  }
}