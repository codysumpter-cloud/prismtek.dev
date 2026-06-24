interface GameCard {
  id: string;
  title: string;
  description: string;
  tags: string[];
  playHref: string;
  creatorHref?: string;
}

const characterCreatorHref = '/create/prismcade/character/index.html';
const worldBuilderHref = '/world-builder.html';
const prismGroveHref = '/games/prism-grove/index.html';

const games: GameCard[] = [
  {
    id: 'prism-grove',
    title: 'Prism Grove',
    description: 'Character-creator-first garden prototype. Opens directly as a playable page instead of falling back into the old arcade.',
    tags: ['Flagship', 'Creator', 'Direct Play'],
    playHref: prismGroveHref,
    creatorHref: characterCreatorHref,
  },
  {
    id: 'world-builder',
    title: 'World Builder',
    description: 'Open the uploaded full-screen creator with stage, tray tabs, build/play mode, avatar drop-in, save/open, and inspector controls.',
    tags: ['Creator', 'Worlds', 'Direct Play'],
    playHref: worldBuilderHref,
    creatorHref: characterCreatorHref,
  },
  {
    id: 'avatar-studio',
    title: 'Avatar Studio',
    description: 'Build the Prismcade player identity first, then bring that avatar into games and worlds.',
    tags: ['Avatar', '64x64', 'Identity'],
    playHref: characterCreatorHref,
  },
];

const navItems = [
  { label: 'Home', href: '#home' },
  { label: 'Avatar', href: characterCreatorHref },
  { label: 'Games', href: '#games' },
  { label: 'Builder', href: worldBuilderHref },
  { label: 'Social', href: '/community-center/' },
];

export default function PrismcadeHub() {
  const flagship = games[0];

  return (
    <div className="prismcade-hub" id="home">
      <style>{`
        @import url('/prismcade-theme.css');
        .prismcade-hub { max-width: 1280px; margin: 0 auto; padding: 32px 20px 48px; color: #fff; }
        .prismcade-hero, .prismcade-card, .prismcade-tabs { border: 1px solid rgba(255,255,255,.12); background: linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.025)); border-radius: 24px; }
        .prismcade-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 22px; padding: 28px; align-items: stretch; }
        .prismcade-tabs { display: flex; gap: 8px; flex-wrap: wrap; padding: 10px; margin: 18px 0; position: sticky; top: 78px; z-index: 2; backdrop-filter: blur(14px); }
        .prismcade-tab, .prismcade-button { display: inline-flex; align-items: center; justify-content: center; min-height: 42px; border-radius: 14px; border: 1px solid rgba(255,255,255,.16); color: #fff; background: rgba(255,255,255,.045); padding: 10px 14px; font-weight: 900; text-decoration: none; }
        .prismcade-button.primary { background: #5ee7ff; border-color: #5ee7ff; color: #fff; }
        .prismcade-title { font-size: clamp(44px, 7vw, 76px); line-height: .88; letter-spacing: -.06em; margin: 0 0 14px; }
        .prismcade-copy { color: #fff; font-size: 16px; line-height: 1.55; }
        .prismcade-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
        .prismcade-card { padding: 20px; display: flex; min-height: 220px; flex-direction: column; gap: 12px; }
        .prismcade-card.featured { border-color: rgba(124,255,155,.5); }
        .prismcade-pill-row { display: flex; flex-wrap: wrap; gap: 8px; }
        .prismcade-pill { display: inline-flex; border: 1px solid rgba(255,255,255,.14); border-radius: 999px; padding: 5px 10px; color: #fff; font-size: 12px; background: rgba(0,0,0,.25); }
        .prismcade-pill.good { color: #fff; border-color: rgba(124,255,155,.4); }
        .prismcade-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: auto; }
        @media (max-width: 860px) { .prismcade-hero { grid-template-columns: 1fr; padding: 20px; } .prismcade-tabs { position: static; } }
      `}</style>

      <section className="prismcade-hero">
        <div>
          <div className="prismcade-pill good" style={{ marginBottom: 12 }}>PRISMTEK · PRISMCADE</div>
          <h1 className="prismcade-title">Play, create, build, share.</h1>
          <p className="prismcade-copy">
            Prismcade now starts from one home hub. Every game card routes directly to a playable page,
            while the builder opens the uploaded full-screen creator instead of the old arcade catalog.
          </p>
          <div className="prismcade-actions" style={{ marginTop: 22 }}>
            <a className="prismcade-button primary" href={characterCreatorHref}>Create Avatar</a>
            <a className="prismcade-button" href={prismGroveHref}>Play Prism Grove</a>
            <a className="prismcade-button" href={worldBuilderHref}>Build World</a>
          </div>
        </div>

        <article className="prismcade-card featured">
          <div className="prismcade-pill-row">
            <span className="prismcade-pill good">Flagship</span>
            <span className="prismcade-pill">Direct Play</span>
          </div>
          <h2>{flagship.title}</h2>
          <p className="prismcade-copy">{flagship.description}</p>
          <div className="prismcade-actions">
            <a className="prismcade-button primary" href={flagship.playHref}>Play Prism Grove</a>
            <a className="prismcade-button" href={flagship.creatorHref}>Edit Avatar</a>
          </div>
        </article>
      </section>

      <nav className="prismcade-tabs" aria-label="Prismcade sections">
        {navItems.map((item) => (
          <a className="prismcade-tab" href={item.href} key={item.label}>{item.label}</a>
        ))}
      </nav>

      <section id="games">
        <h2>Games</h2>
        <div className="prismcade-grid">
          {games.map((game) => (
            <article className={`prismcade-card${game.id === 'prism-grove' ? ' featured' : ''}`} key={game.id}>
              <div className="prismcade-pill-row">
                {game.tags.map((tag) => <span className="prismcade-pill" key={tag}>{tag}</span>)}
              </div>
              <h3>{game.title}</h3>
              <p className="prismcade-copy">{game.description}</p>
              <div className="prismcade-actions">
                <a className="prismcade-button primary" href={game.playHref}>Open</a>
                {game.creatorHref ? <a className="prismcade-button" href={game.creatorHref}>Creator</a> : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
