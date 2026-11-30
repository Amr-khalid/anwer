// Clean in-memory repository (starts completely empty, powered by MongoDB)
const INITIAL_EXECUTORS = [];
const INITIAL_REQUESTS = [];
const INITIAL_OFFERS = [];

// In-memory store holders
global._munafizeen_requests = [];
global._munafizeen_executors = [];
global._munafizeen_offers = [];
global._munafizeen_notifications = [];


export function getMockRequests(filters = {}) {
  let list = [...global._munafizeen_requests];

  if (filters.category && filters.category !== 'all') {
    list = list.filter(r => r.category === filters.category);
  }

  if (filters.status && filters.status !== 'all') {
    list = list.filter(r => r.status === filters.status);
  }

  if (filters.urgency && filters.urgency !== 'all') {
    list = list.filter(r => r.urgency === filters.urgency);
  }

  if (filters.requesterId) {
    if (filters.requesterId === 'user-demo-1') {
      list = list.filter(r => r.requesterId === 'user-demo-1' || r.requester === 'user-demo-1' || r.requesterName === 'طارق الألفي');
    } else {
      list = list.filter(r => r.requesterId === filters.requesterId || r.requester === filters.requesterId);
    }
  }

  if (filters.executorId) {
    list = list.filter(r => r.assignedExecutorId === filters.executorId || (r.assignedExecutor && (r.assignedExecutor._id === filters.executorId || r.assignedExecutor === filters.executorId)));
  }

  if (filters.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(r => 
      r.title.toLowerCase().includes(q) || 
      r.description.toLowerCase().includes(q) ||
      (r.addressName && r.addressName.toLowerCase().includes(q))
    );
  }

  return list;
}

export function getMockRequestById(id) {
  const req = global._munafizeen_requests.find(r => String(r._id) === String(id));
  if (!req) return null;
  const offers = global._munafizeen_offers.filter(o => String(o.requestId) === String(id) || String(o.request) === String(id));
  return { ...req, offers };
}

export function addMockRequest(data) {
  const reqId = data.requesterId || data.requester || 'guest';
  const newReq = {
    _id: 'req-' + Date.now(),
    title: data.title,
    description: data.description,
    category: data.category || 'other',
    subService: data.subService || '',
    location: {
      type: 'Point',
      coordinates: data.coordinates || [31.2357, 30.0444],
      addressName: data.addressName || 'موقع محدد على الخريطة'
    },
    urgency: data.urgency || 'immediate',
    // Attach optional voice note data URI
    voiceNote: data.voiceNote || null,
    voiceTranscription: data.voiceTranscription || '',
    images: Array.isArray(data.images) ? data.images : [],
    scheduledFor: data.scheduledFor || null,
    budget: {
      min: Number(data.budgetMin) || 100,
      max: Number(data.budgetMax) || 300,
      currency: 'ج.م'
    },
    status: 'open',
    requester: reqId,
    requesterId: reqId,
    requesterName: data.requesterName || 'طالب الخدمة',
    requesterPhone: data.requesterPhone || '',
    allowRoutePreviewBeforeOffer: Boolean(data.allowRoutePreviewBeforeOffer),
    offersCount: 0,
    createdAt: new Date().toISOString()
  };

  global._munafizeen_requests.unshift(newReq);
  return newReq;
}


export function updateMockRequestStatus(requestId, updateData) {
  const req = global._munafizeen_requests.find(r => String(r._id) === String(requestId));
  if (req) {
    Object.assign(req, updateData, { updatedAt: new Date().toISOString() });
    if (updateData.status === 'open') {
      req.assignedExecutor = null;
      req.assignedExecutorId = '';
      req.assignedExecutorName = '';
      req.assignedExecutorPhone = '';
      req.assignedExecutorRating = null;
      req.acceptedOffer = null;
      req.finalPrice = null;
    }
    if (updateData.status === 'cancelled') {
      req.cancelledAt = new Date().toISOString();
    }
    if (updateData.status === 'completed') {
      req.completedAt = new Date().toISOString();
    }
  }
  return req;
}

export function getMockExecutors(filters = {}) {
  let list = [...global._munafizeen_executors];
  if (filters.skill) {
    list = list.filter(e => e.skills.some(s => s.includes(filters.skill)));
  }
  return list;
}

export function updateMockExecutorAvailability(executorId, isOnline, coords) {
  if (!global._munafizeen_executors) global._munafizeen_executors = [];
  const exec = global._munafizeen_executors.find(e => String(e._id) === String(executorId));
  if (exec) {
    exec.isOnline = Boolean(isOnline);
    if (coords && Array.isArray(coords) && coords.length === 2) {
      exec.location = {
        type: 'Point',
        coordinates: [Number(coords[0]), Number(coords[1])],
      };
    }
    return exec;
  }
  return null;
}

export function getMockOffersForRequest(requestId) {
  return global._munafizeen_offers.filter(o => String(o.requestId) === String(requestId) || String(o.request) === String(requestId));
}

export function addMockOffer(data) {
  const newOffer = {
    _id: 'off-' + Date.now(),
    requestId: data.requestId,
    request: data.requestId,
    executor: data.executorId || 'user-demo-1',
    executorId: data.executorId || 'user-demo-1',
    executorName: data.executorName || 'منفّذ معتمد',
    executorRating: Number(data.executorRating) || 4.9,
    executorPhone: data.executorPhone || '01000000000',
    price: Number(data.price) || 150,
    currency: 'ج.م',
    estimatedArrivalMinutes: Number(data.estimatedArrivalMinutes) || 15,
    travelMode: data.travelMode || data.executorVehicle || 'driving',
    distanceKm: data.distanceKm !== undefined && data.distanceKm !== null ? Number(data.distanceKm) : null,
    formattedDistance: data.formattedDistance || '',
    executorCoordinates: data.executorCoordinates || (data.lng && data.lat ? [Number(data.lng), Number(data.lat)] : null),
    message: data.message || 'جاهز للمساعدة فوراً.',
    status: 'pending',
    counterPrice: null,
    counterStatus: 'none',
    counterMessage: '',
    createdAt: new Date().toISOString()
  };

  global._munafizeen_offers.unshift(newOffer);

  // Increment offers count on the request
  const req = global._munafizeen_requests.find(r => String(r._id) === String(data.requestId));
  if (req) {
    req.offersCount = (req.offersCount || 0) + 1;
  }

  return newOffer;
}

export function updateMockOfferStatus(offerId, status, extra = {}) {
  const offer = global._munafizeen_offers.find(o => String(o._id) === String(offerId));
  if (offer) {
    offer.status = status;
    Object.assign(offer, extra);
    if (status === 'accepted') {
      const req = global._munafizeen_requests.find(r => String(r._id) === String(offer.requestId || offer.request));
      if (req) {
        req.status = 'assigned';
        req.acceptedOffer = offer._id;
        req.finalPrice = offer.counterStatus === 'accepted' ? offer.counterPrice : offer.price;
        req.assignedExecutor = offer.executorId || offer.executor;
        req.assignedExecutorId = offer.executorId || offer.executor;
        req.assignedExecutorName = offer.executorName;
        req.assignedExecutorPhone = offer.executorPhone;
        req.assignedExecutorRating = offer.executorRating;
        req.assignedRoadDistanceKm = offer.distanceKm || null;
        req.assignedRoadDistanceFormatted = offer.formattedDistance || '';
        req.assignedTravelMode = offer.travelMode || 'driving';
        if (offer.executorCoordinates) {
          req.assignedExecutorLocation = {
            type: 'Point',
            coordinates: offer.executorCoordinates,
          };
        }
      }
    }
  }
  return offer;
}

export function setMockCounterOffer(offerId, counterPrice, counterMessage) {
  const offer = global._munafizeen_offers.find(o => String(o._id) === String(offerId));
  if (offer) {
    offer.counterPrice = Number(counterPrice);
    offer.counterMessage = counterMessage || '';
    offer.counterStatus = 'pending';
    offer.counterUpdatedAt = new Date().toISOString();
  }
  return offer;
}

export function respondMockCounterOffer(offerId, counterStatus) {
  const offer = global._munafizeen_offers.find(o => String(o._id) === String(offerId));
  if (offer) {
    offer.counterStatus = counterStatus;
    if (counterStatus === 'accepted') {
      offer.price = offer.counterPrice;
    }
  }
  return offer;
}

export function withdrawMockOffersForRequest(requestId) {
  if (!global._munafizeen_offers) return;
  global._munafizeen_offers.forEach((o) => {
    if ((String(o.requestId) === String(requestId) || String(o.request) === String(requestId)) && o.status === 'accepted') {
      o.status = 'withdrawn';
    }
  });
}

export function getMockOffersByExecutor(executorId, status = 'all') {
  let list = global._munafizeen_offers.filter(o => String(o.executorId) === String(executorId) || String(o.executor) === String(executorId));
  if (status && status !== 'all') {
    list = list.filter(o => o.status === status);
  }
  return list.map(offer => {
    const req = global._munafizeen_requests.find(r => String(r._id) === String(offer.requestId || offer.request));
    return {
      ...offer,
      requestDetails: req || null,
    };
  });
}

export function getMockNotifications(userId = 'user-demo-1') {
  return (global._munafizeen_notifications || []).filter(n => !n.recipientId || n.recipientId === userId || n.recipient === userId);
}

export function addMockNotification(data) {
  if (!global._munafizeen_notifications) global._munafizeen_notifications = [];
  const notif = {
    _id: 'notif-' + Date.now(),
    recipientId: data.recipientId || 'user-demo-1',
    type: data.type || 'SYSTEM',
    title: data.title || 'إشعار جديد',
    message: data.message || '',
    relatedRequestId: data.relatedRequestId || '',
    isRead: false,
    createdAt: new Date().toISOString(),
    data: data.data || {},
  };
  global._munafizeen_notifications.unshift(notif);
  return notif;
}

export function markMockNotificationRead(notifId) {
  if (!global._munafizeen_notifications) return null;
  const notif = global._munafizeen_notifications.find(n => String(n._id) === String(notifId));
  if (notif) {
    notif.isRead = true;
  }
  return notif;
}

export function markAllMockNotificationsRead(userId = 'user-demo-1') {
  if (!global._munafizeen_notifications) return [];
  global._munafizeen_notifications.forEach(n => {
    if (!n.recipientId || n.recipientId === userId) {
      n.isRead = true;
    }
  });
  return global._munafizeen_notifications;
}

export function resetMockData() {
  global._munafizeen_requests = [...INITIAL_REQUESTS];
  global._munafizeen_executors = [...INITIAL_EXECUTORS];
  global._munafizeen_offers = [...INITIAL_OFFERS];
}

// In-Memory Message Helpers
global._munafizeen_messages = global._munafizeen_messages || [];

export function getMockMessages({ userId, actorKey, requestId, otherUserId }) {
  let list = [...(global._munafizeen_messages || [])];
  const actor = actorKey || (userId ? String(userId).trim() : 'global');
  list = list.filter((m) => {
    const del = Array.isArray(m.deletedBy) ? m.deletedBy.map(String) : [];
    return !del.includes(actor) && !del.includes('all');
  });

  if (userId && otherUserId) {
    list = list.filter(
      (m) =>
        (String(m.senderId) === String(userId) && String(m.recipientId) === String(otherUserId)) ||
        (String(m.senderId) === String(otherUserId) && String(m.recipientId) === String(userId))
    );
  } else if (requestId) {
    list = list.filter((m) => String(m.requestId) === String(requestId));
  } else if (userId) {
    list = list.filter((m) => String(m.senderId) === String(userId) || String(m.recipientId) === String(userId));
  }
  return list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

export function archiveMockConversation({ requestId, peerId, actorKey = 'global', archived = true }) {
  if (!global._munafizeen_messages) return 0;
  let updated = 0;
  global._munafizeen_messages.forEach((m) => {
    const matchReq = requestId && requestId !== 'general' ? String(m.requestId || 'general') === String(requestId) : true;
    const matchPeer =
      !peerId ||
      String(m.senderId) === String(peerId) ||
      String(m.recipientId) === String(peerId) ||
      ['exec-assigned', 'user-client'].includes(String(m.senderId)) ||
      ['exec-assigned', 'user-client'].includes(String(m.recipientId));
    if (matchReq && matchPeer) {
      const set = new Set(Array.isArray(m.archivedBy) ? m.archivedBy.map(String) : []);
      if (archived) set.add(String(actorKey));
      else set.delete(String(actorKey));
      m.archivedBy = Array.from(set);
      updated += 1;
    }
  });
  return updated;
}

export function deleteMockConversation({ requestId, peerId, actorKey = 'global' }) {
  if (!global._munafizeen_messages) return 0;
  let updated = 0;
  global._munafizeen_messages.forEach((m) => {
    const matchReq = requestId && requestId !== 'general' ? String(m.requestId || 'general') === String(requestId) : true;
    const matchPeer =
      !peerId ||
      String(m.senderId) === String(peerId) ||
      String(m.recipientId) === String(peerId) ||
      ['exec-assigned', 'user-client'].includes(String(m.senderId)) ||
      ['exec-assigned', 'user-client'].includes(String(m.recipientId));
    if (matchReq && matchPeer) {
      const set = new Set(Array.isArray(m.deletedBy) ? m.deletedBy.map(String) : []);
      set.add(String(actorKey));
      m.deletedBy = Array.from(set);
      updated += 1;
    }
  });
  return updated;
}

export function deleteAllMockConversations({ actorKey = 'global', scope = 'all' }) {
  if (!global._munafizeen_messages) return 0;
  let updated = 0;
  global._munafizeen_messages.forEach((m) => {
    const isArchived = Array.isArray(m.archivedBy) && m.archivedBy.map(String).includes(String(actorKey));
    if (scope === 'archived' && !isArchived) return;
    if (scope === 'inbox' && isArchived) return;
    const set = new Set(Array.isArray(m.deletedBy) ? m.deletedBy.map(String) : []);
    set.add(String(actorKey));
    m.deletedBy = Array.from(set);
    updated += 1;
  });
  return updated;
}

export function addMockMessage(data) {
  if (!global._munafizeen_messages) global._munafizeen_messages = [];
  const msg = {
    _id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    senderId: String(data.senderId),
    senderName: data.senderName || 'مستخدم',
    senderRole: data.senderRole || 'requester',
    senderAvatar: data.senderAvatar || '',
    recipientId: String(data.recipientId),
    recipientName: data.recipientName || 'مستخدم',
    recipientAvatar: data.recipientAvatar || '',
    requestId: data.requestId ? String(data.requestId) : '',
    requestTitle: data.requestTitle || '',
    text: String(data.text || '').trim(),
    isRead: false,
    archivedBy: [],
    deletedBy: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  global._munafizeen_messages.push(msg);
  return msg;
}

export function markMockMessagesRead({ userId, requestId, otherUserId }) {
  if (!global._munafizeen_messages) return 0;
  let count = 0;
  global._munafizeen_messages.forEach((m) => {
    if (String(m.recipientId) === String(userId) && !m.isRead) {
      if (requestId && String(m.requestId) === String(requestId)) {
        m.isRead = true;
        count++;
      } else if (otherUserId && String(m.senderId) === String(otherUserId)) {
        m.isRead = true;
        count++;
      }
    }
  });
  return count;
}


