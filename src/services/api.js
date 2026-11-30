// Base API Client Configuration
// Connects React Native Mobile UI with Khadamat Backend API

const getBaseUrl = () => {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:5000/api`;
  }
  return 'http://localhost:5000/api';
};

const BASE_URL = getBaseUrl();
const DEFAULT_TIMEOUT_MS = 12000;

class ApiClient {
  constructor(baseUrl = BASE_URL) {
    this.baseUrl = baseUrl;
    this.token = null;
  }

  setToken(token) {
    this.token = token;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : DEFAULT_TIMEOUT_MS;

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...(options.headers || {}),
    };

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId =
      controller && timeoutMs > 0
        ? setTimeout(() => {
            try {
              controller.abort();
            } catch (_) {}
          }, timeoutMs)
        : null;

    const config = {
      ...options,
      headers,
      ...(controller && !options.signal ? { signal: controller.signal } : {}),
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP error ${response.status}`);
      }

      return data;
    } catch (error) {
      const msg =
        error?.name === 'AbortError'
          ? 'Request timed out'
          : error?.message || 'Network request failed';
      console.warn(`[API] Error on ${options.method || 'GET'} ${endpoint}:`, msg);
      throw new Error(msg);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  get(endpoint, queryParams = {}, options = {}) {
    const query = new URLSearchParams(queryParams).toString();
    const path = query ? `${endpoint}?${query}` : endpoint;
    return this.request(path, { ...options, method: 'GET' });
  }

  post(endpoint, body = {}, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  patch(endpoint, body = {}, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient();
