// Auth Service - Authentication, Profile & SOS Contacts
// Governed by AGENTS.md & GEMINI.md - Centralized API Service

import { api } from './api';

export const authService = {
  // Login with phone or email
  async login(identifier, password) {
    const res = await api.post('/auth/login', { identifier, email: identifier, password });
    if (res?.token) {
      api.setToken(res.token);
    }
    return res;
  },

  // Register
  async register(userData) {
    const res = await api.post('/auth/register', userData);
    if (res?.token) {
      api.setToken(res.token);
    }
    return res;
  },

  // Get active user profile with SOS contacts
  async getProfile() {
    const res = await api.get('/auth/me');
    return res.data;
  },

  // Update profile attributes (name, phone, isProviderMode)
  async updateProfile(updates) {
    const res = await api.patch('/auth/profile', updates);
    return res.data;
  },

  // Add an emergency SOS contact
  async addSosContact(contactData) {
    const res = await api.post('/auth/sos-contacts', contactData);
    return res.data;
  },

  // Remove an emergency SOS contact
  async deleteSosContact(contactId) {
    const res = await api.delete(`/auth/sos-contacts/${contactId}`);
    return res.data;
  },

  // Admin: Get craftsmen applications
  async adminGetCraftsmen(status = 'all', search = '') {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (search) params.append('search', search);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await api.get(`/auth/admin/craftsmen${query}`);
    return res;
  },

  // Admin: Approve or reject craftsman
  async adminReviewCraftsman(craftsmanId, action, rejectionReason = '') {
    const res = await api.patch(`/auth/admin/craftsmen/${craftsmanId}/approval`, {
      action,
      rejectionReason,
    });
    return res;
  },

  // Admin: Verification statistics
  async adminGetStats() {
    const res = await api.get('/auth/admin/stats');
    return res.data;
  },
};
