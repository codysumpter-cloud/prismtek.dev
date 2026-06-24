import { useEffect, useRef, useState } from "react";

import { computeCanonicalScore, createRunId } from "../shared";
import { PlayfieldFrame } from "../components/PlayfieldFrame";
import type { ArcadeGameComponentProps } from "../types";
import { useAnimationFrame } from "../useAnimationFrame";

const WIDTH = 420;
const HEIGHT = 620;
const BLOCK_HEIGHT = 18;

type Layer = {
  x: number;
  width: number;
  y: number;
  color: string;
};

type StackerState = {
  status: "ready" | "running" | "ended";
  layers: Layer[];
  currentX: number;
  currentWidth: number;
  direction: 1 | -1;
  speed: number;
  layersPlaced: number;
  perfectPlacements: number;
  stabilityBonuses: number;
  wobbles: number;
};

function createInitialState(): StackerState {
  return {
    status: "ready",
    layers: [{ x: 110, width: 200, y: HEIGHT - 90, color: "#7ce2ff" }],
    currentX: 20,
    currentWidth: 200,
    direction: 1,
    speed: 140,
    layersPlaced: 0,
    perfectPlacements: 0,
    stabilityBonuses: 0,
    wobbles: 0
  };
}

export function PixelStackerGame({
  challengeId,
  restartToken,
  personalBest,
  onComplete,
  playEffect
}: ArcadeGameComponentProps<"pixel-stacker">) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<StackerState>(createInitialState());
  const [renderState, setRenderState] = useState(createInitialState);

  useEffect(() => {
    const next = createInitialState();
    stateRef.current = next;
    setRenderState(next);
  }, [restartToken]);

  const score = computeCanonicalScore("pixel-stacker", {
    durationMs: renderState.layersPlaced * 650,
    layersPlaced: renderState.layersPlaced,
    perfectPlacements: renderState.perfectPlacements,
    stabilityBonuses: renderState.stabilityBonuses,
    towerHeight: renderState.layersPlaced * BLOCK_HEIGHT,
    wobbles: renderState.wobbles
  });

  const finish = () => {
    const state = stateRef.current;
    if (state.status === "ended") {
      return;
    }
    state.status = "ended";
    playEffect("impact");
    onComplete({
      gameId: "pixel-stacker",
      runId: createRunId(),
      challengeId,
      endedAt: new Date().toISOString(),
      score,
      stats: {
        durationMs: state.layersPlaced * 650,
        layersPlaced: state.layersPlaced,
        perfectPlacements: state.perfectPlacements,
        stabilityBonuses: state.stabilityBonuses,
        towerHeight: state.layersPlaced * BLOCK_HEIGHT,
        wobbles: state.wobbles
      },
      summary: `You stacked ${state.layersPlaced} layers with ${state.perfectPlacements} perfect drops and ${state.stabilityBonuses} stability bonuses before the tower gave out.`,
      highlight: state.perfectPlacements >= 8 ? "Laser-precise tower" : "High-risk tower climb"
    });
    setRenderState({ ...state });
  };

  const lockLayer = () => {
    const state = stateRef.current;
    if (state.status === "ended") {
      return;
    }
    if (state.status === "ready") {
      state.status = "running";
    }

    const topLayer = state.layers[state.layers.length - 1];
    const overlapStart = Math.max(state.currentX, topLayer.x);
    const overlapEnd = Math.min(state.currentX + state.currentWidth, topLayer.x + topLayer.width);
    const overlapWidth = overlapEnd - overlapStart;

    if (overlapWidth <= 10) {
      finish();
      return;
    }

    const miss = Math.abs(topLayer.x - state.currentX);
    if (miss <= 6) {
      state.perfectPlacements += 1;
      state.stabilityBonuses += 1;
      playEffect("success");
    } else {
      state.wobbles += 1;
      playEffect("coin");
    }

    state.layersPlaced += 1;
    state.layers.push({
      x: overlapStart,
      width: overlapWidth,
      y: topLayer.y - BLOCK_HEIGHT,
      color: `hsl(${190 + state.layersPlaced * 12} 80% 65%)`
    });
    state.currentWidth = overlapWidth;
    state.currentX = overlapWidth > WIDTH - 40 ? 20 : WIDTH - overlapWidth - 20;
    state.direction = state.direction === 1 ? -1 : 1;
    state.speed = Math.min(330, state.speed + 12);
    if (state.layers[state.layers.length - 1].y < 80) {
      state.layers = state.layers.map((layer) => ({ ...layer, y: layer.y + BLOCK_HEIGHT }));
    }
    setRenderState({ ...state });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        event.preventDefault();
        lockLayer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useAnimationFrame(renderState.status !== "ended", (deltaMs) => {
    const state = stateRef.current;
    if (state.status === "ready" || state.status === "running") {
      state.currentX += state.direction * state.speed * (deltaMs / 1000);
      const minX = 16;
      const maxX = WIDTH - state.currentWidth - 16;
      if (state.currentX <= minX) {
        state.currentX = minX;
        state.direction = 1;
      }
      if (state.currentX >= maxX) {
        state.currentX = maxX;
        state.direction = -1;
      }
      setRenderState({ ...state });
    }
  });

  useAnimationFrame(true, () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const state = stateRef.current;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#09121f";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#11253d";
    context.fillRect(0, HEIGHT - 70, WIDTH, 70);

    state.layers.forEach((layer) => {
      context.fillStyle = layer.color;
      context.fillRect(layer.x, layer.y, layer.width, BLOCK_HEIGHT);
    });

    if (state.status !== "ended") {
      const currentTop = state.layers[state.layers.length - 1];
      context.fillStyle = "#ffd166";
      context.fillRect(state.currentX, currentTop.y - BLOCK_HEIGHT, state.currentWidth, BLOCK_HEIGHT);
    }

    if (state.status === "ready") {
      context.fillStyle = "rgba(4, 17, 31, 0.58)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#fff";
      context.font = "22px 'Press Start 2P'";
      context.fillText("Drop the slab", 88, 220);
      context.font = "18px 'Space Grotesk'";
      context.fillText("Tap, click, or press Space to lock each layer.", 44, 256);
    }
  });

  return (
    <PlayfieldFrame
      title="Tower Timing"
      subtitle="Perfect drops keep the width. Misses shave the tower."
      metrics={[
        { label: "Score", value: score },
        { label: "Layers", value: renderState.layersPlaced },
        { label: "PB", value: personalBest ?? "--" }
      ]}
      footer={
        <div className="arcade-touch-row">
          <span>Perfects: {renderState.perfectPlacements}</span>
          <button className="arcade-touch-button" type="button" onClick={lockLayer}>
            Drop layer
          </button>
        </div>
      }
    >
      <button type="button" className="arcade-canvas-button" onPointerDown={(event) => { event.preventDefault(); lockLayer(); }}>
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="arcade-canvas" style={{ imageRendering: "pixelated" }} />
      </button>
    </PlayfieldFrame>
  );
}
