// Message Service - In-App Coordination Chat & Conversations Inbox
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

export const messageService = {
  // Lightweight unread count for navigation badge
  async getUnreadCount(userId) {
    if (!userId) return 0;
    try {
      const res = await api.get('/messages/unread-count', { userId: String(userId) });
      return Number(res?.unreadCount) || 0;
    } catch (_) {
      return 0;
    }
  },

  // Get grouped conversations inbox for all people chatted with
  async getConversations({ userId, phone } = {}) {
    const params = {};
    if (userId) params.userId = String(userId);
    if (phone) params.phone = String(phone);
    const res = await api.get('/messages/conversations', params);
    return res.data || [];
  },

  // Get chat thread for a request
  async getMessages(requestId, userId) {
    const params = { requestId };
    if (userId) params.userId = String(userId);
    const res = await api.get('/messages', params);
    return res.data || [];
  },

  // Send a message (returns error if blocked by NLP shield)
  async sendMessage(messageData) {
    const res = await api.post('/messages', messageData);
    return res.data;
  },

  // Mark messages as read
  async markAsRead(requestId, userId) {
    try {
      const res = await api.patch('/messages/read', { requestId, userId });
      return res.data;
    } catch (e) {
      return null;
    }
  },

  // Archive or unarchive a single conversation for the current user
  async archiveConversation({ requestId, peerId, userId, archived = true }) {
    try {
      const res = await api.patch('/messages/conversations/archive', {
        requestId,
        peerId,
        userId,
        archived,
      });
      return res;
    } catch (e) {
      return { success: false, error: e?.message || 'Archive failed' };
    }
  },

  // Delete a single conversation for the current user
  async deleteConversation({ requestId, peerId, userId }) {
    try {
      const res = await api.post('/messages/conversations/delete', {
        requestId,
        peerId,
        userId,
      });
      return res;
    } catch (e) {
      return { success: false, error: e?.message || 'Delete failed' };
    }
  },

  // Delete all conversations (or inbox / archived subset) for the current user
  async deleteAllConversations({ userId, phone, scope = 'all' }) {
    try {
      const res = await api.post('/messages/conversations/delete-all', {
        userId,
        phone,
        scope,
      });
      return res;
    } catch (e) {
      return { success: false, error: e?.message || 'Delete all failed' };
    }
  },
};
