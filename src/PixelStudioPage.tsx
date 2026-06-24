import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gameLibrary } from "./siteData";
import {
  DEFAULT_PALETTE,
  drawPixelsToCanvas,
  fetchJson,
  fillPixels,
  loadPixelStudioState,
  PIXEL_STORAGE_KEY,
  pixelsToDataUrl,
  resizePixelGrid,
  type WallPost,
  useDocumentTitle
} from "./liveShared";
import { getGameRoute } from "./gamePlatform";

export function PixelStudioPage() {
  useDocumentTitle("Pixel Studio | Prismtek");
  const initialState = useMemo(() => loadPixelStudioState(), []);
  const [gridSize, setGridSize] = useState(initialState.size);
  const [pixels, setPixels] = useState<string[]>(initialState.pixels);
  const [palette, setPalette] = useState<string[]>(initialState.palette);
  const [currentColor, setCurrentColor] = useState(initialState.currentColor);
  const [tool, setTool] = useState<"brush" | "eraser" | "fill">("brush");
  const [author, setAuthor] = useState(initialState.author);
  const [title, setTitle] = useState(initialState.title);
  const [note, setNote] = useState(initialState.note);
  const [isPainting, setIsPainting] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [isAskingAi, setIsAskingAi] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!previewRef.current) {
      return;
    }

    drawPixelsToCanvas(previewRef.current, gridSize, pixels);
  }, [gridSize, pixels]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      PIXEL_STORAGE_KEY,
      JSON.stringify({
        size: gridSize,
        pixels,
        palette,
        currentColor,
        author,
        title,
        note
      })
    );
  }, [author, currentColor, gridSize, note, palette, pixels, title]);

  function applyPixel(index: number) {
    setPixels((current) => {
      if (tool === "fill") {
        return fillPixels(current, gridSize, index, currentColor);
      }

      const nextPixels = [...current];
      nextPixels[index] = tool === "eraser" ? "" : currentColor;
      return nextPixels;
    });
  }

  function handleResize(nextSize: number) {
    setPixels((current) => resizePixelGrid(gridSize, current, nextSize));
    setGridSize(nextSize);
    setSaveMessage(null);
  }

  function handleDownload() {
    const dataUrl = pixelsToDataUrl(gridSize, pixels);
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${title.trim() || "prism-pixel"}.png`;
    link.click();
    setSaveMessage("PNG downloaded.");
    setSaveError(null);
  }

  async function handleUploadToWall() {
    try {
      setIsUploading(true);
      const imageDataUrl = pixelsToDataUrl(gridSize, pixels);
      await fetchJson<{ post: WallPost }>("/wp-json/prismtek/v1/pixel-wall", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          title,
          note,
          author,
          imageDataUrl,
          source: "pixel-studio-web"
        })
      });
      setSaveMessage("Uploaded to Memory Wall.");
      setSaveError(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Upload failed.");
      setSaveMessage(null);
    } finally {
      setIsUploading(false);
    }
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Image import failed."));
      reader.readAsDataURL(file);
    });

    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const nextImage = new Image();
      nextImage.onload = () => resolve(nextImage);
      nextImage.onerror = () => reject(new Error("Image import failed."));
      nextImage.src = dataUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = gridSize;
    canvas.height = gridSize;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, gridSize, gridSize);
    context.drawImage(image, 0, 0, gridSize, gridSize);
    const data = context.getImageData(0, 0, gridSize, gridSize).data;
    const nextPixels = Array.from({ length: gridSize * gridSize }, (_, index) => {
      const offset = index * 4;
      const alpha = data[offset + 3];
      if (!alpha) {
        return "";
      }

      const red = data[offset].toString(16).padStart(2, "0");
      const green = data[offset + 1].toString(16).padStart(2, "0");
      const blue = data[offset + 2].toString(16).padStart(2, "0");
      return `#${red}${green}${blue}`;
    });

    setPixels(nextPixels);
    setSaveMessage("PNG imported into the editor.");
    setSaveError(null);
  }

  async function handleAskAi() {
    if (!aiPrompt.trim() || isAskingAi) {
      return;
    }

    try {
      setIsAskingAi(true);
      const payload = await fetchJson<{ reply: string }>("/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          mode: "pixel-studio",
          messages: [
            {
              role: "user",
              content: `Canvas ${gridSize}x${gridSize}. Palette: ${palette.join(", ")}. Help with this pixel-art request: ${aiPrompt.trim()}`
            }
          ]
        })
      });
      setAiReply(payload.reply);
    } catch (error) {
      setAiReply(error instanceof Error ? error.message : "AI helper could not respond.");
    } finally {
      setIsAskingAi(false);
    }
  }

  const activeGameLinks = useMemo(
    () =>
      gameLibrary
        .filter((game) => game.slug === "flappy-pixel" || game.slug === "crossy-pixel")
        .map((game) => ({
          name: game.name,
          href: getGameRoute(game.slug)
        })),
    []
  );

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Pixel art studio</span>
        <div className="hero-grid">
          <div>
            <h1>Pixel Studio</h1>
            <p className="hero-copy">
              This route is now a working pixel editor. You can paint on a 16x16 or 32x32 grid,
              import reference PNGs, download finished art, upload it to the Memory Wall, and use
              BMO as a sprite-design copilot for palettes, animation ideas, and concept cleanup.
            </p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={handleDownload}>
                Download PNG
              </button>
              <button className="button secondary" type="button" onClick={() => void handleUploadToWall()}>
                {isUploading ? "Uploading..." : "Upload to Memory Wall"}
              </button>
              <Link className="button ghost" to="/memory-wall/">
                Open Memory Wall
              </Link>
            </div>
            {saveMessage ? <div className="status-banner secondary">{saveMessage}</div> : null}
            {saveError ? <div className="chat-error">{saveError}</div> : null}
          </div>
          <div className="hero-card">
            <h2>Arcade-ready art</h2>
            <p className="body-copy">
              Build sprites here, then jump straight into {activeGameLinks[0]?.name} or{" "}
              {activeGameLinks[1]?.name}. The same wall upload path also feeds the public gallery.
            </p>
          </div>
        </div>
      </section>

      <section className="studio-grid">
        <div className="panel">
          <div className="studio-toolbar">
            <div className="tool-row">
              {(["brush", "eraser", "fill"] as const).map((item) => (
                <button
                  className={`button ${tool === item ? "primary" : "ghost"} compact`}
                  key={item}
                  type="button"
                  onClick={() => setTool(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="tool-row">
              {[16, 32].map((size) => (
                <button
                  className={`button ${gridSize === size ? "secondary" : "ghost"} compact`}
                  key={size}
                  type="button"
                  onClick={() => handleResize(size)}
                >
                  {size}x{size}
                </button>
              ))}
              <button
                className="button ghost compact"
                type="button"
                onClick={() => setPixels(Array.from({ length: gridSize * gridSize }, () => ""))}
              >
                Clear
              </button>
            </div>
          </div>

          <div
            className="pixel-editor-grid"
            style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            onPointerUp={() => setIsPainting(false)}
            onPointerLeave={() => setIsPainting(false)}
          >
            {pixels.map((color, index) => (
              <button
                className={`pixel-cell ${color ? "filled" : "empty"}`}
                key={`${gridSize}-${index}`}
                type="button"
                style={{ backgroundColor: color || undefined }}
                onPointerDown={(event) => {
                  event.preventDefault();
                  setIsPainting(tool !== "fill");
                  applyPixel(index);
                }}
                onPointerEnter={() => {
                  if (isPainting && tool !== "fill") {
                    applyPixel(index);
                  }
                }}
                aria-label={`Pixel ${index + 1}`}
              />
            ))}
          </div>
        </div>

        <div className="studio-sidebar">
          <section className="panel">
            <h2 className="section-title">Palette and metadata</h2>
            <div className="pixel-preview-shell">
              <canvas ref={previewRef} className="pixel-preview-canvas" />
            </div>

            <label className="chat-label" htmlFor="pixel-current-color">
              Current color
            </label>
            <div className="color-row">
              <input
                id="pixel-current-color"
                className="color-picker"
                type="color"
                value={currentColor}
                onChange={(event) => {
                  const nextColor = event.target.value;
                  setCurrentColor(nextColor);
                  if (!palette.includes(nextColor)) {
                    setPalette((current) => [nextColor, ...current].slice(0, 24));
                  }
                }}
              />
              <span className="operator-meta">{currentColor}</span>
            </div>
            <div className="palette-grid">
              {palette.map((color) => (
                <button
                  className={`palette-swatch ${currentColor === color ? "active" : ""}`}
                  key={color}
                  type="button"
                  style={{ backgroundColor: color }}
                  onClick={() => setCurrentColor(color)}
                  aria-label={`Use ${color}`}
                />
              ))}
            </div>

            <label className="chat-label" htmlFor="pixel-author">
              Artist name
            </label>
            <input
              id="pixel-author"
              className="chat-input short"
              value={author}
              onChange={(event) => setAuthor(event.target.value.slice(0, 40))}
            />

            <label className="chat-label" htmlFor="pixel-title">
              Title
            </label>
            <input
              id="pixel-title"
              className="chat-input short"
              value={title}
              onChange={(event) => setTitle(event.target.value.slice(0, 80))}
            />

            <label className="chat-label" htmlFor="pixel-note">
              Note
            </label>
            <textarea
              id="pixel-note"
              className="chat-input"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 240))}
            />

            <label className="chat-label" htmlFor="pixel-import">
              Import PNG
            </label>
            <input id="pixel-import" type="file" accept="image/png" onChange={(event) => void handleImport(event)} />
          </section>

          <section className="panel">
            <h2 className="section-title">AI sprite assistant</h2>
            <p className="section-body">
              Ask BMO for palette help, sprite concepts, animation beats, or ways to simplify a
              design for small canvases.
            </p>
            <textarea
              className="chat-input"
              rows={4}
              value={aiPrompt}
              onChange={(event) => setAiPrompt(event.target.value.slice(0, 320))}
              placeholder="Example: Give me a 16x16 boss sprite concept with a spooky purple palette and a two-frame idle."
            />
            <div className="chat-form-meta">
              <span>{aiPrompt.length}/320</span>
              <button
                className="button primary"
                type="button"
                onClick={() => void handleAskAi()}
                disabled={!aiPrompt.trim() || isAskingAi}
              >
                {isAskingAi ? "Thinking..." : "Ask BMO"}
              </button>
            </div>
            {aiReply ? <div className="ai-reply">{aiReply}</div> : null}
          </section>
        </div>
      </section>
    </div>
  );
}
