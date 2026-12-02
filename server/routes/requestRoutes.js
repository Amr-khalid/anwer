import express from 'express';
import jwt from 'jsonwebtoken';
import { connectDB } from '../lib/db.js';
import RequestModel from '../models/Request.js';
import { getMockRequests, addMockRequest, getMockRequestById, updateMockRequestStatus } from '../lib/mockStore.js';
import { createNotificationSafe, broadcastRealtimeEvent } from './notificationRoutes.js';

const JWT_SECRET = process.env.JWT_SECRET || 'munafizeen_super_secure_secret_key_2026_jwt';

function extractAuthUserId(req) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
      return decoded?.id || null;
    }
  } catch (_) {}
  return null;
}

const router = express.Router();

// GET /api/requests - Get all requests with optional geospatial radius and filters
router.get('/', async (req, res) => {
  const { category, status = 'open', urgency, search, lat, lng, radius = 25, requesterPhone, requesterId } = req.query;

  try {
    await connectDB();

    const query = {};
    const ownerOr = [];
    if (requesterPhone) {
      ownerOr.push({ requesterPhone: String(requesterPhone) });
    }
    if (requesterId) {
      ownerOr.push({ requesterId: String(requesterId) });
      if (/^[0-9a-fA-F]{24}$/.test(String(requesterId))) {
        ownerOr.push({ requester: requesterId });
      }
    }
    if (ownerOr.length > 0) {
      query.$and = [...(query.$and || []), { $or: ownerOr }];
    }
    if (status && status !== 'all') {
      if (status === 'open' || status === 'active') {
        query.status = { $in: ['open', 'assigned', 'in_progress'] };
      } else {
        query.status = status;
      }
    }

    if (category && category !== 'all') {
      query.category = category;
    }
    if (urgency && urgency !== 'all') {
      query.urgency = urgency;
    }
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { addressName: { $regex: search, $options: 'i' } },
      ];
    }

    // Geospatial query using MongoDB 2dsphere $near
    if (lat && lng && radius) {
      const radiusInMeters = Number(radius) * 1000;
      query['location.coordinates'] = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: radiusInMeters,
        },
      };
    }

    const requests = await RequestModel.find(query)
      .select('-voiceNote.audioUri')
      .populate('requester', 'name avatar phone email role isVerified rating completedTasksCount createdAt')
      .populate('assignedExecutor', 'name avatar phone email role isVerified rating completedTasksCount craftsmanProfile skills')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({ success: true, count: requests.length, data: requests, source: 'mongodb' });
  } catch (error) {
    // Fallback to in-memory mock store
    const mockData = getMockRequests({ category, status, urgency, search, requesterId });
    return res.json({ success: true, count: mockData.length, data: mockData, source: 'mock_fallback' });
  }
});

const parseAudioDataUri = (audioUri) => {
  const raw = String(audioUri || '').trim();
  const match = raw.match(/^data:(audio\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const ext = mimeType.includes('wav')
    ? 'wav'
    : mimeType.includes('mp4') || mimeType.includes('m4a')
      ? 'm4a'
      : mimeType.includes('mpeg') || mimeType.includes('mp3')
        ? 'mp3'
        : mimeType.includes('ogg')
          ? 'ogg'
          : 'webm';
  return {
    mimeType,
    ext,
    base64: match[2],
    buffer: Buffer.from(match[2], 'base64'),
  };
};

// POST /api/requests/transcribe - Optional server-side Whisper / Gemini audio transcription
router.post('/transcribe', async (req, res) => {
  try {
    const { audioUri = '', locale = 'ar' } = req.body || {};
    const parsed = parseAudioDataUri(audioUri);
    if (!parsed || !parsed.buffer.length) {
      return res.status(400).json({ success: false, error: 'Invalid audio payload' });
    }

    const langCode = locale === 'en' ? 'en' : 'ar';
    const groqKey = process.env.GROQ_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    // 1. Groq / OpenAI Whisper-compatible multipart endpoint
    if (groqKey || openaiKey) {
      const endpoint = groqKey
        ? 'https://api.groq.com/openai/v1/audio/transcriptions'
        : 'https://api.openai.com/v1/audio/transcriptions';
      const apiKey = groqKey || openaiKey;
      const model = groqKey ? 'whisper-large-v3-turbo' : 'whisper-1';

      const form = new FormData();
      form.append('file', new Blob([parsed.buffer], { type: parsed.mimeType }), `voice.${parsed.ext}`);
      form.append('model', model);
      form.append('language', langCode);

      const aiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
      });
      if (aiRes.ok) {
        const aiJson = await aiRes.json();
        const text = String(aiJson?.text || '').trim();
        if (text) {
          return res.json({ success: true, text, provider: groqKey ? 'groq-whisper' : 'openai-whisper' });
        }
      }
    }

    // 2. Gemini Audio Transcription fallback
    if (geminiKey) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const promptText =
        langCode === 'en'
          ? 'Transcribe the exact spoken words in this audio recording clearly and professionally without adding commentary.'
          : 'فرّغ الكلام المنطوق في هذا التسجيل الصوتي بدقة واحترافية إلى نص عربي واضح بدون إضافة أي شرح أو تعليق خارجي.';

      const gRes = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: promptText },
                { inline_data: { mime_type: parsed.mimeType, data: parsed.base64 } },
              ],
            },
          ],
        }),
      });
      if (gRes.ok) {
        const gJson = await gRes.json();
        const text = String(gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        if (text) {
          return res.json({ success: true, text, provider: 'gemini' });
        }
      }
    }

    // No server cloud STT key configured -> client handles transcription locally via Browser Whisper AI
    return res.json({ success: false, configured: false });
  } catch (error) {
    return res.json({ success: false, configured: false, error: error.message });
  }
});

// GET /api/requests/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    try {
      await connectDB();
      const request = await RequestModel.findById(id)
        .populate('requester', 'name avatar phone email role isVerified rating completedTasksCount location createdAt')
        .populate('assignedExecutor', 'name avatar phone email role isVerified rating completedTasksCount craftsmanProfile skills')
        .populate('acceptedOffer')
        .lean();

      if (request) {
        return res.json({ success: true, data: request });
      }
    } catch (dbErr) {}

    const mockItem = getMockRequestById(id);
    if (mockItem) {
      return res.json({ success: true, data: mockItem, source: 'mock_fallback' });
    }

    return res.status(404).json({ success: false, error: 'الطلب غير موجود' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/requests - Create new emergency / help request
router.post('/', async (req, res) => {
  try {
    const body = req.body;
    const {
      title,
      description = '',
      category = 'car_repair',
      subService = '',
      urgency = 'immediate',
      lat,
      lng,
      coordinates,
      addressName = 'موقع محدد على الخريطة',
      budgetMin = 100,
      budgetMax = 300,
      requesterName = 'طالب مساعدة',
      requesterPhone = '',
      archetypePreference = 'any',
      allowRoutePreviewBeforeOffer = true,
      voiceNote,
      voiceTranscription = '',
      images = [],
    } = body;

    if (!title) {
      return res.status(400).json({ success: false, error: 'عنوان الطلب مطلوب' });
    }

    const authUserId = extractAuthUserId(req);
    const finalLat = lat !== undefined ? parseFloat(lat) : (Array.isArray(coordinates) ? parseFloat(coordinates[1]) : 30.0444);
    const finalLng = lng !== undefined ? parseFloat(lng) : (Array.isArray(coordinates) ? parseFloat(coordinates[0]) : 31.2357);

    const newRequestData = {
      title,
      description,
      category,
      subService: String(subService || '').trim(),
      urgency,
      location: {
        type: 'Point',
        coordinates: [finalLng, finalLat],
        addressName,
      },
      budget: {
        min: Number(budgetMin),
        max: Number(budgetMax),
        currency: 'ج.م',
      },
      status: 'open',
      ...(authUserId && /^[0-9a-fA-F]{24}$/.test(String(authUserId)) ? { requester: authUserId } : {}),
      requesterId: authUserId ? String(authUserId) : (body.requesterId || ''),
      requesterName,
      requesterPhone,
      requesterAvatar: body.requesterAvatar || '',
      archetypePreference,
      allowRoutePreviewBeforeOffer: Boolean(allowRoutePreviewBeforeOffer),
      voiceNote: voiceNote || null,
      voiceTranscription: voiceTranscription || '',
      images: Array.isArray(images) ? images : [],
      securityPin: String(body.securityPin || Math.floor(1000 + Math.random() * 9000)),
      createdAt: new Date(),
    };

    try {
      await connectDB();
      const created = await RequestModel.create(newRequestData);
      createNotificationSafe({
        recipientId: 'global',
        type: 'SYSTEM',
        title: 'طلب خدمة جديد متاح الآن',
        message: `${title} — ${addressName} (${budgetMin} - ${budgetMax} ج.م)`,
        relatedRequest: created._id,
        relatedRequestId: String(created._id),
        data: {
          kind: 'NEW_REQUEST',
          requestId: String(created._id),
          requesterId: authUserId ? String(authUserId) : String(body.requesterId || ''),
          requesterPhone: String(requesterPhone || ''),
          requesterName,
          title,
          addressName,
          lat: finalLat,
          lng: finalLng,
        },
      }).catch(() => {});
      return res.status(201).json({ success: true, data: created, message: 'تم نشر طلب الطوارئ بنجاح' });
    } catch (dbErr) {
      const mockCreated = addMockRequest({
        ...newRequestData,
        coordinates: [finalLng, finalLat],
        addressName,
        budgetMin,
        budgetMax,
      });
      createNotificationSafe({
        recipientId: 'global',
        type: 'SYSTEM',
        title: 'طلب خدمة جديد متاح الآن',
        message: `${title} — ${addressName} (${budgetMin} - ${budgetMax} ج.م)`,
        relatedRequestId: String(mockCreated._id),
        data: {
          kind: 'NEW_REQUEST',
          requestId: String(mockCreated._id),
          requesterId: authUserId ? String(authUserId) : String(body.requesterId || ''),
          requesterPhone: String(requesterPhone || ''),
          requesterName,
          title,
          addressName,
          lat: finalLat,
          lng: finalLng,
        },
      }).catch(() => {});
      return res.status(201).json({ success: true, data: mockCreated, message: 'تم نشر الطلب بنجاح (الوضع المحلي)' });
    }
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// PATCH /api/requests/:id - Update status (e.g. assigned, completed, cancelled)
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };
    if (updates.status === 'completed') updates.completedAt = new Date();
    if (updates.status === 'cancelled') updates.cancelledAt = new Date();
    if (
      updates.assignedExecutorLocation ||
      updates.assignedDurationMin !== undefined ||
      updates.assignedRoadDistanceKm !== undefined ||
      updates.assignedRouteGeometry
    ) {
      updates.routeUpdatedAt = new Date();
    }

    try {
      await connectDB();
      if (/^[0-9a-fA-F]{24}$/.test(String(id))) {
        const updated = await RequestModel.findByIdAndUpdate(
          id,
          { $set: updates },
          { returnDocument: 'after' }
        )
          .populate('requester', 'name avatar phone email role isVerified rating')
          .populate('assignedExecutor', 'name avatar phone email role isVerified rating')
          .lean();
        if (updated) {
          if (
            updates.assignedExecutorLocation ||
            updates.assignedDurationMin !== undefined ||
            updates.assignedRoadDistanceKm !== undefined ||
            updates.assignedRouteGeometry
          ) {
            const exCoords = updated.assignedExecutorLocation?.coordinates;
            broadcastRealtimeEvent(
              {
                type: 'ROUTE_SYNC',
                data: {
                  kind: 'ROUTE_SYNC',
                  requestId: String(updated._id),
                  originLat:
                    Array.isArray(exCoords) && exCoords.length >= 2
                      ? Number(exCoords[1])
                      : null,
                  originLng:
                    Array.isArray(exCoords) && exCoords.length >= 2
                      ? Number(exCoords[0])
                      : null,
                  distanceKm: updated.assignedRoadDistanceKm ?? null,
                  durationMin: updated.assignedDurationMin ?? null,
                  routeGeometry: updated.assignedRouteGeometry || null,
                  travelMode: updated.assignedTravelMode || 'driving',
                },
              },
              {
                userIds: [
                  updated.requester?._id || updated.requester,
                  updated.requesterId,
                  updated.assignedExecutor?._id || updated.assignedExecutor,
                  updated.assignedExecutorId,
                ],
                phones: [updated.requesterPhone, updated.assignedExecutorPhone],
              }
            );
          }

          if (updates.status === 'completed' || updates.status === 'cancelled' || updates.status === 'in_progress') {
            if (updates.status === 'completed' && updated.assignedExecutor) {
              try {
                const UserModel = (await import('../models/User.js')).default;
                await UserModel.findByIdAndUpdate(updated.assignedExecutor, {
                  $inc: { completedTasksCount: 1 },
                });
              } catch (_) {}
            }

            broadcastRealtimeEvent(
              {
                type: 'REQUEST_STATUS_CHANGED',
                data: {
                  kind: updates.status === 'completed' ? 'TASK_COMPLETED' : 'REQUEST_STATUS_CHANGED',
                  requestId: String(updated._id),
                  status: updated.status,
                },
              },
              {
                userIds: [
                  updated.requester?._id || updated.requester,
                  updated.requesterId,
                  updated.assignedExecutor?._id || updated.assignedExecutor,
                  updated.assignedExecutorId,
                ],
                phones: [updated.requesterPhone, updated.assignedExecutorPhone],
              }
            );

            const notifType =
              updates.status === 'completed'
                ? 'TASK_COMPLETED'
                : updates.status === 'cancelled'
                ? 'TASK_CANCELLED'
                : 'EXECUTION_STARTED';
            const notifTitle =
              updates.status === 'completed'
                ? 'تم إتمام الطلب بنجاح'
                : updates.status === 'cancelled'
                ? 'تم إلغاء الطلب'
                : 'بدأ تنفيذ طلبك الآن';
            createNotificationSafe({
              recipientId: updated.requesterId || updated.requesterPhone || 'global',
              recipient: updated.requester?._id || updated.requester,
              type: notifType,
              title: notifTitle,
              message: updated.title || 'تحديث حالة الطلب',
              relatedRequest: updated._id,
              relatedRequestId: String(updated._id),
            }).catch(() => {});

            if (updates.status === 'completed' && (updated.assignedExecutorId || updated.assignedExecutorPhone || updated.assignedExecutor)) {
              createNotificationSafe({
                recipientId: String(updated.assignedExecutorId || updated.assignedExecutorPhone || 'global'),
                recipient: updated.assignedExecutor?._id || updated.assignedExecutor,
                type: 'TASK_COMPLETED',
                title: 'تم تأكيد إتمام المهمة',
                message: `أُضيف طلب «${updated.title || ''}» إلى قسم الطلبات التي تمت مع الفاتورة.`,
                relatedRequest: updated._id,
                relatedRequestId: String(updated._id),
                data: {
                  kind: 'TASK_COMPLETED',
                  requestId: String(updated._id),
                  executorId: String(updated.assignedExecutorId || ''),
                  executorPhone: String(updated.assignedExecutorPhone || ''),
                },
              }).catch(() => {});
            }
          }
          return res.json({ success: true, data: updated, message: 'تم تحديث حالة الطلب بنجاح' });
        }
      }
    } catch (dbErr) {}

    const mockUpdated = updateMockRequestStatus(id, updates);
    return res.json({ success: true, data: mockUpdated || { _id: id, ...updates }, message: 'تم التحديث محلياً' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/requests/:id/rate - Rate a completed request & executor
router.post('/:id/rate', async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, review = '', comment = '', tip = 0, reviewerId = '', reviewerName = '' } = req.body;
    const numericRating = Math.max(1, Math.min(5, Number(rating) || 5));
    const cleanReview = String(review || comment || '').trim();

    try {
      await connectDB();
      const request = await RequestModel.findByIdAndUpdate(
        id,
        {
          $set: {
            rating: numericRating,
            review: cleanReview,
            tip: Number(tip) || 0,
            isRated: true,
            ratedAt: new Date(),
            executorRating: {
              score: numericRating,
              comment: cleanReview,
              createdAt: new Date(),
            },
          },
        },
        { returnDocument: 'after' }
      );

      let updatedRatingSummary = null;
      let updatedReviewsList = null;

      if (request) {
        const UserModel = (await import('../models/User.js')).default;
        const OfferModel = (await import('../models/Offer.js')).default;

        let execId = request.assignedExecutor ? String(request.assignedExecutor) : (request.assignedExecutorId ? String(request.assignedExecutorId) : '');
        let execPhone = request.assignedExecutorPhone ? String(request.assignedExecutorPhone).trim() : '';

        if (!execId && !execPhone && request.acceptedOffer) {
          const acceptedOff = await OfferModel.findById(request.acceptedOffer).catch(() => null);
          if (acceptedOff) {
            execId = acceptedOff.executor ? String(acceptedOff.executor) : (acceptedOff.executorId ? String(acceptedOff.executorId) : '');
            execPhone = acceptedOff.executorPhone ? String(acceptedOff.executorPhone).trim() : '';
          }
        }

        let executor = null;
        if (execId && /^[0-9a-fA-F]{24}$/.test(execId)) {
          executor = await UserModel.findById(execId);
        }
        if (!executor && execPhone) {
          executor = await UserModel.findOne({ phone: execPhone });
        }

        const reviewEntry = {
          requestId: String(request._id),
          requestTitle: String(request.title || '').trim(),
          reviewerId: String(reviewerId || request.requesterId || request.requester || ''),
          reviewerName: String(reviewerName || request.requesterName || '').trim(),
          rating: numericRating,
          comment: cleanReview,
          createdAt: new Date(),
        };

        if (executor) {
          const reviewsMap = new Map();
          if (Array.isArray(executor.reviews)) {
            executor.reviews.forEach((rv) => {
              const key = rv.requestId ? String(rv.requestId) : String(rv._id || `${rv.rating}-${rv.createdAt}`);
              reviewsMap.set(key, {
                requestId: rv.requestId || '',
                requestTitle: rv.requestTitle || '',
                reviewerId: rv.reviewerId || '',
                reviewerName: rv.reviewerName || '',
                rating: Number(rv.rating) || 5,
                comment: rv.comment || '',
                createdAt: rv.createdAt || new Date(),
              });
            });
          }

          const execOrConditions = [
            { assignedExecutor: executor._id },
            { assignedExecutorId: String(executor._id) },
          ];
          if (executor.phone) execOrConditions.push({ assignedExecutorPhone: executor.phone });
          const ratedDocs = await RequestModel.find({
            $or: execOrConditions,
            isRated: true,
            rating: { $gte: 1 },
          }).select('title rating review ratedAt createdAt requester requesterId requesterName executorRating');

          ratedDocs.forEach((doc) => {
            const docKey = String(doc._id);
            const existing = reviewsMap.get(docKey);
            reviewsMap.set(docKey, {
              requestId: docKey,
              requestTitle: doc.title || existing?.requestTitle || '',
              reviewerId: String(doc.requesterId || doc.requester || existing?.reviewerId || ''),
              reviewerName: doc.requesterName || existing?.reviewerName || '',
              rating: Number(doc.rating || doc.executorRating?.score || 5),
              comment: String(doc.review || doc.executorRating?.comment || existing?.comment || '').trim(),
              createdAt: doc.ratedAt || doc.executorRating?.createdAt || doc.createdAt || existing?.createdAt || new Date(),
            });
          });

          reviewsMap.set(String(request._id), reviewEntry);

          const mergedReviews = Array.from(reviewsMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          const count = mergedReviews.length;
          const totalScore = mergedReviews.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
          const newAvg = count > 0 ? Number((totalScore / count).toFixed(1)) : 0;

          executor.rating = { average: newAvg, count };
          executor.reviews = mergedReviews;
          await executor.save();

          updatedRatingSummary = executor.rating;
          updatedReviewsList = mergedReviews;
        }

        if (global._munafizeen_craftsmen && Array.isArray(global._munafizeen_craftsmen)) {
          const idxMem = global._munafizeen_craftsmen.findIndex(
            (c) => (execId && String(c._id) === execId) || (execPhone && c.phone === execPhone)
          );
          if (idxMem !== -1) {
            const mem = global._munafizeen_craftsmen[idxMem];
            const prevReviews = Array.isArray(mem.reviews) ? [...mem.reviews] : [];
            const rIdx = prevReviews.findIndex((rv) => String(rv.requestId) === String(request._id));
            if (rIdx !== -1) prevReviews[rIdx] = reviewEntry;
            else prevReviews.unshift(reviewEntry);
            const memCount = prevReviews.length;
            const memSum = prevReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0);
            mem.reviews = prevReviews;
            mem.rating = updatedRatingSummary || {
              average: memCount > 0 ? Number((memSum / memCount).toFixed(1)) : 0,
              count: memCount,
            };
          }
        }

        broadcastRealtimeEvent(
          {
            type: 'REQUEST_RATED',
            data: {
              kind: 'REQUEST_RATED',
              requestId: String(request._id),
              executorId: execId || (executor?._id ? String(executor._id) : ''),
              executorPhone: execPhone || executor?.phone || '',
              rating: numericRating,
              review: cleanReview,
              tip: Number(tip) || 0,
              average: updatedRatingSummary?.average ?? numericRating,
              count: updatedRatingSummary?.count ?? 1,
            },
          },
          {
            userIds: [
              request.requester,
              request.requesterId,
              request.assignedExecutor,
              request.assignedExecutorId,
              executor?._id,
            ],
            phones: [request.requesterPhone, request.assignedExecutorPhone, executor?.phone],
          }
        );

        if (request.assignedExecutor || request.assignedExecutorId || request.assignedExecutorPhone || executor) {
          createNotificationSafe({
            recipientId: String(executor?._id || request.assignedExecutorId || request.assignedExecutorPhone || 'global'),
            recipient: executor?._id || request.assignedExecutor,
            type: 'REQUEST_RATED',
            title: `تقييم جديد: ${numericRating} / 5`,
            message: cleanReview
              ? `قيّمك العميل على طلب «${request.title}»: ${cleanReview}`
              : `حصلت على تقييم ${numericRating} نجوم على طلب «${request.title}».`,
            relatedRequest: request._id,
            relatedRequestId: String(request._id),
            data: {
              kind: 'REQUEST_RATED',
              requestId: String(request._id),
              executorId: String(executor?._id || request.assignedExecutorId || ''),
              executorPhone: String(executor?.phone || request.assignedExecutorPhone || ''),
              rating: numericRating,
              review: cleanReview,
            },
          }).catch(() => {});
        }
      }

      return res.json({
        success: true,
        data: request,
        ratedUserRating: updatedRatingSummary,
        ratedUserReviews: updatedReviewsList,
        message: 'تم تسجيل التقييم والمراجعة بنجاح',
      });
    } catch (dbErr) {
      return res.json({
        success: true,
        data: { _id: id, rating: numericRating, review: cleanReview, isRated: true },
        message: 'تم حفظ التقييم بنجاح',
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

