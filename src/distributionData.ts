import type { Action } from "./siteData";

export type InstallSurface = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  audience: string;
  privacy: string;
  installCommand?: string;
  installSteps: string[];
  actions: Action[];
  notes: string[];
};

export type LinkSurface = {
  title: string;
  body: string;
  href: string;
  label: string;
  meta: string;
};

const PRISMTEK_APPS_REPO = "https://github.com/codysumpter-cloud/prismtek-apps";
const PRISMTEK_APPS_ZIP = "https://codeload.github.com/codysumpter-cloud/prismtek-apps/zip/refs/heads/main";
const PRISMTEK_SITE_REPO = "https://github.com/codysumpter-cloud/prismtek-site";
const BUDDY_PROFILE_REPO = "https://github.com/codysumpter-cloud/buddy-universal-agent-profile";
const BMO_STACK_REPO = "https://github.com/codysumpter-cloud/bmo-stack";
const BMO_STACK_ZIP = "https://codeload.github.com/codysumpter-cloud/bmo-stack/zip/refs/heads/master";
const BMO_STACK_WINDOWS_ZIP = "/downloads/BMO-Windows-Desktop.zip";
const AUTOMINDLAB_ORG = "https://github.com/Automind-Lab";
const AUTOMINDLAB_DOMAIN = "https://automindlab.tech/";
const FLOWCOMMANDER_REPO = "https://github.com/Automind-Lab/FLOWCOMMANDER";

export const installSurfaces: InstallSurface[] = [
  {
    id: "public-html",
    eyebrow: "Browser-first surface",
    title: "Prismtek in the browser",
    description:
      "The fastest way to use Prismtek: Buddy Chat, Pixel Studio, browser arcade games, community routes, account features, and the current project map without a local install.",
    audience: "Best for visitors, creators, players, and anyone who wants the quickest path into the product.",
    privacy:
      "Public features stay available in the browser. Account, admin, and operator-only surfaces stay separate and only appear when the site supports them.",
    installSteps: [
      "Open the site and start with Buddy Chat, Pixel Studio, or the arcade.",
      "Create an account if you want saved progress, display names, and creator continuity.",
      "Move into downloads only when you want source, templates, or local workstation tooling."
    ],
    actions: [
      { label: "Open Buddy Chat", href: "/prism-agent/", variant: "primary" },
      { label: "Open Pixel Studio", href: "/pixel-studio/", variant: "secondary" },
      { label: "Play the arcade", href: "/arcade-games/", variant: "ghost" }
    ],
    notes: [
      "Good default path for most visitors.",
      "No separate installer is required for the public site experience."
    ]
  },
  {
    id: "prismtek-apps",
    eyebrow: "Current games and apps",
    title: "Prismtek Apps source",
    description:
      "The current monorepo lane for Prismtek games, apps, tools, services, demos, and platform-readiness work including Pixel Fruit Arena, TamerNet, Spin Street Showdown, Wildlands, and PrismDS/RGDS research.",
    audience: "Best for builders, testers, and anyone checking the real source behind the current games.",
    privacy:
      "The source repo is public when accessible through GitHub. Release artifacts are still labeled separately so source access is not confused with finished installers.",
    installCommand: "git clone https://github.com/codysumpter-cloud/prismtek-apps.git && cd prismtek-apps",
    installSteps: [
      "Download the repo zip or clone the repo.",
      "Open the game or app folder you want to inspect.",
      "Use each project README and validation scripts before treating a platform as verified."
    ],
    actions: [
      { label: "Download repo zip", href: PRISMTEK_APPS_ZIP, variant: "primary" },
      { label: "Open GitHub", href: PRISMTEK_APPS_REPO, variant: "secondary" },
      { label: "See project status", href: "/projects/", variant: "ghost" }
    ],
    notes: [
      "This is the most important public source lane for current Prismtek games.",
      "Downloadable game packages should be shown only when release artifacts exist."
    ]
  },
  {
    id: "starter-template",
    eyebrow: "Creator starter",
    title: "Prism Arcade starter template",
    description:
      "A public starter download for pixel-game experiments and site-friendly prototypes that need to fit the Prismtek visual style quickly.",
    audience: "Best for creators building lightweight browser games or art experiments.",
    privacy:
      "Template assets are public and safe to share. They do not expose private admin surfaces or personal runtime data.",
    installSteps: [
      "Download the starter template zip.",
      "Swap in your own art and logic while keeping the shared arcade conventions.",
      "Wire the game into the shared leaderboard and challenge platform before listing it publicly."
    ],
    actions: [
      {
        label: "Download starter template",
        href: "/wp-content/uploads/pixel-games/templates/prism-arcade-starter-template.zip",
        variant: "primary"
      },
      { label: "Open Pixel Studio", href: "/pixel-studio/", variant: "secondary" },
      { label: "Open Memory Wall", href: "/memory-wall/", variant: "ghost" }
    ],
    notes: [
      "Good for quick browser-first prototypes.",
      "Use the shared leaderboard and challenge platform when you wire a game into the site."
    ]
  },
  {
    id: "buddy-profile",
    eyebrow: "Universal agent profile",
    title: "Buddy Universal Agent Profile",
    description:
      "A portable Buddy profile lane for using the Buddy operating style across AI chats, coding assistants, and agent projects.",
    audience: "Best for people who want Buddy behavior, instructions, and project context outside this website.",
    privacy:
      "The profile files are public reference material. Private memories, credentials, admin access, and operator continuity stay outside the download.",
    installCommand: "git clone https://github.com/codysumpter-cloud/buddy-universal-agent-profile.git && cd buddy-universal-agent-profile",
    installSteps: [
      "Download or clone the profile repo.",
      "Read the install and usage docs for the target AI environment.",
      "Keep private project context separate from public profile files."
    ],
    actions: [
      { label: "Open BUAP repo", href: BUDDY_PROFILE_REPO, variant: "primary" },
      { label: "Open Buddy Chat", href: "/prism-agent/", variant: "secondary" },
      { label: "See projects", href: "/projects/", variant: "ghost" }
    ],
    notes: [
      "Useful for Codex, Claude, ChatGPT, and other agent-style environments.",
      "Treat it as a profile and instruction pack, not as a private memory dump."
    ]
  },
  {
    id: "bmo-stack",
    eyebrow: "Legacy/public operator kit",
    title: "BMO Stack",
    description:
      "The public install surface for the older BMO operator stack: routines, skills, continuity publishing, and reference contracts behind Prismtek's broader tooling story.",
    audience: "Best for operators and local builders who specifically need the BMO stack history.",
    privacy:
      "This is the public build. Personal continuity, admin tokens, operator inboxes, and private enterprise overlays are not shipped in this package.",
    installCommand: "git clone https://github.com/codysumpter-cloud/bmo-stack.git && cd bmo-stack",
    installSteps: [
      "Download the repo zip or clone the repo.",
      "Read the startup docs first so you know the public-versus-private split.",
      "Use the included routines and validation paths before changing runtime state."
    ],
    actions: [
      { label: "Download public zip", href: BMO_STACK_ZIP, variant: "primary" },
      { label: "Open GitHub", href: BMO_STACK_REPO, variant: "secondary" },
      { label: "Use Buddy Chat", href: "/prism-agent/", variant: "ghost" }
    ],
    notes: [
      "Kept as source/context for the public operator story.",
      "Buddy Chat and Prismtek Apps are the clearer current public lanes."
    ]
  },
  {
    id: "windows-workstation",
    eyebrow: "Native workstation",
    title: "BMO Windows Desktop",
    description:
      "The Windows workstation bundle from the public BMO lane: packaged PowerShell workstation shell, routines, repo awareness, validation surfaces, and supervised operator actions.",
    audience: "Best for Windows-first operators who want a local workstation instead of only using the browser.",
    privacy:
      "The downloadable bundle is public. Your personal accounts, admin continuity, and live site credentials still stay server-side and operator-only.",
    installCommand:
      "powershell -ExecutionPolicy Bypass -File .\\install.ps1",
    installSteps: [
      "Download the portable bundle and unzip it anywhere under your user profile.",
      "Run install.ps1 to register shortcuts, or launch.ps1 if you want the portable path first.",
      "Open the workstation, choose a repo workspace, and start with the built-in routines and validation actions."
    ],
    actions: [
      { label: "Download portable bundle", href: BMO_STACK_WINDOWS_ZIP, variant: "primary" },
      { label: "Open workstation docs", href: `${BMO_STACK_REPO}/blob/master/apps/windows-desktop/README.md`, variant: "secondary" },
      {
        label: "Open BMO Stack repo",
        href: BMO_STACK_REPO,
        variant: "ghost"
      }
    ],
    notes: [
      "This is a public workstation bundle, not a private admin build.",
      "Mission Control on prismtek.dev is the HTML control surface; the Windows download is the local workstation lane."
    ]
  }
];

export const linkSurfaces: LinkSurface[] = [
  {
    title: "Prismtek Apps",
    body: "The current public source lane for Prismtek games, apps, tools, services, demos, and platform-readiness work.",
    href: PRISMTEK_APPS_REPO,
    label: "Open prismtek-apps",
    meta: "github.com/codysumpter-cloud/prismtek-apps"
  },
  {
    title: "Prismtek site source",
    body: "The public source for the Prismtek website, including Pixel Studio, public pages, Buddy Chat framing, and the browser-first product shell.",
    href: PRISMTEK_SITE_REPO,
    label: "Open prismtek-site",
    meta: "github.com/codysumpter-cloud/prismtek-site"
  },
  {
    title: "Buddy Universal Agent Profile",
    body: "Portable Buddy profile and instruction lane for other AI chat and coding environments.",
    href: BUDDY_PROFILE_REPO,
    label: "Open BUAP",
    meta: "github.com/codysumpter-cloud/buddy-universal-agent-profile"
  },
  {
    title: "BMO Stack on GitHub",
    body: "Public operator stack repo with routines, skills, continuity tooling, and the Windows workstation source.",
    href: BMO_STACK_REPO,
    label: "Open bmo-stack",
    meta: "github.com/codysumpter-cloud/bmo-stack"
  },
  {
    title: "AutoMindLab org",
    body: "Public proof surface for the organization Cody and Taylor are building together. Private enterprise implementation repos are not exposed from this page.",
    href: AUTOMINDLAB_ORG,
    label: "Open AutoMindLab",
    meta: "github.com/Automind-Lab"
  },
  {
    title: "AutoMindLab domain",
    body: "Partner-facing domain for the enterprise lane Cody and Taylor are building together. Use this alongside the GitHub org when you need the business-facing AutoMindLab surface.",
    href: AUTOMINDLAB_DOMAIN,
    label: "Open automindlab.tech",
    meta: "automindlab.tech"
  },
  {
    title: "FLOWCOMMANDER",
    body: "AutoMindLab's field-service platform and one of the clearest examples of the broader delivery capability Cody and Taylor are building into the stack.",
    href: FLOWCOMMANDER_REPO,
    label: "Open FLOWCOMMANDER",
    meta: "github.com/Automind-Lab/FLOWCOMMANDER"
  },
  {
    title: "Buddy Chat",
    body: "The browser-first live assistant surface for Buddy/BMO chat, accounts, project help, and public product exploration.",
    href: "/prism-agent/",
    label: "Open Buddy Chat",
    meta: "prismtek.dev/prism-agent"
  },
  {
    title: "Enterprise contact path",
    body: "Use this when the work belongs in a private delivery lane, a consultation engagement, or a partner-side enterprise rollout.",
    href: "/contact-me/",
    label: "Contact Prismtek",
    meta: "prismtek.dev/contact-me"
  }
];

export const publicBoundaryBullets = [
  "The browser experience is the main public path for Buddy Chat, Pixel Studio, arcade play, and account-aware creative help.",
  "Prismtek Apps is the current source lane for games and platform work; release artifacts stay labeled separately.",
  "Downloads are for source access, templates, and optional local tooling.",
  "Admin surfaces and private enterprise work stay out of the public site flow."
];
