const gameCatalog = [
  {
    "slug": "flappy-pixel",
    "name": "Flappy Pixel",
    "tag": "Featured Runner",
    "summary": "A premium one-button runner built for quick retries, expressive loadouts, and serious score chasing.",
    "description": "Flappy Pixel is the flagship Prismtek arcade loop: low-friction start, sharp difficulty ramp, async duels, rotating modifiers, and cosmetic progression.",
    "featured": true,
    "categories": [
      "runner",
      "arcade",
      "one-button"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": true,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "gates cleared",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "classic",
        "mirror",
        "turbo",
        "challenge"
      ]
    },
    "scoreValidation": {
      "maxScore": 5000,
      "maxPerMinute": 420
    }
  },
  {
    "slug": "prismtek-dino-dash",
    "name": "Prismtek Dino Dash",
    "tag": "Native Prismcade",
    "summary": "Four-character dinosaur runner in the native macOS/iOS Prismcade app.",
    "description": "Prismtek Dino Dash is a native-only Prismcade runner with doux, mort, tard, and vita character select. It is not marked web-playable until a browser runtime exists.",
    "featured": false,
    "nativeOnly": true,
    "categories": [
      "runner",
      "arcade",
      "native"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": false,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "dash score",
      "asyncChallenges": false,
      "realtime": false,
      "modes": [
        "native"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 30000
    }
  },
  {
    "slug": "beat-em-up-buck",
    "name": "Beat Em Up Buck",
    "tag": "Native Prismcade",
    "summary": "Native Buck Borris brawler for macOS/iOS Prismcade.",
    "description": "Beat Em Up Buck is the canonical replacement for the old Buck Borris mini-game name. It is native-only for now and should not be shown as a browser-playable cabinet until a web runtime exists.",
    "featured": false,
    "nativeOnly": true,
    "aliases": [
      "Buck Borris",
      "Buck Borris Mini-Game"
    ],
    "categories": [
      "brawler",
      "arcade",
      "native"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": false,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "KO score",
      "asyncChallenges": false,
      "realtime": false,
      "modes": [
        "native"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 30000
    }
  },
  {
    "slug": "crossy-pixel",
    "name": "Crossy Pixel",
    "tag": "Featured Arcade",
    "summary": "Castle-climbing arcade runs with moving platforms, crushers, cannons, treasure, and room-to-room tower score chasing.",
    "description": "Crossy Pixel is now a tower-climb arcade game tuned for desktop, mobile, and Chromebook play with async challenge support.",
    "featured": true,
    "categories": [
      "arcade",
      "climber",
      "survival"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": false,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "tower score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "castle"
      ]
    },
    "scoreValidation": {
      "maxScore": 5000,
      "maxPerMinute": 320
    }
  },
  {
    "slug": "boss-lab",
    "name": "Boss Lab",
    "tag": "Featured Action",
    "summary": "Arena-style browser action with short rounds and solid score-duel hooks.",
    "description": "Boss Lab is a quick arena combat experiment with async challenge-friendly scoring.",
    "featured": true,
    "categories": [
      "action",
      "arena",
      "arcade"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "lab score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 20000
    }
  },
  {
    "slug": "byteblade-survivor",
    "name": "Byteblade Survivor",
    "tag": "Featured Survival",
    "summary": "Survival arcade loop built for immediate feedback and escalating crowd pressure.",
    "description": "Byteblade Survivor is a score-focused survival game with async duel support and low-friction runs.",
    "featured": true,
    "categories": [
      "survival",
      "action",
      "arcade"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "survival score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 30000
    }
  },
  {
    "slug": "crystal-cavern-miner",
    "name": "Crystal Cavern Miner",
    "tag": "Featured Miner",
    "summary": "A mining-and-dodge experiment with retro color direction and route-planning pressure.",
    "description": "Crystal Cavern Miner rewards risky routes, clean pickups, and longer survival chains.",
    "featured": true,
    "categories": [
      "arcade",
      "miner",
      "strategy"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "crystals banked",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 500000,
      "maxPerMinute": 12000
    }
  },
  {
    "slug": "dungeon-byte",
    "name": "Dungeon Byte",
    "tag": "Featured Dungeon",
    "summary": "Compact dungeon pressure with a browser-friendly footprint and clean challenge loops.",
    "description": "Dungeon Byte is a short-session dungeon crawler with async challenge support.",
    "featured": true,
    "categories": [
      "dungeon",
      "action",
      "roguelite"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "dungeon score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 25000
    }
  },
  {
    "slug": "gravity-golf-mini",
    "name": "Gravity Golf Mini",
    "tag": "Featured Puzzle",
    "summary": "Physics-flavored arcade golf with responsive retry loops and score-duel hooks.",
    "description": "Gravity Golf Mini blends puzzle reads with arcade speed and async score competition.",
    "featured": true,
    "categories": [
      "puzzle",
      "sports",
      "arcade"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "holes cleared",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 99999,
      "maxPerMinute": 4000
    }
  },
  {
    "slug": "laser-labyrinth",
    "name": "Laser Labyrinth",
    "tag": "Featured Puzzle",
    "summary": "A route-planning puzzle built around readable hazards and timing windows.",
    "description": "Laser Labyrinth is a school-safe puzzle game with async challenge routing and board support.",
    "featured": true,
    "categories": [
      "puzzle",
      "maze",
      "strategy"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "labs solved",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 99999,
      "maxPerMinute": 3000
    }
  },
  {
    "slug": "meteor-salvage-ops",
    "name": "Meteor Salvage Ops",
    "tag": "Arcade",
    "summary": "Salvage run built around quick risk-reward decisions and short action loops.",
    "description": "Meteor Salvage Ops is a lightweight salvage runner with async leaderboard and duel support.",
    "featured": false,
    "categories": [
      "arcade",
      "runner",
      "space"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "salvage score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 20000
    }
  },
  {
    "slug": "neon-stack-master",
    "name": "Neon Stack Master",
    "tag": "Arcade",
    "summary": "A clean stacking loop with strong score-chasing energy and easy async duels.",
    "description": "Neon Stack Master is a lightweight stacking game tuned for short competitive sessions.",
    "featured": false,
    "categories": [
      "puzzle",
      "arcade",
      "stacker"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "stacks placed",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 99999,
      "maxPerMinute": 5000
    }
  },
  {
    "slug": "neon-tunnel-drift",
    "name": "Neon Tunnel Drift",
    "tag": "Arcade",
    "summary": "Tunnel runner with a bright synthwave lane feel and simple competitive hooks.",
    "description": "Neon Tunnel Drift is a high-speed dodger for keyboard and touch score duels.",
    "featured": false,
    "categories": [
      "runner",
      "arcade",
      "racing"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": false,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "drift score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 25000
    }
  },
  {
    "slug": "orb-defender-lite",
    "name": "Orb Defender Lite",
    "tag": "Arcade",
    "summary": "Compact defensive play tuned for browser-first sessions and async competition.",
    "description": "Orb Defender Lite is a low-footprint defense game built for quick score duels.",
    "featured": false,
    "categories": [
      "defense",
      "arcade",
      "strategy"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "waves cleared",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 20000
    }
  },
  {
    "slug": "pixel-blast",
    "name": "Pixel Blast",
    "tag": "Arcade",
    "summary": "Straightforward retro action with immediate pick-up-and-play value.",
    "description": "Pixel Blast is a quick arcade shooter with public boards and async challenge duels.",
    "featured": false,
    "categories": [
      "shooter",
      "arcade",
      "retro"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "blast score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 25000
    }
  },
  {
    "slug": "pixel-heist-escape",
    "name": "Pixel Heist Escape",
    "tag": "Arcade",
    "summary": "Heist-flavored escape play with compact browser pacing.",
    "description": "Pixel Heist Escape rewards clean routes, quick reactions, and async challenge comparison.",
    "featured": false,
    "categories": [
      "stealth",
      "arcade",
      "escape"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "escape score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 18000
    }
  },
  {
    "slug": "pixel-invaders-mini",
    "name": "Pixel Invaders Mini",
    "tag": "Arcade",
    "summary": "Classic-inspired defense loop with a lightweight footprint and score-duel support.",
    "description": "Pixel Invaders Mini is a compact wave defense game built for browser-first score competition.",
    "featured": false,
    "categories": [
      "shooter",
      "arcade",
      "defense"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "invaders score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 25000
    }
  },
  {
    "slug": "pixel-pong",
    "name": "Pixel Pong",
    "tag": "Arcade",
    "summary": "A Prismtek-flavored evergreen that works on desktop, touch, and fast async duels.",
    "description": "Pixel Pong is a classic two-paddle score game with public boards and challenge links.",
    "featured": false,
    "categories": [
      "sports",
      "arcade",
      "two-player"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "pong score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "solo",
        "local-versus"
      ]
    },
    "scoreValidation": {
      "maxScore": 9999,
      "maxPerMinute": 1000
    }
  },
  {
    "slug": "pixel-position",
    "name": "Pixel Position",
    "tag": "Arcade",
    "summary": "Precision-driven play built around placement, timing, and clean challenge loops.",
    "description": "Pixel Position is a precision arcade game with async duel support and school-safe presentation.",
    "featured": false,
    "categories": [
      "arcade",
      "precision",
      "puzzle"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "precision score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 99999,
      "maxPerMinute": 4000
    }
  },
  {
    "slug": "pixel-snake",
    "name": "Pixel Snake",
    "tag": "Featured Arena",
    "summary": "Arena snake with boosts, kill pressure, comeback drops, and a stronger score-chasing loop.",
    "description": "Pixel Snake is Prismtek's competitive arena snake cabinet with aggressive bots, mass-for-speed boosting, and public score pressure.",
    "featured": true,
    "categories": [
      "arcade",
      "arena",
      "survival"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": false,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "arena score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "arena"
      ]
    },
    "scoreValidation": {
      "maxScore": 250000,
      "maxPerMinute": 12000
    }
  },
  {
    "slug": "neon-brick-breaker",
    "name": "Neon Brick Breaker",
    "tag": "Featured Breaker",
    "summary": "Fast paddle control, wave pressure, and modifier bursts tuned for short-session score chasing.",
    "description": "Neon Brick Breaker is Prismtek's native brick breaker cabinet with multiball spikes, width boosts, and verified public boards.",
    "featured": true,
    "categories": [
      "arcade",
      "breaker",
      "survival"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "breaker score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "survival"
      ]
    },
    "scoreValidation": {
      "maxScore": 500000,
      "maxPerMinute": 18000
    }
  },
  {
    "slug": "pixel-stacker",
    "name": "Pixel Stacker",
    "tag": "Featured Stacker",
    "summary": "A timing-heavy tower chase where perfect drops keep width and misses shave the stack.",
    "description": "Pixel Stacker is Prismtek's native stacking cabinet with wobble pressure, perfect placement bonuses, and leaderboard-friendly short runs.",
    "featured": true,
    "categories": [
      "arcade",
      "stacker",
      "timing"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "tower score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "tower"
      ]
    },
    "scoreValidation": {
      "maxScore": 250000,
      "maxPerMinute": 12000
    }
  },
  {
    "slug": "prism-companion-lab",
    "name": "Prism Companion Lab",
    "tag": "Lab",
    "summary": "A companion experiment tied into the wider Prismtek ecosystem and progression systems.",
    "description": "Prism Companion Lab is a light systems sandbox with async challenge support and cross-site progression hooks.",
    "featured": false,
    "categories": [
      "lab",
      "creature",
      "sandbox"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "companion score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "lab"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 15000
    }
  },
  {
    "slug": "prism-puck-arena",
    "name": "Prism Puck Arena",
    "tag": "Arcade",
    "summary": "Arena puck play with a clean read and energetic visual contrast.",
    "description": "Prism Puck Arena is a compact sports-action game with async duels and replay-friendly scoring.",
    "featured": false,
    "categories": [
      "sports",
      "arena",
      "arcade"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "pucks scored",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 99999,
      "maxPerMinute": 5000
    }
  },
  {
    "slug": "prism-sky-hunt",
    "name": "Prism Sky Hunt",
    "tag": "Arcade",
    "summary": "Sky-chase action with a lightweight browser profile and score-duel focus.",
    "description": "Prism Sky Hunt is a short-session hunting arcade with async challenge support.",
    "featured": false,
    "categories": [
      "arcade",
      "shooter",
      "air"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": false,
      "chromebook": true,
      "keyboard": true,
      "touch": false,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "hunt score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 22000
    }
  },
  {
    "slug": "reactor-overload",
    "name": "Reactor Overload",
    "tag": "Arcade",
    "summary": "An overload-pressure concept built around escalating tempo and efficient score chasing.",
    "description": "Reactor Overload is a tempo game with simple async competition and low-overhead runs.",
    "featured": false,
    "categories": [
      "arcade",
      "survival",
      "reaction"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "reactor score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 22000
    }
  },
  {
    "slug": "signal-scramble",
    "name": "Signal Scramble",
    "tag": "Puzzle",
    "summary": "A signal-routing concept that fits the site's systems feel and school-safe goals.",
    "description": "Signal Scramble is a puzzle game with quick daily board potential and async challenges.",
    "featured": false,
    "categories": [
      "puzzle",
      "strategy",
      "logic"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": true,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "signals solved",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 99999,
      "maxPerMinute": 3000
    }
  },
  {
    "slug": "turbo-rail-rider",
    "name": "Turbo Rail Rider",
    "tag": "Arcade",
    "summary": "High-speed browser action with a Prismtek lane aesthetic and async duel support.",
    "description": "Turbo Rail Rider is a responsive lane runner with public boards and challenge-friendly scoring.",
    "featured": false,
    "categories": [
      "runner",
      "arcade",
      "racing"
    ],
    "schoolSafe": true,
    "compatibility": {
      "desktop": true,
      "mobile": true,
      "chromebook": true,
      "keyboard": true,
      "touch": true,
      "mouse": false,
      "controller": false,
      "lowSpec": true
    },
    "competition": {
      "metric": "score",
      "metricLabel": "rail score",
      "asyncChallenges": true,
      "realtime": false,
      "modes": [
        "standard"
      ]
    },
    "scoreValidation": {
      "maxScore": 999999,
      "maxPerMinute": 30000
    }
  }
];

export default gameCatalog;
