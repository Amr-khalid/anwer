// Volunteer Service - Charities & Humanitarian Centers
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

export const volunteerService = {
  // Fetch volunteer centers with optional filtering
  async getCenters({ type, urgency, search } = {}) {
    const params = {};
    if (type && type !== 'all') params.type = type;
    if (urgency && urgency !== 'all') params.urgency = urgency;
    if (search) params.search = search;

    const res = await api.get('/volunteer-centers', params);
    return res.data || [];
  },

  // Register as volunteer for a center
  async registerVolunteer(centerId, volunteerData) {
    const res = await api.post(`/volunteer-centers/${centerId}/register`, volunteerData);
    return res.data;
  },
};

