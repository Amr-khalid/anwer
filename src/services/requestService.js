// Request Service - Hyper-Local Emergency Requests
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

export const requestService = {
  // Fetch active requests within optional GPS radius or scoped by requester
  async getRequests({ category, status = 'open', lat, lng, radius = 25, search, requesterPhone, requesterId } = {}) {
    const params = {};
    if (category && category !== 'all') params.category = category;
    if (status) params.status = status;
    if (lat && lng) {
      params.lat = lat;
      params.lng = lng;
      params.radius = radius;
    }
    if (search) params.search = search;
    if (requesterPhone) params.requesterPhone = requesterPhone;
    if (requesterId) params.requesterId = requesterId;

    const res = await api.get('/requests', params);
    return res.data || [];
  },

  // Get request details by ID
  async getRequestById(id) {
    const res = await api.get(`/requests/${id}`);
    return res.data;
  },

  // Create new emergency request
  async createRequest(requestData) {
    const res = await api.post('/requests', requestData);
    return res.data;
  },

  // Update status (e.g. assigned, in_progress, completed, cancelled)
  async updateStatus(id, status, extraFields = {}) {
    const res = await api.patch(`/requests/${id}`, { status, ...extraFields });
    return res.data;
  },

  // Persist extracted voice transcript on an existing request
  async updateVoiceTranscription(id, voiceTranscription) {
    if (!id || !voiceTranscription) return null;
    const res = await api.patch(`/requests/${id}`, { voiceTranscription });
    return res.data;
  },

  // Optional server-side audio transcription (returns { configured: false } when falling back to local Whisper AI)
  async transcribeAudio(audioUri, locale = 'ar') {
    const res = await api.post('/requests/transcribe', { audioUri, locale }, { timeoutMs: 20000 });
    return res;
  },

  // Rate a completed request & executor
  async rateRequest(id, { rating, review, comment, tip = 0, reviewerId = '', reviewerName = '' } = {}) {
    const res = await api.post(`/requests/${id}/rate`, {
      rating,
      review: review ?? comment ?? '',
      comment: comment ?? review ?? '',
      tip,
      reviewerId,
      reviewerName,
    });
    return res.data;
  },
};
