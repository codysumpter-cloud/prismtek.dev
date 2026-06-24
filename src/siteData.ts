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
  { label: "Pixel Studio", href: "/pixel-studio/" },
  { label: "Prismcade", href: "/prismcade-games/" },
  { label: "Community", href: "/community-center/" },
  { label: "Memory Wall", href: "/memory-wall/" },
  { label: "BMO", href: "/prism-agent/" },
  { label: "Resources", href: "/downloads/" },
  { label: "Updates", href: "/build-log/" },
  { label: "Contact", href: "/contact-me/" }
];

export const featuredGames: Game[] = ACTIVE_ARCADE_GAME_ORDER.map(({ slug, name, shortPitch }) => ({
  slug,
  name,
  tag: "Arcade Cabinet",
  summary: shortPitch
}));

export const gameLibrary: Game[] = [
  ...ACTIVE_ARCADE_GAME_ORDER.map(({ slug, name, shortPitch }) => ({
    slug,
    name,
    tag: "Arcade Cabinet",
    summary: shortPitch
  })),
  ...gameCatalog
    .filter((game) => !ACTIVE_ARCADE_GAME_ORDER.some((activeGame) => activeGame.slug === game.slug))
    .map(({ slug, name, tag, summary }) => ({
      slug,
      name,
      tag,
      summary
    }))
];

export const homeProductBullets = [
  "Pixel Studio is Prismtek's current on-site creative tool for drawing sprites, building frames, and exporting pixel-art assets.",
  "The Prismtek arcade pairs short-session browser games with public score chasing, game hubs, and mobile-friendly play.",
  "Community routes like Memory Wall and the lobby make it easy to share work and keep the site feeling alive.",
  "BMO gives visitors a practical help lane for questions, planning, and creative workflows without leaving the site."
];

export const homeBoundaryBullets = [
  "Prismtek is the umbrella brand for the public site, products, and creative tools.",
  "Pixel Studio is the current Prismtek product for making art and assets directly on the site.",
  "PixelLab / pixellab.ai is a separate external service and is not the same product as Pixel Studio.",
  "AutoMindLab is the separate partner venture for enterprise delivery and consulting work."
];

export const projectShowcase: ProfessionalCard[] = [
  {
    eyebrow: "Current product home",
    title: "Prismtek + Pixel Studio",
    body:
      "Prismtek.dev is the public home for Pixel Studio, browser games, community spaces, and BMO-powered creative help. Pixel Studio is the current on-site editor and the clearest starting point if you want to make something.",
    bullets: [
      "Browser-based sprite editor with export, timeline, and Memory Wall publishing",
      "Public site routes tuned for desktop and mobile use",
      "Clear path into arcade games, account features, and contact surfaces"
    ],
    primaryLabel: "Open Pixel Studio",
    primaryHref: "/pixel-studio/",
    secondaryLabel: "View Prismtek source",
    secondaryHref: "https://github.com/codysumpter-cloud/prismtek-site"
  },
  {
    eyebrow: "Arcade platform",
    title: "Prismtek Arcade",
    body:
      "The arcade is Prismtek's replay-heavy side: fast browser games, public leaderboards, shared scoreboards, and game hubs that make it easy to jump in and compete.",
    bullets: [
      "Browser-first games with live score walls and shared competition systems",
      "School-safe and touch-friendly picks alongside more competitive cabinets",
      "Short-session experiences designed to work from the same public site shell"
    ],
    primaryLabel: "Browse the arcade",
    primaryHref: "/arcade-games/",
    secondaryLabel: "Open Memory Wall",
    secondaryHref: "/memory-wall/"
  },
  {
    eyebrow: "Helpful assistant",
    title: "BMO on Prismtek",
    body:
      "BMO gives Prismtek a practical help lane for site questions, idea shaping, writing support, and deeper account-aware help when you sign in.",
    bullets: [
      "Public chat lane for visitors who want quick help",
      "Account-aware mode for saved sessions and deeper support",
      "Clear boundary between public help and private admin tools"
    ],
    primaryLabel: "Chat with BMO",
    primaryHref: "/prism-agent/",
    secondaryLabel: "Create an account",
    secondaryHref: "/my-account/"
  },
  {
    eyebrow: "Separate enterprise lane",
    title: "AutoMindLab",
    body:
      "AutoMindLab is the separate partner venture Cody and Taylor are building together for enterprise delivery, automation systems, and deeper consulting work. It is related, but it is not the same product as Pixel Studio or the Prismtek public site.",
    bullets: [
      "Partner-facing consultation and enterprise delivery lane",
      "Separate public proof surface for organization and domain presence",
      "Useful when a project goes beyond the public site and into bespoke implementation"
    ],
    primaryLabel: "Open AutoMindLab",
    primaryHref: "https://automindlab.tech/",
    secondaryLabel: "Contact Prismtek",
    secondaryHref: "/contact-me/"
  }
];

export const serviceOfferings: ProfessionalCard[] = [
  {
    eyebrow: "Creative product help",
    title: "Browser-native product work",
    body:
      "Prismtek builds and improves browser-based products that need to feel clear, usable, and maintainable instead of looking impressive for one demo.",
    bullets: [
      "React front ends, Cloudflare Pages/Functions, and practical product architecture",
      "UX cleanups, route clarity, metadata, and trustworthy public flows",
      "Creative-tool and browser-game surfaces built to hold up in real use"
    ],
    primaryLabel: "Discuss a product build",
    primaryHref: "/contact-me/"
  },
  {
    eyebrow: "Current Prismtek lane",
    title: "Pixel Studio and site improvements",
    body:
      "If you need help shaping a creative workflow, improving a browser experience, or making Pixel Studio and the surrounding site feel more polished, this is the most direct Prismtek lane.",
    bullets: [
      "Pixel-art workflow design and creator-experience feedback",
      "On-site tool polish, content strategy, and product positioning",
      "Support for art, publishing, and browser-first creative systems"
    ],
    primaryLabel: "Talk about Pixel Studio",
    primaryHref: "/contact-me/",
    secondaryLabel: "Open Pixel Studio",
    secondaryHref: "/pixel-studio/"
  },
  {
    eyebrow: "Separate Prismtek lane",
    title: "Home technology consulting",
    body:
      "Prismtek also offers practical help for homes, creators, and small teams that need device setup, networking support, or local technology cleanup without a big enterprise process.",
    bullets: [
      "PC and Mac setup, cleanup, and everyday troubleshooting",
      "Home Wi-Fi, peripherals, printers, and smart-home support",
      "Practical guidance for local tools and family-safe device use"
    ],
    primaryLabel: "Ask about local support",
    primaryHref: "/contact-me/"
  },
  {
    eyebrow: "Separate partner venture",
    title: "AutoMindLab enterprise delivery",
    body:
      "When a project needs enterprise automation, custom delivery, or deeper consulting beyond the public Prismtek product lane, AutoMindLab is the right surface to start with.",
    bullets: [
      "Partner-facing enterprise and automation work",
      "Separate domain and organization for larger delivery engagements",
      "Clear boundary between the public product site and bespoke private work"
    ],
    primaryLabel: "Start an enterprise conversation",
    primaryHref: "/contact-me/",
    secondaryLabel: "AutoMindLab domain",
    secondaryHref: "https://automindlab.tech/"
  }
];

export const proofHighlights: Highlight[] = [
  {
    title: "Clear product names",
    body: "Prismtek is the brand, Pixel Studio is the on-site creative tool, and PixelLab remains a separate external service."
  },
  {
    title: "Browser-first by default",
    body: "You can explore Prismtek, play games, use Pixel Studio, and chat with BMO without needing a local install."
  },
  {
    title: "Public pages stay honest",
    body: "The site explains what is public, what needs sign-in, and what belongs in separate admin or enterprise lanes."
  },
  {
    title: "Creative tools and play belong together",
    body: "Pixel Studio, the arcade, Memory Wall, and community spaces all connect through one understandable public site."
  },
  {
    title: "Separate lanes, less confusion",
    body: "Prismtek handles the public product and creative-tool story, while AutoMindLab stays clearly marked as the separate partner venture for enterprise work."
  }
];

export const contactLanes: ContactLane[] = [
  {
    title: "Product, collaboration, and project inquiries",
    body: "Use this for Pixel Studio feedback, arcade questions, product ideas, collaboration, and general Prismtek project scoping.",
    href: "mailto:prismtek@agentmail.to?subject=Prismtek%20project%20inquiry",
    label: "Email Prismtek",
    meta: "prismtek@agentmail.to"
  },
  {
    title: "Technical discovery with BMO",
    body: "Use BMO for early questions, product shaping, writing help, or figuring out which Prismtek lane makes the most sense before you reach out.",
    href: "mailto:bmo-tron@agentmail.to?subject=BMO%20technical%20discovery",
    label: "Email BMO",
    meta: "bmo-tron@agentmail.to"
  },
  {
    title: "Home technology consulting",
    body: "Use this for local setup help, device troubleshooting, networking support, and practical home-tech work that belongs under Prismtek rather than AutoMindLab.",
    href: "mailto:prismtek@agentmail.to?subject=Prismtek%20home-tech%20consulting",
    label: "Book Prismtek consulting",
    meta: "Home-tech and local support via prismtek@agentmail.to"
  },
  {
    title: "AutoMindLab enterprise routing",
    body: "If the work belongs on the enterprise side, use the separate AutoMindLab surface. It is the partner-facing venture Cody and Taylor are building together, not the same product as Pixel Studio or the Prismtek arcade.",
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
      "Prismtek's Prismcade route is the live browser-game floor and Prismcade status surface for quick sessions, public score chasing, native-only launch status, and easy game discovery.",
    actions: [
      { label: "Play Flappy Pixel", href: "/play/flappy-pixel/", variant: "primary" },
      { label: "Browse arcade floor", href: "/arcade-games/", variant: "secondary" },
      { label: "See current projects", href: "/projects/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Featured set",
        body: "Featured games stay easy to launch, compare, and replay from the same Prismcade floor, while native-only Prismcade games are clearly labelled instead of treated as browser cabinets."
      },
      {
        title: "Shared competition",
        body: "Game pages share the same leaderboard, tag, and duel systems so the arcade feels coherent."
      },
      {
        title: "Easy routing",
        body: "Visitors can move from the floor to a game hub without hitting outdated side paths."
      }
    ],
    sections: [
      {
        title: "What lives here now",
        body: [
          "The arcade page is the public launch surface for Prismtek's browser games. It keeps discovery, category filters, and live leaderboard snapshots in one place.",
          "Each game then opens into its own play hub with the shared competition layer, start guidance, and fullscreen play controls."
        ]
      }
    ]
  },
  "/pixel-studio": {
    eyebrow: "Creative tools",
    title: "Pixel Studio",
    description:
      "Pixel Studio is Prismtek's on-site pixel-art tool for drawing sprites, building frames, and publishing work into the rest of the site.",
    actions: [
      { label: "Open Memory Wall", href: "/memory-wall/", variant: "primary" },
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
        title: "Connected workflow",
        body: "Pixel Studio connects cleanly to Memory Wall, arcade assets, and Prismtek's broader creator flow."
      }
    ],
    sections: [
      {
        title: "Design intent",
        body: [
          "Pixel Studio is the current creative product on Prismtek. Its job is to make drawing, exporting, and publishing feel straightforward for first-time visitors.",
          "That keeps the site honest about what you can make here now while leaving room for deeper studio tools later."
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
      "The Memory Wall is Prismtek's public gallery for Pixel Studio art, arcade shout-outs, and browser-native uploads.",
    actions: [
      { label: "Open Pixel Studio", href: "/pixel-studio/", variant: "primary" },
      { label: "Visit Community Center", href: "/community-center/", variant: "secondary" },
      { label: "Browse the arcade", href: "/arcade-games/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Public gallery",
        body: "Uploads stay easy to browse and understand without hiding the wall behind a separate app path."
      },
      {
        title: "Cleaner routing",
        body: "Visitors can move from Pixel Studio to the wall and community pages without hitting outdated redirects."
      },
      {
        title: "Less drift",
        body: "The gallery now reads like part of Prismtek's main site instead of a detached leftover surface."
      }
    ],
    sections: [
      {
        title: "What changed",
        body: [
          "The wall is now presented as a clear public gallery tied to Pixel Studio and community activity, with straightforward paths back into the current Prismtek product flow."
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
      { label: "View resources", href: "/downloads/", variant: "secondary" },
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
      "Detailed family and student guidance for using Prismtek on shared, supervised, or school-managed devices.",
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
        title: "Why this page matters",
        body: [
            "This page keeps Prismtek's school and family guidance public, searchable, and easy to revisit when someone needs to check expectations before using the site."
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
    eyebrow: "Product updates and change notes",
    title: "Updates",
    description:
      "A simple public changelog for notable Prismtek site, product, and arcade updates.",
    actions: [
      { label: "Open Pixel Studio", href: "/pixel-studio/", variant: "primary" },
      { label: "Browse the arcade", href: "/arcade-games/", variant: "secondary" },
      { label: "Back home", href: "/", variant: "ghost" }
    ],
    highlights: [
      {
        title: "Public progress notes",
        body: "Useful for showing what changed recently without making visitors guess whether the site is active."
      },
      {
        title: "Simple path",
        body: "This page stays intentionally lightweight until Prismtek needs a richer changelog or release-notes system."
      },
      {
        title: "Honest status",
        body: "A clear update log is more trustworthy than vague promises about what is coming next."
      }
    ],
    sections: [
      {
        title: "Current note",
        body: [
            "Recent work has focused on clarifying Prismtek's product story, tightening the public-site copy, improving route labels, and making Pixel Studio and the arcade easier to understand for first-time visitors."
        ]
      }
    ]
  }
};

import { ACTIVE_ARCADE_GAME_ORDER } from "./arcade/shared";
import { featuredGameCatalog, gameCatalog, type GameCatalogEntry } from "./gamePlatform";
