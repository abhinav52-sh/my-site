import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { swipeHandlers, isCoarsePointer } from '../../utils/swipe';
import { GameFrame, GameButton, GameOverlay, TouchPad } from './GameParts';
import { safeSet, usePalette, useFitCells, useGameKeys, rgb, ARROWS } from './gameKit';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SIZES = ['easy', 'medium', 'hard'];
const COLOURS = {
  floor: 'var(--panel-2)', wall: 'var(--line-strong)',
  trail: 'color-mix(in srgb, var(--accent) 45%, var(--panel-2))', goal: 'var(--c-robot)', player: 'var(--accent)',
};

// Odd sizes: the carver steps two cells at a time from (1,1), so only odd
// coordinates are rooms. With the old even sizes (10 and 20) the exit at
// (size-2, size-2) sat on an even cell walled in on every side, and the
// easy and hard mazes could not be finished.
const getDifficultySize = (diff) => {
  if (diff === 'easy') return { rows: 11, cols: 11 };
  if (diff === 'medium') return { rows: 15, cols: 15 };
  return { rows: 21, cols: 21 };
};

const generateMaze = (rows, cols) => {
  // Initialize grid with all walls
  const maze = Array(rows).fill(null).map(() => Array(cols).fill(1));

  // Recursive backtracking maze generation
  const carve = (x, y) => {
    const directions = [
      [0, -1], [1, 0], [0, 1], [-1, 0]
    ].sort(() => Math.random() - 0.5);

    for (let [dx, dy] of directions) {
      const nx = x + dx * 2;
      const ny = y + dy * 2;

      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && maze[ny][nx] === 1) {
        maze[y + dy][x + dx] = 0;
        maze[ny][nx] = 0;
        carve(nx, ny);
      }
    }
  };

  maze[1][1] = 0;
  carve(1, 1);

  // Set exit
  maze[rows - 2][cols - 2] = 0;

  return maze;
};

const makeGame = (diff) => {
  const { rows, cols } = getDifficultySize(diff);
  return {
    maze: generateMaze(rows, cols),
    player: { x: 1, y: 1 },
    exit: { x: cols - 2, y: rows - 2 },
    visited: new Set(['1,1']),
    rows,
    cols,
  };
};

const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const MazeGame = () => {
  const canvasRef = useRef(null);
  const rootRef = useRef(null);
  const timeRef = useRef(0);
  const [difficulty, setDifficulty] = useState('medium');
  const [first] = useState(() => makeGame('medium'));
  const gameRef = useRef(first);
  const [dims, setDims] = useState({ rows: first.rows, cols: first.cols });
  const [stageRef, cell] = useFitCells(dims.cols, dims.rows, { max: 40, min: 6, extra: 2 });
  const palette = usePalette(rootRef, COLOURS);
  const [gameState, setGameState] = useState('ready'); // 'ready', 'playing', 'won'
  const [moves, setMoves] = useState(0);
  const [time, setTime] = useState(0);
  const [bestTimes, setBestTimes] = useState(() => {
    try {
      const saved = localStorage.getItem('mazeBestTimes');
      return saved ? JSON.parse(saved) : { easy: null, medium: null, hard: null };
    } catch { return { easy: null, medium: null, hard: null }; }
  });

  const w = cell * dims.cols;
  const h = cell * dims.rows;

  // Build a maze for the chosen size and paint it, without starting the clock.
  const setup = (diff) => {
    gameRef.current = makeGame(diff);
    setDims({ rows: gameRef.current.rows, cols: gameRef.current.cols });
    setMoves(0);
    setTime(0);
    timeRef.current = 0;
  };

  const startGame = () => {
    setup(difficulty);
    setGameState('playing');
  };

  const pickSize = (diff) => {
    setDifficulty(diff);
    setup(diff);
    setGameState('ready');
  };

  function draw() {
    const canvas = canvasRef.current;
    const game = gameRef.current;
    if (!canvas || !palette || !game.maze.length) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, rgb(v)]));

    ctx.fillStyle = c.floor;
    ctx.fillRect(0, 0, w, h);

    // Walls are cells in this maze; they are drawn as bars joining the
    // centres of neighbouring wall cells, so the maze reads as lines.
    const isWall = (x, y) => game.maze[y]?.[x] === 1;
    const mid = (n) => n * cell + cell / 2;
    const bar = (thick, x0, y0, x1, y1) => {
      ctx.fillRect(Math.min(x0, x1) - thick / 2, Math.min(y0, y1) - thick / 2, Math.abs(x1 - x0) + thick, Math.abs(y1 - y0) + thick);
    };
    const t = Math.max(2, Math.round(cell * 0.34));
    ctx.fillStyle = c.wall;
    for (let y = 0; y < game.rows; y++) {
      for (let x = 0; x < game.cols; x++) {
        if (!isWall(x, y)) continue;
        bar(t, mid(x), mid(y), mid(x), mid(y));
        if (isWall(x + 1, y)) bar(t, mid(x), mid(y), mid(x + 1), mid(y));
        if (isWall(x, y + 1)) bar(t, mid(x), mid(y), mid(x), mid(y + 1));
      }
    }

    // The trail: a faint line through every cell visited so far.
    const tt = Math.max(1, Math.round(cell * 0.2));
    ctx.fillStyle = c.trail;
    game.visited.forEach((key) => {
      const [x, y] = key.split(',').map(Number);
      bar(tt, mid(x), mid(y), mid(x), mid(y));
      if (game.visited.has(`${x + 1},${y}`)) bar(tt, mid(x), mid(y), mid(x + 1), mid(y));
      if (game.visited.has(`${x},${y + 1}`)) bar(tt, mid(x), mid(y), mid(x), mid(y + 1));
    });

    const inset = Math.max(1, Math.round(cell * 0.18));
    ctx.fillStyle = c.goal;
    ctx.fillRect(game.exit.x * cell + inset, game.exit.y * cell + inset, cell - inset * 2, cell - inset * 2);

    ctx.fillStyle = c.player;
    ctx.beginPath();
    ctx.arc(game.player.x * cell + cell / 2, game.player.y * cell + cell / 2, Math.max(1.5, cell / 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Repaint after every render: moves, resizes, size changes, scheme changes.
  useLayoutEffect(draw);

  const movePlayer = (dx, dy) => {
    if (gameState !== 'playing') return;

    const game = gameRef.current;
    const newX = game.player.x + dx;
    const newY = game.player.y + dy;

    // Check bounds and walls
    if (
      newX >= 0 && newX < game.cols &&
      newY >= 0 && newY < game.rows &&
      game.maze[newY][newX] === 0
    ) {
      game.player.x = newX;
      game.player.y = newY;
      game.visited.add(`${newX},${newY}`);
      setMoves(m => m + 1);

      // Check if reached exit
      if (newX === game.exit.x && newY === game.exit.y) {
        setGameState('won');

        // Update best time
        const elapsed = timeRef.current;
        if (bestTimes[difficulty] === null || elapsed < bestTimes[difficulty]) {
          const newBestTimes = { ...bestTimes, [difficulty]: elapsed };
          setBestTimes(newBestTimes);
          safeSet('mazeBestTimes', JSON.stringify(newBestTimes));
        }
      }
    }
  };

  useEffect(() => {
    if (gameState === 'playing') {
      const interval = setInterval(() => {
        timeRef.current += 1;
        setTime(timeRef.current);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [gameState]);

  useGameKeys('game_maze', rootRef, (e) => {
    const dir = ARROWS[e.key];
    if (dir) {
      e.preventDefault();
      movePlayer(...DIRS[dir]);
    } else if (e.key === 'Enter' && gameState !== 'playing') {
      e.preventDefault();
      startGame();
    }
  });

  // Swipes land in state and are applied in an effect through a ref, so the
  // handler made during render never touches the game ref itself.
  const [swiped, setSwiped] = useState(null);
  const moveRef = useRef(movePlayer);
  useEffect(() => { moveRef.current = movePlayer; });
  useEffect(() => { if (swiped) moveRef.current(...DIRS[swiped.dir]); }, [swiped]);

  const best = bestTimes[difficulty];

  return (
    <GameFrame
      rootRef={rootRef}
      className="gm-maze"
      title="Maze"
      stats={[['Time', formatTime(time)], ['Moves', moves], ['Best', best != null ? formatTime(best) : 'none']]}
      actions={(
        <>
          <span className="gm-seg" role="group" aria-label="Maze size">
            {SIZES.map(d => (
              <GameButton key={d} aria-pressed={difficulty === d} onClick={() => pickSize(d)}>
                {d[0].toUpperCase() + d.slice(1)}
              </GameButton>
            ))}
          </span>
          <GameButton icon="restart" label="New maze" onClick={startGame} />
        </>
      )}
      stageRef={stageRef}
      stage={(
        <div className="gm-board" style={{ width: w + 2, height: h + 2 }} {...swipeHandlers(dir => setSwiped({ dir }))}>
          <canvas ref={canvasRef} style={{ width: w, height: h }} role="img" aria-label={`Maze, ${dims.cols} by ${dims.rows}. ${moves} moves.`} />
          {gameState === 'ready' && <GameOverlay title="Maze" detail="Reach the green square" action="Start" onAction={startGame} live={false} />}
          {gameState === 'won' && (
            <GameOverlay title="You got out" detail={`${formatTime(time)}, ${moves} moves${best === time ? ', best' : ''}`} action="Play again" onAction={startGame} />
          )}
        </div>
      )}
      controls={isCoarsePointer && gameState === 'playing' && (
        <TouchPad label="Move" keys={[
          null, ['Up', 'chevron-up', () => movePlayer(0, -1)], null,
          ['Left', 'chevron-left', () => movePlayer(-1, 0)], ['Down', 'chevron-down', () => movePlayer(0, 1)], ['Right', 'chevron-right', () => movePlayer(1, 0)],
        ]} />
      )}
      hint={{ keys: 'Arrows move, Enter starts', touch: 'Use the pad or swipe on the maze' }}
    />
  );
};

export default MazeGame;
