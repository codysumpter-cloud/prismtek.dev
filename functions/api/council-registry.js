import { json } from "../lib/legacy-origin.js";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const deploymentMode = context.env?.DEPLOYMENT_MODE || 'local';
  let bmoStackPath = context.env?.BMO_STACK_PATH || '/Users/prismtek/bmo-stack';

  if (deploymentMode === 'production') {
    // Use fixtures in deployed mode
    bmoStackPath = join(__dirname, '..', 'fixtures', 'bmo-stack');
  }

  const councilDir = join(bmoStackPath, "context", "council");

  try {
    const files = await readdir(councilDir);
    // Filter for markdown files and ignore READMEs and playbooks if desired, but we'll take all .md
    const mdFiles = files.filter(file => file.endsWith(".md"));
    const councilMembers = [];

    for (const file of mdFiles) {
      const filePath = join(councilDir, file);
      const fileStat = await stat(filePath);
      // We'll extract the name from the filename (without extension) as a simple approach.
      // In the future, we could parse the frontmatter or first heading.
      const name = file.replace(".md", "");
      councilMembers.push({
        id: name.toLowerCase(),
        name: name,
        file: file,
        lastUpdated: fileStat.mtime.toISOString()
      });
    }

    return json(
      {
        ok: true,
        data: {
          council: councilMembers,
          count: councilMembers.length
        },
        provenance: {
          source: "filesystem",
          sourceLabel: deploymentMode === 'production' 
            ? "BMO Stack Council Registry (fixtures)" 
            : "BMO Stack Council Registry",
          lastUpdated: checkedAt,
          fetchStatus: "success",
          fallback: false,
          sourcePath: councilDir,
          environment: deploymentMode
        }
      },
      200
    );
  } catch (error) {
    return json(
      {
        ok: false,
        error: `Could not read council directory: ${error.message}`,
        provenance: {
          source: "none",
          sourceLabel: "Council registry unavailable",
          lastUpdated: checkedAt,
          fetchStatus: "error",
          fallback: true,
          sourcePath: null,
          environment: deploymentMode
        }
      },
      500
    );
  }
}