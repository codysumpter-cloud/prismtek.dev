(function () {
  const PLAYER_NAME_KEY = "pixel_player_name";
  const PLAYER_KEY_KEY = "pixel_player_key";

  async function fetchJson(url, init) {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        ...(init && init.headers ? init.headers : {})
      },
      ...init
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || `Request failed with HTTP ${response.status}`);
    }
    return payload;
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

  async function getSession() {
    const payload = await fetchJson("/wp-json/prismtek/v1/session");
    return syncIdentity(payload);
  }

  async function getProfile() {
    const payload = await fetchJson("/wp-json/prismtek/v1/profile");
    return payload.profile;
  }

  async function saveProfile(update) {
    const payload = await fetchJson("/wp-json/prismtek/v1/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(update)
    });
    syncIdentity({
      playerName: payload.profile.displayName,
      playerKey: payload.profile.playerKey
    });
    return payload.profile;
  }

  async function submitRun(run) {
    const playerName = localStorage.getItem(PLAYER_NAME_KEY) || "Guest";
    const playerKey = localStorage.getItem(PLAYER_KEY_KEY) || "";
    const payload = await fetchJson("/wp-json/prismtek/v1/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...run,
        name: playerName,
        playerKey
      })
    });
    return payload.entry;
  }

  async function getLeaderboards(game, options) {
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

  async function getChallenges(game, options) {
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

  async function createChallenge(challenge) {
    return fetchJson("/wp-json/prismtek/v1/challenges", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(challenge)
    });
  }

  async function claimChallenge(challengeId) {
    return fetchJson(`/wp-json/prismtek/v1/challenges/${challengeId}/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}"
    });
  }

  window.PrismGamePlatform = {
    getSession,
    getProfile,
    saveProfile,
    submitRun,
    getLeaderboards,
    getChallenges,
    createChallenge,
    claimChallenge
  };
})();
