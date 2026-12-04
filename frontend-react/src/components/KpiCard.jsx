import React from 'react';

export default function KpiCard({ label, value, sub }) {
  return (
    <div className="card kpi">
      <span className="l">{label}</span>
      <span className="v">{value}</span>
      {sub && <span className="s">{sub}</span>}
    </div>
  );
}
