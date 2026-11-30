import express from 'express';
import { connectDB } from '../lib/db.js';
import VolunteerCenterModel from '../models/VolunteerCenter.js';

const router = express.Router();

const INITIAL_CENTERS = [
  {
    _id: 'vol-1',
    name: 'جمعية رسالة للأعمال الخيرية (فرع كفر الشيخ)',
    type: 'charity',
    organizationName: 'جمعية رسالة الخيرية المشهرة',
    description: 'تجهيز وتوزيع وجبات إطعام يومية للأسر الأكثر احتياجاً، وفرز الملابس والتجهيز لمعارض الكساء الخيرية والمساعدات العاجلة.',
    neededRoles: ['تعبئة وتغليف الوجبات الساخنة', 'فرز وتجهيز الملابس والمستلزمات', 'سائقين لتوصيل المساعدات للمنازل'],
    skillsRequired: ['العمل الجماعي', 'سرعة الإنجاز'],
    location: {
      type: 'Point',
      coordinates: [30.9388, 31.1107],
      addressName: 'شارع الخليفة المأمون، بجوار مسجد الفتح، كفر الشيخ',
    },
    urgency: 'urgent',
    urgencyLabel: 'حملة إطعام عاجلة هذا الأسبوع',
    volunteersNeeded: 15,
    volunteersRegistered: 9,
    schedule: 'السبت والأربعاء من 3:00 عصراً إلى 7:00 مساءً',
    contactPerson: 'أ. حسام الدين عبد الرحمن',
    phone: '01019887766',
    whatsapp: '01019887766',
    verified: true,
    rating: 4.95,
  },
  {
    _id: 'vol-2',
    name: 'دار الأورمان لرعاية الأيتام والطفولة',
    type: 'orphanage',
    organizationName: 'مؤسسة الأورمان',
    description: 'تنظيم يوم ترفيهي وتعليمي للأطفال الأيتام والمساعدة في مراجعة الدروس وتحفيظ القرآن وأنشطة الرسم والموسيقى.',
    neededRoles: ['مدرسين لدروس تقوية', 'منظمين ألعاب وأنشطة حركية'],
    skillsRequired: ['الصبر وحب التعامل مع الأطفال', 'خلفية تدريسية أو تنشيط'],
    location: {
      type: 'Point',
      coordinates: [30.9355, 31.1145],
      addressName: 'حي سخا، بالقرب من معهد الخدمة الاجتماعية، كفر الشيخ',
    },
    urgency: 'regular',
    urgencyLabel: 'نشاط أسبوعي مستمر',
    volunteersNeeded: 8,
    volunteersRegistered: 5,
    schedule: 'يوم الجمعة من 1:30 ظهراً حتى 6:00 مساءً',
    contactPerson: 'د. ميادة خيري',
    phone: '01123459988',
    whatsapp: '01123459988',
    verified: true,
    rating: 4.98,
  },
  {
    _id: 'vol-3',
    name: 'بنك الطعام المصري (مستودع كفر الشيخ)',
    type: 'food_bank',
    organizationName: 'بنك الطعام المصري',
    description: 'تعبئة كراتين المواد الغذائية التموينية وتوزيعها على القرى والمراكز الأكثر احتياجاً.',
    neededRoles: ['فرز المواد التموينية', 'تفريغ الشاحنات', 'سائقين'],
    skillsRequired: ['اللياقة البدنية', 'العمل الجماعي'],
    location: {
      type: 'Point',
      coordinates: [30.9420, 31.1180],
      addressName: 'المنطقة الصناعية، بلطيم، كفر الشيخ',
    },
    urgency: 'urgent',
    urgencyLabel: 'تجهيز كراتين الإغاثة الشهرية',
    volunteersNeeded: 25,
    volunteersRegistered: 18,
    schedule: 'يومياً من 9:00 صباحاً حتى 4:00 عصراً',
    contactPerson: 'م. هاني القاضي',
    phone: '01009988771',
    whatsapp: '01009988771',
    verified: true,
    rating: 4.92,
  },
  {
    _id: 'vol-4',
    name: 'مستشفى الكبد والجهاز الهضمي الخيري',
    type: 'hospital',
    organizationName: 'مركز الكبد الخيري بكفر الشيخ',
    description: 'استقبال وتنظيم دخول المرضى وكبار السن والمساعدة الإدارية في العيادات الخارجية والتوجيه.',
    neededRoles: ['تنظيم قاعات الانتظار', 'إرشاد المرضى', 'تمريض متطوع'],
    skillsRequired: ['التعامل الإنساني الراقي', 'اللباقة'],
    location: {
      type: 'Point',
      coordinates: [30.9390, 31.1120],
      addressName: 'شارع صبري القاضي، كفر الشيخ',
    },
    urgency: 'regular',
    urgencyLabel: 'مساعدة يومية في العيادات',
    volunteersNeeded: 10,
    volunteersRegistered: 7,
    schedule: 'السبت إلى الخميس من 8:00 صباحاً حتى 2:00 ظهراً',
    contactPerson: 'د. كريم طارق',
    phone: '0473214567',
    whatsapp: '01012345678',
    verified: true,
    rating: 4.97,
  },
];

let inMemoryCenters = [...INITIAL_CENTERS];

// GET /api/volunteer-centers
router.get('/', async (req, res) => {
  const { type, urgency, search } = req.query;

  try {
    await connectDB();
    const query = {};
    if (type && type !== 'all') query.type = type;
    if (urgency && urgency !== 'all') query.urgency = urgency;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { 'location.addressName': { $regex: search, $options: 'i' } },
      ];
    }
    const dbCenters = await VolunteerCenterModel.find(query).lean();
    if (dbCenters && dbCenters.length > 0) {
      return res.json({ success: true, count: dbCenters.length, data: dbCenters, source: 'mongodb' });
    }
  } catch (err) {}

  let filtered = [...inMemoryCenters];
  if (type && type !== 'all') filtered = filtered.filter((c) => c.type === type);
  if (urgency && urgency !== 'all') filtered = filtered.filter((c) => c.urgency === urgency);
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.location.addressName.toLowerCase().includes(q)
    );
  }
  return res.json({ success: true, count: filtered.length, data: filtered, source: 'fallback' });
});

// POST /api/volunteer-centers/:id/register
router.post('/:id/register', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, availableDays = [], skills = '', notes = '' } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ success: false, error: 'الاسم ورقم الهاتف مطلوبان' });
    }

    const regItem = {
      name,
      phone,
      availableDays,
      skills,
      notes,
      registeredAt: new Date(),
    };

    try {
      await connectDB();
      const updated = await VolunteerCenterModel.findByIdAndUpdate(
        id,
        {
          $inc: { volunteersRegistered: 1 },
          $push: { registeredList: regItem },
        },
        { new: true }
      ).lean();

      if (updated) {
        return res.json({ success: true, message: 'تم تسجيلك كمتطوع بنجاح', data: updated });
      }
    } catch (err) {}

    const memCenter = inMemoryCenters.find((c) => c._id === id);
    if (memCenter) {
      memCenter.volunteersRegistered = (memCenter.volunteersRegistered || 0) + 1;
    }
    return res.json({ success: true, message: 'تم تسجيلك كمتطوع بنجاح (محلياً)', data: regItem });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

