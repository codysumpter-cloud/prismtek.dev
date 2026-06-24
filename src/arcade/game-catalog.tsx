import type { ComponentType } from "react";

import type { GameId } from "./shared";
import type { ArcadeGameComponentProps } from "./types";
import { CrossyPixelGame } from "./games/CrossyPixelGame";
import { FlappyPixelGame } from "./games/FlappyPixelGame";
import { NeonBrickBreakerGame } from "./games/NeonBrickBreakerGame";
import { PixelSnakeGame } from "./games/PixelSnakeGame";
import { PixelStackerGame } from "./games/PixelStackerGame";

export const GAME_COMPONENTS: Record<GameId, ComponentType<ArcadeGameComponentProps<any>>> = {
  "flappy-pixel": FlappyPixelGame,
  "crossy-pixel": CrossyPixelGame,
  "pixel-snake": PixelSnakeGame,
  "neon-brick-breaker": NeonBrickBreakerGame,
  "pixel-stacker": PixelStackerGame
};
