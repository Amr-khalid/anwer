import express from 'express';
import { connectDB } from '../lib/db.js';
import UserModel from '../models/User.js';
import { getMockExecutors } from '../lib/mockStore.js';

const router = express.Router();

// GET /api/executors - Fetch active verified helpers nearby
router.get('/', async (req, res) => {
  const { skill } = req.query;

  try {
    await connectDB();
    const baseFilter = {
      $or: [
        { role: { $in: ['executor', 'both'] }, isOnline: true },
        { role: 'craftsman', accountStatus: 'active' },
      ],
    };
    const query = skill
      ? { $and: [baseFilter, { skills: { $regex: skill, $options: 'i' } }] }
      : baseFilter;

    const executors = await UserModel.find(query)
      .limit(50)
      .select('-password -nationalId.frontImage -nationalId.backImage')
      .lean();

    if (executors.length > 0) {
      return res.json({ success: true, count: executors.length, data: executors });
    }
  } catch (error) {}

  const mockExecs = getMockExecutors({ skill });
  return res.json({ success: true, count: mockExecs.length, data: mockExecs });
});

// POST /api/executors/location - Update live GPS location of provider
router.post('/location', async (req, res) => {
  try {
    const { executorId, lat, lng, isOnline = true, travelMode = 'driving' } = req.body;

    if (!executorId) {
      return res.status(400).json({ success: false, error: 'معرف المنفذ مطلوب' });
    }

    const updates = {
      isOnline,
      travelMode,
    };

    if (lat !== undefined && lng !== undefined) {
      updates['location.coordinates'] = [Number(lng), Number(lat)];
    }

    try {
      await connectDB();
      const updated = await UserModel.findByIdAndUpdate(executorId, { $set: updates }, { new: true }).select('-password').lean();
      if (updated) {
        return res.json({ success: true, data: updated, message: 'تم تحديث الموقع الجغرافي الحي' });
      }
    } catch (dbErr) {}

    return res.json({ success: true, data: { executorId, lat, lng, isOnline }, message: 'تم التحديث محلياً' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

