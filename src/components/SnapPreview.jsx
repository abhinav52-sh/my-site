import React from 'react';

// Where a dragged window will land if released here (edge snap).
const SnapPreview = ({ rect, z }) => (
  <div className="snap-preview" aria-hidden="true"
    style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: z }} />
);

export default SnapPreview;
