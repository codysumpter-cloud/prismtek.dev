# Sitewide Pixel Theme Final

## Problem

The first site cleanup merged before the final CSS pass was included on main, so some pages could still show dark text, uneven header button sizes, and incomplete pixel styling.

## Smallest useful wedge

Add a final override stylesheet loaded after the existing site overrides. Force public site text to white with a black pixel outline, normalize header and Buddy button sizing, keep My Account visible, shrink footer text, and apply pixel panel and button styling.

## Verification plan

Run npm run check, npm test, and npm run build. Then manually open the home page and Prismcade hub to verify white outlined text, consistent header buttons, visible My Account, correctly sized Buddy tab, smaller footer text, and pixel panels/buttons.

## Rollback plan

Revert this pull request to remove the final override stylesheet and restore the previous site UI override behavior.
