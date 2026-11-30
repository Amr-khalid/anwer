// Notification Service - Real-time In-App Notifications
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

export const notificationService = {
  async getNotifications({ userId, phone } = {}) {
    try {
      const params = {};
      if (userId) params.userId = userId;
      if (phone) params.phone = phone;
      const res = await api.get('/notifications', params);
      return {
        data: Array.isArray(res?.data) ? res.data : [],
        unreadCount: Number(res?.unreadCount || 0),
      };
    } catch (err) {
      return { data: [], unreadCount: 0 };
    }
  },

  async markAsRead(notificationId) {
    try {
      const res = await api.patch(`/notifications/${notificationId}/read`);
      return res;
    } catch (err) {
      return null;
    }
  },

  async markAllAsRead({ userId, phone } = {}) {
    try {
      const res = await api.patch('/notifications/read-all', { userId, phone });
      return res;
    } catch (err) {
      return null;
    }
  },
};
