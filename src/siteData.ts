export type Action = {
  label: string;
  href: string;
  variant?: "primary" | "secondary" | "ghost";
};

export type Highlight = {
  title: string;
  body: string;
};

export type Section = {
  title: string;
  body: string[];
  bullets?: string[];
};

export type RouteContent = {
  eyebrow: string;
  title: string;
  description: string;
  actions: Action[];
  highlights: Highlight[];
  sections: Section[];
};

export type Game = Pick<GameCatalogEntry, "slug" | "name" | "tag" | "summary">;

export type ProfessionalCard = {
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
};

export type ContactLane = {
  title: string;
  body: string;
  href: string;
  label: string;
  meta: string;
};

export const navItems = [
  { label: "Home", href: "/" },
  { label: "Prism Agent", href: "/prism-agent/" },
  { label: "Arcade Games", href: "/arcade-games/" },
  { label: "Pixel Studio", href: "/pixel-studio/" },
  { label: "Community Center", href: "/community-center/" },
  { label: "Memory Wall", href: "/memory-wall/" },
  { label: "My Account", href: "/my-account/" },
  { label: "School Safe", href: "/school-safe/" },
  { label: "Projects", href: "/projects/" },
  { label: "Services", href: "/services/" },
  { label: "Contact", href: "/contact-me/" },
  { label: "Downloads", href: "/downloads/" },
  { label: "Links", href: "/links/" }
];

export const featuredGames: Game[] = featuredGameCatalog.map(({ slug, name, tag, summary }) => ({
  slug,
  name,
  tag,
  summary
}));

export const gameLibrary: Game[] = gameCatalog.map(({ slug, name, tag, summary }) => ({
  slug,
  name,
  tag,
  summary
}));

export const homeConsultationBullets = [
  "Home-tech consulting, device setup, smart-home troubleshooting, local network cleanup, and family-safe technology planning through Prismtek",
  "OpenClaw and NemoClaw enterprise architecture, host/worker contracts, and operator safety policy",
  "AI product delivery spanning browser apps, admin consoles, and site-native copilots",
  "Mission-critical automation with GitHub validation, continuity publishing, and recovery-ready runbooks",
  "Practical delivery for businesses that need maintainable systems, not demo-only AI"
];

export const homeBuildingBullets = [
  "Prismtek.dev as a browser-native game platform with BMO, accounts, shared leaderboards, and creator tooling",
  "A private AutoMindLab enterprise delivery lane Cody and Taylor are building together for OpenClaw, NemoClaw, and operator-grade automation rollouts",
  "FLOWCOMMANDER as a mobile-first field-service platform with Flutter, Next.js, Supabase, and diagnostic AI",
  "Operator-first systems that connect public UX to real runtime ownership instead of hand-waving the hard parts"
];

export const projectShowcase: ProfessionalCard[] = [
  {
    eyebrow: "Live consumer platform",
    title: "Prismtek.dev",
    body:
      "A browser-first product platform for games, creator tooling, accounts, BMO chat, and admin-only operator surfaces. It is the public front door for the stack and the place where UX quality has to hold up under real use.",
    bullets: [
      "React + Cloudflare Pages build replacing the brittle WordPress export",
      "Shared leaderboard, challenge, profile, builder, and chat surfaces",
      "Public BMO chat plus admin-only Mission Control"
    ],
    primaryLabel: "Open site",
    primaryHref: "https://prismtek.dev/",
    secondaryLabel: "View repo",
    secondaryHref: "https://github.com/codysumpter-cloud/prismtek-site"
  },
  {
    eyebrow: "Enterprise runtime",
    title: "AutoMindLab enterprise delivery",
    body:
      "The private enterprise delivery lane for business-facing OpenClaw and NemoClaw deployments. AutoMindLab is the partner venture Cody and Taylor are building together, and we keep the public organization and partner domain visible for proof and discovery while the actual implementation stack and delivery overlays stay private.",
    bullets: [
      "Business and enterprise stack for BMO, OpenClaw, and operator-grade AI integrations",
      "Governed runtime topology, approval policy, diagnostics, and deployment hardening",
      "Private implementation tracks backed by the public AutoMindLab org, automindlab.tech, and the Cody-and-Taylor partnership behind it"
    ],
    primaryLabel: "Book enterprise consultation",
    primaryHref: "/contact-me/",
    secondaryLabel: "Open AutoMindLab",
    secondaryHref: "https://automindlab.tech/"
  },
  {
    eyebrow: "Field-service platform",
    title: "FLOWCOMMANDER",
    body:
      "A mobile-first platform for field technicians with a Flutter mobile app, Next.js admin portal, Supabase backend, and diagnostic consultation runtime. It proves the stack can serve serious, vertical workflows beyond demos.",
    bullets: [
      "Flutter mobile execution interface",
      "Next.js admin portal and Supabase-backed operations layer",
      "AI diagnostic runtime for field-service consultation"
    ],
    primaryLabel: "View FLOWCOMMANDER",
    primaryHref: "https://github.com/Automind-Lab/FLOWCOMMANDER"
  },
  {
    eyebrow: "Operator reference system",
    title: "BMO Stack",
    body:
      "The local-first operator operating system and reference implementation that shaped the public BMO behavior, continuity discipline, and repo automation patterns now feeding Prismtek and AutoMindLab work.",
    bullets: [
      "BMO operating system, routines, skills, and startup discipline",
      "Repo continuity, GitHub workers, and automation contracts",
      "Reference implementation for operator-grade OpenClaw workflows"
    ],
    primaryLabel: "View bmo-stack",
    primaryHref: "https://github.com/codysumpter-cloud/bmo-stack",
    secondaryLabel: "Open BMO",
    secondaryHref: "/prism-agent/"
  }
];

export const serviceOfferings: ProfessionalCard[] = [
  {
    eyebrow: "Personal Prismtek services",
    title: "Home technology consulting",
    body:
      "Prismtek also offers a separate personal-service lane for homes, creators, and small teams that need practical help with devices, networking, local AI setups, smart-home reliability, and browser-first tool configuration.",
    bullets: [
      "PC and Mac setup, cleanup, and performance tuning",
      "Home networking, Wi-Fi troubleshooting, printers, media, and smart-home support",
      "Local AI, browser tooling, and family-safe device planning without enterprise overhead"
    ],
    primaryLabel: "Contact Prismtek",
    primaryHref: "/contact-me/"
  },
  {
    eyebrow: "Enterprise OpenClaw",
    title: "OpenClaw and NemoClaw delivery",
    body:
      "We design, harden, and operationalize OpenClaw systems for real businesses: host/worker topology, sandbox boundaries, approval contracts, AgentMail routing, and admin/operator surfaces that survive production reality.",
    bullets: [
      "Runtime topology design and deployment hardening",
      "Operator workstations, admin workflows, and approval policy",
      "AgentMail, diagnostics, browser validation, and continuity contracts"
    ],
    primaryLabel: "Discuss enterprise delivery",
    primaryHref: "/contact-me/",
    secondaryLabel: "AutoMindLab domain",
    secondaryHref: "https://automindlab.tech/"
  },
  {
    eyebrow: "Product engineering",
    title: "Browser-native product builds",
    body:
      "Prismtek builds fast, expressive web products with real backends, clear ownership boundaries, and enough systems thinking to keep them maintainable after launch.",
    bullets: [
      "React front ends, Cloudflare Pages/Functions, D1, and realtime-friendly architecture",
      "Admin-only workspaces and public user flows separated cleanly",
      "Migration from fragile legacy stacks into credible browser products"
    ],
    primaryLabel: "See current projects",
    primaryHref: "/projects/"
  },
  {
    eyebrow: "Industry solutions",
    title: "AutoMindLab vertical platforms",
    body:
      "The AutoMindLab side that Cody and Taylor are building together extends beyond general assistants into industry-ready products like FLOWCOMMANDER and private enterprise OpenClaw deployments, where mobile execution, admin operations, and AI consultation all have to line up in one operating model.",
    bullets: [
      "Field-service and operations workflows",
      "Cross-surface delivery spanning mobile, admin, backend, and AI runtime",
      "Contract-first architecture for enterprise adoption without exposing private customer builds"
    ],
    primaryLabel: "Contact for enterprise setup",
    primaryHref: "/contact-me/",
    secondaryLabel: "AutoMindLab domain",
    secondaryHref: "https://automindlab.tech/"
  }
];

export const proofHighlights: Highlight[] = [
  {
    title: "Operator trust first",
    body: "Runbooks, validation scripts, continuity state, and admin-only gates are treated as product features, not cleanup tasks."
  },
  {
    title: "Real repo ownership",
    body: "Prismtek.dev, bmo-stack, and the AutoMindLab stack Cody and Taylor are building together each have explicit owner boundaries instead of one giant blob of vague AI glue."
  },
  {
    title: "Business-ready surfaces",
    body: "AgentMail, admin gating, mission-control boundaries, and contract-backed services turn the stack into something companies can actually buy and run."
  },
  {
    title: "Public by design, private by default",
    body: "The public site, public install kits, and public repos stay easy to evaluate, while personal admin surfaces and enterprise delivery overlays stay off the public path."
  },
  {
    title: "Separate lanes, clear trust",
    body: "Prismtek handles Cody's personal consulting and public product work, while AutoMindLab carries the partner-facing enterprise lane and domain presence Cody and Taylor are building together."
  }
];

export const contactLanes: ContactLane[] = [
  {
    title: "Commercial and partnership inquiries",
    body: "Use this for project scoping, retained support, enterprise delivery, and partner-side planning around OpenClaw or AutoMindLab work with Cody and Taylor.",
    href: "mailto:prismtek@agentmail.to?subject=OpenClaw%20enterprise%20inquiry",
    label: "Email Prismtek",
    meta: "prismtek@agentmail.to"
  },
  {
    title: "Home technology consulting",
    body: "Use this for personal home-tech support, local setup work, device troubleshooting, home networking, and practical technology consulting that stays under Prismtek rather than AutoMindLab.",
    href: "mailto:prismtek@agentmail.to?subject=Prismtek%20home-tech%20consulting",
    label: "Book Prismtek consulting",
    meta: "Home-tech and local support via prismtek@agentmail.to"
  },
  {
    title: "Technical discovery with BMO",
    body: "Use BMO for technical intake, product shaping, and pre-implementation questions before you move into a deeper delivery engagement.",
    href: "mailto:bmo-tron@agentmail.to?subject=BMO%20technical%20discovery",
    label: "Email BMO",
    meta: "bmo-tron@agentmail.to"
  },
  {
    title: "AutoMindLab enterprise routing",
    body: "If the work belongs on the enterprise side, this is the public proof surface for the organization Cody and Taylor are building together, the partner domain, stack ownership, and current delivery lanes. Private implementation stacks are handled through consultation, not public links.",
    href: "https://automindlab.tech/",
    label: "Open AutoMindLab",
    meta: "automindlab.tech"
  }
];

export const routeContent: Record<string, RouteContent> = {
  "/arcade-games": {
    eyebrow: "Playable work",
    title: "Arcade Games",
    description:
      "Prismtek's arcade route is now a proper React landing surface for the playable catalog instead of a brittle export page.",
    actions: [
      { label: "Open game library", href: "/downloads/", variant: "primary" },
      { label: "Play legacy arcade build", href: "/memory-wall-react/", variant: "secondary" },
      { label: "See current projects", href: "/projects/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Featured set",
        body: "The front-page eight are preserved as the current playable showcase."
      },
      {
        title: "Legacy-safe",
        body: "Older mini-game builds still live under the copied legacy React arcade subtree."
      },
      {
        title: "Operator-friendly",
        body: "This route now points cleanly into projects, downloads, and the Prismtek site shell."
      }
    ],
    sections: [
      {
        title: "What lives here now",
        body: [
          "The old WordPress export mixed route content with inline scripts and upload logic. The React version keeps the public showcase focused on browsing and launching games.",
          "Deeper upload, publishing, and chat surfaces stay routed through the existing account and mission-control paths so we do not strand the live runtime."
        ]
      }
    ]
  },
  "/pixel-studio": {
    eyebrow: "Creative tools",
    title: "Pixel Studio",
    description:
      "Pixel Studio is now a stable React route with a clear path to drawing, exporting, and using the Prismtek game and memory-wall surfaces.",
    actions: [
      { label: "Open Memory Wall React", href: "/memory-wall-react/", variant: "primary" },
      {
        label: "Download starter template",
        href: "/wp-content/uploads/pixel-games/templates/prism-arcade-starter-template.zip",
        variant: "secondary"
      },
      { label: "View downloads", href: "/downloads/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Maker-first",
        body: "This route stays centered on creation, not just browsing."
      },
      {
        title: "Export path",
        body: "The downloadable starter template remains available under the existing asset path."
      },
      {
        title: "Future-safe",
        body: "The React route is ready for a richer studio UI later without reintroducing WordPress glue."
      }
    ],
    sections: [
      {
        title: "Design intent",
        body: [
          "The old page blurred together uploader, wall, chat, and drawing behavior. This React version clarifies the route's job: it is the creative launch point into those Prismtek systems.",
          "That keeps the public site simpler while leaving room to wire a full browser studio when the runtime owner path is ready."
        ]
      }
    ]
  },
  "/community-center": {
    eyebrow: "Shared space",
    title: "Community Center",
    description:
      "Community tools, memory-wall entry points, and account-connected surfaces are grouped here in a cleaner public layout.",
    actions: [
      { label: "Open My Account", href: "/my-account/", variant: "primary" },
      { label: "Visit Memory Wall", href: "/memory-wall/", variant: "secondary" },
      { label: "Open Prism Agent", href: "/prism-agent/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Community-safe",
        body: "The route explains where public browsing ends and logged-in tools begin."
      },
      {
        title: "No dead tabs",
        body: "The most important community destinations are now explicit calls to action."
      },
      {
        title: "BMO-aware",
        body: "Mission-control and Prism Agent entry points now belong in the site itself."
      }
    ],
    sections: [
      {
        title: "Community model",
        body: [
          "Prismtek's community system still depends on the linked account/runtime surfaces behind mission-control. This route now acts as a stable public front door instead of a partial export shell.",
          "That gives you a coherent story on the website while keeping risky auth logic in the runtime that already owns it."
        ]
      }
    ]
  },
  "/memory-wall": {
    eyebrow: "Archive and scrapbook",
    title: "Memory Wall",
    description:
      "The Memory Wall route is now a real React page that points into the live legacy React wall rather than a broken intermediate export.",
    actions: [
      { label: "Open Memory Wall app", href: "/memory-wall-react/", variant: "primary" },
      { label: "Open Pixel Studio", href: "/pixel-studio/", variant: "secondary" },
      { label: "Visit Community Center", href: "/community-center/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Legacy preserved",
        body: "The copied memory-wall-react subtree stays deployable while the public shell moves fully to React."
      },
      {
        title: "Cleaner routing",
        body: "Visitors can now understand the difference between the wall overview and the app itself."
      },
      {
        title: "Less drift",
        body: "The public site and the wall experience are now connected by explicit owner paths."
      }
    ],
    sections: [
      {
        title: "What changed",
        body: [
          "Before this migration, the route was just another export page with fragile markup and duplicated scripts. Now it clearly directs people to the live wall app and the creative surfaces around it."
        ]
      }
    ]
  },
  "/prism-creatures": {
    eyebrow: "Creature systems",
    title: "Prism Creatures",
    description:
      "Prism Creatures remains an active Prismtek concept, and the site now keeps the route alive with honest copy instead of leaving the path undefined.",
    actions: [
      { label: "Explore projects", href: "/projects/", variant: "primary" },
      { label: "Open Community Center", href: "/community-center/", variant: "secondary" },
      { label: "Back home", href: "/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Companion-ready",
        body: "Creature systems connect naturally to the companion lab and broader Prismtek ecosystem."
      },
      {
        title: "Honest scope",
        body: "This route does not pretend the full creature product is already public."
      },
      {
        title: "Future anchor",
        body: "The public URL is preserved for the next dedicated build."
      }
    ],
    sections: [
      {
        title: "Current status",
        body: [
          "Prism Creatures is still best understood as an active design lane rather than a finished standalone product. The website now says that clearly while keeping the route useful."
        ]
      }
    ]
  },
  "/my-account": {
    eyebrow: "Account and operator access",
    title: "My Account",
    description:
      "Account, mission-control, and local assistant access now have a cleaner public entry route instead of a WordPress redirect page.",
    actions: [
      { label: "Open Prism Agent", href: "/prism-agent/", variant: "primary" },
      { label: "Check runtime status", href: "/prism-agent/", variant: "secondary" },
      { label: "View Community Center", href: "/community-center/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Runtime stays separate",
        body: "Authentication and account logic remain behind the existing proxied app instead of getting reimplemented in the public shell."
      },
      {
        title: "Cleaner access path",
        body: "Visitors no longer hit an export-era wrapper just to discover whether the real console is healthy."
      },
      {
        title: "Operator trust",
        body: "The page makes it obvious what is public, what needs sign-in, and where BMO lives."
      }
    ],
    sections: [
      {
        title: "How to use it",
        body: [
          "Use Prism Agent as the public BMO entry point and runtime-status surface. When the upstream console is healthy, it remains the owner path for authenticated sessions."
        ]
      }
    ]
  },
  "/school-safe": {
    eyebrow: "Family and school access",
    title: "School Safe",
    description:
      "This route now exists as a clear family-safe navigation surface with a straight path to the more detailed student-safety guidance.",
    actions: [
      { label: "Read student safety", href: "/student-safety/", variant: "primary" },
      { label: "Open links", href: "/links/", variant: "secondary" },
      { label: "Contact path", href: "/contact-me/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Public explanation",
        body: "Families and school admins can understand what Prismtek is before signing in or launching community tools."
      },
      {
        title: "Allowlisting context",
        body: "The detailed student-safety page still carries the allowlisting and safety-control guidance."
      },
      {
        title: "Low-friction routing",
        body: "Important trust content is now directly reachable from the main site shell."
      }
    ],
    sections: [
      {
        title: "Audience",
        body: [
          "This page is for parents, guardians, teachers, and anyone checking whether Prismtek is appropriate on shared or school-managed devices."
        ]
      }
    ]
  },
  "/student-safety": {
    eyebrow: "Detailed guidance",
    title: "Family & Student Safety",
    description:
      "The detailed safety guidance from the old site is preserved and clarified here as part of the React migration.",
    actions: [
      { label: "Open School Safe", href: "/school-safe/", variant: "primary" },
      { label: "Open Community Center", href: "/community-center/", variant: "secondary" },
      { label: "Contact path", href: "/contact-me/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Age guidance",
        body: "Recommended for teens and older, or younger users with parent or guardian supervision."
      },
      {
        title: "School-device reality",
        body: "Some school-managed devices and filters will block community, upload, or chat features by policy."
      },
      {
        title: "Safety controls",
        body: "Rate limiting, abuse protection, and clearer route boundaries help reduce confusion and misuse."
      }
    ],
    sections: [
      {
        title: "School devices and filters",
        body: [
          "If a managed device blocks parts of Prismtek, that is usually policy-based rather than a broken site. Families or admins may need to allowlist the domain depending on the device rules."
        ]
      },
      {
        title: "Why this route matters",
        body: [
          "The WordPress export already had this information, but it was trapped in a brittle page. The React route keeps the guidance public and easy to find."
        ]
      }
    ]
  },
  "/projects": {
    eyebrow: "What Prismtek is building",
    title: "Projects",
    description:
      "The projects route is now useful. Instead of 'Agent access denied', it shows the active Prismtek work lanes and the BMO entry point.",
    actions: [
      { label: "Open Prism Agent", href: "/prism-agent/", variant: "primary" },
      { label: "Browse downloads", href: "/downloads/", variant: "secondary" },
      { label: "Check runtime status", href: "/prism-agent/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "BMO / mission control",
        body: "BMO now has a real public site entry instead of hiding behind a denied export page."
      },
      {
        title: "Arcade ecosystem",
        body: "Mini-games, tools, and downloadable templates stay visible as part of the main product story."
      },
      {
        title: "Operator discipline",
        body: "The website now reflects the actual repo and runtime split instead of pretending all ownership lives in one HTML export."
      }
    ],
    sections: [
      {
        title: "Current lanes",
        body: [
          "Prismtek is building playable browser games, creator-facing tools, BMO-powered operator paths, and community surfaces that feel intentional instead of stitched together."
        ],
        bullets: [
          "React rebuild of prismtek.dev",
          "BMO web chat and mission-control access",
          "Pixel arcade and download ecosystem",
          "Safer public route structure for account and school-safe use"
        ]
      }
    ]
  },
  "/contact-me": {
    eyebrow: "Reach Prismtek",
    title: "Contact",
    description:
      "The site now has a clean contact route even while the heavier account and mission-control surfaces stay behind the existing runtime.",
    actions: [
      { label: "Open Prism Agent", href: "/prism-agent/", variant: "primary" },
      { label: "Check runtime status", href: "/prism-agent/", variant: "secondary" },
      { label: "GitHub profile", href: "https://github.com/codysumpter-cloud", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Local consulting",
        body: "Home-tech consultation and practical setup help are still part of the Prismtek offer."
      },
      {
        title: "Operator path",
        body: "BMO and mission control provide a clearer digital intake path than the old static export."
      },
      {
        title: "Honest scope",
        body: "This page does not pretend a polished CRM exists if it does not."
      }
    ],
    sections: [
      {
        title: "Best contact routes today",
        body: [
          "For website and project questions, use Prism Agent or the linked GitHub surfaces. For authenticated operations and account-linked actions, use mission control."
        ]
      }
    ]
  },
  "/build-log": {
    eyebrow: "Progress and change tracking",
    title: "Build Log",
    description:
      "This route stays available as a public-facing place to explain what is changing while Prismtek evolves.",
    actions: [
      { label: "Open projects", href: "/projects/", variant: "primary" },
      { label: "Open Prism Agent", href: "/prism-agent/", variant: "secondary" },
      { label: "Back home", href: "/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Migration visibility",
        body: "Useful for explaining ongoing site and product changes without dead-ending visitors."
      },
      {
        title: "Simple path",
        body: "This route can stay light until a richer changelog surface is needed."
      },
      {
        title: "Good operator hygiene",
        body: "It gives the public site a place for honest status instead of vague promises."
      }
    ],
    sections: [
      {
        title: "Current note",
        body: [
          "The major build-log item right now is the React replatform of prismtek.dev itself and the move from a broken WordPress export to a maintainable Cloudflare Pages build."
        ]
      }
    ]
  }
};

import { featuredGameCatalog, gameCatalog, type GameCatalogEntry } from "./gamePlatform";
