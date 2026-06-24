import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gameLibrary } from "./siteData";
import { fetchJson, type WallPost, useDocumentTitle } from "./liveShared";
import { getGameRoute } from "./gamePlatform";
import {
  addBlankProjectFrame,
  applyPixelTool,
  createFrameDataUrl,
  createSpriteSheetDataUrl,
  downloadDataUrl,
  downloadJson,
  drawEditorPreview,
  duplicateProjectFrame,
  extractHexPalette,
  findActiveFrameIndex,
  flipProjectFrameHorizontal,
  flipProjectFrameVertical,
  imageFileToPixels,
  loadPixelStudioProject,
  normalizePixelStudioProject,
  nudgeProjectFrame,
  pickPixelColor,
  removeProjectFrame,
  renameProjectFrame,
  resizeProjectFrames,
  rotateProjectFrameRight,
  savePixelStudioProject,
  SUPPORTED_ANIMATION_SPEEDS,
  SUPPORTED_BRUSH_SIZES,
  SUPPORTED_PIXEL_SIZES,
  updateProjectFrame,
  updateProjectFrameDuration,
  type PixelStudioAnimationSpeed,
  type PixelStudioBrushSize,
  type PixelStudioProject,
  type PixelStudioTool
} from "./pixelStudio";

type PixelAiMode = "art-direction" | "palette" | "animation" | "readability" | "production";

const pixelAiModes: Array<{ id: PixelAiMode; label: string; helper: string }> = [
  { id: "art-direction", label: "Art direction", helper: "Character concepts, rival variants, and style direction." },
  { id: "palette", label: "Palette design", helper: "Contrast, mood, palette swaps, and readable color systems." },
  { id: "animation", label: "Animation beats", helper: "Frame timing, anticipation, loop planning, and motion polish." },
  { id: "readability", label: "Readability audit", helper: "Silhouette cleanup, low-res clarity, and accessibility notes." },
  { id: "production", label: "Production pass", helper: "Export planning, naming, batching, and game-ready usage notes." }
];

const aiPromptStarters = [
  "Design a premium rival sprite with a clear silhouette and a strong accent color.",
  "Suggest a polished five-color palette with one highlight and one shadow color.",
  "Give me a clean two-frame idle loop and a four-frame action loop plan.",
  "Audit this sprite for mobile readability and tell me what to simplify."
];

function mergePalette(currentPalette: string[], nextColors: string[]) {
  const merged = [...nextColors, ...currentPalette].filter(
    (color, index, array) => color.startsWith("#") && array.indexOf(color) === index
  );
  return merged.slice(0, 32);
}

function readProjectJson(file: File) {
  return new Promise<PixelStudioProject>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(normalizePixelStudioProject(JSON.parse(String(reader.result || "{}"))));
      } catch {
        reject(new Error("Project import failed."));
      }
    };
    reader.onerror = () => reject(new Error("Project import failed."));
    reader.readAsText(file);
  });
}

export function PixelStudioPage() {
  useDocumentTitle("Pixel Studio | Prismtek");
  const [project, setProject] = useState<PixelStudioProject>(() => loadPixelStudioProject());
  const [tool, setTool] = useState<PixelStudioTool>("brush");
  const [isPainting, setIsPainting] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<"current" | "sheet" | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiMode, setAiMode] = useState<PixelAiMode>("art-direction");
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewFrameIndex, setPreviewFrameIndex] = useState(0);
  const editorPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const animationPreviewRef = useRef<HTMLCanvasElement | null>(null);

  const activeFrameIndex = useMemo(() => findActiveFrameIndex(project), [project]);
  const activeFrame = project.frames[activeFrameIndex];
  const previousFrame = activeFrameIndex > 0 ? project.frames[activeFrameIndex - 1] : null;
  const paintedPixels = useMemo(
    () => project.frames.reduce((total, frame) => total + frame.pixels.filter(Boolean).length, 0),
    [project]
  );
  const featuredBuildTargets = useMemo(() => gameLibrary.slice(0, 4), []);

  useEffect(() => {
    savePixelStudioProject(project);
  }, [project]);

  useEffect(() => {
    if (!editorPreviewRef.current || !activeFrame) {
      return;
    }

    drawEditorPreview(
      editorPreviewRef.current,
      project.size,
      activeFrame.pixels,
      previousFrame?.pixels || null,
      project.onionSkin
    );
  }, [activeFrame, previousFrame, project.onionSkin, project.size]);

  useEffect(() => {
    if (!animationPreviewRef.current || !activeFrame) {
      return;
    }

    const previewFrame = project.frames[previewFrameIndex] || activeFrame;
    drawEditorPreview(animationPreviewRef.current, project.size, previewFrame.pixels, null, false);
  }, [activeFrame, previewFrameIndex, project.frames, project.size]);

  useEffect(() => {
    if (!isPlaying || project.frames.length <= 1) {
      setPreviewFrameIndex(activeFrameIndex);
      return;
    }

    const frame = project.frames[previewFrameIndex] || project.frames[0];
    const intervalMs = Math.max(60, Math.round(frame.durationMs / project.animationSpeed));
    const timer = window.setTimeout(() => {
      setPreviewFrameIndex((current) => (current + 1) % project.frames.length);
    }, project.reducedMotion ? intervalMs * 1.5 : intervalMs);

    return () => window.clearTimeout(timer);
  }, [activeFrameIndex, isPlaying, previewFrameIndex, project.animationSpeed, project.frames, project.reducedMotion]);

  useEffect(() => {
    function handleKeydown(event: KeyboardEvent) {
      if ((event.target as HTMLElement | null)?.closest("input, textarea")) {
        return;
      }

      if (event.key === "b") setTool("brush");
      if (event.key === "e") setTool("eraser");
      if (event.key === "f") setTool("fill");
      if (event.key === "i") setTool("eyedropper");
      if (event.key === " ") {
        event.preventDefault();
        setIsPlaying((current) => !current);
      }
    }

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, []);

  function updateProject(nextProject: PixelStudioProject) {
    setProject(nextProject);
    setSaveMessage(null);
    setSaveError(null);
  }

  function applyPixel(index: number) {
    if (tool === "eyedropper") {
      const nextColor = pickPixelColor(activeFrame.pixels, index);
      if (nextColor) {
        setProject((current) => ({
          ...current,
          currentColor: nextColor,
          palette: mergePalette(current.palette, [nextColor])
        }));
      }
      return;
    }

    updateProject(
      updateProjectFrame(project, activeFrame.id, (frame) => ({
        ...frame,
        pixels: applyPixelTool({
          pixels: frame.pixels,
          size: project.size,
          index,
          tool,
          color: project.currentColor,
          brushSize: project.brushSize,
          mirrorMode: project.mirrorMode
        })
      }))
    );
  }

  function handleFrameTransform(action: "flip-x" | "flip-y" | "rotate" | "up" | "down" | "left" | "right") {
    if (action === "flip-x") return updateProject(flipProjectFrameHorizontal(project, activeFrame.id));
    if (action === "flip-y") return updateProject(flipProjectFrameVertical(project, activeFrame.id));
    if (action === "rotate") return updateProject(rotateProjectFrameRight(project, activeFrame.id));
    if (action === "up") return updateProject(nudgeProjectFrame(project, activeFrame.id, 0, -1));
    if (action === "down") return updateProject(nudgeProjectFrame(project, activeFrame.id, 0, 1));
    if (action === "left") return updateProject(nudgeProjectFrame(project, activeFrame.id, -1, 0));
    return updateProject(nudgeProjectFrame(project, activeFrame.id, 1, 0));
  }

  function handleDownloadCurrent() {
    downloadDataUrl(`${project.title.trim() || "prism-sprite"}.png`, createFrameDataUrl(project.size, activeFrame.pixels));
    setSaveMessage("Current frame downloaded as PNG.");
  }

  function handleDownloadSheet() {
    downloadDataUrl(`${project.title.trim() || "prism-sprite"}-sheet.png`, createSpriteSheetDataUrl(project.size, project.frames));
    setSaveMessage("Sprite sheet downloaded.");
  }

  function handleDownloadProject() {
    downloadJson(`${project.title.trim() || "prism-studio-project"}.json`, project);
    setSaveMessage("Project JSON downloaded.");
  }

  async function handleUploadToWall(kind: "current" | "sheet") {
    try {
      setIsUploading(kind);
      const imageDataUrl =
        kind === "sheet"
          ? createSpriteSheetDataUrl(project.size, project.frames)
          : createFrameDataUrl(project.size, activeFrame.pixels);
      await fetchJson<{ post: WallPost }>("/wp-json/prismtek/v1/pixel-wall", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: kind === "sheet" ? `${project.title} sprite sheet` : project.title,
          note: project.note,
          author: project.author,
          imageDataUrl,
          source: kind === "sheet" ? "pixel-studio-sheet" : "pixel-studio-web"
        })
      });
      setSaveMessage(kind === "sheet" ? "Sprite sheet uploaded to Memory Wall." : "Frame uploaded to Memory Wall.");
      setSaveError(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Upload failed.");
      setSaveMessage(null);
    } finally {
      setIsUploading(null);
    }
  }

  async function handleImportPng(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const nextPixels = await imageFileToPixels(file, project.size);
      updateProject(
        updateProjectFrame(project, activeFrame.id, (frame) => ({
          ...frame,
          pixels: nextPixels
        }))
      );
      setSaveMessage("PNG imported into the current frame.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Image import failed.");
      setSaveMessage(null);
    } finally {
      event.target.value = "";
    }
  }

  async function handleImportProject(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      updateProject(await readProjectJson(file));
      setSaveMessage("Project imported.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Project import failed.");
      setSaveMessage(null);
    } finally {
      event.target.value = "";
    }
  }

  async function handleAskAi() {
    if (!aiPrompt.trim() || isAskingAi) {
      return;
    }

    try {
      setIsAskingAi(true);
      const helper = pixelAiModes.find((mode) => mode.id === aiMode)?.helper || "";
      const payload = await fetchJson<{ reply: string }>("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "pixel-studio",
          messages: [
            {
              role: "user",
              content: [
                `AI lane: ${aiMode}`,
                `Mode guidance: ${helper}`,
                `Project title: ${project.title}`,
                `Canvas: ${project.size}x${project.size}`,
                `Frames: ${project.frames.length}`,
                `Painted pixels: ${paintedPixels}`,
                `Palette: ${project.palette.join(", ")}`,
                `Current color: ${project.currentColor}`,
                `Active tool: ${tool}`,
                `Brush size: ${project.brushSize}`,
                `Animation speed: ${project.animationSpeed}x`,
                `Prompt: ${aiPrompt.trim()}`
              ].join("\n")
            }
          ]
        })
      });
      setAiReply(payload.reply);
      const suggestedColors = extractHexPalette(payload.reply);
      if (suggestedColors.length) {
        setProject((current) => ({
          ...current,
          palette: mergePalette(current.palette, suggestedColors),
          currentColor: current.currentColor || suggestedColors[0]
        }));
      }
    } catch (error) {
      setAiReply(error instanceof Error ? error.message : "AI helper could not respond.");
    } finally {
      setIsAskingAi(false);
    }
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Pixel Studio Pro</span>
        <div className="hero-grid">
          <div>
            <h1>Pixel Studio</h1>
            <p className="hero-copy">
              Pixel Studio now behaves more like a real browser sprite workspace: more canvas sizes,
              frame transforms, timeline controls, sprite-sheet export, Memory Wall publishing, and
              a stronger BMO copilot for palettes, animation, and production passes.
            </p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={handleDownloadCurrent}>Download PNG</button>
              <button className="button secondary" type="button" onClick={handleDownloadSheet}>Download sprite sheet</button>
              <button className="button ghost" type="button" onClick={handleDownloadProject}>Download project JSON</button>
            </div>
            <div className="studio-step-list">
              <span className="status-chip secondary">1. Pick a canvas size and tool.</span>
              <span className="status-chip secondary">2. Build frames and preview the loop.</span>
              <span className="status-chip secondary">3. Export or publish to Memory Wall.</span>
            </div>
            {saveMessage ? <div className="status-banner secondary">{saveMessage}</div> : null}
            {saveError ? <div className="chat-error">{saveError}</div> : null}
          </div>
          <div className="hero-card">
            <h2>Project pulse</h2>
            <p className="body-copy">
              {project.size}x{project.size} canvas, {project.frames.length} frame(s), {paintedPixels} painted pixels, {project.palette.length} palette slots.
            </p>
            <div className="game-chip-list">
              {featuredBuildTargets.map((game) => (
                <Link className="game-chip" key={game.slug} to={getGameRoute(game.slug)}>
                  {game.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="studio-grid studio-grid-wide">
        <div className="studio-sidebar studio-editor-column">
          <section className="panel compact">
            <h2 className="section-title">Editor controls</h2>
            <div className="studio-toolbar studio-toolbar-wrap">
              <div className="tool-row">
                {(["brush", "eraser", "fill", "eyedropper"] as const).map((item) => (
                  <button className={`button ${tool === item ? "primary" : "ghost"} compact`} key={item} type="button" onClick={() => setTool(item)}>
                    {item}
                  </button>
                ))}
              </div>
              <div className="tool-row">
                {SUPPORTED_PIXEL_SIZES.map((size) => (
                  <button className={`button ${project.size === size ? "secondary" : "ghost"} compact`} key={size} type="button" onClick={() => updateProject(resizeProjectFrames(project, size))}>
                    {size}x{size}
                  </button>
                ))}
              </div>
              <div className="tool-row">
                {SUPPORTED_BRUSH_SIZES.map((size) => (
                  <button
                    className={`button ${project.brushSize === size ? "secondary" : "ghost"} compact`}
                    key={`brush-${size}`}
                    type="button"
                    onClick={() => setProject((current) => ({ ...current, brushSize: size as PixelStudioBrushSize }))}
                  >
                    Brush {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="studio-transform-grid">
              {[
                ["flip-x", "Flip X"],
                ["flip-y", "Flip Y"],
                ["rotate", "Rotate"],
                ["up", "Nudge up"],
                ["left", "Nudge left"],
                ["right", "Nudge right"],
                ["down", "Nudge down"]
              ].map(([action, label]) => (
                <button className="button ghost compact" key={action} type="button" onClick={() => handleFrameTransform(action as Parameters<typeof handleFrameTransform>[0])}>
                  {label}
                </button>
              ))}
              <button
                className="button ghost compact"
                type="button"
                onClick={() =>
                  updateProject(
                    updateProjectFrame(project, activeFrame.id, (frame) => ({
                      ...frame,
                      pixels: Array.from({ length: project.size * project.size }, () => "")
                    }))
                  )
                }
              >
                Clear frame
              </button>
            </div>

            <div
              className={`pixel-editor-grid ${project.showGrid ? "" : "pixel-editor-grid-flat"}`}
              style={{ gridTemplateColumns: `repeat(${project.size}, minmax(0, 1fr))` }}
              onPointerUp={() => setIsPainting(false)}
              onPointerLeave={() => setIsPainting(false)}
            >
              {activeFrame.pixels.map((color, index) => (
                <button
                  className={`pixel-cell ${color ? "filled" : "empty"}`}
                  key={`${project.size}-${activeFrame.id}-${index}`}
                  type="button"
                  style={{ backgroundColor: color || undefined }}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    setIsPainting(tool !== "fill" && tool !== "eyedropper");
                    applyPixel(index);
                  }}
                  onPointerEnter={() => {
                    if (isPainting && tool !== "fill" && tool !== "eyedropper") applyPixel(index);
                  }}
                  aria-label={`Pixel ${index + 1}`}
                />
              ))}
            </div>
          </section>

          <section className="panel compact">
            <h2 className="section-title">Timeline and preview</h2>
            <div className="studio-preview-grid">
              <div className="pixel-preview-shell"><canvas ref={editorPreviewRef} className="pixel-preview-canvas" /></div>
              <div className="pixel-preview-shell"><canvas ref={animationPreviewRef} className="pixel-preview-canvas" /></div>
            </div>
            <div className="tool-row">
              <button className="button compact primary" type="button" onClick={() => setIsPlaying((current) => !current)}>
                {isPlaying ? "Pause preview" : "Play preview"}
              </button>
              <button className="button compact ghost" type="button" onClick={() => setPreviewFrameIndex(activeFrameIndex)}>Focus current</button>
              {SUPPORTED_ANIMATION_SPEEDS.map((speed) => (
                <button
                  className={`button compact ${project.animationSpeed === speed ? "secondary" : "ghost"}`}
                  key={`speed-${speed}`}
                  type="button"
                  onClick={() => setProject((current) => ({ ...current, animationSpeed: speed as PixelStudioAnimationSpeed }))}
                >
                  {speed}x
                </button>
              ))}
            </div>
            <div className="builder-form-grid">
              <label className="builder-field">
                <span className="chat-label">Frame name</span>
                <input className="chat-input short" value={activeFrame.name} onChange={(event) => updateProject(renameProjectFrame(project, activeFrame.id, event.target.value))} />
              </label>
              <label className="builder-field">
                <span className="chat-label">Frame duration</span>
                <input className="chat-input short" type="number" min="80" max="600" step="20" value={activeFrame.durationMs} onChange={(event) => updateProject(updateProjectFrameDuration(project, activeFrame.id, Number(event.target.value)))} />
              </label>
            </div>
            <div className="hero-actions">
              <button className="button compact secondary" type="button" onClick={() => updateProject(addBlankProjectFrame(project))}>Add frame</button>
              <button className="button compact ghost" type="button" onClick={() => updateProject(duplicateProjectFrame(project, activeFrame.id))}>Duplicate</button>
              <button className="button compact ghost" type="button" onClick={() => updateProject(removeProjectFrame(project, activeFrame.id))}>Remove</button>
            </div>
            <div className="timeline-list">
              {project.frames.map((frame, index) => (
                <button key={frame.id} type="button" className={`timeline-item ${frame.id === activeFrame.id ? "active" : ""}`} onClick={() => { setProject((current) => ({ ...current, activeFrameId: frame.id })); setPreviewFrameIndex(index); setIsPlaying(false); }}>
                  <div className="timeline-item-title"><strong>{frame.name}</strong><span>{frame.durationMs}ms</span></div>
                  <span className="timeline-item-meta">{frame.pixels.filter(Boolean).length} painted px</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="studio-sidebar">
          <section className="panel compact">
            <h2 className="section-title">Project settings</h2>
            <div className="studio-toggle-grid">
              <label className="studio-toggle"><input type="checkbox" checked={project.mirrorMode} onChange={(event) => setProject((current) => ({ ...current, mirrorMode: event.target.checked }))} /><span>Mirror draw</span></label>
              <label className="studio-toggle"><input type="checkbox" checked={project.onionSkin} onChange={(event) => setProject((current) => ({ ...current, onionSkin: event.target.checked }))} /><span>Onion skin</span></label>
              <label className="studio-toggle"><input type="checkbox" checked={project.showGrid} onChange={(event) => setProject((current) => ({ ...current, showGrid: event.target.checked }))} /><span>Grid lines</span></label>
              <label className="studio-toggle"><input type="checkbox" checked={project.reducedMotion} onChange={(event) => setProject((current) => ({ ...current, reducedMotion: event.target.checked }))} /><span>Reduced motion</span></label>
            </div>
            <div className="studio-meta-grid">
              <label className="builder-field">
                <span className="chat-label">Author</span>
                <input className="chat-input short" value={project.author} onChange={(event) => setProject((current) => ({ ...current, author: event.target.value.slice(0, 40) }))} />
              </label>
              <label className="builder-field">
                <span className="chat-label">Title</span>
                <input className="chat-input short" value={project.title} onChange={(event) => setProject((current) => ({ ...current, title: event.target.value.slice(0, 80) }))} />
              </label>
            </div>
            <label className="chat-label" htmlFor="pixel-note">Wall note</label>
            <textarea id="pixel-note" className="chat-input" rows={3} value={project.note} onChange={(event) => setProject((current) => ({ ...current, note: event.target.value.slice(0, 240) }))} />
          </section>

          <section className="panel compact">
            <h2 className="section-title">Palette, files, and publish</h2>
            <label className="chat-label" htmlFor="pixel-current-color">Current color</label>
            <div className="color-row">
              <input
                id="pixel-current-color"
                className="color-picker"
                type="color"
                value={project.currentColor}
                onChange={(event) => {
                  const nextColor = event.target.value;
                  setProject((current) => ({ ...current, currentColor: nextColor, palette: mergePalette(current.palette, [nextColor]) }));
                }}
              />
              <span className="operator-meta">{project.currentColor}</span>
            </div>
            <div className="palette-grid">
              {project.palette.map((color) => (
                <button className={`palette-swatch ${project.currentColor === color ? "active" : ""}`} key={color} type="button" style={{ backgroundColor: color }} onClick={() => setProject((current) => ({ ...current, currentColor: color }))} aria-label={`Use ${color}`} />
              ))}
            </div>
            <div className="studio-action-stack">
              <label className="button ghost compact upload-button">Import PNG to current frame<input type="file" accept="image/png" onChange={(event) => void handleImportPng(event)} /></label>
              <label className="button ghost compact upload-button">Import project JSON<input type="file" accept="application/json" onChange={(event) => void handleImportProject(event)} /></label>
              <button className="button secondary compact" type="button" onClick={() => void handleUploadToWall("current")}>{isUploading === "current" ? "Uploading frame..." : "Upload frame to Memory Wall"}</button>
              <button className="button ghost compact" type="button" onClick={() => void handleUploadToWall("sheet")}>{isUploading === "sheet" ? "Uploading sheet..." : "Upload sprite sheet"}</button>
              <Link className="button ghost compact" to="/memory-wall/">Open Memory Wall</Link>
            </div>
          </section>

          <section className="panel compact">
            <h2 className="section-title">BMO pixel copilot</h2>
            <p className="section-body">Use BMO like a real sprite partner: choose a lane, reuse strong prompts, and let the reply enrich your palette.</p>
            <div className="studio-ai-modes">
              {pixelAiModes.map((mode) => (
                <button key={mode.id} className={`button compact ${aiMode === mode.id ? "primary" : "ghost"}`} type="button" onClick={() => setAiMode(mode.id)}>
                  {mode.label}
                </button>
              ))}
            </div>
            <div className="studio-ai-presets">
              {aiPromptStarters.map((prompt) => (
                <button key={prompt} className="button ghost compact" type="button" onClick={() => setAiPrompt(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
            <textarea className="chat-input" rows={5} value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value.slice(0, 500))} placeholder="Describe the art direction, palette goal, animation problem, or production issue you want BMO to solve." />
            <div className="chat-form-meta">
              <span>{aiPrompt.length}/500</span>
              <button className="button primary" type="button" onClick={() => void handleAskAi()} disabled={!aiPrompt.trim() || isAskingAi}>
                {isAskingAi ? "Thinking..." : "Ask BMO"}
              </button>
            </div>
            <p className="section-body">{pixelAiModes.find((mode) => mode.id === aiMode)?.helper}</p>
            {aiReply ? <pre className="diagnostic-console builder-ai-console">{aiReply}</pre> : null}
          </section>
        </div>
      </section>
    </div>
  );
}
