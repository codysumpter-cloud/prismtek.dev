# Prismtek Site Page Audit — 2026-06-15

This audit covers the public Prismtek React routes and the active current-project revamp branch. The goal is to keep the existing visual language while updating the information architecture, copy, and layout around what Prismtek is actually building now.

## Executive decision

Do not replace the existing `App.tsx` route shell with a smaller revamp shell. The existing app already preserves important routes and behaviors, including `/student-safety`, `/prism-creatures`, `/build-log`, `/pixel-arcade`, and `/play/:slug`. The revamp should be folded into that shell so current-project content improves the site without breaking route coverage.

## Route-by-route findings

| Route | Current strength | Needed improvement |
| --- | --- | --- |
| `/` | Strong Prismtek visual shell, Builder Studio draft support, Pixel Studio/Arcade/BMO entry points. | Update hero and cards around Buddy Chat, Prismtek Apps, current games, and project status receipts. |
| `/projects` | Dedicated page exists, but content is too generic for current work. | Make it the canonical current-project dashboard: Buddy Chat, Pixel Studio, Prismtek Apps, Pixel Fruit Arena, TamerNet, Spin Street Showdown, Wildlands, BeMore, BUAP, Vegapunk Brain, PrismDS/RGDS. |
| `/prism-agent` | Real chat implementation with public/full lanes, runtime status, starter prompts, companion deck, provider ladder, creature roster, and world-system concepts. | Reframe publicly as Buddy Chat while keeping BMO as the visible companion voice inside the route. |
| `/pixel-studio` | Feature-rich editor with brush/eraser/fill/eyedropper/magic wand/lasso, GIF import, PNG/sheet/GIF export, AI helper, undo/redo, animation preview, JSON backup, Memory Wall publishing. | Top copy should list the actual workflow: import → edit frames → export → publish. |
| `/arcade-games` | Strong live/preserved cabinet layout with leaderboards, recent activity, hall-of-fame, account CTA, and preserved runtime support. | Add a Prismtek Apps lane so site arcade games and monorepo games are both visible without blurring their status. |
| `/play/:slug` | Good native/preserved runtime split, fullscreen/reload support, score submission and local retry copy. | Add clearer game-level platform/status receipts when monorepo games are represented. |
| `/community-center` | Real lobby, score, Memory Wall, and refresh behavior. | Make copy warmer and less implementation-heavy; point people to Buddy for help choosing what to play/build. |
| `/memory-wall` | Clear live gallery with Pixel Studio upload path and delete-rights honesty. | Add stronger empty-state examples and showcase framing. |
| `/my-account` | Real account/auth/provider/admin flow. | Split public member copy from operator/admin upgrade copy so visitors are not overloaded. |
| `/downloads` | Good install-surface model. | Reorder around Prismtek Apps and current games; treat old runtime names as legacy/context instead of primary public brand. |
| `/services` | Honest consulting/product lane. | Tie examples to proven Prismtek work: games, Buddy workflows, React/Cloudflare, Pixel Studio, packaging/readiness. |
| `/contact-me` | Real form and runtime mail status. | Rename BMO contact path to Buddy/BMO and add clearer intake categories. |
| `/school-safe` | Strong Chromebook/browser-safe catalog and filter UX. | Add policy-vs-site clarity and route users to Buddy/contact for parent or teacher questions. |
| `/student-safety` | Exists as generic route content. | Expand into real family/student guidance: age guidance, uploads/chat/community, privacy, managed-device policy. |
| `/prism-creatures` | Honest placeholder. | Either turn it into Buddy creature/companion showcase or keep it as future anchor. Do not drop the route. |
| `/build-log` | Exists as generic route content. | Make it a dated update log with shipped features, source/PR links, and current status notes. |
| `/builder-studio` | Powerful builder/app-lab/operator surface. | Keep no public overclaiming. Clarify modes: edit website copy, plan an app, inspect operator data. |
| `/mission-control-web` | Strong operator-only dashboard with council agents, diagnostics, continuity, schedules, approvals, and budgets. | Keep admin-gated/noindex and reference it elsewhere only as operator-only. |
| `/pixel-arcade` | Useful alias into game routing. | Preserve it in all revamp work. |

## Implementation checklist

- Preserve existing `App.tsx` routes and Builder Studio draft loading.
- Render Buddy Chat through the existing route map instead of replacing the app shell.
- Update nav label from BMO to Buddy Chat.
- Use current project data for home/project cards.
- Update Projects, Downloads, Services, Contact, and generic route content with current-state language.
- Add consistent status labels: Live, Playable, Source-backed, Package pending, Migration pending, Operator-only.
- Keep release/download claims conservative until artifacts exist.
- Run `npm run check`, `npm test`, and `npm run build` before marking the PR ready.
