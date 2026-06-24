type HubCard = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  href: string;
  cta: string;
  thumb: 'avatar' | 'grove' | 'builder' | 'social' | 'arcade';
  tags: string[];
};

const characterCreatorHref = '/create/prismcade/character/index.html';
const worldBuilderHref = '/create/prismcade/world/index.html';
const prismGroveHref = '/games/prism-grove/index.html';

const sections: HubCard[] = [
  {
    id: 'avatar',
    eyebrow: 'Avatar',
    title: 'Character Creator',
    body: 'Open the Prismcade creator directly as a playable/static page. This avoids the old arcade router and keeps identity at the center of the platform.',
    href: characterCreatorHref,
    cta: 'Create Avatar',
    thumb: 'avatar',
    tags: ['64x64', 'Recipe JSON', 'PNG Export'],
  },
  {
    id: 'games',
    eyebrow: 'Games',
    title: 'Prismcade Game Shelf',
    body: 'A new in-hub game shelf with visual cards. Game cards link to direct playable pages, not the old Pixel Arcade catalog shell.',
    href: '#game-shelf',
    cta: 'Browse Games',
    thumb: 'arcade',
    tags: ['Cards', 'Thumbnails', 'Direct Play'],
  },
  {
    id: 'builder',
    eyebrow: 'Builder',
    title: 'World Builder',
    body: 'Full-screen creator route with tray swatches, build/play mode, avatar drop-in, zoom, stage canvas, and scene export.',
    href: worldBuilderHref,
    cta: 'Build World',
    thumb: 'builder',
    tags: ['Canvas', 'Build/Play', 'Scenes'],
  },
  {
    id: 'social',
    eyebrow: 'Social',
    title: 'Community Hub',
    body: 'The Prismcade social lane points back into the Prismtek community center until player profiles/posts are fully native.',
    href: '/community-center/',
    cta: 'Open Social',
    thumb: 'social',
    tags: ['Community', 'Profiles', 'Sharing'],
  },
];

const games: HubCard[] = [
  {
    id: 'prism-grove',
    eyebrow: 'Flagship Prototype',
    title: 'Prism Grove',
    body: 'Launches straight into the playable Prism Grove canvas page. No redirect back into the old arcade shelf.',
    href: prismGroveHref,
    cta: 'Play Prism Grove',
    thumb: 'grove',
    tags: ['Garden', 'Avatar-first', 'Direct Play'],
  },
  {
    id: 'world-builder-card',
    eyebrow: 'Creator Game',
    title: 'Build a World',
    body: 'The creator itself belongs on the shelf because Prismcade is about making playable worlds as much as playing games.',
    href: worldBuilderHref,
    cta: 'Open Builder',
    thumb: 'builder',
    tags: ['UGC', 'Tiles', 'Export'],
  },
  {
    id: 'avatar-station-card',
    eyebrow: 'Player Station',
    title: 'Avatar Studio',
    body: 'Avatar creation stays one click away from every game card so identity becomes the center of the platform loop.',
    href: characterCreatorHref,
    cta: 'Open Creator',
    thumb: 'avatar',
    tags: ['Identity', 'Sprites', 'Creator'],
  },
];

function Tags({ tags }: { tags: string[] }) {
  return <div className="prismcade-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div>;
}

function PixelThumb({ kind }: { kind: HubCard['thumb'] }) {
  return (
    <div className={`pixel-thumb pixel-thumb-${kind}`} aria-hidden="true">
      <i className="sun" />
      <i className="avatar" />
      <i className="tree one" />
      <i className="tree two" />
      <i className="tile a" />
      <i className="tile b" />
      <i className="tile c" />
      <i className="ui one" />
      <i className="ui two" />
    </div>
  );
}

function Card({ item, featured = false }: { item: HubCard; featured?: boolean }) {
  return (
    <article className={`prismcade-card ${featured ? 'featured' : ''}`} id={item.id}>
      <PixelThumb kind={item.thumb} />
      <p className="eyebrow">{item.eyebrow}</p>
      <h3>{item.title}</h3>
      <p>{item.body}</p>
      <Tags tags={item.tags} />
      <a className="prismcade-button primary" href={item.href}>{item.cta}</a>
    </article>
  );
}

export default function PrismcadeHub() {
  return (
    <div className="prismcade-hub" id="home">
      <style>{`
        @import url('/prismcade-theme.css');
        .prismcade-hub { max-width: 1320px; margin: 0 auto; padding: 28px 18px 56px; color: #f8fbff; }
        .prismcade-shell, .prismcade-card, .prismcade-nav { border: 1px solid rgba(255,255,255,.13); background: linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.025)); border-radius: 26px; box-shadow: 0 22px 70px rgba(0,0,0,.26), inset 0 1px 0 rgba(255,255,255,.08); }
        .prismcade-shell { display: grid; grid-template-columns: minmax(0,1.05fr) minmax(320px,.95fr); gap: 20px; padding: 26px; overflow: hidden; }
        .eyebrow { margin: 0 0 9px; color: #5ee7ff; font-size: 11px; font-weight: 950; letter-spacing: .18em; text-transform: uppercase; }
        .prismcade-title { margin: 0 0 16px; font-size: clamp(44px, 7vw, 82px); line-height: .86; letter-spacing: -.065em; }
        .prismcade-copy, .prismcade-card p { color: #ffffff; font-size: 15px; line-height: 1.55; }
        .prismcade-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
        .prismcade-button, .prismcade-nav a { display: inline-flex; align-items: center; justify-content: center; min-height: 42px; border-radius: 14px; border: 1px solid rgba(255,255,255,.16); color: #fff; background: rgba(255,255,255,.045); padding: 10px 14px; font-weight: 950; text-decoration: none; }
        .prismcade-button.primary { background: #5ee7ff; border-color: #5ee7ff; color: #fff; }
        .prismcade-button:hover, .prismcade-nav a:hover { border-color: #5ee7ff; color: #fff; }
        .prismcade-nav { position: sticky; top: 76px; z-index: 5; display: grid; grid-template-columns: repeat(5, minmax(0,1fr)); gap: 8px; padding: 9px; margin: 18px 0 24px; backdrop-filter: blur(16px); }
        .prismcade-nav a { min-height: 54px; flex-direction: column; gap: 2px; font-size: 13px; }
        .prismcade-nav small { color: #ffffff; font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
        .prismcade-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
        .prismcade-card { padding: 14px; display: flex; min-height: 390px; flex-direction: column; gap: 10px; }
        .prismcade-card.featured { border-color: rgba(124,255,155,.48); }
        .prismcade-card h3 { margin: 0; font-size: 24px; letter-spacing: -.02em; }
        .prismcade-card .prismcade-button { margin-top: auto; width: fit-content; }
        .prismcade-tags { display: flex; flex-wrap: wrap; gap: 7px; }
        .prismcade-tags span { border: 1px solid rgba(255,255,255,.13); border-radius: 999px; padding: 5px 9px; color: #fff; background: rgba(0,0,0,.2); font-size: 11px; font-weight: 800; }
        .pixel-thumb { position: relative; min-height: 172px; border-radius: 18px; overflow: hidden; border: 1px solid rgba(255,255,255,.12); background: #0a0f18; image-rendering: pixelated; }
        .pixel-thumb:before { content: ''; position: absolute; inset: 0; background: linear-gradient(#172033 0 52%, #263f2a 52% 100%); }
        .pixel-thumb .sun { position: absolute; width: 26px; height: 26px; right: 18px; top: 16px; background: #ffd166; box-shadow: 0 0 0 6px rgba(255,209,102,.12); }
        .pixel-thumb .avatar { position: absolute; width: 22px; height: 42px; left: 50%; bottom: 31px; transform: translateX(-50%); background: linear-gradient(#3b2418 0 18%, #e7ae78 18% 42%, #2bb7d8 42% 78%, #202838 78% 100%); box-shadow: -7px 12px 0 #e7ae78, 7px 12px 0 #e7ae78, 0 -6px 0 #111827; }
        .pixel-thumb .tree { position: absolute; width: 18px; height: 52px; bottom: 30px; background: linear-gradient(#2f6e34 0 44%, #5b3a22 44% 100%); }
        .pixel-thumb .tree.one { left: 18px; } .pixel-thumb .tree.two { right: 48px; transform: scale(.82); transform-origin: bottom; }
        .pixel-thumb .tile { position: absolute; width: 34px; height: 22px; bottom: 12px; background: #5a7d3f; box-shadow: inset 0 0 0 1px rgba(0,0,0,.22); }
        .pixel-thumb .tile.a { left: 18px; } .pixel-thumb .tile.b { left: 58px; background: #b79b6a; } .pixel-thumb .tile.c { right: 24px; background: #2a5fb0; }
        .pixel-thumb .ui { display: none; position: absolute; border: 1px solid rgba(94,231,255,.8); background: rgba(94,231,255,.1); }
        .pixel-thumb-builder .ui { display: block; } .pixel-thumb-builder .ui.one { left: 10px; top: 10px; width: 42px; height: 120px; } .pixel-thumb-builder .ui.two { right: 10px; top: 12px; width: 34px; height: 72px; }
        .pixel-thumb-social:after { content: ''; position: absolute; inset: 28px 36px auto auto; width: 72px; height: 58px; border-radius: 12px; background: rgba(94,231,255,.16); border: 1px solid rgba(94,231,255,.5); box-shadow: -46px 24px 0 rgba(124,255,155,.12); }
        .pixel-thumb-arcade:after { content: ''; position: absolute; left: 26px; right: 26px; bottom: 38px; height: 60px; border-radius: 9px 9px 4px 4px; background: #1f2638; border: 3px solid #303a56; box-shadow: inset 0 0 0 8px #090d14; }
        .prismcade-section { margin-top: 28px; }
        @media (max-width: 880px) { .prismcade-shell { grid-template-columns: 1fr; padding: 18px; } .prismcade-nav { position: static; grid-template-columns: repeat(2, minmax(0,1fr)); } }
      `}</style>

      <section className="prismcade-shell">
        <div>
          <p className="eyebrow">Prismcade Home</p>
          <h1 className="prismcade-title">The retro Roblox hub.</h1>
          <p className="prismcade-copy">
            This is the web shell for Prismcade: avatar creation, playable worlds, direct game cards,
            the world builder, and the social lane from one home page.
          </p>
          <div className="prismcade-actions">
            <a className="prismcade-button primary" href={characterCreatorHref}>Create Avatar</a>
            <a className="prismcade-button" href={worldBuilderHref}>Build World</a>
            <a className="prismcade-button" href="#game-shelf">Browse Games</a>
          </div>
        </div>
        <Card item={sections[2]} featured />
      </section>

      <nav className="prismcade-nav" aria-label="Prismcade sections">
        <a href="#home">Home<small>Hub</small></a>
        <a href={characterCreatorHref}>Avatar<small>Creator</small></a>
        <a href="#game-shelf">Games<small>Direct Play</small></a>
        <a href={worldBuilderHref}>Builder<small>Worlds</small></a>
        <a href="/community-center/">Social<small>Community</small></a>
      </nav>

      <section className="prismcade-grid" aria-label="Prismcade feature cards">
        {sections.map((item) => <Card item={item} key={item.id} />)}
      </section>

      <section className="prismcade-section" id="game-shelf">
        <p className="eyebrow">Games</p>
        <h2>Prismcade shelf</h2>
        <div className="prismcade-grid">
          {games.map((item, index) => <Card item={item} featured={index === 0} key={item.id} />)}
        </div>
      </section>
    </div>
  );
}
