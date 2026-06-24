export type DonorRepoCard = {
  id: string;
  name: string;
  repo: string;
  role: string;
  summary: string;
  route: string;
};

export type FactoryTemplate = {
  id: string;
  name: string;
  description: string;
  bestFor: string[];
  supportedModels?: string[];
};

export type FactoryPrototype = {
  slug: string;
  title: string;
  description: string;
  lane: "ai" | "game" | "creative" | "multiplayer";
};

export type FactoryModel = {
  id: string;
  name: string;
  provider: string;
  parameters: string;
  description: string;
  bestFor: string[];
  freeTier: boolean;
};

export type OperatorTab = {
  id: string;
  name: string;
  summary: string;
};

export type WorkspaceAction = {
  id: string;
  name: string;
  summary: string;
};

export type BackendService = {
  id: string;
  name: string;
  summary: string;
};

export type BlueprintEntity = {
  id: string;
  name: string;
  summary: string;
};

export type CompanionMode = {
  id: string;
  name: string;
  summary: string;
};

export type CreatureType = {
  id: string;
  name: string;
  temperament: string;
  specialty: string;
};

export type KairosEvent = {
  id: string;
  name: string;
  effect: string;
};

export type CompanionSignal = {
  id: string;
  name: string;
  summary: string;
};

export type CompanionCommand = {
  id: string;
  command: string;
  summary: string;
};

export const DONOR_REPO_CARDS: DonorRepoCard[] = [
  {
    id: "prismtek-dev-mega-app",
    name: "prismtek.dev_mega-app",
    repo: "codysumpter-cloud/prismtek.dev_mega-app",
    role: "Enterprise App Factory donor",
    summary:
      "Private operator-platform monorepo with browser-first operator tabs, app-factory models, workspace sync, sandbox sessions, admin surfaces, and a Firebase-backed service layer.",
    route: "/builder-studio/"
  },
  {
    id: "bmo-app",
    name: "BMO-app",
    repo: "codysumpter-cloud/BMO-app",
    role: "BMO companion donor",
    summary:
      "Private BMO experience app with creature companions, Prismo's World, provider fallback cues, network awareness, and stronger account handling.",
    route: "/prism-agent/"
  }
];

export const APP_FACTORY_TEMPLATES: FactoryTemplate[] = [
  {
    id: "bmo-stack-full",
    name: "BMO Stack Full",
    description: "Complete BMO Stack deployment with the agent framework, operator posture, and local-model support.",
    bestFor: ["full operator stack", "local-first runtime", "council systems"],
    supportedModels: ["gemma4-e2b", "gemma4-2b", "gemma4-7b", "gemma4-27b", "nemotron3-120b", "nemotron3-8b"]
  },
  {
    id: "prismtek-site-pro",
    name: "Prismtek Site Pro",
    description: "Advanced Prismtek site starter tuned for the public web surface and polished delivery.",
    bestFor: ["website launches", "content surfaces", "public product UI"],
    supportedModels: ["gemma4-7b", "gemma4-27b"]
  },
  {
    id: "bmo-agent",
    name: "BMO Agent",
    description: "AI agent framework with wake-word support and character customization.",
    bestFor: ["assistant UX", "character layer", "task flow"]
  },
  {
    id: "openclaw-harness",
    name: "OpenClaw Harness",
    description: "High-performance harness for Claude-style agents.",
    bestFor: ["coding workflows", "tool execution", "sandbox orchestration"]
  }
];

export const APP_FACTORY_MODEL_CATALOG: FactoryModel[] = [
  {
    id: "gemma4-e2b",
    name: "Gemma 4 E2B",
    provider: "Google",
    parameters: "2B",
    description: "Optimized for edge and browser-oriented inference paths.",
    bestFor: ["edge prototypes", "browser inference", "lightweight assistant lanes"],
    freeTier: true
  },
  {
    id: "gemma4-2b",
    name: "Gemma 4 2B",
    provider: "Google",
    parameters: "2B",
    description: "Lightweight Gemma route for mobile, low-cost, or fast iteration surfaces.",
    bestFor: ["mobile-first UX", "fast testing", "constrained devices"],
    freeTier: true
  },
  {
    id: "gemma4-7b",
    name: "Gemma 4 7B",
    provider: "Google",
    parameters: "7B",
    description: "Balanced general-purpose Gemma route for public-facing experiences.",
    bestFor: ["site copilots", "balanced reasoning", "interactive product lanes"],
    freeTier: true
  },
  {
    id: "gemma4-27b",
    name: "Gemma 4 27B",
    provider: "Google",
    parameters: "27B",
    description: "Higher-end Gemma route for complex reasoning and heavier coding tasks.",
    bestFor: ["deep reasoning", "code generation", "higher-fidelity outputs"],
    freeTier: true
  },
  {
    id: "nemotron3-120b",
    name: "Nemotron-3 120B Super Cloud",
    provider: "NVIDIA",
    parameters: "120B",
    description: "Cloud-heavy Nemotron route for complex reasoning and large operator workloads.",
    bestFor: ["operator depth", "complex planning", "large workflow orchestration"],
    freeTier: true
  },
  {
    id: "nemotron3-8b",
    name: "Nemotron-3 8B",
    provider: "NVIDIA",
    parameters: "8B",
    description: "Lower-latency Nemotron route for fast real-time application flows.",
    bestFor: ["real-time surfaces", "low-latency actions", "chat responsiveness"],
    freeTier: true
  }
];

export const APP_FACTORY_PROTOTYPES: FactoryPrototype[] = [
  { slug: "ai-edge-gallery", title: "AI Edge Gallery", description: "Curated edge-AI showcase and interactive skill gallery.", lane: "ai" },
  { slug: "cosmic-flow", title: "Cosmic Flow", description: "Live collaborative particle-art playground.", lane: "creative" },
  { slug: "function-call-kitchen", title: "Function Call Kitchen", description: "Tool-calling demo with a simulated kitchen full of actions.", lane: "ai" },
  { slug: "gemini-runner", title: "Gemini Runner", description: "Synthwave runner concept with Gemini flavor.", lane: "game" },
  { slug: "gemini-slingshot", title: "Gemini Slingshot", description: "Bubble-shooter concept with model-assisted aiming.", lane: "game" },
  { slug: "image-to-voxel-art", title: "Image to Voxel Art", description: "Turns source imagery into voxel scene ideas.", lane: "creative" },
  { slug: "infinite-heroes", title: "Infinite Heroes", description: "Localized and personalized comic-book generator.", lane: "ai" },
  { slug: "infogenius", title: "InfoGenius", description: "Research-plus-visual-generation concept for grounded explainers.", lane: "ai" },
  { slug: "lumina-festival", title: "Lumina Festival", description: "Immersive landing-page concept with scroll-driven effects.", lane: "creative" },
  { slug: "massive-multiplayer-laser-tag", title: "Massive Multiplayer Laser Tag", description: "Fast real-time multiplayer action concept.", lane: "multiplayer" },
  { slug: "multiplayer-neon-snake", title: "Multiplayer Neon Snake", description: "Real-time shared snake arena on a neon grid.", lane: "multiplayer" },
  { slug: "svg-generator", title: "SVG Generator", description: "Prompt-to-vector workflow for clean icon and scene output.", lane: "creative" },
  { slug: "synthwave-space", title: "Synthwave Space", description: "Retro 3D arcade concept with a strong visual direction.", lane: "game" },
  { slug: "type-motion", title: "Type Motion", description: "Text-to-motion concept for cinematic animated output.", lane: "creative" },
  { slug: "voxel-toy-box", title: "Voxel Toy Box", description: "Block-based sculpture and rebuild playground.", lane: "creative" },
  { slug: "voxel-toy-box-2", title: "Voxel Toy Box 2", description: "Follow-on voxel toy concept with the same tactile focus.", lane: "creative" }
];

export const OPERATOR_SURFACE_TABS: OperatorTab[] = [
  { id: "dashboard", name: "Dashboard", summary: "Top-level operator health and system posture view." },
  { id: "workspaces", name: "Workspaces", summary: "Generated workspace inventory with repo-link and sync posture." },
  { id: "models", name: "Model Hub", summary: "Browser-visible model catalog for template-aware app planning." },
  { id: "factory", name: "App Factory", summary: "Template-driven generation lane with model selection and job tracking." },
  { id: "sandbox", name: "Sandbox", summary: "Session launcher for ephemeral operator or code-execution environments." },
  { id: "billing", name: "Billing", summary: "Commercial surface for usage posture and enterprise plan framing." },
  { id: "admin", name: "Admin", summary: "Protected stats and logs surface for higher-trust operators." }
];

export const WORKSPACE_LIFECYCLE_ACTIONS: WorkspaceAction[] = [
  { id: "create", name: "Create workspace", summary: "Spin up a fresh workspace record from a chosen template." },
  { id: "generate", name: "Generate to workspace", summary: "Turn a factory job into a tracked generated workspace." },
  { id: "sync", name: "Sync workspace", summary: "Run a bounded repo-sync action with last-synced feedback." },
  { id: "sandbox", name: "Launch sandbox", summary: "Open an attached sandbox session for the workspace context." },
  { id: "delete", name: "Delete workspace", summary: "Remove an obsolete workspace without pretending it is permanent infra." }
];

export const OPERATOR_BACKEND_SERVICES: BackendService[] = [
  { id: "google-auth", name: "Google auth and ID tokens", summary: "The donor web app moved from local token mocks to Firebase-backed sign-in and ID-token sessioning." },
  { id: "firestore-templates", name: "Firestore template catalog", summary: "App factory templates are mirrored into Firestore instead of living only in memory." },
  { id: "firestore-workspaces", name: "Firestore workspaces", summary: "Workspace inventory, sync timestamps, and ownership now persist through Firestore documents." },
  { id: "firestore-sandbox", name: "Sandbox session records", summary: "Sandbox launches now create persisted backend session records for operator visibility." },
  { id: "system-logs", name: "System log collection", summary: "Admin stats and logs now reflect Firestore-backed operational events instead of pure mock state." }
];

export const FIREBASE_BLUEPRINT_ENTITIES: BlueprintEntity[] = [
  { id: "user", name: "User", summary: "Signed-in operator identity document carrying role, email, and creation metadata." },
  { id: "workspace", name: "Workspace", summary: "Workspace record with owner, template, repo URL, sync timestamps, and runtime status." },
  { id: "app-template", name: "AppTemplate", summary: "Template definition persisted as backend data for the app-factory layer." },
  { id: "sandbox-session", name: "SandboxSession", summary: "Ephemeral sandbox lifecycle record with owner, workspace, and expiry metadata." },
  { id: "system-log", name: "SystemLog", summary: "Platform-wide event record used by admin and lifecycle surfaces." }
];

export const BMO_COMPANION_MODES: CompanionMode[] = [
  { id: "face", name: "Face", summary: "Idle BMO presence with expressive face states and fast feedback." },
  { id: "chat", name: "Chat", summary: "Direct BMO conversation lane with a provider ladder behind it." },
  { id: "tasks", name: "Tasks", summary: "Personal task tracking and checklist flow scoped to the signed-in user." },
  { id: "code", name: "Code", summary: "Donor concept for parity-aware coding help and technical assistance." },
  { id: "agent", name: "Agent", summary: "Creature companion lane with feeding, training, and display mode choices." },
  { id: "prismo", name: "Prismo's World", summary: "Kairos world-state, battles, trades, and higher-level companion play." }
];

export const BMO_CREATURE_TYPES: CreatureType[] = [
  { id: "tengu", name: "Tengu", temperament: "quick, watchful, slightly mischievous", specialty: "default battle-ready companion" },
  { id: "robot", name: "Robot", temperament: "steady, precise, practical", specialty: "structured helper and durable operator buddy" },
  { id: "cat", name: "Cat", temperament: "curious, selective, independent", specialty: "low-maintenance style creature" },
  { id: "slime", name: "Slime", temperament: "adaptable, playful, resilient", specialty: "easy onboarding creature with friendly vibes" },
  { id: "capybara", name: "Capybara", temperament: "calm, social, unbothered", specialty: "relaxed co-op and community presence" }
];

export const KAIROS_EVENTS: KairosEvent[] = [
  { id: "none", name: "No Event", effect: "Normal world state with no global modifier." },
  { id: "eclipse", name: "Eclipse", effect: "High-drama event window for rare or boosted activity." },
  { id: "harvest", name: "Harvest", effect: "Reward-heavy event for growth, gathering, and progress boosts." },
  { id: "storm", name: "Storm", effect: "Riskier event with tension, volatility, and higher-stakes outcomes." }
];

export const BMO_RUNTIME_SIGNALS: CompanionSignal[] = [
  { id: "network-status", name: "Network status", summary: "The donor app surfaced online versus offline posture directly in the BMO screen." },
  { id: "provider-fallback", name: "Provider fallback", summary: "Chat turns exposed provider fallback state instead of pretending every response was primary-path." },
  { id: "identity-sync", name: "Identity sync", summary: "Google sign-in and profile photo updates were treated as part of the companion loop." },
  { id: "error-boundary", name: "Error boundary", summary: "The donor wrapped the BMO screen in a visible crash boundary instead of silent failure." }
];

export const BMO_WORLD_SYSTEMS: CompanionSignal[] = [
  { id: "kairos-global-state", name: "Kairos global state", summary: "A shared world-state document changed event windows and battle modifiers." },
  { id: "battles", name: "Battles", summary: "Creature battles were mapped as a first-class Prismo's World lane." },
  { id: "trades", name: "Trades", summary: "Companion trading existed as a visible social mechanic, even if still partial." },
  { id: "rankings-explore", name: "Rankings and explore", summary: "Prismo's World also reserved rankings and exploration as future-facing creature lanes." }
];

export const BMO_COMMAND_CONCEPTS: CompanionCommand[] = [
  { id: "buddy-stats", command: "/buddy stats", summary: "Return the active companion's key stats and level information." },
  { id: "buddy-train", command: "/buddy train", summary: "Train the active companion, award XP, and respect a cooldown window." }
];

export const BMO_PROVIDER_LADDER = ["local", "nvidia", "gemini", "openai"] as const;
