import {
  createDefaultLoadout,
  createDefaultProgression,
  createFairPipeTop,
  FLAPPY_COSMETICS,
  selectDailyModifier,
  shouldShowMilestone,
  summarizeRewards,
  unlockFlappyCosmetics,
  buildFlightTuning
} from "./flappy-core.js";
import { toFrameDelta } from "../shared/frame-loop.js";

const STORAGE_KEY = "prismtek-flappy-pixel-v2";
const OPTIONS_KEY = "prismtek-flappy-options-v1";
const FIRST_RUN_KEY = "prismtek-flappy-first-run-complete";

const canvas = document.getElementById("flappy-canvas");
const context = canvas.getContext("2d");
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const leaderboardList = document.getElementById("leaderboard-list");
const challengeList = document.getElementById("challenge-list");
const challengeScoreInput = document.getElementById("challenge-score");
const createChallengeButton = document.getElementById("create-challenge");
const challengeStatus = document.getElementById("challenge-status");
const pauseButton = document.getElementById("pause");
const restartButton = document.getElementById("restart");
const muteToggle = document.getElementById("mute-toggle");
const motionToggle = document.getElementById("motion-toggle");
const tutorialToggle = document.getElementById("tutorial-toggle");
const playerNameInput = document.getElementById("player-name");
const saveProfileButton = document.getElementById("save-profile");
const currentModeLabel = document.getElementById("current-mode");
const dailyModifierLabel = document.getElementById("daily-modifier");
const milestoneLabel = document.getElementById("milestone-message");
const summaryPanel = document.getElementById("summary-panel");
const summaryScore = document.getElementById("summary-score");
const summaryBest = document.getElementById("summary-best");
const summaryCombo = document.getElementById("summary-combo");
const summaryNearMisses = document.getElementById("summary-near-misses");
const summaryModifier = document.getElementById("summary-modifier");
const summaryUnlocks = document.getElementById("summary-unlocks");
const tutorialPanel = document.getElementById("tutorial-panel");
const cosmeticsShell = document.getElementById("cosmetics-shell");
const lobbyStatus = document.getElementById("lobby-status");

const platform = window.PrismGamePlatform || null;
const dailyModifier = selectDailyModifier(new Date());
const backgroundScene = {
  stars: Array.from({ length: 20 }, (_, index) => ({
    x: (index * 71) % 420,
    y: 38 + (index * 29) % 230,
    size: index % 3 === 0 ? 3 : 2
  })),
  skyline: Array.from({ length: 8 }, (_, index) => ({
    x: index * 58,
    width: 40 + (index % 3) * 10,
    height: 44 + (index % 4) * 18
  }))
};

const state = {
  mode: "classic",
  options: loadOptions(),
  loadout: createDefaultLoadout(),
  progression: loadProgression(),
  session: null,
  profile: null,
  challengeId: new URLSearchParams(window.location.search).get("challenge"),
  game: null,
  lastTimestamp: 0,
  gamepadPressed: false
};

const game = {
  width: 420,
  height: 720,
  phase: "ready",
  score: 0,
  best: 0,
  countdown: 0,
  startGraceFrames: 0,
  bufferedFlap: false,
  elapsedMs: 0,
  taps: 0,
  nearMisses: 0,
  combo: 0,
  bestCombo: 0,
  pipeTimer: 0,
  floorScroll: 0,
  pipes: [],
  particles: [],
  messages: [],
  hitFlash: 0,
  shake: 0,
  muted: false,
  bird: {
    x: 110,
    y: 320,
    vy: 0,
    radius: 16,
    wing: 0
  }
};

function loadProgression() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "");
    return unlockFlappyCosmetics({
      ...createDefaultProgression(),
      ...parsed
    });
  } catch {
    return createDefaultProgression();
  }
}

function saveProgression() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progression));
}

function loadOptions() {
  try {
    const parsed = JSON.parse(localStorage.getItem(OPTIONS_KEY) || "");
    return {
      muted: Boolean(parsed.muted),
      reducedMotion: Boolean(parsed.reducedMotion),
      showTutorial: parsed.showTutorial !== false
    };
  } catch {
    return {
      muted: false,
      reducedMotion: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      showTutorial: true
    };
  }
}

function saveOptions() {
  localStorage.setItem(OPTIONS_KEY, JSON.stringify(state.options));
}

function loadLoadoutFromProfile(profile) {
  try {
    if (!profile?.loadouts?.["flappy-primary"]) {
      return createDefaultLoadout();
    }
    return {
      ...createDefaultLoadout(),
      ...JSON.parse(profile.loadouts["flappy-primary"])
    };
  } catch {
    return createDefaultLoadout();
  }
}

function resetRun() {
  game.phase = localStorage.getItem(FIRST_RUN_KEY) || !state.options.showTutorial ? "countdown" : "tutorial";
  game.score = 0;
  game.countdown = 72;
  game.startGraceFrames = 0;
  game.bufferedFlap = false;
  game.elapsedMs = 0;
  game.taps = 0;
  game.nearMisses = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.pipeTimer = 0;
  game.floorScroll = 0;
  game.pipes = [];
  game.particles = [];
  game.messages = [];
  game.hitFlash = 0;
  game.shake = 0;
  game.bird = {
    x: 110,
    y: 320,
    vy: 0,
    radius: 16,
    wing: 0
  };
  game.pipeTimer = Math.max(0, buildFlightTuning(0, state.mode, dailyModifier).spawnFrames - 18);
  summaryPanel.hidden = true;
  state.lastTimestamp = 0;
}

function addBurst(x, y, color, amount, spread = 5) {
  for (let index = 0; index < amount; index += 1) {
    game.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * spread,
      vy: (Math.random() - 0.5) * spread,
      life: state.options.reducedMotion ? 14 : 28,
      color,
      size: Math.random() > 0.5 ? 4 : 3
    });
  }
}

function setMode(mode) {
  state.mode = mode;
  currentModeLabel.textContent = mode;
  summaryModifier.textContent = `Modifier: ${dailyModifier.label} | Mode: ${state.mode}`;
  modeButtons.forEach((button) => {
    button.dataset.active = button.dataset.mode === mode ? "true" : "false";
  });
  resetRun();
}

function flap() {
  if (game.phase === "summary") {
    resetRun();
    return;
  }

  if (game.phase === "tutorial") {
    localStorage.setItem(FIRST_RUN_KEY, "true");
    game.phase = "countdown";
    tutorialPanel.hidden = true;
    game.bufferedFlap = true;
    return;
  }

  if (game.phase === "ready") {
    game.phase = "countdown";
    game.bufferedFlap = true;
    return;
  }

  if (game.phase === "countdown") {
    game.bufferedFlap = true;
    return;
  }

  if (game.phase !== "running") {
    return;
  }

  const tuning = buildFlightTuning(game.score, state.mode, dailyModifier);
  game.bird.vy = tuning.flapStrength;
  game.bufferedFlap = false;
  game.startGraceFrames = 0;
  game.taps += 1;
  addBurst(game.bird.x - 14, game.bird.y, getPalette().trail, state.options.reducedMotion ? 2 : 5, 3.5);
}

function addMessage(text, color = "#fff1e8") {
  game.messages.push({
    text,
    x: game.bird.x + 28,
    y: game.bird.y - 12,
    life: state.options.reducedMotion ? 24 : 40,
    color
  });
  milestoneLabel.textContent = text;
}

function spawnPipe() {
  const tuning = buildFlightTuning(game.score, state.mode, dailyModifier);
  const lastTop = game.pipes.length ? game.pipes[game.pipes.length - 1].top : null;
  const top = createFairPipeTop({
    height: game.height,
    gap: tuning.gap,
    lastTop
  });
  game.pipes.push({
    x: game.width + 40,
    top,
    gap: tuning.gap,
    width: 64,
    scored: false,
    nearMissed: false
  });
}

function getPalette() {
  const paletteMap = {
    "palette:sunrise": { body: "#ffe16b", wing: "#f8b64c", trail: "#ffd39d" },
    "palette:mint": { body: "#89f5be", wing: "#2eccb3", trail: "#b4ffe1" },
    "palette:midnight": { body: "#9ab4ff", wing: "#4c6df8", trail: "#7d89ff" },
    "palette:prism": { body: "#ff9ecd", wing: "#7be7ff", trail: "#ffe16b" }
  };
  return paletteMap[state.loadout.palette] || paletteMap["palette:sunrise"];
}

function crash() {
  if (game.phase === "summary") {
    return;
  }

  game.phase = "summary";
  game.hitFlash = 18;
  game.shake = 18;
  addBurst(game.bird.x, game.bird.y, "#ff8c82", state.options.reducedMotion ? 8 : 20, 6.5);

  const previousBest = state.progression.bestScore;
  const nextBest = Math.max(previousBest, game.score);
  state.progression.bestScore = nextBest;
  state.progression.bestCombo = Math.max(Number(state.progression.bestCombo || 0), game.bestCombo);
  state.progression.totalRuns += 1;
  state.progression.totalFlaps += game.taps;
  state.progression.totalNearMisses += game.nearMisses;
  state.progression = unlockFlappyCosmetics(state.progression);
  saveProgression();

  summaryScore.textContent = String(game.score);
  summaryBest.textContent = String(nextBest);
  summaryCombo.textContent = String(game.bestCombo);
  summaryNearMisses.textContent = String(game.nearMisses);
  summaryModifier.textContent = `Modifier: ${dailyModifier.label} | Mode: ${state.mode}`;
  const rewards = summarizeRewards(previousBest, nextBest);
  summaryUnlocks.innerHTML = rewards.length ? rewards.map((reward) => `<li>${reward}</li>`).join("") : "<li>No new unlocks this run.</li>";
  summaryPanel.hidden = false;

  submitRun();
}

async function submitRun() {
  if (!platform) {
    return;
  }

  try {
    await platform.submitRun({
      game: "flappy-pixel",
      mode: state.mode,
      score: game.score,
      durationMs: Math.round(game.elapsedMs),
      gatesCleared: game.score,
      taps: game.taps,
      payload: {
        nearMisses: game.nearMisses,
        modifier: dailyModifier.id,
        loadout: state.loadout
      }
    });
    await refreshBoards();
    if (state.challengeId) {
      await platform.claimChallenge(state.challengeId);
      await refreshBoards();
    }
  } catch (error) {
    challengeStatus.textContent = error instanceof Error ? error.message : "Score submission failed.";
  }
}

async function refreshBoards() {
  if (!platform) {
    return;
  }

  const [leaderboardPayload, challengePayload] = await Promise.all([
    platform.getLeaderboards("flappy-pixel", { limit: 6, window: "all-time" }),
    platform.getChallenges("flappy-pixel", { limit: 6 })
  ]);

  leaderboardList.innerHTML = (leaderboardPayload.entries || [])
    .map(
      (entry) =>
        `<li><span>${entry.playerName}<small style="display:block;color:#d9d3ec">${entry.mode}</small></span><strong>${entry.score}</strong></li>`
    )
    .join("") || "<li>No pilots yet.</li>";

  challengeList.innerHTML = (challengePayload.challenges || [])
    .map(
      (challenge) => `
        <li>
          <strong>${challenge.challengerName}</strong>
          <span>${challenge.mode} | beat ${challenge.scoreToBeat}</span>
        </li>
      `
    )
    .join("") || "<li>No open duels yet.</li>";
}

function renderCosmeticControls() {
  cosmeticsShell.innerHTML = Object.entries(FLAPPY_COSMETICS)
    .map(([group, entries]) => {
      const selected = state.loadout[group.slice(0, -1)] || entries[0].id;
      return `
        <label>
          <span>${group}</span>
          <select data-loadout-group="${group}">
            ${entries
              .filter((entry) => (state.progression.unlocked[group] || []).includes(entry.id))
              .map(
                (entry) =>
                  `<option value="${entry.id}" ${entry.id === selected ? "selected" : ""}>${entry.label}</option>`
              )
              .join("")}
          </select>
        </label>
      `;
    })
    .join("");

  cosmeticsShell.querySelectorAll("[data-loadout-group]").forEach((select) => {
    select.addEventListener("change", async (event) => {
      const target = event.currentTarget;
      const group = target.getAttribute("data-loadout-group");
      const key = group.slice(0, -1);
      state.loadout[key] = target.value;
      if (platform) {
        try {
          state.profile = await platform.saveProfile({
            loadouts: {
              ...(state.profile?.loadouts || {}),
              "flappy-primary": JSON.stringify(state.loadout)
            }
          });
        } catch {}
      }
    });
  });
}

function drawBackdrop() {
  const sky = context.createLinearGradient(0, 0, 0, game.height);
  sky.addColorStop(0, "#09152e");
  sky.addColorStop(0.38, "#2453a8");
  sky.addColorStop(0.76, "#ff8f5c");
  sky.addColorStop(1, "#f7d884");
  context.fillStyle = sky;
  context.fillRect(0, 0, game.width, game.height);

  context.fillStyle = "rgba(255, 247, 214, 0.95)";
  context.fillRect(304, 78, 58, 58);
  context.fillStyle = "rgba(255, 221, 144, 0.3)";
  context.fillRect(294, 68, 78, 78);

  for (const star of backgroundScene.stars) {
    const twinkle = 0.55 + Math.sin(performance.now() * 0.003 + star.x) * 0.25;
    context.fillStyle = `rgba(255,255,255,${Math.max(0.14, twinkle)})`;
    context.fillRect(star.x, star.y, star.size, star.size);
  }

  context.fillStyle = "#2a356f";
  context.beginPath();
  context.moveTo(0, 450);
  context.lineTo(48, 410);
  context.lineTo(126, 470);
  context.lineTo(214, 390);
  context.lineTo(300, 468);
  context.lineTo(358, 420);
  context.lineTo(420, 458);
  context.lineTo(420, 720);
  context.lineTo(0, 720);
  context.closePath();
  context.fill();

  context.fillStyle = "rgba(18, 24, 54, 0.78)";
  for (const block of backgroundScene.skyline) {
    context.fillRect(block.x - (game.floorScroll * 0.18) % 24, game.height - 184 - block.height, block.width, block.height);
  }

  context.fillStyle = "#5c4f8f";
  context.fillRect(0, game.height - 148, game.width, 28);
  context.fillStyle = "#7ddc7b";
  context.fillRect(0, game.height - 120, game.width, 120);
  for (let stripe = -1; stripe < 9; stripe += 1) {
    const x = ((stripe * 56) - (game.floorScroll % 56)) | 0;
    context.fillStyle = stripe % 2 === 0 ? "#4fae5f" : "#5bc96d";
    context.fillRect(x, game.height - 96, 28, 96);
  }
}

function drawPipes() {
  game.pipes.forEach((pipe) => {
    const pipeWidth = pipe.width || 64;
    context.fillStyle = "#1d5b35";
    context.fillRect(pipe.x, 0, pipeWidth, pipe.top);
    context.fillRect(pipe.x, pipe.top + pipe.gap, pipeWidth, game.height - pipe.top - pipe.gap);
    context.fillStyle = "#4ae37a";
    context.fillRect(pipe.x + 8, 10, pipeWidth - 18, Math.max(0, pipe.top - 18));
    context.fillRect(
      pipe.x + 8,
      pipe.top + pipe.gap + 10,
      pipeWidth - 18,
      Math.max(0, game.height - pipe.top - pipe.gap - 18)
    );
    context.fillStyle = "#93ffba";
    context.fillRect(pipe.x + 14, 16, 8, Math.max(0, pipe.top - 30));
    context.fillRect(pipe.x + 14, pipe.top + pipe.gap + 16, 8, Math.max(0, game.height - pipe.top - pipe.gap - 30));
    context.fillStyle = "#163726";
    context.fillRect(pipe.x - 4, Math.max(0, pipe.top - 18), pipeWidth + 8, 18);
    context.fillRect(pipe.x - 4, pipe.top + pipe.gap, pipeWidth + 8, 18);
  });
}

function drawBird(palette) {
  const bird = game.bird;
  context.save();
  context.translate(bird.x, bird.y);
  context.rotate(Math.max(-0.28, Math.min(0.38, bird.vy * 0.045)));
  context.fillStyle = palette.body;
  context.fillRect(-16, -12, 30, 24);
  context.fillStyle = palette.wing;
  const wingLift = Math.sin((bird.wing / 10) * Math.PI * 2) * 3;
  context.fillRect(-10, -2 - wingLift, 15, 11);
  context.fillStyle = "#fff6ef";
  context.fillRect(6, -6, 8, 7);
  context.fillStyle = "#201829";
  context.fillRect(10, -4, 3, 3);
  context.fillStyle = "#ffb054";
  context.fillRect(14, -2, 7, 4);
  if (state.loadout.accessory === "accessory:visor") {
    context.fillStyle = "#53d7ff";
    context.fillRect(-9, -9, 18, 5);
  }
  if (state.loadout.accessory === "accessory:cap") {
    context.fillStyle = "#2f4ccf";
    context.fillRect(-11, -15, 22, 6);
  }
  if (state.loadout.accessory === "accessory:crown") {
    context.fillStyle = "#ffe16b";
    context.fillRect(-8, -17, 16, 5);
  }
  context.restore();

  if (state.loadout.trail !== "trail:none") {
    context.fillStyle = palette.trail;
    context.fillRect(bird.x - 28, bird.y - 3, 12, 6);
    context.fillRect(bird.x - 38, bird.y - 1, 8, 4);
  }
}

function drawParticles() {
  game.particles = game.particles
    .map((particle) => ({
      ...particle,
      x: particle.x + particle.vx,
      y: particle.y + particle.vy,
      vy: particle.vy + 0.02,
      life: particle.life - 1
    }))
    .filter((particle) => particle.life > 0);

  for (const particle of game.particles) {
    context.fillStyle = particle.color || "#fff8db";
    context.fillRect(particle.x, particle.y, particle.size || 3, particle.size || 3);
  }
}

function drawHud() {
  context.fillStyle = "rgba(10, 16, 34, 0.72)";
  context.fillRect(14, 14, 250, 98);
  context.fillStyle = "#fff";
  context.font = "bold 28px monospace";
  context.fillText(`Score ${game.score}`, 24, 46);
  context.font = "15px monospace";
  context.fillText(`Best ${state.progression.bestScore}`, 24, 70);
  context.fillText(`Streak ${Math.max(game.combo, game.bestCombo)}`, 24, 92);
  context.fillText(`${dailyModifier.label} | ${state.mode}`, 24, 112);
}

function drawStateOverlays() {
  if (game.phase === "tutorial") {
    context.fillStyle = "rgba(15, 16, 29, 0.72)";
    context.fillRect(34, 212, game.width - 68, 176);
    context.fillStyle = "#fff";
    context.font = "bold 24px monospace";
    context.fillText("Tap to start flying", 78, 272);
    context.font = "16px monospace";
    context.fillText("Space, click, touch, or controller A", 52, 306);
    context.fillText("Use the game hub for boards, duels, and loadout swaps.", 40, 334);
  }

  if (game.phase === "countdown") {
    context.fillStyle = "rgba(15, 16, 29, 0.58)";
    context.fillRect(104, 242, 212, 110);
    context.fillStyle = "#fff";
    context.font = "bold 48px monospace";
    context.fillText(String(Math.max(1, Math.ceil(game.countdown / 60))), 186, 310);
  }

  if (game.phase === "paused") {
    context.fillStyle = "rgba(8, 10, 18, 0.54)";
    context.fillRect(0, 0, game.width, game.height);
    context.fillStyle = "#fff";
    context.font = "bold 34px monospace";
    context.fillText("Paused", 146, 306);
  }

  if (game.hitFlash > 0) {
    context.fillStyle = `rgba(255, 88, 88, ${game.hitFlash / 18})`;
    context.fillRect(0, 0, game.width, game.height);
  }
}

function render() {
  const palette = getPalette();
  context.save();
  if (!state.options.reducedMotion && game.shake > 0) {
    context.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }
  context.clearRect(0, 0, game.width, game.height);
  drawBackdrop();
  drawPipes();
  drawBird(palette);

  game.messages = game.messages
    .map((message) => ({ ...message, y: message.y - 0.3, life: message.life - 1 }))
    .filter((message) => message.life > 0);

  game.messages.forEach((message) => {
    context.fillStyle = message.color;
    context.font = "16px monospace";
    context.fillText(message.text, message.x, message.y);
  });

  drawParticles();
  drawHud();
  drawStateOverlays();
  context.restore();
}

function update(deltaFrames, deltaMs) {
  if (game.phase === "paused" || game.phase === "summary" || game.phase === "tutorial") {
    render();
    return;
  }

  if (game.phase === "countdown") {
    game.countdown -= deltaFrames;
    if (game.countdown <= 0) {
      const tuning = buildFlightTuning(game.score, state.mode, dailyModifier);
      game.phase = "running";
      game.startGraceFrames = 14;
      if (game.bufferedFlap) {
        game.bird.vy = tuning.flapStrength;
        game.taps += 1;
      } else {
        game.bird.vy = -1.8;
      }
      game.bufferedFlap = false;
    }
    render();
    return;
  }

  const tuning = buildFlightTuning(game.score, state.mode, dailyModifier);
  const graceMultiplier = game.startGraceFrames > 0 ? 0.48 : 1;
  game.elapsedMs += deltaMs;
  game.pipeTimer += deltaFrames;
  game.floorScroll += tuning.speed * deltaFrames * 3.2;
  game.startGraceFrames = Math.max(0, game.startGraceFrames - deltaFrames);
  game.bird.vy += tuning.gravity * deltaFrames * graceMultiplier;
  game.bird.y += game.bird.vy * deltaFrames * (state.mode === "turbo" ? 1.08 : 1.04);
  game.bird.wing = (game.bird.wing + deltaFrames) % 10;

  if (game.pipeTimer >= tuning.spawnFrames) {
    spawnPipe();
    game.pipeTimer = 0;
  }

  game.pipes.forEach((pipe) => {
    const pipeWidth = pipe.width || 64;
    pipe.x -= tuning.speed * deltaFrames * (state.mode === "turbo" ? 1.24 : state.mode === "challenge" ? 1.15 : 1.1);

    const nearMissZone = pipe.x + pipeWidth > game.bird.x - 10 && pipe.x < game.bird.x + 12;
    if (!pipe.nearMissed && nearMissZone) {
      const topDistance = Math.abs(game.bird.y - pipe.top);
      const bottomDistance = Math.abs(game.bird.y - (pipe.top + pipe.gap));
      if (topDistance < 18 || bottomDistance < 18) {
        pipe.nearMissed = true;
        game.nearMisses += 1;
        addBurst(game.bird.x, game.bird.y, "#59d9ff", state.options.reducedMotion ? 3 : 7, 3.2);
        addMessage(`Near miss x${game.nearMisses}`, "#59d9ff");
      }
    }

    if (!pipe.scored && pipe.x + pipeWidth < game.bird.x) {
      pipe.scored = true;
      game.score += 1;
      game.combo += 1;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      addBurst(game.bird.x + 12, game.bird.y, "#ffe16b", state.options.reducedMotion ? 3 : 6, 2.8);
      addMessage(`+1 streak ${game.combo}`, "#ffe16b");
      if (shouldShowMilestone(game.score)) {
        addMessage(`Milestone ${game.score}!`, "#ff9ecd");
        addBurst(game.bird.x + 20, game.bird.y - 18, "#ff9ecd", state.options.reducedMotion ? 4 : 9, 3.6);
      }
    }

    const hitPipe =
      game.bird.x + 8 > pipe.x &&
      game.bird.x - 8 < pipe.x + pipeWidth &&
      (game.bird.y - 8 < pipe.top || game.bird.y + 8 > pipe.top + pipe.gap);
    if (hitPipe) {
      game.combo = 0;
      crash();
    }
  });

  game.pipes = game.pipes.filter((pipe) => pipe.x > -88);
  game.hitFlash = Math.max(0, game.hitFlash - deltaFrames);
  game.shake = Math.max(0, game.shake - deltaFrames);

  if (game.bird.y < 18 || game.bird.y > game.height - 132) {
    game.combo = 0;
    crash();
  }

  render();
}

function tick(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }

  const rawDeltaMs = Math.max(0, timestamp - state.lastTimestamp);
  const deltaMs = Math.min(48, rawDeltaMs);
  const delta = Math.min(2.3, toFrameDelta(deltaMs, 48));
  state.lastTimestamp = timestamp;

  const pad = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  const pressed = Boolean(pad && (pad.buttons[0]?.pressed || pad.buttons[12]?.pressed));
  if (pressed && !state.gamepadPressed) {
    flap();
  }
  state.gamepadPressed = pressed;

  update(delta, deltaMs);
  requestAnimationFrame(tick);
}

async function boot() {
  if (platform) {
    try {
      state.session = await platform.getSession();
      state.profile = await platform.getProfile();
      state.loadout = loadLoadoutFromProfile(state.profile);
      playerNameInput.value = state.profile.displayName;
      await refreshBoards();
      lobbyStatus.textContent = "Shared leaderboards, daily runs, and duels are live.";
    } catch (error) {
      lobbyStatus.textContent = error instanceof Error ? error.message : "Platform services unavailable.";
    }
  }

  currentModeLabel.textContent = state.mode;
  dailyModifierLabel.textContent = `${dailyModifier.label}: ${dailyModifier.description}`;
  summaryModifier.textContent = `Modifier: ${dailyModifier.label} | Mode: ${state.mode}`;
  muteToggle.checked = state.options.muted;
  motionToggle.checked = state.options.reducedMotion;
  tutorialToggle.checked = state.options.showTutorial;
  tutorialPanel.hidden = !state.options.showTutorial || Boolean(localStorage.getItem(FIRST_RUN_KEY));
  renderCosmeticControls();
  resetRun();
  requestAnimationFrame(tick);
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

pauseButton.addEventListener("click", () => {
  if (game.phase === "summary" || game.phase === "tutorial") {
    return;
  }
  game.phase = game.phase === "paused" ? "running" : "paused";
  pauseButton.textContent = game.phase === "paused" ? "Resume" : "Pause";
});

restartButton.addEventListener("click", () => resetRun());
muteToggle.addEventListener("change", () => {
  state.options.muted = muteToggle.checked;
  saveOptions();
});
motionToggle.addEventListener("change", () => {
  state.options.reducedMotion = motionToggle.checked;
  saveOptions();
});
tutorialToggle.addEventListener("change", () => {
  state.options.showTutorial = tutorialToggle.checked;
  saveOptions();
  tutorialPanel.hidden = !state.options.showTutorial || Boolean(localStorage.getItem(FIRST_RUN_KEY));
});
saveProfileButton.addEventListener("click", async () => {
  if (!platform) {
    return;
  }
  state.profile = await platform.saveProfile({
    displayName: playerNameInput.value.trim() || "Guest",
    loadouts: {
      ...(state.profile?.loadouts || {}),
      "flappy-primary": JSON.stringify(state.loadout)
    }
  });
  localStorage.setItem("pixel_player_name", state.profile.displayName);
  challengeStatus.textContent = "Profile saved.";
});
createChallengeButton.addEventListener("click", async () => {
  if (!platform) {
    return;
  }
  const scoreToBeat = Number.parseInt(challengeScoreInput.value, 10);
  if (!Number.isFinite(scoreToBeat) || scoreToBeat <= 0) {
    challengeStatus.textContent = "Enter a real score to beat.";
    return;
  }
  const payload = await platform.createChallenge({
    game: "flappy-pixel",
    mode: state.mode,
    scoreToBeat
  });
  challengeStatus.textContent = `Challenge created: ${payload.challenge.id}`;
  await refreshBoards();
});

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    flap();
  }
  if (event.code === "KeyP") {
    event.preventDefault();
    pauseButton.click();
  }
  if (event.code === "KeyR") {
    event.preventDefault();
    resetRun();
  }
});

window.addEventListener("blur", () => {
  if (game.phase === "running") {
    game.phase = "paused";
    pauseButton.textContent = "Resume";
  }
});

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  flap();
});

boot();
