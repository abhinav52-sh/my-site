import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { swipeHandlers } from '../../utils/swipe';
import { useReducedMotion } from '../../utils/useReducedMotion';
import { GameFrame, GameButton, GameOverlay } from './GameParts';
import BoxStage from './BoxStage';
import { safeGet, safeSet, usePalette, useFitCells, useGameKeys, useIsActive, rgb, ARROWS } from './gameKit';

const GRID = 20;
const TICK = 150;
const COLOURS = { ground: 'var(--panel-2)', body: 'var(--accent)', tail: 'color-mix(in srgb, var(--accent) 55%, var(--panel))', head: 'var(--text)', eye: 'var(--panel)', food: 'var(--d-iot)', rim: 'color-mix(in srgb, var(--text) 16%, var(--panel-2))', check: 'color-mix(in srgb, var(--panel) 45%, var(--panel-2))' };

const freshGame = () => ({
  snake: [{ x: 6, y: 10 }, { x: 5, y: 10 }, { x: 4, y: 10 }],
  direction: { x: 1, y: 0 },
  nextDirection: { x: 1, y: 0 },
  food: { x: 13, y: 10 },
  gridSize: GRID,
  before: null, // the snake one tick ago, to glide from
  ticked: 0,
});

// Food goes on a free cell (it used to be able to land inside the snake).
const placeFood = (snake) => {
  const free = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  return free.length ? free[Math.floor(Math.random() * free.length)] : snake[0];
};

// Shared by arrow keys and touch swipes; ignores reversals
const turn = (game, dir) => {
  if (dir === 'up' && game.direction.y === 0) game.nextDirection = { x: 0, y: -1 };
  else if (dir === 'down' && game.direction.y === 0) game.nextDirection = { x: 0, y: 1 };
  else if (dir === 'left' && game.direction.x === 0) game.nextDirection = { x: -1, y: 0 };
  else if (dir === 'right' && game.direction.x === 0) game.nextDirection = { x: 1, y: 0 };
};

const SnakeGame = () => {
  const canvasRef = useRef(null);
  const rootRef = useRef(null);
  const [stageRef, cell] = useFitCells(GRID, GRID, { max: 30, min: 10, extra: 2 });
  const palette = usePalette(rootRef, COLOURS);
  const active = useIsActive('game_snake');
  const drawRef = useRef(null);
  const [swiped, setSwiped] = useState(null);
  const [gameState, setGameState] = useState('ready'); // 'ready', 'playing', 'paused', 'gameOver'
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => parseInt(safeGet('snakeHighScore', '0'), 10) || 0);

  const gameRef = useRef(freshGame());
  const side = cell * GRID;
  const reduced = useReducedMotion();
  const [flat, setFlat] = useState(false); // no WebGL2: the plain drawing below
  const lean = useRef(0);

  // The board in 3D. Between two ticks every piece glides to its next cell.
  const paint = (now, dt) => {
    if (!palette) return null;
    const game = gameRef.current, c = palette, playing = gameState === 'playing';
    const glide = reduced || !game.before ? 1 : Math.min(1, (now - game.ticked) / TICK);
    const half = GRID / 2, boxes = [[0, -0.6, 0, half + 0.7, 0.5, half + 0.7, ...c.rim, 0.45], [0, -0.35, 0, half, 0.35, half, ...c.ground, 0.02]];
    for (let y = 0; y < GRID; y++) for (let x = y % 2; x < GRID; x += 2) boxes.push([x + 0.5 - half, -0.2, y + 0.5 - half, 0.5, 0.205, 0.5, ...c.check, 0.01]);
    const floor = boxes.length, n = game.snake.length;
    let head;
    for (let i = n - 1; i >= 0; i--) {
      const to = game.snake[i], from = game.before?.[i] || game.before?.[game.before.length - 1] || to;
      const x = from.x + (to.x - from.x) * glide + 0.5 - half, z = from.y + (to.y - from.y) * glide + 0.5 - half;
      const t = i / Math.max(6, n), r = i ? 0.46 - t * 0.12 : 0.52;
      if (i) { boxes.push([x, r, z, r, r, r, ...c.body.map((v, k) => v + (c.tail[k] - v) * t), r * 0.62]); continue; }
      head = x;
      boxes.push([x, r, z, r, r, r, ...c.head, 0.3]);
      const { x: dx, y: dz } = game.direction;
      for (const s of [-1, 1]) boxes.push([x + dx * 0.36 + dz * s * 0.24, 0.88, z + dz * 0.36 + dx * s * 0.24, 0.12, 0.17, 0.12, ...c.eye, 0.12]);
    }
    const hop = reduced ? 0 : Math.abs(Math.sin(now / 260)) * 0.22;
    boxes.push([game.food.x + 0.5 - half, 0.42 + hop, game.food.y + 0.5 - half, 0.42, 0.42, 0.42, ...c.food, 0.42]);
    lean.current += (((reduced ? 0 : head) / half) * 0.1 - lean.current) * Math.min(1, dt * 3);
    return { boxes, floor, yaw: lean.current, pitch: 0.92, bounds: [-half - 0.7, half + 0.7, -0.9, 0.8, -half - 0.7, half + 0.7], plane: ['y', 0.02], shade: [4, 20, 26, 0.26], busy: playing && !(reduced && !game.before) };
  };


  function draw() {
    const canvas = canvasRef.current;
    if (!canvas || !palette) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(side * dpr)) {
      canvas.width = Math.round(side * dpr);
      canvas.height = Math.round(side * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const game = gameRef.current;
    const c = Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, rgb(v)]));

    ctx.fillStyle = c.ground;
    ctx.fillRect(0, 0, side, side);

    ctx.fillStyle = c.check;
    for (let y = 0; y < GRID; y++) {
      for (let x = y % 2; x < GRID; x += 2) ctx.fillRect(x * cell, y * cell, cell, cell);
    }

    // One thick rounded line through the segments, so it reads as a snake.
    const mid = (n) => n * cell + cell / 2;
    ctx.lineWidth = cell * 0.78;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c.body;
    ctx.beginPath();
    ctx.moveTo(mid(game.snake[0].x), mid(game.snake[0].y));
    game.snake.forEach(s => ctx.lineTo(mid(s.x), mid(s.y)));
    ctx.stroke();
    ctx.fillStyle = c.head;
    ctx.beginPath();
    ctx.arc(mid(game.snake[0].x), mid(game.snake[0].y), cell * 0.46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.food;
    const r = Math.max(2, cell / 2 - 3);
    ctx.beginPath();
    ctx.arc(game.food.x * cell + cell / 2, game.food.y * cell + cell / 2, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Repaint on resize, scheme changes and state changes.
  useLayoutEffect(() => { drawRef.current = draw; draw(); });

  // Leaving the window (another window focused, or minimised) pauses on the
  // next tick, so the snake never dies unseen.
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const interval = setInterval(() => {
      if (!activeRef.current) { setGameState('paused'); return; }
      const game = gameRef.current;
      game.direction = game.nextDirection;

      const head = { ...game.snake[0] };
      head.x += game.direction.x;
      head.y += game.direction.y;

      // Check collisions
      if (
        head.x < 0 || head.x >= game.gridSize ||
        head.y < 0 || head.y >= game.gridSize ||
        game.snake.some(segment => segment.x === head.x && segment.y === head.y)
      ) {
        setGameState('gameOver');
        if (score > highScore) {
          setHighScore(score);
          safeSet('snakeHighScore', score.toString());
        }
        return;
      }

      game.before = game.snake.map(s => s);
      game.ticked = performance.now();
      game.snake.unshift(head);

      // Check food
      if (head.x === game.food.x && head.y === game.food.y) {
        setScore(s => s + 10);
        game.food = placeFood(game.snake);
      } else {
        game.snake.pop();
      }

      drawRef.current?.();
    }, TICK);

    return () => clearInterval(interval);
  }, [gameState, score, highScore]);

  const steer = (dir) => {
    if (gameState === 'playing') turn(gameRef.current, dir);
  };

  const startGame = () => {
    gameRef.current = freshGame();
    setScore(0);
    setGameState('playing');
  };

  useGameKeys('game_snake', rootRef, (e) => {
    const dir = ARROWS[e.key];
    if (dir) {
      e.preventDefault();
      steer(dir);
    } else if (e.key === ' ') {
      e.preventDefault();
      if (gameState === 'playing') setGameState('paused');
      else if (gameState === 'paused') setGameState('playing');
    } else if (e.key === 'Enter' && (gameState === 'ready' || gameState === 'gameOver')) {
      e.preventDefault();
      startGame();
    }
  });

  // Swipes land in state and are applied in an effect, so the handler made
  // during render never touches the game ref.
  useEffect(() => {
    if (swiped) turn(gameRef.current, swiped.dir);
  }, [swiped]);
  const swipe = swipeHandlers((dir) => { if (gameState === 'playing') setSwiped({ dir }); });

  const overlay = {
    ready: <GameOverlay title="Snake" detail="Each food adds 10 points" action="Start" onAction={startGame} live={false} />,
    paused: <GameOverlay title="Paused" detail={`Score ${score}`} action="Resume" onAction={() => setGameState('playing')} />,
    gameOver: <GameOverlay title="Game over" detail={`Score ${score}${score > 0 && score >= highScore ? ', new best' : ''}`} action="Play again" onAction={startGame} />,
  }[gameState];

  return (
    <GameFrame
      rootRef={rootRef}
      className="gm-snake"
      title="Snake"
      stats={[['Score', score], ['Best', highScore]]}
      actions={(
        <>
          {gameState === 'playing' && <GameButton icon="pause" onClick={() => setGameState('paused')}>Pause</GameButton>}
          <GameButton icon="restart" onClick={startGame}>New game</GameButton>
        </>
      )}
      stageRef={stageRef}
      stage={!flat ? (
        <BoxStage paint={paint} label={`Snake board, score ${score}`} onFail={() => setFlat(true)} {...swipe}>{overlay}</BoxStage>
      ) : (
        <div className="gm-board" style={{ width: side + 2, height: side + 2 }} {...swipe}>
          <canvas ref={canvasRef} style={{ width: side, height: side }} aria-label={`Snake board, score ${score}`} role="img" />
          {overlay}
        </div>
      )}
      hint={{ keys: 'Arrows steer, Space pauses, Enter starts', touch: 'Swipe on the board to steer' }}
    />
  );
};

export default SnakeGame;
