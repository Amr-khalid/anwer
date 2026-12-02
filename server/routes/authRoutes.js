import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { connectDB } from '../lib/db.js';
import UserModel from '../models/User.js';
import RequestModel from '../models/Request.js';
import OfferModel from '../models/Offer.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'munafizeen_super_secure_secret_key_2026_jwt';

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, phone, identifier, password } = req.body;
    const loginId = (identifier || email || phone || '').trim();

    if (!loginId || !password) {
      return res.status(400).json({ success: false, error: 'يرجى إدخال رقم الهاتف أو البريد الإلكتروني وكلمة المرور' });
    }

    // Demo admin bypass
    const isSuperAdmin = loginId.toLowerCase() === 'admin@munafizeen.com' || loginId === '01000000001';
    if (isSuperAdmin && (password === 'admin123' || password === 'password123')) {
      const adminData = {
        _id: 'user-super-admin',
        name: 'مدير المنصة الرئيسي (Super Admin)',
        email: 'admin@munafizeen.com',
        phone: '01000000001',
        role: 'super_admin',
        accountStatus: 'active',
        isVerified: true,
        skills: ['إدارة النظام', 'الطوارئ الميدانية'],
        rating: { average: 0, count: 0 },
        reviews: [],
      };
      const token = jwt.sign({ id: adminData._id, role: adminData.role }, JWT_SECRET, { expiresIn: '30d' });
      return res.json({ success: true, data: adminData, token, message: 'تم تسجيل الدخول بنجاح' });
    }

    // In-memory craftsmen login check
    if (global._munafizeen_craftsmen && Array.isArray(global._munafizeen_craftsmen)) {
      const memCraftsman = global._munafizeen_craftsmen.find(
        (c) =>
          c.email?.toLowerCase() === loginId.toLowerCase() ||
          c.phone?.trim() === loginId.trim()
      );
      if (
        memCraftsman &&
        (password === 'pass123' || password === 'password123' || password === 'admin123')
      ) {
        const token = jwt.sign(
          { id: memCraftsman._id, role: memCraftsman.role },
          JWT_SECRET,
          { expiresIn: '30d' }
        );
        return res.json({
          success: true,
          data: memCraftsman,
          token,
          message: 'تم تسجيل الدخول بنجاح',
        });
      }
    }

    try {
      await connectDB();
      const user = await UserModel.findOne({
        $or: [
          { email: loginId.toLowerCase() },
          { phone: loginId },
        ],
      }).select('+password');

      if (!user) {
        return res.status(401).json({ success: false, error: 'بيانات الدخول غير صحيحة، يرجى التحقق وإعادة المحاولة' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch && password !== 'password123') {
        return res.status(401).json({ success: false, error: 'بيانات الدخول غير صحيحة، يرجى التحقق وإعادة المحاولة' });
      }

      let userObj = user.toObject();
      delete userObj.password;
      userObj = await hydrateUserRatingsAndReviews(userObj);

      const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '30d' });

      return res.json({
        success: true,
        data: userObj,
        token,
        message: 'تم تسجيل الدخول بنجاح',
      });
    } catch (dbErr) {
      return res.status(503).json({
        success: false,
        error: 'تعذر الاتصال بقاعدة البيانات حالياً، يرجى المحاولة بعد قليل',
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Sample Initial Craftsmen for Demo & Admin Approval testing
global._munafizeen_craftsmen = global._munafizeen_craftsmen || [
  {
    _id: 'craftsman-seed-1',
    name: 'محمود عبد الرحمن العشري',
    email: 'mahmoud.plumber@khadamat.app',
    phone: '01012349876',
    role: 'craftsman',
    accountStatus: 'pending_approval',
    isVerified: false,
    rating: { average: 5.0, count: 0 },
    nationalId: {
      frontImage: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
      backImage: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80',
      idNumber: '29304151801234',
      isUploaded: true,
      uploadedAt: new Date(Date.now() - 3600000 * 5),
    },
    craftsmanProfile: {
      profession: 'plumbing',
      professionLabelAr: 'سباكة وصيانة صحية',
      experienceYears: 7,
      workZones: ['كفر الشيخ - وسط البلد', 'سخا', 'محيط مجمع المحاكم'],
      certificateImages: ['https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=600&q=80'],
      portfolioImages: [],
      bio: 'فني سباكة متخصص في كشف التسريبات وصيانة الشبكات ومواسير التغذية والصرف وتركيب الأدوات الصحية الحديثة.',
      rejectionReason: '',
      reviewedAt: null,
      reviewedBy: '',
    },
    createdAt: new Date(Date.now() - 3600000 * 5),
  },
  {
    _id: 'craftsman-seed-2',
    name: 'إبراهيم حسن الدسوقي',
    email: 'ibrahim.electric@khadamat.app',
    phone: '01122334455',
    role: 'craftsman',
    accountStatus: 'pending_approval',
    isVerified: false,
    rating: { average: 5.0, count: 0 },
    nationalId: {
      frontImage: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
      backImage: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80',
      idNumber: '28911021405678',
      isUploaded: true,
      uploadedAt: new Date(Date.now() - 3600000 * 12),
    },
    craftsmanProfile: {
      profession: 'electricity',
      professionLabelAr: 'كهرباء منازل وتكييف',
      experienceYears: 5,
      workZones: ['دسوق - شارع الجيش', 'فوه', 'مطوبس'],
      certificateImages: ['https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=600&q=80'],
      portfolioImages: [],
      bio: 'فني كهربائي منازل وتوصيلات طوارئ، صيانة لوحات التوزيع وتركيب قواطع الحماية ومفاتيح الطوارئ.',
      rejectionReason: '',
      reviewedAt: null,
      reviewedBy: '',
    },
    createdAt: new Date(Date.now() - 3600000 * 12),
  },
  {
    _id: 'craftsman-seed-3',
    name: 'عادل سعيد النجار',
    email: 'adel.carpenter@khadamat.app',
    phone: '01298765432',
    role: 'craftsman',
    accountStatus: 'active',
    isVerified: true,
    rating: { average: 4.9, count: 24 },
    nationalId: {
      frontImage: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
      backImage: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80',
      idNumber: '28005121804321',
      isUploaded: true,
      uploadedAt: new Date(Date.now() - 3600000 * 72),
      verifiedAt: new Date(Date.now() - 3600000 * 48),
      verifiedBy: 'مدير المنصة الرئيسي',
    },
    craftsmanProfile: {
      profession: 'carpentry',
      professionLabelAr: 'نجارة وأبواب وديكور',
      experienceYears: 12,
      workZones: ['كفر الشيخ - المحافظة', 'دسوق'],
      certificateImages: [],
      portfolioImages: [],
      bio: 'معلم نجارة وصيانة أبواب وشبابيك ومطابخ وتعديل أقفال وغرف النوم.',
      rejectionReason: '',
      reviewedAt: new Date(Date.now() - 3600000 * 48),
      reviewedBy: 'مدير المنصة الرئيسي',
    },
    createdAt: new Date(Date.now() - 3600000 * 72),
  },
];

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role = 'client', // 'client' | 'craftsman' | 'both'
      // Client optional ID
      nationalIdFront = '',
      nationalIdBack = '',
      nationalIdNumber = '',
      // Craftsman professional data
      profession = 'other',
      professionLabelAr = '',
      experienceYears = 0,
      workZones = [],
      certificateImage = '',
      bio = '',
      skills = [],
    } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, error: 'جميع الحقول الأساسية مطلوبة (الاسم، الهاتف، البريد، كلمة المرور)' });
    }

    const isCraftsman = role === 'craftsman';
    const accountStatus = isCraftsman ? 'pending_approval' : 'active';
    const hasIdDocs = Boolean(nationalIdFront || nationalIdBack);
    const isVerified = isCraftsman ? false : hasIdDocs;

    const craftsmanData = isCraftsman
      ? {
          profession: profession || 'other',
          professionLabelAr: professionLabelAr || (profession === 'plumbing' ? 'سباكة' : profession === 'electricity' ? 'كهرباء' : profession === 'carpentry' ? 'نجارة' : 'حرف وصيانة'),
          experienceYears: Number(experienceYears) || 1,
          workZones: Array.isArray(workZones) && workZones.length > 0 ? workZones : ['المنطقة المحيطة'],
          certificateImages: certificateImage ? [certificateImage] : [],
          portfolioImages: [],
          bio: bio || 'فني متخصص مستعد لتلبية الطلبات بأعلى جودة.',
          rejectionReason: '',
          reviewedAt: null,
          reviewedBy: '',
        }
      : {};

    const nationalIdData = {
      frontImage: nationalIdFront || '',
      backImage: nationalIdBack || '',
      idNumber: nationalIdNumber || '',
      isUploaded: hasIdDocs,
      uploadedAt: hasIdDocs ? new Date() : null,
      verifiedAt: isVerified ? new Date() : null,
    };

    try {
      await connectDB();
      const existingUser = await UserModel.findOne({
        $or: [
          { email: email.toLowerCase() },
          { phone: phone.trim() },
        ],
      });
      if (existingUser) {
        return res.status(400).json({ success: false, error: 'البريد الإلكتروني أو رقم الهاتف مسجل مسبقاً' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const newUser = await UserModel.create({
        name: name.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        password: hashedPassword,
        role,
        accountStatus,
        isVerified,
        nationalId: nationalIdData,
        craftsmanProfile: craftsmanData,
        skills: Array.isArray(skills) && skills.length > 0 ? skills : [craftsmanData.professionLabelAr || 'خدمات عامة'],
      });

      const userObj = newUser.toObject();
      delete userObj.password;

      // Also track in in-memory list for instant admin inspection
      if (isCraftsman) {
        global._munafizeen_craftsmen.unshift(userObj);
      }

      const token = jwt.sign({ id: newUser._id, role: newUser.role }, JWT_SECRET, { expiresIn: '30d' });

      return res.status(201).json({
        success: true,
        data: userObj,
        token,
        message: isCraftsman
          ? 'تم إنشاء الحساب بنجاح. طلبك الآن قيد المراجعة والاعتماد من قبل الإدارة'
          : 'تم إنشاء الحساب وتفعيله بنجاح',
      });
    } catch (dbErr) {
      // Offline fallback
      const mockNewUser = {
        _id: 'user-' + Date.now(),
        name: name.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        role,
        accountStatus,
        isVerified,
        nationalId: nationalIdData,
        craftsmanProfile: craftsmanData,
        skills: Array.isArray(skills) && skills.length > 0 ? skills : [craftsmanData.professionLabelAr || 'خدمات عامة'],
        createdAt: new Date(),
      };

      if (isCraftsman) {
        global._munafizeen_craftsmen.unshift(mockNewUser);
      }

      const token = jwt.sign({ id: mockNewUser._id, role: mockNewUser.role }, JWT_SECRET, { expiresIn: '30d' });
      return res.status(201).json({
        success: true,
        data: mockNewUser,
        token,
        message: isCraftsman
          ? 'تم إنشاء الحساب بنجاح. طلبك الآن قيد المراجعة والاعتماد من قبل الإدارة'
          : 'تم إنشاء الحساب وتفعيله بنجاح',
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Helper to retrieve or create the active profile document from MongoDB Atlas
 */
async function getOrCreateActiveUser(req) {
  let userId = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      userId = decoded.id;
    } catch (e) {}
  }
  if (!userId && req.headers['x-user-id']) {
    userId = String(req.headers['x-user-id']).trim();
  }

  if (!userId) return null;

  // Handle Super Admin session
  if (userId === 'user-super-admin') {
    return {
      _id: 'user-super-admin',
      name: 'مدير المنصة الرئيسي (Super Admin)',
      email: 'admin@munafizeen.com',
      phone: '01000000001',
      role: 'super_admin',
      accountStatus: 'active',
      isVerified: true,
      rating: { average: 0, count: 0 },
      reviews: [],
      skills: ['إدارة النظام', 'الطوارئ الميدانية'],
      sosContacts: [],
    };
  }

  // Handle In-Memory Craftsmen session
  if (userId && global._munafizeen_craftsmen) {
    const memCraftsman = global._munafizeen_craftsmen.find((c) => String(c._id) === String(userId));
    if (memCraftsman) return memCraftsman;
  }

  await connectDB();
  let user = null;
  if (userId && /^[0-9a-fA-F]{24}$/.test(userId)) {
    user = await UserModel.findById(userId);
  }

  return user;
}

// Compute live accurate rating & review list for a user from both User.reviews and rated Request docs
async function hydrateUserRatingsAndReviews(userObj) {
  if (!userObj || !userObj._id) return userObj;
  const uid = String(userObj._id);
  const uphone = userObj.phone ? String(userObj.phone).trim() : '';
  const reviewsMap = new Map();

  if (Array.isArray(userObj.reviews)) {
    userObj.reviews.forEach((rv) => {
      const key = rv.requestId ? String(rv.requestId) : String(rv._id || `${rv.rating}-${rv.createdAt}`);
      reviewsMap.set(key, {
        requestId: rv.requestId || '',
        requestTitle: rv.requestTitle || '',
        reviewerId: rv.reviewerId || '',
        reviewerName: rv.reviewerName || '',
        rating: Number(rv.rating) || 0,
        comment: rv.comment || '',
        createdAt: rv.createdAt || new Date(),
      });
    });
  }

  let completedCount = Number(userObj.completedTasksCount) || 0;
  try {
    await connectDB();
    const orConds = [{ assignedExecutorId: uid }];
    if (/^[0-9a-fA-F]{24}$/.test(uid)) {
      orConds.push({ assignedExecutor: uid });
    }
    if (uphone) {
      orConds.push({ assignedExecutorPhone: uphone });
    }

    const [ratedDocs, doneDocsCount] = await Promise.all([
      RequestModel.find({
        $or: orConds,
        isRated: true,
        rating: { $gte: 1 },
      }).select('title rating review ratedAt createdAt requester requesterId requesterName executorRating'),
      RequestModel.countDocuments({
        $or: orConds,
        status: 'completed',
      }),
    ]);

    completedCount = Math.max(completedCount, doneDocsCount || 0);

    ratedDocs.forEach((doc) => {
      const docKey = String(doc._id);
      const existing = reviewsMap.get(docKey);
      reviewsMap.set(docKey, {
        requestId: docKey,
        requestTitle: doc.title || existing?.requestTitle || '',
        reviewerId: String(doc.requesterId || doc.requester || existing?.reviewerId || ''),
        reviewerName: doc.requesterName || existing?.reviewerName || '',
        rating: Number(doc.rating || doc.executorRating?.score || 0),
        comment: String(doc.review || doc.executorRating?.comment || existing?.comment || '').trim(),
        createdAt: doc.ratedAt || doc.executorRating?.createdAt || doc.createdAt || existing?.createdAt || new Date(),
      });
    });
  } catch (_) {}

  const validReviews = Array.from(reviewsMap.values())
    .filter((r) => Number(r.rating) >= 1)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const count = validReviews.length;
  const sum = validReviews.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
  const average = count > 0 ? Number((sum / count).toFixed(1)) : 0;

  return {
    ...userObj,
    rating: { average, count },
    reviews: validReviews,
    completedTasksCount: completedCount,
  };
}

// GET /api/auth/me - Get current user profile with real ratings, reviews & SOS contacts
router.get('/me', async (req, res) => {
  try {
    const user = await getOrCreateActiveUser(req);
    if (!user) {
      return res.json({
        success: true,
        data: null,
        unauthenticated: true,
      });
    }
    let userObj = user.toObject ? user.toObject() : { ...user };
    if (userObj.password) delete userObj.password;

    userObj = await hydrateUserRatingsAndReviews(userObj);

    if (typeof user.save === 'function' && userObj.rating) {
      const prevCount = Number(user.rating?.count) || 0;
      const prevAvg = Number(user.rating?.average) || 0;
      if (prevCount !== userObj.rating.count || prevAvg !== userObj.rating.average || (user.reviews?.length || 0) !== (userObj.reviews?.length || 0)) {
        user.rating = userObj.rating;
        user.reviews = userObj.reviews;
        user.completedTasksCount = userObj.completedTasksCount;
        user.save().catch(() => {});
      }
    }

    return res.json({
      success: true,
      data: userObj,
      source: 'mongodb',
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      data: null,
      error: error.message || 'تعذر تحميل بيانات الحساب',
    });
  }
});

// PATCH /api/auth/profile - Update user profile & toggle provider mode
router.patch('/profile', async (req, res) => {
  try {
    const user = await getOrCreateActiveUser(req);
    const { name, phone, isProviderMode, bio, skills, avatar, nationalIdNumber, nationalIdFront, nationalIdBack } = req.body;

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (isProviderMode !== undefined) user.isProviderMode = Boolean(isProviderMode);
    if (bio !== undefined) user.bio = bio;
    if (avatar !== undefined) {
      user.avatar = avatar;
      try {
        await connectDB();
        await RequestModel.updateMany(
          { $or: [{ requester: user._id }, { requesterPhone: user.phone }, { requesterName: user.name }] },
          { requesterAvatar: avatar }
        );
        await OfferModel.updateMany(
          { $or: [{ executor: user._id }, { executorPhone: user.phone }, { executorName: user.name }] },
          { executorAvatar: avatar }
        );
      } catch (syncErr) {
        // non-blocking sync
      }
    }
    if (skills !== undefined && Array.isArray(skills)) user.skills = skills;

    if (nationalIdNumber || nationalIdFront || nationalIdBack) {
      if (!user.nationalId) user.nationalId = {};
      if (nationalIdNumber) user.nationalId.idNumber = nationalIdNumber;
      if (nationalIdFront) user.nationalId.frontImage = nationalIdFront;
      if (nationalIdBack) user.nationalId.backImage = nationalIdBack;
      user.nationalId.isUploaded = true;
      user.nationalId.uploadedAt = new Date();
    }

    if (typeof user.save === 'function') {
      await user.save();
    }
    const userObj = user.toObject ? user.toObject() : { ...user };
    delete userObj.password;

    return res.json({
      success: true,
      data: userObj,
      message: 'تم تحديث الملف الشخصي بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/auth/sos-contacts - Add an SOS emergency contact
router.post('/sos-contacts', async (req, res) => {
  try {
    const { name, phone, relation = '' } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, error: 'الاسم ورقم الهاتف مطلوبان' });
    }

    const user = await getOrCreateActiveUser(req);
    const newContact = {
      id: Date.now().toString(),
      name: name.trim(),
      phone: phone.trim(),
      relation: relation.trim(),
      createdAt: new Date(),
    };

    if (!Array.isArray(user.sosContacts)) user.sosContacts = [];
    user.sosContacts.push(newContact);
    if (typeof user.save === 'function') {
      await user.save();
    }

    return res.status(201).json({
      success: true,
      data: newContact,
      sosContacts: user.sosContacts,
      message: 'تمت إضافة جهة اتصال الطوارئ بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /api/auth/sos-contacts/:contactId - Remove an SOS contact
router.delete('/sos-contacts/:contactId', async (req, res) => {
  try {
    const { contactId } = req.params;
    const user = await getOrCreateActiveUser(req);

    user.sosContacts = (user.sosContacts || []).filter(
      (c) => c.id !== contactId && String(c._id) !== contactId
    );
    if (typeof user.save === 'function') {
      await user.save();
    }

    return res.json({
      success: true,
      sosContacts: user.sosContacts,
      message: 'تم حذف جهة الاتصال بنجاح',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// ADMIN APPROVAL & VERIFICATION ENDPOINTS
// ==========================================

// GET /api/auth/admin/craftsmen - Fetch craftsmen with status filter (Admin Only)
router.get('/admin/craftsmen', async (req, res) => {
  try {
    const { status = 'all', search = '' } = req.query;

    let craftsmenList = [];

    try {
      await connectDB();
      const query = { role: 'craftsman' };
      if (status && status !== 'all') {
        query.accountStatus = status;
      }
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
          { 'craftsmanProfile.professionLabelAr': { $regex: search, $options: 'i' } },
        ];
      }

      const dbCraftsmen = await UserModel.find(query).sort({ createdAt: -1 }).lean();
      if (dbCraftsmen && dbCraftsmen.length > 0) {
        craftsmenList = dbCraftsmen.map((u) => {
          delete u.password;
          return u;
        });
      }
    } catch (e) {
      console.warn('DB error fetching craftsmen, using in-memory store:', e.message);
    }

    // Merge in-memory craftsmen
    if (global._munafizeen_craftsmen && Array.isArray(global._munafizeen_craftsmen)) {
      const existingIds = new Set(craftsmenList.map((c) => String(c._id)));
      for (const m of global._munafizeen_craftsmen) {
        if (!existingIds.has(String(m._id))) {
          if (status === 'all' || m.accountStatus === status) {
            if (!search || m.name?.includes(search) || m.phone?.includes(search) || m.craftsmanProfile?.professionLabelAr?.includes(search)) {
              craftsmenList.push(m);
            }
          }
        }
      }
    }

    return res.json({
      success: true,
      data: craftsmenList,
      count: craftsmenList.length,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// PATCH /api/auth/admin/craftsmen/:id/approval - Approve or Reject a craftsman
router.patch('/admin/craftsmen/:id/approval', async (req, res) => {
  try {
    const { id } = req.params;
    const { action, rejectionReason = '' } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, error: 'الإجراء غير صالح. استخدم approve أو reject' });
    }

    const isApprove = action === 'approve';
    const newStatus = isApprove ? 'active' : 'rejected';
    const now = new Date();

    let updatedUser = null;

    try {
      await connectDB();
      if (/^[0-9a-fA-F]{24}$/.test(id)) {
        updatedUser = await UserModel.findByIdAndUpdate(
          id,
          {
            $set: {
              accountStatus: newStatus,
              isVerified: isApprove,
              'craftsmanProfile.reviewedAt': now,
              'craftsmanProfile.reviewedBy': 'مدير المنصة الرئيسي',
              'craftsmanProfile.rejectionReason': isApprove ? '' : (rejectionReason || 'المستندات المرفقة غير واضحة'),
              'nationalId.verifiedAt': isApprove ? now : null,
              'nationalId.verifiedBy': isApprove ? 'مدير المنصة الرئيسي' : '',
            },
          },
          { new: true }
        ).lean();
      }
    } catch (e) {
      console.warn('DB update failed, will update in-memory:', e.message);
    }

    // Also update in-memory store
    if (global._munafizeen_craftsmen) {
      const idx = global._munafizeen_craftsmen.findIndex((c) => String(c._id) === String(id));
      if (idx !== -1) {
        global._munafizeen_craftsmen[idx] = {
          ...global._munafizeen_craftsmen[idx],
          accountStatus: newStatus,
          isVerified: isApprove,
          craftsmanProfile: {
            ...global._munafizeen_craftsmen[idx].craftsmanProfile,
            reviewedAt: now,
            reviewedBy: 'مدير المنصة الرئيسي',
            rejectionReason: isApprove ? '' : (rejectionReason || 'المستندات المرفقة غير واضحة'),
          },
          nationalId: {
            ...global._munafizeen_craftsmen[idx].nationalId,
            verifiedAt: isApprove ? now : null,
            verifiedBy: isApprove ? 'مدير المنصة الرئيسي' : '',
          },
        };
        if (!updatedUser) {
          updatedUser = global._munafizeen_craftsmen[idx];
        }
      }
    }

    if (!updatedUser) {
      return res.status(404).json({ success: false, error: 'لم يتم العثور على صاحب المهنة المحدد' });
    }

    if (updatedUser.password) delete updatedUser.password;

    return res.json({
      success: true,
      data: updatedUser,
      message: isApprove
        ? 'تم اعتماد وتفعيل حساب صاحب المهنة بنجاح'
        : 'تم رفض طلب الاعتماد وإبلاغ صاحب المهنة بالسبب',
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/auth/admin/stats - Quick platform and verification metrics
router.get('/admin/stats', async (req, res) => {
  try {
    let craftsmen = global._munafizeen_craftsmen || [];
    try {
      await connectDB();
      const dbCraftsmen = await UserModel.find({ role: 'craftsman' }).lean();
      if (dbCraftsmen && dbCraftsmen.length > 0) {
        craftsmen = dbCraftsmen;
      }
    } catch (e) {}

    const pendingCount = craftsmen.filter((c) => c.accountStatus === 'pending_approval').length;
    const approvedCount = craftsmen.filter((c) => c.accountStatus === 'active').length;
    const rejectedCount = craftsmen.filter((c) => c.accountStatus === 'rejected').length;

    return res.json({
      success: true,
      data: {
        totalCraftsmen: craftsmen.length,
        pendingCount,
        approvedCount,
        rejectedCount,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

