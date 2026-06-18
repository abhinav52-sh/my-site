import React, { useState, useRef, useEffect } from 'react';
import { useOS } from '../context/OSContext';
import { fileSystem } from '../data/filesystem';
import { maxIconRows, getLayoutMetrics } from '../utils/layout';

const GRID_W = 100;
const GRID_H = 110;
const MARGIN_X = 20;
const MARGIN_Y = 20;

const gridToPixel = (col, row) => ({
  x: MARGIN_X + col * GRID_W,
  y: MARGIN_Y + row * GRID_H,
});

const Desktop = () => {
  const { openApp, hiddenApps, desktopIcons, moveIcon, layoutMode } = useOS();
  // Reserve exactly what the current layout's chrome occupies (shared metrics)
  const { menuBar: topOffset, taskbar } = getLayoutMetrics(layoutMode);
  const bottomReserve = taskbar + 8;

  const [draggingId, setDraggingId] = useState(null);
  const [dragPixel, setDragPixel] = useState({ x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);

  const handleMouseDown = (e, id, col, row) => {
    e.stopPropagation();
    const { x, y } = gridToPixel(col, row);
    setDraggingId(id);
    setDragPixel({ x, y });
    setDragOffset({ x: e.clientX - x, y: e.clientY - y });
    isDraggingRef.current = false;
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (draggingId) {
        isDraggingRef.current = true;
        setDragPixel({
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y,
        });
      }
    };

    const handleMouseUp = () => {
      if (draggingId) {
        const { x, y } = dragPixel;

        let col = Math.round((x - MARGIN_X) / GRID_W);
        let row = Math.round((y - MARGIN_Y) / GRID_H);

        const maxRows = maxIconRows(layoutMode);
        col = Math.max(0, col);
        row = Math.max(0, Math.min(maxRows - 1, row));

        const isOccupied = (c, r, excludeId) =>
          desktopIcons.some(icon => icon.id !== excludeId && icon.col === c && icon.row === r);

        if (isOccupied(col, row, draggingId)) {
          let found = false;
          let radius = 1;
          while (!found && radius < 20) {
            for (let dy = -radius; dy <= radius && !found; dy++) {
              for (let dx = -radius; dx <= radius && !found; dx++) {
                if (Math.abs(dx) === radius || Math.abs(dy) === radius) {
                  const tc = col + dx;
                  const tr = row + dy;
                  if (tc >= 0 && tr >= 0 && tr < maxRows && !isOccupied(tc, tr, draggingId)) {
                    col = tc;
                    row = tr;
                    found = true;
                  }
                }
              }
            }
            radius++;
          }
        }

        moveIcon(draggingId, col, row);
        setDraggingId(null);
        setTimeout(() => { isDraggingRef.current = false; }, 100);
      }
    };

    if (draggingId) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingId, dragOffset, dragPixel, desktopIcons, moveIcon]);

  const handleClick = (id) => {
    if (!isDraggingRef.current) openApp(id);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: `calc(100vh - ${bottomReserve}px - ${topOffset}px)`, marginTop: topOffset, overflow: 'hidden' }}>
      {desktopIcons
        .filter(icon => !hiddenApps.includes(icon.id))
        .map(icon => {
          const pos = (icon.id === draggingId)
            ? dragPixel
            : gridToPixel(icon.col, icon.row);

          return (
            <div
              key={icon.id}
              className="desktop-icon"
              onMouseDown={(e) => handleMouseDown(e, icon.id, icon.col, icon.row)}
              onClick={() => handleClick(icon.id)}
              data-context="icon"
              data-id={icon.id}
              style={{
                position: 'absolute',
                top: pos.y,
                left: pos.x,
                width: '90px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: 'pointer',
                padding: '10px',
                borderRadius: '8px',
                transition: draggingId === icon.id ? 'none' : 'top 0.2s cubic-bezier(0.25, 1, 0.5, 1), left 0.2s cubic-bezier(0.25, 1, 0.5, 1)',
                zIndex: draggingId === icon.id ? 999 : 1,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <img
                src={fileSystem[icon.id].icon}
                style={{ width: '48px', height: '48px', marginBottom: '5px', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.6))', pointerEvents: 'none' }}
                alt="icon"
              />
              <span style={{ fontSize: '13px', textShadow: '0 2px 4px rgba(0,0,0,0.9)', textAlign: 'center', color: 'white', lineHeight: '1.2', pointerEvents: 'none' }}>
                {fileSystem[icon.id].title}
              </span>
            </div>
          );
        })}
    </div>
  );
};

export default Desktop;
