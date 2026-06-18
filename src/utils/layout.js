// Screen real-estate occupied by the chrome of each taskbar layout.
// Single source of truth for window maximize/snap/drag bounds.
export const getLayoutMetrics = (layoutMode) => {
  const menuBar = layoutMode === 'macos' ? 28 : 0; // macOS top menu bar height
  // Space the taskbar/dock claims from the bottom of the viewport
  const taskbar = layoutMode === 'macos' ? 76 : layoutMode === 'win11' ? 62 : 56;
  return { menuBar, taskbar };
};

export const ICON_CELL = 110; // desktop icon grid row height (px)

// How many icon rows fit above the current layout's taskbar without clipping
// the last label. Layout-aware so each layout fills its own available height.
// (-20 covers the 20px top margin plus a little label slack.)
export const maxIconRows = (layoutMode = 'default') => {
  const { menuBar, taskbar } = getLayoutMetrics(layoutMode);
  return Math.max(1, Math.floor((window.innerHeight - menuBar - taskbar - 20) / ICON_CELL));
};
