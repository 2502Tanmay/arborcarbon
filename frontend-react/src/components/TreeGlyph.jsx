import React from 'react';
import { GLYPHS, speciesShape } from '../utils/treeIcons';

/** Inline SVG of the species marker shape, for legends and tables. */
export default function TreeGlyph({ species, size = 14, className = '' }) {
  return (
    <svg
      className={`tree-glyph ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={species || 'Tree'}
    >
      <g dangerouslySetInnerHTML={{ __html: GLYPHS[speciesShape(species)] }} />
    </svg>
  );
}
