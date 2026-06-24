# Council spawn pass

## Problem

Mission Control still hardcodes an 8-member council while the council API fallback exposes too few members. That prevents the dashboard from showing the full council and blocks a truthful spawn model.

## Smallest useful wedge

- expand the site council model to 12 seats
- assign explicit jobs, departments, authority, and spawn profiles
- keep host impact low by default
- expand the council registry fixture to 12 members plus worker metadata
- surface spawnability and throughput posture in Mission Control

## Verification plan

- run `npm run check`
- run `npm run build`
- verify Mission Control can represent 12 council seats
- verify `/api/council-registry` returns 12 members in fallback mode
- verify the PR body includes the required task contract

## Rollback plan

Revert the council spawn pass PR.
