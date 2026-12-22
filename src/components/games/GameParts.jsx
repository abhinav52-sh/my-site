import React from 'react';
import Icon from '../Icon';
import { isCoarsePointer } from '../../utils/swipe';
import './games.css';

// The one frame every mini game uses: figures and buttons on
// top, the board centred in the space left, one hint line underneath.
export const GameFrame = ({ rootRef, title, stats = [], actions, stageRef, stage, controls, hint, className = '' }) => (
  <div ref={rootRef} className={`app gm ${className}`}>
    <div className="gm-in">
      <div className="gm-top">
        <h2 className="sr-only">{title}</h2>
        <dl className="gm-stats">
          {stats.map(([label, value]) => (
            <div key={label} className="gm-stat">
              <dt className="label">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {actions && <div className="gm-actions">{actions}</div>}
      </div>
      <div className="gm-stage" ref={stageRef}>{stage}</div>
      {controls}
      {hint && <p className="gm-hint">{isCoarsePointer ? hint.touch : hint.keys}</p>}
    </div>
  </div>
);

export const GameButton = ({ icon, children, label, ...rest }) => (
  <button type="button" className="btn btn--quiet gm-btn" aria-label={label} title={label} {...rest}>
    {icon && <Icon name={icon} size={18} />}
    {children}
  </button>
);

// Paused / game over / win: text over a scrim on the board, one button.
export const GameOverlay = ({ title, detail, action, onAction, live = true }) => (
  <div className="gm-scrim" role={live ? 'status' : undefined}>
    <p className="display gm-scrim-title">{title}</p>
    {detail && <p className="gm-scrim-detail">{detail}</p>}
    {action && <button type="button" className="btn btn--primary" onClick={onAction}>{action}</button>}
  </div>
);

// On-screen arrows for touch (Maze D-pad, Tetris row). `keys` is a list of
// [label, glyph, handler]; null leaves a gap in the grid.
export const TouchPad = ({ keys, columns = 3, label }) => (
  <div className="gm-pad" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${columns}, 64px)` }}>
    {keys.map((k, i) => (k ? (
      <button key={k[0]} type="button" className="btn gm-pad-btn" aria-label={k[0]} onClick={k[2]}>
        <Icon name={k[1]} size={22} />
      </button>
    ) : <span key={`gap-${i}`} />))}
  </div>
);
