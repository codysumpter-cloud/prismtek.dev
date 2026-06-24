import { toFrameDelta } from "../shared/frame-loop.js";

const canvas = document.getElementById("c");
const context = canvas.getContext("2d");
const ui = document.getElementById("ui");
const leaderboard = document.getElementById("lb");
const pauseButton = document.getElementById("pause");
const restartButton = document.getElementById("restart");

const TILE = 32;
const ROWS = 15;
const COLS = 10;

let lastSubmittedScore = 0;
let best = Number(localStorage.crossy_pixel_best || 0);
let lives = 3;
let score = 0;
let level = 1;
let started = false;
let over = false;
let paused = false;
let lastTimestamp = 0;
let frog = { x: 4, y: 14 };
let cars = [];
let logs = [];
let touchStart = null;
let gamepadState = {
  up: false,
  down: false,
  left: false,
  right: false
};

function laneY(row) {
  return row * TILE;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

async function loadLeaderboard() {
  try {
    const response = await fetch("/wp-json/prismtek/v1/scores?game=crossy-pixel&limit=5", {
      cache: "no-store"
    });
    const data = await response.json();
    leaderboard.innerHTML = `<h4>Top hoppers</h4><ol>${
      (data.entries || [])
        .map((entry) => `<li>${entry.playerName}: <strong>${entry.score}</strong></li>`)
        .join("") || "<li>No scores yet.</li>"
    }</ol>`;
  } catch {
    leaderboard.innerHTML = "<h4>Top hoppers</h4><ol><li>Leaderboard unavailable.</li></ol>";
  }
}

function submitScore(nextScore) {
  try {
    const numericScore = Number(nextScore) || 0;
    if (numericScore <= 0 || numericScore <= lastSubmittedScore) {
      return;
    }

    lastSubmittedScore = numericScore;
    void fetch("/wp-json/prismtek/v1/scores", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        game: "crossy-pixel",
        score: numericScore,
        name: localStorage.getItem("pixel_player_name") || "Guest",
        playerKey: localStorage.getItem("pixel_player_key") || ""
      })
    })
      .catch(() => {})
      .finally(() => {
        void loadLeaderboard();
      });
  } catch {
    // Ignore score submission failures in the local runtime.
  }
}

function buildLevel() {
  cars = [];
  logs = [];
  const speedBoost = 0.25 * (level - 1);

  [10, 11, 12].forEach((row, index) => {
    const dir = index % 2 ? -1 : 1;
    const speed = rand(1.4, 2.3) + speedBoost;
    for (let carIndex = 0; carIndex < 3; carIndex += 1) {
      cars.push({
        row,
        x: carIndex * 130 + rand(0, 60),
        w: 58,
        h: 22,
        dir,
        speed,
        color: ["#ffb347", "#ff6b6b", "#8ecae6"][carIndex % 3]
      });
    }
  });

  [6, 7, 8].forEach((row, index) => {
    const dir = index % 2 ? 1 : -1;
    const speed = rand(1.1, 1.9) + speedBoost * 0.7;
    for (let logIndex = 0; logIndex < 2; logIndex += 1) {
      logs.push({
        row,
        x: logIndex * 170 + rand(0, 90),
        w: 104,
        h: 20,
        dir,
        speed
      });
    }
  });
}

function resetPosition() {
  frog = { x: 4, y: 14 };
}

function syncUi() {
  ui.textContent = `Lives ${lives} - Score ${score} - Level ${level} - Best ${best}`;
}

function restart() {
  lives = 3;
  score = 0;
  level = 1;
  started = false;
  over = false;
  paused = false;
  lastTimestamp = 0;
  buildLevel();
  resetPosition();
  syncUi();
  pauseButton.textContent = "Pause";
}

function move(dx, dy) {
  if (over || paused) {
    return;
  }

  started = true;
  frog.x = Math.max(0, Math.min(COLS - 1, frog.x + dx));
  frog.y = Math.max(0, Math.min(ROWS - 1, frog.y + dy));
}

function rectsOverlap(left, right) {
  return left.x < right.x + right.w && left.x + left.w > right.x && left.y < right.y + right.h && left.y + left.h > right.y;
}

function loseLife() {
  lives -= 1;
  resetPosition();
  if (lives <= 0) {
    over = true;
    if (score > best) {
      best = score;
      localStorage.crossy_pixel_best = String(best);
      submitScore(best);
    }
  }
  syncUi();
}

function update(deltaFrames) {
  if (!started || over || paused) {
    return;
  }

  for (const car of cars) {
    car.x += car.dir * car.speed * deltaFrames;
    if (car.dir > 0 && car.x > 340) {
      car.x = -car.w - 6;
    }
    if (car.dir < 0 && car.x < -car.w - 10) {
      car.x = 330;
    }
  }

  for (const log of logs) {
    log.x += log.dir * log.speed * deltaFrames;
    if (log.dir > 0 && log.x > 350) {
      log.x = -log.w - 8;
    }
    if (log.dir < 0 && log.x < -log.w - 12) {
      log.x = 332;
    }
  }

  const frogRect = { x: frog.x * TILE + 8, y: frog.y * TILE + 8, w: 16, h: 16 };

  if (frog.y >= 10 && frog.y <= 12) {
    for (const car of cars) {
      if (car.row !== frog.y) {
        continue;
      }

      const carRect = { x: car.x, y: laneY(car.row) + 6, w: car.w, h: car.h };
      if (rectsOverlap(frogRect, carRect)) {
        loseLife();
        return;
      }
    }
  }

  if (frog.y >= 6 && frog.y <= 8) {
    let onLog = false;

    for (const log of logs) {
      if (log.row !== frog.y) {
        continue;
      }

      const logRect = { x: log.x, y: laneY(log.row) + 6, w: log.w, h: log.h };
      if (rectsOverlap(frogRect, logRect)) {
        onLog = true;
        const nextX = frog.x * TILE + log.dir * log.speed * deltaFrames;
        frog.x = Math.round(nextX / TILE);
        break;
      }
    }

    if (!onLog || frog.x < 0 || frog.x >= COLS) {
      loseLife();
      return;
    }
  }

  if (frog.y === 0) {
    score += 10 + level * 2;
    if (score > best) {
      best = score;
      localStorage.crossy_pixel_best = String(best);
      submitScore(best);
    }
    level = Math.min(9, level + 1);
    buildLevel();
    resetPosition();
    syncUi();
  }
}

function draw() {
  context.fillStyle = "#122";
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let row = 0; row < ROWS; row += 1) {
    if (row === 0) {
      context.fillStyle = "#205f30";
    } else if (row >= 6 && row <= 8) {
      context.fillStyle = "#1e4f86";
    } else if (row >= 10 && row <= 12) {
      context.fillStyle = "#2f2f2f";
    } else {
      context.fillStyle = "#2f7b3b";
    }
    context.fillRect(0, row * TILE, canvas.width, TILE);
  }

  context.fillStyle = "rgba(255,255,255,.2)";
  for (let row = 0; row < ROWS; row += 1) {
    context.fillRect(0, row * TILE, canvas.width, 1);
  }

  logs.forEach((log) => {
    context.fillStyle = "#8b5a2b";
    context.fillRect(log.x, log.row * TILE + 6, log.w, 20);
    context.fillStyle = "#6d4520";
    context.fillRect(log.x + 4, log.row * TILE + 10, log.w - 8, 12);
  });

  cars.forEach((car) => {
    context.fillStyle = car.color;
    context.fillRect(car.x, car.row * TILE + 6, car.w, 22);
    context.fillStyle = "rgba(0,0,0,.25)";
    context.fillRect(car.x + 6, car.row * TILE + 18, car.w - 12, 10);
  });

  context.fillStyle = "#8bff5f";
  context.fillRect(frog.x * TILE + 8, frog.y * TILE + 8, 16, 16);
  context.fillStyle = "#112";
  context.fillRect(frog.x * TILE + 10, frog.y * TILE + 10, 3, 3);
  context.fillRect(frog.x * TILE + 19, frog.y * TILE + 10, 3, 3);

  if (!started) {
    context.fillStyle = "rgba(0,0,0,.55)";
    context.fillRect(44, 196, 232, 88);
    context.fillStyle = "#fff";
    context.fillText("Tap or Swipe to Start", 80, 236);
  }

  if (paused && !over) {
    context.fillStyle = "rgba(0,0,0,.55)";
    context.fillRect(90, 210, 140, 58);
    context.fillStyle = "#fff";
    context.fillText("Paused", 136, 244);
  }

  if (over) {
    context.fillStyle = "rgba(0,0,0,.65)";
    context.fillRect(38, 186, 244, 108);
    context.fillStyle = "#fff";
    context.fillText("Game Over", 130, 228);
    context.fillText("Tap to Restart", 116, 252);
  }
}

function frame(timestamp) {
  if (!lastTimestamp) {
    lastTimestamp = timestamp;
  }

  const deltaFrames = Math.min(3, toFrameDelta(timestamp - lastTimestamp, 48));
  lastTimestamp = timestamp;

   const pad = navigator.getGamepads ? navigator.getGamepads()[0] : null;
   const nextGamepadState = {
    up: Boolean(pad && ((pad.buttons[12] && pad.buttons[12].pressed) || (pad.buttons[0] && pad.buttons[0].pressed) || pad.axes[1] < -0.55)),
    down: Boolean(pad && ((pad.buttons[13] && pad.buttons[13].pressed) || pad.axes[1] > 0.55)),
    left: Boolean(pad && ((pad.buttons[14] && pad.buttons[14].pressed) || pad.axes[0] < -0.55)),
    right: Boolean(pad && ((pad.buttons[15] && pad.buttons[15].pressed) || pad.axes[0] > 0.55))
   };

  if (nextGamepadState.up && !gamepadState.up) {
    move(0, -1);
  }
  if (nextGamepadState.down && !gamepadState.down) {
    move(0, 1);
  }
  if (nextGamepadState.left && !gamepadState.left) {
    move(-1, 0);
  }
  if (nextGamepadState.right && !gamepadState.right) {
    move(1, 0);
  }
  gamepadState = nextGamepadState;

  update(deltaFrames);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }

  if (event.key === "p" || event.key === "P") {
    paused = !paused;
    pauseButton.textContent = paused ? "Resume" : "Pause";
    return;
  }

  if (event.key === "w" || event.key === "ArrowUp") {
    move(0, -1);
  }
  if (event.key === "s" || event.key === "ArrowDown") {
    move(0, 1);
  }
  if (event.key === "a" || event.key === "ArrowLeft") {
    move(-1, 0);
  }
  if (event.key === "d" || event.key === "ArrowRight") {
    move(1, 0);
  }
  if (event.key === "r" || event.key === "R") {
    restart();
  }
});

[["u", 0, -1], ["d", 0, 1], ["l", -1, 0], ["r", 1, 0]].forEach(([id, dx, dy]) => {
  document.getElementById(id).onclick = () => move(dx, dy);
});

canvas.addEventListener("pointerdown", (event) => {
  touchStart = { x: event.clientX, y: event.clientY };
  started = true;
  if (over) {
    restart();
  }
});

canvas.addEventListener("pointerup", (event) => {
  if (!touchStart) {
    return;
  }

  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
    if (!over) {
      move(0, -1);
    }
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
  if (over) {
    return;
  }
  paused = !paused;
  pauseButton.textContent = paused ? "Resume" : "Pause";
});

restartButton.addEventListener("click", () => restart());

submitScore(best);
void loadLeaderboard();
restart();
requestAnimationFrame(frame);
