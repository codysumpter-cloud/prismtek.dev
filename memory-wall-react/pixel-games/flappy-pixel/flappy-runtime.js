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
const summaryUnlocks = document.getElementById("summary-unlocks");
const tutorialPanel = document.getElementById("tutorial-panel");
const cosmeticsShell = document.getElementById("cosmetics-shell");
const lobbyStatus = document.getElementById("lobby-status");

const platform = window.PrismGamePlatform || null;
const dailyModifier = selectDailyModifier(new Date());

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
  pipeTimer: 0,
  pipes: [],
  particles: [],
  messages: [],
  hitFlash: 0,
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
  game.countdown = 180;
  game.startGraceFrames = 0;
  game.bufferedFlap = false;
  game.elapsedMs = 0;
  game.taps = 0;
  game.nearMisses = 0;
  game.pipeTimer = 0;
  game.pipes = [];
  game.particles = [];
  game.messages = [];
  game.hitFlash = 0;
  game.bird = {
    x: 110,
    y: 320,
    vy: 0,
    radius: 16,
    wing: 0
  };
  summaryPanel.hidden = true;
  state.lastTimestamp = 0;
}

function setMode(mode) {
  state.mode = mode;
  currentModeLabel.textContent = mode;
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
  for (let index = 0; index < 18; index += 1) {
    game.particles.push({
      x: game.bird.x,
      y: game.bird.y,
      vx: (Math.random() - 0.5) * 5,
      vy: (Math.random() - 0.5) * 5,
      life: state.options.reducedMotion ? 18 : 32
    });
  }

  const previousBest = state.progression.bestScore;
  const nextBest = Math.max(previousBest, game.score);
  state.progression.bestScore = nextBest;
  state.progression.totalRuns += 1;
  state.progression.totalFlaps += game.taps;
  state.progression.totalNearMisses += game.nearMisses;
  state.progression = unlockFlappyCosmetics(state.progression);
  saveProgression();

  summaryScore.textContent = String(game.score);
  summaryBest.textContent = String(nextBest);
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
    platform.getLeaderboards("flappy-pixel", { limit: 5, window: "all-time", mode: state.mode }),
    platform.getChallenges("flappy-pixel", { limit: 6 })
  ]);

  leaderboardList.innerHTML = (leaderboardPayload.entries || [])
    .map((entry) => `<li><span>${entry.playerName}</span><strong>${entry.score}</strong></li>`)
    .join("") || "<li>No pilots yet.</li>";

  challengeList.innerHTML = (challengePayload.challenges || [])
    .map(
      (challenge) => `
        <li>
          <strong>${challenge.challengerName}</strong>
          <span>Beat ${challenge.scoreToBeat}</span>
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

function render() {
  const palette = getPalette();
  context.clearRect(0, 0, game.width, game.height);
  context.fillStyle = "#83b8ff";
  context.fillRect(0, 0, game.width, game.height);
  context.fillStyle = "#d8f3ff";
  for (let cloud = 0; cloud < 4; cloud += 1) {
    const offset = ((performance.now() / 40) + cloud * 140) % (game.width + 120);
    context.fillRect(game.width - offset, 70 + cloud * 44, 58, 16);
  }

  context.fillStyle = "#7ddc7b";
  context.fillRect(0, game.height - 120, game.width, 120);

  game.pipes.forEach((pipe) => {
    context.fillStyle = "#2b8842";
    context.fillRect(pipe.x, 0, 68, pipe.top);
    context.fillRect(pipe.x, pipe.top + pipe.gap, 68, game.height - pipe.top - pipe.gap);
    context.fillStyle = "#57cc6a";
    context.fillRect(pipe.x + 6, 6, 56, Math.max(0, pipe.top - 12));
    context.fillRect(pipe.x + 6, pipe.top + pipe.gap + 6, 56, Math.max(0, game.height - pipe.top - pipe.gap - 12));
  });

  const bird = game.bird;
  context.save();
  context.translate(bird.x, bird.y);
  context.rotate(Math.max(-0.45, Math.min(0.55, bird.vy * 0.05)));
  context.fillStyle = palette.body;
  context.fillRect(-14, -12, 28, 24);
  context.fillStyle = palette.wing;
  context.fillRect(-10, -4, 14, 12);
  context.fillStyle = "#1a1622";
  context.fillRect(4, -4, 4, 4);
  if (state.loadout.accessory === "accessory:visor") {
    context.fillStyle = "#53d7ff";
    context.fillRect(-8, -8, 16, 4);
  }
  if (state.loadout.accessory === "accessory:cap") {
    context.fillStyle = "#2f4ccf";
    context.fillRect(-10, -14, 20, 6);
  }
  if (state.loadout.accessory === "accessory:crown") {
    context.fillStyle = "#ffe16b";
    context.fillRect(-8, -16, 16, 5);
  }
  context.restore();

  if (state.loadout.trail !== "trail:none") {
    context.fillStyle = palette.trail;
    context.fillRect(bird.x - 26, bird.y - 4, 12, 8);
  }

  game.messages = game.messages
    .map((message) => ({ ...message, y: message.y - 0.3, life: message.life - 1 }))
    .filter((message) => message.life > 0);

  game.messages.forEach((message) => {
    context.fillStyle = message.color;
    context.font = "16px monospace";
    context.fillText(message.text, message.x, message.y);
  });

  context.fillStyle = "rgba(14, 18, 42, 0.55)";
  context.fillRect(12, 12, 220, 84);
  context.fillStyle = "#fff";
  context.font = "bold 24px monospace";
  context.fillText(`Score ${game.score}`, 20, 40);
  context.font = "16px monospace";
  context.fillText(`Best ${state.progression.bestScore}`, 20, 64);
  context.fillText(`${dailyModifier.label} | ${state.mode}`, 20, 86);

  if (game.phase === "tutorial") {
    context.fillStyle = "rgba(15, 16, 29, 0.72)";
    context.fillRect(32, 230, game.width - 64, 150);
    context.fillStyle = "#fff";
    context.font = "bold 22px monospace";
    context.fillText("Tap to start training", 78, 286);
    context.font = "16px monospace";
    context.fillText("Space, click, touch, or gamepad A", 72, 320);
  }

  if (game.phase === "countdown") {
    context.fillStyle = "rgba(15, 16, 29, 0.52)";
    context.fillRect(100, 240, 220, 110);
    context.fillStyle = "#fff";
    context.font = "bold 48px monospace";
    context.fillText(String(Math.max(1, Math.ceil(game.countdown / 60))), 186, 310);
  }

  if (game.hitFlash > 0) {
    context.fillStyle = `rgba(255, 88, 88, ${game.hitFlash / 18})`;
    context.fillRect(0, 0, game.width, game.height);
  }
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
      game.startGraceFrames = 32;
      if (game.bufferedFlap) {
        game.bird.vy = tuning.flapStrength;
        game.taps += 1;
      } else {
        game.bird.vy = -1.35;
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
  game.startGraceFrames = Math.max(0, game.startGraceFrames - deltaFrames);
  game.bird.vy += tuning.gravity * deltaFrames * graceMultiplier;
  game.bird.y += game.bird.vy * deltaFrames * (state.mode === "turbo" ? 1.03 : 1);
  game.bird.wing = (game.bird.wing + deltaFrames) % 10;

  if (game.pipeTimer >= tuning.spawnFrames) {
    spawnPipe();
    game.pipeTimer = 0;
  }

  game.pipes.forEach((pipe) => {
    pipe.x -= tuning.speed * deltaFrames * (state.mode === "turbo" ? 1.16 : 1.04);

    const nearMissZone = pipe.x + 68 > game.bird.x - 12 && pipe.x < game.bird.x + 10;
    if (!pipe.nearMissed && nearMissZone) {
      const topDistance = Math.abs(game.bird.y - pipe.top);
      const bottomDistance = Math.abs(game.bird.y - (pipe.top + pipe.gap));
      if (topDistance < 20 || bottomDistance < 20) {
        pipe.nearMissed = true;
        game.nearMisses += 1;
        addMessage("Near miss", "#59d9ff");
      }
    }

    if (!pipe.scored && pipe.x + 68 < game.bird.x) {
      pipe.scored = true;
      game.score += 1;
      addMessage(`+1 streak ${game.score}`, "#ffe16b");
      if (shouldShowMilestone(game.score)) {
        addMessage(`Milestone ${game.score}!`, "#ff9ecd");
      }
    }

    const hitPipe =
      game.bird.x + 12 > pipe.x &&
      game.bird.x - 12 < pipe.x + 68 &&
      (game.bird.y - 12 < pipe.top || game.bird.y + 12 > pipe.top + pipe.gap);
    if (hitPipe) {
      crash();
    }
  });

  game.pipes = game.pipes.filter((pipe) => pipe.x > -88);
  game.hitFlash = Math.max(0, game.hitFlash - deltaFrames);

  if (game.bird.y < 12 || game.bird.y > game.height - 120) {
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
      lobbyStatus.textContent = "Shared leaderboards and duels are live.";
    } catch (error) {
      lobbyStatus.textContent = error instanceof Error ? error.message : "Platform services unavailable.";
    }
  }

  currentModeLabel.textContent = state.mode;
  dailyModifierLabel.textContent = `${dailyModifier.label}: ${dailyModifier.description}`;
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

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  flap();
});

boot();
