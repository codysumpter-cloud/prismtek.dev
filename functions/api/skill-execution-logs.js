import { json } from "../lib/legacy-origin.js";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const deploymentMode = context.env?.DEPLOYMENT_MODE || 'local';
  let bmoStackPath = context.env?.BMO_STACK_PATH || '/Users/prismtek/bmo-stack';

  if (deploymentMode === 'production') {
    // Use fixtures in deployed mode
    bmoStackPath = join(__dirname, '..', 'fixtures', 'bmo-stack');
  }

  const skillsIndexPath = join(bmoStackPath, "skills", "index.json");
  const skillsMemoryPath = join(bmoStackPath, "skills", "memory.json");

  try {
    // Try to read the skills index to see what skills are installed
    const indexData = await readFile(skillsIndexPath, "utf8");
    const skillsIndex = JSON.parse(indexData);

    // We don't have actual execution logs, so we will return an empty array for logs
    // and note that this is a fallback/mock.
    return json(
      {
        ok: true,
        data: {
          logs: [], // No actual logs available
          availableSkills: skillsIndex.skills || [],
          note: "Skill execution logs are not implemented. This endpoint shows the list of available skills from the skills index."
        },
        provenance: {
          source: "filesystem",
          sourceLabel: deploymentMode === 'production' 
            ? "BMO Stack Skills Index (fixtures - fallback - no execution logs)" 
            : "BMO Stack Skills Index (fallback - no execution logs)",
          lastUpdated: checkedAt,
          fetchStatus: "success",
          fallback: true, // Because we are not providing real execution logs
          sourcePath: skillsIndexPath,
          environment: deploymentMode
        }
      },
      200
    );
  } catch (error) {
    // If we can't read the index, try the memory file as a last resort
    try {
      const memoryData = await readFile(skillsMemoryPath, "utf8");
      const skillsMemory = JSON.parse(memoryData);
      return json(
        {
          ok: true,
          data: {
            logs: [],
            availableSkills: skillsMemory || [],
            note: "Skill execution logs are not implemented. Fallback to skills memory file."
          },
          provenance: {
            source: "filesystem",
            sourceLabel: deploymentMode === 'production' 
              ? "BMO Stack Skills Memory (fixtures - fallback - no execution logs)" 
              : "BMO Stack Skills Memory (fallback - no execution logs)",
            lastUpdated: checkedAt,
            fetchStatus: "success",
            fallback: true,
            sourcePath: skillsMemoryPath,
            environment: deploymentMode
          }
        },
        200
      );
    } catch (memoryError) {
      return json(
        {
          ok: false,
          error: "Skill data not available",
          provenance: {
            source: "none",
            sourceLabel: "No skill data found",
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