import { useEffect, useState } from "react";
import {
  contactLanes as defaultContactLanes,
  navItems as defaultNavItems,
  projectShowcase as defaultProjectShowcase,
  proofHighlights as defaultProofHighlights,
  routeContent as defaultRouteContent,
  serviceOfferings as defaultServiceOfferings,
  type Action,
  type ContactLane,
  type Highlight,
  type ProfessionalCard,
  type RouteContent
} from "./siteData";

export const WEBSITE_CONTENT_LOCAL_KEY = "prismtek-builder-studio-website-content-v1";
export const WEBSITE_CONTENT_UPDATED_EVENT = "prismtek:website-content-updated";
export const WEBSITE_CONTENT_API_PATH = "/wp-json/prismtek/v1/website-content";

export type WebsiteNavItem = {
  label: string;
  href: string;
};

export type WebsiteContentDraft = {
  updatedAt: string | null;
  navItems: WebsiteNavItem[];
  proofHighlights: Highlight[];
  projectShowcase: ProfessionalCard[];
  serviceOfferings: ProfessionalCard[];
  contactLanes: ContactLane[];
  routeContent: Record<string, RouteContent>;
};

export type WebsiteContentApiPayload = {
  ok?: boolean;
  editable?: boolean;
  updatedAt?: string | null;
  content?: Partial<WebsiteContentDraft>;
  draft?: Partial<WebsiteContentDraft>;
};

const defaultDraft: WebsiteContentDraft = {
  updatedAt: null,
  navItems: defaultNavItems.map((item) => ({ ...item })),
  proofHighlights: structuredClone(defaultProofHighlights),
  projectShowcase: structuredClone(defaultProjectShowcase),
  serviceOfferings: structuredClone(defaultServiceOfferings),
  contactLanes: structuredClone(defaultContactLanes),
  routeContent: structuredClone(defaultRouteContent)
};

function splitLines(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const next = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
  return next.length > 0 ? next : fallback;
}

function normalizeAction(value: unknown, fallback: Action): Action {
  const action = value && typeof value === "object" ? (value as Partial<Action>) : {};
  return {
    label: typeof action.label === "string" ? action.label : fallback.label,
    href: typeof action.href === "string" ? action.href : fallback.href,
    variant:
      action.variant === "primary" || action.variant === "secondary" || action.variant === "ghost"
        ? action.variant
        : fallback.variant
  };
}

function normalizeHighlight(value: unknown, fallback: Highlight): Highlight {
  const item = value && typeof value === "object" ? (value as Partial<Highlight>) : {};
  return {
    title: typeof item.title === "string" ? item.title : fallback.title,
    body: typeof item.body === "string" ? item.body : fallback.body
  };
}

function normalizeProfessionalCard(value: unknown, fallback: ProfessionalCard): ProfessionalCard {
  const item = value && typeof value === "object" ? (value as Partial<ProfessionalCard>) : {};
  return {
    eyebrow: typeof item.eyebrow === "string" ? item.eyebrow : fallback.eyebrow,
    title: typeof item.title === "string" ? item.title : fallback.title,
    body: typeof item.body === "string" ? item.body : fallback.body,
    bullets: splitLines(item.bullets, fallback.bullets),
    primaryLabel: typeof item.primaryLabel === "string" ? item.primaryLabel : fallback.primaryLabel,
    primaryHref: typeof item.primaryHref === "string" ? item.primaryHref : fallback.primaryHref,
    secondaryLabel: typeof item.secondaryLabel === "string" ? item.secondaryLabel : fallback.secondaryLabel,
    secondaryHref: typeof item.secondaryHref === "string" ? item.secondaryHref : fallback.secondaryHref
  };
}

function normalizeContactLane(value: unknown, fallback: ContactLane): ContactLane {
  const item = value && typeof value === "object" ? (value as Partial<ContactLane>) : {};
  return {
    title: typeof item.title === "string" ? item.title : fallback.title,
    body: typeof item.body === "string" ? item.body : fallback.body,
    href: typeof item.href === "string" ? item.href : fallback.href,
    label: typeof item.label === "string" ? item.label : fallback.label,
    meta: typeof item.meta === "string" ? item.meta : fallback.meta
  };
}

function normalizeRouteSection(value: unknown, fallback: RouteContent["sections"][number]) {
  const section = value && typeof value === "object" ? (value as Partial<RouteContent["sections"][number]>) : {};
  return {
    title: typeof section.title === "string" ? section.title : fallback.title,
    body: splitLines(section.body, fallback.body),
    bullets: Array.isArray(section.bullets)
      ? section.bullets
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
      : fallback.bullets
  };
}

function normalizeRouteContent(value: unknown, fallback: RouteContent): RouteContent {
  const route = value && typeof value === "object" ? (value as Partial<RouteContent>) : {};
  return {
    eyebrow: typeof route.eyebrow === "string" ? route.eyebrow : fallback.eyebrow,
    title: typeof route.title === "string" ? route.title : fallback.title,
    description: typeof route.description === "string" ? route.description : fallback.description,
    actions: Array.isArray(route.actions)
      ? route.actions.map((item, index) =>
          normalizeAction(item, fallback.actions[index] || fallback.actions[fallback.actions.length - 1])
        )
      : fallback.actions,
    highlights: Array.isArray(route.highlights)
      ? route.highlights.map((item, index) =>
          normalizeHighlight(item, fallback.highlights[index] || fallback.highlights[fallback.highlights.length - 1])
        )
      : fallback.highlights,
    sections: Array.isArray(route.sections)
      ? route.sections.map((item, index) =>
          normalizeRouteSection(item, fallback.sections[index] || fallback.sections[fallback.sections.length - 1])
        )
      : fallback.sections
  };
}

function extractDraftCandidate(value: unknown): Partial<WebsiteContentDraft> | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const payload = value as WebsiteContentApiPayload & Partial<WebsiteContentDraft>;
  if (payload.content && typeof payload.content === "object") {
    return payload.content;
  }
  if (payload.draft && typeof payload.draft === "object") {
    return payload.draft;
  }
  if (Array.isArray(payload.navItems) || Array.isArray(payload.proofHighlights) || typeof payload.routeContent === "object") {
    return payload;
  }

  return null;
}

export function normalizeWebsiteHref(href: string) {
  return href.endsWith("/") && href !== "/" ? href.slice(0, -1) : href;
}

export function getDefaultWebsiteContentDraft(): WebsiteContentDraft {
  return structuredClone(defaultDraft);
}

export function normalizeWebsiteContentDraft(value: unknown): WebsiteContentDraft {
  const draft = value && typeof value === "object" ? (value as Partial<WebsiteContentDraft>) : {};
  return {
    updatedAt: typeof draft.updatedAt === "string" ? draft.updatedAt : null,
    navItems: Array.isArray(draft.navItems)
      ? draft.navItems.map((item, index) => {
          const fallback = defaultDraft.navItems[index] || defaultDraft.navItems[defaultDraft.navItems.length - 1];
          const next = item && typeof item === "object" ? (item as Partial<WebsiteNavItem>) : {};
          return {
            label: typeof next.label === "string" ? next.label : fallback.label,
            href: typeof next.href === "string" ? next.href : fallback.href
          };
        })
      : defaultDraft.navItems,
    proofHighlights: Array.isArray(draft.proofHighlights)
      ? draft.proofHighlights.map((item, index) =>
          normalizeHighlight(
            item,
            defaultDraft.proofHighlights[index] || defaultDraft.prood¨Ingts.length - 1]
          )
        )
      : defaultDraft.proofHighlights,
    projectShowcase: Array.isArray(draft.projectShowcase)
      ? draft.projectShowcase.map((item, index) =>
          normalizeProfessionalCard(
            item,
            defaultDraft.projectShowcase[index] || defaultDraft.projectShowcase[defaultDraft.projectShowcase.length - 1]
          )
        )
      : defaultDraft.projectShowcase,
    serviceOfferings: Array.isArray(draft.serviceOfferings)
      ? draft.serviceOfferings.map((item, index) =>
          normalizeProfessionalCard(
            item,
            defaultDraft.serviceOfferings[index] || defaultDraft.serviceOfferings[defaultDraft.serviceOfferings.length - 1]
          )
        )
      : defaultDraft.serviceOfferings,
    contactLanes: Array.isArray(draft.contactLanes)
      ? draft.contactLanes.map((item, index) =>
          normalizeContactLane(
            item,
            defaultDraft.contactLanes[index] || defaultDraft.contactLanes[defaultDraft.contactLanes.length - 1]
          )
        )
      : defaultDraft.contactLanes,
    routeContent: Object.fromEntries(
      Object.entries(defaultDraft.routeContent).map(([routeKey, fallback]) => [
        routeKey,
        normalizeRouteContent(draft.routeContent?.[routeKey], fallback)
      ])
    )
  };
}

export function loadLocalWebsiteContentDraft(): WebsiteContentDraft {
  if (typeof window === "undefined") {
    return getDefaultWebsiteContentDraft();
  }

  try {
    const raw = window.localStorage.getItem(WEBSITE_CONTENT_LOCAL_KEY);
    if (!raw) {
      return getDefaultWebsiteContentDraft();
    }

    return normalizeWebsiteContentDraft(JSON.parse(raw));
  } catch {
    return getDefaultWebsiteContentDraft();
  }
}

export function saveLocalWebsiteContentDraft(draft: WebsiteContentDraft) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(WEBSITE_CONTENT_LOCAL_KEY, JSON.stringify(draft));
  window.dispatchEvent(new CustomEvent(WEBSITE_CONTENT_UPDATED_EVENT));
}

export async function loadWebsiteContentFromApi(): Promise<WebsiteContentDraft | null> {
  if (typeof fetch === "undefined") {
    return null;
  }

  try {
    const response = await fetch(WEBSITE_CONTENT_API_PATH, {
      headers: {
        accept: "application/json"
      }
    });
    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as WebsiteContentApiPayload | Partial<WebsiteContentDraft>;
    const draftCandidate = extractDraftCandidate(payload);
    if (!draftCandidate) {
      return null;
    }

    return normalizeWebsiteContentDraft({
      ...draftCandidate,
      updatedAt:
        typeof (payload as WebsiteContentApiPayload).updatedAt === "string"
          ? (payload as WebsiteContentApiPayload).updatedAt
          : draftCandidate.updatedAt
    });
  } catch {
    return null;
  }
}

export async function saveWebsiteContentToApi(draft: WebsiteContentDraft): Promise<WebsiteContentDraft> {
  if (typeof fetch === "undefined") {
    throw new Error("Website content API is not available in this environment.");
  }

  const response = await fetch(WEBSITE_CONTENT_API_PATH, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      content: draft
    })
  });

  if (!response.ok) {
    throw new Error(`Website content save failed with HTTP ${response.status}`);
  }

  const payload = (await response.json()) as WebsiteContentApiPayload | Partial<WebsiteContentDraft>;
  const draftCandidate = extractDraftCandidate(payload);
  return normalizeWebsiteContentDraft({
    ...(draftCandidate || draft),
    updatedAt:
      typeof (payload as WebsiteContentApiPayload).updatedAt === "string"
        ? (payload as WebsiteContentApiPayload).updatedAt
        : draft.updatedAt
  });
}

export function useWebsiteContent() {
  const [draft, setDraft] = useState<WebsiteContentDraft>(() => loadLocalWebsiteContentDraft());

  useEffect(() => {
    function refresh() {
      setDraft(loadLocalWebsiteContentDraft());
    }

    window.addEventListener("storage", refresh);
    window.addEventListener(WEBSITE_CONTENT_UPDATED_EVENT, refresh);

    void (async () => {
      const remoteDraft = await loadWebsiteContentFromApi();
      if (!remoteDraft) {
        return;
      }

      setDraft(remoteDraft);
      saveLocalWebsiteContentDraft(remoteDraft);
    })();

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(WEBSITE_CONTENT_UPDATED_EVENT, refresh);
    };
  }, []);

  return draft;
}
