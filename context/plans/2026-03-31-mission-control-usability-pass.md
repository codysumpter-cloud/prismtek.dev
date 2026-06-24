# Mission Control usability pass

## Problem

Mission Control needs a clearer control-plane UI with glanceable status, attention items, recent activity, and provenance-backed operator panels.

## Smallest useful wedge

Add a dashboard-only usability pass on top of the current council-backed Mission Control page.

## Verification plan

- run `npm run check`
- run `npm run build`
- verify the updated Mission Control dashboard renders

## Rollback plan

Revert the Mission Control usability PR.
