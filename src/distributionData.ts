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

const BMO_STACK_REPO = "https://github.com/codysumpter-cloud/bmo-stack";
const BMO_STACK_ZIP = "https://codeload.github.com/codysumpter-cloud/bmo-stack/zip/refs/heads/master";
const BMO_STACK_WINDOWS_ZIP = "/downloads/BMO-Windows-Desktop.zip";
const OPENCLAW_REPO = "https://github.com/codysumpter-cloud/openclaw";
const OPENCLAW_ZIP = "https://codeload.github.com/codysumpter-cloud/openclaw/zip/refs/heads/main";
const AUTOMINDLAB_ORG = "https://github.com/Automind-Lab";
const AUTOMINDLAB_DOMAIN = "https://automindlab.tech/";
const FLOWCOMMANDER_REPO = "https://github.com/Automind-Lab/FLOWCOMMANDER";
const PRISMTEK_SITE_REPO = "https://github.com/codysumpter-cloud/prismtek-site";

export const installSurfaces: InstallSurface[] = [
  {
    id: "public-html",
    eyebrow: "Browser-first surface",
    title: "Prismtek in the browser",
    description:
      "The fastest way to use Prismtek: Pixel Studio, browser arcade games, BMO chat, community routes, and account features that work without a local install.",
    audience: "Best for visitors, creators, and anyone who wants the quickest path into the product.",
    privacy:
      "Public features stay available in the browser. Account, admin, and operator-only surfaces stay separate and only appear when the site actually supports them.",
    installSteps: [
      "Open the site and start with Pixel Studio, the arcade, or BMO.",
      "Create an account if you want saved progress, display names, and creator continuity.",
      "Move into downloads only when you want local source or workstation tooling."
    ],
    actions: [
      { label: "Open Pixel Studio", href: "/pixel-studio/", variant: "primary" },
      { label: "Play the arcade", href: "/arcade-games/", variant: "secondary" },
      { label: "Chat with BMO", href: "/prism-agent/", variant: "ghost" }
    ],
    notes: [
      "Good default path for most visitors.",
      "No separate installer is required for the public site experience."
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
    id: "bmo-stack",
    eyebrow: "Public operator kit",
    title: "BMO Stack",
    description:
      "The public install surface for BMO's operator stack: routines, skills, continuity publishing, and the reference contracts behind Prismtek's broader tooling story.",
    audience: "Best for operators, local builders, and teams who want the public BMO operating environment.",
    privacy:
      "This is the public build. Personal continuity, admin tokens, operator inboxes, and private enterprise overlays are not shipped in this package.",
    installCommand: "git clone https://github.com/codysumpter-cloud/bmo-stack.git && cd bmo-stack",
    installSteps: [
      "Download the repo zip or clone the repo.",
      "Read the startup docs first so you know the public-versus-private split.",
      "Use the included routines and validation paths before changing runtime state."
    ],
    actions: [
      { label: "One-click install (.zip)", href: BMO_STACK_ZIP, variant: "primary" },
      { label: "Open GitHub", href: BMO_STACK_REPO, variant: "secondary" },
      { label: "Use public HTML app", href: "/prism-agent/", variant: "ghost" }
    ],
    notes: [
      "Keeps the public operator experience usable without exposing private admin state.",
      "Includes the Windows workstation source, continuity automation, and public install docs."
    ]
  },
  {
    id: "openclaw",
    eyebrow: "Host runtime",
    title: "OpenClaw + NemoClaw worker build",
    description:
      "The public runtime repo for the host delivery path and the worker-side contracts BMO uses when OpenClaw and NemoClaw need to behave like a real operator system instead of a demo.",
    audience: "Best for runtime operators and teams evaluating the host/worker stack.",
    privacy:
      "Enterprise overlays and partner deployments stay private. The public repo is the auditable source for the runtime behavior that is safe to expose.",
    installCommand: "git clone https://github.com/codysumpter-cloud/openclaw.git && cd openclaw",
    installSteps: [
      "Grab the source zip or clone the runtime repo.",
      "Configure your model/provider keys and Telegram or local runtime settings.",
      "Run the runtime checks before you expect live delivery behavior."
    ],
    actions: [
      { label: "Download runtime (.zip)", href: OPENCLAW_ZIP, variant: "primary" },
      { label: "Open GitHub", href: OPENCLAW_REPO, variant: "secondary" },
      { label: "Talk to Prismtek", href: "/contact-me/", variant: "ghost" }
    ],
    notes: [
      "Use this when you need the runtime owner path, not just the site shell.",
      "Pair it with BMO Stack when you want the operator routines and continuity layer too."
    ]
  },
  {
    id: "windows-workstation",
    eyebrow: "Native workstation",
    title: "BMO Windows Desktop",
    description:
      "The Windows workstation bundle from PR 118: packaged PowerShell workstation shell, routines, repo awareness, validation surfaces, and supervised operator actions.",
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
        label: "Open bmo-stack repo",
        href: BMO_STACK_REPO,
        variant: "ghost"
      }
    ],
    notes: [
      "This is the current public workstation bundle, not your private admin build.",
      "Mission Control on prismtek.dev is the HTML control surface; the Windows download is the local workstation lane."
    ]
  }
];

export const linkSurfaces: LinkSurface[] = [
  {
    title: "Prismtek site source",
    body: "The public source for the Prismtek website, including Pixel Studio, public pages, and the browser-first product shell.",
    href: PRISMTEK_SITE_REPO,
    label: "Open prismtek-site",
    meta: "github.com/codysumpter-cloud/prismtek-site"
  },
  {
    title: "BMO Stack on GitHub",
    body: "Public operator stack repo with routines, skills, continuity tooling, and the Windows workstation source.",
    href: BMO_STACK_REPO,
    label: "Open bmo-stack",
    meta: "github.com/codysumpter-cloud/bmo-stack"
  },
  {
    title: "OpenClaw runtime repo",
    body: "Public runtime owner path for OpenClaw delivery behavior and worker-side integration work.",
    href: OPENCLAW_REPO,
    label: "Open openclaw",
    meta: "github.com/codysumpter-cloud/openclaw"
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
    title: "Public Prismtek app",
    body: "The browser-first live surface for games, BMO chat, accounts, and public product exploration.",
    href: "/prism-agent/",
    label: "Open Prism Agent",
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
  "The browser experience is the main public path for Pixel Studio, arcade play, and BMO.",
  "Downloads are for source access, templates, and optional local tooling.",
  "Admin surfaces and private enterprise work stay out of the public site flow."
];
