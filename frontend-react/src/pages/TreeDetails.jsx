import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import apiClient, { getImageUrl } from '../api/client';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import TreeMap from '../components/TreeMap';
import { useAuth } from '../context/AuthContext';
import { formatNumber, formatMass, formatDate } from '../utils/format';

export default function TreeDetails() {
  const { id } = useParams();
  const [tree, setTree] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approveModal, setApproveModal] = useState(false);
  const [rejectModal, setRejectModal] = useState(false);
  const [comment, setComment] = useState('');
  const [uploadType, setUploadType] = useState('FULL_TREE');
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  const loadTree = () => {
    apiClient.get(`/api/trees/${id}`)
      .then((res) => setTree(res.data))
      .catch((err) => alert(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTree();
  }, [id]);

  if (loading || !tree) return <div className="card">Loading tree details...</div>;

  const isMgr = user && ['ADMIN', 'ORG_MANAGER'].includes(user.role);
  const canDelete = isMgr || (tree.canEdit && tree.status === 'DRAFT');
  const hasLocation = Number.isFinite(Number(tree.latitude)) && Number.isFinite(Number(tree.longitude)) && tree.latitude != null;

  const handleSubmit = async () => {
    await apiClient.post(`/api/trees/${id}/submit`);
    loadTree();
  };

  const handleApprove = async () => {
    await apiClient.post(`/api/trees/${id}/review`, { decision: 'APPROVE', comment });
    setApproveModal(false);
    loadTree();
  };

  const handleReject = async () => {
    await apiClient.post(`/api/trees/${id}/review`, { decision: 'REJECT', comment });
    setRejectModal(false);
    loadTree();
  };

  const handleDelete = async () => {
    const message = tree.status === 'DRAFT'
      ? 'Delete this tree permanently?'
      : `Delete this ${tree.status.toLowerCase()} tree permanently? This also removes its measurements, health assessments, carbon records and photos.`;
    if (window.confirm(message)) {
      try {
        await apiClient.delete(`/api/trees/${id}`);
        navigate('/inventory');
      } catch (err) {
        alert(err.message);
      }
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = reader.result.split(',')[1];
      setUploading(true);
      try {
        await apiClient.post(`/api/trees/${id}/images`, {
          image_type: uploadType,
          data_base64: b64,
        });
        loadTree();
      } catch (err) {
        alert(err.message);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteImage = async (image) => {
    if (!window.confirm(`Delete this ${image.imageType.replace(/_/g, ' ').toLowerCase()} photo?`)) return;
    try {
      await apiClient.delete(`/api/images/${image.id}`);
      loadTree();
    } catch (err) {
      alert(err.message);
    }
  };

  const measurements = tree.measurements || [];
  const healthHistory = tree.healthHistory || [];
  const carbonHistory = tree.carbonHistory || [];
  const aiPredictions = tree.aiPredictions || [];

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>{tree.treeCode}</h1>
          <p>{tree.commonName} <i>({tree.scientificName})</i></p>
        </div>
        <div className="flex">
          {tree.canEdit && (
            <Link to={`/trees/edit/${tree.id}`} className="btn sec2">Edit</Link>
          )}
          {tree.canContribute && tree.status !== 'DRAFT' && (
            <Link to={`/assess/${tree.id}`} className="btn sec2">New assessment</Link>
          )}
          {tree.canEdit && ['DRAFT', 'REJECTED'].includes(tree.status) && (
            <button className="btn" onClick={handleSubmit}>Submit for approval</button>
          )}
          {isMgr && tree.status === 'SUBMITTED' && (
            <>
              <button className="btn" onClick={() => setApproveModal(true)}>Approve</button>
              <button className="btn danger" onClick={() => setRejectModal(true)}>Reject</button>
            </>
          )}
          {canDelete && (
            <button className="btn danger" onClick={handleDelete}>Delete</button>
          )}
        </div>
      </div>

      {tree.status === 'REJECTED' && (
        <div className="err"><b>Rejected:</b> {tree.reviewComment}</div>
      )}

      <div className="grid g3">
        <div className="card">
          <h2>Identification</h2>
          <dl className="kv">
            <dt>Species</dt><dd>{tree.commonName || ''} <i>{tree.scientificName}</i></dd>
            <dt>Species source</dt><dd><Badge value={tree.speciesSource} /></dd>
            <dt>Status</dt><dd><Badge value={tree.status} /></dd>
            <dt>Project</dt><dd>{tree.projectName}</dd>
            <dt>City / area</dt><dd>{[tree.city, tree.area].filter(Boolean).join(' · ') || '–'}</dd>
            <dt>Location note</dt><dd>{tree.locationText || '–'}</dd>
            <dt>Registered by</dt><dd>{tree.registeredByName}</dd>
            <dt>Registered at</dt><dd>{formatDate(tree.createdAt)}</dd>
          </dl>
        </div>

        <div className="card">
          <h2>Latest measurements</h2>
          <dl className="kv">
            <dt>Height</dt><dd>{formatNumber(tree.heightM)} m</dd>
            <dt>DBH</dt><dd>{formatNumber(tree.dbhCm, 2)} cm</dd>
            <dt>Girth</dt><dd>{formatNumber(tree.girthCm)} cm</dd>
            <dt>Canopy width</dt><dd>{tree.canopyWidthM ? `${formatNumber(tree.canopyWidthM)} m` : '–'}</dd>
            <dt>Age</dt><dd>{formatNumber(tree.ageYears)} yrs {tree.ageSource ? `(${tree.ageSource.toLowerCase()})` : ''}</dd>
            <dt>Measured on</dt><dd>{tree.measuredOn || '–'}</dd>
            <dt>Source</dt><dd><Badge value={tree.measSource} /></dd>
          </dl>
        </div>

        <div className="card">
          <h2>Health &amp; Carbon</h2>
          <dl className="kv">
            <dt>Condition</dt><dd><Badge value={tree.overallCondition} /></dd>
            <dt>Leaf / branch / trunk</dt>
            <dd>{[tree.leafCondition, tree.branchCondition, tree.trunkCondition].filter(Boolean).join(' / ') || '–'}</dd>
            <dt>Total Biomass</dt><dd>{formatMass(tree.totalBiomassKg)}</dd>
            <dt>Carbon stored</dt><dd>{formatMass(tree.carbonKg)}</dd>
            <dt>CO₂ equivalent</dt><dd>{formatMass(tree.co2eKg)}</dd>
            <dt>Annual seq.</dt><dd>{formatMass(tree.annualCo2eKg)}/yr</dd>
            <dt>Data quality</dt><dd><Badge value={tree.dataQuality} /></dd>
          </dl>
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <h2>Location</h2>
          {hasLocation ? (
            <>
              <TreeMap
                points={[{
                  id: tree.id,
                  lat: Number(tree.latitude),
                  lng: Number(tree.longitude),
                  health: tree.overallCondition,
                  code: tree.treeCode,
                  species: tree.commonName || tree.scientificName,
                }]}
                heightClass="map mini"
                zoom={17}
              />
              <dl className="kv mt">
                <dt>Coordinates</dt><dd className="mono">{tree.latitude}, {tree.longitude}</dd>
                <dt>Source</dt><dd><Badge value={tree.locationSource} /></dd>
                <dt>GPS accuracy</dt><dd>{tree.gpsAccuracyM ? `${formatNumber(tree.gpsAccuracyM)} m` : '–'}</dd>
              </dl>
            </>
          ) : (
            <p className="muted">No GPS location recorded for this tree.</p>
          )}
        </div>

        <div className="card">
          <h2>Photograph Gallery</h2>
          {tree.images && tree.images.length > 0 ? (
            <div className="gallery">
              {tree.images.map((im) => (
                <figure key={im.id}>
                  <img
                    src={getImageUrl(im.id)}
                    alt={im.imageType}
                    onClick={() => window.open(getImageUrl(im.id), '_blank')}
                  />
                  {tree.canContribute && (
                    <div className="gallery-actions">
                      <button type="button" onClick={() => handleDeleteImage(im)} title="Delete photo">✕</button>
                    </div>
                  )}
                  <figcaption>
                    {im.imageType.replace(/_/g, ' ')} - <Badge value={im.qualityStatus} />
                    {im.qualityDetail && <div>{im.qualityDetail}</div>}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="muted">No photographs uploaded yet.</p>
          )}

          {tree.canContribute && (
            <div className="flex mt">
              <select value={uploadType} onChange={(e) => setUploadType(e.target.value)} style={{ width: 180 }}>
                <option value="FULL_TREE">Full tree</option>
                <option value="TRUNK_BARK">Trunk &amp; bark</option>
                <option value="LEAVES_CANOPY">Leaves &amp; canopy</option>
                <option value="SURROUNDINGS">Surroundings</option>
              </select>
              <input type="file" accept="image/*" onChange={handleFileUpload} disabled={uploading} />
              {uploading && <span className="muted">Uploading…</span>}
            </div>
          )}
        </div>
      </div>

      <div className="card mt">
        <h2>Assessment history</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Assessed at</th>
                <th>Overall</th>
                <th>Leaf</th>
                <th>Branch</th>
                <th>Trunk</th>
                <th>Pest</th>
                <th>Disease</th>
                <th>Source</th>
                <th>By</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {healthHistory.map((h) => (
                <tr key={h.id}>
                  <td>{formatDate(h.assessedAt)}</td>
                  <td><Badge value={h.overallCondition} /></td>
                  <td>{h.leafCondition}</td>
                  <td>{h.branchCondition}</td>
                  <td>{h.trunkCondition}</td>
                  <td>{h.pestDamage ? 'Yes' : 'No'}</td>
                  <td>{h.diseaseSymptoms ? 'Yes' : 'No'}</td>
                  <td><Badge value={h.dataSource} /></td>
                  <td>{h.assessedByName}</td>
                  <td className="muted">{h.notes || '–'}</td>
                </tr>
              ))}
              {!healthHistory.length && (
                <tr><td colSpan="10" className="muted">No health assessments recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt">
        <h2>Measurement history</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Measured on</th>
                <th>Height (m)</th>
                <th>DBH (cm)</th>
                <th>Girth (cm)</th>
                <th>Canopy (m)</th>
                <th>Age (yr)</th>
                <th>Multi-stem</th>
                <th>Source</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {measurements.map((m) => (
                <tr key={m.id}>
                  <td>{m.measuredOn || '–'}</td>
                  <td>{formatNumber(m.heightM, 2)}</td>
                  <td>{formatNumber(m.dbhCm, 2)}</td>
                  <td>{formatNumber(m.girthCm, 2)}</td>
                  <td>{m.canopyWidthM ? formatNumber(m.canopyWidthM, 2) : '–'}</td>
                  <td>{formatNumber(m.ageYears, 1)} ({m.ageSource?.toLowerCase()})</td>
                  <td>{m.multiStem ? 'Yes' : 'No'}</td>
                  <td><Badge value={m.dataSource} /></td>
                  <td>{m.measuredByName}</td>
                </tr>
              ))}
              {!measurements.length && (
                <tr><td colSpan="9" className="muted">No measurements recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt">
        <h2>Carbon calculation record</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Calculated at</th>
                <th>Method</th>
                <th>Wood density</th>
                <th>AGB (kg)</th>
                <th>BGB (kg)</th>
                <th>Total biomass</th>
                <th>Carbon</th>
                <th>CO₂e</th>
                <th>Annual CO₂e</th>
                <th>Quality</th>
              </tr>
            </thead>
            <tbody>
              {carbonHistory.map((c, idx) => (
                <tr key={c.id}>
                  <td>{formatDate(c.calculatedAt)} {idx === 0 && <span className="chip">latest</span>}</td>
                  <td className="muted">{c.method}</td>
                  <td>{formatNumber(c.woodDensityUsed, 3)}</td>
                  <td>{formatNumber(c.agbKg, 2)}</td>
                  <td>{formatNumber(c.bgbKg, 2)}</td>
                  <td>{formatMass(c.totalBiomassKg)}</td>
                  <td>{formatMass(c.carbonKg)}</td>
                  <td>{formatMass(c.co2eKg)}</td>
                  <td>{formatMass(c.annualCo2eKg)}/yr</td>
                  <td><Badge value={c.dataQuality} /></td>
                </tr>
              ))}
              {!carbonHistory.length && (
                <tr><td colSpan="10" className="muted">No carbon calculation stored yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {carbonHistory[0]?.parameters && (
          <details className="mt">
            <summary><b>Stored parameters of the latest calculation</b></summary>
            <pre className="mono" style={{ whiteSpace: 'pre-wrap' }}>
              {JSON.stringify(carbonHistory[0].parameters, null, 2)}
            </pre>
          </details>
        )}
      </div>

      <div className="card mt">
        <h2>AI predictions</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Created</th>
                <th>Engine</th>
                <th>Model</th>
                <th>Top label</th>
                <th>Confidence</th>
                <th>Accepted</th>
                <th>Alternatives</th>
              </tr>
            </thead>
            <tbody>
              {aiPredictions.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.createdAt)}</td>
                  <td>{p.engine}</td>
                  <td className="muted">{p.modelVersion || '–'}</td>
                  <td><b>{p.topLabel}</b></td>
                  <td>{p.confidence != null ? `${formatNumber(p.confidence, 1)}%` : '–'}</td>
                  <td>{p.acceptedByUser ? 'Yes' : 'No'}</td>
                  <td className="muted">
                    {(p.alternatives || []).map((a) => a.common_name || a.scientific_name).filter(Boolean).join(', ') || '–'}
                  </td>
                </tr>
              ))}
              {!aiPredictions.length && (
                <tr><td colSpan="7" className="muted">No AI predictions stored for this tree.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        title="Approve Tree"
        isOpen={approveModal}
        onClose={() => setApproveModal(false)}
        onSave={handleApprove}
        saveLabel="Approve"
      >
        <div className="f">
          <label>Comment (optional)</label>
          <input value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>
      </Modal>

      <Modal
        title="Reject Tree"
        isOpen={rejectModal}
        onClose={() => setRejectModal(false)}
        onSave={handleReject}
        saveLabel="Reject"
      >
        <div className="f">
          <label>Reason *</label>
          <textarea rows="3" value={comment} onChange={(e) => setComment(e.target.value)} required />
        </div>
      </Modal>
    </div>
  );
}
