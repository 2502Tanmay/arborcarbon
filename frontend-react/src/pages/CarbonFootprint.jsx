import React, { useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { formatMass, formatNumber } from '../utils/format';
import {
  CATEGORIES,
  KG_CO2_PER_CAR_KM,
  KG_CO2_PER_PERSON_DAY,
  KG_CO2_PER_TREE_YEAR,
  factorLabel,
  getCategory,
  getMode,
  quantityLabel,
} from '../data/footprint';

const initialModes = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.modes[0].id]));
const initialQuantities = Object.fromEntries(CATEGORIES.map((c) => [c.id, '']));

export default function CarbonFootprint() {
  const [activeId, setActiveId] = useState(CATEGORIES[0].id);
  const [modes, setModes] = useState(initialModes);
  const [quantities, setQuantities] = useState(initialQuantities);
  const [entries, setEntries] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const category = getCategory(activeId);
  const mode = getMode(category, modes[activeId]);
  const quantity = quantities[activeId];

  const totals = useMemo(() => {
    const kg = entries.reduce((sum, e) => sum + e.kg, 0);
    const byCategory = CATEGORIES.map((c) => ({
      ...c,
      kg: entries.filter((e) => e.categoryId === c.id).reduce((sum, e) => sum + e.kg, 0),
    })).filter((c) => c.kg > 0);
    return { kg, byCategory };
  }, [entries]);

  function selectCategory(id) {
    setActiveId(id);
    setError('');
    setResult(null);
  }

  function onTabKeyDown(event) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = CATEGORIES.findIndex((c) => c.id === activeId);
    const next = CATEGORIES[(index + step + CATEGORIES.length) % CATEGORIES.length];
    selectCategory(next.id);
  }

  function calculate(event) {
    event.preventDefault();
    setError('');
    const value = Number(quantity);
    if (!String(quantity).trim() || Number.isNaN(value) || value <= 0) {
      setResult(null);
      setError(`Enter a quantity of ${category.unitPlural} above zero to calculate.`);
      return;
    }
    const kg = value * mode.factor;
    const entry = {
      key: `${category.id}-${mode.id}-${Date.now()}`,
      categoryId: category.id,
      categoryLabel: category.label,
      icon: category.icon,
      activity: mode.label,
      qtyText: quantityLabel(category, value),
      factorText: factorLabel(mode, category.unit),
      kg,
    };
    setEntries((prev) => [entry, ...prev]);
    setResult(entry);
    setQuantities((prev) => ({ ...prev, [category.id]: '' }));
  }

  function resetForm() {
    setQuantities((prev) => ({ ...prev, [category.id]: '' }));
    setError('');
    setResult(null);
  }

  function removeEntry(key) {
    setEntries((prev) => prev.filter((e) => e.key !== key));
    setResult((prev) => (prev && prev.key === key ? null : prev));
  }

  function clearAll() {
    setEntries([]);
    setResult(null);
    setQuantities(initialQuantities);
    setError('');
  }

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Carbon Footprint Calculator</h1>
          <p>
            Estimate emissions from travel, shopping, meals and screen time, using India-specific
            emission factors. Totals stay in this browser session only.
          </p>
        </div>
        <div className="pagehead-actions">
          <button type="button" className="btn sec2" onClick={clearAll} disabled={!entries.length}>
            <Icon name="close" size={14} />
            Clear session
          </button>
        </div>
      </div>

      <div className="cft-tabs" role="tablist" aria-label="Activity category">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            id={`cft-tab-${c.id}`}
            aria-selected={c.id === activeId}
            aria-controls="cft-panel"
            tabIndex={c.id === activeId ? 0 : -1}
            className="cft-tab"
            onClick={() => selectCategory(c.id)}
            onKeyDown={onTabKeyDown}
          >
            <Icon name={c.icon} size={19} />
            <span>{c.label}</span>
          </button>
        ))}
      </div>

      <div className="grid cft-grid mt" id="cft-panel" role="tabpanel" aria-labelledby={`cft-tab-${category.id}`}>
        <form className="card" onSubmit={calculate}>
          <h2>{category.label}</h2>
          <p className="muted">{category.blurb}</p>

          <div className="f mt">
            <label htmlFor="cft-mode">{category.modeLabel}</label>
            <select
              id="cft-mode"
              value={mode.id}
              onChange={(e) => {
                setModes((prev) => ({ ...prev, [category.id]: e.target.value }));
                setResult(null);
                setError('');
              }}
            >
              {category.modes.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
            <p className="cft-hint">{mode.hint}</p>
          </div>

          <div className="cft-factor">
            <span>Emission factor</span>
            <b>{factorLabel(mode, category.unit)}</b>
          </div>

          <div className="f mt">
            <label htmlFor="cft-qty">{category.qtyLabel}</label>
            <input
              id="cft-qty"
              type="number"
              inputMode="decimal"
              min="0"
              step={category.step}
              placeholder={category.placeholder}
              value={quantity}
              onChange={(e) => {
                setQuantities((prev) => ({ ...prev, [category.id]: e.target.value }));
                setError('');
              }}
            />
          </div>

          {error && <div className="err">{error}</div>}

          <div className="cft-actions">
            <button type="submit" className="btn">
              <Icon name="carbon" size={14} />
              Calculate emission
            </button>
            <button type="button" className="btn sec2" onClick={resetForm}>Reset</button>
          </div>
        </form>

        <div className="card">
          <h2>Your estimate</h2>
          {result ? (
            <>
              <div className="cft-figure">
                <span className="l">Latest entry</span>
                <b>{formatMass(result.kg)}</b>
                <span className="s">CO₂e</span>
              </div>
              <dl className="kv mt">
                <dt>Activity</dt>
                <dd>{result.activity}</dd>
                <dt>Quantity</dt>
                <dd>{result.qtyText}</dd>
                <dt>Factor</dt>
                <dd>{result.factorText}</dd>
              </dl>
              <div className="carbon-panel mt">
                <div className="carbon-line">
                  <span>Trees for one year at {KG_CO2_PER_TREE_YEAR} kg each</span>
                  <b>{formatNumber(result.kg / KG_CO2_PER_TREE_YEAR, 2)}</b>
                </div>
                <div className="carbon-line">
                  <span>Same as driving (km)</span>
                  <b>{formatNumber(result.kg / KG_CO2_PER_CAR_KM, 0)}</b>
                </div>
                <div className="carbon-line">
                  <span>Share of one Indian resident's day ({KG_CO2_PER_PERSON_DAY} kg)</span>
                  <b>{formatNumber((result.kg / KG_CO2_PER_PERSON_DAY) * 100, 0)}%</b>
                </div>
              </div>
            </>
          ) : (
            <div className="cft-empty">
              <Icon name="carbon" size={22} />
              <p>
                Choose a mode, enter a quantity and press <b>Calculate emission</b>. Each
                calculation is added to the session total below.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="card card-flush mt">
        <div className="section-head" style={{ padding: '16px 18px 12px' }}>
          <h2>Session total</h2>
          <span className="hint">{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</span>
        </div>
        {entries.length ? (
          <>
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Activity</th>
                    <th>Quantity</th>
                    <th className="num">kg CO₂e</th>
                    <th className="num">Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.key}>
                      <td>
                        <span className="cft-rowcat">
                          <Icon name={e.icon} size={14} />
                          {e.categoryLabel}
                        </span>
                      </td>
                      <td>{e.activity}</td>
                      <td>{e.qtyText}</td>
                      <td className="num">{formatNumber(e.kg, 2)}</td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => removeEntry(e.key)}
                          aria-label={`Remove ${e.activity}`}
                        >
                          <Icon name="close" size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan="3"><b>Total</b></td>
                    <td className="num"><b>{formatNumber(totals.kg, 2)} kg</b></td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="cft-breakdown">
              {totals.byCategory.map((c) => (
                <div className="hbar" key={c.id}>
                  <span className="nm">{c.label}</span>
                  <span className="t">
                    <i style={{ width: `${(c.kg / totals.kg) * 100}%`, background: 'linear-gradient(90deg, var(--moss), var(--brand))' }} />
                  </span>
                  <span className="n">{formatNumber((c.kg / totals.kg) * 100, 0)}%</span>
                </div>
              ))}
            </div>
            <p className="cft-foot">
              Session total of {formatMass(totals.kg)} CO₂e, offset by about{' '}
              {formatNumber(totals.kg / KG_CO2_PER_TREE_YEAR, 1)} tree-years of growth.
            </p>
          </>
        ) : (
          <p className="muted" style={{ padding: '0 18px 18px' }}>
            No entries yet. Calculations you run above are listed here with their running total.
          </p>
        )}
      </div>

      <div className="card mt">
        <h2>How the numbers are built</h2>
        <ul className="cft-notes">
          <li>Each activity is quantity × factor, in kg CO₂e. Factors are per passenger-kilometre, item, serving, unit or hour as labelled.</li>
          <li>Electricity uses the Central Electricity Authority grid factor of 0.71 kg CO₂e/kWh, so an electric car is not zero.</li>
          <li>Electronics and clothing factors are embodied emissions from manufacture, not the electricity used at home.</li>
          <li>Tree equivalence assumes 21 kg CO₂ absorbed per mature tree per year; a person-day assumes India's 1.9 t annual average.</li>
          <li>Household totals from this calculator are indicative, not a substitute for a measured inventory or a life-cycle assessment.</li>
        </ul>
      </div>
    </div>
  );
}
