// Executor Service - Nearby Specialists & Helpers
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

export const executorService = {
  // Fetch active helpers and specialists
  async getExecutors({ skill, lat, lng } = {}) {
    const params = {};
    if (skill) params.skill = skill;
    if (lat && lng) {
      params.lat = lat;
      params.lng = lng;
    }

    const res = await api.get('/executors', params);
    return res.data || [];
  },

  // Update live provider GPS coordinates
  async updateLocation({ executorId, lat, lng, isOnline = true, travelMode = 'driving' }) {
    const res = await api.post('/executors/location', {
      executorId,
      lat,
      lng,
      isOnline,
      travelMode,
    });
    return res.data;
  },
};

