export const GRID_SIZE = 21;
export const TICK_MS = 120;

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

export function createInitialState(randomFn = Math.random) {
  const start = { x: Math.floor(GRID_SIZE / 2), y: Math.floor(GRID_SIZE / 2) };
  const snake = [start];
  return {
    snake,
    direction: "right",
    pendingDirection: "right",
    food: placeFood(snake, randomFn),
    score: 0,
    gameOver: false,
    paused: false
  };
}

export function isOppositeDirection(current, next) {
  return (
    (current === "up" && next === "down") ||
    (current === "down" && next === "up") ||
    (current === "left" && next === "right") ||
    (current === "right" && next === "left")
  );
}

export function queueDirection(state, nextDirection) {
  if (!DIRECTIONS[nextDirection]) return state;
  if (isOppositeDirection(state.direction, nextDirection)) return state;
  return { ...state, pendingDirection: nextDirection };
}

export function wrapCell(cell) {
  return {
    x: (cell.x + GRID_SIZE) % GRID_SIZE,
    y: (cell.y + GRID_SIZE) % GRID_SIZE
  };
}

export function stepGame(state, randomFn = Math.random) {
  if (state.gameOver || state.paused) return state;

  const direction = state.pendingDirection;
  const delta = DIRECTIONS[direction];
  const unwrappedHead = {
    x: state.snake[0].x + delta.x,
    y: state.snake[0].y + delta.y
  };
  const nextHead = wrapCell(unwrappedHead);
  const ateFood = nextHead.x === state.food.x && nextHead.y === state.food.y;
  const bodyToCheck = ateFood ? state.snake : state.snake.slice(0, -1);

  if (hasCollision(nextHead, bodyToCheck)) {
    return { ...state, direction, gameOver: true };
  }

  const snake = [nextHead, ...state.snake];
  if (!ateFood) {
    snake.pop();
  }

  return {
    ...state,
    snake,
    direction,
    food: ateFood ? placeFood(snake, randomFn) : state.food,
    score: ateFood ? state.score + 1 : state.score
  };
}

export function hasCollision(head, snake) {
  for (let i = 0; i < snake.length; i += 1) {
    if (head.x === snake[i].x && head.y === snake[i].y) {
      return true;
    }
  }
  return false;
}

export function placeFood(snake, randomFn = Math.random) {
  const occupied = new Set(snake.map((cell) => `${cell.x},${cell.y}`));
  const available = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const key = `${x},${y}`;
      if (!occupied.has(key)) {
        available.push({ x, y });
      }
    }
  }

  if (available.length === 0) {
    return snake[0];
  }

  const idx = Math.floor(randomFn() * available.length);
  return available[idx];
}

export function togglePause(state) {
  if (state.gameOver) return state;
  return { ...state, paused: !state.paused };
}
