import express from 'express';
import { connectDB } from '../lib/db.js';
import NotificationModel from '../models/Notification.js';

const router = express.Router();

// Connected real-time SSE subscribers
const sseClients = new Set();

function broadcastNotificationSSE(notifDoc) {
  if (!notifDoc || sseClients.size === 0) return;
  const targetRecId = String(notifDoc.recipientId || 'global');
  const targetUserRef = notifDoc.recipient ? String(notifDoc.recipient) : '';
  const dataObj = notifDoc.data && typeof notifDoc.data === 'object' ? notifDoc.data : {};
  const targetExecId = dataObj.executorId ? String(dataObj.executorId) : '';
  const targetExecPhone = dataObj.executorPhone ? String(dataObj.executorPhone) : '';
  const targetReqPhone = dataObj.requesterPhone ? String(dataObj.requesterPhone) : '';
  const payload = `data: ${JSON.stringify(notifDoc)}\n\n`;

  for (const client of sseClients) {
    try {
      const clientUid = client.userId ? String(client.userId) : '';
      const clientPhone = client.phone ? String(client.phone) : '';
      const matchesClient =
        targetRecId === 'global' ||
        (clientUid &&
          (clientUid === targetRecId ||
            (targetUserRef && clientUid === targetUserRef) ||
            (targetExecId && clientUid === targetExecId))) ||
        (clientPhone &&
          (clientPhone === targetRecId ||
            (targetExecPhone && clientPhone === targetExecPhone) ||
            (targetReqPhone && clientPhone === targetReqPhone)));

      if (matchesClient) {
        client.res.write(payload);
      }
    } catch (_) {
      sseClients.delete(client);
    }
  }
}

/**
 * Push a transient real-time sync event (like ROUTE_SYNC) over SSE to matching participants
 * without persisting a noisy notification document in MongoDB.
 */
export function broadcastRealtimeEvent(eventPayload, targets = {}) {
  if (!eventPayload || sseClients.size === 0) return;
  const uids = new Set((targets.userIds || []).filter(Boolean).map(String));
  const phones = new Set((targets.phones || []).filter(Boolean).map(String));
  const payload = `data: ${JSON.stringify(eventPayload)}\n\n`;

  for (const client of sseClients) {
    try {
      const cUid = client.userId ? String(client.userId) : '';
      const cPhone = client.phone ? String(client.phone) : '';
      const matches =
        (cUid && uids.has(cUid)) ||
        (cPhone && phones.has(cPhone)) ||
        (uids.size === 0 && phones.size === 0);
      if (matches) {
        client.res.write(payload);
      }
    } catch (_) {
      sseClients.delete(client);
    }
  }
}

// Ensure shared in-memory notification fallback list
global._munafizeen_notifications = global._munafizeen_notifications || [
  {
    _id: 'notif-seed-1',
    recipientId: 'global',
    type: 'SYSTEM',
    title: 'مرحباً بك في شبكة خدماتي',
    message: 'تم تفعيل المساعد الذكي المحلي والرادار الحي لمتابعة طلباتك وعروضك لحظياً.',
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
  },
];

export async function createNotificationSafe(payload) {
  const item = {
    recipientId: String(payload.recipientId || 'global'),
    type: payload.type || 'SYSTEM',
    title: payload.title || 'إشعار جديد',
    message: payload.message || '',
    relatedRequestId: payload.relatedRequestId ? String(payload.relatedRequestId) : '',
    isRead: false,
    data: payload.data || {},
    createdAt: new Date(),
  };

  if (payload.recipient && /^[0-9a-fA-F]{24}$/.test(String(payload.recipient))) {
    item.recipient = payload.recipient;
  }
  if (payload.relatedRequest && /^[0-9a-fA-F]{24}$/.test(String(payload.relatedRequest))) {
    item.relatedRequest = payload.relatedRequest;
  }
  if (payload.relatedOffer && /^[0-9a-fA-F]{24}$/.test(String(payload.relatedOffer))) {
    item.relatedOffer = payload.relatedOffer;
  }

  try {
    await connectDB();
    const created = await NotificationModel.create(item);
    const plain = created.toObject ? created.toObject() : created;
    broadcastNotificationSSE(plain);
    return plain;
  } catch (err) {
    const memItem = {
      ...item,
      _id: 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      createdAt: new Date().toISOString(),
    };
    global._munafizeen_notifications.unshift(memItem);
    if (global._munafizeen_notifications.length > 50) {
      global._munafizeen_notifications.length = 50;
    }
    broadcastNotificationSSE(memItem);
    return memItem;
  }
}

// GET /api/notifications/stream - Real-time Server-Sent Events stream
router.get('/stream', (req, res) => {
  const { userId = '', phone = '' } = req.query;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  res.write(': connected\n\n');

  const client = {
    res,
    userId: userId ? String(userId) : '',
    phone: phone ? String(phone) : '',
  };
  sseClients.add(client);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch (_) {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 18000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
});

// GET /api/notifications
router.get('/', async (req, res) => {
  const { userId, phone } = req.query;

  try {
    await connectDB();
    const orFilters = [{ recipientId: 'global' }];
    if (userId) {
      orFilters.push({ recipientId: String(userId) });
      if (/^[0-9a-fA-F]{24}$/.test(String(userId))) {
        orFilters.push({ recipient: userId });
      }
    }
    if (phone) {
      orFilters.push({ recipientId: String(phone) });
    }

    const notifications = await NotificationModel.find({ $or: orFilters })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({
      success: true,
      data: notifications,
      unreadCount,
      source: 'mongodb',
    });
  } catch (err) {
    const list = (global._munafizeen_notifications || []).filter((n) => {
      if (n.recipientId === 'global') return true;
      if (userId && String(n.recipientId) === String(userId)) return true;
      if (phone && String(n.recipientId) === String(phone)) return true;
      return !userId && !phone;
    });
    const unreadCount = list.filter((n) => !n.isRead).length;
    return res.json({
      success: true,
      data: list,
      unreadCount,
      source: 'mock_fallback',
    });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', async (req, res) => {
  const { userId, phone } = req.body || {};

  try {
    await connectDB();
    const orFilters = [{ recipientId: 'global' }];
    if (userId) {
      orFilters.push({ recipientId: String(userId) });
      if (/^[0-9a-fA-F]{24}$/.test(String(userId))) {
        orFilters.push({ recipient: userId });
      }
    }
    if (phone) {
      orFilters.push({ recipientId: String(phone) });
    }
    await NotificationModel.updateMany({ $or: orFilters, isRead: false }, { $set: { isRead: true } });
    return res.json({ success: true, message: 'تم تحديد جميع الإشعارات كمقروءة' });
  } catch (err) {
    (global._munafizeen_notifications || []).forEach((n) => {
      n.isRead = true;
    });
    return res.json({ success: true, message: 'تم التحديث محلياً' });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res) => {
  const { id } = req.params;

  try {
    await connectDB();
    if (/^[0-9a-fA-F]{24}$/.test(String(id))) {
      const updated = await NotificationModel.findByIdAndUpdate(
        id,
        { $set: { isRead: true } },
        { new: true }
      ).lean();
      if (updated) {
        return res.json({ success: true, data: updated });
      }
    }
  } catch (err) {}

  const memItem = (global._munafizeen_notifications || []).find((n) => String(n._id) === String(id));
  if (memItem) memItem.isRead = true;
  return res.json({ success: true, data: memItem || { _id: id, isRead: true } });
});

export default router;
