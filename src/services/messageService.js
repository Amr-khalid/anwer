// Message Service - In-App Coordination Chat & Conversations Inbox
// Governed by AGENTS.md & GEMINI.md

import { api } from './api';

const PLACEHOLDER_PEER_IDS = new Set([
  '',
  'exec-assigned',
  'user-client',
  'global',
  'default',
]);

const GENERIC_PEER_NAMES = new Set([
  '',
  'المساعد المعتمد',
  'طالب الخدمة',
  'طالب مساعدة',
  'المستخدم',
  'مستخدم',
]);

function normalizePhoneDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  return digits.slice(-10);
}

/**
 * Deduplicates raw conversation entries by canonical person identity
 * so multiple requests/threads with the same user merge into one chat.
 */
export function deduplicateConversationsByPerson(rawList = [], currentUserId = '') {
  if (!Array.isArray(rawList)) return [];
  const curUid = currentUserId ? String(currentUserId).trim() : '';

  const groups = new Map();
  const idToGroup = new Map();
  const phoneToGroup = new Map();
  const nameToGroup = new Map();

  for (const item of rawList) {
    if (!item) continue;
    const reqId = String(item.requestId || item.conversationId || 'general');
    const peerId = String(item.peerId || '').trim();
    const peerPhone = normalizePhoneDigits(item.peerPhone);
    const peerName = String(item.peerName || '').trim();
    const isRealId = Boolean(peerId && !PLACEHOLDER_PEER_IDS.has(peerId) && peerId !== curUid);
    const isRealName = Boolean(peerName && !GENERIC_PEER_NAMES.has(peerName));

    let groupKey =
      (isRealId && idToGroup.get(peerId)) ||
      (peerPhone && phoneToGroup.get(peerPhone)) ||
      (isRealName && nameToGroup.get(peerName.toLowerCase())) ||
      null;

    if (!groupKey) {
      if (isRealId) groupKey = `id:${peerId}`;
      else if (peerPhone) groupKey = `phone:${peerPhone}`;
      else if (isRealName) groupKey = `name:${peerName.toLowerCase()}`;
      else groupKey = `thread:${reqId}::${peerId || 'default'}`;
    }

    if (isRealId) idToGroup.set(peerId, groupKey);
    if (peerPhone) phoneToGroup.set(peerPhone, groupKey);
    if (isRealName) nameToGroup.set(peerName.toLowerCase(), groupKey);

    const existing = groups.get(groupKey);
    const reqIds = Array.isArray(item.requestIds) && item.requestIds.length > 0
      ? item.requestIds.map(String)
      : [reqId];

    if (!existing) {
      groups.set(groupKey, {
        ...item,
        conversationId: groupKey,
        relatedRequestIds: Array.from(new Set(reqIds.filter(Boolean))),
        _allArchived: Boolean(item.isArchived),
      });
    } else {
      const mergedReqIds = Array.from(
        new Set([...(existing.relatedRequestIds || []), ...reqIds].filter(Boolean))
      );
      const itemTime = new Date(item.lastMessageAt || 0).getTime();
      const existingTime = new Date(existing.lastMessageAt || 0).getTime();
      const itemIsNewer = itemTime > existingTime;

      const newest = itemIsNewer ? item : existing;
      const older = itemIsNewer ? existing : item;

      const resolvedName =
        !GENERIC_PEER_NAMES.has(String(newest.peerName || '').trim())
          ? newest.peerName
          : !GENERIC_PEER_NAMES.has(String(older.peerName || '').trim())
          ? older.peerName
          : newest.peerName;

      const resolvedPeerId =
        newest.peerId && !PLACEHOLDER_PEER_IDS.has(String(newest.peerId))
          ? newest.peerId
          : older.peerId;

      groups.set(groupKey, {
        ...newest,
        conversationId: groupKey,
        peerId: resolvedPeerId,
        peerName: resolvedName,
        peerAvatar: newest.peerAvatar || older.peerAvatar || '',
        peerPhone: newest.peerPhone || older.peerPhone || '',
        peerRating: newest.peerRating ?? older.peerRating ?? null,
        peerCompletedTasks: newest.peerCompletedTasks ?? older.peerCompletedTasks ?? null,
        peerSpecialty: newest.peerSpecialty || older.peerSpecialty || '',
        unreadCount: (Number(existing.unreadCount) || 0) + (Number(item.unreadCount) || 0),
        messagesCount: (Number(existing.messagesCount) || 0) + (Number(item.messagesCount) || 0),
        relatedRequestIds: mergedReqIds,
        isArchived: Boolean(existing._allArchived && item.isArchived),
        _allArchived: Boolean(existing._allArchived && item.isArchived),
      });
    }
  }

  return Array.from(groups.values())
    .map(({ _allArchived, ...clean }) => clean)
    .sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));
}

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

  // Get grouped conversations inbox (deduplicated 1 row per person)
  async getConversations({ userId, phone } = {}) {
    const params = {};
    if (userId) params.userId = String(userId);
    if (phone) params.phone = String(phone);
    const res = await api.get('/messages/conversations', params);
    const raw = res.data || [];
    return deduplicateConversationsByPerson(raw, userId);
  },

  // Get chat thread for a request
  async getMessages(requestId, userId, extraParams = {}) {
    const params = { requestId };
    if (userId) params.userId = String(userId);
    if (extraParams.peerId) params.peerId = String(extraParams.peerId);
    if (Array.isArray(extraParams.requestIds) && extraParams.requestIds.length > 0) {
      params.requestIds = extraParams.requestIds.join(',');
    }
    const res = await api.get('/messages', params);
    return res.data || [];
  },

  // Fetch all messages exchanged with the same person across multiple request threads
  async getUnifiedMessages({
    requestId,
    requestIds = [],
    peerId = null,
    userId = null,
  } = {}) {
    const uniqueReqIds = Array.from(
      new Set([requestId, ...(Array.isArray(requestIds) ? requestIds : [])].filter(Boolean).map(String))
    );

    if (uniqueReqIds.length <= 1) {
      return this.getMessages(uniqueReqIds[0] || requestId, userId, { peerId });
    }

    const settled = await Promise.allSettled(
      uniqueReqIds.map((rid) => this.getMessages(rid, userId, { peerId }))
    );

    const byKey = new Map();
    settled.forEach((entry) => {
      if (entry.status !== 'fulfilled' || !Array.isArray(entry.value)) return;
      entry.value.forEach((msg) => {
        if (!msg) return;
        const msgId = msg._id || msg.id;
        const fallbackKey = `${msg.senderId || ''}:${msg.text || ''}:${msg.createdAt || ''}`;
        const key = msgId ? String(msgId) : fallbackKey;
        if (!byKey.has(key)) {
          byKey.set(key, msg);
        }
      });
    });

    return Array.from(byKey.values()).sort(
      (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
    );
  },

  // Send a message immediately (returns error if blocked by NLP shield)
  async sendMessage(messageData) {
    const res = await api.post('/messages', messageData, { timeoutMs: 9000 });
    return res.data;
  },

  // Mark messages as read across one or multiple request threads for a peer
  async markAsRead(requestId, userId, requestIds = []) {
    const targets = Array.from(
      new Set([requestId, ...(Array.isArray(requestIds) ? requestIds : [])].filter(Boolean).map(String))
    );
    try {
      const results = await Promise.allSettled(
        targets.map((rid) => api.patch('/messages/read', { requestId: rid, userId }))
      );
      return results[0]?.status === 'fulfilled' ? results[0].value?.data : null;
    } catch (e) {
      return null;
    }
  },

  // Archive or unarchive a conversation across all threads with the person
  async archiveConversation({ requestId, requestIds = [], peerId, userId, archived = true }) {
    const targets = Array.from(
      new Set([requestId, ...(Array.isArray(requestIds) ? requestIds : [])].filter(Boolean).map(String))
    );
    try {
      const settled = await Promise.allSettled(
        targets.map((rid) =>
          api.patch('/messages/conversations/archive', {
            requestId: rid,
            peerId,
            userId,
            archived,
          })
        )
      );
      const ok = settled.some((s) => s.status === 'fulfilled' && s.value?.success);
      return { success: ok, archived };
    } catch (e) {
      return { success: false, error: e?.message || 'Archive failed' };
    }
  },

  // Delete a single conversation across all threads with the person
  async deleteConversation({ requestId, requestIds = [], peerId, userId }) {
    const targets = Array.from(
      new Set([requestId, ...(Array.isArray(requestIds) ? requestIds : [])].filter(Boolean).map(String))
    );
    try {
      const settled = await Promise.allSettled(
        targets.map((rid) =>
          api.post('/messages/conversations/delete', {
            requestId: rid,
            peerId,
            userId,
          })
        )
      );
      const ok = settled.some((s) => s.status === 'fulfilled' && s.value?.success);
      return { success: ok };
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
