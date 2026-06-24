export type CabinetGuide = {
  objective: string;
  startPrompt: string;
  masteryPrompt: string;
  leaderboardPrompt: string;
};

const gameGuides: Record<string, CabinetGuide> = {
  "boss-lab": {
    objective: "Survive pattern waves, keep your lives intact, and push phase score as high as possible.",
    startPrompt: "Tap the cabinet, move with arrows or WASD, and use the virtual pad on touch screens if you need it.",
    masteryPrompt: "Great runs come from reading wave gaps early instead of panic-dodging late.",
    leaderboardPrompt: "The wall tracks your lab score, so staying alive cleanly matters more than reckless phase skips."
  },
  "byteblade-survivor": {
    objective: "Outlast the swarm, keep pressure low, and turn every clean clear into survival score.",
    startPrompt: "Move as soon as the cabinet loads and keep kiting; touch and controller helpers are available from the shared dock.",
    masteryPrompt: "Circle pressure, cut back through weak enemy clusters, and avoid backing into corners.",
    leaderboardPrompt: "The board rewards sustained survival score, so calm pathing beats flashy risks."
  },
  "crossy-pixel": {
    objective: "Climb the castle room by room, hold your hearts, and bank score through clean floor clears.",
    startPrompt: "Click or tap into the game, then climb with arrows, swipe, touch buttons, or controller d-pad.",
    masteryPrompt: "Read the whole room before you move. Platforms, crushers, and cannons are easier when you pace the climb.",
    leaderboardPrompt: "Castle mode ranks your final tower score, so calmer room clears beat reckless scrambles."
  },
  "crystal-cavern-miner": {
    objective: "Bank crystals, protect your oxygen, and route through the cavern without wasting movement.",
    startPrompt: "Move with keyboard, touch pad, or controller and treat every pickup lane like a route-planning puzzle.",
    masteryPrompt: "Take crystal clusters in one sweep, then pivot out before hazard cleanup costs more than the haul.",
    leaderboardPrompt: "Crystals banked drive rank, so efficient routes beat random roaming every time."
  },
  "dungeon-byte": {
    objective: "Clear rooms, preserve health, and keep the dungeon chain alive for a stronger score.",
    startPrompt: "Use arrows or WASD immediately after loading, and use touch controls if you are on mobile.",
    masteryPrompt: "Bait enemies into predictable movement before you commit to portal lines.",
    leaderboardPrompt: "Dungeon score favors clean room clears, so low-damage runs rise fastest."
  },
  "flappy-pixel": {
    objective: "Read gates early, keep a sharp flap rhythm, and stack clean clears into a faster endless run.",
    startPrompt: "Tap, click, press space, or hit gamepad A to flap. The first obstacle now comes much sooner, so settle in fast and play immediately.",
    masteryPrompt: "The best runs come from tiny rhythm corrections instead of panic flaps once the lane speeds up.",
    leaderboardPrompt: "Gate count is still the wall metric, and async duels compare the same clean run you just posted."
  },
  "gravity-golf-mini": {
    objective: "Clear holes with efficient strokes and keep your pace high across the whole session.",
    startPrompt: "Aim with mouse or touch drag, release to shoot, and restart the hole fast when the angle is bad.",
    masteryPrompt: "Short reset decisions matter; forcing a bad angle usually costs more than a quick retry.",
    leaderboardPrompt: "Holes cleared and scoring efficiency both matter, so clean holes beat wild hero shots."
  },
  "laser-labyrinth": {
    objective: "Solve mirror routes quickly, keep your board clean, and finish labs with fewer wasted moves.",
    startPrompt: "Drag mirrors with mouse or touch, then let the beam resolve before making the next change.",
    masteryPrompt: "Treat the puzzle like a route draft: lock one section, then propagate that logic outward.",
    leaderboardPrompt: "Solved labs are what rank you, so fast clean solves beat fiddly over-adjustment."
  },
  "meteor-salvage-ops": {
    objective: "Stay alive, collect salvage pressure cleanly, and avoid throwing lives away for tiny gains.",
    startPrompt: "Move with arrows or touch helpers, fire often, and start the mission once your hands are set.",
    masteryPrompt: "Hold center control, then sweep for special salvage only when the lane is already safe.",
    leaderboardPrompt: "Salvage score rewards consistent clears more than desperate last-second shooting."
  },
  "neon-stack-master": {
    objective: "Drop clean stacks, keep the tower aligned, and build momentum without panic drops.",
    startPrompt: "Start the machine, then time drops with keyboard, touch, mouse, or controller action input.",
    masteryPrompt: "Patience is the skill ceiling here. Deliberate drops outperform fast sloppy ones.",
    leaderboardPrompt: "Stacks placed define the board, so alignment discipline is your real PvP edge."
  },
  "neon-tunnel-drift": {
    objective: "Read the tunnel, drift lanes cleanly, and survive long enough to turn tempo into drift score.",
    startPrompt: "Steer with arrows, touch buttons, or controller d-pad and get your rhythm before chasing speed.",
    masteryPrompt: "Small lane corrections are safer than dramatic swings once the tunnel tempo rises.",
    leaderboardPrompt: "Drift score comes from sustained clean survival, not just one flashy dodge."
  },
  "orb-defender-lite": {
    objective: "Hold the defensive line, clear waves efficiently, and avoid leaking simple threats.",
    startPrompt: "Use keyboard or mouse first, then lean on the shared touch and controller helpers if needed.",
    masteryPrompt: "Defensive tempo matters more than raw aggression. Clear the easy pressure before it snowballs.",
    leaderboardPrompt: "Waves cleared are the real bragging rights, so stable defense beats gimmick play."
  },
  "pixel-blast": {
    objective: "Keep the arena under control, score clean eliminations, and survive long enough to cash the run out.",
    startPrompt: "Move fast, use pointer or keyboard aim if available, and let the shared dock cover touch/controller fallback.",
    masteryPrompt: "Short bursts and lane resets keep you alive longer than camping on one angle.",
    leaderboardPrompt: "Blast score is climbable through consistency, so steady clears beat chaotic overplay."
  },
  "pixel-heist-escape": {
    objective: "Grab the loot, stay unseen, and finish the route without turning the escape into a mess.",
    startPrompt: "Start the heist, move deliberately, and use touch or controller helpers if you are off keyboard.",
    masteryPrompt: "Memorize safe paths and only detour when the pickup is worth the exposure.",
    leaderboardPrompt: "Escape score rewards clean routes, so a tidy finish beats a greedy collapse."
  },
  "pixel-invaders-mini": {
    objective: "Clear waves, preserve lives, and keep pressure from ever owning the screen.",
    startPrompt: "Use arrows and fire inputs right away; on mobile, the shared dock gives you a usable action layer.",
    masteryPrompt: "Trim edge threats early so the center never becomes unmanageable.",
    leaderboardPrompt: "Invaders score climbs fastest when you survive waves cleanly instead of trading lives for points."
  },
  "pixel-pong": {
    objective: "Win rallies, protect your side, and turn long streaks into a bigger pong score.",
    startPrompt: "Start with keyboard, touch, or mouse, then settle into paddle rhythm before pushing for streaks.",
    masteryPrompt: "Meet the ball early and vary paddle contact to stop giving the same return angle.",
    leaderboardPrompt: "Pong score follows clean streaks, so disciplined returns matter more than frantic saves."
  },
  "pixel-position": {
    objective: "Hit the right placements with precision and keep the run clean under pressure.",
    startPrompt: "Tap or click to start, then use the input lane that feels most precise for you.",
    masteryPrompt: "Precision games reward patience. One accurate choice beats three rushed corrections.",
    leaderboardPrompt: "Precision score is brutally honest, so smooth consistency wins the wall."
  },
  "pixel-snake": {
    objective: "Keep the route open, control the board, and scale the snake without trapping yourself.",
    startPrompt: "Tap or click into the cabinet, then use arrows, swipe, touch buttons, or controller directions.",
    masteryPrompt: "Play for space first and food second. Good routes make the late game survivable.",
    leaderboardPrompt: "Snake score loves clean survival arcs, so map control is your real duel skill."
  },
  "prism-companion-lab": {
    objective: "Keep the companion thriving, make smart care choices, and grow the lab score over time.",
    startPrompt: "Use the page controls directly and let the public profile/session system remember you.",
    masteryPrompt: "Steady care beats spam. Build habits that raise the care score without creating avoidable decay.",
    leaderboardPrompt: "Companion score rewards consistency, so reliable care loops beat chaotic bursts."
  },
  "prism-puck-arena": {
    objective: "Control the puck, win the lane battle, and finish matches before the AI steals tempo.",
    startPrompt: "Move with arrows, touch buttons, or controller directions and use the whole rink width early.",
    masteryPrompt: "Angle control wins. Redirecting the puck matters more than charging straight at it.",
    leaderboardPrompt: "Pucks scored define the board, so clean match wins beat scrappy chaos."
  },
  "prism-sky-hunt": {
    objective: "Track targets cleanly, land shots efficiently, and keep the sky lane under control.",
    startPrompt: "Use pointer aim or keyboard movement first, then let touch fallback handle quick mobile sessions.",
    masteryPrompt: "Lead targets early and reposition before the sky crowds up.",
    leaderboardPrompt: "Hunt score climbs with efficient clears, so wasted shots slow your rise."
  },
  "reactor-overload": {
    objective: "Keep reactor heat stable, avoid spikes, and turn clean system balance into a better score.",
    startPrompt: "Click or tap cells quickly, then settle into a repeatable cooling rhythm before the tempo rises.",
    masteryPrompt: "Balance beats panic. Keep the grid near the sweet spot instead of chasing every hotspot alone.",
    leaderboardPrompt: "Reactor score rewards stable control, so measured inputs beat frantic scrambles."
  },
  "signal-scramble": {
    objective: "Solve the grid efficiently, minimize wasted moves, and keep the signal path readable.",
    startPrompt: "Use pointer or touch to tap nodes, and pause between moves long enough to read the board.",
    masteryPrompt: "Think two taps ahead. Puzzle momentum comes from planned sequences, not rapid guessing.",
    leaderboardPrompt: "Signals solved are what count, so clean clears beat brute-force tapping."
  },
  "turbo-rail-rider": {
    objective: "Stay on the rail, thread hazards cleanly, and keep the combo lane alive at high speed.",
    startPrompt: "Steer with arrows, touch controls, or controller directions and get comfortable before chasing rails.",
    masteryPrompt: "Hold lane discipline and only cut when the next two obstacles are already readable.",
    leaderboardPrompt: "Rail score favors sustained clean movement, so keeping the line matters more than risky swerves."
  }
};

export default gameGuides;
