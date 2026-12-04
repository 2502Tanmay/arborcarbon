import React, { useState } from 'react';
import apiClient from '../api/client';
import Badge from '../components/Badge';

export default function AiIdentification() {
  const [images, setImages] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFile = (organ, file) => {
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setImages({ ...images, [organ]: reader.result.split(',')[1] });
      reader.readAsDataURL(file);
    }
  };

  const handleIdentify = async () => {
    setError('');
    setResult(null);
    const list = Object.entries(images).map(([organ, b64]) => ({ organ, data_base64: b64 }));
    if (!list.length) {
      setError('Add at least one photograph');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/api/ai/species', { images: list });
      setResult(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>AI Species Identification</h1>
          <p>Identify a tree from photographs using PlantNet</p>
        </div>
      </div>

      <div className="card">
        <div className="grid g3">
          {['habit', 'bark', 'leaf'].map((organ) => (
            <div key={organ} className="up">
              <b>{organ.toUpperCase()}</b>
              <input type="file" accept="image/*" onChange={(e) => handleFile(organ, e.target.files[0])} />
            </div>
          ))}
        </div>
        <div className="actions mt">
          <button className="btn" onClick={handleIdentify} disabled={loading}>
            {loading ? 'Analyzing...' : 'Identify species'}
          </button>
        </div>

        {error && <div className="err mt">{error}</div>}

        {result?.top && (
          <div className="okb mt">
            <h3>{result.top.common_name} <i>({result.top.scientific_name})</i></h3>
            <p>Confidence: <b>{result.top.confidence}%</b></p>
          </div>
        )}
      </div>
    </div>
  );
}
