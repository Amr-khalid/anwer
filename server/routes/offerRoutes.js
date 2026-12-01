import express from 'express';
import jwt from 'jsonwebtoken';
import { connectDB } from '../lib/db.js';
import OfferModel from '../models/Offer.js';
import RequestModel from '../models/Request.js';
import UserModel from '../models/User.js';
import { getMockOffersForRequest, addMockOffer, getMockRequestById } from '../lib/mockStore.js';
import { createNotificationSafe, broadcastRealtimeEvent } from './notificationRoutes.js';

const JWT_SECRET = process.env.JWT_SECRET || 'munafizeen_super_secure_secret_key_2026_jwt';

function extractAuthUserId(req) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
      return decoded?.id ? String(decoded.id).trim() : null;
    }
  } catch (_) {}
  return null;
}

async function computeServerOsrmRoute(originLat, originLng, destLat, destLng, travelMode = 'driving') {
  if (
    !Number.isFinite(originLat) ||
    !Number.isFinite(originLng) ||
    !Number.isFinite(destLat) ||
    !Number.isFinite(destLng)
  ) {
    return null;
  }
  const m = String(travelMode || '').toLowerCase();
  const profile = m === 'walking' || m === 'walk' ? 'foot' : m.includes('bike') || m.includes('moto') ? 'bike' : 'driving';
  const url = `https://router.project-osrm.org/route/v1/${profile}/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const data = await res.json();
    clearTimeout(timer);
    if (data?.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) {
      const r = data.routes[0];
      const distanceKm = Number((r.distance / 1000).toFixed(1));
      const rawDurMin = Math.max(1, Math.round(r.duration / 60));
      const durationMin =
        profile === 'bike'
          ? Math.max(1, Math.round(rawDurMin * 0.85))
          : profile === 'foot'
          ? Math.max(2, Math.round((distanceKm / 4.8) * 60))
          : rawDurMin;
      const routeGeometry = Array.isArray(r.geometry?.coordinates)
        ? r.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        : null;
      return { distanceKm, durationMin, routeGeometry };
    }
  } catch (_) {
    clearTimeout(timer);
  }
  return null;
}

const router = express.Router();

// GET /api/offers - Fetch offers by requestId OR batched requestIds OR executorId OR executorPhone
router.get('/', async (req, res) => {
  const { requestId, requestIds, executorId, executorPhone } = req.query;
  const batchIds = requestIds
    ? String(requestIds)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  try {
    await connectDB();
    const query = {};
    if (batchIds.length > 0) {
      query.$or = [
        { request: { $in: batchIds } },
        { requestId: { $in: batchIds } },
      ];
    } else if (requestId) {
      query.$or = [{ request: requestId }, { requestId: requestId }];
    } else if (executorId || executorPhone) {
      const execOr = [];
      if (executorId) execOr.push({ executorId: String(executorId) });
      if (executorPhone) execOr.push({ executorPhone: String(executorPhone) });
      query.$or = execOr;
    }

    if (batchIds.length > 0 || requestId || executorId || executorPhone) {
      const offers = await OfferModel.find(query)
        .populate(
          'request',
          'title category status addressName budget location description images voiceNote voiceTranscription requesterName requesterPhone requesterAvatar finalPrice securityPin createdAt completedAt rating review tip isRated ratedAt assignedExecutorName assignedExecutorPhone assignedExecutorAvatar assignedDurationMin assignedRoadDistanceKm'
        )
        .populate(
          'executor',
          'name avatar phone rating completedTasksCount specialty role isVerified'
        )
        .sort({ createdAt: -1 })
        .lean();

      if (offers.length > 0) {
        return res.json({ success: true, count: offers.length, data: offers, source: 'mongodb' });
      }
    }
  } catch (error) {}

  if (batchIds.length > 0) {
    const idSet = new Set(batchIds.map(String));
    const allMock = (global._munafizeen_offers || []).filter(
      (o) => idSet.has(String(o.requestId || o.request || ''))
    );
    return res.json({ success: true, count: allMock.length, data: allMock, source: 'mock_store' });
  }

  if (requestId) {
    const mockOffers = getMockOffersForRequest(requestId);
    return res.json({ success: true, count: mockOffers.length, data: mockOffers, source: 'mock_store' });
  }

  if (executorId || executorPhone) {
    const allMock = (global._munafizeen_offers || []).filter(
      (o) =>
        (executorId && String(o.executorId) === String(executorId)) ||
        (executorPhone && String(o.executorPhone) === String(executorPhone))
    );
    return res.json({ success: true, count: allMock.length, data: allMock, source: 'mock_store' });
  }

  return res.json({
    success: true,
    count: 0,
    data: [],
    source: 'empty',
  });
});

// POST /api/offers - Submit bid/offer from a nearby helper
router.post('/', async (req, res) => {
  try {
    const {
      requestId,
      executorId = 'exec-1',
      executorName = 'مساعد معتمد',
      executorPhone = '01011112222',
      executorRating = 4.9,
      price = 150,
      estimatedArrivalMinutes = 12,
      travelMode = 'driving',
      message = 'أنا قريب منك وجاهز للوصول فوراً بالمعدات.',
      distanceKm = 1.8,
      executorAvatar = '',
      executorLat = null,
      executorLng = null,
    } = req.body;

    if (!requestId || !price) {
      return res.status(400).json({ success: false, error: 'معرف الطلب والسعر مطلوبان' });
    }

    const normPhone = (p) => String(p || '').replace(/[\s\-()+]/g, '').trim();
    let targetReqCheck = null;
    if (/^[0-9a-fA-F]{24}$/.test(String(requestId))) {
      try {
        await connectDB();
        targetReqCheck = await RequestModel.findById(requestId)
          .select('requester requesterId requesterPhone')
          .lean();
      } catch (_) {}
    }
    if (!targetReqCheck) {
      targetReqCheck = getMockRequestById(requestId);
    }
    if (targetReqCheck) {
      const ownerIds = [
        targetReqCheck.requesterId,
        targetReqCheck.requester?._id,
        typeof targetReqCheck.requester === 'string' || typeof targetReqCheck.requester === 'object'
          ? String(targetReqCheck.requester?._id || targetReqCheck.requester || '')
          : '',
      ]
        .map((v) => String(v || '').trim())
        .filter(Boolean);
      const authUserId = extractAuthUserId(req);
      const bidderIds = [authUserId, executorId]
        .map((v) => String(v || '').trim())
        .filter(Boolean);
      const ownerPhone = normPhone(targetReqCheck.requesterPhone);
      const bidPhone = normPhone(executorPhone);

      const sameUserById = bidderIds.some((uid) => ownerIds.includes(uid));
      const sameUserByPhone = Boolean(bidPhone && ownerPhone && bidPhone === ownerPhone);
      if (sameUserById || sameUserByPhone) {
        return res.status(400).json({ success: false, error: 'لا يمكنك تقديم عرض على طلب قمت بنشره بنفسك' });
      }
    }

    const newOffer = {
      requestId,
      request: requestId,
      executorId,
      executorName,
      executorPhone,
      executorAvatar: executorAvatar || '',
      executorRating,
      price: Number(price),
      currency: 'ج.م',
      estimatedArrivalMinutes: Number(estimatedArrivalMinutes),
      travelMode,
      message,
      distanceKm: Number(distanceKm),
      ...(Number.isFinite(Number(executorLat)) && Number.isFinite(Number(executorLng))
        ? { executorCoordinates: [Number(executorLng), Number(executorLat)] }
        : {}),
      status: 'pending',
      createdAt: new Date(),
    };

    if (/^[0-9a-fA-F]{24}$/.test(String(executorId || ''))) {
      newOffer.executor = String(executorId);
    }

    if (/^[0-9a-fA-F]{24}$/.test(requestId)) {
      try {
        await connectDB();
        const created = await OfferModel.create(newOffer);

        // Run offer count update & notification non-blocking so bid submission finishes immediately
        RequestModel.findByIdAndUpdate(
          requestId,
          { $inc: { offersCount: 1 } },
          { returnDocument: 'after' }
        )
          .select('requester requesterId requesterPhone title')
          .lean()
          .then((targetReq) =>
            createNotificationSafe({
              recipientId: targetReq?.requesterId || targetReq?.requesterPhone || 'global',
              recipient: targetReq?.requester,
              type: 'OFFER_RECEIVED',
              title: 'عرض سعر جديد على طلبك',
              message: `قدم ${executorName} عرضاً بقيمة ${price} ج.م (الوصول خلال ${estimatedArrivalMinutes} دقيقة).`,
              relatedRequest: requestId,
              relatedRequestId: String(requestId),
              relatedOffer: created._id,
              data: {
                kind: 'OFFER_RECEIVED',
                requestId: String(requestId),
                offerId: String(created._id),
                senderId: String(executorId || ''),
                requestTitle: targetReq?.title || '',
              },
            })
          )
          .catch(() => {});

        return res.status(201).json({ success: true, data: created, message: 'تم إرسال عرض المساعدة بنجاح' });
      } catch (dbErr) {}
    }

    const mockCreated = addMockOffer(newOffer);
    createNotificationSafe({
      recipientId: 'global',
      type: 'OFFER_RECEIVED',
      title: 'عرض سعر جديد على طلبك',
      message: `قدم ${executorName} عرضاً بقيمة ${price} ج.م.`,
      relatedRequestId: String(requestId),
    }).catch(() => {});
    return res.status(201).json({ success: true, data: mockCreated, message: 'تم إرسال العرض بنجاح' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// PATCH /api/offers/:id/accept - Accept an offer
router.patch('/:id/accept', async (req, res) => {
  try {
    const { id } = req.params;

    try {
      await connectDB();
      const offer = await OfferModel.findByIdAndUpdate(
        id,
        { $set: { status: 'accepted' } },
        { returnDocument: 'after' }
      );
      if (offer) {
        // Find competing pending offers to notify before rejecting them
        const competing = await OfferModel.find({
          request: offer.request,
          _id: { $ne: offer._id },
          status: 'pending',
        }).lean();

        await OfferModel.updateMany(
          { request: offer.request, _id: { $ne: offer._id }, status: 'pending' },
          { $set: { status: 'rejected' } }
        );

        const reqUpdateFields = {
          status: 'assigned',
          acceptedOffer: offer._id,
          finalPrice: offer.price,
          assignedExecutorId: offer.executorId,
          assignedExecutorName: offer.executorName,
          assignedExecutorPhone: offer.executorPhone,
          assignedExecutorAvatar: offer.executorAvatar || '',
          assignedTravelMode: offer.travelMode,
        };
        const execObjId = offer.executor || offer.executorId;
        let execCoords = Array.isArray(offer.executorCoordinates) && offer.executorCoordinates.length >= 2
          ? offer.executorCoordinates
          : null;

        if (execObjId && /^[0-9a-fA-F]{24}$/.test(String(execObjId))) {
          reqUpdateFields.assignedExecutor = execObjId;
          if (!execCoords) {
            const execUser = await UserModel.findById(execObjId).select('location').lean().catch(() => null);
            const uCoords = execUser?.location?.coordinates;
            if (Array.isArray(uCoords) && uCoords.length >= 2 && (uCoords[0] !== 0 || uCoords[1] !== 0)) {
              execCoords = uCoords;
            }
          }
        }

        const existingReq = await RequestModel.findById(offer.request).lean();
        const reqCoords = existingReq?.location?.coordinates;
        const reqLng = Array.isArray(reqCoords) && reqCoords.length >= 2 ? Number(reqCoords[0]) : null;
        const reqLat = Array.isArray(reqCoords) && reqCoords.length >= 2 ? Number(reqCoords[1]) : null;

        if (execCoords && (execCoords[0] !== 0 || execCoords[1] !== 0)) {
          const exLng = Number(execCoords[0]);
          const exLat = Number(execCoords[1]);
          reqUpdateFields.assignedExecutorLocation = {
            type: 'Point',
            coordinates: [exLng, exLat],
          };
          const realRoute = await computeServerOsrmRoute(exLat, exLng, reqLat, reqLng, offer.travelMode);
          if (realRoute) {
            reqUpdateFields.assignedRoadDistanceKm = realRoute.distanceKm;
            reqUpdateFields.assignedRoadDistanceFormatted = `${realRoute.distanceKm} كم`;
            reqUpdateFields.assignedDurationMin = realRoute.durationMin;
            reqUpdateFields.assignedRouteGeometry = realRoute.routeGeometry;
            reqUpdateFields.routeUpdatedAt = new Date();
          }
        }

        const updatedReq = await RequestModel.findByIdAndUpdate(
          offer.request,
          { $set: reqUpdateFields },
          { returnDocument: 'after' }
        ).lean();

        const reqIdStr = String(offer.request || offer.requestId || updatedReq?._id || '');
        const finalExecCoords = updatedReq?.assignedExecutorLocation?.coordinates;
        const originLat =
          Array.isArray(finalExecCoords) && finalExecCoords.length >= 2
            ? Number(finalExecCoords[1])
            : null;
        const originLng =
          Array.isArray(finalExecCoords) && finalExecCoords.length >= 2
            ? Number(finalExecCoords[0])
            : null;

        broadcastRealtimeEvent(
          {
            type: 'ROUTE_SYNC',
            data: {
              kind: 'ROUTE_SYNC',
              requestId: reqIdStr,
              originLat,
              originLng,
              distanceKm: updatedReq?.assignedRoadDistanceKm ?? null,
              durationMin: updatedReq?.assignedDurationMin ?? null,
              routeGeometry: updatedReq?.assignedRouteGeometry || null,
              travelMode: updatedReq?.assignedTravelMode || offer.travelMode || 'driving',
            },
          },
          {
            userIds: [
              updatedReq?.requester,
              updatedReq?.requesterId,
              offer.executor,
              offer.executorId,
            ],
            phones: [updatedReq?.requesterPhone, offer.executorPhone],
          }
        );

        createNotificationSafe({
          recipient: offer.executor || offer.executorId,
          recipientId: String(offer.executorId || offer.executorPhone || 'global'),
          type: 'OFFER_ACCEPTED',
          title: 'تمت الموافقة على عرضك',
          message: `وافق العميل على عرضك بقيمة ${offer.price} ج.م. جاري رسم المسار الحقيقي على الخريطة الآن.`,
          relatedRequest: offer.request,
          relatedRequestId: reqIdStr,
          relatedOffer: offer._id,
          data: {
            kind: 'OFFER_ACCEPTED',
            requestId: reqIdStr,
            offerId: String(offer._id),
            requestTitle: updatedReq?.title || '',
            price: offer.price,
            executorId: offer.executorId ? String(offer.executorId) : '',
            executorPhone: offer.executorPhone ? String(offer.executorPhone) : '',
            lat: Number.isFinite(reqLat) ? reqLat : null,
            lng: Number.isFinite(reqLng) ? reqLng : null,
            originLat,
            originLng,
            distanceKm: updatedReq?.assignedRoadDistanceKm ?? null,
            durationMin: updatedReq?.assignedDurationMin ?? null,
            travelMode: offer.travelMode || 'car',
          },
        }).catch(() => {});

        competing.forEach((rej) => {
          createNotificationSafe({
            recipient: rej.executor || rej.executorId,
            recipientId: rej.executorId || rej.executorPhone || 'global',
            type: 'OFFER_REJECTED',
            title: 'تحديث حول عرضك',
            message: 'تم إسناد الطلب لعرض آخر. تصفح الطلبات المتاحة القريبة الآن.',
            relatedRequest: rej.request,
            relatedRequestId: String(rej.request || rej.requestId || ''),
            relatedOffer: rej._id,
            data: {
              kind: 'OFFER_REJECTED',
              requestId: String(rej.request || rej.requestId || ''),
              offerId: String(rej._id),
              executorId: rej.executorId ? String(rej.executorId) : '',
              executorPhone: rej.executorPhone ? String(rej.executorPhone) : '',
            },
          }).catch(() => {});
        });

        return res.json({
          success: true,
          data: {
            ...(offer.toObject ? offer.toObject() : offer),
            requestStatus: updatedReq?.status || 'assigned',
            lat: Number.isFinite(reqLat) ? reqLat : null,
            lng: Number.isFinite(reqLng) ? reqLng : null,
          },
          message: 'تم قبول العرض وبدء تنفيذ المهمة',
        });
      }
    } catch (dbErr) {}

    const mockList = global._munafizeen_offers || [];
    const targetMock = mockList.find((o) => String(o._id) === String(id));
    if (targetMock) {
      targetMock.status = 'accepted';
      createNotificationSafe({
        recipientId: String(targetMock.executorId || targetMock.executorPhone || 'global'),
        type: 'OFFER_ACCEPTED',
        title: 'تمت الموافقة على عرضك',
        message: `وافق العميل على عرضك بقيمة ${targetMock.price || 150} ج.م. جاري رسم المسار على الخريطة الآن.`,
        relatedRequestId: String(targetMock.requestId || targetMock.request || ''),
        data: {
          kind: 'OFFER_ACCEPTED',
          requestId: String(targetMock.requestId || targetMock.request || ''),
          offerId: String(targetMock._id),
          price: targetMock.price || 150,
          executorId: targetMock.executorId ? String(targetMock.executorId) : '',
          executorPhone: targetMock.executorPhone ? String(targetMock.executorPhone) : '',
        },
      }).catch(() => {});
    }

    return res.json({
      success: true,
      data: targetMock || { _id: id, status: 'accepted' },
      message: 'تم قبول العرض بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// PATCH /api/offers/:id/reject - Reject a specific offer
router.patch('/:id/reject', async (req, res) => {
  try {
    const { id } = req.params;

    try {
      await connectDB();
      const offer = await OfferModel.findByIdAndUpdate(
        id,
        { $set: { status: 'rejected' } },
        { returnDocument: 'after' }
      );
      if (offer) {
        createNotificationSafe({
          recipientId: offer.executorId || offer.executorPhone || 'global',
          type: 'OFFER_REJECTED',
          title: 'تم رفض عرضك على الطلب',
          message: 'لم يتم اختيار عرضك لهذا الطلب، يمكنك تقديم عروض على طلبات أخرى قريبة.',
          relatedRequest: offer.request,
          relatedRequestId: String(offer.request || offer.requestId || ''),
          relatedOffer: offer._id,
          data: {
            kind: 'OFFER_REJECTED',
            requestId: String(offer.request || offer.requestId || ''),
            offerId: String(offer._id),
          },
        }).catch(() => {});

        return res.json({
          success: true,
          data: offer,
          message: 'تم رفض العرض بنجاح',
        });
      }
    } catch (dbErr) {}

    const mockList = global._munafizeen_offers || [];
    const targetMock = mockList.find((o) => String(o._id) === String(id));
    if (targetMock) targetMock.status = 'rejected';

    return res.json({
      success: true,
      data: targetMock || { _id: id, status: 'rejected' },
      message: 'تم رفض العرض بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /api/offers/:id - Withdraw an offer
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    try {
      await connectDB();
      await OfferModel.findByIdAndDelete(id);
    } catch (dbErr) {}

    return res.json({
      success: true,
      message: 'تم سحب العرض بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
