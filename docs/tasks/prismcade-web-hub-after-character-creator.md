# Prismcade Web Hub After Character Creator

## Problem

The character creator route is now in main, but the Prismcade tab still needs to become the home hub for avatar, games, builder, and social navigation.

## Smallest useful wedge

Route the existing Prismcade games page to a shared hub component, add a playable Prism Grove web route, and add a small world builder route. Use the merged character creator route from main instead of duplicating it.

## Verification plan

Run npm run check, npm test, and npm run build. Then open the hub and click the Home, Avatar, Games, Builder, and Social navigation links.

## Rollback plan

Revert this pull request to restore the previous Prismcade tab and remove the hub, Prism Grove, and world builder prototype pages.
