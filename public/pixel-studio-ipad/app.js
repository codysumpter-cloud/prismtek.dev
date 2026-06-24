(() => {
  const key = "prismtek-pixel-studio-ipad-v2";
  const legacyKey = "prismtek-pixel-studio-ipad-v1";
  const tools = ["brush", "eraser", "fill", "picker", "line", "rect"];
  const shortcuts = { b: "brush", e: "eraser", f: "fill", i: "picker", l: "line", r: "rect" };
  const defaultPalette = ["#68e8ff", "#7cff9b", "#ffd166", "#ff6b87", "#b66cff", "#ffffff", "#151515", "#315dff", "#ff8a35", "#5e3b2e"];
  const $ = (id) => document.getElementById(id);
  const blank = (size) => Array.from({ length: size * size }, () => "");
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const slug = (value) => (value || "sprite").trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "sprite";
  const makeFrame = (name = "Frame 1", size = 32) => ({ name, durationMs: 180, layers: [{ name: "Layer 1", visible: true, pixels: blank(size) }] });

  const clean = (project) => {
    const size = [16, 32, 48, 64].includes(Number(project.size)) ? Number(project.size) : 32;
    const frames = Array.isArray(project.frames) && project.frames.length ? project.frames : [makeFrame("Frame 1", size)];
    for (const frame of frames) {
      frame.durationMs = Math.max(80, Math.min(800, Number(frame.durationMs || 180)));
      frame.layers = Array.isArray(frame.layers) && frame.layers.length ? frame.layers : [{ name: "Layer 1", visible: true, pixels: blank(size) }];
      for (const layer of frame.layers) {
        layer.name = layer.name || "Layer";
        layer.visible = layer.visible !== false;
        layer.pixels = Array.isArray(layer.pixels) ? layer.pixels.slice(0, size * size).concat(blank(size)).slice(0, size * size) : blank(size);
      }
    }
    return {
      version: 2,
      title: project.title || "Untitled Sprite",
      size,
      activeFrame: clamp(project.activeFrame || 0, 0, frames.length - 1),
      activeLayer: clamp(project.activeLayer || 0, 0, frames[0].layers.length - 1),
      palette: Array.isArray(project.palette) ? project.palette.slice(0, 24) : defaultPalette,
      frames
    };
  };

  const load = () => {
    try {
      const raw = localStorage.getItem(key) || localStorage.getItem(legacyKey);
      if (raw) return clean(JSON.parse(raw));
    } catch {}
    return clean({ frames: [makeFrame()] });
  };

  const state = {
    project: load(), tool: "brush", color: "#68e8ff", brushSize: 1, mirror: false, onion: true, grid: true,
    drawing: false, start: null, undo: [], redo: [], tick: 0, message: "Ready."
  };

  const frame = () => state.project.frames[state.project.activeFrame];
  const layer = () => frame().layers[state.project.activeLayer];
  const save = () => localStorage.setItem(key, JSON.stringify(state.project));
  const push = () => { state.undo.push(copy(state.project)); state.undo = state.undo.slice(-50); state.redo = []; };
  const idx = (x, y) => y * state.project.size + x;

  const point = (event) => {
    const rect = $("editor").getBoundingClientRect();
    const size = state.project.size;
    const x = clamp(Math.floor(((event.clientX - rect.left) / rect.width) * size), 0, size - 1);
    const y = clamp(Math.floor(((event.clientY - rect.top) / rect.height) * size), 0, size - 1);
    return { x, y, i: idx(x, y) };
  };

  const setPixel = (x, y, color) => {
    const size = state.project.size;
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    layer().pixels[idx(x, y)] = color;
    if (state.mirror) layer().pixels[idx(size - 1 - x, y)] = color;
  };

  const brush = (x, y, color) => {
    const r = Number(state.brushSize) - 1;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) setPixel(x + dx, y + dy, color);
  };

  const flood = (start, color) => {
    const current = layer();
    const target = current.pixels[start] || "";
    if (target === color) return;
    const size = state.project.size;
    const queue = [start];
    const seen = new Set();
    while (queue.length) {
      const i = queue.pop();
      if (seen.has(i) || (current.pixels[i] || "") !== target) continue;
      seen.add(i);
      current.pixels[i] = color;
      const x = i % size, y = Math.floor(i / size);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < size && ny < size) queue.push(idx(nx, ny));
      });
    }
  };

  const drawLine = (a, b, color) => {
    let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      brush(x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };

  const drawRect = (a, b, color) => {
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    for (let x = x0; x <= x1; x++) { brush(x, y0, color); brush(x, y1, color); }
    for (let y = y0; y <= y1; y++) { brush(x0, y, color); brush(x1, y, color); }
  };

  const compose = (targetFrame) => {
    const pixels = blank(state.project.size);
    for (const currentLayer of targetFrame.layers) if (currentLayer.visible) currentLayer.pixels.forEach((color, i) => { if (color) pixels[i] = color; });
    return pixels;
  };

  const renderCanvas = (canvas, targetFrame, onion = null, showGrid = false) => {
    const size = state.project.size;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#0b0e1f";
    ctx.fillRect(0, 0, size, size);
    if (onion) {
      ctx.globalAlpha = 0.25;
      compose(onion).forEach((color, i) => { if (color) { ctx.fillStyle = color; ctx.fillRect(i % size, Math.floor(i / size), 1, 1); } });
      ctx.globalAlpha = 1;
    }
    compose(targetFrame).forEach((color, i) => { if (color) { ctx.fillStyle = color; ctx.fillRect(i % size, Math.floor(i / size), 1, 1); } });
    if (showGrid && state.grid) {
      ctx.strokeStyle = "rgba(255,255,255,.13)";
      ctx.lineWidth = 0.05;
      for (let i = 0; i <= size; i++) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
    }
  };

  const apply = (p, finish = false) => {
    const color = state.tool === "eraser" ? "" : state.color;
    if (state.tool === "picker") {
      const picked = compose(frame())[p.i] || layer().pixels[p.i] || state.color;
      state.color = picked;
      $("color").value = picked;
      render();
      return;
    }
    if (!state.drawing || state.tool === "fill") push();
    if (state.tool === "fill") flood(p.i, color);
    else if (state.tool === "brush" || state.tool === "eraser") brush(p.x, p.y, color);
    else if ((state.tool === "line" || state.tool === "rect") && finish && state.start) state.tool === "line" ? drawLine(state.start, p, color) : drawRect(state.start, p, color);
    save();
    render();
  };

  const resizePixels = (pixels, oldSize, nextSize) => {
    const next = blank(nextSize);
    for (let y = 0; y < Math.min(oldSize, nextSize); y++) for (let x = 0; x < Math.min(oldSize, nextSize); x++) next[y * nextSize + x] = pixels[y * oldSize + x] || "";
    return next;
  };

  const importImage = async (file) => {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Image import failed."));
      reader.readAsDataURL(file);
    });
    const image = await new Promise((resolve, reject) => {
      const next = new Image();
      next.onload = () => resolve(next);
      next.onerror = () => reject(new Error("Image import failed."));
      next.src = url;
    });
    const size = state.project.size;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(image, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    push();
    layer().pixels = Array.from({ length: size * size }, (_, i) => {
      const offset = i * 4;
      if (data[offset + 3] < 10) return "";
      return `#${data[offset].toString(16).padStart(2, "0")}${data[offset + 1].toString(16).padStart(2, "0")}${data[offset + 2].toString(16).padStart(2, "0")}`;
    });
    state.project.palette = [...new Set([...layer().pixels.filter(Boolean), ...state.project.palette])].slice(0, 24);
    state.message = `Imported ${file.name} into the active layer.`;
    save();
    render();
  };

  const addButton = (parent, id, label, className = "") => {
    if ($(id) || !parent) return;
    const button = document.createElement("button");
    button.id = id;
    button.textContent = label;
    if (className) button.className = className;
    parent.appendChild(button);
  };

  const addHiddenFile = (parent, id, accept) => {
    if ($(id) || !parent) return;
    const input = document.createElement("input");
    input.id = id;
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    parent.appendChild(input);
  };

  const ensureOptionalUi = () => {
    const exportToolbar = $("downloadFrame")?.parentElement;
    addButton(exportToolbar, "importImageButton", "Import PNG");
    addHiddenFile(exportToolbar, "importImage", "image/png,image/webp,image/jpeg");
    const layerToolbar = $("addLayer")?.parentElement;
    addButton(layerToolbar, "copyLayer", "Copy Layer");
    addButton(layerToolbar, "deleteLayer", "Delete Layer", "danger");
    if (!$("message")) {
      const message = document.createElement("p");
      message.id = "message";
      message.className = "tiny";
      message.textContent = "Ready.";
      $("editor")?.parentElement?.insertAdjacentElement("afterend", message);
    }
  };

  const bindDynamic = () => {
    document.querySelectorAll("[data-tool]").forEach((b) => b.onclick = () => { state.tool = b.dataset.tool; render(); });
    document.querySelectorAll("[data-color]").forEach((b) => b.onclick = () => { state.color = b.dataset.color; render(); });
    document.querySelectorAll("[data-frame]").forEach((b) => b.onclick = () => { state.project.activeFrame = Number(b.dataset.frame); state.project.activeLayer = 0; render(); });
    document.querySelectorAll("[data-layer]").forEach((b) => b.onclick = () => { state.project.activeLayer = Number(b.dataset.layer); render(); });
    document.querySelectorAll("[data-hide]").forEach((b) => b.onclick = () => { push(); frame().layers[Number(b.dataset.hide)].visible = !frame().layers[Number(b.dataset.hide)].visible; save(); render(); });
    document.querySelectorAll("[data-delete-frame]").forEach((b) => b.onclick = () => { if (state.project.frames.length <= 1) return; push(); state.project.frames.splice(Number(b.dataset.deleteFrame), 1); state.project.activeFrame = 0; save(); render(); });
    document.querySelectorAll("[data-duration]").forEach((input) => input.onchange = () => { frame().durationMs = Math.max(80, Math.min(800, Number(input.value) || 180)); save(); render(); });
  };

  function render() {
    $("projectTitle").textContent = state.project.title;
    $("title").value = state.project.title;
    $("color").value = state.color;
    $("brushSize").value = String(state.brushSize);
    $("canvasSize").value = String(state.project.size);
    if ($("message")) $("message").textContent = state.message;
    renderCanvas($("editor"), frame(), state.onion && state.project.activeFrame > 0 ? state.project.frames[state.project.activeFrame - 1] : null, true);
    renderCanvas($("preview"), state.project.frames[state.tick % state.project.frames.length]);
    $("tools").innerHTML = tools.map((tool) => `<button data-tool="${tool}" class="${state.tool === tool ? "on" : ""}">${tool}</button>`).join("");
    $("palette").innerHTML = state.project.palette.map((color) => `<button class="swatch ${state.color === color ? "on" : ""}" style="background:${color}" data-color="${color}" aria-label="${color}"></button>`).join("");
    $("frames").innerHTML = state.project.frames.map((f, i) => `<div class="list-row ${i === state.project.activeFrame ? "on" : ""}"><button data-frame="${i}">${i + 1}</button><span>${f.name}</span><input data-duration="${i}" value="${f.durationMs}" aria-label="Frame duration" /><button data-delete-frame="${i}" class="danger">Del</button></div>`).join("");
    $("layers").innerHTML = frame().layers.map((current, i) => `<div class="list-row ${i === state.project.activeLayer ? "on" : ""}"><button data-layer="${i}">${current.visible ? "👁" : "○"}</button><span>${current.name}</span><button data-hide="${i}">${current.visible ? "Hide" : "Show"}</button></div>`).join("");
    for (const id of ["mirror", "onion", "grid"]) $(id).classList.toggle("on", state[id]);
    bindDynamic();
  }

  const download = (name, url) => { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); };
  const dataUrl = (targetFrame) => { const c = document.createElement("canvas"); renderCanvas(c, targetFrame); return c.toDataURL("image/png"); };
  const sheetUrl = () => {
    const size = state.project.size, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.width = size * state.project.frames.length;
    canvas.height = size;
    ctx.imageSmoothingEnabled = false;
    state.project.frames.forEach((targetFrame, n) => compose(targetFrame).forEach((color, i) => { if (color) { ctx.fillStyle = color; ctx.fillRect(n * size + (i % size), Math.floor(i / size), 1, 1); } }));
    return canvas.toDataURL("image/png");
  };

  $("editor").addEventListener("pointerdown", (e) => { e.preventDefault(); $("editor").setPointerCapture(e.pointerId); const p = point(e); state.start = p; state.drawing = true; apply(p); });
  $("editor").addEventListener("pointermove", (e) => { if (state.drawing && (state.tool === "brush" || state.tool === "eraser")) apply(point(e)); });
  $("editor").addEventListener("pointerup", (e) => { const p = point(e); if (state.tool === "line" || state.tool === "rect") apply(p, true); state.drawing = false; state.start = null; });
  $("title").oninput = (e) => { state.project.title = e.target.value; save(); render(); };
  $("color").oninput = (e) => { state.color = e.target.value; if (!state.project.palette.includes(state.color)) state.project.palette.unshift(state.color); state.project.palette = state.project.palette.slice(0, 24); render(); };
  $("brushSize").oninput = (e) => { state.brushSize = Number(e.target.value); };
  $("undo").onclick = () => { const last = state.undo.pop(); if (last) { state.redo.push(copy(state.project)); state.project = last; save(); render(); } };
  $("redo").onclick = () => { const next = state.redo.pop(); if (next) { state.undo.push(copy(state.project)); state.project = next; save(); render(); } };
  $("clear").onclick = () => { push(); layer().pixels = blank(state.project.size); save(); render(); };
  $("mirror").onclick = () => { state.mirror = !state.mirror; render(); };
  $("onion").onclick = () => { state.onion = !state.onion; render(); };
  $("grid").onclick = () => { state.grid = !state.grid; render(); };
  $("resize").onclick = () => { push(); const oldSize = state.project.size; const nextSize = Number($("canvasSize").value); for (const f of state.project.frames) for (const l of f.layers) l.pixels = resizePixels(l.pixels, oldSize, nextSize); state.project.size = nextSize; save(); render(); };
  $("addFrame").onclick = () => { push(); state.project.frames.push(makeFrame(`Frame ${state.project.frames.length + 1}`, state.project.size)); state.project.activeFrame = state.project.frames.length - 1; save(); render(); };
  $("copyFrame").onclick = () => { push(); const f = copy(frame()); f.name += " Copy"; state.project.frames.splice(state.project.activeFrame + 1, 0, f); state.project.activeFrame++; save(); render(); };
  $("addLayer").onclick = () => { push(); frame().layers.push({ name: `Layer ${frame().layers.length + 1}`, visible: true, pixels: blank(state.project.size) }); state.project.activeLayer = frame().layers.length - 1; save(); render(); };
  if ($("copyLayer")) $("copyLayer").onclick = () => { push(); const l = copy(layer()); l.name += " Copy"; frame().layers.splice(state.project.activeLayer + 1, 0, l); state.project.activeLayer++; save(); render(); };
  if ($("deleteLayer")) $("deleteLayer").onclick = () => { if (frame().layers.length <= 1) return; push(); frame().layers.splice(state.project.activeLayer, 1); state.project.activeLayer = 0; save(); render(); };
  $("downloadFrame").onclick = () => download(`${slug(state.project.title)}.png`, dataUrl(frame()));
  $("downloadSheet").onclick = () => download(`${slug(state.project.title)}-sheet.png`, sheetUrl());
  $("downloadProject").onclick = () => download(`${slug(state.project.title)}.prism-pixel.json`, URL.createObjectURL(new Blob([JSON.stringify(state.project, null, 2)], { type: "application/json" })));
  $("importButton").onclick = () => $("importProject").click();
  if ($("importImageButton")) $("importImageButton").onclick = () => $("importImage").click();
  $("importProject").onchange = async (e) => { const file = e.target.files[0]; if (!file) return; push(); state.project = clean(JSON.parse(await file.text())); state.message = `Imported ${file.name}.`; save(); render(); };
  if ($("importImage")) $("importImage").onchange = async (e) => { const file = e.target.files[0]; if (file) await importImage(file); };
  ensureOptionalUi();
  window.addEventListener("keydown", (event) => {
    const editing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "");
    if (editing) return;
    const keyName = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && keyName === "z") { event.preventDefault(); (event.shiftKey ? $("redo") : $("undo")).click(); return; }
    if ((event.metaKey || event.ctrlKey) && keyName === "y") { event.preventDefault(); $("redo").click(); return; }
    if (shortcuts[keyName]) { state.tool = shortcuts[keyName]; render(); }
  });
  setInterval(() => { state.tick++; renderCanvas($("preview"), state.project.frames[state.tick % state.project.frames.length]); }, 180);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  render();
})();
