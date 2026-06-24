## Problem

Mission Control buried OpenClaw status below the fold, mixed systems detail into the command view, and treated attention/diagnostics as passive readouts.

## Smallest useful wedge

Make Mission Control incident-first, separate systems into their own tab, and turn attention/diagnostics into operator-facing surfaces without changing existing fetch paths.

## Verification plan

Run repo checks, verify the PR preview builds, and confirm Mission Control shows OpenClaw above the fold with the new tab structure and upgraded diagnostic console.

## Rollback plan

Revert PR 51 to restore the prior Mission Control layout and behavior.
