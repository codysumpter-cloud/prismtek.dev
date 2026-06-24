import siteBuilderDefaultJson from "./data/site-builder-default.json";

export const SITE_BUILDER_API_PATH = "/wp-json/prismtek/v1/site-builder";

export type SiteBuilderApiPayload = {
  ok: boolean;
  playerKey: string;
  draft: Partial<SiteBuilderDraft>;
  updatedAt: string | null;
};

export type SiteBuilderDraft = {
  hero: {
    eyebrow: string;
    title: string;
    description: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
    ghostLabel: string;
    ghostHref: string;
  };
  background: {
    zoomDurationSeconds: number;
    zoomScale: number;
    overlayOpacity: number;
    hazeOpacity: number;
    hueRotate: number;
    saturation: number;
  };
  contact: {
    ownerEmail: string;
    bmoEmail: string;
    cta: string;
  };
  sections: {
    featuredGamesTitle: string;
    featuredGamesBody: string;
    missionControlTitle: string;
    missionControlBody: string;
  };
};

const defaultDraft = siteBuilderDefaultJson as SiteBuilderDraft;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function getDefaultSiteBuilderDraft(): SiteBuilderDraft {
  return structuredClone(defaultDraft);
}

export function normalizeSiteBuilderDraft(value: unknown): SiteBuilderDraft {
  const draft = value && typeof value === "object" ? (value as Partial<SiteBuilderDraft>) : {};
  return {
    hero: {
      eyebrow: typeof draft.hero?.eyebrow === "string" ? draft.hero.eyebrow : defaultDraft.hero.eyebrow,
      title: typeof draft.hero?.title === "string" ? draft.hero.title : defaultDraft.hero.title,
      description:
        typeof draft.hero?.description === "string" ? draft.hero.description : defaultDraft.hero.description,
      primaryLabel:
        typeof draft.hero?.primaryLabel === "string" ? draft.hero.primaryLabel : defaultDraft.hero.primaryLabel,
      primaryHref: typeof draft.hero?.primaryHref === "string" ? draft.hero.primaryHref : defaultDraft.hero.primaryHref,
      secondaryLabel:
        typeof draft.hero?.secondaryLabel === "string"
          ? draft.hero.secondaryLabel
          : defaultDraft.hero.secondaryLabel,
      secondaryHref:
        typeof draft.hero?.secondaryHref === "string" ? draft.hero.secondaryHref : defaultDraft.hero.secondaryHref,
      ghostLabel: typeof draft.hero?.ghostLabel === "string" ? draft.hero.ghostLabel : defaultDraft.hero.ghostLabel,
      ghostHref: typeof draft.hero?.ghostHref === "string" ? draft.hero.ghostHref : defaultDraft.hero.ghostHref
    },
    background: {
      zoomDurationSeconds: clamp(Number(draft.background?.zoomDurationSeconds || defaultDraft.background.zoomDurationSeconds), 18, 80),
      zoomScale: clamp(Number(draft.background?.zoomScale || defaultDraft.background.zoomScale), 1.02, 1.4),
      overlayOpacity: clamp(Number(draft.background?.overlayOpacity || defaultDraft.background.overlayOpacity), 0.18, 0.9),
      hazeOpacity: clamp(Number(draft.background?.hazeOpacity || defaultDraft.background.hazeOpacity), 0.08, 0.8),
      hueRotate: clamp(Number(draft.background?.hueRotate || defaultDraft.background.hueRotate), -40, 40),
      saturation: clamp(Number(draft.background?.saturation || defaultDraft.background.saturation), 0.5, 1.4)
    },
    contact: {
      ownerEmail:
        typeof draft.contact?.ownerEmail === "string" ? draft.contact.ownerEmail : defaultDraft.contact.ownerEmail,
      bmoEmail: typeof draft.contact?.bmoEmail === "string" ? draft.contact.bmoEmail : defaultDraft.contact.bmoEmail,
      cta: typeof draft.contact?.cta === "string" ? draft.contact.cta : defaultDraft.contact.cta
    },
    sections: {
      featuredGamesTitle:
        typeof draft.sections?.featuredGamesTitle === "string"
          ? draft.sections.featuredGamesTitle
          : defaultDraft.sections.featuredGamesTitle,
      featuredGamesBody:
        typeof draft.sections?.featuredGamesBody === "string"
          ? draft.sections.featuredGamesBody
          : defaultDraft.sections.featuredGamesBody,
      missionControlTitle:
        typeof draft.sections?.missionControlTitle === "string"
          ? draft.sections.missionControlTitle
          : defaultDraft.sections.missionControlTitle,
      missionControlBody:
        typeof draft.sections?.missionControlBody === "string"
          ? draft.sections.missionControlBody
          : defaultDraft.sections.missionControlBody
    }
  };
}

export function createSiteBuilderCssVars(draft: SiteBuilderDraft) {
  return {
    "--builder-zoom-duration": `${draft.background.zoomDurationSeconds}s`,
    "--builder-zoom-scale": String(draft.background.zoomScale),
    "--builder-overlay-opacity": String(draft.background.overlayOpacity),
    "--builder-haze-opacity": String(draft.background.hazeOpacity),
    "--builder-hue-rotate": `${draft.background.hueRotate}deg`,
    "--builder-saturation": String(draft.background.saturation)
  } satisfies Record<string, string>;
}
