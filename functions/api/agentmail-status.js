import { json } from "../lib/legacy-origin.js";
import { readAgentMailStatus } from "../lib/agentmail.js";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const status = await readAgentMailStatus(context.env);
  return json(
    {
      ok: true,
      checkedAt,
      ...status
    },
    status.healthy ? 200 : 503
  );
}
