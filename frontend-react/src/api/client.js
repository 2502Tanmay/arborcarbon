import axios from 'axios';

export const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' && window.location.port === '5173'
    ? 'http://localhost:8080'
    : '');

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('utc_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        localStorage.removeItem('utc_token');
        if (
          typeof window !== 'undefined' &&
          !window.location.pathname.includes('/login') &&
          !window.location.pathname.includes('/register')
        ) {
          window.location.href = '/login';
        }
      }
      const errData = error.response.data;
      const message =
        (typeof errData === 'object' && errData !== null
          ? errData.message || errData.error
          : null) ||
        `Request failed with status ${error.response.status}`;
      return Promise.reject(new Error(message));
    } else if (error.request) {
      return Promise.reject(
        new Error('Cannot reach the backend server. Is it running on port 8080?')
      );
    }
    return Promise.reject(error);
  }
);

export const getImageUrl = (imageId) => {
  const token = localStorage.getItem('utc_token');
  return `${API_BASE}/api/images/${imageId}/file?token=${encodeURIComponent(token || '')}`;
};

export const downloadReport = async (type, format, projectId = null) => {
  const token = localStorage.getItem('utc_token');
  let url = `${API_BASE}/api/reports/download?type=${encodeURIComponent(type)}&format=${encodeURIComponent(format)}`;
  if (projectId) {
    url += `&project_id=${encodeURIComponent(projectId)}`;
  }

  const response = await axios.get(url, {
    responseType: 'blob',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const blob = new Blob([response.data]);
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `${type.toLowerCase()}_report.${format.toLowerCase()}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};

export default apiClient;
