# Prismcade Web Hub Parity

## Problem

The Prismcade tab still needs a stable public web hub page that survives the recent pixel-theme cleanup and gives Prismcade a direct browser entry point alongside the React route.

## Smallest useful wedge

Keep the already-merged React Prismcade hub, character creator, world creator, and pixel-theme work from `main`, then add the missing static `/prismcade/` public hub page plus this task contract file. This avoids reintroducing stale conflicted copies of files already resolved on `main`.

## Verification plan

Run the TypeScript check, site tests, runtime doctor, production build, docs build, and task-readiness workflow. Then open `/prismcade/`, `/prismcade-games/`, `/create/prismcade/character/`, `/create/prismcade/world/`, and `/games/prism-grove/` to confirm the hub links still route correctly.

## Rollback plan

Revert this pull request. The remaining delta is isolated to the static Prismcade hub page and this task contract document, while the already-merged main branch Prismcade and pixel-theme fixes stay untouched.

Task contract is declared in the pull request body.
