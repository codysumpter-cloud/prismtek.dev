import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { fetchJson, type RuntimeStatus, usePageMeta } from "./liveShared";
import {
  createSiteBuilderCssVars,
  getDefaultSiteBuilderDraft,
  normalizeSiteBuilderDraft,
  SITE_BUILDER_API_PATH,
  type SiteBuilderApiPayload,
  type SiteBuilderDraft
} from "./siteBuilder";
import {
  DOC_SHORTCUTS,
  OPERATOR_SURFACE_SECTIONS,
  VALIDATION_ACTIONS
} from "./BuilderStudioOperatorPanel";
import {
  APP_FACTORY_MODEL_CATALOG,
  APP_FACTORY_PROTOTYPES,
  APP_FACTORY_TEMPLATES,
  DONOR_REPO_CARDS,
  FIREBASE_BLUEPRINT_ENTITIES,
  OPERATOR_SURFACE_TABS,
  OPERATOR_BACKEND_SERVICES,
  WORKSPACE_LIFECYCLE_ACTIONS
} from "./operatorAppCatalog";
import {
  getDefaultWebsiteContentDraft,
  loadLocalWebsiteContentDraft,
  normalizeWebsiteHref,
  saveLocalWebsiteContentDraft,
  type WebsiteContentDraft
} from "./websiteContent";
import type { ContactLane, ProfessionalCard, RouteContent } from "./siteData";

type AccountPayload = {
  ok: boolean;
  loggedIn: boolean;
  capabilities?: Record<string, boolean>;
  account: null | {
    email: string;
    isAdmin: boolean;
    role: string;
  };
};

type WebsiteTarget = {
  key: string;
  label: string;
  href: string;
  navIndex?: number;
};

type BuilderWorkspaceMode = "website" | "app-lab";

type AppLabDraft = {
  appName: string;
  audience: string;
  problem: string;
  routes: string;
  dataEntities: string;
  modules: string;
  notes: string;
  savedAt: string | null;
};

const BUILDER_STUDIO_LOCAL_DRAFT_KEY = "prismtek-builder-studio-local-draft-v1";
const BUILDER_STUDIO_FIGMA_KEY = "prismtek-builder-studio-figma-v1";
const BUILDER_STUDIO_APP_LAB_KEY = "prismtek-builder-studio-app-lab-v1";
const EXTRA_WEBSITE_TARGETS: WebsiteTarget[] = [
  {
    key: "extra:student-safety",
    label: "Student Safety",
    href: "/student-safety/"
  },
  {
    key: "extra:prism-creatures",
    label: "Prism Creatures",
    href: "/prism-creatures/"
  }
];
const DEFAULT_APP_LAB_DRAFT: AppLabDraft = {
  appName: "",
  audience: "",
  problem: "",
  routes: "dashboard\nsettings\nworkspace",
  dataEntities: "project\nmember\ntask",
  modules: "intake\nreview\nhandoff",
  notes: "",
  savedAt: null
};

function parseBuilderReply(reply: string) {
  try {
    return normalizeSiteBuilderDraft(JSON.parse(reply));
  } catch {
    const first = reply.indexOf("{");
    const last = reply.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return normalizeSiteBuilderDraft(JSON.parse(reply.slice(first, last + 1)));
      } catch {
        return null;
      }
    }

    return null;
  }
}

function loadLocalBuilderDraft() {
  if (typeof window === "undefined") {
    return getDefaultSiteBuilderDraft();
  }

  try {
    const raw = window.localStorage.getItem(BUILDER_STUDIO_LOCAL_DRAFT_KEY);
    if (!raw) {
      throw new Error("Missing Builder Studio draft.");
    }

    return normalizeSiteBuilderDraft(JSON.parse(raw));
  } catch {
    return getDefaultSiteBuilderDraft();
  }
}

function saveLocalBuilderDraft(draft: SiteBuilderDraft) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(BUILDER_STUDIO_LOCAL_DRAFT_KEY, JSON.stringify(draft));
}

function loadSavedFigmaLink() {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(BUILDER_STUDIO_FIGMA_KEY) || "";
}

function saveFigmaLink(link: string) {
  if (typeof window === "undefined") {
    return;
  }

  const nextValue = link.trim();
  if (nextValue) {
    window.localStorage.setItem(BUILDER_STUDIO_FIGMA_KEY, nextValue);
  } else {
    window.localStorage.removeItem(BUILDER_STUDIO_FIGMA_KEY);
  }
}

function loadAppLabDraft() {
  if (typeof window === "undefined") {
    return DEFAULT_APP_LAB_DRAFT;
  }

  try {
    const raw = window.localStorage.getItem(BUILDER_STUDIO_APP_LAB_KEY);
    if (!raw) {
      return DEFAULT_APP_LAB_DRAFT;
    }

    const value = JSON.parse(raw) as Partial<AppLabDraft>;
    return {
      appName: typeof value.appName === "string" ? value.appName : DEFAULT_APP_LAB_DRAFT.appName,
      audience: typeof value.audience === "string" ? value.audience : DEFAULT_APP_LAB_DRAFT.audience,
      problem: typeof value.problem === "string" ? value.problem : DEFAULT_APP_LAB_DRAFT.problem,
      routes: typeof value.routes === "string" ? value.routes : DEFAULT_APP_LAB_DRAFT.routes,
      dataEntities:
        typeof value.dataEntities === "string" ? value.dataEntities : DEFAULT_APP_LAB_DRAFT.dataEntities,
      modules: typeof value.modules === "string" ? value.modules : DEFAULT_APP_LAB_DRAFT.modules,
      notes: typeof value.notes === "string" ? value.notes : DEFAULT_APP_LAB_DRAFT.notes,
      savedAt: typeof value.savedAt === "string" ? value.savedAt : null
    };
  } catch {
    return DEFAULT_APP_LAB_DRAFT;
  }
}

function saveAppLabDraft(draft: AppLabDraft) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(BUILDER_STUDIO_APP_LAB_KEY, JSON.stringify(draft));
}

function normalizeFigmaEmbedUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  try {
    const source = new URL(trimmed);
    const hostname = source.hostname.toLowerCase();
    if (hostname !== "www.figma.com" && hostname !== "figma.com") {
      return "";
    }

    if (source.pathname.startsWith("/embed")) {
      return source.toString();
    }

    const embed = new URL("https://www.figma.com/embed");
    embed.searchParams.set("embed_host", "prismtek-site");
    embed.searchParams.set("url", source.toString());
    return embed.toString();
  } catch {
    return "";
  }
}

function splitText(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function recommendFactoryTemplates(draft: AppLabDraft) {
  const combined = `${draft.appName} ${draft.audience} ${draft.problem} ${draft.routes} ${draft.dataEntities} ${draft.modules} ${draft.notes}`.toLowerCase();
  return APP_FACTORY_TEMPLATES.map((template) => {
    let score = 0;
    let reason = "Useful when you need a clean operator-facing starting point.";

    if (template.id === "bmo-stack-full" && /(bmo|openclaw|runtime|council|operator|workflow|local|model|mission control)/.test(combined)) {
      score += 3;
      reason = "Best fit for the full BMO runtime, operator stack, and local-model heavy builds.";
    }

    if (template.id === "prismtek-site-pro" && /(site|website|landing|portfolio|marketing|content|public|brand)/.test(combined)) {
      score += 3;
      reason = "Strong fit for public-site, portfolio, and polished browser delivery work.";
    }

    if (template.id === "bmo-agent" && /(agent|assistant|buddy|bmo|council|chat|companion|persona)/.test(combined)) {
      score += 3;
      reason = "Best match for assistant, companion, and character-driven app ideas.";
    }

    if (template.id === "openclaw-harness" && /(tool|sandbox|code|repo|execute|harness|runner|workspace)/.test(combined)) {
      score += 3;
      reason = "Strong fit for coding, sandbox, or tool-heavy workstation flows.";
    }

    if (/(prism|builder|studio|mission control|workflow)/.test(combined)) {
      score += 1;
    }

    return { ...template, score, reason };
  }).sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
}

function pickPrototypeHighlights(draft: AppLabDraft) {
  const combined = `${draft.appName} ${draft.problem} ${draft.routes} ${draft.modules} ${draft.notes}`.toLowerCase();
  const laneMatches = new Set<string>();

  if (/(agent|assistant|chat|research|llm|model|ai|prompt)/.test(combined)) laneMatches.add("ai");
  if (/(game|arcade|play|combat|battle|runner|world)/.test(combined)) laneMatches.add("game");
  if (/(art|design|image|svg|voxel|motion|creative|studio)/.test(combined)) laneMatches.add("creative");
  if (/(multi|multiplayer|live|community|co-op|shared|battle)/.test(combined)) laneMatches.add("multiplayer");

  const matches = APP_FACTORY_PROTOTYPES.filter((prototype) => laneMatches.has(prototype.lane));
  return (matches.length ? matches : APP_FACTORY_PROTOTYPES).slice(0, 8);
}

function recommendFactoryModels(draft: AppLabDraft, templates: ReturnType<typeof recommendFactoryTemplates>) {
  const combined = `${draft.appName} ${draft.audience} ${draft.problem} ${draft.routes} ${draft.dataEntities} ${draft.modules} ${draft.notes}`.toLowerCase();
  const supportedByRecommendedTemplates = new Set(
    templates
      .filter((template) => template.score > 0)
      .flatMap((template) => template.supportedModels ?? [])
  );

  return APP_FACTORY_MODEL_CATALOG.map((model) => {
    let score = supportedByRecommendedTemplates.has(model.id) ? 2 : 0;
    let reason = "Available in the donor app-factory model hub.";

    if (/edge|browser|mobile|lightweight|embedded/.test(combined) && /gemma4-(e2b|2b)/.test(model.id)) {
      score += 2;
      reason = "Best fit for edge, mobile, or browser-heavy experiments.";
    }

    if (/site|website|content|copilot|assistant|balanced/.test(combined) && model.id === "gemma4-7b") {
      score += 2;
      reason = "Balanced route for public-facing site copilots and interactive product surfaces.";
    }

    if (/code|reason|complex|admin|analysis|planning/.test(combined) && /gemma4-27b|nemotron3-120b/.test(model.id)) {
      score += 2;
      reason = "Good match for heavier reasoning, coding, and operator planning flows.";
    }

    if (/chat|real-time|fast|latency|responsive/.test(combined) && model.id === "nemotron3-8b") {
      score += 2;
      reason = "Useful when responsiveness matters more than maximum depth.";
    }

    return { ...model, score, reason };
  }).sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
}

function getEditorMode(href: string) {
  const normalized = normalizeWebsiteHref(href);
  switch (normalized) {
    case "/":
      return "home" as const;
    case "/projects":
      return "projects" as const;
    case "/services":
      return "services" as const;
    case "/contact-me":
      return "contact" as const;
    case "/build-log":
    case "/student-safety":
    case "/prism-creatures":
      return "generic" as const;
    default:
      return "unsupported" as const;
  }
}

export function BuilderStudioPage() {
  usePageMeta({
    title: "Builder Studio | Prismtek",
    description:
      "Builder Studio is Prismtek's browser workspace for shaping the site draft, editing supported website tabs, and planning new app ideas with the unified operator data.",
    path: "/builder-studio/",
    robots: "noindex, nofollow"
  });

  const [draft, setDraft] = useState<SiteBuilderDraft>(() => loadLocalBuilderDraft());
  const [websiteContentDraft, setWebsiteContentDraft] = useState<WebsiteContentDraft>(() => loadLocalWebsiteContentDraft());
  const [appLabDraft, setAppLabDraft] = useState<AppLabDraft>(() => loadAppLabDraft());
  const [workspaceMode, setWorkspaceMode] = useState<BuilderWorkspaceMode>("website");
  const [selectedTargetKey, setSelectedTargetKey] = useState("nav:0");
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [workspaceKey, setWorkspaceKey] = useState("local-browser");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [status, setStatus] = useState("Loading your Builder Studio workspace...");
  const [websiteStatus, setWebsiteStatus] = useState(
    "Website tab edits save in this browser and update the supported public tabs immediately."
  );
  const [appLabStatus, setAppLabStatus] = useState("Use the New App lane to sketch an app with the shared operator data.");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [websiteSaveBusy, setWebsiteSaveBusy] = useState(false);
  const [appLabSaveBusy, setAppLabSaveBusy] = useState(false);
  const [figmaLink, setFigmaLink] = useState(() => loadSavedFigmaLink());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const localDraft = loadLocalBuilderDraft();
      let accountPayload: AccountPayload | null = null;

      try {
        accountPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me");
      } catch {
        accountPayload = null;
      }

      const [runtimePayload, builderResult] = await Promise.all([
        fetchJson<RuntimeStatus>("/api/runtime-status").catch(() => null),
        fetchJson<SiteBuilderApiPayload & { editable?: boolean }>(SITE_BUILDER_API_PATH)
          .then((payload) => ({ payload, error: null as Error | null }))
          .catch((error) => ({
            payload: null,
            error: error instanceof Error ? error : new Error("Builder Studio could not load.")
          }))
      ]);

      if (cancelled) {
        return;
      }

      const editable = Boolean(
        accountPayload?.account?.isAdmin || accountPayload?.capabilities?.siteBuilder || builderResult.payload?.editable
      );
      const nextDraft = builderResult.payload?.draft
        ? normalizeSiteBuilderDraft(builderResult.payload.draft)
        : localDraft;

      setAccount(accountPayload);
      setRuntimeStatus(runtimePayload);
      setCanPublish(editable);
      setDraft(nextDraft);
      setWorkspaceKey(accountPayload?.account?.email || builderResult.payload?.playerKey || "local-browser");
      setSavedAt(builderResult.payload?.updatedAt || null);

      if (builderResult.payload?.updatedAt && editable) {
        setStatus("Published home draft restored from the live site API. Save to publish your next home-page changes.");
      } else if (builderResult.payload?.updatedAt) {
        setStatus(
          "Published home draft restored. You can keep editing here, but your home-page saves stay local until publish access is enabled."
        );
      } else if (builderResult.error) {
        setStatus(`${builderResult.error.message} Using your local Builder Studio draft instead.`);
      } else if (editable) {
        setStatus("Builder Studio is ready. Save to publish your next home-page draft.");
      } else {
        setStatus(
          "Builder Studio is open in personal draft mode. Home-page changes save in this browser unless publish access is enabled."
        );
      }

      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveLocalBuilderDraft(draft);
  }, [draft]);

  useEffect(() => {
    saveFigmaLink(figmaLink);
  }, [figmaLink]);

  const siteTargets = useMemo<WebsiteTarget[]>(() => {
    const navTargets = websiteContentDraft.navItems.map((item, index) => ({
      key: `nav:${index}`,
      label: item.label,
      href: item.href,
      navIndex: index
    }));
    return [...navTargets, ...EXTRA_WEBSITE_TARGETS];
  }, [websiteContentDraft.navItems]);

  const selectedTarget = useMemo(() => {
    return siteTargets.find((item) => item.key === selectedTargetKey) || siteTargets[0] || EXTRA_WEBSITE_TARGETS[0];
  }, [selectedTargetKey, siteTargets]);
  const selectedEditorMode = getEditorMode(selectedTarget.href);
  const selectedGenericRouteKey = normalizeWebsiteHref(selectedTarget.href);
  const selectedGenericRoute = websiteContentDraft.routeContent[selectedGenericRouteKey] || null;
  const figmaEmbedUrl = useMemo(() => normalizeFigmaEmbedUrl(figmaLink), [figmaLink]);
  const previewVars = useMemo(() => createSiteBuilderCssVars(draft) as CSSProperties, [draft]);
  const appLabPreview = useMemo(
    () => ({
      name: appLabDraft.appName,
      audience: appLabDraft.audience,
      problem: appLabDraft.problem,
      routes: splitText(appLabDraft.routes),
      dataEntities: splitText(appLabDraft.dataEntities),
      modules: splitText(appLabDraft.modules),
      notes: appLabDraft.notes,
      capabilityGroups: OPERATOR_SURFACE_SECTIONS.map((item) => item.title),
      docsShortcuts: DOC_SHORTCUTS.map((item) => item.path),
      validationActions: VALIDATION_ACTIONS.map((item) => item.command),
      donorRepos: DONOR_REPO_CARDS.map((item) => item.repo),
      operatorTabs: OPERATOR_SURFACE_TABS.map((item) => item.id),
      backendServices: OPERATOR_BACKEND_SERVICES.map((item) => item.id),
      firebaseBlueprint: FIREBASE_BLUEPRINT_ENTITIES.map((item) => item.id),
      workspaceActions: WORKSPACE_LIFECYCLE_ACTIONS.map((item) => item.id),
      templateRecommendations: recommendFactoryTemplates(appLabDraft).map((item) => item.id),
      modelRecommendations: recommendFactoryModels(appLabDraft, recommendFactoryTemplates(appLabDraft)).map((item) => item.id)
    }),
    [appLabDraft]
  );
  const factoryRecommendations = useMemo(() => recommendFactoryTemplates(appLabDraft), [appLabDraft]);
  const factoryModelRecommendations = useMemo(
    () => recommendFactoryModels(appLabDraft, factoryRecommendations),
    [appLabDraft, factoryRecommendations]
  );
  const prototypeHighlights = useMemo(() => pickPrototypeHighlights(appLabDraft), [appLabDraft]);

  async function saveDraft(nextDraft = draft) {
    try {
      setSaveBusy(true);
      saveLocalBuilderDraft(nextDraft);

      if (!canPublish) {
        const timestamp = new Date().toISOString();
        setSavedAt(timestamp);
        setStatus("Home draft saved in this browser. Publish access is still required to update the live site.");
        return;
      }

      const payload = await fetchJson<SiteBuilderApiPayload>(SITE_BUILDER_API_PATH, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ draft: nextDraft })
      });
      setSavedAt(payload.updatedAt);
      setStatus("Home draft saved to the live site API.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Builder save failed.");
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleAskBmo() {
    if (!aiPrompt.trim() || aiBusy) {
      return;
    }

    try {
      setAiBusy(true);
      const payload = await fetchJson<{ reply: string }>("/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          mode: "builder-studio",
          messages: [
            {
              role: "user",
              content: `Current builder draft: ${JSON.stringify(draft)}\n\nTask: ${aiPrompt.trim()}`
            }
          ]
        })
      });
      setAiReply(payload.reply);

      const parsed = parseBuilderReply(payload.reply);
      if (parsed) {
        setDraft(parsed);
        setStatus("BMO generated a new home draft. Review it, then save it locally or publish it if your access allows.");
      }
    } catch (error) {
      setAiReply(error instanceof Error ? error.message : "Builder copilot could not respond.");
    } finally {
      setAiBusy(false);
    }
  }

  function updateHero<K extends keyof SiteBuilderDraft["hero"]>(key: K, value: SiteBuilderDraft["hero"][K]) {
    setDraft((current) => ({
      ...current,
      hero: {
        ...current.hero,
        [key]: value
      }
    }));
  }

  function updateContact<K extends keyof SiteBuilderDraft["contact"]>(
    key: K,
    value: SiteBuilderDraft["contact"][K]
  ) {
    setDraft((current) => ({
      ...current,
      contact: {
        ...current.contact,
        [key]: value
      }
    }));
  }

  function updateBackground<K extends keyof SiteBuilderDraft["background"]>(
    key: K,
    value: SiteBuilderDraft["background"][K]
  ) {
    setDraft((current) => ({
      ...current,
      background: {
        ...current.background,
        [key]: value
      }
    }));
  }

  function updateSections<K extends keyof SiteBuilderDraft["sections"]>(
    key: K,
    value: SiteBuilderDraft["sections"][K]
  ) {
    setDraft((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [key]: value
      }
    }));
  }

  function updateWebsiteNavItem(index: number, key: "label" | "href", value: string) {
    setWebsiteContentDraft((current) => ({
      ...current,
      navItems: current.navItems.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [key]: value
            }
          : item
      )
    }));
  }

  function updateProofHighlight(index: number, key: "title" | "body", value: string) {
    setWebsiteContentDraft((current) => ({
      ...current,
      proofHighlights: current.proofHighlights.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [key]: value
            }
          : item
      )
    }));
  }

  function addProofHighlight() {
    setWebsiteContentDraft((current) => ({
      ...current,
      proofHighlights: [
        ...current.proofHighlights,
        {
          title: "New highlight",
          body: "Describe the proof point."
        }
      ]
    }));
  }

  function removeProofHighlight(index: number) {
    setWebsiteContentDraft((current) => ({
      ...current,
      proofHighlights: current.proofHighlights.filter((_, itemIndex) => itemIndex !== index)
    }));
  }

  function updateProfessionalCardCollection(
    collection: "projectShowcase" | "serviceOfferings",
    index: number,
    key: keyof ProfessionalCard,
    value: string | string[]
  ) {
    setWebsiteContentDraft((current) => ({
      ...current,
      [collection]: current[collection].map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [key]: value
            }
          : item
      )
    }));
  }

  function addProfessionalCard(collection: "projectShowcase" | "serviceOfferings") {
    setWebsiteContentDraft((current) => ({
      ...current,
      [collection]: [
        ...current[collection],
        {
          eyebrow: "New lane",
          title: "New card",
          body: "Describe the work in this lane.",
          bullets: ["First bullet"],
          primaryLabel: "Primary action",
          primaryHref: "/contact-me/",
          secondaryLabel: "Secondary action",
          secondaryHref: "/projects/"
        }
      ]
    }));
  }

  function removeProfessionalCard(collection: "projectShowcase" | "serviceOfferings", index: number) {
    setWebsiteContentDraft((current) => ({
      ...current,
      [collection]: current[collection].filter((_, itemIndex) => itemIndex !== index)
    }));
  }

  function updateContactLane(index: number, key: keyof ContactLane, value: string) {
    setWebsiteContentDraft((current) => ({
      ...current,
      contactLanes: current.contactLanes.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [key]: value
            }
          : item
      )
    }));
  }

  function addContactLane() {
    setWebsiteContentDraft((current) => ({
      ...current,
      contactLanes: [
        ...current.contactLanes,
        {
          title: "New contact lane",
          body: "Explain when to use this path.",
          href: "mailto:prismtek@agentmail.to",
          label: "Contact",
          meta: "contact@example.com"
        }
      ]
    }));
  }

  function removeContactLane(index: number) {
    setWebsiteContentDraft((current) => ({
      ...current,
      contactLanes: current.contactLanes.filter((_, itemIndex) => itemIndex !== index)
    }));
  }

  function updateGenericRouteField(key: keyof RouteContent, value: string) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          [key]: value
        }
      }
    }));
  }

  function updateGenericRouteAction(
    index: number,
    key: keyof RouteContent["actions"][number],
    value: string
  ) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          actions: current.routeContent[selectedGenericRouteKey].actions.map((item, itemIndex) =>
            itemIndex === index
              ? {
                  ...item,
                  [key]: value
                }
              : item
          )
        }
      }
    }));
  }

  function addGenericRouteAction() {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          actions: [
            ...current.routeContent[selectedGenericRouteKey].actions,
            {
              label: "New action",
              href: "/",
              variant: "secondary"
            }
          ]
        }
      }
    }));
  }

  function removeGenericRouteAction(index: number) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          actions: current.routeContent[selectedGenericRouteKey].actions.filter((_, itemIndex) => itemIndex !== index)
        }
      }
    }));
  }

  function updateGenericRouteHighlight(
    index: number,
    key: keyof RouteContent["highlights"][number],
    value: string
  ) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          highlights: current.routeContent[selectedGenericRouteKey].highlights.map((item, itemIndex) =>
            itemIndex === index
              ? {
                  ...item,
                  [key]: value
                }
              : item
          )
        }
      }
    }));
  }

  function addGenericRouteHighlight() {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          highlights: [
            ...current.routeContent[selectedGenericRouteKey].highlights,
            {
              title: "New highlight",
              body: "Describe this highlight."
            }
          ]
        }
      }
    }));
  }

  function removeGenericRouteHighlight(index: number) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          highlights: current.routeContent[selectedGenericRouteKey].highlights.filter((_, itemIndex) => itemIndex !== index)
        }
      }
    }));
  }

  function updateGenericRouteSection(
    index: number,
    key: keyof RouteContent["sections"][number],
    value: string | string[]
  ) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          sections: current.routeContent[selectedGenericRouteKey].sections.map((item, itemIndex) =>
            itemIndex === index
              ? {
                  ...item,
                  [key]: value
                }
              : item
          )
        }
      }
    }));
  }

  function addGenericRouteSection() {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          sections: [
            ...current.routeContent[selectedGenericRouteKey].sections,
            {
              title: "New section",
              body: ["Describe the section content."],
              bullets: []
            }
          ]
        }
      }
    }));
  }

  function removeGenericRouteSection(index: number) {
    if (!selectedGenericRoute) {
      return;
    }

    setWebsiteContentDraft((current) => ({
      ...current,
      routeContent: {
        ...current.routeContent,
        [selectedGenericRouteKey]: {
          ...current.routeContent[selectedGenericRouteKey],
          sections: current.routeContent[selectedGenericRouteKey].sections.filter((_, itemIndex) => itemIndex !== index)
        }
      }
    }));
  }

  async function saveWebsiteContent() {
    try {
      setWebsiteSaveBusy(true);
      const nextDraft = {
        ...websiteContentDraft,
        updatedAt: new Date().toISOString()
      };
      setWebsiteContentDraft(nextDraft);
      saveLocalWebsiteContentDraft(nextDraft);
      setWebsiteStatus(
        `${selectedTarget.label} saved in this browser. Supported tabs update live when you open that page from the same site shell.`
      );
    } finally {
      setWebsiteSaveBusy(false);
    }
  }

  async function saveCurrentAppLab() {
    try {
      setAppLabSaveBusy(true);
      const nextDraft = {
        ...appLabDraft,
        savedAt: new Date().toISOString()
      };
      setAppLabDraft(nextDraft);
      saveAppLabDraft(nextDraft);
      setAppLabStatus("New app plan saved in this browser. The operator data below stays attached to this planning lane.");
    } finally {
      setAppLabSaveBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="route-stack">
        <section className="hero">
          <span className="eyebrow">Loading workspace</span>
          <div className="hero-grid">
            <div>
              <h1>Loading Builder Studio...</h1>
              <p className="hero-copy">
                Prismtek is loading the published draft, your local Builder Studio workspace, and the current runtime status.
              </p>
            </div>
            <div className="hero-card">
              <h2>Status</h2>
              <p className="body-copy">{status}</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Site-native builder</span>
        <div className="hero-grid">
          <div>
            <h1>Builder Studio</h1>
            <p className="hero-copy">
              Choose whether you want to work on the Prismtek website or sketch a new app. Website mode now lets you pick a site tab, rename the navigation tab, and edit the tabs that already have a Builder Studio content model.
            </p>
            <div className="hero-actions">
              <button
                className={workspaceMode === "website" ? "button primary" : "button secondary"}
                type="button"
                onClick={() => setWorkspaceMode("website")}
              >
                Work on website
              </button>
              <button
                className={workspaceMode === "app-lab" ? "button primary" : "button secondary"}
                type="button"
                onClick={() => setWorkspaceMode("app-lab")}
              >
                Create new app
              </button>
              <Link className="button ghost" to="/my-account/">
                My Account
              </Link>
            </div>
            <div className="status-stack">
              <div className="status-banner secondary">{workspaceMode === "website" ? websiteStatus : appLabStatus}</div>
              <div className="status-banner secondary">
                Home publish access: {canPublish ? "enabled" : "locked"}. Website tab edits are browser-local right now. Session: {workspaceKey}.
                {savedAt ? ` Home draft last saved ${new Date(savedAt).toLocaleString()}.` : " Save to persist across refreshes."}
              </div>
            </div>
          </div>
          <div className="hero-card">
            <h2>Workspace status</h2>
            <p className="body-copy">
              Signed in: {account?.loggedIn ? "yes" : "no"}. Account: {account?.account?.email || "guest"}. Publish access: {canPublish ? "enabled" : "locked"}.
            </p>
            <p className="body-copy">
              Runtime: {runtimeStatus?.builder?.healthy ? "builder ready" : "builder not ready"}. AI: {runtimeStatus?.builder?.aiReady ? "live" : "offline"}. Mail relay: {runtimeStatus?.mail?.mode || "checking"}.
            </p>
            <p className="body-copy">
              Supported now: Home, Projects cards, Services cards, Contact lanes, Updates, Student Safety, and Prism Creatures. App-like tabs such as Arcade, Pixel Studio, Community, Memory Wall, BMO, Downloads, and My Account still need component-level editors.
            </p>
          </div>
        </div>
      </section>

      {workspaceMode === "website" ? (
        <section className="panel builder-grid">
          <div className="builder-column">
            <article className="panel compact">
              <h2 className="section-title">Select the website tab to work on</h2>
              <p className="section-body">
                Pick the public tab you want to work on. Builder Studio will tell you whether that tab is fully editable here or still backed by a custom React component.
              </p>
              <div className="hero-actions">
                {siteTargets.map((target) => (
                  <button
                    className={selectedTarget.key === target.key ? "button primary compact" : "button secondary compact"}
                    key={target.key}
                    type="button"
                    onClick={() => setSelectedTargetKey(target.key)}
                  >
                    {target.label}
                  </button>
                ))}
              </div>
            </article>

            {selectedTarget.navIndex !== undefined ? (
              <article className="panel compact">
                <h2 className="section-title">Selected tab label</h2>
                <p className="section-body">
                  This changes the actual public navigation label and route target in the local website model.
                </p>
                <label className="chat-label" htmlFor="builder-tab-label">
                  Tab label
                </label>
                <input
                  id="builder-tab-label"
                  className="chat-input short"
                  value={websiteContentDraft.navItems[selectedTarget.navIndex]?.label || ""}
                  onChange={(event) => updateWebsiteNavItem(selectedTarget.navIndex as number, "label", event.target.value)}
                />
                <label className="chat-label" htmlFor="builder-tab-href">
                  Tab href
                </label>
                <input
                  id="builder-tab-href"
                  className="chat-input short"
                  value={websiteContentDraft.navItems[selectedTarget.navIndex]?.href || ""}
                  onChange={(event) => updateWebsiteNavItem(selectedTarget.navIndex as number, "href", event.target.value)}
                />
                <div className="hero-actions">
                  <button className="button primary" type="button" onClick={() => void saveWebsiteContent()} disabled={websiteSaveBusy}>
                    {websiteSaveBusy ? "Saving..." : "Save tab changes"}
                  </button>
                  <a className="button ghost" href={selectedTarget.href} target="_blank" rel="noreferrer">
                    Open selected tab
                  </a>
                </div>
              </article>
            ) : null}

            {selectedEditorMode === "home" ? (
              <>
                <article className="panel compact">
                  <h2 className="section-title">Home hero copy</h2>
                  <label className="chat-label" htmlFor="builder-eyebrow">
                    Eyebrow
                  </label>
                  <input
                    id="builder-eyebrow"
                    className="chat-input short"
                    value={draft.hero.eyebrow}
                    onChange={(event) => updateHero("eyebrow", event.target.value)}
                  />
                  <label className="chat-label" htmlFor="builder-title">
                    Headline
                  </label>
                  <textarea
                    id="builder-title"
                    className="chat-input"
                    rows={3}
                    value={draft.hero.title}
                    onChange={(event) => updateHero("title", event.target.value)}
                  />
                  <label className="chat-label" htmlFor="builder-description">
                    Description
                  </label>
                  <textarea
                    id="builder-description"
                    className="chat-input"
                    rows={5}
                    value={draft.hero.description}
                    onChange={(event) => updateHero("description", event.target.value)}
                  />
                </article>

                <article className="panel compact">
                  <h2 className="section-title">Home actions and contact</h2>
                  <div className="builder-form-grid">
                    <label className="builder-field">
                      <span className="chat-label">Primary CTA label</span>
                      <input className="chat-input short" value={draft.hero.primaryLabel} onChange={(event) => updateHero("primaryLabel", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Primary CTA href</span>
                      <input className="chat-input short" value={draft.hero.primaryHref} onChange={(event) => updateHero("primaryHref", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Secondary CTA label</span>
                      <input className="chat-input short" value={draft.hero.secondaryLabel} onChange={(event) => updateHero("secondaryLabel", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Secondary CTA href</span>
                      <input className="chat-input short" value={draft.hero.secondaryHref} onChange={(event) => updateHero("secondaryHref", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Ghost CTA label</span>
                      <input className="chat-input short" value={draft.hero.ghostLabel} onChange={(event) => updateHero("ghostLabel", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Ghost CTA href</span>
                      <input className="chat-input short" value={draft.hero.ghostHref} onChange={(event) => updateHero("ghostHref", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">Owner email</span>
                      <input className="chat-input short" value={draft.contact.ownerEmail} onChange={(event) => updateContact("ownerEmail", event.target.value)} />
                    </label>
                    <label className="builder-field">
                      <span className="chat-label">BMO email</span>
                      <input className="chat-input short" value={draft.contact.bmoEmail} onChange={(event) => updateContact("bmoEmail", event.target.value)} />
                    </label>
                  </div>
                  <label className="chat-label" htmlFor="builder-contact-cta">
                    Contact helper copy
                  </label>
                  <textarea
                    id="builder-contact-cta"
                    className="chat-input"
                    rows={3}
                    value={draft.contact.cta}
                    onChange={(event) => updateContact("cta", event.target.value)}
                  />
                </article>

                <article className="panel compact">
                  <h2 className="section-title">Home sections and background</h2>
                  <label className="chat-label" htmlFor="builder-featured-title">
                    Featured games heading
                  </label>
                  <input
                    id="builder-featured-title"
                    className="chat-input short"
                    value={draft.sections.featuredGamesTitle}
                    onChange={(event) => updateSections("featuredGamesTitle", event.target.value)}
                  />
                  <label className="chat-label" htmlFor="builder-featured-body">
                    Featured games copy
                  </label>
                  <textarea
                    id="builder-featured-body"
                    className="chat-input"
                    rows={3}
                    value={draft.sections.featuredGamesBody}
                    onChange={(event) => updateSections("featuredGamesBody", event.target.value)}
                  />
                  <label className="chat-label" htmlFor="builder-mission-title">
                    Account and community heading
                  </label>
                  <input
                    id="builder-mission-title"
                    className="chat-input short"
                    value={draft.sections.missionControlTitle}
                    onChange={(event) => updateSections("missionControlTitle", event.target.value)}
                  />
                  <label className="chat-label" htmlFor="builder-mission-body">
                    Account and community copy
                  </label>
                  <textarea
                    id="builder-mission-body"
                    className="chat-input"
                    rows={3}
                    value={draft.sections.missionControlBody}
                    onChange={(event) => updateSections("missionControlBody", event.target.value)}
                  />
                  <div className="builder-slider-grid">
                    <label className="builder-slider">
                      <span>Zoom duration</span>
                      <input type="range" min="18" max="80" value={draft.background.zoomDurationSeconds} onChange={(event) => updateBackground("zoomDurationSeconds", Number(event.target.value))} />
                      <strong>{draft.background.zoomDurationSeconds}s</strong>
                    </label>
                    <label className="builder-slider">
                      <span>Zoom scale</span>
                      <input type="range" min="1.02" max="1.4" step="0.01" value={draft.background.zoomScale} onChange={(event) => updateBackground("zoomScale", Number(event.target.value))} />
                      <strong>{draft.background.zoomScale.toFixed(2)}</strong>
                    </label>
                    <label className="builder-slider">
                      <span>Overlay opacity</span>
                      <input type="range" min="0.18" max="0.9" step="0.01" value={draft.background.overlayOpacity} onChange={(event) => updateBackground("overlayOpacity", Number(event.target.value))} />
                      <strong>{draft.background.overlayOpacity.toFixed(2)}</strong>
                    </label>
                    <label className="builder-slider">
                      <span>Haze opacity</span>
                      <input type="range" min="0.08" max="0.8" step="0.01" value={draft.background.hazeOpacity} onChange={(event) => updateBackground("hazeOpacity", Number(event.target.value))} />
                      <strong>{draft.background.hazeOpacity.toFixed(2)}</strong>
                    </label>
                  </div>
                  <div className="hero-actions">
                    <button className="button primary" type="button" onClick={() => void saveDraft()} disabled={saveBusy}>
                      {saveBusy ? "Saving..." : canPublish ? "Save home draft" : "Save home locally"}
                    </button>
                    <button className="button secondary" type="button" onClick={() => setDraft(getDefaultSiteBuilderDraft())} disabled={saveBusy}>
                      Reset home default
                    </button>
                  </div>
                </article>
              </>
            ) : null}

            {(selectedEditorMode === "projects" || selectedEditorMode === "services") ? (
              <>
                <article className="panel compact">
                  <h2 className="section-title">Shared proof highlights</h2>
                  <p className="section-body">
                    These highlights are shared between the Projects and Services tabs.
                  </p>
                  {websiteContentDraft.proofHighlights.map((item, index) => (
                    <div className="panel compact" key={`highlight-${index}`}>
                      <label className="chat-label">Highlight title</label>
                      <input className="chat-input short" value={item.title} onChange={(event) => updateProofHighlight(index, "title", event.target.value)} />
                      <label className="chat-label">Highlight body</label>
                      <textarea className="chat-input" rows={3} value={item.body} onChange={(event) => updateProofHighlight(index, "body", event.target.value)} />
                      <div className="hero-actions">
                        <button className="button ghost compact" type="button" onClick={() => removeProofHighlight(index)}>
                          Remove highlight
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="hero-actions">
                    <button className="button secondary" type="button" onClick={addProofHighlight}>
                      Add highlight
                    </button>
                    <button className="button primary" type="button" onClick={() => void saveWebsiteContent()} disabled={websiteSaveBusy}>
                      {websiteSaveBusy ? "Saving..." : "Save tab content"}
                    </button>
                  </div>
                </article>

                <article className="panel compact">
                  <h2 className="section-title">{selectedEditorMode === "projects" ? "Project cards" : "Service cards"}</h2>
                  {(selectedEditorMode === "projects" ? websiteContentDraft.projectShowcase : websiteContentDraft.serviceOfferings).map((card, index) => (
                    <div className="panel compact" key={`${selectedEditorMode}-card-${index}`}>
                      <label className="chat-label">Eyebrow</label>
                      <input className="chat-input short" value={card.eyebrow} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "eyebrow", event.target.value)} />
                      <label className="chat-label">Title</label>
                      <input className="chat-input short" value={card.title} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "title", event.target.value)} />
                      <label className="chat-label">Body</label>
                      <textarea className="chat-input" rows={4} value={card.body} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "body", event.target.value)} />
                      <label className="chat-label">Bullets (one per line)</label>
                      <textarea className="chat-input" rows={4} value={card.bullets.join("\n")} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "bullets", splitText(event.target.value))} />
                      <div className="builder-form-grid">
                        <label className="builder-field">
                          <span className="chat-label">Primary label</span>
                          <input className="chat-input short" value={card.primaryLabel} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "primaryLabel", event.target.value)} />
                        </label>
                        <label className="builder-field">
                          <span className="chat-label">Primary href</span>
                          <input className="chat-input short" value={card.primaryHref} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "primaryHref", event.target.value)} />
                        </label>
                        <label className="builder-field">
                          <span className="chat-label">Secondary label</span>
                          <input className="chat-input short" value={card.secondaryLabel || ""} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "secondaryLabel", event.target.value)} />
                        </label>
                        <label className="builder-field">
                          <span className="chat-label">Secondary href</span>
                          <input className="chat-input short" value={card.secondaryHref || ""} onChange={(event) => updateProfessionalCardCollection(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index, "secondaryHref", event.target.value)} />
                        </label>
                      </div>
                      <div className="hero-actions">
                        <button className="button ghost compact" type="button" onClick={() => removeProfessionalCard(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings", index)}>
                          Remove card
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="hero-actions">
                    <button className="button secondary" type="button" onClick={() => addProfessionalCard(selectedEditorMode === "projects" ? "projectShowcase" : "serviceOfferings")}>
                      Add card
                    </button>
                    <button className="button primary" type="button" onClick={() => void saveWebsiteContent()} disabled={websiteSaveBusy}>
                      {websiteSaveBusy ? "Saving..." : "Save tab content"}
                    </button>
                  </div>
                </article>
              </>
            ) : null}

            {selectedEditorMode === "contact" ? (
              <article className="panel compact">
                <h2 className="section-title">Contact lanes</h2>
                <p className="section-body">
                  These cards are the actual lane chooser on the Contact tab. Service-offering cards still come from the Services tab editor above.
                </p>
                {websiteContentDraft.contactLanes.map((lane, index) => (
                  <div className="panel compact" key={`contact-lane-${index}`}>
                    <label className="chat-label">Lane title</label>
                    <input className="chat-input short" value={lane.title} onChange={(event) => updateContactLane(index, "title", event.target.value)} />
                    <label className="chat-label">Lane body</label>
                    <textarea className="chat-input" rows={4} value={lane.body} onChange={(event) => updateContactLane(index, "body", event.target.value)} />
                    <div className="builder-form-grid">
                      <label className="builder-field">
                        <span className="chat-label">Button label</span>
                        <input className="chat-input short" value={lane.label} onChange={(event) => updateContactLane(index, "label", event.target.value)} />
                      </label>
                      <label className="builder-field">
                        <span className="chat-label">Target href</span>
                        <input className="chat-input short" value={lane.href} onChange={(event) => updateContactLane(index, "href", event.target.value)} />
                      </label>
                      <label className="builder-field" style={{ gridColumn: "1 / -1" }}>
                        <span className="chat-label">Meta line</span>
                        <input className="chat-input short" value={lane.meta} onChange={(event) => updateContactLane(index, "meta", event.target.value)} />
                      </label>
                    </div>
                    <div className="hero-actions">
                      <button className="button ghost compact" type="button" onClick={() => removeContactLane(index)}>
                        Remove lane
                      </button>
                    </div>
                  </div>
                ))}
                <div className="hero-actions">
                  <button className="button secondary" type="button" onClick={addContactLane}>
                    Add contact lane
                  </button>
                  <button className="button primary" type="button" onClick={() => void saveWebsiteContent()} disabled={websiteSaveBusy}>
                    {websiteSaveBusy ? "Saving..." : "Save tab content"}
                  </button>
                </div>
              </article>
            ) : null}

            {selectedEditorMode === "generic" && selectedGenericRoute ? (
              <article className="panel compact">
                <h2 className="section-title">Edit page content</h2>
                <label className="chat-label">Eyebrow</label>
                <input className="chat-input short" value={selectedGenericRoute.eyebrow} onChange={(event) => updateGenericRouteField("eyebrow", event.target.value)} />
                <label className="chat-label">Title</label>
                <input className="chat-input short" value={selectedGenericRoute.title} onChange={(event) => updateGenericRouteField("title", event.target.value)} />
                <label className="chat-label">Description</label>
                <textarea className="chat-input" rows={4} value={selectedGenericRoute.description} onChange={(event) => updateGenericRouteField("description", event.target.value)} />

                <h3 className="section-title">Actions</h3>
                {selectedGenericRoute.actions.map((action, index) => (
                  <div className="panel compact" key={`route-action-${index}`}>
                    <label className="chat-label">Action label</label>
                    <input className="chat-input short" value={action.label} onChange={(event) => updateGenericRouteAction(index, "label", event.target.value)} />
                    <label className="chat-label">Action href</label>
                    <input className="chat-input short" value={action.href} onChange={(event) => updateGenericRouteAction(index, "href", event.target.value)} />
                    <label className="chat-label">Variant</label>
                    <select className="catalog-select" value={action.variant || "secondary"} onChange={(event) => updateGenericRouteAction(index, "variant", event.target.value)}>
                      <option value="primary">primary</option>
                      <option value="secondary">secondary</option>
                      <option value="ghost">ghost</option>
                    </select>
                    <div className="hero-actions">
                      <button className="button ghost compact" type="button" onClick={() => removeGenericRouteAction(index)}>
                        Remove action
                      </button>
                    </div>
                  </div>
                ))}
                <div className="hero-actions">
                  <button className="button secondary compact" type="button" onClick={addGenericRouteAction}>
                    Add action
                  </button>
                </div>

                <h3 className="section-title">Highlights</h3>
                {selectedGenericRoute.highlights.map((highlight, index) => (
                  <div className="panel compact" key={`route-highlight-${index}`}>
                    <label className="chat-label">Highlight title</label>
                    <input className="chat-input short" value={highlight.title} onChange={(event) => updateGenericRouteHighlight(index, "title", event.target.value)} />
                    <label className="chat-label">Highlight body</label>
                    <textarea className="chat-input" rows={3} value={highlight.body} onChange={(event) => updateGenericRouteHighlight(index, "body", event.target.value)} />
                    <div className="hero-actions">
                      <button className="button ghost compact" type="button" onClick={() => removeGenericRouteHighlight(index)}>
                        Remove highlight
                      </button>
                    </div>
                  </div>
                ))}
                <div className="hero-actions">
                  <button className="button secondary compact" type="button" onClick={addGenericRouteHighlight}>
                    Add highlight
                  </button>
                </div>

                <h3 className="section-title">Sections</h3>
                {selectedGenericRoute.sections.map((section, index) => (
                  <div className="panel compact" key={`route-section-${index}`}>
                    <label className="chat-label">Section title</label>
                    <input className="chat-input short" value={section.title} onChange={(event) => updateGenericRouteSection(index, "title", event.target.value)} />
                    <label className="chat-label">Body paragraphs (one per line)</label>
                    <textarea className="chat-input" rows={4} value={section.body.join("\n")} onChange={(event) => updateGenericRouteSection(index, "body", splitText(event.target.value))} />
                    <label className="chat-label">Bullets (one per line)</label>
                    <textarea className="chat-input" rows={4} value={(section.bullets || []).join("\n")} onChange={(event) => updateGenericRouteSection(index, "bullets", splitText(event.target.value))} />
                    <div className="hero-actions">
                      <button className="button ghost compact" type="button" onClick={() => removeGenericRouteSection(index)}>
                        Remove section
                      </button>
                    </div>
                  </div>
                ))}
                <div className="hero-actions">
                  <button className="button secondary compact" type="button" onClick={addGenericRouteSection}>
                    Add section
                  </button>
                  <button className="button primary" type="button" onClick={() => void saveWebsiteContent()} disabled={websiteSaveBusy}>
                    {websiteSaveBusy ? "Saving..." : "Save tab content"}
                  </button>
                </div>
              </article>
            ) : null}

            {selectedEditorMode === "unsupported" ? (
              <article className="panel compact">
                <h2 className="section-title">Component-backed tab</h2>
                <p className="section-body">
                  {selectedTarget.label} is a custom React page right now. Builder Studio can rename the navigation tab here, but the body of this page still lives in its dedicated component. I left the picker in place so you can see which tabs still need a deeper editor pass.
                </p>
                <div className="status-banner secondary">
                  Custom-editor follow-up still needed for Arcade, Pixel Studio, Community, Memory Wall, BMO, Downloads, School Safe, and My Account.
                </div>
              </article>
            ) : null}
          </div>

          <div className="builder-column">
            {selectedEditorMode === "home" ? (
              <article className="panel compact">
                <h2 className="section-title">BMO builder copilot</h2>
                <p className="section-body">
                  Describe the home-page change you want in plain language. BMO returns a structured home draft instead of a vague suggestion blob.
                </p>
                <textarea
                  className="chat-input"
                  rows={5}
                  value={aiPrompt}
                  onChange={(event) => setAiPrompt(event.target.value.slice(0, 500))}
                  placeholder="Example: Make the home page feel more magical, push Mission Control as the serious operator lane, and make the contact path clearly point to bmo-tron@agentmail.to."
                />
                <div className="chat-form-meta">
                  <span>{aiPrompt.length}/500</span>
                  <button className="button primary" type="button" onClick={() => void handleAskBmo()} disabled={!aiPrompt.trim() || aiBusy}>
                    {aiBusy ? "Thinking..." : "Generate home draft with BMO"}
                  </button>
                </div>
                {aiReply ? <pre className="diagnostic-console builder-ai-console">{aiReply}</pre> : null}
              </article>
            ) : null}

            <article className="panel compact">
              <h2 className="section-title">Figma workspace</h2>
              <p className="section-body">
                Keep a Figma board beside the current Builder Studio task. The link stays saved in this browser.
              </p>
              <label className="chat-label" htmlFor="builder-figma-link">
                Figma share link
              </label>
              <input id="builder-figma-link" className="chat-input short" value={figmaLink} onChange={(event) => setFigmaLink(event.target.value.slice(0, 500))} placeholder="https://www.figma.com/design/..." />
              {figmaLink.trim() && !figmaEmbedUrl ? (
                <div className="status-banner secondary">Paste a standard Figma share URL to load it inside Builder Studio.</div>
              ) : null}
              {figmaEmbedUrl ? (
                <>
                  <div className="hero-actions">
                    <a className="button ghost compact" href={figmaLink} target="_blank" rel="noreferrer">
                      Open Figma in new tab
                    </a>
                  </div>
                  <div className="builder-figma-shell">
                    <iframe allowFullScreen loading="lazy" src={figmaEmbedUrl} title="Figma workspace" />
                  </div>
                </>
              ) : (
                <div className="studio-import-note">
                  Add a Figma link when you want the visual source of truth open next to the selected site tab or new app plan.
                </div>
              )}
            </article>

            <article className="panel compact">
              <h2 className="section-title">Selected tab preview</h2>
              {selectedEditorMode === "home" ? (
                <div className="builder-preview" style={previewVars}>
                  <div className="builder-preview-backdrop" />
                  <div className="builder-preview-card">
                    <span className="eyebrow">{draft.hero.eyebrow}</span>
                    <h2>{draft.hero.title}</h2>
                    <p>{draft.hero.description}</p>
                    <div className="hero-actions">
                      <span className="button primary">{draft.hero.primaryLabel}</span>
                      <span className="button secondary">{draft.hero.secondaryLabel}</span>
                      <span className="button ghost">{draft.hero.ghostLabel}</span>
                    </div>
                    <div className="builder-preview-meta">
                      <strong>{draft.sections.missionControlTitle}</strong>
                      <p>{draft.sections.missionControlBody}</p>
                      <p>Contact: {draft.contact.ownerEmail} / {draft.contact.bmoEmail}</p>
                    </div>
                  </div>
                </div>
              ) : selectedEditorMode === "projects" ? (
                <div className="section-body">
                  <p><strong>Projects cards:</strong> {websiteContentDraft.projectShowcase.length}</p>
                  <ul className="bullet-list">
                    {websiteContentDraft.projectShowcase.map((item) => (
                      <li key={item.title}>{item.title}</li>
                    ))}
                  </ul>
                </div>
              ) : selectedEditorMode === "services" ? (
                <div className="section-body">
                  <p><strong>Service cards:</strong> {websiteContentDraft.serviceOfferings.length}</p>
                  <ul className="bullet-list">
                    {websiteContentDraft.serviceOfferings.map((item) => (
                      <li key={item.title}>{item.title}</li>
                    ))}
                  </ul>
                </div>
              ) : selectedEditorMode === "contact" ? (
                <div className="section-body">
                  <p><strong>Contact lanes:</strong> {websiteContentDraft.contactLanes.length}</p>
                  <ul className="bullet-list">
                    {websiteContentDraft.contactLanes.map((item) => (
                      <li key={item.title}>{item.title}</li>
                    ))}
                  </ul>
                </div>
              ) : selectedEditorMode === "generic" && selectedGenericRoute ? (
                <div className="section-body">
                  <span className="eyebrow">{selectedGenericRoute.eyebrow}</span>
                  <h3>{selectedGenericRoute.title}</h3>
                  <p>{selectedGenericRoute.description}</p>
                  <ul className="bullet-list">
                    {selectedGenericRoute.highlights.map((item) => (
                      <li key={item.title}>{item.title}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="section-body">
                  <p>{selectedTarget.label} is currently a custom-code page. The navigation tab change above is real, but the page body still needs a dedicated Builder Studio adapter.</p>
                </div>
              )}
            </article>
          </div>
        </section>
      ) : (
        <section className="panel builder-grid">
          <div className="builder-column">
            <article className="panel compact">
              <h2 className="section-title">New app lane</h2>
              <p className="section-body">
                This lane is for app planning, not website tab editing. The shared operator data below is attached to the app plan so you can decide what should live in the browser and what should stay workstation-first.
              </p>
              <label className="chat-label">App name</label>
              <input className="chat-input short" value={appLabDraft.appName} onChange={(event) => setAppLabDraft((current) => ({ ...current, appName: event.target.value }))} />
              <label className="chat-label">Audience</label>
              <input className="chat-input short" value={appLabDraft.audience} onChange={(event) => setAppLabDraft((current) => ({ ...current, audience: event.target.value }))} />
              <label className="chat-label">Problem to solve</label>
              <textarea className="chat-input" rows={4} value={appLabDraft.problem} onChange={(event) => setAppLabDraft((current) => ({ ...current, problem: event.target.value }))} />
              <label className="chat-label">Core routes (one per line)</label>
              <textarea className="chat-input" rows={4} value={appLabDraft.routes} onChange={(event) => setAppLabDraft((current) => ({ ...current, routes: event.target.value }))} />
              <label className="chat-label">Data entities (one per line)</label>
              <textarea className="chat-input" rows={4} value={appLabDraft.dataEntities} onChange={(event) => setAppLabDraft((current) => ({ ...current, dataEntities: event.target.value }))} />
              <label className="chat-label">Modules (one per line)</label>
              <textarea className="chat-input" rows={4} value={appLabDraft.modules} onChange={(event) => setAppLabDraft((current) => ({ ...current, modules: event.target.value }))} />
              <label className="chat-label">Operator notes</label>
              <textarea className="chat-input" rows={5} value={appLabDraft.notes} onChange={(event) => setAppLabDraft((current) => ({ ...current, notes: event.target.value }))} />
              <div className="hero-actions">
                <button className="button primary" type="button" onClick={() => void saveCurrentAppLab()} disabled={appLabSaveBusy}>
                  {appLabSaveBusy ? "Saving..." : "Save app plan"}
                </button>
              </div>
            </article>

            <article className="panel compact">
              <h2 className="section-title">Shared operator data</h2>
              <div className="sections-grid">
                {OPERATOR_SURFACE_SECTIONS.map((item) => (
                  <article className="panel compact" key={item.key}>
                    <h3 className="section-title">{item.title}</h3>
                    <p className="section-body">{item.summary}</p>
                    <ul className="bullet-list">
                      {item.bullets.map((bullet) => (
                        <li key={`${item.key}-${bullet}`}>{bullet}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Enterprise App Factory imports</h2>
                <span className="status-chip muted">from prismtek.dev_mega-app</span>
              </div>
              <p className="section-body">
                Builder Studio now carries the private app-factory donor catalog into the live site so
                you can plan against real templates instead of starting from a blank box.
              </p>
              <div className="sections-grid">
                {factoryRecommendations.map((item) => (
                  <article className="panel compact" key={item.id}>
                    <div className="capability-head">
                      <h3 className="section-title">{item.name}</h3>
                      <span className={`status-chip ${item.score > 0 ? "ok" : "muted"}`}>{item.score > 0 ? "recommended" : "available"}</span>
                    </div>
                    <p className="section-body">{item.description}</p>
                    <p className="body-copy">{item.reason}</p>
                    <ul className="bullet-list compact">
                      {item.bestFor.map((entry) => (
                        <li key={`${item.id}-${entry}`}>{entry}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Model routing catalog</h2>
                <span className="status-chip muted">latest donor model hub</span>
              </div>
              <p className="section-body">
                The donor repo now carries template-aware model selection. Builder Studio mirrors that
                planning layer here so app ideas can keep a real model posture before any build begins.
              </p>
              <div className="sections-grid">
                {factoryModelRecommendations.map((item) => (
                  <article className="panel compact" key={item.id}>
                    <div className="capability-head">
                      <h3 className="section-title">{item.name}</h3>
                      <span className={`status-chip ${item.score > 0 ? "ok" : "muted"}`}>
                        {item.score > 0 ? "recommended" : item.freeTier ? "free tier" : "available"}
                      </span>
                    </div>
                    <p className="body-copy">{item.provider} • {item.parameters}</p>
                    <p className="section-body">{item.description}</p>
                    <p className="body-copy">{item.reason}</p>
                    <ul className="bullet-list compact">
                      {item.bestFor.map((entry) => (
                        <li key={`${item.id}-${entry}`}>{entry}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Backend service donor</h2>
                <span className="status-chip muted">Firebase-backed update</span>
              </div>
              <p className="section-body">
                The latest mega-app donor commit added a real backend posture: Google auth, Firestore
                collections, system logs, and persisted workspace and sandbox records.
              </p>
              <ul className="bullet-list compact">
                {OPERATOR_BACKEND_SERVICES.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong> — {item.summary}
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <div className="builder-column">
            <article className="panel compact">
              <h2 className="section-title">Docs shortcuts</h2>
              <ul className="bullet-list">
                {DOC_SHORTCUTS.map((item) => (
                  <li key={item.label}>
                    <strong>{item.label}</strong> — {item.description}
                    <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>
                      {item.path}
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <h2 className="section-title">Validation actions</h2>
              <ul className="bullet-list">
                {VALIDATION_ACTIONS.map((item) => (
                  <li key={item.label}>
                    <strong>{item.label}</strong> — {item.description}
                    <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>
                      {item.command}
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Operator tabs imported</h2>
                <span className="status-chip muted">browser IA donor</span>
              </div>
              <ul className="bullet-list compact">
                {OPERATOR_SURFACE_TABS.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong> — {item.summary}
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Workspace lifecycle</h2>
                <span className="status-chip muted">sync and sandbox donor</span>
              </div>
              <ul className="bullet-list compact">
                {WORKSPACE_LIFECYCLE_ACTIONS.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong> — {item.summary}
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Firebase blueprint</h2>
                <span className="status-chip muted">backend entity map</span>
              </div>
              <ul className="bullet-list compact">
                {FIREBASE_BLUEPRINT_ENTITIES.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong> — {item.summary}
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Prototype catalog</h2>
                <span className="status-chip muted">imported donor map</span>
              </div>
              <p className="section-body">
                These prototypes came from the private app-factory donor and act as prompt anchors for
                the current app plan.
              </p>
              <div className="game-chip-list">
                {prototypeHighlights.map((item) => (
                  <span className="game-chip" key={item.slug}>
                    {item.title}
                  </span>
                ))}
              </div>
              <ul className="bullet-list compact" style={{ marginTop: "1rem" }}>
                {prototypeHighlights.map((item) => (
                  <li key={`note-${item.slug}`}>
                    <strong>{item.title}</strong> — {item.description}
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <div className="capability-head">
                <h2 className="section-title">Donor repos in play</h2>
                <span className="status-chip muted">live site imports</span>
              </div>
              <ul className="bullet-list compact">
                {DONOR_REPO_CARDS.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong> — {item.role}
                    <div className="status-banner secondary" style={{ marginTop: "0.75rem" }}>
                      {item.summary}
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel compact">
              <h2 className="section-title">Generated handoff preview</h2>
              <pre className="diagnostic-console builder-ai-console">{JSON.stringify(appLabPreview, null, 2)}</pre>
              <div className="status-banner secondary">
                {appLabDraft.savedAt ? `Saved ${new Date(appLabDraft.savedAt).toLocaleString()}.` : "Save the app plan to keep it in this browser."}
              </div>
            </article>
          </div>
        </section>
      )}
    </div>
  );
}
