interface GameCard {
  id: string;
  title: string;
  description: string;
  tags: string[];
  playHref: string;
  creatorHref?: string;
}

const games: GameCard[] = [
  {
    id: 'prism-grove',
    title: 'Prism Grove',
    description: 'Character-creator-first garden prototype. Create an avatar, plant crops, harvest, and keep local progress in the browser.',
    tags: ['Flagship', 'Creator', 'Garden'],
    playHref: '/games/prism-grove/',
    creatorHref: '/create/prismcade/character/',
  },
  {
    id: 'flappy-pixel',
    title: 'Flappy Pixel',
    description: 'One-button reflex score chaser with touch and keyboard ready arcade pacing.',
    tags: ['Quick Play', 'One-button'],
    playHref: '/memory-wall-react/pixel-games/flappy-pixel/',
  },
  {
    id: 'pixel-catalog',
    title: 'Pixel Arcade Catalog',
    description: 'The existing browser pixel game shelf stays reachable while Prismcade grows into the shared app hub.',
    tags: ['Catalog', 'Browser'],
    playHref: '/memory-wall-react/pixel-games/',
  },
];

const navItems = [
  { label: 'Home', href: '#home' },
  { label: 'Avatar', href: '/create/prismcade/character/' },
  { label: 'Games', href: '#games' },
  { label: 'Builder', href: '/create/prismcade/world/' },
  { label: 'Social', href: '/community-center/' },
];

export default function PrismcadeHub() {
  const flagship = games[0];

  return (
    <div className="prismcade-hub" id="home">
      <style>{`
        .prismcade-hub { max-width: 1280px; margin: 0 auto; padding: 32px 20px 48px; color: #f8fbff; }
        .prismcade-hero, .prismcade-card, .prismcade-tabs { border: 1px solid rgba(255,255,255,.12); background: linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.025)); border-radius: 24px; }
        .prismcade-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 22px; padding: 28px; align-items: stretch; }
        .prismcade-tabs { display: flex; gap: 8px; flex-wrap: wrap; padding: 10px; margin: 18px 0; position: sticky; top: 78px; z-index: 2; backdrop-filter: blur(14px); }
        .prismcade-tab, .prismcade-button { display: inline-flex; align-items: center; justify-content: center; min-height: 42px; border-radius: 14px; border: 1px solid rgba(255,255,255,.16); color: #f8fbff; background: rgba(255,255,255,.045); padding: 10px 14px; font-weight: 900; text-decoration: none; }
        .prismcade-button.primary { background: #5ee7ff; border-color: #5ee7ff; color: #071016; }
        .prismcade-title { font-size: clamp(44px, 7vw, 76px); line-height: .88; letter-spacing: -.06em; margin: 0 0 14px; }
        .prismcade-copy { color: #9aa8c3; font-size: 16px; line-height: 1.55; }
        .prismcade-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
        .prismcade-card { padding: 20px; display: flex; min-height: 220px; flex-direction: column; gap: 12px; }
        .prismcade-card.featured { border-color: rgba(124,255,155,.5); }
        .prismcade-pill-row { display: flex; flex-wrap: wrap; gap: 8px; }
        .prismcade-pill { display: inline-flex; border: 1px solid rgba(255,255,255,.14); border-radius: 999px; padding: 5px 10px; color: #9aa8c3; font-size: 12px; background: rgba(0,0,0,.25); }
        .prismcade-pill.good { color: #7cff9b; border-color: rgba(124,255,155,.4); }
        .prismcade-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: auto; }
        @media (max-width: 860px) { .prismcade-hero { grid-template-columns: 1fr; padding: 20px; } .prismcade-tabs { position: static; } }
      `}</style>

      <section className="prismcade-hero">
        <div>
          <div className="prismcade-pill good" style={{ marginBottom: 12 }}>PRISMTEK · PRISMCADE</div>
          <h1 className="prismcade-title">Play, create, build, share.</h1>
          <p className="prismcade-copy">
            Prismcade now starts from one home hub. Players can make an avatar, launch games,
            open the world builder, and jump to the social hub without leaving the Prismcade flow.
          </p>
          <div className="prismcade-actions" style={{ marginTop: 22 }}>
            <a className="prismcade-button primary" href="/create/prismcade/character/">Create Avatar</a>
            <a className="prismcade-button" href="/games/prism-grove/">Play Prism Grove</a>
            <a className="prismcade-button" href="/create/prismcade/world/">Build World</a>
          </div>
        </div>

        <article className="prismcade-card featured">
          <div className="prismcade-pill-row">
            <span className="prismcade-pill good">Flagship</span>
            <span className="prismcade-pill">Creator-first</span>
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
                <a className="prismcade-button primary" href={game.playHref}>Play</a>
                {game.creatorHref ? <a className="prismcade-button" href={game.creatorHref}>Creator</a> : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
