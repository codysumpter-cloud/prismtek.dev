(function () {
  const PLAYER_NAME_KEY = "pixel_player_name";
  const PLAYER_KEY_KEY = "pixel_player_key";
  const CONTROL_BUTTON_PRESS_MS = 110;
  const DPAD_THRESHOLD = 0.45;
  const PRIMARY_ACTION_IDS = ["start", "fire", "drop", "submit", "shoot"];
  const SECONDARY_ACTION_IDS = ["pause", "resume"];
  const RESTART_ACTION_IDS = ["restart", "reset", "new"];
  const CONTROL_HINT =
    "Use the game page for clear rankings, challenges, and quick help. Need on-screen buttons? Open touch controls.";

  function sanitizeHttpErrorText(rawText) {
    if (typeof rawText !== "string") {
      return "";
    }

    return rawText
      .replace(/<!DOCTYPE[^>]*>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function fetchJson(url, init) {
    return fetch(url, {
      headers: {
        accept: "application/json",
        ...(init && init.headers ? init.headers : {})
      },
      ...init
    }).then(async (response) => {
      const contentType = response.headers.get("content-type") || "";
      const rawText = await response.text();
      const trimmed = rawText.trim();
      const looksJson = contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[");
      let payload = null;

      if (looksJson && trimmed) {
        try {
          payload = JSON.parse(trimmed);
        } catch {
          payload = null;
        }
      }

      if (!response.ok) {
        throw new Error(
          (payload && payload.error) ||
            sanitizeHttpErrorText(trimmed) ||
            `Request failed with HTTP ${response.status}`
        );
      }

      if (!payload) {
        throw new Error("Response was not valid JSON.");
      }

      return payload;
    });
  }

  function formatGameSlug(slug) {
    return (slug || "arcade-game")
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  function syncIdentity(session) {
    if (typeof localStorage === "undefined" || !session) {
      return session;
    }

    if (session.playerName) {
      localStorage.setItem(PLAYER_NAME_KEY, session.playerName);
    }
    if (session.playerKey) {
      localStorage.setItem(PLAYER_KEY_KEY, session.playerKey);
    }

    return session;
  }

  function getSession() {
    return fetchJson("/wp-json/prismtek/v1/session").then(syncIdentity);
  }

  function getProfile() {
    return fetchJson("/wp-json/prismtek/v1/profile").then((payload) => payload.profile);
  }

  function saveProfile(update) {
    return fetchJson("/wp-json/prismtek/v1/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(update)
    }).then((payload) => {
      syncIdentity({
        playerName: payload.profile.displayName,
        playerKey: payload.profile.playerKey
      });
      return payload.profile;
    });
  }

  function submitRun(run) {
    const playerName = localStorage.getItem(PLAYER_NAME_KEY) || "Guest";
    const playerKey = localStorage.getItem(PLAYER_KEY_KEY) || "";
    return fetchJson("/wp-json/prismtek/v1/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...run,
        name: playerName,
        playerKey
      })
    }).then((payload) => payload.entry);
  }

  function getLeaderboards(game, options) {
    const search = new URLSearchParams({
      game,
      limit: String((options && options.limit) || 8)
    });
    if (options && options.mode) {
      search.set("mode", options.mode);
    }
    if (options && options.window) {
      search.set("window", options.window);
    }
    return fetchJson(`/wp-json/prismtek/v1/leaderboards?${search.toString()}`);
  }

  function getChallenges(game, options) {
    const search = new URLSearchParams({
      game,
      limit: String((options && options.limit) || 12)
    });
    const playerKey = localStorage.getItem(PLAYER_KEY_KEY);
    if (playerKey) {
      search.set("playerKey", playerKey);
    }
    if (options && options.state) {
      search.set("state", options.state);
    }
    return fetchJson(`/wp-json/prismtek/v1/challenges?${search.toString()}`);
  }

  function createChallenge(challenge) {
    return fetchJson("/wp-json/prismtek/v1/challenges", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(challenge)
    });
  }

  function claimChallenge(challengeId) {
    return fetchJson(`/wp-json/prismtek/v1/challenges/${challengeId}/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}"
    });
  }

  function getLegacyGameSlug() {
    const segments = window.location.pathname.split("/").filter(Boolean);
    const marker = segments.indexOf("pixel-games");
    if (marker >= 0 && segments[marker + 1]) {
      return segments[marker + 1];
    }

    return (document.title || "arcade-game")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function isEmbeddedMode() {
    const search = new URLSearchParams(window.location.search);
    if (search.get("embed") === "1") {
      return true;
    }

    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }

  function dispatchKey(type, key, code) {
    const createEvent = () =>
      new KeyboardEvent(type, {
        key,
        code,
        bubbles: true,
        cancelable: true
      });

    window.dispatchEvent(createEvent());
    document.dispatchEvent(createEvent());

    if (document.activeElement && typeof document.activeElement.dispatchEvent === "function") {
      document.activeElement.dispatchEvent(createEvent());
    }
  }

  const heldKeys = new Map();

  function setKeyHeld(key, code, nextValue) {
    const previousValue = heldKeys.get(key) === true;
    if (previousValue === nextValue) {
      return;
    }

    heldKeys.set(key, nextValue);
    dispatchKey(nextValue ? "keydown" : "keyup", key, code);
  }

  function pulseKey(key, code, durationMs) {
    setKeyHeld(key, code, true);
    window.setTimeout(() => {
      setKeyHeld(key, code, false);
    }, durationMs || CONTROL_BUTTON_PRESS_MS);
  }

  function clickFirstButton(ids) {
    for (const id of ids) {
      const element = document.getElementById(id);
      if (element && typeof element.click === "function") {
        element.click();
        return true;
      }
    }

    return false;
  }

  function runPrimaryAction() {
    if (clickFirstButton(PRIMARY_ACTION_IDS)) {
      return;
    }

    pulseKey(" ", "Space");
  }

  function runSecondaryAction() {
    if (clickFirstButton(SECONDARY_ACTION_IDS)) {
      return;
    }

    pulseKey("Enter", "Enter");
  }

  function runPauseAction() {
    if (clickFirstButton(["pause"])) {
      return;
    }

    pulseKey("p", "KeyP");
  }

  function runRestartAction() {
    if (clickFirstButton(RESTART_ACTION_IDS)) {
      return;
    }

    pulseKey("r", "KeyR");
  }

  function installSharedStyles() {
    if (document.getElementById("prismtek-legacy-arcade-style")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "prismtek-legacy-arcade-style";
    style.textContent = `
      .prismtek-utility-rail {
        position: fixed;
        top: 12px;
        right: 12px;
        z-index: 9999;
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: flex-end;
        max-width: min(92vw, 460px);
      }
      .prismtek-utility-pill,
      .prismtek-control-button {
        border: 1px solid rgba(135, 156, 255, 0.46);
        background: rgba(12, 17, 42, 0.92);
        color: #f6f3ff;
        font: 600 13px/1.2 "Trebuchet MS", system-ui, sans-serif;
        letter-spacing: 0.03em;
        box-shadow: 0 12px 30px rgba(3, 8, 26, 0.32);
      }
      .prismtek-utility-pill {
        padding: 10px 12px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .prismtek-utility-copy {
        display: grid;
        gap: 4px;
      }
      .prismtek-utility-copy strong {
        font-size: 0.92rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .prismtek-utility-copy span {
        font-size: 0.8rem;
        color: rgba(246, 243, 255, 0.82);
      }
      .prismtek-utility-pill a,
      .prismtek-utility-pill button {
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
        text-decoration: none;
        padding: 0;
      }
      .prismtek-control-dock {
        position: fixed;
        left: 50%;
        bottom: 16px;
        transform: translateX(-50%);
        z-index: 9999;
        display: none;
        gap: 12px;
        align-items: end;
        width: min(92vw, 560px);
        justify-content: space-between;
        pointer-events: none;
      }
      .prismtek-control-dock[data-visible="true"] {
        display: flex;
      }
      .prismtek-control-cluster,
      .prismtek-action-cluster {
        display: grid;
        gap: 8px;
        pointer-events: auto;
      }
      .prismtek-control-cluster {
        grid-template-columns: repeat(3, 60px);
      }
      .prismtek-action-cluster {
        grid-template-columns: repeat(2, minmax(70px, 88px));
      }
      .prismtek-control-button {
        min-height: 54px;
        border-radius: 16px;
        padding: 0;
        cursor: pointer;
      }
      .prismtek-control-button[data-accent="true"] {
        background: rgba(255, 210, 140, 0.96);
        color: #1d1531;
        border-color: rgba(255, 210, 140, 0.98);
      }
      .prismtek-control-spacer {
        visibility: hidden;
      }
      .prismtek-control-toggle {
        display: none;
      }
      html.prismtek-focus-mode,
      body.prismtek-focus-mode {
        min-height: 100dvh;
        overflow: hidden;
      }
      body.prismtek-focus-mode canvas {
        max-height: calc(100dvh - 150px);
        margin-inline: auto;
      }
      body.prismtek-focus-mode .prismtek-utility-rail {
        top: max(12px, env(safe-area-inset-top));
      }
      body.prismtek-focus-mode .prismtek-control-dock {
        bottom: max(16px, env(safe-area-inset-bottom));
      }
      @media (pointer: coarse), (max-width: 960px) {
        .prismtek-control-toggle {
          display: inline-flex;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function setDockVisible(visible) {
    const dock = document.querySelector(".prismtek-control-dock");
    if (dock) {
      dock.setAttribute("data-visible", visible ? "true" : "false");
    }
    const toggle = document.querySelector("[data-role='touch-toggle']");
    if (toggle) {
      toggle.textContent = visible ? "Hide touch controls" : "Show touch controls";
    }
  }

  function isTouchFriendlyViewport() {
    return window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 960;
  }

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function isFocusModeActive() {
    return document.body.classList.contains("prismtek-focus-mode");
  }

  function syncExpandButton() {
    const button = document.querySelector("[data-role='expand-view']");
    if (button) {
      button.textContent = isFullscreenActive() || isFocusModeActive() ? "Exit fullscreen" : "Make fullscreen";
    }
  }

  function setFocusMode(active) {
    document.documentElement.classList.toggle("prismtek-focus-mode", active);
    document.body.classList.toggle("prismtek-focus-mode", active);
    syncExpandButton();
  }

  async function toggleExpandedView() {
    const target = document.querySelector("canvas") || document.documentElement;
    if (isFullscreenActive()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        await document.webkitExitFullscreen();
      }
      syncExpandButton();
      return;
    }

    if (isFocusModeActive()) {
      setFocusMode(false);
      return;
    }

    try {
      if (target.requestFullscreen) {
        await target.requestFullscreen();
        syncExpandButton();
        return;
      }

      if (target.webkitRequestFullscreen) {
        await target.webkitRequestFullscreen();
        syncExpandButton();
        return;
      }
    } catch {
      // Ignore restricted-browser fullscreen failures and fall through to focus mode.
    }

    setFocusMode(true);
    if (typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  function createButton(label, handler, options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "prismtek-control-button";
    button.textContent = label;
    if (options && options.accent) {
      button.setAttribute("data-accent", "true");
    }

    const onPressStart = (event) => {
      event.preventDefault();
      handler(true);
    };
    const onPressEnd = (event) => {
      event.preventDefault();
      handler(false);
    };

    button.addEventListener("pointerdown", onPressStart);
    button.addEventListener("pointerup", onPressEnd);
    button.addEventListener("pointerleave", onPressEnd);
    button.addEventListener("pointercancel", onPressEnd);
    return button;
  }

  function buildUtilityRail() {
    if (document.querySelector(".prismtek-utility-rail")) {
      return;
    }

    const rail = document.createElement("div");
    rail.className = "prismtek-utility-rail";

    const status = document.createElement("div");
    status.className = "prismtek-utility-pill";
    status.innerHTML = `
      <div class="prismtek-utility-copy">
        <strong data-role="title">${formatGameSlug(getLegacyGameSlug())}</strong>
        <span data-role="detail">${CONTROL_HINT}</span>
        <span data-role="board">Loading game info...</span>
      </div>
    `;

    const links = document.createElement("div");
    links.className = "prismtek-utility-pill";

    const hubLink = document.createElement("a");
    hubLink.href = `/play/${getLegacyGameSlug()}/`;
    hubLink.textContent = "Game page";
    links.appendChild(hubLink);

    const fullscreenButton = document.createElement("button");
    fullscreenButton.type = "button";
    fullscreenButton.setAttribute("data-role", "expand-view");
    fullscreenButton.textContent = "Expand view";
    fullscreenButton.addEventListener("click", () => {
      void toggleExpandedView();
    });
    links.appendChild(fullscreenButton);

    const controlsButton = document.createElement("button");
    controlsButton.type = "button";
    controlsButton.className = "prismtek-control-toggle";
    controlsButton.setAttribute("data-role", "touch-toggle");
    controlsButton.textContent = "Show touch controls";
    controlsButton.addEventListener("click", () => {
      const dock = document.querySelector(".prismtek-control-dock");
      const currentlyVisible = dock && dock.getAttribute("data-visible") === "true";
      setDockVisible(!currentlyVisible);
    });
    links.appendChild(controlsButton);

    rail.appendChild(status);
    rail.appendChild(links);
    document.body.appendChild(rail);
  }

  async function hydrateUtilityRail() {
    const rail = document.querySelector(".prismtek-utility-rail");
    if (!rail) {
      return;
    }

    const titleNode = rail.querySelector("[data-role='title']");
    const detailNode = rail.querySelector("[data-role='detail']");
    const boardNode = rail.querySelector("[data-role='board']");
    const slug = getLegacyGameSlug();

    try {
      const [catalogPayload, leaderboardPayload] = await Promise.all([
        fetchJson("/wp-json/prismtek/v1/catalog"),
        fetchJson(`/wp-json/prismtek/v1/leaderboards?game=${slug}&window=all-time&limit=1`)
      ]);
      const game =
        Array.isArray(catalogPayload && catalogPayload.games)
          ? catalogPayload.games.find((entry) => entry && entry.slug === slug)
          : null;
      const champion =
        Array.isArray(leaderboardPayload && leaderboardPayload.entries) && leaderboardPayload.entries.length
          ? leaderboardPayload.entries[0]
          : null;

      if (titleNode) {
        titleNode.textContent = game && game.name ? game.name : formatGameSlug(slug);
      }
      if (detailNode) {
        detailNode.textContent =
          game && game.summary ? game.summary : "Open the game page when you want clearer rankings and challenge controls.";
      }
      if (boardNode) {
        boardNode.textContent = champion
          ? `Top player: ${champion.playerName} - ${champion.score}`
          : "No score on the wall yet. Be the first run up.";
      }
    } catch {
      if (titleNode) {
        titleNode.textContent = formatGameSlug(slug);
      }
      if (detailNode) {
        detailNode.textContent = CONTROL_HINT;
      }
      if (boardNode) {
        boardNode.textContent = "Boards sync when the arcade API is reachable.";
      }
    }
  }

  function buildControlDock() {
    if (document.querySelector(".prismtek-control-dock")) {
      return;
    }

    const dock = document.createElement("div");
    dock.className = "prismtek-control-dock";
    dock.setAttribute("data-visible", "false");

    const dpad = document.createElement("div");
    dpad.className = "prismtek-control-cluster";
    dpad.appendChild(document.createElement("span")).className = "prismtek-control-spacer";
    dpad.appendChild(
      createButton("↑", (pressed) => {
        setKeyHeld("ArrowUp", "ArrowUp", pressed);
      })
    );
    dpad.appendChild(document.createElement("span")).className = "prismtek-control-spacer";
    dpad.appendChild(
      createButton("←", (pressed) => {
        setKeyHeld("ArrowLeft", "ArrowLeft", pressed);
      })
    );
    dpad.appendChild(
      createButton("↓", (pressed) => {
        setKeyHeld("ArrowDown", "ArrowDown", pressed);
      })
    );
    dpad.appendChild(
      createButton("→", (pressed) => {
        setKeyHeld("ArrowRight", "ArrowRight", pressed);
      })
    );

    const actions = document.createElement("div");
    actions.className = "prismtek-action-cluster";
    actions.appendChild(
      createButton(
        "Action",
        (pressed) => {
          if (pressed) {
            runPrimaryAction();
          }
        },
        { accent: true }
      )
    );
    actions.appendChild(
      createButton("Menu", (pressed) => {
        if (pressed) {
          runSecondaryAction();
        }
      })
    );
    actions.appendChild(
      createButton("Pause", (pressed) => {
        if (pressed) {
          runPauseAction();
        }
      })
    );
    actions.appendChild(
      createButton("Retry", (pressed) => {
        if (pressed) {
          runRestartAction();
        }
      })
    );

    dock.appendChild(dpad);
    dock.appendChild(actions);
    document.body.appendChild(dock);
  }

  function setupGamepadBridge() {
    const state = {
      primary: false,
      secondary: false,
      pause: false,
      restart: false,
      up: false,
      down: false,
      left: false,
      right: false
    };

    function tick() {
      const pad = navigator.getGamepads ? navigator.getGamepads()[0] : null;
      const nextState = {
        primary: Boolean(pad && pad.buttons[0] && pad.buttons[0].pressed),
        secondary: Boolean(pad && pad.buttons[1] && pad.buttons[1].pressed),
        pause: Boolean(pad && pad.buttons[9] && pad.buttons[9].pressed),
        restart: Boolean(pad && pad.buttons[8] && pad.buttons[8].pressed),
        up:
          Boolean(pad && pad.buttons[12] && pad.buttons[12].pressed) ||
          Boolean(pad && pad.axes && pad.axes[1] < -DPAD_THRESHOLD),
        down:
          Boolean(pad && pad.buttons[13] && pad.buttons[13].pressed) ||
          Boolean(pad && pad.axes && pad.axes[1] > DPAD_THRESHOLD),
        left:
          Boolean(pad && pad.buttons[14] && pad.buttons[14].pressed) ||
          Boolean(pad && pad.axes && pad.axes[0] < -DPAD_THRESHOLD),
        right:
          Boolean(pad && pad.buttons[15] && pad.buttons[15].pressed) ||
          Boolean(pad && pad.axes && pad.axes[0] > DPAD_THRESHOLD)
      };

      setKeyHeld("ArrowUp", "ArrowUp", nextState.up);
      setKeyHeld("ArrowDown", "ArrowDown", nextState.down);
      setKeyHeld("ArrowLeft", "ArrowLeft", nextState.left);
      setKeyHeld("ArrowRight", "ArrowRight", nextState.right);

      if (nextState.primary && !state.primary) {
        runPrimaryAction();
      }
      if (nextState.secondary && !state.secondary) {
        runSecondaryAction();
      }
      if (nextState.pause && !state.pause) {
        runPauseAction();
      }
      if (nextState.restart && !state.restart) {
        runRestartAction();
      }

      Object.assign(state, nextState);
      window.requestAnimationFrame(tick);
    }

    window.requestAnimationFrame(tick);
  }

  function initLegacyEnhancements() {
    installSharedStyles();
    if (!isEmbeddedMode()) {
      buildUtilityRail();
      void hydrateUtilityRail();
      buildControlDock();
      syncExpandButton();
      if (isTouchFriendlyViewport()) {
        setDockVisible(false);
      }
    }
    setupGamepadBridge();
    getSession().catch(() => {
      // Direct game launches should still work even if the shared session path is offline.
    });

    document.addEventListener("fullscreenchange", syncExpandButton);
    document.addEventListener("webkitfullscreenchange", syncExpandButton);
  }

  window.PrismGamePlatform = {
    getSession,
    getProfile,
    saveProfile,
    submitRun,
    getLeaderboards,
    getChallenges,
    createChallenge,
    claimChallenge,
    getLegacyGameSlug
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLegacyEnhancements, { once: true });
  } else {
    initLegacyEnhancements();
  }
})();
