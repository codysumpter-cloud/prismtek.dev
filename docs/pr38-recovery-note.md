PR 38 recovery note.

The stale conflicting provenance branch was reset onto current main.
A clean provenance implementation should return in a fresh follow-up PR.

Do not restore the old stash blindly.
Ignore stale overwrites of:
- src/MissionControlPage.tsx
- src/liveShared.tsx
