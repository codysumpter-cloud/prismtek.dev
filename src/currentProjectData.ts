export type CurrentProjectLane = {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  bullets: string[];
  status: string;
  actionLabel: string;
  actionHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
};

export type BuiltFeatureHighlight = {
  title: string;
  body: string;
};

export const currentProjectLanes: CurrentProjectLane[] = [
  {
    id: "buddy-chat",
    eyebrow: "Live assistant",
    title: "Buddy Chat on Prismtek",
    summary: "The live helper surface for Prismtek visitors, with BMO as the visible chat companion and Buddy as the product lane.",
    bullets: ["Guest help lane", "Signed-in support lane", "Runtime status, starter prompts, voice, motion, and local transcript controls"],
    status: "Live site route",
    actionLabel: "Open Buddy Chat",
    actionHref: "/prism-agent/",
    secondaryLabel: "Manage account",
    secondaryHref: "/my-account/"
  },
  {
    id: "pixel-studio",
    eyebrow: "Creative tool",
    title: "Pixel Studio",
    summary: "The on-site creative product for pixel-art sprites, frame work, imports, exports, AI art-direction help, and Memory Wall publishing.",
    bullets: ["Brush, fill, eyedropper, magic wand, and lasso tools", "PNG/GIF/project import and export paths", "Memory Wall publishing"],
    status: "Public browser-first lane",
    actionLabel: "Open Pixel Studio",
    actionHref: "/pixel-studio/",
    secondaryLabel: "Open Memory Wall",
    secondaryHref: "/memory-wall/"
  },
  {
    id: "prismtek-apps",
    eyebrow: "Runnable workspace",
    title: "Prismtek Apps",
    summary: "The source home for Prismtek games, apps, tools, services, demos, and platform experiments.",
    bullets: ["Pixel Fruit Arena", "TamerNet Battle Sandbox", "Spin Street Showdown", "BeMore, Buddy, and PrismDS source lanes"],
    status: "Active monorepo",
    actionLabel: "View downloads",
    actionHref: "/downloads/",
    secondaryLabel: "See projects",
    secondaryHref: "/projects/"
  },
  {
    id: "prismcade",
    eyebrow: "Native + web arcade",
    title: "Prismcade",
    summary: "The arcade launcher and creator lane that now tracks browser games beside native macOS/iOS Prismcade launches without duplicating old names.",
    bullets: ["Flappy Pixel", "Prismtek Dino Dash", "Beat Em Up Buck", "Pixel Fruit Arena", "Prism Sky Hunt"],
    status: "Native launch set plus web catalog parity",
    actionLabel: "Browse arcade",
    actionHref: "/arcade-games/",
    secondaryLabel: "Open creator",
    secondaryHref: "/create/prismcade/"
  },
  {
    id: "pixel-fruit-arena",
    eyebrow: "Platform fighter",
    title: "Pixel Fruit Arena",
    summary: "A local platform-fighter lane for fruit powers, awakening, character identity, ring-outs, and platform readiness.",
    bullets: ["Playable browser/PWA MVP", "Web package path", "Release artifacts pending"],
    status: "Playable MVP",
    actionLabel: "Browse arcade",
    actionHref: "/arcade-games/",
    secondaryLabel: "View downloads",
    secondaryHref: "/downloads/"
  },
  {
    id: "tamernet",
    eyebrow: "Creature battles",
    title: "TamerNet Battle Sandbox",
    summary: "A creature-command battle prototype for readable fights, duel rules, rank rewards, and match receipts.",
    bullets: ["Playable browser prototype", "Web package path", "Release artifacts pending"],
    status: "Playable prototype",
    actionLabel: "See projects",
    actionHref: "/projects/",
    secondaryLabel: "Browse arcade",
    secondaryHref: "/arcade-games/"
  },
  {
    id: "spin-street-showdown",
    eyebrow: "Dome PvP",
    title: "Spin Street Showdown",
    summary: "A battle-top arena prototype focused on launch skill, RPM control, dome physics, Spirit Surge, rank, and rewards.",
    bullets: ["Playable browser prototype", "Physics/RPM pass", "Release artifacts pending"],
    status: "Playable prototype",
    actionLabel: "See projects",
    actionHref: "/projects/",
    secondaryLabel: "Browse arcade",
    secondaryHref: "/arcade-games/"
  },
  {
    id: "bemore",
    eyebrow: "Companion platform",
    title: "BeMore / Buddy system",
    summary: "The broader Buddy companion/operator platform that connects the public chat story to private project workflows, profile memory, and agent orchestration.",
    bullets: ["Buddy + Lil Buddy operating model", "Universal profile and repo instructions", "Private operator work stays outside the public site"],
    status: "Source-backed platform lane",
    actionLabel: "Open Buddy Chat",
    actionHref: "/prism-agent/",
    secondaryLabel: "Open account",
    secondaryHref: "/my-account/"
  },
  {
    id: "wildlands",
    eyebrow: "Itch game migration",
    title: "Wildlands: Critter Clash",
    summary: "The first itch.io game lane being brought into Prismtek Apps as a first-class playable game beside the newer prototypes.",
    bullets: ["Existing web game source", "Migration lane", "Release/download receipts pending"],
    status: "Migration pending",
    actionLabel: "See projects",
    actionHref: "/projects/",
    secondaryLabel: "View downloads",
    secondaryHref: "/downloads/"
  },
  {
    id: "vegapunk-brain",
    eyebrow: "Shared memory platform",
    title: "Vegapunk Brain / Knowledge Vault",
    summary: "The durable knowledge and graph-memory architecture behind shared Buddy ecosystem memory, event ingestion, and compiled knowledge.",
    bullets: ["Graph schema and validators", "Event and memory compiler lane", "Repo-backed knowledge architecture"],
    status: "Source-backed architecture",
    actionLabel: "See projects",
    actionHref: "/projects/"
  },
  {
    id: "buap",
    eyebrow: "Universal agent profile",
    title: "Buddy Universal Agent Profile",
    summary: "A portable Buddy profile format intended to make the Buddy operating style understandable to many AI chat and coding environments.",
    bullets: ["Universal profile files", "Codex/Claude/GPT handoff path", "OpenAI Symphony-style pack lane"],
    status: "Source-backed profile lane",
    actionLabel: "Open Buddy Chat",
    actionHref: "/prism-agent/",
    secondaryLabel: "See projects",
    secondaryHref: "/projects/"
  },
  {
    id: "prismds-rgds",
    eyebrow: "Handheld platform research",
    title: "PrismDS / RGDS support lane",
    summary: "The platform-readiness lane for RGDS, Android/Linux handheld modes, DS-style formatting research, and future package receipts.",
    bullets: ["RGDS Android/Linux targets", "DS-style research lane", "Real package claims stay pending until verified"],
    status: "Research and packaging lane",
    actionLabel: "View downloads",
    actionHref: "/downloads/",
    secondaryLabel: "See projects",
    secondaryHref: "/projects/"
  }
];

export const platformProjectLanes: CurrentProjectLane[] = [
  {
    id: "arcade-imports",
    eyebrow: "Arcade imports",
    title: "Prismtek arcade imports",
    summary: "Flappy Pixel, Crossy Pixel, Pixel Snake, Neon Brick Breaker, and Pixel Stacker are tracked as browser-first arcade games.",
    bullets: ["Shared arcade feel", "Browser smoke paths", "Package paths tracked"],
    status: "Active browser imports",
    actionLabel: "Browse arcade",
    actionHref: "/arcade-games/"
  }
];

export const shippedFeatureHighlights: BuiltFeatureHighlight[] = [
  {
    title: "Buddy/BMO live chat",
    body: "Chat modes, runtime status, starter prompts, local transcript storage, voice, motion, and degraded-state messaging."
  },
  {
    title: "Companion and world showcase",
    body: "Companion modes, creature roster, Kairos world state, runtime signals, provider ladder concepts, and donor repo mapping."
  },
  {
    title: "Creator and community loop",
    body: "Pixel Studio, Memory Wall, arcade games, account routes, school-safe guidance, and community pages now point through one story."
  },
  {
    title: "Platform honesty",
    body: "Playable, source-backed, migration, and package-pending lanes stay clearly separated so the site shows progress without fake download claims."
  }
];
