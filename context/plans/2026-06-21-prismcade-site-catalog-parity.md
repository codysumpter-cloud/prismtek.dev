## Problem

The Prismcade website catalog does not yet reflect the native Prismcade launch set. Prismtek Dino Dash and Beat Em Up Buck are native macOS/iOS games, but the web catalog needs to acknowledge them without presenting missing web routes as playable.

## Smallest useful wedge

- Add native-only catalog entries for Prismtek Dino Dash and Beat Em Up Buck.
- Teach arcade cards to render native-only entries with a non-web action.
- Add the native Prismcade launch set to the current project data.
- Refresh Arcade Games copy so the site points users toward the native app without duplicating cards.

## Verification plan

- Run the site production build with `npm run build`.
- Confirm the PR readiness contract points at this plan.
- Confirm the companion native app PR carries the SpriteKit runtime implementation and receipts.

## Rollback plan

Revert the site catalog/card/current-project copy changes and this plan file. That returns the website to the previous web-only Prismcade catalog while leaving the native app PR independent.
