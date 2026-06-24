import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type WheelEvent
} from "react";
import { Link } from "react-router-dom";
import { fetchJson, type SessionPayload, type WallPost, usePageMeta } from "./liveShared";
import {
  addBlankProjectFrame,
  applyPixelTool,
  clampPixelStudioZoom,
  clearSelectedPixels,
  clonePixelStudioProject,
  createFrameDataUrl,
  createLassoSelection,
  createPixelFrame,
  createSpriteSheetDataUrl,
  DEFAULT_EDITOR_ZOOM,
  deriveProjectPalette,
  downloadBlob,
  downloadDataUrl,
  downloadJson,
  drawEditorPreview,
  duplicateProjectFrame,
  extractHexPalette,
  findActiveFrameIndex,
  flipProjectFrameHorizontal,
  flipProjectFrameVertical,
  imageFileToPixels,
  indexToPixelPoint,
  loadPixelStudioProject,
  loadPixelStudioUiState,
  MAX_EDITOR_ZOOM,
  MIN_EDITOR_ZOOM,
  normalizePixelStudioProject,
  nudgeProjectFrame,
  pickPixelColor,
  removeProjectFrame,
  renameProjectFrame,
  resizeProjectFrames,
  rotateProjectFrameRight,
  savePixelStudioProject,
  savePixelStudioUiState,
  selectContiguousPixels,
  SUPPORTED_ANIMATION_SPEEDS,
  SUPPORTED_BRUSH_SIZES,
  SUPPORTED_PIXEL_SIZES,
  updateProjectFrame,
  updateProjectFrameDuration,
  type PixelStudioAnimationSpeed,
  type PixelStudioBrushSize,
  type PixelPoint,
  type PixelStudioProject,
  type PixelStudioTool
} from "./pixelStudio";
import {
  createAnimatedGifBlob,
  decodeGifFileToPixelFrames,
  supportsGifFrameImport
} from "./pixelStudioGif.js";

type PixelAiMode = "art-direction" | "palette" | "animation" | "readability" | "production";
type ImportKind = "png" | "gif" | "project";
type ExportKind = "current-png" | "sheet-png" | "gif";
type PixelSelectionKind = "none" | "magic-wand" | "lasso";

const PIXEL_STUDIO_HISTORY_LIMIT = 40;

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

const studioTools: Array<{ id: PixelStudioTool; label: string; shortcut: string }> = [
  { id: "brush", label: "Brush", shortcut: "B" },
  { id: "eraser", label: "Eraser", shortcut: "E" },
  { id: "fill", label: "Fill", shortcut: "F" },
  { id: "eyedropper", label: "Pick color", shortcut: "I" },
  { id: "magic-wand", label: "Magic wand", shortcut: "W" },
  { id: "lasso", label: "Lasso", shortcut: "L" }
];

const studioTransforms: Array<{
  id: "flip-x" | "flip-y" | "rotate" | "up" | "down" | "left" | "right";
  label: string;
}> = [
  { id: "flip-x", label: "Flip X" },
  { id: "flip-y", label: "Flip Y" },
  { id: "rotate", label: "Rotate" },
  { id: "up", label: "Nudge up" },
  { id: "left", label: "Nudge left" },
  { id: "right", label: "Nudge right" },
  { id: "down", label: "Nudge down" }
];

const studioQuickTips = [
  "Drag across the canvas to paint.",
  "Hover the canvas and use the scroll wheel to zoom where you are drawing.",
  "Undo with Ctrl/Cmd + Z, redo with Ctrl/Cmd + Shift + Z or Ctrl/Cmd + Y.",
  "Import a GIF as frames, then export a sprite sheet PNG or animated GIF."
];

const studioToolHelp: Record<
  PixelStudioTool,
  {
    title: string;
    body: string;
    detail: string;
  }
> = {
  brush: {
    title: "Brush",
    body: "Paint directly onto the grid with the current color and the current brush size.",
    detail: "Use it for blocking shapes, clean outlines, and roughing in animation frames."
  },
  eraser: {
    title: "Eraser",
    body: "Erase pixels with its own size setting so cleanup does not fight the brush.",
    detail: "Use it for tightening silhouettes, carving corners, and cleaning imported GIF frames."
  },
  fill: {
    title: "Fill",
    body: "Flood-fill the connected color under the cursor, or just the active selection if one is open.",
    detail: "Best for quick flat-color passes after your silhouette is already readable."
  },
  eyedropper: {
    title: "Pick color",
    body: "Grab a color from the current frame and move it into the active palette slot instantly.",
    detail: "Useful when you are cleaning imported art or matching colors between frames."
  },
  "magic-wand": {
    title: "Magic wand",
    body: "Select touching pixels of the same color with one click, then paint, fill, or erase inside that selection.",
    detail: "Good for isolating hair, outlines, shadows, or any one-color island without repainting by hand."
  },
  lasso: {
    title: "Lasso",
    body: "Click points around the area you want, then press Enter, click the first point again, or use Close lasso.",
    detail: "Use it when the shape you want does not follow a single contiguous color block."
  }
};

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

function sanitizeProjectFileBase(title: string) {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return cleaned || "prism-sprite";
}

function titleFromFileName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").trim();
}

function buildImportedGifFrames(
  pixelsByFrame: Array<{ pixels: string[]; durationMs: number }>,
  size: number
) {
  return pixelsByFrame.map((frame, index) => {
    const nextFrame = createPixelFrame(size, `Frame ${index + 1}`);
    nextFrame.durationMs = frame.durationMs;
    nextFrame.pixels = frame.pixels;
    return nextFrame;
  });
}

export function PixelStudioPage() {
  usePageMeta({
    title: "Pixel Studio | Prismtek",
    description:
      "Use Pixel Studio, Prismtek's current on-site creative tool, to draw sprites, build animation frames, export sheets, and publish work to Memory Wall.",
    path: "/pixel-studio/"
  });
  const [project, setProject] = useState<PixelStudioProject>(() => loadPixelStudioProject());
  const [tool, setTool] = useState<PixelStudioTool>("brush");
  const [isPainting, setIsPainting] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<"current" | "sheet" | null>(null);
  const [isImporting, setIsImporting] = useState<ImportKind | null>(null);
  const [isExporting, setIsExporting] = useState<ExportKind | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiMode, setAiMode] = useState<PixelAiMode>("art-direction");
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewFrameIndex, setPreviewFrameIndex] = useState(0);
  const [editorZoom, setEditorZoom] = useState(() => loadPixelStudioUiState().editorZoom);
  const [undoStack, setUndoStack] = useState<PixelStudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<PixelStudioProject[]>([]);
  const [selectedPixels, setSelectedPixels] = useState<number[]>([]);
  const [selectionKind, setSelectionKind] = useState<PixelSelectionKind>("none");
  const [lassoPoints, setLassoPoints] = useState<PixelPoint[]>([]);
  const [account, setAccount] = useState<SessionPayload | null>(null);
  const [accountCheckState, setAccountCheckState] = useState<"loading" | "ready" | "error">("loading");
  const editorPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const animationPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const editorScrollRef = useRef<HTMLDivElement | null>(null);
  const projectRef = useRef(project);
  const toolRef = useRef(tool);
  const undoStackRef = useRef<PixelStudioProject[]>(undoStack);
  const redoStackRef = useRef<PixelStudioProject[]>(redoStack);
  const selectedPixelsRef = useRef<number[]>(selectedPixels);
  const lassoPointsRef = useRef<PixelPoint[]>(lassoPoints);
  const strokeStartedRef = useRef(false);
  const lastPaintedIndexRef = useRef<number | null>(null);

  projectRef.current = project;
  toolRef.current = tool;
  undoStackRef.current = undoStack;
  redoStackRef.current = redoStack;
  selectedPixelsRef.current = selectedPixels;
  lassoPointsRef.current = lassoPoints;

  const activeFrameIndex = useMemo(() => findActiveFrameIndex(project), [project]);
  const activeFrame = project.frames[activeFrameIndex];
  const previousFrame = activeFrameIndex > 0 ? project.frames[activeFrameIndex - 1] : null;
  const paintedPixels = useMemo(
    () => project.frames.reduce((total, frame) => total + frame.pixels.filter(Boolean).length, 0),
    [project]
  );
  const canImportGif = useMemo(() => supportsGifFrameImport(), []);
  const fileBase = useMemo(() => sanitizeProjectFileBase(project.title), [project.title]);
  const accountName = account?.account?.displayName || account?.profile?.displayName || "Guest";
  const canExportAssets = account?.loggedIn === true;
  const activeTool = studioTools.find((item) => item.id === tool) || studioTools[0];
  const activeToolHelp = studioToolHelp[tool];
  const selectedPixelSet = useMemo(() => new Set(selectedPixels), [selectedPixels]);
  const lassoPointSet = useMemo(() => new Set(lassoPoints.map((point) => point.index)), [lassoPoints]);
  const lassoPreviewPixels = useMemo(
    () => (tool === "lasso" && lassoPoints.length >= 3 ? createLassoSelection(project.size, lassoPoints) : []),
    [lassoPoints, project.size, tool]
  );
  const lassoPreviewSet = useMemo(() => new Set(lassoPreviewPixels), [lassoPreviewPixels]);
  const activeSelectionCount = selectedPixels.length;
  const activePixelSize = tool === "eraser" ? project.eraserSize : project.brushSize;
  const exportAccessSummary =
    accountCheckState === "loading"
      ? "Checking account-linked export access..."
      : canExportAssets
        ? `Signed in as ${accountName}. PNG, sprite-sheet PNG, and GIF export are unlocked.`
        : "Guest mode keeps local drafting, JSON backup, and Memory Wall upload available. Sign in to unlock PNG and GIF downloads.";
  const framePreviewUrls = useMemo(
    () => new Map(project.frames.map((frame) => [frame.id, createFrameDataUrl(project.size, frame.pixels)])),
    [project.frames, project.size]
  );
  const editorGridStyle = useMemo(
    () =>
      ({
        gridTemplateColumns: `repeat(${project.size}, var(--pixel-cell-size))`,
        gridAutoRows: "var(--pixel-cell-size)",
        "--pixel-cell-size": `${editorZoom}px`
      }) as CSSProperties,
    [editorZoom, project.size]
  );

  useEffect(() => {
    savePixelStudioProject(project);
  }, [project]);

  useEffect(() => {
    savePixelStudioUiState({ editorZoom });
  }, [editorZoom]);

  useEffect(() => {
    setSelectedPixels([]);
    setSelectionKind("none");
    setLassoPoints([]);
    strokeStartedRef.current = false;
    lastPaintedIndexRef.current = null;
  }, [project.activeFrameId, project.size]);

  useEffect(() => {
    if (tool !== "lasso" && lassoPoints.length) {
      setLassoPoints([]);
    }
  }, [lassoPoints.length, tool]);

  useEffect(() => {
    let cancelled = false;

    async function loadAccount() {
      try {
        const payload = await fetchJson<SessionPayload>("/wp-json/prismtek/v1/account/me");
        if (!cancelled) {
          setAccount(payload);
          setAccountCheckState("ready");
        }
      } catch {
        if (!cancelled) {
          setAccount(null);
          setAccountCheckState("error");
        }
      }
    }

    void loadAccount();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const nextAuthor = account?.account?.displayName || account?.profile?.displayName;
    if (!nextAuthor) {
      return;
    }

    setProject((current) => {
      const currentAuthor = current.author.trim();
      if (currentAuthor && currentAuthor !== "Guest") {
        return current;
      }

      if (currentAuthor === nextAuthor) {
        return current;
      }

      return {
        ...current,
        author: nextAuthor
      };
    });
  }, [account?.account?.displayName, account?.profile?.displayName]);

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

      const metaKey = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (metaKey && key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (metaKey && key === "y") {
        event.preventDefault();
        handleRedo();
        return;
      }

      if (key === "b") setTool("brush");
      if (key === "e") setTool("eraser");
      if (key === "f") setTool("fill");
      if (key === "i") setTool("eyedropper");
      if (key === "w") setTool("magic-wand");
      if (key === "l") setTool("lasso");
      if (key === "=" || key === "+") {
        event.preventDefault();
        setEditorZoom((current) => clampPixelStudioZoom(current + 2));
      }
      if (key === "-" || key === "_") {
        event.preventDefault();
        setEditorZoom((current) => clampPixelStudioZoom(current - 2));
      }
      if (event.key === " ") {
        event.preventDefault();
        setIsPlaying((current) => !current);
      }

      if (event.key === "Enter" && toolRef.current === "lasso" && lassoPointsRef.current.length >= 3) {
        event.preventDefault();
        finishLassoSelection();
      }

      if (event.key === "Escape") {
        event.preventDefault();
        finishPaintStroke();
        clearSelection();
      }

      if ((event.key === "Delete" || event.key === "Backspace") && selectedPixelsRef.current.length) {
        event.preventDefault();
        eraseSelection();
      }
    }

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, []);

  function clearSelection() {
    setSelectedPixels([]);
    setSelectionKind("none");
    setLassoPoints([]);
  }

  function getCurrentFrame(projectValue = projectRef.current) {
    return projectValue.frames[findActiveFrameIndex(projectValue)];
  }

  function pushUndoSnapshot(snapshot: PixelStudioProject) {
    const nextUndo = [...undoStackRef.current, clonePixelStudioProject(snapshot)].slice(-PIXEL_STUDIO_HISTORY_LIMIT);
    undoStackRef.current = nextUndo;
    redoStackRef.current = [];
    setUndoStack(nextUndo);
    setRedoStack([]);
  }

  function updateProject(
    nextProject: PixelStudioProject,
    options?: {
      recordHistory?: boolean;
      clearMessages?: boolean;
      clearSelection?: boolean;
    }
  ) {
    if (options?.recordHistory) {
      pushUndoSnapshot(projectRef.current);
    }

    projectRef.current = nextProject;
    setProject(nextProject);

    if (options?.clearSelection) {
      clearSelection();
    }

    if (options?.clearMessages !== false) {
      setSaveMessage(null);
      setSaveError(null);
    }
  }

  function finishPaintStroke() {
    setIsPainting(false);
    strokeStartedRef.current = false;
    lastPaintedIndexRef.current = null;
  }

  function beginPaintStroke() {
    if (strokeStartedRef.current) {
      return;
    }

    pushUndoSnapshot(projectRef.current);
    strokeStartedRef.current = true;
  }

  function handleUndo() {
    const previousProject = undoStackRef.current[undoStackRef.current.length - 1];
    if (!previousProject) {
      return;
    }

    const currentSnapshot = clonePixelStudioProject(projectRef.current);
    const nextUndo = undoStackRef.current.slice(0, -1);
    const nextRedo = [...redoStackRef.current, currentSnapshot].slice(-PIXEL_STUDIO_HISTORY_LIMIT);
    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    clearSelection();
    finishPaintStroke();
    projectRef.current = clonePixelStudioProject(previousProject);
    setProject(projectRef.current);
    setSaveMessage(null);
    setSaveError(null);
  }

  function handleRedo() {
    const nextProject = redoStackRef.current[redoStackRef.current.length - 1];
    if (!nextProject) {
      return;
    }

    const currentSnapshot = clonePixelStudioProject(projectRef.current);
    const nextRedo = redoStackRef.current.slice(0, -1);
    const nextUndo = [...undoStackRef.current, currentSnapshot].slice(-PIXEL_STUDIO_HISTORY_LIMIT);
    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    clearSelection();
    finishPaintStroke();
    projectRef.current = clonePixelStudioProject(nextProject);
    setProject(projectRef.current);
    setSaveMessage(null);
    setSaveError(null);
  }

  function finishLassoSelection(points = lassoPointsRef.current) {
    const nextSelection = createLassoSelection(projectRef.current.size, points);
    setSelectedPixels(nextSelection);
    setSelectionKind(nextSelection.length ? "lasso" : "none");
    setLassoPoints([]);
  }

  function eraseSelection() {
    if (!selectedPixelsRef.current.length) {
      return;
    }

    const currentProject = projectRef.current;
    const currentFrame = getCurrentFrame(currentProject);
    const selectedSet = new Set(selectedPixelsRef.current);
    const nextPixels = clearSelectedPixels(currentFrame.pixels, selectedSet);
    if (nextPixels.every((color, index) => color === currentFrame.pixels[index])) {
      return;
    }

    updateProject(
      updateProjectFrame(currentProject, currentFrame.id, (frame) => ({
        ...frame,
        pixels: nextPixels
      })),
      { recordHistory: true }
    );
  }

  function applyPixel(index: number, options?: { recordHistory?: boolean }) {
    const currentProject = projectRef.current;
    const currentFrame = getCurrentFrame(currentProject);

    if (tool === "eyedropper") {
      const nextColor = pickPixelColor(currentFrame.pixels, index);
      if (nextColor) {
        setProject((current) => ({
          ...current,
          currentColor: nextColor,
          palette: mergePalette(current.palette, [nextColor])
        }));
      }
      return;
    }

    if (tool === "magic-wand") {
      const nextSelection = selectContiguousPixels(currentFrame.pixels, currentProject.size, index);
      setSelectedPixels(nextSelection);
      setSelectionKind(nextSelection.length ? "magic-wand" : "none");
      setLassoPoints([]);
      return;
    }

    if (tool === "lasso") {
      const nextPoint = indexToPixelPoint(index, currentProject.size);
      const currentPoints = lassoPointsRef.current;
      if (currentPoints.length >= 3 && currentPoints[0]?.index === index) {
        finishLassoSelection(currentPoints);
        return;
      }

      if (currentPoints[currentPoints.length - 1]?.index === index) {
        return;
      }

      setSelectedPixels([]);
      setSelectionKind("none");
      setLassoPoints([...currentPoints, nextPoint]);
      return;
    }

    const selectedSet = selectedPixelsRef.current.length ? new Set(selectedPixelsRef.current) : null;
    const nextPixels = applyPixelTool({
      pixels: currentFrame.pixels,
      size: currentProject.size,
      index,
      tool,
      color: currentProject.currentColor,
      brushSize: currentProject.brushSize,
      eraserSize: currentProject.eraserSize,
      mirrorMode: currentProject.mirrorMode,
      selection: selectedSet
    });

    if (nextPixels.every((color, pixelIndex) => color === currentFrame.pixels[pixelIndex])) {
      return;
    }

    updateProject(
      updateProjectFrame(currentProject, currentFrame.id, (frame) => ({
        ...frame,
        pixels: nextPixels
      })),
      { recordHistory: options?.recordHistory === true }
    );
  }

  function handleFrameTransform(action: "flip-x" | "flip-y" | "rotate" | "up" | "down" | "left" | "right") {
    if (action === "flip-x") return updateProject(flipProjectFrameHorizontal(project, activeFrame.id), { recordHistory: true });
    if (action === "flip-y") return updateProject(flipProjectFrameVertical(project, activeFrame.id), { recordHistory: true });
    if (action === "rotate") return updateProject(rotateProjectFrameRight(project, activeFrame.id), { recordHistory: true });
    if (action === "up") return updateProject(nudgeProjectFrame(project, activeFrame.id, 0, -1), { recordHistory: true });
    if (action === "down") return updateProject(nudgeProjectFrame(project, activeFrame.id, 0, 1), { recordHistory: true });
    if (action === "left") return updateProject(nudgeProjectFrame(project, activeFrame.id, -1, 0), { recordHistory: true });
    return updateProject(nudgeProjectFrame(project, activeFrame.id, 1, 0), { recordHistory: true });
  }

  function requireExportAccess(kindLabel: string) {
    if (canExportAssets) {
      return true;
    }

    setSaveError(null);
    setSaveMessage(`Sign in or create an account to export ${kindLabel}. Project JSON backup still works in guest mode.`);
    return false;
  }

  function handleDownloadCurrent() {
    if (!requireExportAccess("PNG files")) {
      return;
    }

    downloadDataUrl(`${fileBase}.png`, createFrameDataUrl(project.size, activeFrame.pixels));
    setSaveMessage("Current frame downloaded as PNG.");
  }

  function handleDownloadSheet() {
    if (!requireExportAccess("sprite sheet PNGs")) {
      return;
    }

    downloadDataUrl(`${fileBase}-sheet.png`, createSpriteSheetDataUrl(project.size, project.frames));
    setSaveMessage("Sprite sheet PNG downloaded.");
  }

  async function handleDownloadGif() {
    if (!requireExportAccess("GIF files")) {
      return;
    }

    try {
      setIsExporting("gif");
      const blob = createAnimatedGifBlob({
        size: project.size,
        frames: project.frames.map((frame) => ({
          pixels: frame.pixels,
          durationMs: frame.durationMs
        }))
      });
      downloadBlob(`${fileBase}.gif`, blob);
      setSaveMessage("Animated GIF downloaded.");
      setSaveError(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "GIF export failed.");
      setSaveMessage(null);
    } finally {
      setIsExporting(null);
    }
  }

  function handleDownloadProject() {
    downloadJson(`${fileBase}.json`, project);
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

  async function handleImportPng(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting("png");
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
      setIsImporting(null);
      event.target.value = "";
    }
  }

  async function handleImportGif(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setIsImporting("gif");
      const importedFrames = await decodeGifFileToPixelFrames(file, project.size);
      if (!importedFrames.length) {
        throw new Error("GIF import did not return any frames.");
      }
      const nextFrames = buildImportedGifFrames(importedFrames, project.size);
      const nextPalette = mergePalette(project.palette, deriveProjectPalette(nextFrames));
      updateProject(
        normalizePixelStudioProject({
          ...project,
          title: titleFromFileName(file.name) || project.title,
          frames: nextFrames,
          activeFrameId: nextFrames[0]?.id || project.activeFrameId,
          palette: nextPalette,
          currentColor: nextPalette.includes(project.currentColor.toLowerCase())
            ? project.currentColor.toLowerCase()
            : nextPalette[0] || project.currentColor
        })
      );
      setPreviewFrameIndex(0);
      setIsPlaying(nextFrames.length > 1);
      setSaveMessage(
        `GIF imported as ${nextFrames.length} frame(s) on the current ${project.size}x${project.size} canvas. Export a sprite sheet PNG or animated GIF when ready.`
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "GIF import failed.");
      setSaveMessage(null);
    } finally {
      setIsImporting(null);
      event.target.value = "";
    }
  }

  async function handleImportProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting("project");
      updateProject(await readProjectJson(file));
      setPreviewFrameIndex(0);
      setIsPlaying(false);
      setSaveMessage("Project imported.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Project import failed.");
      setSaveMessage(null);
    } finally {
      setIsImporting(null);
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

  function handleEditorWheel(event: WheelEvent<HTMLDivElement>) {
    if (!event.deltaY) {
      return;
    }

    event.preventDefault();
    const container = event.currentTarget;
    const bounds = container.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left;
    const pointerY = event.clientY - bounds.top;
    const canvasX = container.scrollLeft + pointerX;
    const canvasY = container.scrollTop + pointerY;
    const nextZoom = clampPixelStudioZoom(editorZoom + (event.deltaY < 0 ? 2 : -2));

    if (nextZoom === editorZoom) {
      return;
    }

    const scale = nextZoom / editorZoom;
    setEditorZoom(nextZoom);
    window.requestAnimationFrame(() => {
      container.scrollLeft = canvasX * scale - pointerX;
      container.scrollTop = canvasY * scale - pointerY;
    });
  }

  function handleFitZoom() {
    const scrollWidth = editorScrollRef.current?.clientWidth || 0;
    if (!scrollWidth) {
      setEditorZoom(DEFAULT_EDITOR_ZOOM);
      return;
    }

    setEditorZoom(clampPixelStudioZoom(Math.floor((scrollWidth - 24) / project.size)));
  }

  return (
    <div className="route-stack">
      <section className="panel compact studio-launchpad">
        <div className="studio-launchpad-inline">
          <div className="studio-launchpad-copy">
            <span className="eyebrow">Current Prismtek creative tool</span>
            <h1 className="page-title">Pixel Studio</h1>
          </div>
          <div className="studio-launchpad-actions">
            <div className="hero-actions">
              <a className="button primary" href="#pixel-workspace">
                Start drawing
              </a>
              <a className="button secondary" href="#studio-export">
                Import or export
              </a>
              <button className="button ghost" type="button" onClick={handleDownloadProject}>
                Download project JSON
              </button>
            </div>
            <p className="studio-helper-copy studio-helper-copy--muted">{exportAccessSummary}</p>
            <div className="status-chip-row">
              <span className="status-chip muted">{project.size}x{project.size} canvas</span>
              <span className="status-chip muted">{project.frames.length} frame(s)</span>
              <span className="status-chip muted">{paintedPixels} painted pixels</span>
              <span className="status-chip muted">{project.palette.length} palette slots</span>
            </div>
          </div>
        </div>
        {saveMessage ? (
          <div className="status-banner secondary" aria-live="polite">
            {saveMessage}
          </div>
        ) : null}
        {saveError ? <div className="chat-error">{saveError}</div> : null}
      </section>

      <section className="studio-grid studio-grid-wide">
        <div className="studio-editor-column">
          <section className="panel compact" id="pixel-workspace">
            <div className="studio-section-top">
              <div>
                <h2 className="section-title">Workspace</h2>
                <p className="section-body">
                  Paint on the grid, adjust color on the right, and keep the live loop preview close
                  enough to read while you edit.
                </p>
              </div>
              <div className="studio-zoom-cluster">
                <button
                  className="button ghost compact"
                  type="button"
                  onClick={() => setEditorZoom((current) => clampPixelStudioZoom(current - 2))}
                >
                  -
                </button>
                <label className="studio-zoom-slider" htmlFor="pixel-editor-zoom">
                  <span className="chat-label">Zoom</span>
                  <input
                    id="pixel-editor-zoom"
                    type="range"
                    min={MIN_EDITOR_ZOOM}
                    max={MAX_EDITOR_ZOOM}
                    step={1}
                    value={editorZoom}
                    onChange={(event) => setEditorZoom(clampPixelStudioZoom(Number(event.target.value)))}
                  />
                </label>
                <button
                  className="button ghost compact"
                  type="button"
                  onClick={() => setEditorZoom((current) => clampPixelStudioZoom(current + 2))}
                >
                  +
                </button>
                <button className="button secondary compact" type="button" onClick={handleFitZoom}>
                  Fit
                </button>
              </div>
            </div>

            <div className="studio-workbench-grid">
              <div className="studio-stage-stack">
                <div className="pixel-editor-status studio-workspace-status">
                  <span className="status-chip muted">Tool: {activeTool.label}</span>
                  <span className="status-chip muted">Pixel size: {activePixelSize}px</span>
                  <span className="status-chip muted">Zoom: {editorZoom}px</span>
                  <span className="status-chip muted">
                    Frame: {activeFrameIndex + 1} / {project.frames.length}
                  </span>
                  <span className="status-chip muted">
                    Selection:{" "}
                    {activeSelectionCount
                      ? `${activeSelectionCount} px`
                      : tool === "lasso" && lassoPoints.length
                        ? `${lassoPoints.length} points`
                        : selectionKind === "none"
                          ? "None"
                          : "Ready"}
                  </span>
                  <span className="status-chip muted">Undo: {undoStack.length}</span>
                  <span className="status-chip muted">Preview: Space</span>
                </div>

                <div
                  className="pixel-editor-scroll studio-canvas-stage"
                  ref={editorScrollRef}
                  onWheel={handleEditorWheel}
                  onPointerUp={finishPaintStroke}
                  onPointerLeave={finishPaintStroke}
                  onPointerCancel={finishPaintStroke}
                  aria-label="Pixel Studio canvas workspace. Hover and use the scroll wheel to zoom."
                >
                  <div
                    className={`pixel-editor-grid ${project.showGrid ? "" : "pixel-editor-grid-flat"}`}
                    style={editorGridStyle}
                  >
                    {activeFrame.pixels.map((color, index) => (
                      <button
                        className={`pixel-cell ${color ? "filled" : "empty"} ${
                          selectedPixelSet.has(index) || lassoPreviewSet.has(index) ? "selected" : ""
                        } ${lassoPointSet.has(index) ? "lasso-point" : ""}`}
                        key={`${project.size}-${activeFrame.id}-${index}`}
                        type="button"
                        style={{ backgroundColor: color || undefined }}
                        onPointerDown={(event) => {
                          event.preventDefault();
                          if (tool === "brush" || tool === "eraser") {
                            beginPaintStroke();
                            setIsPainting(true);
                            lastPaintedIndexRef.current = index;
                            applyPixel(index);
                            return;
                          }

                          finishPaintStroke();
                          applyPixel(index, { recordHistory: tool === "fill" });
                        }}
                        onPointerEnter={() => {
                          if (
                            (tool === "brush" || tool === "eraser") &&
                            isPainting &&
                            lastPaintedIndexRef.current !== index
                          ) {
                            lastPaintedIndexRef.current = index;
                            applyPixel(index);
                          }
                        }}
                        aria-label={`Pixel ${index + 1}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="studio-quick-tip-row studio-group-tips">
                  {studioQuickTips.map((tip) => (
                    <span className="status-chip muted" key={tip}>
                      {tip}
                    </span>
                  ))}
                </div>

                <div className="studio-controls-grid">
                  <div className="studio-toolbar-group studio-group-tools">
                    <span className="chat-label">Tools</span>
                    <div className="studio-tool-grid">
                      {studioTools.map((item) => (
                        <button
                          className={`button ${tool === item.id ? "primary" : "ghost"} compact`}
                          key={item.id}
                          type="button"
                          onClick={() => setTool(item.id)}
                          aria-pressed={tool === item.id}
                          title={`${item.label} (${item.shortcut})`}
                        >
                          {item.label} <span className="button-meta">{item.shortcut}</span>
                        </button>
                      ))}
                    </div>
                    <div className="studio-tool-callout">
                      <div className="studio-tool-callout-top">
                        <span className="chat-label">Active tool</span>
                        <span className="status-chip muted">{activeToolHelp.title}</span>
                      </div>
                      <p className="studio-helper-copy">{activeToolHelp.body}</p>
                      <p className="studio-helper-copy studio-helper-copy--muted">
                        {activeToolHelp.detail}
                      </p>
                    </div>
                  </div>

                  <div className="studio-toolbar-group studio-group-tool-settings">
                    <span className="chat-label">Active tool settings</span>
                    {tool === "brush" ? (
                      <>
                        <div className="tool-row">
                          {SUPPORTED_BRUSH_SIZES.map((size) => (
                            <button
                              className={`button ${project.brushSize === size ? "secondary" : "ghost"} compact`}
                              key={`brush-${size}`}
                              type="button"
                              onClick={() =>
                                setProject((current) => ({ ...current, brushSize: size as PixelStudioBrushSize }))
                              }
                            >
                              {size}px brush
                            </button>
                          ))}
                        </div>
                        <p className="studio-helper-copy studio-helper-copy--muted">
                          Brush size is measured in pixels and only affects the paint tool.
                        </p>
                      </>
                    ) : null}
                    {tool === "eraser" ? (
                      <>
                        <div className="tool-row">
                          {SUPPORTED_BRUSH_SIZES.map((size) => (
                            <button
                              className={`button ${project.eraserSize === size ? "secondary" : "ghost"} compact`}
                              key={`eraser-${size}`}
                              type="button"
                              onClick={() =>
                                setProject((current) => ({ ...current, eraserSize: size as PixelStudioBrushSize }))
                              }
                            >
                              {size}px eraser
                            </button>
                          ))}
                        </div>
                        <p className="studio-helper-copy studio-helper-copy--muted">
                          Eraser size is separate so cleanup can stay precise even if your brush is large.
                        </p>
                      </>
                    ) : null}
                    {tool === "magic-wand" ? (
                      <p className="studio-helper-copy studio-helper-copy--muted">
                        Click a color island to select it, then switch to brush, fill, or eraser and
                        edit only inside the active selection.
                      </p>
                    ) : null}
                    {tool === "lasso" ? (
                      <p className="studio-helper-copy studio-helper-copy--muted">
                        Click several points around the shape, then press Enter, click the first point,
                        or use Close lasso to turn the path into a selection.
                      </p>
                    ) : null}
                    {tool === "eyedropper" ? (
                      <p className="studio-helper-copy studio-helper-copy--muted">
                        Click any painted pixel to copy that color into the current palette slot.
                      </p>
                    ) : null}
                    {tool === "fill" ? (
                      <p className="studio-helper-copy studio-helper-copy--muted">
                        Fill uses the current color and respects any active selection you already made.
                      </p>
                    ) : null}
                  </div>

                  <div className="studio-toolbar-group studio-group-history">
                    <span className="chat-label">History and selection</span>
                    <div className="tool-row">
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={handleUndo}
                        disabled={!undoStack.length}
                      >
                        Undo <span className="button-meta">Ctrl/Cmd + Z</span>
                      </button>
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={handleRedo}
                        disabled={!redoStack.length}
                      >
                        Redo <span className="button-meta">Shift + Z</span>
                      </button>
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={clearSelection}
                        disabled={!activeSelectionCount && !lassoPoints.length}
                      >
                        Clear selection
                      </button>
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={() => finishLassoSelection()}
                        disabled={tool !== "lasso" || lassoPoints.length < 3}
                      >
                        Close lasso
                      </button>
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={eraseSelection}
                        disabled={!activeSelectionCount}
                      >
                        Erase selection
                      </button>
                    </div>
                  </div>

                  <div className="studio-toolbar-group studio-group-transforms">
                    <span className="chat-label">Frame transforms</span>
                    <div className="studio-transform-grid">
                      {studioTransforms.map((item) => (
                        <button
                          className="button ghost compact"
                          key={item.id}
                          type="button"
                          onClick={() => handleFrameTransform(item.id)}
                        >
                          {item.label}
                        </button>
                      ))}
                      <button
                        className="button ghost compact"
                        type="button"
                        onClick={() => {
                          updateProject(
                            updateProjectFrame(project, activeFrame.id, (frame) => ({
                              ...frame,
                              pixels: Array.from({ length: project.size * project.size }, () => "")
                            })),
                            { recordHistory: true }
                          );
                        }}
                      >
                        Clear frame
                      </button>
                    </div>
                  </div>

                  <div className="studio-toolbar-group studio-group-size">
                    <span className="chat-label">Canvas size</span>
                    <div className="tool-row">
                      {SUPPORTED_PIXEL_SIZES.map((size) => (
                        <button
                          className={`button ${project.size === size ? "secondary" : "ghost"} compact`}
                          key={size}
                          type="button"
                          onClick={() =>
                            updateProject(resizeProjectFrames(project, size), {
                              recordHistory: true,
                              clearSelection: true
                            })
                          }
                        >
                          {size}x{size}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="studio-support-stack">
                <div className="studio-toolbar-group">
                  <div className="studio-tool-callout-top">
                    <span className="chat-label">Current color</span>
                    <span className="status-chip muted">{project.currentColor}</span>
                  </div>
                  <label className="chat-label" htmlFor="pixel-current-color">
                    Edit active color
                  </label>
                  <div className="color-row">
                    <input
                      id="pixel-current-color"
                      className="color-picker"
                      type="color"
                      value={project.currentColor}
                      onChange={(event) => {
                        const nextColor = event.target.value.toLowerCase();
                        setProject((current) => ({
                          ...current,
                          currentColor: nextColor,
                          palette: mergePalette(current.palette, [nextColor])
                        }));
                      }}
                    />
                    <span className="operator-meta">Active swatch</span>
                  </div>
                  <div className="palette-grid">
                    {project.palette.map((color) => (
                      <button
                        className={`palette-swatch ${project.currentColor === color ? "active" : ""}`}
                        key={color}
                        type="button"
                        style={{ backgroundColor: color }}
                        onClick={() => setProject((current) => ({ ...current, currentColor: color }))}
                        aria-label={`Use ${color}`}
                      />
                    ))}
                  </div>
                  <p className="studio-helper-copy studio-helper-copy--muted">
                    Keep your palette visible while you draw. Pick a swatch here or use the
                    eyedropper right on the canvas.
                  </p>
                </div>

                <div className="studio-toolbar-group">
                  <div className="studio-tool-callout-top">
                    <span className="chat-label">Preview and timeline</span>
                    <span className="status-chip muted">{project.frames.length} frames</span>
                  </div>
                  <div className="studio-preview-grid studio-preview-grid-compact">
                    <div className="pixel-preview-shell">
                      <span className="pixel-preview-label">Current frame</span>
                      <canvas ref={editorPreviewRef} className="pixel-preview-canvas" />
                    </div>
                    <div className="pixel-preview-shell">
                      <span className="pixel-preview-label">Loop preview</span>
                      <canvas ref={animationPreviewRef} className="pixel-preview-canvas" />
                    </div>
                  </div>
                  <div className="tool-row">
                    <button className="button compact primary" type="button" onClick={() => setIsPlaying((current) => !current)}>
                      {isPlaying ? "Pause preview" : "Play preview"}
                    </button>
                    <button
                      className="button compact ghost"
                      type="button"
                      onClick={() => {
                        setPreviewFrameIndex(activeFrameIndex);
                        setIsPlaying(false);
                      }}
                    >
                      Focus current
                    </button>
                    {SUPPORTED_ANIMATION_SPEEDS.map((speed) => (
                      <button
                        className={`button compact ${project.animationSpeed === speed ? "secondary" : "ghost"}`}
                        key={`speed-${speed}`}
                        type="button"
                        onClick={() =>
                          setProject((current) => ({ ...current, animationSpeed: speed as PixelStudioAnimationSpeed }))
                        }
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>
                  <div className="builder-form-grid">
                    <label className="builder-field">
                      <span className="chat-label">Frame name</span>
                      <input
                        className="chat-input short"
                        value={activeFrame.name}
                        onChange={(event) => updateProject(renameProjectFrame(project, activeFrame.id, event.target.value))}
                      />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Frame duration</span>
                      <input
                        className="chat-input short"
                        type="number"
                        min="80"
                        max="600"
                        step="20"
                        value={activeFrame.durationMs}
                        onChange={(event) =>
                          updateProject(updateProjectFrameDuration(project, activeFrame.id, Number(event.target.value)))
                        }
                      />
                    </label>
                  </div>
                  <div className="hero-actions">
                    <button className="button compact secondary" type="button" onClick={() => updateProject(addBlankProjectFrame(project))}>
                      Add frame
                    </button>
                    <button className="button compact ghost" type="button" onClick={() => updateProject(duplicateProjectFrame(project, activeFrame.id))}>
                      Duplicate
                    </button>
                    <button className="button compact ghost" type="button" onClick={() => updateProject(removeProjectFrame(project, activeFrame.id))}>
                      Remove
                    </button>
                  </div>
                  <div className="timeline-list timeline-list-compact">
                    {project.frames.map((frame, index) => (
                      <button
                        key={frame.id}
                        type="button"
                        className={`timeline-item ${frame.id === activeFrame.id ? "active" : ""}`}
                        onClick={() => {
                          setProject((current) => ({ ...current, activeFrameId: frame.id }));
                          setPreviewFrameIndex(index);
                          setIsPlaying(false);
                        }}
                      >
                        <img className="timeline-item-preview" src={framePreviewUrls.get(frame.id)} alt="" />
                        <div className="timeline-item-body">
                          <div className="timeline-item-title">
                            <strong>{frame.name}</strong>
                            <span>{frame.durationMs}ms</span>
                          </div>
                          <span className="timeline-item-meta">{frame.pixels.filter(Boolean).length} painted px</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="studio-toolbar-group">
                  <span className="chat-label">Workspace settings</span>
                  <div className="studio-toggle-grid studio-toggle-grid-compact">
                    <label className="studio-toggle">
                      <input
                        type="checkbox"
                        checked={project.mirrorMode}
                        onChange={(event) =>
                          setProject((current) => ({ ...current, mirrorMode: event.target.checked }))
                        }
                      />
                      <span>Mirror draw</span>
                    </label>
                    <label className="studio-toggle">
                      <input
                        type="checkbox"
                        checked={project.onionSkin}
                        onChange={(event) =>
                          setProject((current) => ({ ...current, onionSkin: event.target.checked }))
                        }
                      />
                      <span>Onion skin</span>
                    </label>
                    <label className="studio-toggle">
                      <input
                        type="checkbox"
                        checked={project.showGrid}
                        onChange={(event) =>
                          setProject((current) => ({ ...current, showGrid: event.target.checked }))
                        }
                      />
                      <span>Grid lines</span>
                    </label>
                    <label className="studio-toggle">
                      <input
                        type="checkbox"
                        checked={project.reducedMotion}
                        onChange={(event) =>
                          setProject((current) => ({ ...current, reducedMotion: event.target.checked }))
                        }
                      />
                      <span>Reduced motion</span>
                    </label>
                  </div>
                </div>
              </div>
              </div>
          </section>

        </div>

        <div className="studio-sidebar">
          <section className="panel compact">
            <h2 className="section-title">Project details</h2>
            <p className="section-body">
              Set the title, author tag, and Memory Wall note that travel with your sprite.
            </p>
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

          <section className="panel compact" id="studio-export">
            <h2 className="section-title">Import, export, and publish</h2>
            <p className="section-body">
              Import source art, export finished files once you are signed in, or publish straight
              to Memory Wall. Sprite-sheet and GIF export use the same timeline you see in the
              workbench.
            </p>
            <div className="studio-action-stack">
              <label className="button ghost compact upload-button">
                {isImporting === "png" ? "Importing PNG..." : "Import PNG to current frame"}
                <input type="file" accept="image/png" onChange={(event) => void handleImportPng(event)} />
              </label>
              <label className={`button ghost compact upload-button${canImportGif ? "" : " is-disabled"}`}>
                {isImporting === "gif" ? "Importing GIF..." : "Import GIF as frames"}
                <input
                  type="file"
                  accept="image/gif"
                  disabled={!canImportGif}
                  onChange={(event) => void handleImportGif(event)}
                />
              </label>
              <label className="button ghost compact upload-button">
                {isImporting === "project" ? "Importing project..." : "Import project JSON"}
                <input type="file" accept="application/json" onChange={(event) => void handleImportProject(event)} />
              </label>
            </div>

            <div className="studio-import-note">
              {canImportGif
                ? "GIF import scales frames to the current canvas size. Change canvas size first if you want a different extracted sprite-sheet size."
                : "Animated GIF import needs a browser that supports ImageDecoder. PNG import still works everywhere Pixel Studio runs."}
            </div>

            <div className="studio-export-grid">
              <button
                className="button primary"
                type="button"
                onClick={handleDownloadCurrent}
                disabled={!canExportAssets || Boolean(isExporting || isImporting)}
              >
                Export current PNG
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={handleDownloadSheet}
                disabled={!canExportAssets || Boolean(isExporting || isImporting)}
              >
                Export sprite sheet PNG
              </button>
              <button
                className="button ghost"
                type="button"
                onClick={() => void handleDownloadGif()}
                disabled={!canExportAssets || Boolean(isExporting || isImporting)}
              >
                {isExporting === "gif" ? "Building GIF..." : "Export animated GIF"}
              </button>
            </div>

            {!canExportAssets ? (
              <div className="status-banner secondary">
                Create a Prismtek account to unlock PNG and GIF downloads for your creations.
                <div className="hero-actions">
                  <Link className="button primary compact" to="/my-account/">
                    Open My Account
                  </Link>
                </div>
              </div>
            ) : null}

            {accountCheckState === "error" ? (
              <div className="status-banner secondary">
                Account export status could not be checked right now. If export buttons stay locked,
                refresh the page after signing in.
              </div>
            ) : null}

            <div className="studio-action-stack">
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
