import { toFrameDelta } from "../shared/frame-loop.js";

const canvas = document.getElementById("c");
const context = canvas.getContext("2d");
const ui = document.getElementById("ui");
const leaderboardList = document.getElementById("leaderboard-list");
const pauseButton = document.getElementById("pause");
const restartButton = document.getElementById("restart");
const roomLabel = document.getElementById("room-label");
const summaryPanel = document.getElementById("summary-panel");
const summaryScore = document.getElementById("summary-score");
const summaryFloor = document.getElementById("summary-floor");
const summaryBest = document.getElementById("summary-best");
const summaryStatus = document.getElementById("summary-status");

const platform = window.PrismGamePlatform || null;
const TILE = 32;
const ROWS = 15;
const COLS = 10;
const MAX_LIVES = 5;
const BEST_KEY = "crossy_pixel_castle_best_v2";
const THEME_SEED_KEY = new Date().toISOString().slice(0, 10);
const SCORE_API = "/wp-json/prismtek/v1/scores";

const THEMES = [
  {
    name: "Moonstone Keep",
    skyTop: "#0f1735",
    skyBottom: "#1a2347",
    stone: "#313b62",
    trim: "#6e8bff",
    platform: "#8b6f4e",
    chasm: "#0b1023",
    highlight: "#ffd37d",
    projectile: "#ff8e5d",
    treasure: "#ffe16b",
    bounce: "#6df2cc"
  },
  {
    name: "Roseguard Tower",
    skyTop: "#241233",
    skyBottom: "#3b204d",
    stone: "#57375f",
    trim: "#ff8fc4",
    platform: "#946c52",
    chasm: "#140b1b",
    highlight: "#ffd39f",
    projectile: "#ff9a76",
    treasure: "#ffe27e",
    bounce: "#87ffd8"
  },
  {
    name: "Stormglass Spire",
    skyTop: "#091c28",
    skyBottom: "#153448",
    stone: "#2a5160",
    trim: "#76d9ff",
    platform: "#6a755a",
    chasm: "#071318",
    highlight: "#c3f5ff",
    projectile: "#ffb36b",
    treasure: "#fff08d",
    bounce: "#73ffd3"
  },
  {
    name: "Sunforge Bastion",
    skyTop: "#2a1420",
    skyBottom: "#48263a",
    stone: "#6a4559",
    trim: "#ffd27a",
    platform: "#917054",
    chasm: "#150d13",
    highlight: "#fff0b3",
    projectile: "#ff9f54",
    treasure: "#ffe575",
    bounce: "#9af4c8"
  },
  {
    name: "Frostbell Hold",
    skyTop: "#102036",
    skyBottom: "#1d3553",
    stone: "#45607b",
    trim: "#b5e4ff",
    platform: "#708b98",
    chasm: "#08111d",
    highlight: "#e9fbff",
    projectile: "#ffc27a",
    treasure: "#fff3a1",
    bounce: "#8ffff2"
  }
];

const ROOM_TEMPLATES = [
  {
    id: "banner-hall",
    minFloor: 1,
    maxFloor: 2,
    rows: ["safe", "treasure", "safe", "platform", "safe", "bounce", "safe", "treasure", "safe", "platform", "safe", "safe", "safe"]
  },
  {
    id: "lantern-lift",
    minFloor: 1,
    maxFloor: 3,
    rows: ["safe", "safe", "platform", "safe", "treasure", "safe", "bounce", "safe", "platform", "safe", "treasure", "safe", "safe"]
  },
  {
    id: "garden-bridge",
    minFloor: 2,
    maxFloor: 4,
    rows: ["safe", "treasure", "safe", "cannon", "safe", "platform", "safe", "bounce", "safe", "platform", "safe", "treasure", "safe"]
  },
  {
    id: "gear-stairs",
    minFloor: 3,
    maxFloor: 5,
    rows: ["bounce", "safe", "crusher", "safe", "platform", "safe", "treasure", "safe", "cannon", "safe", "platform", "safe", "safe"]
  },
  {
    id: "arrow-keep",
    minFloor: 4,
    rows: ["safe", "treasure", "cannon", "safe", "platform", "safe", "crusher", "bounce", "safe", "cannon", "safe", "platform", "safe"]
  },
  {
    id: "chain-lift",
    minFloor: 4,
    rows: ["treasure", "safe", "platform", "bounce", "safe", "crusher", "safe", "platform", "safe", "cannon", "treasure", "safe", "safe"]
  },
  {
    id: "torch-gallery",
    minFloor: 5,
    rows: ["safe", "platform", "safe", "cannon", "safe", "treasure", "safe", "crusher", "bounce", "safe", "platform", "safe", "treasure"]
  },
  {
    id: "storm-rampart",
    minFloor: 6,
    rows: ["treasure", "safe", "cannon", "safe", "platform", "safe", "crusher", "safe", "bounce", "safe", "cannon", "safe", "platform"]
  }
];

const state = {
  best: Number(localStorage.getItem(BEST_KEY) || 0),
  bestSubmitted: 0,
  score: 0,
  floor: 1,
  lives: MAX_LIVES,
  started: false,
  paused: false,
  over: false,
  lastTimestamp: 0,
  player: {
    x: 4,
    y: 13,
    invulnerable: 0,
    bounceLock: 0
  },
  highestRowReached: 13,
  room: null,
  effects: [],
  message: "Climb the tower.",
  gamepadState: {
    up: false,
    down: false,
    left: false,
    right: false
  }
};

function createSeededRandom(seedText) {
  let seed = 0;
  for (const character of seedText) {
    seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  }

  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function playerRect() {
  return {
    x: state.player.x * TILE + 8,
    y: state.player.y * TILE + 8,
    w: 16,
    h: 16
  };
}

function rectsOverlap(left, right) {
  return left.x < right.x + right.w && left.x + left.w > right.x && left.y < right.y + right.h && left.y + left.h > right.y;
}

function createEmptyRow(kind = "safe") {
  return {
    kind,
    pickups: [],
    bouncePads: [],
    columns: [],
    hazards: []
  };
}

function createPlatformSet(row, floor, random) {
  const speed = 0.88 + floor * 0.05 + random() * 0.08;
  const width = floor >= 7 ? 88 : floor >= 4 ? 96 : 108;
  const count = floor >= 7 ? 3 : 2;
  const spacing = floor >= 6 ? 124 : 146;
  return Array.from({ length: count }, (_, index) => ({
    type: "platform",
    row,
    x: index * spacing + random() * 26,
    width,
    dir: index % 2 === 0 ? 1 : -1,
    speed
  }));
}

function createCrusher(row, floor, random) {
  const columns = [];
  const count = floor >= 8 ? 3 : floor >= 5 ? 2 : 1;
  while (columns.length < count) {
    const column = 1 + Math.floor(random() * 8);
    if (!columns.includes(column)) {
      columns.push(column);
    }
  }
  columns.sort((left, right) => left - right);
  return {
    type: "crusher",
    row,
    columns,
    cycle: Math.max(98, 152 - floor * 3),
    activeFrames: floor >= 6 ? 30 : 22,
    timer: random() * 120
  };
}

function createCannon(row, floor, random) {
  return {
    type: "cannon",
    row,
    dir: random() > 0.5 ? 1 : -1,
    speed: 2.1 + floor * 0.08,
    cooldown: Math.max(58, 102 - floor * 3),
    timer: random() * 56,
    bullets: []
  };
}

function roomSeed(floor) {
  return `${THEME_SEED_KEY}-${floor}`;
}

function createRoom(floor) {
  const random = createSeededRandom(roomSeed(floor));
  const theme = THEMES[(floor - 1) % THEMES.length];
  const eligibleTemplates = ROOM_TEMPLATES.filter(
    (template) =>
      floor >= (template.minFloor ?? 1) && floor <= (template.maxFloor ?? Number.POSITIVE_INFINITY)
  );
  const templatePool = eligibleTemplates.length ? eligibleTemplates : ROOM_TEMPLATES;
  const template = templatePool[Math.floor(random() * templatePool.length)];
  const rows = Array.from({ length: ROWS }, (_, index) => createEmptyRow(index === 0 ? "goal" : index >= 13 ? "safe" : "stone"));
  const hazards = [];

  for (let row = 1; row <= 13; row += 1) {
    const kind = template.rows[row - 1] || "safe";
    const rowState = createEmptyRow(kind);

    if (kind === "platform") {
      rowState.hazards = createPlatformSet(row, floor, random);
      hazards.push(...rowState.hazards);
    } else if (kind === "crusher") {
      const crusher = createCrusher(row, floor, random);
      rowState.columns = crusher.columns;
      rowState.hazards.push(crusher);
      hazards.push(crusher);
    } else if (kind === "cannon") {
      const cannon = createCannon(row, floor, random);
      rowState.hazards.push(cannon);
      hazards.push(cannon);
    } else if (kind === "bounce") {
      rowState.bouncePads = [2 + Math.floor(random() * 2), 6 + Math.floor(random() * 2)];
    } else if (kind === "treasure") {
      const left = 1 + Math.floor(random() * 3);
      const right = 6 + Math.floor(random() * 3);
      rowState.pickups = [left, right];
    }

    rows[row] = rowState;
  }

  rows[0] = createEmptyRow("goal");
  rows[14] = createEmptyRow("start");

  return {
    theme,
    template,
    rows,
    hazards
  };
}

function resetPlayerPosition() {
  state.player.x = 4;
  state.player.y = 13;
  state.player.invulnerable = 0;
  state.player.bounceLock = 0;
  state.highestRowReached = 13;
}

function updateUi() {
  ui.textContent = `Hearts ${state.lives}/${MAX_LIVES} - Score ${state.score} - Floor ${state.floor} - Best ${state.best}`;
  roomLabel.textContent = `${state.room.theme.name} - ${state.room.template.id.replace(/-/g, " ")}`;
}

function updateBest() {
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(BEST_KEY, String(state.best));
  }
}

async function loadLeaderboard() {
  if (!platform) {
    leaderboardList.innerHTML = "<li>Shared boards unavailable.</li>";
    return;
  }

  try {
    const payload = await platform.getLeaderboards("crossy-pixel", {
      limit: 5,
      window: "all-time",
      mode: "castle"
    });
    leaderboardList.innerHTML =
      (payload.entries || [])
        .map((entry) => `<li><span>${entry.playerName}</span><strong>${entry.score}</strong></li>`)
        .join("") || "<li>No tower runs yet.</li>";
  } catch {
    leaderboardList.innerHTML = "<li>Leaderboard unavailable.</li>";
  }
}

async function submitRun(reason) {
  if (state.score <= 0 || state.score <= state.bestSubmitted) {
    return;
  }

  try {
    state.bestSubmitted = state.score;
    if (platform) {
      await platform.submitRun({
        game: "crossy-pixel",
        mode: "castle",
        score: state.score,
        floorsCleared: Math.max(0, state.floor - 1),
        payload: {
          reason,
          heartsLeft: state.lives,
          theme: state.room.theme.name
        }
      });
    } else {
      await fetch(SCORE_API, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          game: "crossy-pixel",
          mode: "castle",
          score: state.score,
          name: localStorage.getItem("pixel_player_name") || "Guest",
          playerKey: localStorage.getItem("pixel_player_key") || ""
        })
      });
    }
    await loadLeaderboard();
  } catch {
    // Keep the run going even if the leaderboard is offline.
  }
}

function addEffect(x, y, color, amount) {
  for (let index = 0; index < amount; index += 1) {
    state.effects.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 2.8,
      vy: (Math.random() - 0.5) * 2.8,
      life: 24 + Math.random() * 18,
      color,
      size: Math.random() > 0.5 ? 4 : 3
    });
  }
}

function hitPlayer(reason) {
  if (state.player.invulnerable > 0 || state.over) {
    return;
  }

  state.lives -= 1;
  state.message = reason;
  addEffect(state.player.x * TILE + 16, state.player.y * TILE + 16, "#ff8f7b", 12);

  if (state.lives <= 0) {
    state.over = true;
    updateBest();
    summaryScore.textContent = String(state.score);
    summaryFloor.textContent = String(Math.max(1, state.floor));
    summaryBest.textContent = String(state.best);
    summaryStatus.textContent = reason;
    summaryPanel.hidden = false;
    void submitRun("game-over");
  } else {
    resetPlayerPosition();
    state.player.invulnerable = 72;
    updateUi();
  }
}

function collectTreasure(rowState) {
  const pickupIndex = rowState.pickups.indexOf(state.player.x);
  if (pickupIndex >= 0) {
    rowState.pickups.splice(pickupIndex, 1);
    state.score += 6 + Math.max(0, state.floor - 1);
    state.message = "Treasure banked.";
    addEffect(state.player.x * TILE + 16, state.player.y * TILE + 16, state.room.theme.treasure, 8);
    updateBest();
    updateUi();
  }
}

function triggerBounce(rowState) {
  if (!rowState.bouncePads.includes(state.player.x) || state.player.bounceLock > 0 || state.player.y <= 0) {
    return;
  }

  state.player.bounceLock = 18;
  state.player.y = Math.max(0, state.player.y - 1);
  state.score += 2;
  state.message = "Bounce pad!";
  addEffect(state.player.x * TILE + 16, state.player.y * TILE + 16, state.room.theme.bounce, 7);
  if (state.player.y < state.highestRowReached) {
    state.score += state.highestRowReached - state.player.y;
    state.highestRowReached = state.player.y;
  }
  updateBest();
  updateUi();
}

function clearFloor() {
  const clearedFloor = state.floor;
  state.score += 18 + clearedFloor * 4;
  state.floor += 1;
  if (clearedFloor % 3 === 0 && state.lives < MAX_LIVES) {
    state.lives += 1;
    state.message = `Floor ${clearedFloor} cleared. Heart restored.`;
  } else {
    state.message = `Floor ${clearedFloor} cleared.`;
  }
  state.room = createRoom(state.floor);
  addEffect(state.player.x * TILE + 16, 24, state.room.theme.highlight, 10);
  resetPlayerPosition();
  updateBest();
  updateUi();
}

function move(dx, dy) {
  if (state.over) {
    restart();
    return;
  }

  if (state.paused) {
    return;
  }

  state.started = true;
  state.player.x = clamp(state.player.x + dx, 0, COLS - 1);
  state.player.y = clamp(state.player.y + dy, 0, ROWS - 1);

  if (state.player.y < state.highestRowReached) {
    state.score += state.highestRowReached - state.player.y;
    state.highestRowReached = state.player.y;
  }

  const rowState = state.room.rows[state.player.y];
  collectTreasure(rowState);
  triggerBounce(rowState);

  if (state.player.y === 0) {
    clearFloor();
  } else {
    updateBest();
    updateUi();
  }
}

function restart() {
  state.score = 0;
  state.floor = 1;
  state.lives = MAX_LIVES;
  state.started = false;
  state.paused = false;
  state.over = false;
  state.lastTimestamp = 0;
  state.message = "Climb the tower.";
  state.effects = [];
  state.bestSubmitted = 0;
  state.room = createRoom(state.floor);
  summaryPanel.hidden = true;
  pauseButton.textContent = "Pause";
  resetPlayerPosition();
  updateUi();
  void loadLeaderboard();
}

function updatePlatforms(deltaFrames) {
  for (const hazard of state.room.hazards) {
    if (hazard.type !== "platform") {
      continue;
    }

    hazard.x += hazard.dir * hazard.speed * deltaFrames;
    if (hazard.dir > 0 && hazard.x > canvas.width + 12) {
      hazard.x = -hazard.width - 12;
    }
    if (hazard.dir < 0 && hazard.x < -hazard.width - 12) {
      hazard.x = canvas.width + 12;
    }
  }
}

function updateCannons(deltaFrames) {
  const target = playerRect();
  for (const hazard of state.room.hazards) {
    if (hazard.type !== "cannon") {
      continue;
    }

    hazard.timer += deltaFrames;
    if (hazard.timer >= hazard.cooldown) {
      hazard.timer = 0;
      hazard.bullets.push({
        x: hazard.dir > 0 ? -18 : canvas.width + 18,
        y: hazard.row * TILE + TILE * 0.5,
        dir: hazard.dir,
        speed: hazard.speed
      });
    }

    hazard.bullets = hazard.bullets.filter((bullet) => bullet.x > -30 && bullet.x < canvas.width + 30);
    for (const bullet of hazard.bullets) {
      bullet.x += bullet.dir * bullet.speed * deltaFrames;
      const bulletRect = { x: bullet.x - 8, y: bullet.y - 6, w: 16, h: 12 };
      if (rectsOverlap(target, bulletRect)) {
        hitPlayer("A cannon blast knocked you off the climb.");
        return;
      }
    }
  }
}

function updateCrushers(deltaFrames) {
  for (const hazard of state.room.hazards) {
    if (hazard.type !== "crusher") {
      continue;
    }

    hazard.timer = (hazard.timer + deltaFrames) % hazard.cycle;
    const active = hazard.timer >= hazard.cycle - hazard.activeFrames;
    if (active && state.player.y === hazard.row && hazard.columns.includes(state.player.x)) {
      hitPlayer("A crusher caught you. Wait for the opening next time.");
      return;
    }
  }
}

function updatePlatformSafety() {
  if (state.player.invulnerable > 0) {
    return;
  }

  const rowState = state.room.rows[state.player.y];
  if (rowState.kind !== "platform") {
    return;
  }

  const target = playerRect();
  const supported = rowState.hazards.some((hazard) =>
    rectsOverlap(target, { x: hazard.x, y: hazard.row * TILE + 10, w: hazard.width, h: 14 })
  );

  if (!supported) {
    hitPlayer("You missed the moving platform.");
  }
}

function updateEffects(deltaFrames) {
  state.effects = state.effects
    .map((effect) => ({
      ...effect,
      x: effect.x + effect.vx * deltaFrames,
      y: effect.y + effect.vy * deltaFrames,
      life: effect.life - deltaFrames
    }))
    .filter((effect) => effect.life > 0);
}

function update(deltaFrames) {
  if (!state.started || state.paused || state.over) {
    updateEffects(deltaFrames);
    return;
  }

  state.player.invulnerable = Math.max(0, state.player.invulnerable - deltaFrames);
  state.player.bounceLock = Math.max(0, state.player.bounceLock - deltaFrames);

  updatePlatforms(deltaFrames);
  updateCannons(deltaFrames);
  updateCrushers(deltaFrames);
  updatePlatformSafety();
  updateEffects(deltaFrames);
}

function drawBackground(theme) {
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, theme.skyTop);
  gradient.addColorStop(1, theme.skyBottom);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let row = 0; row < ROWS; row += 1) {
    const rowState = state.room.rows[row];
    if (rowState.kind === "goal") {
      context.fillStyle = theme.highlight;
    } else if (rowState.kind === "platform") {
      context.fillStyle = theme.chasm;
    } else if (rowState.kind === "start") {
      context.fillStyle = theme.stone;
    } else {
      context.fillStyle = theme.stone;
    }
    context.fillRect(0, row * TILE, canvas.width, TILE);
    context.fillStyle = "rgba(255,255,255,0.06)";
    context.fillRect(0, row * TILE, canvas.width, 1);
  }

  context.fillStyle = theme.trim;
  for (let col = 0; col < COLS; col += 1) {
    context.fillRect(col * TILE, 0, 2, canvas.height);
  }
}

function drawRoom(theme) {
  for (let row = 1; row <= 13; row += 1) {
    const rowState = state.room.rows[row];
    const top = row * TILE;

    if (rowState.kind === "bounce") {
      rowState.bouncePads.forEach((column) => {
        context.fillStyle = theme.bounce;
        context.fillRect(column * TILE + 6, top + 18, 20, 8);
        context.fillStyle = "#ffffff";
        context.fillRect(column * TILE + 11, top + 12, 10, 4);
      });
    }

    if (rowState.kind === "treasure") {
      rowState.pickups.forEach((column) => {
        context.fillStyle = theme.treasure;
        context.fillRect(column * TILE + 9, top + 10, 14, 14);
        context.fillStyle = "#fff8cf";
        context.fillRect(column * TILE + 12, top + 13, 8, 8);
      });
    }

    if (rowState.kind === "crusher") {
      rowState.columns.forEach((column) => {
        context.fillStyle = "rgba(255, 255, 255, 0.12)";
        context.fillRect(column * TILE + 11, top + 4, 10, TILE - 8);
      });
    }
  }

  for (const hazard of state.room.hazards) {
    if (hazard.type === "platform") {
      context.fillStyle = theme.platform;
      context.fillRect(hazard.x, hazard.row * TILE + 10, hazard.width, 14);
      context.fillStyle = "rgba(255,255,255,0.18)";
      context.fillRect(hazard.x + 8, hazard.row * TILE + 13, hazard.width - 16, 4);
    }

    if (hazard.type === "cannon") {
      const baseX = hazard.dir > 0 ? 0 : canvas.width - 20;
      const top = hazard.row * TILE + 8;
      context.fillStyle = theme.trim;
      context.fillRect(baseX, top, 20, 16);
      context.fillStyle = theme.projectile;
      for (const bullet of hazard.bullets) {
        context.fillRect(bullet.x - 6, bullet.y - 4, 12, 8);
      }
    }

    if (hazard.type === "crusher") {
      const active = hazard.timer >= hazard.cycle - hazard.activeFrames;
      hazard.columns.forEach((column) => {
        const width = 22;
        const x = column * TILE + 5;
        const drop = active ? 0 : 10 + Math.sin(hazard.timer * 0.08 + column) * 4;
        context.fillStyle = active ? "#ff8f7b" : theme.trim;
        context.fillRect(x, hazard.row * TILE + 2 + drop, width, 10);
      });
    }
  }
}

function drawPlayer(theme) {
  const x = state.player.x * TILE + 8;
  const y = state.player.y * TILE + 8;
  context.fillStyle = state.player.invulnerable > 0 && Math.floor(state.player.invulnerable / 4) % 2 === 0
    ? "#ffffff"
    : "#8bff67";
  context.fillRect(x, y, 16, 16);
  context.fillStyle = "#142129";
  context.fillRect(x + 2, y + 2, 3, 3);
  context.fillRect(x + 11, y + 2, 3, 3);
  context.fillStyle = theme.highlight;
  context.fillRect(x + 5, y + 10, 6, 3);
}

function drawEffects() {
  for (const effect of state.effects) {
    context.fillStyle = effect.color;
    context.fillRect(effect.x, effect.y, effect.size, effect.size);
  }
}

function drawOverlay() {
  context.fillStyle = "rgba(5, 9, 18, 0.62)";
  context.fillRect(12, 12, 188, 64);
  context.fillStyle = "#ffffff";
  context.font = "bold 18px monospace";
  context.fillText(`Score ${state.score}`, 22, 36);
  context.font = "14px monospace";
  context.fillText(`Floor ${state.floor}  Hearts ${state.lives}`, 22, 58);

  context.fillStyle = "rgba(5, 9, 18, 0.54)";
  context.fillRect(12, canvas.height - 52, canvas.width - 24, 34);
  context.fillStyle = "#f7efe6";
  context.fillText(state.message, 20, canvas.height - 30);

  if (!state.started) {
    context.fillStyle = "rgba(0,0,0,0.6)";
    context.fillRect(32, 176, 256, 120);
    context.fillStyle = "#fff";
    context.font = "bold 18px monospace";
    context.fillText("Castle mode", 100, 212);
    context.font = "14px monospace";
    context.fillText("Climb room by room.", 76, 238);
    context.fillText("Use arrows, WASD, swipe, or tap.", 42, 262);
  }

  if (state.paused && !state.over) {
    context.fillStyle = "rgba(0,0,0,0.62)";
    context.fillRect(92, 198, 136, 72);
    context.fillStyle = "#fff";
    context.font = "bold 18px monospace";
    context.fillText("Paused", 120, 238);
  }

  if (state.over) {
    context.fillStyle = "rgba(0,0,0,0.68)";
    context.fillRect(38, 166, 244, 132);
    context.fillStyle = "#fff";
    context.font = "bold 18px monospace";
    context.fillText("Tower run over", 82, 206);
    context.font = "14px monospace";
    context.fillText("Tap, click, or press R to retry.", 56, 236);
    context.fillText(`Final score ${state.score}`, 98, 262);
  }
}

function draw() {
  const theme = state.room.theme;
  drawBackground(theme);
  drawRoom(theme);
  drawPlayer(theme);
  drawEffects();
  drawOverlay();
}

function frame(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }

  const deltaFrames = Math.min(3, toFrameDelta(timestamp - state.lastTimestamp, 48));
  state.lastTimestamp = timestamp;

  const pad = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  const nextGamepadState = {
    up: Boolean(pad && ((pad.buttons[12] && pad.buttons[12].pressed) || (pad.buttons[0] && pad.buttons[0].pressed) || pad.axes[1] < -0.55)),
    down: Boolean(pad && ((pad.buttons[13] && pad.buttons[13].pressed) || pad.axes[1] > 0.55)),
    left: Boolean(pad && ((pad.buttons[14] && pad.buttons[14].pressed) || pad.axes[0] < -0.55)),
    right: Boolean(pad && ((pad.buttons[15] && pad.buttons[15].pressed) || pad.axes[0] > 0.55))
  };

  if (nextGamepadState.up && !state.gamepadState.up) move(0, -1);
  if (nextGamepadState.down && !state.gamepadState.down) move(0, 1);
  if (nextGamepadState.left && !state.gamepadState.left) move(-1, 0);
  if (nextGamepadState.right && !state.gamepadState.right) move(1, 0);
  state.gamepadState = nextGamepadState;

  update(deltaFrames);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }

  if (event.key === "p" || event.key === "P") {
    if (!state.over) {
      state.paused = !state.paused;
      pauseButton.textContent = state.paused ? "Resume" : "Pause";
    }
    return;
  }

  if (event.key === "r" || event.key === "R") {
    restart();
    return;
  }

  if (event.key === "w" || event.key === "ArrowUp") move(0, -1);
  if (event.key === "s" || event.key === "ArrowDown") move(0, 1);
  if (event.key === "a" || event.key === "ArrowLeft") move(-1, 0);
  if (event.key === "d" || event.key === "ArrowRight") move(1, 0);
});

[
  ["u", 0, -1],
  ["d", 0, 1],
  ["l", -1, 0],
  ["r", 1, 0]
].forEach(([id, dx, dy]) => {
  document.getElementById(id).onclick = () => move(dx, dy);
});

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  if (state.over) {
    restart();
  }
});

let touchStart = null;
canvas.addEventListener("pointerdown", (event) => {
  touchStart = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener("pointerup", (event) => {
  if (!touchStart) {
    return;
  }

  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
    move(0, -1);
    touchStart = null;
    return;
  }

  if (Math.abs(dx) > Math.abs(dy)) {
    move(dx > 0 ? 1 : -1, 0);
  } else {
    move(0, dy > 0 ? 1 : -1);
  }
  touchStart = null;
});

pauseButton.addEventListener("click", () => {
  if (state.over) {
    return;
  }

  state.paused = !state.paused;
  pauseButton.textContent = state.paused ? "Resume" : "Pause";
});

restartButton.addEventListener("click", () => restart());

restart();
requestAnimationFrame(frame);
