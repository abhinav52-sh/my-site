import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameFrame, GameButton, GameOverlay, TouchPad } from './GameParts';
import BoxStage from './BoxStage';
import { useFitCells, useGameKeys, useIsActive, usePalette } from './gameKit';
import { useReducedMotion } from '../../utils/useReducedMotion';
import { trackGameStart } from '../../utils/analytics';
import { isCoarsePointer } from '../../utils/swipe';

// Tetromino Definitions
const TETROMINOES = {
  I: { shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: 'I' },
  J: { shape: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], color: 'J' },
  L: { shape: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], color: 'L' },
  O: { shape: [[1, 1], [1, 1]], color: 'O' },
  S: { shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: 'S' },
  T: { shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: 'T' },
  Z: { shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: 'Z' },
};

const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;

const COLOURS = {
  I: 'var(--c-discountmate)', J: 'var(--c-thesis)', L: 'var(--c-iot)', O: 'var(--c-helmet)', S: 'var(--c-robot)', T: 'var(--c-tickets)', Z: 'color-mix(in srgb, var(--c-iot), #d02a3a 45%)',
  ground: 'var(--panel-2)', stripe: 'color-mix(in srgb, var(--panel) 55%, var(--panel-2))', rim: 'color-mix(in srgb, var(--text) 16%, var(--panel-2))', ghost: 'color-mix(in srgb, var(--text) 26%, var(--panel-2))',
};

const createBoard = () => Array.from({ length: BOARD_HEIGHT }, () => Array(BOARD_WIDTH).fill(0));

// Collision Detection
const checkCollision = (piece, position, boardState) => {
  for (let y = 0; y < piece.shape.length; y++) {
    for (let x = 0; x < piece.shape[y].length; x++) {
      if (piece.shape[y][x] !== 0) {
        const newX = x + position.x;
        const newY = y + position.y;

        if (
          newX < 0 ||
          newX >= BOARD_WIDTH ||
          newY >= BOARD_HEIGHT ||
          (newY >= 0 && boardState[newY][newX] !== 0)
        ) {
          return true;
        }
      }
    }
  }
  return false;
};

const NextPiece = ({ piece }) => (
  <span className="tt-next" aria-label={piece ? `${piece.color} piece` : 'none'}>
    {Array.from({ length: 8 }, (_, i) => {
      const y = Math.floor(i / 4) + (piece?.color === 'I' ? 1 : 0);
      const x = i % 4;
      const on = piece?.shape[y]?.[x];
      return <span key={i} className={on ? `tt-${piece.color}` : undefined} />;
    })}
  </span>
);

const TetrisGame = () => {
  const rootRef = useRef(null);
  const [stageRef, CELL] = useFitCells(BOARD_WIDTH, BOARD_HEIGHT, { max: 30, min: 10, extra: 21 });
  const active = useIsActive('game_tetris');
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);

  const [board, setBoard] = useState(createBoard());
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentPiece, setCurrentPiece] = useState(null);
  const [nextPiece, setNextPiece] = useState(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const gameLoopRef = useRef();
  const palette = usePalette(rootRef, COLOURS);
  const reduced = useReducedMotion();
  const [flat, setFlat] = useState(false); // no WebGL2: the plain grid below
  const motion = useRef({ piece: null, cleared: null, yaw: 0.24, pitch: 0.1, aimX: 0.24, aimY: 0.1 });

  // Generate random piece
  const randomPiece = useCallback(() => {
    const keys = Object.keys(TETROMINOES);
    const key = keys[Math.floor(Math.random() * keys.length)];
    return TETROMINOES[key];
  }, []);

  // Initialize Game
  const initGame = useCallback(() => {
    setBoard(createBoard());
    setScore(0);
    setLevel(1);
    setGameOver(false);
    setPaused(false);
    const first = randomPiece();
    const second = randomPiece();
    setCurrentPiece(first);
    setNextPiece(second);
    setPos({ x: Math.floor(BOARD_WIDTH / 2) - Math.floor(first.shape[0].length / 2), y: 0 });
  }, [randomPiece]);

  useEffect(() => {
    initGame();
    // Track game start
    trackGameStart('Tetris');
  }, [initGame]);

  // Lock Piece
  const lockPiece = () => {
    const newBoard = board.map(row => [...row]);

    currentPiece.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          if (y + pos.y >= 0) {
            newBoard[y + pos.y][x + pos.x] = currentPiece.color;
          }
        }
      });
    });

    // Check for cleared lines
    let linesCleared = 0;
    const gone = [], kept = [];
    const finalBoard = newBoard.filter((row, y) => {
      const full = row.every(cell => cell !== 0);
      if (full) { linesCleared++; gone.push([y, row]); } else kept.push(y);
      return !full;
    });
    // for the 3D board: which rows burst, and how far each other row falls
    if (gone.length) motion.current.cleared = { gone, fell: [...gone.map(() => 0), ...kept.map((y, i) => i + gone.length - y)], at: performance.now() };

    while (finalBoard.length < BOARD_HEIGHT) {
      finalBoard.unshift(Array(BOARD_WIDTH).fill(0));
    }

    setBoard(finalBoard);

    if (linesCleared > 0) {
      setScore(prev => prev + (linesCleared * 100 * level));
      if (score + linesCleared * 100 * level >= level * 500) setLevel(prev => prev + 1);
    }

    // Spawn next piece
    const newPiece = nextPiece;
    const next = randomPiece();
    const newPos = { x: Math.floor(BOARD_WIDTH / 2) - Math.floor(newPiece.shape[0].length / 2), y: 0 };

    if (checkCollision(newPiece, newPos, finalBoard)) {
      setGameOver(true);
    } else {
      setCurrentPiece(newPiece);
      setNextPiece(next);
      setPos(newPos);
    }
  };

  // Movement
  const move = (dir) => {
    if (gameOver || paused || !currentPiece) return;
    const newPos = { x: pos.x + dir.x, y: pos.y + dir.y };
    if (!checkCollision(currentPiece, newPos, board)) {
      setPos(newPos);
    } else if (dir.y > 0) {
      lockPiece();
    }
  };

  const rotate = () => {
    if (gameOver || paused || !currentPiece) return;
    const rotatedShape = currentPiece.shape[0].map((_, index) =>
      currentPiece.shape.map(row => row[index]).reverse()
    );
    const rotatedPiece = { ...currentPiece, shape: rotatedShape };
    if (!checkCollision(rotatedPiece, pos, board)) {
      setCurrentPiece(rotatedPiece);
    }
  };

  const drop = () => {
    move({ x: 0, y: 1 });
  };

  // Game Loop. A tick while the window is not the active one pauses instead
  // of dropping, so the stack never tops out unseen.
  useEffect(() => {
    if (gameOver || paused) return;
    const speed = Math.max(100, 1000 - (level * 100));
    gameLoopRef.current = setInterval(() => (activeRef.current ? drop() : setPaused(true)), speed);
    return () => clearInterval(gameLoopRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drop is recreated each render; the listed deps already restart the loop with a fresh closure
  }, [pos, gameOver, paused, level, currentPiece]); // Dependencies crucial for closure

  // Controls
  useGameKeys('game_tetris', rootRef, (e) => {
    if (gameOver) {
      if (e.key === 'Enter') { e.preventDefault(); initGame(); }
      return;
    }
    switch (e.key) {
      case 'ArrowLeft': e.preventDefault(); move({ x: -1, y: 0 }); break;
      case 'ArrowRight': e.preventDefault(); move({ x: 1, y: 0 }); break;
      case 'ArrowDown': e.preventDefault(); drop(); break;
      case 'ArrowUp': e.preventDefault(); rotate(); break;
      case 'p': case 'P': setPaused(prev => !prev); break;
      default: break;
    }
  });

  // Where the piece would land, drawn as an outline.
  let ghostY = pos.y;
  if (currentPiece && !gameOver) {
    while (!checkCollision(currentPiece, { x: pos.x, y: ghostY + 1 }, board)) ghostY++;
  }

  const cellClass = (x, y) => {
    if (currentPiece) {
      const inPiece = (top) => {
        const py = y - top;
        const px = x - pos.x;
        return py >= 0 && py < currentPiece.shape.length && px >= 0 && px < currentPiece.shape[0].length && currentPiece.shape[py][px] !== 0;
      };
      if (inPiece(pos.y)) return `tt-cell tt-${currentPiece.color}`;
      if (board[y][x] === 0 && ghostY > pos.y && inPiece(ghostY)) return 'tt-cell is-ghost';
    }
    return board[y][x] !== 0 ? `tt-cell tt-${board[y][x]}` : 'tt-cell';
  };

  // The well in 3D: the piece glides, full rows fly off and the rest drop.
  const paint = (now, dt) => {
    if (!palette) return null;
    const c = palette, m = motion.current, W = BOARD_WIDTH, H = BOARD_HEIGHT;
    const X = (x) => x + 0.5 - W / 2, Y = (y) => H / 2 - y - 0.5;
    const boxes = [
      [0, 0, -0.75, W / 2, H / 2, 0.25, ...c.ground, 0.02],
      [-W / 2 - 0.25, 0, -0.2, 0.25, H / 2, 0.8, ...c.rim, 0.2], [W / 2 + 0.25, 0, -0.2, 0.25, H / 2, 0.8, ...c.rim, 0.2], [0, -H / 2 - 0.25, -0.2, W / 2 + 0.5, 0.25, 0.8, ...c.rim, 0.2],
    ];
    for (let x = 0; x < W; x += 2) boxes.push([X(x), 0, -0.6, 0.5, H / 2, 0.105, ...c.stripe, 0.01]);
    const floor = boxes.length;
    const block = (x, y, z, r, colour) => boxes.push([x, y, z, r, r, r, ...colour, r * 0.3]);
    let busy = false;
    const since = m.cleared ? (now - m.cleared.at) / 460 : 1;
    const falling = !reduced && since < 1;
    board.forEach((row, y) => row.forEach((cell, x) => {
      if (cell === 0) return;
      const drop = falling ? m.cleared.fell[y] * (1 - Math.min(1, since * 1.5)) ** 2 : 0;
      block(X(x), Y(y) + drop, 0, 0.48, c[cell]);
    }));
    if (falling) {
      busy = true;
      m.cleared.gone.forEach(([y, row]) => row.forEach((cell, x) => {
        const a = x * 2.4 + y, r = 0.48 * (1 - since);
        block(X(x) + Math.cos(a) * since * 2.2, Y(y) + Math.sin(a) * since * 1.6 + since, since * 7, r, c[cell]);
      }));
    }
    if (currentPiece && !gameOver) {
      const cells = [];
      currentPiece.shape.forEach((row, y) => row.forEach((v, x) => { if (v) cells.push([X(x + pos.x), Y(y + pos.y)]); }));
      const same = m.piece && Math.abs(m.piece[0][1] - cells[0][1]) < 5 && !reduced;
      if (!same) m.piece = cells.map((p) => [...p]);
      const k = 1 - Math.exp(-dt * 26);
      cells.forEach((p, i) => { const q = m.piece[i]; q[0] += (p[0] - q[0]) * k; q[1] += (p[1] - q[1]) * k; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 0.004) busy = true; block(q[0], q[1], 0, 0.48, c[currentPiece.color]); });
      if (ghostY > pos.y) cells.forEach(([x, y]) => boxes.splice(floor, 0, [x, y - (ghostY - pos.y), -0.47, 0.44, 0.44, 0.03, ...c.ghost.map((v, i) => (v + c[currentPiece.color][i]) / 2), 0.03]));
    }
    const ghosts = currentPiece && !gameOver && ghostY > pos.y ? 4 : 0;
    if (!reduced) {
      const t = 1 - Math.exp(-dt * 6);
      m.yaw += (m.aimX - m.yaw) * t; m.pitch += (m.aimY - m.pitch) * t;
      if (Math.abs(m.aimX - m.yaw) + Math.abs(m.aimY - m.pitch) > 0.001) busy = true;
    }
    return { boxes, floor: floor + ghosts, yaw: m.yaw, pitch: m.pitch, bounds: [-W / 2 - 0.5, W / 2 + 0.5, -H / 2 - 0.5, H / 2, -1, 0.6], plane: ['z', -0.48], clip: [-W / 2, W / 2, -H / 2, H / 2], shade: [4, 20, 26, 0.24], busy };
  };
  const [, setLean] = useState(0);
  const onLean = (e) => {
    if (e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    motion.current.aimX = x * 0.7; motion.current.aimY = y * 0.3; setLean(x);
  };

  const w = CELL * BOARD_WIDTH + (BOARD_WIDTH - 1);
  const h = CELL * BOARD_HEIGHT + (BOARD_HEIGHT - 1);

  return (
    <GameFrame
      rootRef={rootRef}
      className="gm-tetris"
      title="Tetris"
      stats={[['Score', score], ['Level', level], ['Next', <NextPiece key="n" piece={nextPiece} />]]}
      actions={(
        <>
          {!gameOver && (
            <GameButton icon={paused ? 'play' : 'pause'} onClick={() => setPaused(p => !p)}>{paused ? 'Resume' : 'Pause'}</GameButton>
          )}
          <GameButton icon="restart" onClick={initGame}>New game</GameButton>
        </>
      )}
      stageRef={stageRef}
      stage={!flat ? (
        <BoxStage paint={paint} label={`Tetris board, score ${score}, level ${level}`} onFail={() => setFlat(true)} onPointerMove={onLean}>
          {gameOver && <GameOverlay title="Game over" detail={`Score ${score}, level ${level}`} action="Play again" onAction={initGame} />}
          {paused && !gameOver && <GameOverlay title="Paused" detail={`Score ${score}`} action="Resume" onAction={() => setPaused(false)} />}
        </BoxStage>
      ) : (
        <div className="gm-board tt-board" role="img" aria-label={`Tetris board, score ${score}, level ${level}`}
          style={{ width: w + 2, height: h + 2, gridTemplateColumns: `repeat(${BOARD_WIDTH}, ${CELL}px)`, gridTemplateRows: `repeat(${BOARD_HEIGHT}, ${CELL}px)` }}>
          {board.map((row, y) => row.map((_, x) => <div key={`${x}-${y}`} className={cellClass(x, y)} />))}
          {gameOver && <GameOverlay title="Game over" detail={`Score ${score}, level ${level}`} action="Play again" onAction={initGame} />}
          {paused && !gameOver && <GameOverlay title="Paused" detail={`Score ${score}`} action="Resume" onAction={() => setPaused(false)} />}
        </div>
      )}
      controls={isCoarsePointer && !gameOver && (
        <TouchPad label="Controls" columns={4} keys={[
          ['Left', 'chevron-left', () => move({ x: -1, y: 0 })],
          ['Rotate', 'rotate', rotate],
          ['Down', 'chevron-down', drop],
          ['Right', 'chevron-right', () => move({ x: 1, y: 0 })],
        ]} />
      )}
      hint={{ keys: 'Left and right move, up turns, down drops, P pauses', touch: 'Use the buttons under the board' }}
    />
  );
};

export default TetrisGame;
