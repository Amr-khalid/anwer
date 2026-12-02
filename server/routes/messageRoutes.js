import express from 'express';
import { connectDB } from '../lib/db.js';
import MessageModel from '../models/Message.js';
import RequestModel from '../models/Request.js';
import UserModel from '../models/User.js';
import {
  getMockMessages,
  addMockMessage,
  archiveMockConversation,
  deleteMockConversation,
  deleteAllMockConversations,
} from '../lib/mockStore.js';
import { createNotificationSafe } from './notificationRoutes.js';

const router = express.Router();

const GENERIC_PEER_NAMES = new Set([
  'المساعد المعتمد',
  'طالب الخدمة',
  'طالب مساعدة',
  'المستخدم',
  'مستخدم',
  '',
]);

function isValidObjectId(val) {
  return typeof val === 'string' && /^[a-fA-F0-9]{24}$/.test(val.trim());
}

function getActorKey(userId) {
  const uid = userId ? String(userId).trim() : '';
  return uid || 'global';
}

async function buildUserMessagesScope({ userId, phone }) {
  const uid = userId ? String(userId).trim() : '';
  const actorKey = getActorKey(uid);
  let linkedRequestIds = [];

  if (uid || phone) {
    const reqOr = [];
    if (isValidObjectId(uid)) {
      reqOr.push({ requester: uid }, { assignedExecutor: uid });
    }
    if (uid) {
      reqOr.push({ requesterId: uid }, { assignedExecutorId: uid });
    }
    if (phone) {
      reqOr.push({ requesterPhone: String(phone) }, { assignedExecutorPhone: String(phone) });
    }
    if (reqOr.length > 0) {
      const userRequests = await RequestModel.find({ $or: reqOr }).select('_id').lean();
      linkedRequestIds = userRequests.map((r) => String(r._id));
    }
  }

  const msgQuery = {
    deletedBy: { $nin: [actorKey, 'all'] },
  };
  if (uid) {
    const msgOr = [{ senderId: uid }, { recipientId: uid }];
    if (linkedRequestIds.length > 0) {
      msgOr.push({ requestId: { $in: linkedRequestIds } });
    }
    msgQuery.$or = msgOr;
  }

  return { uid, actorKey, linkedRequestIds, msgQuery };
}

function buildThreadFilter({ requestId, peerId, userId }) {
  const reqId = requestId ? String(requestId).trim() : '';
  const peer = peerId ? String(peerId).trim() : '';
  const uid = userId ? String(userId).trim() : '';
  const conditions = [];

  if (reqId && reqId !== 'general') {
    conditions.push({ requestId: reqId });
  }

  if (peer) {
    const peerIds = new Set([peer]);
    if (peer !== 'user-client' && peer !== 'exec-assigned') {
      // Include auto-seeded placeholder participants attached to the same request
      if (reqId && reqId !== 'general') {
        peerIds.add('exec-assigned');
        peerIds.add('user-client');
      }
    }
    const idList = Array.from(peerIds);
    conditions.push({
      $or: [{ senderId: { $in: idList } }, { recipientId: { $in: idList } }],
    });
  }

  if (uid) {
    const userScoped = [{ senderId: uid }, { recipientId: uid }];
    if (reqId && reqId !== 'general') {
      userScoped.push({ requestId: reqId });
    }
    conditions.push({ $or: userScoped });
  }

  if (conditions.length === 0) return null;
  return conditions.length === 1 ? conditions[0] : { $and: conditions };
}

async function loadUserLookupMaps(idCandidates = [], nameCandidates = []) {
  const validIds = Array.from(new Set(idCandidates.map((x) => String(x || '').trim()).filter(isValidObjectId)));
  const cleanNames = Array.from(
    new Set(nameCandidates.map((x) => String(x || '').trim()).filter((n) => n && !GENERIC_PEER_NAMES.has(n)))
  );
  const orConditions = [];
  if (validIds.length > 0) orConditions.push({ _id: { $in: validIds } });
  if (cleanNames.length > 0) orConditions.push({ name: { $in: cleanNames } });

  const byId = new Map();
  const byName = new Map();
  if (orConditions.length === 0) return { byId, byName };

  const users = await UserModel.find({ $or: orConditions })
    .select('name avatar phone role rating skills completedTasksCount craftsmanProfile')
    .lean();

  for (const u of users) {
    const uid = String(u._id);
    byId.set(uid, u);
    if (u.name) byName.set(String(u.name).trim(), u);
  }
  return { byId, byName };
}

// GET /api/messages/unread-count - Lightweight unread counter for BottomTabBar badge
router.get('/unread-count', async (req, res) => {
  const { userId } = req.query;
  const uid = userId ? String(userId).trim() : '';
  if (!uid) {
    return res.json({ success: true, unreadCount: 0 });
  }
  try {
    await connectDB();
    const unreadCount = await MessageModel.countDocuments({
      recipientId: uid,
      isRead: false,
      deletedBy: { $nin: [uid, 'all'] },
      archivedBy: { $ne: uid },
    });
    return res.json({ success: true, unreadCount });
  } catch (error) {
    return res.json({ success: true, unreadCount: 0 });
  }
});

// GET /api/messages/conversations - Grouped chat inbox for all people a user chatted with
router.get('/conversations', async (req, res) => {
  const { userId, phone } = req.query;
  const uid = userId ? String(userId).trim() : '';
  const actorKey = getActorKey(uid);

  try {
    await connectDB();

    const { msgQuery } = await buildUserMessagesScope({ userId: uid, phone });

    const rawMessages = await MessageModel.find(msgQuery)
      .sort({ createdAt: -1 })
      .limit(350)
      .lean();

    const uniqueReqIds = Array.from(
      new Set(rawMessages.map((m) => String(m.requestId || '')).filter(isValidObjectId))
    );

    const reqDocs =
      uniqueReqIds.length > 0
        ? await RequestModel.find({ _id: { $in: uniqueReqIds } })
            .populate('requester', 'name avatar phone role rating skills completedTasksCount craftsmanProfile')
            .populate('assignedExecutor', 'name avatar phone role rating skills completedTasksCount craftsmanProfile')
            .lean()
        : [];
    const reqMap = new Map(reqDocs.map((r) => [String(r._id), r]));

    // Collect all user IDs & names across messages and linked requests to enrich real avatars & profiles
    const idCandidates = [];
    const nameCandidates = [];
    for (const msg of rawMessages) {
      if (msg.senderId) idCandidates.push(msg.senderId);
      if (msg.recipientId) idCandidates.push(msg.recipientId);
      if (msg.senderName) nameCandidates.push(msg.senderName);
      if (msg.recipientName) nameCandidates.push(msg.recipientName);
    }
    for (const r of reqDocs) {
      if (r.requesterId) idCandidates.push(r.requesterId);
      if (r.assignedExecutorId) idCandidates.push(r.assignedExecutorId);
      if (r.requesterName) nameCandidates.push(r.requesterName);
      if (r.assignedExecutorName) nameCandidates.push(r.assignedExecutorName);
    }
    const { byId: userById, byName: userByName } = await loadUserLookupMaps(idCandidates, nameCandidates);

    // Group conversations cleanly by requestId + peer participant
    const convMap = new Map();

    for (const msg of rawMessages) {
      const reqId = String(msg.requestId || 'general');
      const sId = String(msg.senderId || '');
      const rId = String(msg.recipientId || '');
      const sName = String(msg.senderName || '').trim();
      const rName = String(msg.recipientName || '').trim();

      let isMine = false;
      if (uid) {
        isMine = sId === uid;
      } else {
        isMine = msg.senderRole === 'requester';
      }

      let peerId = isMine ? rId : sId;
      let peerName = isMine ? rName : sName;
      let peerAvatar = isMine ? msg.recipientAvatar || '' : msg.senderAvatar || '';
      let peerRole = isMine ? (msg.senderRole === 'requester' ? 'executor' : 'requester') : msg.senderRole;
      let peerPhone = '';
      let peerRating = null;
      let peerCompletedTasks = null;
      let peerSpecialty = '';

      // Enrich directly from Request participant info when available
      const reqDoc = reqMap.get(reqId);
      if (reqDoc) {
        const reqOwnerId = String(reqDoc.requester?._id || reqDoc.requesterId || '');
        const execId = String(reqDoc.assignedExecutor?._id || reqDoc.assignedExecutorId || '');
        if (uid && reqOwnerId === uid && (peerId === 'exec-assigned' || GENERIC_PEER_NAMES.has(peerName))) {
          if (reqDoc.assignedExecutor?.name) peerName = reqDoc.assignedExecutor.name;
          else if (reqDoc.assignedExecutorName) peerName = reqDoc.assignedExecutorName;
          if (reqDoc.assignedExecutor?._id) peerId = String(reqDoc.assignedExecutor._id);
          if (!peerAvatar && reqDoc.assignedExecutor?.avatar) peerAvatar = reqDoc.assignedExecutor.avatar;
          peerPhone = reqDoc.assignedExecutor?.phone || reqDoc.assignedExecutorPhone || '';
          peerRating = reqDoc.assignedExecutor?.rating?.average ?? null;
          peerCompletedTasks = reqDoc.assignedExecutor?.completedTasksCount ?? null;
          peerSpecialty =
            reqDoc.assignedExecutor?.craftsmanProfile?.professionLabelAr ||
            reqDoc.assignedExecutor?.skills?.[0] ||
            '';
        } else if (uid && execId === uid && (peerId === 'user-client' || GENERIC_PEER_NAMES.has(peerName))) {
          if (reqDoc.requester?.name) peerName = reqDoc.requester.name;
          else if (reqDoc.requesterName) peerName = reqDoc.requesterName;
          if (reqDoc.requester?._id) peerId = String(reqDoc.requester._id);
          if (!peerAvatar && (reqDoc.requester?.avatar || reqDoc.requesterAvatar)) {
            peerAvatar = reqDoc.requester?.avatar || reqDoc.requesterAvatar;
          }
          peerPhone = reqDoc.requester?.phone || reqDoc.requesterPhone || '';
          peerRating = reqDoc.requester?.rating?.average ?? null;
        }
      }

      // Enrich live from UserModel (highest priority for fresh avatar, name, phone, rating)
      const matchedUser = userById.get(peerId) || userByName.get(peerName) || null;
      if (matchedUser) {
        if (matchedUser.name) peerName = matchedUser.name;
        if (matchedUser.avatar) peerAvatar = matchedUser.avatar;
        if (matchedUser.phone) peerPhone = matchedUser.phone;
        if (matchedUser.role) peerRole = matchedUser.role;
        if (matchedUser.rating?.average !== undefined) peerRating = matchedUser.rating.average;
        if (matchedUser.completedTasksCount !== undefined) {
          peerCompletedTasks = matchedUser.completedTasksCount;
        }
        peerSpecialty =
          matchedUser.craftsmanProfile?.professionLabelAr ||
          matchedUser.skills?.[0] ||
          peerSpecialty;
      }

      // Group cleanly by canonical peer identity so the same person never duplicates across requests
      const normPhone = String(peerPhone || '').replace(/\D/g, '').slice(-10);
      const isRealPeerId = Boolean(peerId && !['exec-assigned', 'user-client', 'global', 'default'].includes(peerId));
      const isRealPeerName = Boolean(peerName && !GENERIC_PEER_NAMES.has(peerName));
      const convKey = isRealPeerId
        ? `peer:${peerId}`
        : normPhone.length >= 8
        ? `phone:${normPhone}`
        : isRealPeerName
        ? `name:${peerName.toLowerCase()}`
        : `${reqId}::${peerId || 'default'}`;

      const existing = convMap.get(convKey);
      const isUnreadIncoming =
        !msg.isRead &&
        ((uid && sId !== uid) || (!uid && msg.senderRole !== 'requester'));
      const archivedList = Array.isArray(msg.archivedBy) ? msg.archivedBy.map(String) : [];
      const msgIsArchived = archivedList.includes(actorKey);

      if (!existing) {
        convMap.set(convKey, {
          conversationId: convKey,
          requestId: reqId,
          requestIds: [reqId],
          requestTitle: reqDoc?.title || msg.requestTitle || '',
          requestStatus: reqDoc?.status || 'open',
          category: reqDoc?.category || '',
          peerId: peerId || 'exec-assigned',
          peerName: peerName || 'المساعد المعتمد',
          peerAvatar: peerAvatar || '',
          peerRole: peerRole || 'executor',
          peerPhone: peerPhone || '',
          peerRating,
          peerCompletedTasks,
          peerSpecialty,
          lastMessageText: msg.text || '',
          lastMessageSenderId: sId,
          lastMessageSenderName: sName,
          lastMessageIsMine: isMine,
          lastMessageAt: msg.createdAt || new Date().toISOString(),
          unreadCount: isUnreadIncoming ? 1 : 0,
          messagesCount: 1,
          isArchived: msgIsArchived,
          _hasGenericName: GENERIC_PEER_NAMES.has(peerName),
        });
      } else {
        existing.messagesCount += 1;
        if (!existing.requestIds.includes(reqId)) {
          existing.requestIds.push(reqId);
        }
        if (isUnreadIncoming) existing.unreadCount += 1;
        if (existing._hasGenericName && peerName && !GENERIC_PEER_NAMES.has(peerName)) {
          existing.peerName = peerName;
          existing._hasGenericName = false;
        }
        if (!existing.peerAvatar && peerAvatar) existing.peerAvatar = peerAvatar;
        if (!existing.peerPhone && peerPhone) existing.peerPhone = peerPhone;
        if (existing.peerRating === null && peerRating !== null) existing.peerRating = peerRating;
        if (existing.peerCompletedTasks === null && peerCompletedTasks !== null) {
          existing.peerCompletedTasks = peerCompletedTasks;
        }
        if (!existing.peerSpecialty && peerSpecialty) existing.peerSpecialty = peerSpecialty;
      }
    }

    // Merge pure auto-seed card into real peer card on the same requestId if both exist
    const byReqCount = new Map();
    for (const c of convMap.values()) {
      byReqCount.set(c.requestId, (byReqCount.get(c.requestId) || 0) + 1);
    }

    const conversations = [];
    for (const c of convMap.values()) {
      if (
        byReqCount.get(c.requestId) > 1 &&
        (c.peerId === 'user-client' || (c.peerId === 'exec-assigned' && c._hasGenericName)) &&
        c.messagesCount === 1
      ) {
        continue;
      }
      const { _hasGenericName, ...clean } = c;
      conversations.push(clean);
    }

    conversations.sort(
      (a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
    );

    return res.json({
      success: true,
      count: conversations.length,
      data: conversations,
    });
  } catch (error) {
    const mock = getMockMessages({ userId: uid, actorKey });
    const grouped = new Map();
    mock.forEach((m) => {
      const k = String(m.requestId || 'general');
      const archArr = Array.isArray(m.archivedBy) ? m.archivedBy.map(String) : [];
      grouped.set(k, {
        conversationId: k,
        requestId: k,
        requestTitle: m.requestTitle || '',
        requestStatus: 'open',
        peerId: m.senderId || 'exec-assigned',
        peerName: m.senderName || 'المساعد المعتمد',
        peerAvatar: '',
        peerRole: m.senderRole || 'executor',
        lastMessageText: m.text || '',
        lastMessageIsMine: m.senderRole === 'requester',
        lastMessageAt: m.createdAt || new Date().toISOString(),
        unreadCount: m.isRead ? 0 : 1,
        messagesCount: (grouped.get(k)?.messagesCount || 0) + 1,
        isArchived: archArr.includes(actorKey),
      });
    });
    return res.json({
      success: true,
      count: grouped.size,
      data: Array.from(grouped.values()),
    });
  }
});

// PATCH /api/messages/conversations/archive - Archive or unarchive a conversation for current user
router.patch('/conversations/archive', async (req, res) => {
  const { requestId, peerId, userId, archived = true } = req.body || {};
  const actorKey = getActorKey(userId);
  const filter = buildThreadFilter({ requestId, peerId, userId });

  if (!filter) {
    return res.status(400).json({ success: false, error: 'Missing conversation identifier' });
  }

  try {
    await connectDB();
    const updateOp = archived
      ? { $addToSet: { archivedBy: actorKey } }
      : { $pull: { archivedBy: actorKey } };
    const result = await MessageModel.updateMany(filter, updateOp);
    archiveMockConversation({ requestId, peerId, actorKey, archived: Boolean(archived) });
    return res.json({
      success: true,
      archived: Boolean(archived),
      modifiedCount: result.modifiedCount ?? 0,
    });
  } catch (error) {
    const updated = archiveMockConversation({ requestId, peerId, actorKey, archived: Boolean(archived) });
    return res.json({ success: true, archived: Boolean(archived), modifiedCount: updated });
  }
});

// POST /api/messages/conversations/delete - Delete a single conversation for current user
router.post('/conversations/delete', async (req, res) => {
  const { requestId, peerId, userId } = req.body || {};
  const actorKey = getActorKey(userId);
  const filter = buildThreadFilter({ requestId, peerId, userId });

  if (!filter) {
    return res.status(400).json({ success: false, error: 'Missing conversation identifier' });
  }

  try {
    await connectDB();
    const result = await MessageModel.updateMany(filter, {
      $addToSet: { deletedBy: actorKey },
    });
    deleteMockConversation({ requestId, peerId, actorKey });
    return res.json({
      success: true,
      deletedCount: result.modifiedCount ?? 0,
    });
  } catch (error) {
    const deletedCount = deleteMockConversation({ requestId, peerId, actorKey });
    return res.json({ success: true, deletedCount });
  }
});

// POST /api/messages/conversations/delete-all - Delete all conversations (or inbox / archived subset) for user
router.post('/conversations/delete-all', async (req, res) => {
  const { userId, phone, scope = 'all' } = req.body || {};
  const uid = userId ? String(userId).trim() : '';
  const actorKey = getActorKey(uid);

  if (!uid && !phone) {
    return res.status(400).json({ success: false, error: 'userId is required to clear conversations' });
  }

  try {
    await connectDB();
    const { msgQuery } = await buildUserMessagesScope({ userId: uid, phone });
    if (scope === 'archived') {
      msgQuery.archivedBy = actorKey;
    } else if (scope === 'inbox') {
      msgQuery.archivedBy = { $ne: actorKey };
    }

    const result = await MessageModel.updateMany(msgQuery, {
      $addToSet: { deletedBy: actorKey },
    });
    deleteAllMockConversations({ actorKey, scope });
    return res.json({
      success: true,
      scope,
      deletedCount: result.modifiedCount ?? 0,
    });
  } catch (error) {
    const deletedCount = deleteAllMockConversations({ actorKey, scope });
    return res.json({ success: true, scope, deletedCount });
  }
});

// NLP Regex Shield for off-platform circumvention (Phones, WhatsApp, external cash keywords)
const NLP_CIRCUMVENTION_REGEX = /(\+?\d{8,14}|واتس|whatsapp|فون|رقمي|كاش برة|نتحاسب برة|كلمنا فون|فلوس برة|خارج التطبيق)/i;

// Smart Helper Response Generator
function generateHelperReply(userText) {
  const lower = userText.toLowerCase();

  if (
    lower.includes('أين') ||
    lower.includes('فين') ||
    lower.includes('وصلت') ||
    lower.includes('تأخرت') ||
    lower.includes('طريق') ||
    lower.includes('where') ||
    lower.includes('eta')
  ) {
    return 'أنا في الطريق إليك الآن ومتبقي حوالي 5 دقائق وسأصل إلى موقعك مباشرة.';
  }
  if (
    lower.includes('سعر') ||
    lower.includes('تكلفة') ||
    lower.includes('فلوس') ||
    lower.includes('حساب') ||
    lower.includes('كام') ||
    lower.includes('price') ||
    lower.includes('cost')
  ) {
    return 'التسعير محدد ومعتمد مسبقاً داخل التطبيق، والدفع مؤمن بالكامل بعد فحص وإتمام الخدمة.';
  }
  if (
    lower.includes('عنوان') ||
    lower.includes('مكان') ||
    lower.includes('شقة') ||
    lower.includes('دور') ||
    lower.includes('عمارة') ||
    lower.includes('مدخل') ||
    lower.includes('address')
  ) {
    return 'تم استلام تفاصيل العنوان بدقة، سأتصل بك فور وصولي أمام المدخل مباشرة.';
  }
  if (
    lower.includes('أدوات') ||
    lower.includes('قطع') ||
    lower.includes('عدة') ||
    lower.includes('غيار') ||
    lower.includes('tools')
  ) {
    return 'معي كافة المعدات والأجهزة الفنية اللازمة للفحص والصيانة الفورية في الموقع.';
  }
  if (
    lower.includes('شكرا') ||
    lower.includes('تسلم') ||
    lower.includes('تمام') ||
    lower.includes('ok') ||
    lower.includes('thanks')
  ) {
    return 'العفو تحت أمرك دائماً، دقيقة واحدة وأكون أمامك.';
  }

  return 'تمام يا فندم، ملاحظتك واضحة وسأهتم بها فور وصولي للموقع.';
}

// GET /api/messages
router.get('/', async (req, res) => {
  const { requestId, requestIds, peerId, since, userId } = req.query;
  const uid = userId ? String(userId).trim() : '';
  const peer = peerId ? String(peerId).trim() : '';
  const actorKey = getActorKey(uid);

  try {
    await connectDB();
    const query = {
      deletedBy: { $nin: [actorKey, 'all'] },
    };
    const idList = requestIds
      ? String(requestIds)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (requestId) idList.push(String(requestId).trim());
    const uniqueReqIds = Array.from(new Set(idList));

    const isRealPeer = Boolean(peer && !['exec-assigned', 'user-client', 'global', 'default'].includes(peer));
    if (uid && isRealPeer) {
      const orClauses = [
        { senderId: uid, recipientId: peer },
        { senderId: peer, recipientId: uid },
      ];
      if (uniqueReqIds.length > 0) {
        orClauses.push({ requestId: { $in: uniqueReqIds } });
      }
      query.$or = orClauses;
    } else if (uniqueReqIds.length > 1) {
      query.requestId = { $in: uniqueReqIds };
    } else if (uniqueReqIds.length === 1) {
      query.requestId = uniqueReqIds[0];
    }

    if (since) {
      query.createdAt = { $gt: new Date(since) };
    }

    let messages = await MessageModel.find(query).sort({ createdAt: 1 }).limit(200).lean();

    let linkedReq = null;
    if (requestId && isValidObjectId(String(requestId))) {
      linkedReq = await RequestModel.findById(String(requestId))
        .populate('requester', 'name avatar phone role rating skills completedTasksCount')
        .populate('assignedExecutor', 'name avatar phone role rating skills completedTasksCount craftsmanProfile')
        .lean()
        .catch(() => null);
    }

    // Seed initial greeting only when no messages ever existed on this request (do not re-seed deleted threads)
    if (requestId && messages.length === 0 && !since) {
      const totalEver = await MessageModel.countDocuments({ requestId: String(requestId) }).catch(() => 0);
      if (totalEver === 0) {
        const execUser = linkedReq?.assignedExecutor || null;
        const reqUser = linkedReq?.requester || null;
        const initialGreeting = {
          requestId: String(requestId),
          requestTitle: linkedReq?.title || '',
          senderId: execUser?._id ? String(execUser._id) : 'exec-assigned',
          senderName: execUser?.name || linkedReq?.assignedExecutorName || 'المساعد المعتمد',
          senderAvatar: execUser?.avatar || linkedReq?.assignedExecutorAvatar || '',
          senderRole: 'executor',
          recipientId: reqUser?._id ? String(reqUser._id) : (linkedReq?.requesterId || 'user-client'),
          recipientName: reqUser?.name || linkedReq?.requesterName || 'طالب الخدمة',
          recipientAvatar: reqUser?.avatar || linkedReq?.requesterAvatar || '',
          text: 'مرحباً بك! تم استلام وتأكيد طلبك وأنا في طريقي إليك الآن. يمكنك مراسلتي هنا لأي استفسار أو تفاصيل إضافية حول موقعك.',
          isRead: true,
          createdAt: new Date(),
        };

        try {
          const created = await MessageModel.create(initialGreeting);
          messages = [created.toObject ? created.toObject() : created];
        } catch (seedErr) {
          messages = [addMockMessage(initialGreeting)];
        }
      }
    }

    // Enrich all messages with live sender & recipient avatars from UserModel
    const msgIdCandidates = [];
    const msgNameCandidates = [];
    messages.forEach((m) => {
      if (m.senderId) msgIdCandidates.push(m.senderId);
      if (m.recipientId) msgIdCandidates.push(m.recipientId);
      if (m.senderName) msgNameCandidates.push(m.senderName);
      if (m.recipientName) msgNameCandidates.push(m.recipientName);
    });
    const { byId: msgUserById, byName: msgUserByName } = await loadUserLookupMaps(msgIdCandidates, msgNameCandidates);

    const enrichedMessages = messages.map((m) => {
      const sUser = msgUserById.get(String(m.senderId || '')) || msgUserByName.get(String(m.senderName || '').trim());
      const rUser = msgUserById.get(String(m.recipientId || '')) || msgUserByName.get(String(m.recipientName || '').trim());
      return {
        ...m,
        senderName: sUser?.name || m.senderName,
        senderAvatar: sUser?.avatar || m.senderAvatar || '',
        recipientName: rUser?.name || m.recipientName,
        recipientAvatar: rUser?.avatar || m.recipientAvatar || '',
      };
    });

    return res.json({ success: true, count: enrichedMessages.length, data: enrichedMessages });
  } catch (error) {
    const mock = getMockMessages({ requestId, userId: uid, actorKey });
    return res.json({ success: true, count: mock.length, data: mock });
  }
});

// POST /api/messages - Send message with NLP Shield Protection & Automated Interactive Helper Response
router.post('/', async (req, res) => {
  try {
    const {
      requestId = 'general',
      senderId = 'user-client',
      senderName = 'المستخدم',
      senderRole = 'requester',
      recipientId = 'exec-assigned',
      recipientName = 'المساعد المعتمد',
      text = '',
    } = req.body;

    if (!text.trim()) {
      return res.status(400).json({ success: false, error: 'نص الرسالة مطلوب' });
    }

    // 1. NLP Shield Check (Anti-Circumvention)
    if (NLP_CIRCUMVENTION_REGEX.test(text)) {
      return res.status(403).json({
        success: false,
        blocked: true,
        error: 'تنبيه أمني: تم حجب الرسالة لاحتوائها على رقم هاتف أو وسيلة اتصال خارجية أو طلب مالي خارج المنصة. يرجى إتمام التواصل والدفع داخل التطبيق لحمايتك وضمان سلامة المعاملة.',
      });
    }

    let resolvedSenderAvatar = req.body.senderAvatar || '';
    let resolvedSenderName = senderName;
    let resolvedRecipientAvatar = req.body.recipientAvatar || '';
    let resolvedRecipientName = recipientName;
    let resolvedRequestTitle = req.body.requestTitle || '';

    try {
      await connectDB();
      const { byId: postUserById, byName: postUserByName } = await loadUserLookupMaps(
        [senderId, recipientId],
        [senderName, recipientName]
      );
      const sUser = postUserById.get(String(senderId)) || postUserByName.get(String(senderName).trim());
      const rUser = postUserById.get(String(recipientId)) || postUserByName.get(String(recipientName).trim());
      if (sUser) {
        if (!resolvedSenderAvatar && sUser.avatar) resolvedSenderAvatar = sUser.avatar;
        if (sUser.name) resolvedSenderName = sUser.name;
      }
      if (rUser) {
        if (!resolvedRecipientAvatar && rUser.avatar) resolvedRecipientAvatar = rUser.avatar;
        if (rUser.name) resolvedRecipientName = rUser.name;
      }
      if (!resolvedRequestTitle && isValidObjectId(String(requestId))) {
        const reqDoc = await RequestModel.findById(String(requestId)).select('title').lean();
        if (reqDoc?.title) resolvedRequestTitle = reqDoc.title;
      }
    } catch (_) {}

    const newMessage = {
      requestId: String(requestId),
      requestTitle: resolvedRequestTitle,
      senderId: String(senderId),
      senderName: resolvedSenderName,
      senderAvatar: resolvedSenderAvatar,
      senderRole,
      recipientId: String(recipientId),
      recipientName: resolvedRecipientName,
      recipientAvatar: resolvedRecipientAvatar,
      text: text.trim(),
      isRead: false,
      createdAt: new Date(),
    };

    let createdMessage = null;

    try {
      await connectDB();
      createdMessage = await MessageModel.create(newMessage);
    } catch (dbErr) {
      createdMessage = addMockMessage({
        ...newMessage,
        _id: 'msg-' + Date.now(),
      });
    }

    // Emit instant notification asynchronously so POST /api/messages responds immediately
    createNotificationSafe({
      recipientId:
        recipientId &&
        String(recipientId) !== 'exec-assigned' &&
        String(recipientId) !== 'user-client'
          ? String(recipientId)
          : 'global',
      type: 'SYSTEM',
      title: `رسالة جديدة من ${resolvedSenderName || 'مستخدم'}`,
      message: text.trim(),
      relatedRequestId: String(requestId),
      data: {
        kind: 'NEW_MESSAGE',
        requestId: String(requestId),
        senderName: resolvedSenderName || 'مستخدم',
        senderAvatar: resolvedSenderAvatar || '',
        senderId: String(senderId || ''),
        messageId: String(createdMessage?._id || ''),
      },
    }).catch(() => {});

    // 2. Real-Time Interactive Simulation: If requester sent message, schedule helper's reply after 1200ms
    if (senderRole === 'requester') {
      setTimeout(async () => {
        try {
          const replyText = generateHelperReply(text);
          const helperReply = {
            requestId: String(requestId),
            requestTitle: resolvedRequestTitle,
            senderId: String(recipientId || 'exec-assigned'),
            senderName: resolvedRecipientName || 'المساعد المعتمد',
            senderAvatar: resolvedRecipientAvatar || '',
            senderRole: 'executor',
            recipientId: String(senderId || 'user-client'),
            recipientName: resolvedSenderName || 'المستخدم',
            recipientAvatar: resolvedSenderAvatar || '',
            text: replyText,
            isRead: false,
            createdAt: new Date(),
          };

          let savedReply = null;
          try {
            await connectDB();
            savedReply = await MessageModel.create(helperReply);
          } catch (e) {
            savedReply = addMockMessage(helperReply);
          }

          await createNotificationSafe({
            recipientId:
              senderId && String(senderId) !== 'user-client' ? String(senderId) : 'global',
            type: 'SYSTEM',
            title: `رسالة جديدة من ${helperReply.senderName}`,
            message: replyText,
            relatedRequestId: String(requestId),
            data: {
              kind: 'NEW_MESSAGE',
              requestId: String(requestId),
              senderName: helperReply.senderName,
              senderAvatar: helperReply.senderAvatar || '',
              senderId: String(helperReply.senderId || 'exec-assigned'),
              messageId: String(savedReply?._id || ''),
            },
          });
        } catch (simErr) {
          console.error('Error generating simulated helper response:', simErr);
        }
      }, 1200);
    }

    return res.status(201).json({
      success: true,
      data: createdMessage,
      message: 'تم إرسال الرسالة بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// PATCH /api/messages/read - Mark messages as read
router.patch('/read', async (req, res) => {
  try {
    const { requestId, userId } = req.body;
    await connectDB();
    const query = {};
    if (requestId) query.requestId = String(requestId);
    if (userId) {
      query.senderId = { $ne: String(userId) };
    }

    await MessageModel.updateMany(query, { $set: { isRead: true } });
    return res.json({ success: true, message: 'تم تحديث حالة القراءة' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
