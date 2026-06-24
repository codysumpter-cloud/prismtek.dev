import gameCatalog from "../src/data/game-catalog.js";

export const topLevelSpaRoutes = [
  "arcade-games",
  "builder-studio",
  "pixel-studio",
  "mission-control-web",
  "community-center",
  "memory-wall",
  "buddy-webui",
  "hermes-webui",
  "prism-creatures",
  "my-account",
  "school-safe",
  "student-safety",
  "projects",
  "services",
  "downloads",
  "links",
  "contact-me",
  "build-log",
  "prism-agent",
  "pixel-arcade"
];

export function getStaticSpaRoutes() {
  return [
    ...topLevelSpaRoutes,
    ...gameCatalog.map((game) => `play/${game.slug}`)
  ];
}
