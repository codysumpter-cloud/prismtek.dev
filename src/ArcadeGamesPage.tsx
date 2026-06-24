import PrismcadeHub from './PrismcadeHub';

/**
 * Compatibility wrapper for the existing /prismcade-games route.
 * The Prismcade tab now renders the shared hub shell directly.
 */
export function ArcadeGamesPage() {
  return <PrismcadeHub />;
}

export default ArcadeGamesPage;
