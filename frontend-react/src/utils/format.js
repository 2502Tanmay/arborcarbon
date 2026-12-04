export function nf(value, maxDigits = 1) {
  if (value === null || value === undefined || value === '') return '–';
  const num = Number(value);
  if (isNaN(num)) return '–';
  return num.toLocaleString(undefined, { maximumFractionDigits: maxDigits });
}

export function mass(kg) {
  if (kg === null || kg === undefined || kg === '') return '–';
  const val = Number(kg);
  if (isNaN(val)) return '–';
  if (val >= 1000) {
    return `${nf(val / 1000, 2)} t`;
  }
  return `${nf(val, 1)} kg`;
}

export function dt(isoString) {
  if (!isoString) return '–';
  return String(isoString).slice(0, 16).replace('T', ' ');
}

export const formatNumber = nf;
export const formatMass = mass;
export const formatDate = dt;

export function spName(species) {
  if (!species) return 'Unidentified';
  if (species.common_name) {
    return `${species.common_name} (${species.scientific_name})`;
  }
  return species.scientific_name || 'Unidentified';
}

export function readImageFile(file, maxDimension = 1600) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file provided'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        const b64 = dataUrl.split(',')[1];
        resolve({ dataUrl, b64 });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
