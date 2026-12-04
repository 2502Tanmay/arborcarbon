import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';

export default function TreeAssessment() {
  const [trees, setTrees] = useState([]);
  const [treeId, setTreeId] = useState('');
  const [heightM, setHeightM] = useState('');
  const [girthCm, setGirthCm] = useState('');
  const [dbhCm, setDbhCm] = useState('');
  const [leafCondition, setLeafCondition] = useState('GOOD');
  const [branchCondition, setBranchCondition] = useState('GOOD');
  const [trunkCondition, setTrunkCondition] = useState('GOOD');
  const [overallCondition, setOverallCondition] = useState('HEALTHY');
  const navigate = useNavigate();

  useEffect(() => {
    apiClient.get('/api/trees?size=100').then((res) => setTrees(res.data.items));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!treeId) return alert('Select a tree');
    if (heightM && (Number(heightM) <= 0 || Number(heightM) > 60)) {
      return alert(`Height ${heightM} m is implausible. Enter the height in metres (maximum 60 m), not centimetres.`);
    }
    if (dbhCm && (Number(dbhCm) <= 0 || Number(dbhCm) > 400)) {
      return alert(`DBH ${dbhCm} cm is implausible. Enter DBH (not girth) in centimetres, at most 400 cm.`);
    }
    try {
      await apiClient.post(`/api/trees/${treeId}/assessments`, {
        measurement: heightM ? {
          height_m: Number(heightM),
          girth_cm: girthCm ? Number(girthCm) : null,
          dbh_cm: dbhCm ? Number(dbhCm) : null,
        } : null,
        health: {
          leaf_condition: leafCondition,
          branch_condition: branchCondition,
          trunk_condition: trunkCondition,
          overall_condition: overallCondition,
        },
      });
      navigate(`/tree/${treeId}`);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Tree Assessment</h1>
          <p>Record a new measurement and/or health assessment for a registered tree</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="card">
        <div className="f">
          <label>Tree *</label>
          <select value={treeId} onChange={(e) => setTreeId(e.target.value)} required>
            <option value="">Select a tree</option>
            {trees.map((t) => (
              <option key={t.id} value={t.id}>{t.treeCode} - {t.commonName || t.scientificName}</option>
            ))}
          </select>
        </div>

        <h3 className="mt">New Measurement</h3>
        <div className="row">
          <div className="f">
            <label>Height (m)</label>
            <input type="number" step="0.1" min="0" max="60" value={heightM} onChange={(e) => setHeightM(e.target.value)} />
          </div>
          <div className="f">
            <label>Girth (cm)</label>
            <input type="number" step="0.1" value={girthCm} onChange={(e) => setGirthCm(e.target.value)} />
          </div>
          <div className="f">
            <label>DBH (cm)</label>
            <input type="number" step="0.1" value={dbhCm} onChange={(e) => setDbhCm(e.target.value)} />
          </div>
        </div>

        <h3 className="mt">Health Condition</h3>
        <div className="row">
          <div className="f">
            <label>Leaf Condition</label>
            <select value={leafCondition} onChange={(e) => setLeafCondition(e.target.value)}>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
              <option value="POOR">Poor</option>
            </select>
          </div>
          <div className="f">
            <label>Overall Condition</label>
            <select value={overallCondition} onChange={(e) => setOverallCondition(e.target.value)}>
              <option value="HEALTHY">HEALTHY</option>
              <option value="MODERATE">MODERATE</option>
              <option value="UNHEALTHY">UNHEALTHY</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
        </div>

        <div className="actions mt">
          <button className="btn" type="submit">Save assessment</button>
        </div>
      </form>
    </div>
  );
}
