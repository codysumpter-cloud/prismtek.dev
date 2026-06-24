# React Vite Buddy Site Cleanup

## Problem

The site is Vite/React at the main shell level, but the public UI still had drift around site-wide pixel typography, footer scale, header access, and assistant navigation wording.

## Smallest useful wedge

Add a React/Vite audit, apply the pixel font treatment across the public site at a smaller readable scale, keep the header user entry visible, shrink footer text, and rename the public assistant nav tab to Buddy through the site override layer.

## Verification plan

Run npm run check, npm test, and npm run build. Then manually open the home page and Prismcade hub to verify the site-wide pixel font, clean header buttons, visible header user entry, Buddy nav label, and smaller footer text.

## Rollback plan

Revert this pull request to restore the previous header/navigation and typography behavior.
