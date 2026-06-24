import { useEffect, useRef, useState } from "react";

import { PlayfieldFrame } from "../components/PlayfieldFrame";
import type { ArcadeGameComponentProps } from "../types";
import { useAnimationFrame } from "../useAnimationFrame";
import { useArcade } from "../context";
import {
  PIXEL_SNAKE_EYES,
  PIXEL_SNAKE_HEADS,
  PIXEL_SNAKE_PALETTES,
  PIXEL_SNAKE_PATTERNS,
  PIXEL_SNAKE_PRESETS,
  PIXEL_SNAKE_TRAILS,
  loadPixelSnakeAppearance,
  resolvePixelSnakePalette,
  savePixelSnakeAppearance,
  type PixelSnakeAppearance
} from "./pixel-snake/cosmetics";
import {
  buildPixelSnakeScene,
  renderPixelSnakeScene,
  type PixelSnakeSpriteSet
} from "./pixel-snake/render";
import { usePixelSnakeLive } from "./pixel-snake/usePixelSnakeLive";

const WIDTH = 720;
const HEIGHT = 720;

type SpriteMap = PixelSnakeSpriteSet;

type PointerLikeEvent = {
  clientX: number;
  clientY: number;
  currentTarget: HTMLDivElement;
  preventDefault: () => void;
};

function createEmptySprites(): SpriteMap {
  return {
    floorTile: null,
    borderTile: null,
    pellet: null
  };
}

function computeHighlight(kills: number, placement: number | null | undefined) {
  if (placement === 1) {
    return "Arena winner";
  }
  if (kills >= 4) {
    return "Predator run";
  }
  return "Live contender";
}

function matchesPreset(presetAppearance: PixelSnakeAppearance, appearance: PixelSnakeAppearance) {
  return (
    presetAppearance.paletteId === appearance.paletteId &&
    presetAppearance.patternId === appearance.patternId &&
    presetAppearance.headId === appearance.headId &&
    presetAppearance.eyesId === appearance.eyesId &&
    presetAppearance.trailId === appearance.trailId
  );
}

export function PixelSnakeGame({
  personalBest,
  restartToken,
  onComplete,
  playEffect
}: ArcadeGameComponentProps<"pixel-snake">) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controlsRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
    pointerAngle: null as number | null
  });
  const localInputRef = useRef({
    angle: 0,
    boost: false
  });
  const [sprites, setSprites] = useState<SpriteMap>(createEmptySprites);
  const { localState } = useArcade();
  const playerKey = localState.profile.playerId || "guest";
  const [appearance, setAppearance] = useState<PixelSnakeAppearance>(() =>
    loadPixelSnakeAppearance(playerKey)
  );
  const [queuedForArena, setQueuedForArena] = useState(false);

  const { snapshotBufferRef, hud, sendInput } = usePixelSnakeLive({
    enabled: queuedForArena,
    restartToken,
    playerId: localState.profile.playerId,
    displayName: localState.profile.displayName,
    onMatchOver(message) {
      setQueuedForArena(false);
      if ((message.stats.placement ?? 99) === 1) {
        playEffect("success");
      } else {
        playEffect("impact");
      }

      onComplete({
        gameId: "pixel-snake",
        runId: message.proofRef,
        proofRef: message.proofRef,
        score: message.score,
        endedAt: message.endedAt,
        mode: "live-ranked",
        stats: message.stats,
        summary: `Placed #${message.stats.placement ?? "--"} with ${message.stats.kills} takedowns and peak mass ${Math.round(message.stats.topLength)} in the live arena.`,
        highlight: computeHighlight(message.stats.kills, message.stats.placement)
      });
    }
  });

  useEffect(() => {
    setAppearance(loadPixelSnakeAppearance(playerKey));
  }, [playerKey]);

  useEffect(() => {
    savePixelSnakeAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    if (hud.connectionState === "error") {
      setQueuedForArena(false);
    }
  }, [hud.connectionState]);

  useEffect(() => {
    setQueuedForArena(false);
    snapshotBufferRef.current = [];
    controlsRef.current = {
      left: false,
      right: false,
      up: false,
      down: false,
      boost: false,
      pointerAngle: null
    };
    localInputRef.current = {
      angle: 0,
      boost: false
    };
  }, [restartToken, snapshotBufferRef]);

  useEffect(() => {
    if (!queuedForArena) {
      snapshotBufferRef.current = [];
    }
  }, [queuedForArena, snapshotBufferRef]);

  useEffect(() => {
    const floorTile = new Image();
    const borderTile = new Image();
    const pellet = new Image();
    let pending = 3;
    let cancelled = false;

    const handleLoad = () => {
      pending -= 1;
      if (!cancelled && pending <= 0) {
        setSprites({
          floorTile,
          borderTile,
          pellet
        });
      }
    };

    floorTile.addEventListener("load", handleLoad);
    borderTile.addEventListener("load", handleLoad);
    pellet.addEventListener("load", handleLoad);

    floorTile.src = "/arcade/pixel-snake/live-floor-tile.png";
    borderTile.src = "/arcade/pixel-snake/live-border-tile.png";
    pellet.src = "/arcade/pixel-snake/live-pellet.png";

    return () => {
      cancelled = true;
      floorTile.removeEventListener("load", handleLoad);
      borderTile.removeEventListener("load", handleLoad);
      pellet.removeEventListener("load", handleLoad);
    };
  }, []);

  useEffect(() => {
    const handledKeys = new Set([
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "a",
      "A",
      "d",
      "D",
      "w",
      "W",
      "s",
      "S",
      "Shift",
      " ",
      "Spacebar"
    ]);

    const setKey = (value: boolean) => (event: KeyboardEvent) => {
      const isSpace = event.code === "Space" || event.key === " " || event.key === "Spacebar";
      const shouldHandle = isSpace || handledKeys.has(event.key);
      if (shouldHandle) {
        event.preventDefault();
      }

      switch (event.key) {
        case "ArrowLeft":
        case "a":
        case "A":
          controlsRef.current.left = value;
          break;
        case "ArrowRight":
        case "d":
        case "D":
          controlsRef.current.right = value;
          break;
        case "ArrowUp":
        case "w":
        case "W":
          controlsRef.current.up = value;
          break;
        case "ArrowDown":
        case "s":
        case "S":
          controlsRef.current.down = value;
          break;
        case "Shift":
          controlsRef.current.boost = value;
          break;
      }

      if (event.code === "Space" || event.key === " " || event.key === "Spacebar") {
        controlsRef.current.boost = value;
      }
    };

    const down = setKey(true);
    const up = setKey(false);
    const clearControls = () => {
      controlsRef.current.left = false;
      controlsRef.current.right = false;
      controlsRef.current.up = false;
      controlsRef.current.down = false;
      controlsRef.current.boost = false;
      controlsRef.current.pointerAngle = null;
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clearControls);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clearControls);
    };
  }, []);

  function updatePointerAngle(event: PointerLikeEvent) {
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    controlsRef.current.pointerAngle = Math.atan2(y, x);
  }

  useAnimationFrame(true, () => {
    const directionalAngle = (() => {
      const dx = (controlsRef.current.right ? 1 : 0) - (controlsRef.current.left ? 1 : 0);
      const dy = (controlsRef.current.down ? 1 : 0) - (controlsRef.current.up ? 1 : 0);
      if (dx !== 0 || dy !== 0) {
        return Math.atan2(dy, dx);
      }
      if (controlsRef.current.pointerAngle !== null) {
        return controlsRef.current.pointerAngle;
      }
      return localInputRef.current.angle;
    })();

    localInputRef.current = {
      angle: directionalAngle,
      boost: controlsRef.current.boost
    };
    if (queuedForArena) {
      sendInput(localInputRef.current);
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const scene = buildPixelSnakeScene(snapshotBufferRef.current, Date.now(), localInputRef.current);
    renderPixelSnakeScene(context, WIDTH, HEIGHT, scene, sprites, {
      localAppearance: appearance
    });

    if (!scene || hud.connectionState !== "live") {
      context.fillStyle = "rgba(3, 7, 14, 0.72)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#f5f7ff";
      context.textAlign = "center";
      context.font = "20px 'Press Start 2P'";
      const title = !queuedForArena
        ? "Live ranked ready"
        : hud.connectionState === "matchmaking"
          ? "Queueing live arena"
          : hud.connectionState === "reconnecting"
            ? "Reconnecting"
            : hud.connectionState === "connecting"
              ? "Joining room"
              : hud.connectionState === "error"
                ? "Connection lost"
                : "Live room";
      context.fillText(title, WIDTH / 2, HEIGHT / 2 - 18);
      context.font = "18px 'Space Grotesk'";
      context.fillStyle = "rgba(245, 247, 255, 0.84)";
      const subtitle = !queuedForArena
        ? "Review your loadout below, then join when you are ready."
        : hud.error ?? "Real players join this room live on prismtek.dev.";
      context.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 20);
    }
  });

  const activePalette = resolvePixelSnakePalette(appearance);
  const matchedPresetId =
    PIXEL_SNAKE_PRESETS.find((preset) => matchesPreset(preset.appearance, appearance))?.id ?? "";
  const canCustomize = !queuedForArena;

  const garagePanel = canCustomize ? (
    <div
      className="panel compact"
      style={{
        marginTop: 12,
        display: "grid",
        gap: 12,
        background: "rgba(5, 10, 18, 0.88)",
        borderColor: activePalette.primary
      }}
    >
      <div className="pixel-snake-live-banner-copy">
        <strong>Snake garage</strong>
        <span>Choose your loadout before joining. Cosmetics lock as soon as you enter the queue.</span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {PIXEL_SNAKE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            className={matchedPresetId === preset.id ? "button primary compact" : "button ghost compact"}
            type="button"
            onClick={() => {
              setAppearance(preset.appearance);
            }}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(132px, 1fr))",
          gap: 10
        }}
      >
        <label style={{ display: "grid", gap: 6 }}>
          <span className="status-chip muted">Palette</span>
          <select
            value={appearance.paletteId}
            onChange={(event) => {
              setAppearance((current) => ({ ...current, paletteId: event.target.value }));
            }}
          >
            {PIXEL_SNAKE_PALETTES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="status-chip muted">Pattern</span>
          <select
            value={appearance.patternId}
            onChange={(event) => {
              setAppearance((current) => ({ ...current, patternId: event.target.value }));
            }}
          >
            {PIXEL_SNAKE_PATTERNS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="status-chip muted">Head</span>
          <select
            value={appearance.headId}
            onChange={(event) => {
              setAppearance((current) => ({ ...current, headId: event.target.value }));
            }}
          >
            {PIXEL_SNAKE_HEADS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="status-chip muted">Eyes</span>
          <select
            value={appearance.eyesId}
            onChange={(event) => {
              setAppearance((current) => ({ ...current, eyesId: event.target.value }));
            }}
          >
            {PIXEL_SNAKE_EYES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="status-chip muted">Trail</span>
          <select
            value={appearance.trailId}
            onChange={(event) => {
              setAppearance((current) => ({ ...current, trailId: event.target.value }));
            }}
          >
            {PIXEL_SNAKE_TRAILS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button
          className="button primary"
          type="button"
          onClick={() => {
            snapshotBufferRef.current = [];
            setQueuedForArena(true);
          }}
        >
          {hud.error ? "Retry live arena" : "Join live arena"}
        </button>
        <span className="status-chip muted">Space = boost • drag = steer • cosmetics lock on join</span>
      </div>
    </div>
  ) : (
    <div
      className="panel compact"
      style={{
        marginTop: 12,
        display: "flex",
        gap: 12,
        flexWrap: "wrap",
        alignItems: "center",
        background: "rgba(5, 10, 18, 0.82)",
        borderColor: activePalette.primary
      }}
    >
      <span className="status-chip muted">Loadout locked for this queue</span>
      <span className="status-chip muted">{activePalette.name}</span>
      <button
        className="button ghost compact"
        type="button"
        onClick={() => {
          setQueuedForArena(false);
        }}
      >
        Leave queue
      </button>
    </div>
  );

  return (
    <PlayfieldFrame
      title="Live Ranked"
      subtitle="Server-authoritative PvP with real players, live rooms, and death-drop scrambles."
      metrics={[
        { label: "Room", value: hud.roomCode ?? (queuedForArena ? "Queue" : "Ready") },
        { label: "Players", value: hud.playersAlive || "--" },
        { label: "Mass", value: Math.round(hud.mass) },
        { label: "PB", value: personalBest ?? "--" }
      ]}
      footer={
        <div className="arcade-touch-row pixel-snake-live-footer" style={{ touchAction: "none" }}>
          <div className="pixel-snake-live-statusbar">
            <span className={`status-chip ${hud.connectionState === "live" ? "ok" : "muted"}`}>
              {!queuedForArena
                ? "Pre-join"
                : hud.connectionState === "live"
                  ? "Live PvP"
                  : hud.connectionState === "match-over"
                    ? "Match over"
                    : hud.connectionState}
            </span>
            <span className="status-chip muted">Kills {hud.kills}</span>
            <span className="status-chip muted">Placement {hud.placement ?? "--"}</span>
            <span className="status-chip muted">Ping {hud.pingMs ?? "--"}ms</span>
          </div>
          <div className="arcade-touch-controls" style={{ touchAction: "none" }}>
            <button
              className="arcade-touch-button"
              type="button"
              style={{ touchAction: "none" }}
              onPointerDown={(event) => {
                event.preventDefault();
                controlsRef.current.left = true;
              }}
              onPointerUp={(event) => {
                event.preventDefault();
                controlsRef.current.left = false;
              }}
              onPointerCancel={() => {
                controlsRef.current.left = false;
              }}
              onPointerLeave={() => {
                controlsRef.current.left = false;
              }}
            >
              Left
            </button>
            <button
              className="arcade-touch-button"
              type="button"
              style={{ touchAction: "none" }}
              onPointerDown={(event) => {
                event.preventDefault();
                controlsRef.current.boost = true;
              }}
              onPointerUp={(event) => {
                event.preventDefault();
                controlsRef.current.boost = false;
              }}
              onPointerCancel={() => {
                controlsRef.current.boost = false;
              }}
              onPointerLeave={() => {
                controlsRef.current.boost = false;
              }}
            >
              Boost
            </button>
            <button
              className="arcade-touch-button"
              type="button"
              style={{ touchAction: "none" }}
              onPointerDown={(event) => {
                event.preventDefault();
                controlsRef.current.right = true;
              }}
              onPointerUp={(event) => {
                event.preventDefault();
                controlsRef.current.right = false;
              }}
              onPointerCancel={() => {
                controlsRef.current.right = false;
              }}
              onPointerLeave={() => {
                controlsRef.current.right = false;
              }}
            >
              Right
            </button>
          </div>
        </div>
      }
    >
      <div className="pixel-snake-live-shell">
        <div className="pixel-snake-live-banner">
          <div className="pixel-snake-live-banner-copy">
            <strong>Live arena</strong>
            <span>Real people only. Ranked runs post from server-authored room summaries.</span>
          </div>
          <div className="pixel-snake-live-banner-copy">
            <strong>Controls</strong>
            <span>Drag to aim, press Space to boost, or use the touch buttons without scrolling the page.</span>
          </div>
        </div>

        <div
          className="pixel-snake-live-canvas-shell"
          style={{ touchAction: "none", overscrollBehavior: "contain", userSelect: "none", WebkitUserSelect: "none" }}
          onContextMenu={(event) => {
            event.preventDefault();
          }}
          onPointerDown={(event) => {
            updatePointerAngle(event);
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (event.buttons !== 0 || event.pointerType !== "mouse") {
              updatePointerAngle(event);
            }
          }}
          onPointerUp={(event) => {
            event.preventDefault();
            event.currentTarget.releasePointerCapture?.(event.pointerId);
          }}
          onPointerCancel={(event) => {
            event.preventDefault();
            controlsRef.current.pointerAngle = null;
            event.currentTarget.releasePointerCapture?.(event.pointerId);
          }}
          onPointerLeave={() => {
            controlsRef.current.pointerAngle = null;
          }}
        >
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            className="arcade-canvas"
            style={{ imageRendering: "pixelated", touchAction: "none" }}
          />
        </div>

        {hud.latestEvent ? <div className="arcade-native-stage-note">{hud.latestEvent}</div> : null}

        {garagePanel}
      </div>
    </PlayfieldFrame>
  );
}
