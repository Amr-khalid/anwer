// Local In-App Smart Assistant Brain ("عقل خدماتي الذكي")
// 100% On-Device / Zero External AI APIs / Zero API Keys
// Arabic + English Normalization, Intent Classification, Fair Pricing Heuristics,
// Emergency Triage Safety Tips, and Context-Aware Action Routing.

/**
 * Normalize Arabic & English text for resilient Egyptian-dialect and typo-tolerant matching
 */
export function normalizeText(input = '') {
  return String(input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\w\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const DOMAIN_RULES = [
  {
    id: 'plumbing',
    category: 'maintenance',
    labelAr: 'سباكة وصيانة صحية',
    labelEn: 'Plumbing & Sanitary',
    defaultUrgency: 'immediate',
    baseMin: 120,
    baseMax: 280,
    keywords: [
      'سباك', 'سباكه', 'حنفيه', 'خلاط', 'ماسوره', 'مواسير', 'تسريب', 'تسرب',
      'مياه', 'ميه', 'حوض', 'بلاعه', 'صرف', 'سيفون', 'قعده', 'حمام', 'مطبخ',
      'موتور مياه', 'غرق', 'رطوبه', 'شطاف', 'محبس',
      'plumb', 'plumber', 'leak', 'pipe', 'faucet', 'sink', 'drain', 'toilet', 'water',
    ],
    urgentSignals: ['تسريب', 'كسر', 'غرق', 'انفجار', 'طفح', 'leak', 'burst', 'flood'],
    safetyTipAr: 'أغلق محبس المياه العمومي فوراً وأبعد أي توصيلات كهربائية عن منطقة التسريب.',
    safetyTipEn: 'Shut off the main water valve immediately and keep electrical cords away from wet areas.',
    suggestedTitleAr: 'صيانة سباكة عاجلة وإصلاح تسريب مياه',
    suggestedTitleEn: 'Urgent Plumbing & Water Leak Repair',
  },
  {
    id: 'electricity',
    category: 'maintenance',
    labelAr: 'كهرباء منازل وطوارئ',
    labelEn: 'Electrical & Wiring',
    defaultUrgency: 'immediate',
    baseMin: 140,
    baseMax: 320,
    keywords: [
      'كهربا', 'كهربائي', 'كهربائيه', 'ماس', 'قاطع', 'اوتوماتيك', 'فيشه', 'بريزه',
      'سلك', 'مفتاح', 'نجفه', 'لمبه', 'لوحه', 'عدا', 'نور', 'شراره', 'شرز', 'فصل',
      'electric', 'electrician', 'short', 'breaker', 'outlet', 'wire', 'spark', 'power',
    ],
    urgentSignals: ['ماس', 'شراره', 'شرز', 'دخان', 'ريحه', 'فصل', 'spark', 'smoke', 'short'],
    safetyTipAr: 'افصل القاطع الرئيسي من لوحة الكهرباء فوراً ولا تلمس أي أسلاك أو مفاتيح مكشوفة.',
    safetyTipEn: 'Switch off the main circuit breaker right away and avoid touching exposed wires or outlets.',
    suggestedTitleAr: 'فحص وإصلاح عطل كهربائي طارئ',
    suggestedTitleEn: 'Urgent Electrical Fault Inspection & Repair',
  },
  {
    id: 'hvac_appliances',
    category: 'maintenance',
    labelAr: 'تكييف وتبريد وأجهزة منزلية',
    labelEn: 'HVAC & Home Appliances',
    defaultUrgency: 'today',
    baseMin: 180,
    baseMax: 420,
    keywords: [
      'تكييف', 'مكيف', 'فريون', 'شحن', 'ثلاجه', 'تلاجه', 'ديب فريزر', 'غساله',
      'سخان', 'بوتاجاز', 'فرن', 'شفاط', 'مروحه', 'تبريد', 'تسخين', 'تجميد',
      'ac', 'air condition', 'fridge', 'refrigerator', 'washer', 'washing', 'heater', 'oven',
    ],
    urgentSignals: ['غاز', 'دخان', 'شرز', 'تسريب غاز', 'gas', 'smoke'],
    safetyTipAr: 'افصل الجهاز عن مصدر الكهرباء أو الغاز وتأكد من تهوية المكان جيداً قبل الفحص.',
    safetyTipEn: 'Unplug the appliance or shut off the gas valve and ventilate the room before inspection.',
    suggestedTitleAr: 'صيانة وفحص تكييف أو جهاز منزلي',
    suggestedTitleEn: 'HVAC & Home Appliance Inspection',
  },
  {
    id: 'carpentry',
    category: 'maintenance',
    labelAr: 'نجارة وأبواب وأقفال',
    labelEn: 'Carpentry & Locksmith',
    defaultUrgency: 'today',
    baseMin: 150,
    baseMax: 300,
    keywords: [
      'نجار', 'نجاره', 'باب', 'شباك', 'كالون', 'قفل', 'مفتاح مكسور', 'مفصله',
      'دولاب', 'سرير', 'خشب', 'ترابيزه', 'كرسي', 'مطبخ خشب', 'الوميتال',
      'carpenter', 'door', 'lock', 'key', 'window', 'cabinet', 'furniture', 'hinge',
    ],
    urgentSignals: ['مقفول', 'محتجز', 'كالون', 'باب الشقه', 'locked', 'trapped'],
    safetyTipAr: 'تجنب الضغط الزائد على القفل أو المفصلة حتى لا ينكسر القلب الداخلي وتزيد التكلفة.',
    safetyTipEn: 'Avoid forcing the lock cylinder or hinge so the internal mechanism remains repairable.',
    suggestedTitleAr: 'إصلاح باب أو كالون وأعمال نجارة',
    suggestedTitleEn: 'Door Lock & Carpentry Repair',
  },
  {
    id: 'roadside',
    category: 'car_repair',
    labelAr: 'إنقاذ وطوارئ سيارات',
    labelEn: 'Roadside & Car Rescue',
    defaultUrgency: 'immediate',
    baseMin: 160,
    baseMax: 380,
    keywords: [
      'عربيه', 'سياره', 'موتور', 'بطاريه', 'شحن بطاريه', 'كاوتش', 'بنشر', 'عجله',
      'اطار', 'استبن', 'بنزين', 'وقود', 'ونش', 'سحب', 'عطل طريق', 'راديتر', 'سخونه',
      'فرامل', 'مارش', 'دينامو',
      'car', 'auto', 'battery', 'jump', 'tire', 'flat', 'tow', 'engine', 'fuel', 'roadside',
    ],
    urgentSignals: ['طريق', 'دائري', 'بطاريه', 'بنشر', 'ونش', 'عطلان', 'stranded', 'highway', 'flat'],
    safetyTipAr: 'شغّل إشارات الانتظار الرباعية، انتقل لجانب الطريق الآمن، وضع مثلث التحذير خلف السيارة.',
    safetyTipEn: 'Turn on hazard lights, pull safely onto the shoulder, and place a warning triangle.',
    suggestedTitleAr: 'إنقاذ سيارة فوري على الطريق',
    suggestedTitleEn: 'Immediate Roadside Car Assistance',
  },
  {
    id: 'moving',
    category: 'moving',
    labelAr: 'نقل عفش وشيل أحمال',
    labelEn: 'Moving & Heavy Lifting',
    defaultUrgency: 'scheduled',
    baseMin: 250,
    baseMax: 650,
    keywords: [
      'نقل', 'عفش', 'اثاث', 'شيل', 'تحميل', 'تغليف', 'عربيه نقل', 'ربع نقل',
      'ونش رفع', 'كراتين', 'غرفه', 'انتريه', 'شقه',
      'move', 'moving', 'furniture', 'carry', 'lift', 'truck', 'pack',
    ],
    urgentSignals: ['حالاً', 'اليوم', 'now', 'today'],
    safetyTipAr: 'افصل الأجهزة الكهربائية وثبّت الألواح الزجاجية والأدراج قبل التحريك.',
    safetyTipEn: 'Disconnect appliances and tape glass panels or drawers securely before moving.',
    suggestedTitleAr: 'مساعدة نقل أثاث وتحميل أحمال',
    suggestedTitleEn: 'Furniture Moving & Lifting Help',
  },
  {
    id: 'delivery',
    category: 'delivery',
    labelAr: 'توصيل ومشاوير سريعة',
    labelEn: 'Courier & Fast Delivery',
    defaultUrgency: 'today',
    baseMin: 60,
    baseMax: 160,
    keywords: [
      'توصيل', 'مشوار', 'مندوب', 'اوراق', 'طرد', 'شحنه', 'استلام', 'توصيله',
      'طابور', 'حجز', 'سريع',
      'deliver', 'delivery', 'courier', 'errand', 'package', 'pickup', 'document',
    ],
    urgentSignals: ['عاجل', 'فوري', 'دلوقتي', 'urgent', 'asap'],
    safetyTipAr: 'لا تسلّم أي أوراق أو مبالغ إلا بعد مطابقة رمز الاستلام المكون من 4 أرقام داخل التطبيق.',
    safetyTipEn: 'Verify the in-app 4-digit PIN code with the courier before handing over packages.',
    suggestedTitleAr: 'توصيل أوراق أو مشوار سريع',
    suggestedTitleEn: 'Fast Courier & Errand Delivery',
  },
  {
    id: 'health',
    category: 'health',
    labelAr: 'صيدلية ورعاية كبار السن',
    labelEn: 'Pharmacy & Senior Care',
    defaultUrgency: 'immediate',
    baseMin: 80,
    baseMax: 200,
    keywords: [
      'دوا', 'دواء', 'صيدليه', 'علاج', 'روشته', 'كبار سن', 'مسن', 'مريض',
      'رعايه', 'ضغط', 'سكر', 'مرافق', 'تمريض', 'مستشفي',
      'pharmacy', 'medicine', 'elderly', 'senior', 'nurse', 'care', 'prescription',
    ],
    urgentSignals: ['عاجل', 'دواء', 'حرج', 'urgent', 'critical', 'medicine'],
    safetyTipAr: 'راجع اسم الدواء والتركيز في الروشتة بدقة، وللحالات الحرجة اتصل بالإسعاف 123 فوراً.',
    safetyTipEn: 'Confirm prescription name and dosage carefully; for life-threatening emergencies call 123.',
    suggestedTitleAr: 'طلب إحضار دواء أو رعاية عاجلة',
    suggestedTitleEn: 'Urgent Pharmacy Delivery & Care Support',
  },
  {
    id: 'shopping',
    category: 'shopping',
    labelAr: 'تسوق ومشتريات منزلية',
    labelEn: 'Groceries & Shopping',
    defaultUrgency: 'today',
    baseMin: 70,
    baseMax: 180,
    keywords: [
      'تسوق', 'سوبرماركت', 'خضار', 'فاكهه', 'مشتريات', 'طلبات بيت', 'بقاله',
      'سوق', 'جلب اغراض',
      'shop', 'shopping', 'grocery', 'groceries', 'market', 'buy',
    ],
    urgentSignals: ['فورا', 'عاجل', 'urgent'],
    safetyTipAr: 'اطلب إيصال الشراء المعتمد وأتمم الحساب عبر التطبيق لضمان حقوقك.',
    safetyTipEn: 'Request the official store receipt and settle payment safely inside the app.',
    suggestedTitleAr: 'إحضار مشتريات وطلبات منزلية',
    suggestedTitleEn: 'Home Grocery & Shopping Errand',
  },
  {
    id: 'cleaning',
    category: 'maintenance',
    labelAr: 'تنظيف وتعقيم طارئ',
    labelEn: 'Cleaning & Sanitization',
    defaultUrgency: 'today',
    baseMin: 180,
    baseMax: 400,
    keywords: [
      'تنظيف', 'نظافه', 'تعقيم', 'غسيل سجاد', 'موكيت', 'تلميع', 'بعد تشطيب',
      'clean', 'cleaning', 'sanitize', 'wash', 'deep clean',
    ],
    urgentSignals: ['عاجل', 'طوارئ', 'urgent'],
    safetyTipAr: 'أخبر المنفذ مسبقاً إذا كانت هناك أسطح حساسة أو مواد تنظيف معينة مطلوبة.',
    safetyTipEn: 'Note any delicate surfaces or special cleaning material requirements in advance.',
    suggestedTitleAr: 'خدمة تنظيف وتعقيم شاملة',
    suggestedTitleEn: 'Cleaning & Sanitization Service',
  },
];

const COMPLEXITY_BOOST_TOKENS = [
  'تغيير', 'استبدال', 'تركيب', 'شقه كامله', 'رئيسي', 'تاسيس', 'موتور',
  'كبير', 'كمبروسر', 'ونش', 'replace', 'install', 'major', 'full',
];

const URGENCY_NOW_TOKENS = [
  'فورا', 'حالاً', 'حالا', 'دلوقتي', 'سريع', 'عاجل', 'طوارئ', 'انقذ', 'خطير',
  'now', 'urgent', 'emergency', 'asap', 'immediately',
];

const URGENCY_SCHEDULED_TOKENS = [
  'بكره', 'غدا', 'موعد', 'الاسبوع', 'الجمعه', 'السبت', 'الاحد', 'مجدول',
  'tomorrow', 'schedule', 'scheduled', 'next week', 'appointment',
];

/**
 * Local Zero-API Analyzer for any service request text (Title + Description)
 */
export function analyzeServiceRequest(rawText = '', locale = 'ar') {
  const norm = normalizeText(rawText);
  const isAr = locale !== 'en';

  if (!norm) {
    return {
      matched: false,
      category: 'maintenance',
      subSpecialty: 'general',
      subSpecialtyLabel: isAr ? 'صيانة وخدمات عامة' : 'General Maintenance',
      urgency: 'today',
      urgencyLabel: isAr ? 'اليوم خلال ساعات' : 'Today within hours',
      budgetMin: 120,
      budgetMax: 250,
      suggestedTitle: isAr ? 'طلب خدمة مساعدة ميدانية' : 'Field Assistance Request',
      safetyTip: isAr
        ? 'صف المشكلة باختصار أو أرفق صورة واضحة لمساعدة الفني على التجهيز المسبق.'
        : 'Describe the issue briefly or attach a clear photo so the specialist brings the right tools.',
      confidence: 0.35,
    };
  }

  let bestDomain = DOMAIN_RULES[0];
  let bestScore = 0;

  for (const domain of DOMAIN_RULES) {
    let score = 0;
    for (const kw of domain.keywords) {
      const nkw = normalizeText(kw);
      if (nkw && norm.includes(nkw)) {
        // Multi-word matches carry slightly higher confidence
        score += nkw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain;
    }
  }

  // Fallback if no keyword hit
  if (bestScore === 0) {
    bestDomain = {
      id: 'other',
      category: 'other',
      labelAr: 'خدمات مساعدة عامة',
      labelEn: 'General Assistance',
      defaultUrgency: 'today',
      baseMin: 100,
      baseMax: 240,
      urgentSignals: [],
      safetyTipAr: 'أوضح تفاصيل المكان وأية أدوات خاصة لسرعة تلبية الطلب.',
      safetyTipEn: 'Include clear address notes and any special equipment needed.',
      suggestedTitleAr: rawText.trim().slice(0, 52),
      suggestedTitleEn: rawText.trim().slice(0, 52),
    };
  }

  // Urgency classification
  let urgency = bestDomain.defaultUrgency;
  const hasUrgentKeyword =
    URGENCY_NOW_TOKENS.some((t) => norm.includes(normalizeText(t))) ||
    (bestDomain.urgentSignals || []).some((t) => norm.includes(normalizeText(t)));
  const hasScheduleKeyword = URGENCY_SCHEDULED_TOKENS.some((t) => norm.includes(normalizeText(t)));

  if (hasUrgentKeyword) {
    urgency = 'immediate';
  } else if (hasScheduleKeyword) {
    urgency = 'scheduled';
  }

  // Budget estimation heuristics
  let minB = bestDomain.baseMin;
  let maxB = bestDomain.baseMax;
  const hasComplexity = COMPLEXITY_BOOST_TOKENS.some((t) => norm.includes(normalizeText(t)));
  if (hasComplexity) {
    minB = Math.round((minB * 1.25) / 10) * 10;
    maxB = Math.round((maxB * 1.35) / 10) * 10;
  }
  if (urgency === 'immediate') {
    minB = Math.round((minB * 1.1) / 10) * 10;
    maxB = Math.round((maxB * 1.15) / 10) * 10;
  }

  const urgencyLabel =
    urgency === 'immediate'
      ? isAr
        ? 'طوارئ فورية'
        : 'Immediate Emergency'
      : urgency === 'scheduled'
      ? isAr
        ? 'موعد محدد'
        : 'Scheduled'
      : isAr
      ? 'اليوم خلال ساعات'
      : 'Today';

  const confidence = bestScore >= 4 ? 0.92 : bestScore >= 2 ? 0.78 : 0.45;

  return {
    matched: bestScore > 0,
    category: bestDomain.category,
    subSpecialty: bestDomain.id,
    subSpecialtyLabel: isAr ? bestDomain.labelAr : bestDomain.labelEn,
    urgency,
    urgencyLabel,
    budgetMin: minB,
    budgetMax: maxB,
    suggestedTitle: isAr ? bestDomain.suggestedTitleAr : bestDomain.suggestedTitleEn,
    safetyTip: isAr ? bestDomain.safetyTipAr : bestDomain.safetyTipEn,
    confidence,
  };
}

/**
 * Local Smart Offer Scorer: evaluates offers by fair price, arrival ETA, and provider rating
 */
export function rankOffers(offers = [], budgetMin = 100, budgetMax = 250) {
  if (!Array.isArray(offers) || offers.length === 0) {
    return { bestOfferId: null, rankedIds: [] };
  }

  const targetMid = ((Number(budgetMin) || 100) + (Number(budgetMax) || 250)) / 2;

  const scored = offers.map((off) => {
    const price = Number(off.price) || targetMid;
    const eta = Number(off.etaMinutes || off.estimatedArrivalMinutes) || 20;
    const rating = Number(off.rating || off.executorRating) || 4.5;

    // Lower price vs target is better (clamped 0..1)
    const priceScore = Math.max(0, Math.min(1, 1.3 - price / Math.max(targetMid, 80)));
    // Faster ETA is better
    const etaScore = Math.max(0, Math.min(1, 1 - eta / 60));
    // Higher rating is better
    const ratingScore = Math.max(0, Math.min(1, rating / 5));

    const totalScore = priceScore * 0.45 + etaScore * 0.30 + ratingScore * 0.25;
    return { id: String(off.id || off._id), totalScore };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);
  return {
    bestOfferId: scored[0]?.id || null,
    rankedIds: scored.map((s) => s.id),
  };
}

/**
 * Conversational In-App Brain ("عقل خدماتي الذكي") - 100% Local Processing
 */
export function processAssistantQuery(query = '', context = {}, locale = 'ar') {
  const isAr = locale !== 'en';
  const norm = normalizeText(query);
  const { user = null, requests = [], providers = [], liveOrders = [] } = context;

  // 1. Greeting / Capabilities overview
  if (
    !norm ||
    /^(اهلا|مرحبا|السلام|ازيك|صباح|مساء|مساعده|بتعمل ايه|help|hi|hello|hey)/.test(norm)
  ) {
    return {
      intent: 'greeting',
      title: isAr ? 'أهلاً بك في عقل خدماتي الذكي' : 'Welcome to Khadamat Smart Brain',
      reply: isAr
        ? 'أنا مساعدك الذكي المحلي داخل التطبيق (يعمل فوراً بدون أي اتصال خارجي). أقدر أشخص مشكلتك، أقدّر السعر العادل، أجهزلك الطلب بضغطة واحدة، أتابع طلباتك الحالية، أو أوصلك بأقرب فني متاح.'
        : 'I am your on-device smart assistant (zero external APIs). I can diagnose your problem, estimate fair pricing, pre-fill a request in one tap, track your orders, or connect you with nearby specialists.',
      actions: [
        { type: 'navigate', screen: 'Map', label: isAr ? 'عرض الخريطة الحية' : 'Open Live Map' },
        { type: 'navigate', screen: 'OrderHistory', label: isAr ? 'متابعة طلباتي' : 'View My Orders' },
      ],
    };
  }

  // 2. Emergency & Hotlines intent
  if (
    ['طوارئ', 'نجده', 'اسعاف', 'مطافي', 'حريق', 'خطر', 'emergency', 'sos', 'ambulance', 'police', 'fire'].some(
      (k) => norm.includes(normalizeText(k))
    )
  ) {
    return {
      intent: 'emergency',
      title: isAr ? 'توجيه الطوارئ والأمان السريع' : 'Emergency & Safety Guidance',
      reply: isAr
        ? 'في الحالات الحرجة التي تهدد السلامة، تواصل فوراً مع أرقام الطوارئ الرسمية: الإسعاف (123)، النجدة (122)، الحماية المدنية/المطافئ (180). كما يمكنك فتح شاشة أرقام الطوارئ أو طلب إنقاذ فوري.'
        : 'For life-threatening emergencies, immediately call 123 (Ambulance), 122 (Police), or 180 (Fire). You can also open our Emergency Hotlines or dispatch urgent roadside help.',
      safetyTip: isAr
        ? 'حافظ على هدوئك، ابتعد عن مصدر الخطر، وشارك موقعك الدقيق مع جهات الطوارئ.'
        : 'Stay calm, move to safety, and share your exact location with emergency responders.',
      actions: [
        { type: 'open_hotlines', label: isAr ? 'أرقام الطوارئ الرسمية' : 'Emergency Hotlines' },
        { type: 'navigate', screen: 'RequestEmergency', label: isAr ? 'طلب إنقاذ فوري' : 'Request Urgent Rescue' },
      ],
    };
  }

  // 3. Active Orders & Status Tracking intent
  if (
    ['طلبي', 'طلباتي', 'فين الفني', 'حاله الطلب', 'تتبع', 'عروضي', 'my order', 'orders', 'track', 'status'].some(
      (k) => norm.includes(normalizeText(k))
    )
  ) {
    const activeCount = Array.isArray(liveOrders) && liveOrders.length > 0 ? liveOrders.length : requests.length;
    const latest = (liveOrders && liveOrders[0]) || (requests && requests[0]) || null;

    if (activeCount > 0 && latest) {
      const title = latest.serviceName || latest.title || (isAr ? 'طلب خدمة' : 'Service Request');
      return {
        intent: 'order_status',
        title: isAr ? 'ملخص طلباتك النشطة' : 'Your Active Requests Summary',
        reply: isAr
          ? `لديك حالياً ${activeCount} طلب نشط في النظام. أحدث طلب هو "${title}". يمكنك متابعة العروض المقدمة أو الدخول مباشرة لشاشة التتبع والدردشة.`
          : `You currently have ${activeCount} active request(s). Your latest is "${title}". You can inspect incoming offers or open live tracking & chat.`,
        actions: [
          {
            type: 'navigate',
            screen: 'ActiveOrder',
            params: { requestId: latest.id || latest._id, serviceName: title },
            label: isAr ? 'تتبع أحدث طلب الآن' : 'Track Latest Order',
          },
          { type: 'navigate', screen: 'OrderHistory', label: isAr ? 'عرض كل الطلبات والعروض' : 'All Orders & Offers' },
        ],
      };
    }

    return {
      intent: 'order_status',
      title: isAr ? 'لا توجد طلبات نشطة حالياً' : 'No Active Orders Right Now',
      reply: isAr
        ? 'لم يتم العثور على طلبات مفتوحة في اللحظة الحالية. يمكنك كتابة المشكلة التي تواجهك هنا وسأقوم بتجهيز الطلب ونشره للفنيين القريبين فوراً.'
        : 'You have no open requests at the moment. Describe what you need here and I will prepare and publish a request in one tap.',
      actions: [
        { type: 'open_create_request', label: isAr ? 'نشر طلب خدمة جديد' : 'Publish New Request' },
      ],
    };
  }

  // 4. Account / Verification / Craftsman Status intent
  if (
    ['حسابي', 'توثيق', 'بطاقه', 'اعتماد', 'حرفي', 'بروفايل', 'verify', 'verification', 'account', 'profile', 'craftsman'].some(
      (k) => norm.includes(normalizeText(k))
    )
  ) {
    if (!user) {
      return {
        intent: 'account',
        title: isAr ? 'حالة الحساب والتوثيق' : 'Account & Verification Status',
        reply: isAr
          ? 'أنت تتصفح حالياً كزائر. بتسجيل الدخول أو إنشاء حساب (عميل أو صاحب مهنة) يمكنك نشر الطلبات، إرسال العروض، وتوثيق حسابك لرفع موثوقيتك.'
          : 'You are currently browsing as a guest. Sign in or register as a Client or Craftsman to publish requests, submit offers, and verify your identity.',
        actions: [
          { type: 'open_auth', label: isAr ? 'تسجيل الدخول أو إنشاء حساب' : 'Sign In / Register' },
        ],
      };
    }

    const isPending = user.role === 'craftsman' && user.accountStatus === 'pending_approval';
    const missingItems = [];
    if (!user.avatar) missingItems.push(isAr ? 'الصورة الشخصية' : 'Profile Photo');
    if (!user.phone) missingItems.push(isAr ? 'رقم الهاتف' : 'Phone Number');
    if (!user.nationalId?.isUploaded && !user.isVerified) {
      missingItems.push(isAr ? 'توثيق البطاقة' : 'National ID');
    }

    return {
      intent: 'account',
      title: isAr ? `مرحباً ${user.name}` : `Hello ${user.name}`,
      reply: isPending
        ? (isAr
            ? 'حسابك كصاحب مهنة مسجل بنجاح وهو الآن قيد المراجعة والاعتماد من الإدارة. بمجرد التفعيل ستتمكن من تقديم العروض.'
            : 'Your craftsman account is registered and currently pending admin approval.')
        : missingItems.length > 0
        ? (isAr
            ? `حسابك نشط. لاستكمال ملفك الشخصي بنسبة 100%، ننصح بإضافة: ${missingItems.join('، ')}.`
            : `Your account is active. To reach 100% completion, consider adding: ${missingItems.join(', ')}.`)
        : (isAr
            ? 'ملفك الشخصي مكتمل وموثق بنسبة 100% وجاهز للاستخدام الكامل.'
            : 'Your profile is 100% complete and verified.'),
      actions: [
        { type: 'navigate', screen: 'UserProfile', label: isAr ? 'فتح صفحة حسابي' : 'Open My Account' },
      ],
    };
  }

  // 5. Volunteer / Charity Centers intent
  if (
    ['تطوع', 'خيري', 'جمعيه', 'تبرع', 'رساله', 'اورمان', 'بنك الطعام', 'volunteer', 'charity', 'donate'].some(
      (k) => norm.includes(normalizeText(k))
    )
  ) {
    return {
      intent: 'volunteer',
      title: isAr ? 'مراكز التطوع والعمل الخيري' : 'Volunteer & Charity Centers',
      reply: isAr
        ? 'توفر المنصة دليلاً مباشراً للجمعيات الخيرية ومراكز التطوع المعتمدة (مثل جمعية رسالة، بنك الطعام، ودار الأورمان) مع إمكانية التسجيل الفوري كمتطوع.'
        : 'Khadamat connects you with verified charity centers and urgent volunteer campaigns where you can register in one tap.',
      actions: [
        { type: 'navigate', screen: 'VolunteerCenters', label: isAr ? 'تصفح مراكز التطوع' : 'Browse Volunteer Centers' },
      ],
    };
  }

  // 6. Problem Diagnosis, Pricing & Nearby Provider Matching
  const analysis = analyzeServiceRequest(query, locale);

  const isAskingNearby = ['فني', 'صنايعي', 'قريب', 'متاح', 'منفذ', 'nearby', 'provider', 'technician'].some(
    (k) => norm.includes(normalizeText(k))
  );
  const isAskingPrice = ['سعر', 'بكام', 'تكلفه', 'ميزانيه', 'فلوس', 'price', 'cost', 'budget', 'how much'].some(
    (k) => norm.includes(normalizeText(k))
  );

  // Match nearby live providers if available
  const matchedProviders = (providers || [])
    .filter((p) => {
      if (!analysis.matched) return true;
      const pText = normalizeText(`${p.category || ''} ${p.name || ''} ${(p.skills || []).join(' ')}`);
      return (
        p.categoryKey === analysis.category ||
        p.categoryKey === analysis.subSpecialty ||
        pText.includes(normalizeText(analysis.subSpecialtyLabel.split(' ')[0]))
      );
    })
    .slice(0, 2);

  const topProviders = matchedProviders.length > 0 ? matchedProviders : (providers || []).slice(0, 2);

  let replyText = '';
  if (analysis.matched) {
    replyText = isAr
      ? `تم تحليل طلبك في تخصص "${analysis.subSpecialtyLabel}" بدرجة أولوية "${analysis.urgencyLabel}". الميزانية العادلة المتوقعة في السوق تتراوح بين ${analysis.budgetMin} و ${analysis.budgetMax} ج.م (تشمل الكشف والمصنعية وضمان المنصة).`
      : `Detected specialty: "${analysis.subSpecialtyLabel}" (${analysis.urgencyLabel}). Estimated fair budget range is ${analysis.budgetMin}–${analysis.budgetMax} EGP including inspection & platform guarantee.`;
  } else if (isAskingNearby) {
    replyText = isAr
      ? `يوجد حالياً ${providers.length || 0} فني ومساعد متاح في محيطك. يمكنك عرض مواقعهم الحية على الخريطة أو تصفح الطلبات المتاحة.`
      : `There are ${providers.length || 0} active providers nearby. View their live positions on the map.`;
  } else if (isAskingPrice) {
    replyText = isAr
      ? `التسعير في خدماتي مبني على نطاق عادل يمنع الاستغلال: تبدأ المشاوير من 60 ج.م، الصيانة المنزلية من 120 ج.م، وطوارئ السيارات من 160 ج.م. اكتب نوع العطل لأقدر لك التكلفة بدقة.`
      : `Khadamat uses transparent fair price ranges: errands start at 60 EGP, home maintenance at 120 EGP, and roadside rescue at 160 EGP. Tell me the exact issue for a tailored estimate.`;
  } else {
    replyText = isAr
      ? `فهمت طلبك ويمكنني مساعدتك في تجهيزه كطلب رسمي للفنيين القريبين بميزانية تقديرية ${analysis.budgetMin}–${analysis.budgetMax} ج.م، أو يمكنك توضيح نوع الخدمة (سباكة، كهرباء، تكييف، سيارة، توصيل) لتشخيص أدق.`
      : `I can prepare this as a service request for nearby specialists with an estimated budget of ${analysis.budgetMin}–${analysis.budgetMax} EGP, or specify the trade (plumbing, electrical, HVAC, roadside, courier) for a sharper diagnosis.`;
  }

  return {
    intent: analysis.matched ? 'diagnosis' : 'general',
    title: analysis.matched
      ? analysis.subSpecialtyLabel
      : isAr
      ? 'التحليل والتوجيه الذكي'
      : 'Smart Analysis & Routing',
    reply: replyText,
    safetyTip: analysis.matched ? analysis.safetyTip : '',
    analysis,
    suggestedProviders: topProviders,
    actions: [
      {
        type: 'prefill_request',
        label: isAr ? 'إنشاء الطلب بهذه التفاصيل الآن' : 'Create Request with Details',
        prefillData: {
          category: analysis.category,
          title: analysis.matched ? analysis.suggestedTitle : query.trim().slice(0, 60),
          description: query.trim(),
          urgency: analysis.urgency,
          budgetMin: String(analysis.budgetMin),
          budgetMax: String(analysis.budgetMax),
        },
      },
      { type: 'navigate', screen: 'Map', label: isAr ? 'البحث على الخريطة' : 'Search on Map' },
    ],
  };
}
