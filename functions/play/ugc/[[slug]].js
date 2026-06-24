function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function readSlug(request) {
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  const ugcIndex = parts.indexOf("ugc");
  const slug = ugcIndex >= 0 ? parts[ugcIndex + 1] : parts.at(-1);
  return String(slug || "").replace(/[^a-z0-9-]/gi, "").slice(0, 80);
}

function buildRuntimeHtml(slug) {
  const safeSlug = escapeHtml(slug);
  const serializedSlug = JSON.stringify(slug);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Prismcade Player | ${safeSlug || "UGC"}</title>
    <meta name="description" content="Play a published Prismcade score-platformer manifest." />
    <style>
      :root { color-scheme: dark; --bg: #11081f; --panel: rgba(31,16,58,.88); --text: #fff7ff; --muted: #c9bce8; --accent: #7cf7d4; --danger: #ff7a96; --line: rgba(255,255,255,.16); font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; background: radial-gradient(circle at top left, rgba(124,247,212,.16), transparent 34rem), radial-gradient(circle at bottom right, rgba(255,203,107,.14), transparent 30rem), var(--bg); color: var(--text); }
      a { color: inherit; }
      .shell { width: min(1180px, calc(100vw - 32px)); margin: 0 auto; padding: 28px 0 56px; }
      .topbar, .actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
      .topbar { justify-content: space-between; margin-bottom: 24px; }
      .brand { display: inline-flex; flex-direction: column; gap: 4px; text-decoration: none; }
      .brand span, .muted { color: var(--muted); }
      .button, button { border: 1px solid var(--line); border-radius: 999px; background: rgba(255,255,255,.08); color: var(--text); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; padding: .78rem 1rem; text-decoration: none; }
      .primary { background: linear-gradient(135deg, var(--accent), #8ea7ff); color: #150e2b; }
      .hero, .panel { border: 1px solid var(--line); border-radius: 28px; background: var(--panel); box-shadow: 0 24px 80px rgba(0,0,0,.25); }
      .hero { padding: clamp(22px, 4vw, 42px); margin-bottom: 20px; }
      .eyebrow { color: var(--accent); font-size: .78rem; font-weight: 900; letter-spacing: .16em; text-transform: uppercase; }
      h1 { font-size: clamp(2rem, 6vw, 4.3rem); line-height: .96; margin: 12px 0 16px; }
      .hero-copy { color: var(--muted); font-size: 1.06rem; line-height: 1.65; max-width: 820px; }
      .grid { display: grid; gap: 18px; grid-template-columns: minmax(0, 1fr) 320px; }
      .panel { padding: 20px; }
      .stage-wrap { overflow: hidden; border-radius: 22px; border: 1px solid var(--line); background: rgba(0,0,0,.35); }
      canvas { display: block; width: 100%; image-rendering: pixelated; background: #120922; }
      .hud { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 14px 0; }
      .stat { border: 1px solid var(--line); border-radius: 16px; padding: 10px; color: var(--muted); background: rgba(0,0,0,.22); }
      .stat strong { display: block; color: var(--text); font-size: 1.25rem; }
      .receipt { white-space: pre-wrap; word-break: break-word; color: var(--muted); background: rgba(0,0,0,.24); border: 1px solid var(--line); border-radius: 16px; padding: 12px; min-height: 120px; }
      .good { color: var(--accent); } .bad { color: var(--danger); }
      @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } .hud { grid-template-columns: repeat(2, 1fr); } }
    </style>
  </head>
  <body>
    <div class="shell">
      <header class="topbar">
        <a class="brand" href="/"><strong>Prismtek</strong><span>Prismcade Player</span></a>
        <nav class="actions" aria-label="Player links"><a class="button" href="/create/prismcade/">Create</a><a class="button" href="/arcade-games/">Arcade</a><a class="button primary" href="/prism-agent/">Buddy Chat</a></nav>
      </header>
      <main>
        <section class="hero"><span class="eyebrow">Trusted score-platformer-v0 runtime</span><h1 id="game-title">Loading Prismcade cartridge…</h1><p id="game-description" class="hero-copy">Fetching the published manifest for <strong>${safeSlug}</strong>.</p></section>
        <section class="grid">
          <article class="panel"><div class="stage-wrap"><canvas id="stage" width="256" height="160" aria-label="Prismcade game canvas"></canvas></div><div class="hud"><div class="stat"><span>Score</span><strong id="score">0</strong></div><div class="stat"><span>Lives</span><strong id="lives">3</strong></div><div class="stat"><span>Time</span><strong id="time">0.0</strong></div><div class="stat"><span>Status</span><strong id="game-status">Loading</strong></div></div><div class="actions"><button id="restart" class="primary" type="button">Restart</button><button id="copy-receipt" type="button">Copy receipt</button></div></article>
          <aside class="panel"><h2>Run receipt</h2><p class="muted">This runtime only executes trusted template logic. The creator manifest is data, not code.</p><div id="receipt" class="receipt">No run yet.</div><h3>Controls</h3><p class="muted">Move with arrow keys or WASD. Jump with Space, W, or Up. Press R to restart.</p></aside>
        </section>
      </main>
    </div>
    <script type="module">
      const slug = ${serializedSlug};
      const canvas = document.querySelector("#stage");
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const titleEl = document.querySelector("#game-title");
      const descriptionEl = document.querySelector("#game-description");
      const scoreEl = document.querySelector("#score");
      const livesEl = document.querySelector("#lives");
      const timeEl = document.querySelector("#time");
      const statusEl = document.querySelector("#game-status");
      const receiptEl = document.querySelector("#receipt");
      const keys = new Set();
      let manifest = null, game = null, version = null, state = null, lastFrame = 0, rafId = 0;
      function tileAt(tx, ty) { if (!manifest) return "."; if (tx < 0 || tx >= manifest.world.width || ty >= manifest.world.height) return "#"; if (ty < 0) return "."; return manifest.world.tiles[ty]?.[tx] || "."; }
      function isSolidAt(tx, ty) { return tileAt(tx, ty) === "#"; }
      function findEntity(type) { return manifest.entities.find((entity) => entity.type === type) || null; }
      function entityCenter(entity) { const tile = manifest.world.tileSize; return { x: entity.x * tile + tile / 2, y: entity.y * tile + tile / 2 }; }
      function resetGame() { const spawn = findEntity("playerSpawn") || { x: 1, y: 1 }; const center = entityCenter(spawn); state = { x: center.x, y: center.y, vx: 0, vy: 0, grounded: false, score: Number(manifest.scoring.baseScore || 0), lives: Number(manifest.rules.lives || 3), elapsedMs: 0, collected: new Set(), complete: false, failed: false, message: "Playing" }; lastFrame = performance.now(); updateHud(); }
      function playerIntersects(entity) { const tile = manifest.world.tileSize; const half = tile * .38; const center = entityCenter(entity); return Math.abs(state.x - center.x) < tile / 2 + half && Math.abs(state.y - center.y) < tile / 2 + half; }
      function collides(x, y) { const tile = manifest.world.tileSize; const half = tile * .36; return [[x-half,y-half],[x+half,y-half],[x-half,y+half],[x+half,y+half]].some(([px, py]) => isSolidAt(Math.floor(px / tile), Math.floor(py / tile))); }
      function moveAxis(axis, amount) { if (axis === "x") { state.x += amount; if (collides(state.x, state.y)) { state.x -= amount; state.vx = 0; } return; } state.y += amount; if (collides(state.x, state.y)) { const sign = Math.sign(amount) || 1; let guard = 0; while (collides(state.x, state.y) && guard < manifest.world.tileSize + 4) { state.y -= sign; guard += 1; } if (amount > 0) state.grounded = true; state.vy = 0; } else { state.grounded = false; } }
      function hurtPlayer() { if (state.failed || state.complete) return; state.lives -= 1; if (state.lives <= 0) { state.failed = true; state.message = "Failed"; return; } const center = entityCenter(findEntity("playerSpawn") || { x: 1, y: 1 }); state.x = center.x; state.y = center.y; state.vx = 0; state.vy = 0; }
      function update(dt) { if (!manifest || !state || state.complete || state.failed) return; state.elapsedMs += dt * 1000; const timeLimitMs = Number(manifest.rules.timeLimitSeconds || 90) * 1000; if (state.elapsedMs >= timeLimitMs) { state.failed = true; state.message = "Time up"; return; } const left = keys.has("ArrowLeft") || keys.has("a"); const right = keys.has("ArrowRight") || keys.has("d"); const jump = keys.has(" ") || keys.has("ArrowUp") || keys.has("w"); if (left) state.vx -= 540 * dt; if (right) state.vx += 540 * dt; if (!left && !right) state.vx *= state.grounded ? .78 : .94; state.vx = Math.max(-112, Math.min(112, state.vx)); if (jump && state.grounded) { state.vy = -218; state.grounded = false; } state.vy += 520 * dt; moveAxis("x", state.vx * dt); moveAxis("y", state.vy * dt); for (const entity of manifest.entities) { if (entity.type === "collectible" && !state.collected.has(entity.id) && playerIntersects(entity)) { state.collected.add(entity.id); state.score += Number(entity.score || manifest.scoring.collectibleScore || 100); } if (entity.type === "hazard" && playerIntersects(entity)) hurtPlayer(); if (entity.type === "goal" && manifest.rules.winCondition === "reach-goal" && playerIntersects(entity)) { state.complete = true; state.message = "Complete"; } } const playerTileX = Math.floor(state.x / manifest.world.tileSize); const playerTileY = Math.floor(state.y / manifest.world.tileSize); if (tileAt(playerTileX, playerTileY) === "H") hurtPlayer(); const collectibles = manifest.entities.filter((entity) => entity.type === "collectible"); if (manifest.rules.winCondition === "collect-all" && collectibles.every((entity) => state.collected.has(entity.id))) { const remainingSeconds = Math.max(0, Math.ceil((timeLimitMs - state.elapsedMs) / 1000)); state.score += remainingSeconds * Number(manifest.scoring.timeBonusPerSecond || 0); state.complete = true; state.message = "Complete"; } }
      function drawTile(tile, x, y, size) { ctx.fillStyle = tile === "#" ? "#4b2b78" : tile === "H" ? "#ff4f78" : tile === "G" ? "#ffcb6b" : "#1a1031"; ctx.fillRect(x, y, size, size); ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.strokeRect(x + .5, y + .5, size - 1, size - 1); }
      function render() { if (!manifest || !state) return; const tile = manifest.world.tileSize; ctx.fillStyle = "#120922"; ctx.fillRect(0, 0, canvas.width, canvas.height); for (let y = 0; y < manifest.world.height; y += 1) for (let x = 0; x < manifest.world.width; x += 1) drawTile(tileAt(x, y), x * tile, y * tile, tile); for (const entity of manifest.entities) { if (entity.type === "playerSpawn" || entity.type === "decor") continue; if (entity.type === "collectible" && state.collected.has(entity.id)) continue; const center = entityCenter(entity); ctx.fillStyle = entity.type === "collectible" ? "#7cf7d4" : entity.type === "hazard" ? "#ff4f78" : "#ffcb6b"; ctx.beginPath(); ctx.arc(center.x, center.y, tile * .25, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = "#fff7ff"; ctx.fillRect(state.x - tile * .32, state.y - tile * .36, tile * .64, tile * .72); ctx.fillStyle = "#7cf7d4"; ctx.fillRect(state.x - tile * .2, state.y - tile * .22, tile * .4, tile * .18); }
      function buildReceipt() { return { gameId: game.id, slug: game.slug, gameVersionId: version.id, template: manifest.template, score: state.score, lives: state.lives, durationMs: Math.round(state.elapsedMs), status: state.complete ? "complete" : state.failed ? "failed" : "playing", collected: state.collected.size, endedAt: state.complete || state.failed ? new Date().toISOString() : null, leaderboardKey: "ugc:" + game.id + ":" + version.id + ":default:all-time" }; }
      function updateHud() { if (!state) return; scoreEl.textContent = String(state.score); livesEl.textContent = String(state.lives); timeEl.textContent = (state.elapsedMs / 1000).toFixed(1); statusEl.textContent = state.message; receiptEl.textContent = JSON.stringify(buildReceipt(), null, 2); receiptEl.className = ("receipt " + (state.complete ? "good" : state.failed ? "bad" : "")).trim(); }
      function frame(now) { const dt = Math.min(.05, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now; update(dt); render(); updateHud(); rafId = requestAnimationFrame(frame); }
      async function loadGame() { if (!slug) throw new Error("No Prismcade slug was provided."); const response = await fetch(\`/api/prismcade/published/\${encodeURIComponent(slug)}\`, { headers: { accept: "application/json" } }); const payload = await response.json(); if (!response.ok || payload.ok === false) throw new Error(payload.error || ("HTTP " + response.status)); game = payload.game; version = payload.version; manifest = version.manifest; canvas.width = manifest.world.width * manifest.world.tileSize; canvas.height = manifest.world.height * manifest.world.tileSize; titleEl.textContent = manifest.title; descriptionEl.textContent = manifest.description || (game.slug + " · version " + version.version); resetGame(); cancelAnimationFrame(rafId); rafId = requestAnimationFrame(frame); }
      window.addEventListener("keydown", (event) => { if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)) event.preventDefault(); keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key); if (event.key.toLowerCase() === "r" && manifest) resetGame(); });
      window.addEventListener("keyup", (event) => keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
      document.querySelector("#restart").addEventListener("click", () => manifest && resetGame());
      document.querySelector("#copy-receipt").addEventListener("click", async () => { await navigator.clipboard?.writeText(receiptEl.textContent || ""); });
      loadGame().catch((error) => { titleEl.textContent = "Could not load Prismcade game"; descriptionEl.textContent = error.message; statusEl.textContent = "Error"; receiptEl.className = "receipt bad"; receiptEl.textContent = error.message; });
    </script>
  </body>
</html>`;
}

export async function onRequest({ request }) {
  const slug = readSlug(request);
  return new Response(buildRuntimeHtml(slug), {
    status: 200,
    headers: {
      "cache-control": "no-store",
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN",
      "referrer-policy": "strict-origin-when-cross-origin"
    }
  });
}
