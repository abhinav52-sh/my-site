import React, { useState, useCallback, useRef } from 'react';
import { swipeHandlers } from '../../utils/swipe';
import { GameFrame, GameButton, GameOverlay } from './GameParts';
import { safeGet, safeSet, useFitCells, useGameKeys, ARROWS } from './gameKit';

const SIZE = 4;

function canMove(grid) {
  for (let i = 0; i < SIZE; i++) {
    for (let j = 0; j < SIZE; j++) {
      if (grid[i][j] === 0) return true;
      if (j < SIZE - 1 && grid[i][j] === grid[i][j + 1]) return true;
      if (i < SIZE - 1 && grid[i][j] === grid[i + 1][j]) return true;
    }
  }
  return false;
}

function addNewTile(grid) {
  const emptyCells = [];
  for (let i = 0; i < SIZE; i++) {
    for (let j = 0; j < SIZE; j++) {
      if (grid[i][j] === 0) emptyCells.push({ i, j });
    }
  }
  if (emptyCells.length > 0) {
    const { i, j } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    grid[i][j] = Math.random() < 0.9 ? 2 : 4;
  }
}

function initializeGrid() {
  const newGrid = Array(SIZE).fill(null).map(() => Array(SIZE).fill(0));
  addNewTile(newGrid);
  addNewTile(newGrid);
  return newGrid;
}

const Game2048 = () => {
  const rootRef = useRef(null);
  const [stageRef, cell] = useFitCells(SIZE, SIZE, { max: 120, min: 52, extra: 8 });
  // The board exists from the first render, so there is never an empty window.
  const [grid, setGrid] = useState(initializeGrid);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => parseInt(safeGet('2048HighScore', '0'), 10) || 0);
  const [gameState, setGameState] = useState('playing'); // 'playing', 'won', 'lost'

  const startGame = () => {
    setGrid(initializeGrid());
    setScore(0);
    setGameState('playing');
  };

  const move = useCallback((direction) => {
    if (gameState !== 'playing') return;

    let moved = false;
    let newScore = score;
    let reached2048 = false;

    const moveLeft = (row) => {
      const filtered = row.filter(val => val !== 0);
      const merged = [];
      let skip = false;
      for (let i = 0; i < filtered.length; i++) {
        if (skip) { skip = false; continue; }
        if (i < filtered.length - 1 && filtered[i] === filtered[i + 1]) {
          merged.push(filtered[i] * 2);
          newScore += filtered[i] * 2;
          skip = true;
          if (filtered[i] * 2 === 2048) reached2048 = true;
        } else {
          merged.push(filtered[i]);
        }
      }
      while (merged.length < SIZE) merged.push(0);
      return merged;
    };

    const rotate = (g) => {
      const rotated = Array(SIZE).fill(null).map(() => Array(SIZE).fill(0));
      for (let i = 0; i < SIZE; i++) {
        for (let j = 0; j < SIZE; j++) rotated[j][SIZE - 1 - i] = g[i][j];
      }
      return rotated;
    };

    // Rotate so every direction becomes a move to the left, then rotate back.
    const turns = { left: 0, down: 1, right: 2, up: 3 }[direction];
    let working = grid.map(row => [...row]);
    for (let k = 0; k < turns; k++) working = rotate(working);
    working = working.map(row => {
      const newRow = moveLeft(row);
      if (newRow.some((v, i) => v !== row[i])) moved = true;
      return newRow;
    });
    for (let k = 0; k < (4 - turns) % 4; k++) working = rotate(working);

    if (!moved) return;
    addNewTile(working);
    setGrid(working);
    setScore(newScore);
    if (newScore > highScore) {
      setHighScore(newScore);
      safeSet('2048HighScore', String(newScore));
    }
    if (reached2048) setGameState('won');
    else if (!canMove(working)) setGameState('lost');
  }, [grid, score, gameState, highScore]);

  useGameKeys('game_2048', rootRef, (e) => {
    const dir = ARROWS[e.key];
    if (dir) { e.preventDefault(); move(dir); } else if (e.key === 'Enter' && gameState !== 'playing') { e.preventDefault(); startGame(); }
  });

  const side = cell * SIZE;
  const fontFor = (v) => Math.round(cell * (v >= 1000 ? 0.27 : v >= 100 ? 0.33 : 0.4));

  return (
    <GameFrame
      rootRef={rootRef}
      className="gm-2048"
      title="2048"
      stats={[['Score', score], ['Best', highScore]]}
      actions={<GameButton icon="restart" onClick={startGame}>New game</GameButton>}
      stageRef={stageRef}
      stage={(
        <div className="gm-board g2-board" style={{ width: side + 8, height: side + 8, padding: 4 }} {...swipeHandlers(move)}
          role="grid" aria-label={`2048 board, score ${score}`}>
          {grid.map((row, i) => (
            <div key={i} role="row" style={{ display: 'contents' }}>
              {row.map((v, j) => (
                  <div key={j} role="gridcell" className="g2-cell" aria-label={v ? String(v) : 'empty'}>
                    {v !== 0 && (
                      <span key={v} className="g2-tile" data-v={Math.min(v, 2048)} style={{ fontSize: fontFor(v) }}>{v}</span>
                    )}
                  </div>
              ))}
            </div>
          ))}
          {gameState === 'won' && <GameOverlay title="2048" detail={`You made the tile, score ${score}`} action="Play again" onAction={startGame} />}
          {gameState === 'lost' && <GameOverlay title="No moves left" detail={`Score ${score}`} action="Play again" onAction={startGame} />}
        </div>
      )}
      hint={{ keys: 'Arrows slide the tiles, equal tiles merge', touch: 'Swipe on the board, equal tiles merge' }}
    />
  );
};

export default Game2048;
