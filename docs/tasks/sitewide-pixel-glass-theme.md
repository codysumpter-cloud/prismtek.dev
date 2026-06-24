# Sitewide Pixel Glass Theme

## Problem

The merged site pixel theme still uses brown buttons and opaque panels, which hides the animated background and makes the home page feel too heavy.

## Smallest useful wedge

Replace the brown button layer with a dark translucent pixel-glass style. Keep white text with a black outline, keep consistent header and Buddy button sizing, keep My Account visible, shrink footer text, and make panels translucent enough for the animated background to show through.

## Verification plan

Run npm run check, npm test, and npm run build. Manually check the home page and Prismcade page for translucent panels, non-brown buttons, visible background animation, white outlined text, same-size header buttons, and smaller footer text.

## Rollback plan

Revert this pull request to restore the previous pixel theme stylesheet.
