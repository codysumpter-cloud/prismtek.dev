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

export const navItems = [
  { label: "Home", href: "/" },
  { label: "Arcade Games", href: "/arcade-games/" },
  { label: "Pixel Studio", href: "/pixel-studio/" },
  { label: "Mission Control", href: "/mission-control-web/" },
  { label: "Community Center", href: "/community-center/" },
  { label: "Memory Wall", href: "/memory-wall/" },
  { label: "My Account", href: "/my-account/" },
  { label: "School Safe", href: "/school-safe/" },
  { label: "Projects", href: "/projects/" },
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
  "Wi-Fi and network setup",
  "Smart-home installs and configuration",
  "Device setup, cleanup, and troubleshooting",
  "Practical help for households that want tech to behave"
];

export const homeBuildingBullets = [
  "Arcade games and browser-native experiments",
  "Custom companion systems and operator-facing agents",
  "Creator tools that produce, personalize, and publish content",
  "A web experience that feels playful without turning into a demo"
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

export const linkDirectory: Highlight[] = [
  {
    title: "Prism Agent",
    body: "The public BMO entry point on prismtek.dev for chat-style access and live runtime status."
  },
  {
    title: "Mission Control",
    body: "The proxied account/runtime console that still owns authenticated workflows when the upstream app is healthy."
  },
  {
    title: "Downloads",
    body: "The best route for playable builds and the Prism Arcade starter template."
  },
  {
    title: "GitHub",
    body: "The engineering side of Prismtek, including the site, BMO stack, and runtime repos."
  }
];

import { featuredGameCatalog, gameCatalog, type GameCatalogEntry } from "./gamePlatform";
