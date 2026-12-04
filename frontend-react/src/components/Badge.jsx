import React from 'react';

const LABELS = {
  AI_PREDICTED: 'AI predicted',
  DEVICE_GPS: 'device GPS',
  MAP_PICK: 'map pick',
  MANUAL: 'manual entry',
  UNCHECKED: 'not checked',
  EST: 'estimated',
};

export default function Badge({ value, label }) {
  if (!value) return <span className="muted">not set</span>;
  const display = label || LABELS[value] || String(value).replace(/_/g, ' ').toLowerCase();
  const cls = String(value).replace(/\s+/g, '_');
  return <span className={`badge b-${cls}`}>{display}</span>;
}
