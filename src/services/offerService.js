// Offer Service - Bids & Real-Time Negotiation
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

export const offerService = {
  // Fetch all bids for a single request
  async getOffers(requestId) {
    const res = await api.get('/offers', { requestId });
    return res.data || [];
  },

  // Batch fetch bids for many requests in one call
  async getOffersForRequests(requestIds = []) {
    if (!Array.isArray(requestIds) || requestIds.length === 0) return [];
    const res = await api.get('/offers', { requestIds: requestIds.join(',') });
    return res.data || [];
  },

  // Fetch bids submitted by an executor (for "myOffers" tab)
  async getMyOffers(executorId = '', executorPhone = '') {
    if (!executorId && !executorPhone) return [];
    const params = {};
    if (executorId) params.executorId = executorId;
    if (executorPhone) params.executorPhone = executorPhone;
    const res = await api.get('/offers', params);
    return res.data || [];
  },

  // Submit a new bid
  async submitOffer(offerData) {
    const res = await api.post('/offers', offerData, { timeoutMs: 10000 });
    return res.data;
  },

  // Accept a bid
  async acceptOffer(offerId) {
    const res = await api.patch(`/offers/${offerId}/accept`);
    return res.data;
  },

  // Reject a bid
  async rejectOffer(offerId) {
    const res = await api.patch(`/offers/${offerId}/reject`);
    return res.data;
  },

  // Withdraw an offer
  async withdrawOffer(offerId) {
    const res = await api.delete(`/offers/${offerId}`);
    return res.data;
  },
};
