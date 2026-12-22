import React, { useState, useEffect, useRef } from 'react';
import { GameFrame, GameButton, GameOverlay } from './GameParts';
import { safeSet, useFitCells } from './gameKit';

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6]             // diagonals
];

const checkWinner = (squares) => {
  for (let i = 0; i < WIN_LINES.length; i++) {
    const [a, b, c] = WIN_LINES[i];
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return { winner: squares[a], line: WIN_LINES[i] };
    }
  }
  return null;
};

// AI strategy: win > block > center > random corner > random cell
const pickAIMove = (currentBoard) => {
  const emptyIndices = currentBoard
    .map((cell, idx) => cell === null ? idx : null)
    .filter(idx => idx !== null);

  if (emptyIndices.length === 0) return null;

  for (let idx of emptyIndices) {
    const testBoard = [...currentBoard];
    testBoard[idx] = 'O';
    if (checkWinner(testBoard)?.winner === 'O') return idx;
  }

  for (let idx of emptyIndices) {
    const testBoard = [...currentBoard];
    testBoard[idx] = 'X';
    if (checkWinner(testBoard)?.winner === 'X') return idx;
  }

  if (emptyIndices.includes(4)) return 4;

  const corners = [0, 2, 6, 8].filter(idx => emptyIndices.includes(idx));
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];

  return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
};

const MarkX = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true"><path className="ttt-x" d="M6 6 34 34M34 6 6 34" fill="none" strokeWidth="9" strokeLinecap="round" /></svg>
);
const MarkO = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true"><circle className="ttt-o" cx="20" cy="20" r="15" fill="none" strokeWidth="9" /></svg>
);

const TicTacToe = () => {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState(true);
  const [winner, setWinner] = useState(null);
  const [winningLine, setWinningLine] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [scores, setScores] = useState(() => {
    try {
      const saved = localStorage.getItem('tictactoeScores');
      return saved ? JSON.parse(saved) : { X: 0, O: 0, draws: 0 };
    } catch { return { X: 0, O: 0, draws: 0 }; }
  });
  const [stageRef, cell] = useFitCells(3, 3, { max: 120, min: 60, extra: 20 });
  const aiTimer = useRef(null);
  const resultTimer = useRef(null);
  useEffect(() => () => { clearTimeout(aiTimer.current); clearTimeout(resultTimer.current); }, []);

  const updateScores = (result) => {
    const newScores = { ...scores };
    if (result === 'draw') newScores.draws++;
    else newScores[result]++;
    setScores(newScores);
    safeSet('tictactoeScores', JSON.stringify(newScores));
  };

  const finish = (squares) => {
    const result = checkWinner(squares);
    const done = result || squares.every(c => c !== null);
    if (!done) return false;
    if (result) {
      setWinner(result.winner);
      setWinningLine(result.line);
      updateScores(result.winner);
    } else {
      setWinner('draw');
      updateScores('draw');
    }
    // Let the winning line show before the result covers the board.
    resultTimer.current = setTimeout(() => setShowResult(true), 900);
    return true;
  };

  const handleClick = (index) => {
    if (board[index] || winner || !isXNext) return;
    const newBoard = [...board];
    newBoard[index] = 'X';
    setBoard(newBoard);
    setIsXNext(false);
    if (finish(newBoard)) return;
    aiTimer.current = setTimeout(() => {
      const idx = pickAIMove(newBoard);
      if (idx === null) return;
      const next = [...newBoard];
      next[idx] = 'O';
      setBoard(next);
      setIsXNext(true);
      finish(next);
    }, 500);
  };

  const resetGame = () => {
    clearTimeout(aiTimer.current);
    clearTimeout(resultTimer.current);
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinner(null);
    setWinningLine([]);
    setShowResult(false);
  };

  const resetScores = () => {
    const newScores = { X: 0, O: 0, draws: 0 };
    setScores(newScores);
    safeSet('tictactoeScores', JSON.stringify(newScores));
  };

  const result = winner === 'draw' ? 'Draw' : winner === 'X' ? 'You win' : 'Computer wins';
  const side = cell * 3 + 16;

  return (
    <GameFrame
      className="gm-ttt"
      title="Tic tac toe"
      stats={[['You', scores.X], ['Computer', scores.O], ['Draws', scores.draws]]}
      actions={(
        <>
          <GameButton icon="restart" onClick={resetGame}>New game</GameButton>
          <GameButton icon="trash" label="Reset scores" onClick={resetScores} />
        </>
      )}
      stageRef={stageRef}
      stage={(
        <div className="gm-board ttt-board" style={{ width: side, height: side }} role="grid" aria-label="Tic tac toe board">
          {[0, 1, 2].map(r => (
            <div key={r} role="row" style={{ display: 'contents' }}>
              {[0, 1, 2].map(c => {
                const index = r * 3 + c;
                const mark = board[index];
                const playable = !mark && !winner && isXNext;
                return (
                  <button
                    key={index}
                    type="button"
                    role="gridcell"
                    className={winningLine.includes(index) ? 'ttt-cell is-win' : 'ttt-cell'}
                    aria-disabled={!playable}
                    aria-label={`Row ${r + 1}, column ${c + 1}: ${mark || 'empty'}`}
                    onClick={() => handleClick(index)}
                  >
                    {mark === 'X' && <MarkX />}
                    {mark === 'O' && <MarkO />}
                  </button>
                );
              })}
            </div>
          ))}
          {showResult && <GameOverlay title={result} detail={`You ${scores.X}, Computer ${scores.O}, Draws ${scores.draws}`} action="Play again" onAction={resetGame} />}
        </div>
      )}
      hint={{
        keys: winner ? 'Round over' : isXNext ? 'Your turn. You are X.' : 'The computer is thinking',
        touch: winner ? 'Round over' : isXNext ? 'Your turn. You are X.' : 'The computer is thinking',
      }}
    />
  );
};

export default TicTacToe;
