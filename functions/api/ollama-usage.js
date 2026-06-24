import { json } from "../lib/legacy-origin.js";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const deploymentMode = context.env?.DEPLOYMENT_MODE || 'local';
  // In a Cloudflare Worker, we cannot access localhost:11434 on the user's machine.
  // We rely on the user setting an environment variable OLLAMA_HOST to a publicly accessible URL
  // (e.g., via a tunnel) if they want this endpoint to work.
  // In production mode, we will use a fixture if OLLAMA_HOST is not set or if we are in production and cannot reach the host.
  const ollamaHost = context.env?.OLLAMA_HOST || "http://localhost:11434";
  const apiUrl = `${ollamaHost}/api/tags`;

  // If we are in production mode and we don't have a valid OLLAMA_HOST (or it's localhost), we use a fixture.
  if (deploymentMode === 'production' && (!ollamaHost || ollamaHost.includes('localhost') || ollamaHost.includes('127.0.0.1'))) {
    // Return fixture data for production
    return json(
      {
        ok: true,
        data: {
          models: [
            {
              name: "llama3:8b",
              modified_at: "2026-03-30T12:00:00Z",
              size: 4700000000,
              digest: "sha256:exampledigest123",
              details: {
                parent_model: "",
                format: "gguf",
                family: "llama",
                families: ["llama"],
                parameter_size: "8B",
                quantization_level: "Q4_0"
              }
            }
          ],
          note: "Token usage metrics are not available from the Ollama API. This endpoint shows the list of available models. In production, this is fixture data."
        },
        provenance: {
          source: "fixture",
          sourceLabel: "Ollama Model List (production fixture)",
          lastUpdated: checkedAt,
          fetchStatus: "success",
          fallback: true, // Because we are using fixture data in production
          sourcePath: "/fixtures/ollama-models.json",
          environment: deploymentMode
        }
      },
      200
    );
  }

  try {
    const response = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`Ollama API responded with status: ${response.status}`);
    }

    const data = await response.json();

    // Ollama's /api/tags returns { models: [ { name, modified_at, size, ... } ] }
    // It does not provide token usage statistics.
    // We are transparent about what we can and cannot provide.
    return json(
      {
        ok: true,
        data: {
          // We return the model list as the available data
          models: data.models || [],
          note: "Token usage metrics are not available from the Ollama API. This endpoint shows the list of available models."
        },
        provenance: {
          source: "ollama-api",
          sourceLabel: "Ollama Model List",
          lastUpdated: checkedAt,
          fetchStatus: "success",
          fallback: false,
          sourcePath: apiUrl,
          environment: deploymentMode
        }
      },
      200
    );
  } catch (error) {
    // If we cannot reach the Ollama host, we return an error and mark as unavailable.
    // In production, we might want to fall back to fixture, but we already handled that above.
    return json(
      {
        ok: false,
        error: `Could not fetch Ollama data from ${ollamaHost}: ${error.message}`,
        provenance: {
          source: "none",
          sourceLabel: "Ollama API (unavailable)",
          lastUpdated: checkedAt,
          fetchStatus: "error",
          fallback: true,
          sourcePath: null,
          environment: deploymentMode
        }
      },
      503
    );
  }
}