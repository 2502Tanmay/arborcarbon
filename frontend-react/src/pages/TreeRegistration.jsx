import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import apiClient from '../api/client';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import TreeMap from '../components/TreeMap';
import { useAuth } from '../context/AuthContext';
import { formatNumber, formatMass, readImageFile } from '../utils/format';
import { IMAGE_SLOTS } from '../utils/constants';
import { DEMO_PROJECTS, SPECIES } from '../data/demo';

const QUALITY_CLASS = { PASSED: 'okb', WARNING: 'warnb', FAILED: 'err', UNCHECKED: 'info' };
const LOW_CONFIDENCE = 60;

// Same plausibility bounds the backend enforces in TreeService.insertMeasurement.
const MAX_HEIGHT_M = 60;
const MAX_DBH_CM = 400;
const MAX_CANOPY_WIDTH_M = 60;

const EMPTY_FORM = {
  projectId: '', city: 'Pimpri-Chinchwad', area: '', locationText: '',
  speciesId: '', newSpecies: null, speciesSource: 'MANUAL',
  heightM: '', girthCm: '', dbhCm: '', canopyWidthM: '', ageYears: '', multiStem: false,
  leafCondition: 'GOOD', branchCondition: 'GOOD', trunkCondition: 'GOOD',
  pestDamage: false, diseaseSymptoms: false, overallCondition: 'HEALTHY', healthNotes: '',
  latitude: '18.6298', longitude: '73.7997', gpsAccuracyM: '', locationSource: 'MAP_PICK',
};

export default function TreeRegistration() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isDemo } = useAuth();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(EMPTY_FORM);
  const [projects, setProjects] = useState([]);
  const [speciesList, setSpeciesList] = useState([]);
  const [images, setImages] = useState({});
  const [imageBusy, setImageBusy] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [carbon, setCarbon] = useState(null);
  const [carbonError, setCarbonError] = useState('');
  const [healthSuggestion, setHealthSuggestion] = useState(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState('');

  const canSurvey = user && ['ADMIN', 'ORG_MANAGER', 'SURVEYOR'].includes(user.role);
  const carbonTimer = useRef(null);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (isDemo) {
      // A demo session has no JWT, so the reference lists come from the shared dataset.
      setProjects(DEMO_PROJECTS.map((p) => ({ id: p.id, name: p.name })));
      setSpeciesList(SPECIES.map((s) => ({ id: s.id, commonName: s.common, scientificName: s.scientific })));
      return;
    }
    apiClient.get('/api/projects').then((res) => setProjects(res.data)).catch((e) => setLoadError(e.message));
    apiClient.get('/api/species').then((res) => setSpeciesList(res.data)).catch(() => {});
  }, [isDemo]);

  useEffect(() => {
    if (!isEdit) return;
    apiClient
      .get(`/api/trees/${id}`)
      .then((res) => {
        const t = res.data;
        const m = t.measurement || {};
        const h = t.health || {};
        setForm((f) => ({
          ...f,
          projectId: String(t.projectId || ''),
          city: t.city || f.city,
          area: t.area || '',
          locationText: t.locationText || '',
          speciesId: t.speciesId ? String(t.speciesId) : '',
          heightM: m.heightM ?? t.heightM ?? '',
          girthCm: m.girthCm ?? t.girthCm ?? '',
          dbhCm: m.dbhCm ?? t.dbhCm ?? '',
          canopyWidthM: m.canopyWidthM ?? t.canopyWidthM ?? '',
          ageYears: m.ageYears ?? t.ageYears ?? '',
          latitude: t.latitude != null ? String(t.latitude) : f.latitude,
          longitude: t.longitude != null ? String(t.longitude) : f.longitude,
        }));
      })
      .catch((e) => setLoadError(e.message));
  }, [id, isEdit]);

  const onGirth = (value) => {
    const dbh = value && Number(value) > 0 ? (Number(value) / Math.PI).toFixed(2) : '';
    set({ girthCm: value, dbhCm: dbh });
  };

  /** Carbon follows the measurements; the backend owns the Chave 2014 formula. */
  const estimateCarbon = useCallback(() => {
    if (!form.heightM || !form.dbhCm) { setCarbon(null); return; }
    clearTimeout(carbonTimer.current);
    carbonTimer.current = setTimeout(() => {
      apiClient
        .post('/api/carbon/estimate', {
          species_id: form.speciesId ? Number(form.speciesId) : null,
          height_m: Number(form.heightM),
          dbh_cm: Number(form.dbhCm),
          girth_cm: form.girthCm ? Number(form.girthCm) : null,
        })
        .then((res) => { setCarbon(res.data); setCarbonError(''); })
        .catch((e) => { setCarbon(null); setCarbonError(e.message); });
    }, 350);
  }, [form.heightM, form.dbhCm, form.girthCm, form.speciesId]);

  useEffect(() => { estimateCarbon(); }, [estimateCarbon]);

  const matchSpecies = (top) => {
    if (!top) return null;
    const byId = speciesList.find((s) => String(s.id) === String(top.species_id));
    if (byId) return byId;
    const name = String(top.scientific_name || '').toLowerCase();
    const common = String(top.common_name || '').toLowerCase();
    return speciesList.find((s) =>
      String(s.scientificName || '').toLowerCase() === name
      || String(s.commonName || '').toLowerCase() === common) || null;
  };

  const identify = async (b64) => {
    setAiError('');
    setAiLoading(true);
    setAiResult(null);
    try {
      const res = await apiClient.post('/api/ai/species', {
        images: [{ organ: 'leaf', data_base64: b64 || images.LEAVES_CANOPY?.b64 }],
      });
      const data = res.data || {};
      if (data.error) {
        setAiError(data.message || 'PlantNet rejected the request.');
        return;
      }
      if (!data.top) {
        setAiError(data.message || 'No species match. Photograph one or two leaves filling the frame, or pick the species manually.');
        return;
      }
      const confidence = Number(data.top.confidence) > 1 ? Number(data.top.confidence) : Number(data.top.confidence) * 100;
      const matched = matchSpecies(data.top);
      setAiResult({ ...data, confidence, matched });
      if (confidence >= LOW_CONFIDENCE && matched) {
        set({ speciesId: String(matched.id), speciesSource: 'AI_PREDICTED', newSpecies: null });
      }
    } catch (err) {
      setAiError(
        `${err.message} Identification needs the AI service on port 8001 with a PlantNet key. `
        + 'Select the species manually to continue.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleImage = async (slot, file) => {
    if (!file) return;
    setImageBusy(slot);
    try {
      const { dataUrl, b64 } = await readImageFile(file);
      setImages((prev) => ({ ...prev, [slot]: { dataUrl, b64, quality: null } }));
      apiClient
        .post('/api/ai/quality', { data_base64: b64 })
        .then((res) => setImages((prev) => ({ ...prev, [slot]: { ...prev[slot], quality: res.data } })))
        .catch((err) => setImages((prev) => ({
          ...prev,
          [slot]: { ...prev[slot], quality: { status: 'UNCHECKED', detail: err.message || 'Quality check unavailable' } },
        })));
      if (slot === 'LEAVES_CANOPY') identify(b64);
    } catch (err) {
      setErrors((e) => ({ ...e, [slot]: err.message }));
    } finally {
      setImageBusy('');
    }
  };

  const removeImage = (slot) => {
    setImages((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
    if (slot === 'LEAVES_CANOPY') { setAiResult(null); setAiError(''); }
  };

  const useGps = () => {
    setGpsError('');
    if (!navigator.geolocation) { setGpsError('This browser has no geolocation API.'); return; }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set({
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
          gpsAccuracyM: pos.coords.accuracy ? pos.coords.accuracy.toFixed(1) : '',
          locationSource: 'DEVICE_GPS',
        });
        setGpsLoading(false);
      },
      (err) => { setGpsError(`Device location failed: ${err.message}`); setGpsLoading(false); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const suggestHealth = async () => {
    setHealthLoading(true);
    try {
      const payload = {
        leaf_condition: form.leafCondition,
        branch_condition: form.branchCondition,
        trunk_condition: form.trunkCondition,
        pest_damage: form.pestDamage,
        disease_symptoms: form.diseaseSymptoms,
      };
      if (images.FULL_TREE) payload.data_base64 = images.FULL_TREE.b64;
      const res = await apiClient.post('/api/ai/health-suggest', payload);
      setHealthSuggestion(res.data);
      if (res.data?.suggestion) set({ overallCondition: res.data.suggestion });
    } catch (err) {
      setHealthSuggestion({ error: err.message });
    } finally {
      setHealthLoading(false);
    }
  };

  const validate = () => {
    const next = {};
    if (!form.projectId) next.projectId = 'Choose the project this tree belongs to.';
    if (!form.speciesId && !form.newSpecies) next.speciesId = 'Confirm a species. PlantNet alone is not enough.';
    if (!images.LEAVES_CANOPY) next.LEAVES_CANOPY = 'A leaf close-up is required for identification.';
    if (!images.FULL_TREE) next.FULL_TREE = 'A full-tree photograph is required.';
    if (!form.heightM || Number(form.heightM) <= 0) {
      next.heightM = 'Enter the measured height in metres.';
    } else if (Number(form.heightM) > MAX_HEIGHT_M) {
      next.heightM = `Height ${form.heightM} m is implausible. Enter the height in metres (maximum ${MAX_HEIGHT_M} m), not centimetres.`;
    }
    if (!form.dbhCm || Number(form.dbhCm) <= 0) {
      next.dbhCm = 'Enter DBH, or girth so it can be derived.';
    } else if (Number(form.dbhCm) > MAX_DBH_CM) {
      next.dbhCm = `DBH ${form.dbhCm} cm is implausible. Enter DBH (not girth) in centimetres, at most ${MAX_DBH_CM} cm.`;
    }
    if (form.canopyWidthM && (Number(form.canopyWidthM) <= 0 || Number(form.canopyWidthM) > MAX_CANOPY_WIDTH_M)) {
      next.canopyWidthM = `Canopy width must be between 0 and ${MAX_CANOPY_WIDTH_M} m.`;
    }
    if (!form.latitude || !form.longitude) next.location = 'Set the tree location from GPS or the map.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async (submit) => {
    setSaveError('');
    if (isDemo) {
      setSaveError('This is a demo session, so nothing is written. Sign in with a real surveyor account to save this tree to MySQL.');
      return;
    }
    if (!validate()) {
      setSaveError('Some required fields are missing. The messages are listed under each section.');
      return;
    }
    setSaving(true);
    const payload = {
      project_id: Number(form.projectId),
      city: form.city,
      area: form.area,
      location_text: form.locationText,
      species_id: form.speciesId ? Number(form.speciesId) : null,
      new_species: form.newSpecies,
      species_source: form.speciesSource,
      submit,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      gps_accuracy_m: form.gpsAccuracyM ? Number(form.gpsAccuracyM) : null,
      location_source: form.locationSource,
      measurement: {
        height_m: Number(form.heightM),
        girth_cm: form.girthCm ? Number(form.girthCm) : null,
        dbh_cm: Number(form.dbhCm),
        canopy_width_m: form.canopyWidthM ? Number(form.canopyWidthM) : null,
        age_years: form.ageYears ? Number(form.ageYears) : null,
        multi_stem: form.multiStem,
      },
      health: {
        leaf_condition: form.leafCondition,
        branch_condition: form.branchCondition,
        trunk_condition: form.trunkCondition,
        pest_damage: form.pestDamage,
        disease_symptoms: form.diseaseSymptoms,
        overall_condition: form.overallCondition,
        notes: form.healthNotes,
      },
    };
    try {
      const res = isEdit
        ? await apiClient.put(`/api/trees/${id}`, payload)
        : await apiClient.post('/api/trees', payload);
      const treeId = isEdit ? id : res.data.id;
      for (const slot of Object.keys(images)) {
        if (!images[slot]?.b64) continue;
        await apiClient.post(`/api/trees/${treeId}/images`, {
          image_type: slot,
          data_base64: images[slot].b64,
        });
      }
      navigate(`/tree/${treeId}`);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const pickPosition = useMemo(
    () => ({ lat: Number(form.latitude), lng: Number(form.longitude) }),
    [form.latitude, form.longitude],
  );

  if (!canSurvey) {
    return (
      <div className="card">
        <h1>Registration is limited to surveyors</h1>
        <p className="muted">
          Your role is {user?.role || 'unknown'}. Surveyors register trees, managers approve them and viewers read the register.
          Ask an administrator for the surveyor role if you need to add trees.
        </p>
        <Link className="btn ghost" to="/inventory">Back to the inventory</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>{isEdit ? 'Edit tree record' : 'Register a tree'}</h1>
          <p>
            Seven sections, saved together. The leaf photograph identifies the species, height and DBH produce the
            carbon estimate, and the location is recorded from GPS or the map.
          </p>
        </div>
        <div className="pagehead-actions">
          <Link to="/inventory" className="btn ghost">Cancel</Link>
          <button type="button" className="btn sec2" onClick={() => save(false)} disabled={saving}>Save draft</button>
          <button type="button" className="btn" onClick={() => save(true)} disabled={saving}>
            {saving ? 'Saving' : 'Submit for approval'}
          </button>
        </div>
      </div>

      {saveError && <div className="err" role="alert">{saveError}</div>}
      {loadError && <div className="warnb">Could not load reference data: {loadError}</div>}

      <div className="form-grid">
        <div className="card">
          <section className="form-section" id="project">
            <h2><span className="n">a</span> Project and place</h2>
            <div className="row">
              <div className="f">
                <label htmlFor="reg-project">Project</label>
                <select id="reg-project" value={form.projectId} onChange={(e) => set({ projectId: e.target.value })}>
                  <option value="">Choose a project</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                {errors.projectId && <div className="err" style={{ marginTop: 6 }}>{errors.projectId}</div>}
              </div>
              <div className="f">
                <label htmlFor="reg-area">Ward or area</label>
                <input id="reg-area" value={form.area} onChange={(e) => set({ area: e.target.value })} placeholder="Morwadi, Sector 27" />
              </div>
            </div>
            <div className="f">
              <label htmlFor="reg-loc">Address description</label>
              <input id="reg-loc" value={form.locationText} onChange={(e) => set({ locationText: e.target.value })} placeholder="Rupnagar Road, near Sinhgad playground" />
            </div>
          </section>

          <section className="form-section" id="photos">
            <h2><span className="n">b</span> Photographs</h2>
            <p className="muted" style={{ fontSize: 12 }}>
              Stand about 3 m from the trunk for the full-tree frame. The leaf close-up must fill the frame:
              PlantNet identifies from that image alone.
            </p>
            <div className="grid g2">
              {IMAGE_SLOTS.map((slot) => {
                const image = images[slot.type];
                return (
                  <div key={slot.type} className={`up ${slot.required && !image ? 'photo-required' : ''}`}>
                    <div className="spread" style={{ marginBottom: 4 }}>
                      <b style={{ fontSize: 12 }}>{slot.label}{slot.required ? ' · required' : ''}</b>
                      {image && (
                        <button type="button" className="btn link" onClick={() => removeImage(slot.type)}>Remove</button>
                      )}
                    </div>
                    <div className="qhint" style={{ marginBottom: 6 }}>{slot.hint}</div>
                    {image ? (
                      <img src={image.dataUrl} alt={slot.label} onClick={() => window.open(image.dataUrl, '_blank')} />
                    ) : (
                      <div className="qhint" style={{ padding: '14px 0', textAlign: 'center' }}>
                        <Icon name="camera" size={18} />
                        <div>{slot.type === 'LEAVES_CANOPY' ? 'Needed for PlantNet' : 'No photo yet'}</div>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      aria-label={slot.label}
                      disabled={imageBusy === slot.type}
                      onChange={(e) => { handleImage(slot.type, e.target.files[0]); e.target.value = ''; }}
                    />
                    {imageBusy === slot.type && <div className="qhint">Checking image quality…</div>}
                    {image?.quality && (
                      <div className={`quality ${QUALITY_CLASS[image.quality.status] || 'info'}`}>
                        <Badge value={image.quality.status} /> {image.quality.detail}
                      </div>
                    )}
                    {errors[slot.type] && <div className="err" style={{ marginTop: 6 }}>{errors[slot.type]}</div>}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="form-section" id="ai">
            <h2><span className="n">c</span> Species identification</h2>
            <div className="flex" style={{ marginBottom: 10 }}>
              <button type="button" className="btn" onClick={() => identify()} disabled={aiLoading || !images.LEAVES_CANOPY}>
                {aiLoading ? 'PlantNet analysing…' : 'Identify from the leaf photo'}
              </button>
              <span className="muted" style={{ fontSize: 11.5 }}>
                {images.LEAVES_CANOPY ? 'Runs on upload and on demand.' : 'Upload a leaf close-up first.'}
              </span>
            </div>

            {aiLoading && <div className="info">PlantNet is comparing the image with its species database. This can take several seconds.</div>}
            {aiError && (
              <div className="err" role="alert">
                <b>Identification failed.</b> {aiError}
              </div>
            )}

            {aiResult?.top && (
              <div className={aiResult.confidence < LOW_CONFIDENCE ? 'warnb' : 'okb'}>
                <div className="spread">
                  <div>
                    <b>{aiResult.top.common_name || aiResult.top.scientific_name}</b>
                    {aiResult.top.scientific_name && <i> · {aiResult.top.scientific_name}</i>}
                  </div>
                  <span className="chip">{aiResult.confidence.toFixed(0)}% confidence</span>
                </div>
                <div style={{ fontSize: 11.5, marginTop: 3 }}>
                  Method: {aiResult.engine || 'PlantNet API v2'}
                  {aiResult.top.species_id ? ' · matched to the register' : ' · not yet in the register'}
                </div>
                {aiResult.confidence < LOW_CONFIDENCE && (
                  <div style={{ marginTop: 4 }}>
                    Low confidence, verify manually. This result did not fill the species field.
                  </div>
                )}
                {aiResult.alternatives?.length > 0 && (
                  <div style={{ marginTop: 4, fontSize: 11.5 }}>
                    Alternatives: {aiResult.alternatives.slice(0, 3).map((a) => a.common_name || a.scientific_name).join(', ')}
                  </div>
                )}
              </div>
            )}

            <div className="f">
              <label htmlFor="reg-species">Confirmed species</label>
              <select
                id="reg-species"
                value={form.speciesId}
                onChange={(e) => set({ speciesId: e.target.value, speciesSource: 'MANUAL', newSpecies: null })}
              >
                <option value="">Choose the species</option>
                {speciesList.map((s) => (
                  <option key={s.id} value={s.id}>{s.commonName || s.scientificName}</option>
                ))}
              </select>
              {errors.speciesId && <div className="err" style={{ marginTop: 6 }}>{errors.speciesId}</div>}
              {!speciesList.length && (
                <p className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                  The species list comes from the backend. Start Spring Boot to load it.
                </p>
              )}
            </div>
          </section>

          <section className="form-section" id="measurements">
            <h2><span className="n">d</span> Measurements</h2>
            <div className="row">
              <div className="f">
                <label htmlFor="reg-height">Height (m)</label>
                <input id="reg-height" type="number" step="0.1" min="0" max={MAX_HEIGHT_M} value={form.heightM} onChange={(e) => set({ heightM: e.target.value })} />
                {errors.heightM && <div className="err" style={{ marginTop: 6 }}>{errors.heightM}</div>}
              </div>
              <div className="f">
                <label htmlFor="reg-girth">Girth at 1.37 m (cm)</label>
                <input id="reg-girth" type="number" step="0.1" value={form.girthCm} onChange={(e) => onGirth(e.target.value)} />
              </div>
              <div className="f">
                <label htmlFor="reg-dbh">DBH (cm)</label>
                <input id="reg-dbh" type="number" step="0.01" min="0" max={MAX_DBH_CM} value={form.dbhCm} onChange={(e) => set({ dbhCm: e.target.value })} />
                {errors.dbhCm && <div className="err" style={{ marginTop: 6 }}>{errors.dbhCm}</div>}
              </div>
              <div className="f">
                <label htmlFor="reg-canopy">Canopy width (m)</label>
                <input id="reg-canopy" type="number" step="0.1" min="0" max={MAX_CANOPY_WIDTH_M} value={form.canopyWidthM} onChange={(e) => set({ canopyWidthM: e.target.value })} />
                {errors.canopyWidthM && <div className="err" style={{ marginTop: 6 }}>{errors.canopyWidthM}</div>}
              </div>
              <div className="f">
                <label htmlFor="reg-age">Age (years)</label>
                <input
                  id="reg-age"
                  type="number"
                  value={form.ageYears}
                  onChange={(e) => set({ ageYears: e.target.value })}
                  placeholder={form.dbhCm ? `≈ ${Math.round(Number(form.dbhCm) / 1.2)}` : 'DBH ÷ 1.2'}
                />
              </div>
            </div>
            <p className="muted" style={{ fontSize: 11.5 }}>
              DBH is derived as girth ÷ π. Age defaults to DBH ÷ 1.2 cm per year and stays editable, because growth
              rate varies by species and irrigation.
            </p>
            <label className="chk">
              <input type="checkbox" checked={form.multiStem} onChange={(e) => set({ multiStem: e.target.checked })} />
              Multi-stemmed tree, measured as one stem
            </label>
          </section>

          <section className="form-section" id="health">
            <h2><span className="n">e</span> Health</h2>
            <div className="row">
              {[
                ['leafCondition', 'Leaves'],
                ['branchCondition', 'Branches'],
                ['trunkCondition', 'Trunk'],
              ].map(([field, label]) => (
                <div className="f" key={field}>
                  <label htmlFor={`reg-${field}`}>{label}</label>
                  <select id={`reg-${field}`} value={form[field]} onChange={(e) => set({ [field]: e.target.value })}>
                    <option value="GOOD">Good</option>
                    <option value="FAIR">Fair</option>
                    <option value="POOR">Poor</option>
                  </select>
                </div>
              ))}
            </div>
            <div className="flex" style={{ marginBottom: 10 }}>
              <label className="chk">
                <input type="checkbox" checked={form.pestDamage} onChange={(e) => set({ pestDamage: e.target.checked })} />
                Pest damage seen
              </label>
              <label className="chk">
                <input type="checkbox" checked={form.diseaseSymptoms} onChange={(e) => set({ diseaseSymptoms: e.target.checked })} />
                Disease symptoms seen
              </label>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: '0 0 10px' }}>
              <legend style={{ fontSize: 11, fontWeight: 600, color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4 }}>
                Overall condition
              </legend>
              <div className="flex">
                {['HEALTHY', 'MODERATE', 'UNHEALTHY', 'CRITICAL'].map((v) => (
                  <label key={v} className="chk">
                    <input
                      type="radio"
                      name="overall"
                      value={v}
                      checked={form.overallCondition === v}
                      onChange={() => set({ overallCondition: v })}
                    />
                    {v.toLowerCase()}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex" style={{ marginBottom: 8 }}>
              <button type="button" className="btn sec2" onClick={suggestHealth} disabled={healthLoading}>
                {healthLoading ? 'Scoring checklist…' : 'Suggest condition'}
              </button>
              <span className="muted" style={{ fontSize: 11.5 }}>The surveyor's judgement is final.</span>
            </div>
            {healthSuggestion && !healthSuggestion.error && (
              <div className="info" style={{ fontSize: 12 }}>
                Suggested {String(healthSuggestion.suggestion).toLowerCase()}
                {healthSuggestion.confidence != null && `, ${healthSuggestion.confidence}% confidence`}
                {healthSuggestion.model_note ? ` · ${healthSuggestion.model_note}` : ''}
              </div>
            )}
            {healthSuggestion?.error && <div className="warnb">{healthSuggestion.error}</div>}
            <div className="f">
              <label htmlFor="reg-notes">Field notes</label>
              <textarea id="reg-notes" rows="2" value={form.healthNotes} onChange={(e) => set({ healthNotes: e.target.value })} />
            </div>
          </section>

          <section className="form-section" id="location">
            <h2><span className="n">f</span> Location</h2>
            <div className="flex" style={{ marginBottom: 8 }}>
              <button type="button" className="btn" onClick={useGps} disabled={gpsLoading}>
                <Icon name="crosshair" size={14} />
                {gpsLoading ? 'Reading GPS…' : 'Use current location'}
              </button>
              <span className="chip">{form.locationSource.replace(/_/g, ' ').toLowerCase()}</span>
              {form.gpsAccuracyM && (
                <span className="muted" style={{ fontSize: 11.5 }}>
                  accuracy ±{formatNumber(form.gpsAccuracyM)} m
                  {Number(form.gpsAccuracyM) > 15 ? ' · poor fix, confirm on the map' : ''}
                </span>
              )}
            </div>
            {gpsError && <div className="warnb">{gpsError}</div>}
            <TreeMap
              points={[]}
              heightClass="map"
              fit={false}
              zoom={16}
              center={[Number(form.latitude) || 18.6298, Number(form.longitude) || 73.7997]}
              pickPosition={pickPosition}
              onPick={(latlng) => set({
                latitude: latlng.lat.toFixed(6),
                longitude: latlng.lng.toFixed(6),
                locationSource: 'MAP_PICK',
              })}
            />
            <div className="row mt">
              <div className="f">
                <label htmlFor="reg-lat">Latitude</label>
                <input id="reg-lat" value={form.latitude} onChange={(e) => set({ latitude: e.target.value, locationSource: 'MANUAL' })} />
              </div>
              <div className="f">
                <label htmlFor="reg-lng">Longitude</label>
                <input id="reg-lng" value={form.longitude} onChange={(e) => set({ longitude: e.target.value, locationSource: 'MANUAL' })} />
              </div>
              <div className="f">
                <label htmlFor="reg-acc">GPS accuracy (m)</label>
                <input id="reg-acc" value={form.gpsAccuracyM} onChange={(e) => set({ gpsAccuracyM: e.target.value })} />
              </div>
            </div>
            {errors.location && <div className="err">{errors.location}</div>}
          </section>
        </div>

        <aside>
          <div className="card" style={{ position: 'sticky', top: 72 }}>
            <div className="section-head">
              <h2>Carbon, live</h2>
              <span className="chip">estimated</span>
            </div>
            {carbon?.carbon ? (
              <>
                <div className="carbon-line"><span>Above-ground biomass</span><b>{formatMass(carbon.carbon.agbKg)}</b></div>
                <div className="carbon-line"><span>Below-ground (+26%)</span><b>{formatMass(carbon.carbon.bgbKg ?? Number(carbon.carbon.agbKg || 0) * 0.26)}</b></div>
                <div className="carbon-line"><span>Total biomass</span><b>{formatMass(carbon.carbon.totalBiomassKg)}</b></div>
                <div className="carbon-line"><span>Carbon (47%)</span><b>{formatMass(carbon.carbon.carbonKg)}</b></div>
                <div className="carbon-line"><span>CO₂ equivalent (×3.6667)</span><b>{formatMass(carbon.carbon.co2eKg)}</b></div>
                <div className="carbon-line"><span>Annual sequestration</span><b>{formatMass(carbon.carbon.annualCo2eKg)}/yr</b></div>
              </>
            ) : (
              <p className="muted" style={{ fontSize: 12 }}>
                {carbonError
                  ? `Estimate unavailable: ${carbonError}`
                  : 'Enter height and DBH to see the estimate.'}
              </p>
            )}
            <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>
              Chave et al. 2014 pantropical allometry, species wood density, DBH growth for the annual figure.
              Recalculated by the backend when the record is saved.
            </p>

            <h3 style={{ marginTop: 14 }}>Before submitting</h3>
            <ul style={{ paddingLeft: 16, margin: 0, fontSize: 12 }}>
              <li>{form.projectId ? 'Project chosen' : 'Project missing'}</li>
              <li>{form.speciesId ? 'Species confirmed' : 'Species not confirmed'}</li>
              <li>{images.LEAVES_CANOPY ? 'Leaf photo attached' : 'Leaf photo missing'}</li>
              <li>{images.FULL_TREE ? 'Full-tree photo attached' : 'Full-tree photo missing'}</li>
              <li>{form.heightM && form.dbhCm ? 'Measurements entered' : 'Measurements incomplete'}</li>
              <li>{form.latitude && form.longitude ? 'Location set' : 'Location missing'}</li>
            </ul>
            <div className="actions" style={{ justifyContent: 'stretch' }}>
              <button type="button" className="btn sec2" style={{ flex: 1 }} onClick={() => save(false)} disabled={saving}>Save draft</button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => save(true)} disabled={saving}>Submit</button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
