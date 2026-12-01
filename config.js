// وسيطك — ملف الإعدادات العالمي (config.js: العملات، الرموز الدولية، وفئات السوق والنصبات)
(() => {
  'use strict';

  const HR = 3600000; // ساعة واحدة بالملي ثانية

  // 1) دليل الدول العالمي (الرمز الهاتفي الدولي + العملة + الاسم العربي) للتبديل التلقائي عبر GPS
  const COUNTRY_META = {
    TN: { ar: 'تونس', dial: '+216', currency: 'د.ت', minDigits: 8, maxDigits: 8 },
    LY: { ar: 'ليبيا', dial: '+218', currency: 'د.ل', minDigits: 9, maxDigits: 10 },
    DZ: { ar: 'الجزائر', dial: '+213', currency: 'د.ج', minDigits: 9, maxDigits: 10 },
    MA: { ar: 'المغرب', dial: '+212', currency: 'د.م', minDigits: 9, maxDigits: 10 },
    MR: { ar: 'موريتانيا', dial: '+222', currency: 'أ.م', minDigits: 8, maxDigits: 8 },
    EG: { ar: 'مصر', dial: '+20', currency: 'ج.م', minDigits: 10, maxDigits: 11 },
    SA: { ar: 'السعودية', dial: '+966', currency: 'ر.س', minDigits: 9, maxDigits: 9 },
    AE: { ar: 'الإمارات', dial: '+971', currency: 'د.إ', minDigits: 9, maxDigits: 9 },
    QA: { ar: 'قطر', dial: '+974', currency: 'ر.ق', minDigits: 8, maxDigits: 8 },
    KW: { ar: 'الكويت', dial: '+965', currency: 'د.ك', minDigits: 8, maxDigits: 8 },
    BH: { ar: 'البحرين', dial: '+973', currency: 'د.ب', minDigits: 8, maxDigits: 8 },
    OM: { ar: 'عُمان', dial: '+968', currency: 'ر.ع', minDigits: 8, maxDigits: 8 },
    JO: { ar: 'الأردن', dial: '+962', currency: 'د.أ', minDigits: 9, maxDigits: 9 },
    LB: { ar: 'لبنان', dial: '+961', currency: 'ل.ل', minDigits: 7, maxDigits: 8 },
    IQ: { ar: 'العراق', dial: '+964', currency: 'د.ع', minDigits: 10, maxDigits: 10 },
    SY: { ar: 'سوريا', dial: '+963', currency: 'ل.س', minDigits: 9, maxDigits: 9 },
    PS: { ar: 'فلسطين', dial: '+970', currency: '₪', minDigits: 9, maxDigits: 9 },
    SD: { ar: 'السودان', dial: '+249', currency: 'ج.س', minDigits: 9, maxDigits: 9 },
    YE: { ar: 'اليمن', dial: '+967', currency: 'ر.ي', minDigits: 9, maxDigits: 9 },
    FR: { ar: 'فرنسا', dial: '+33', currency: '€', minDigits: 9, maxDigits: 10 },
    BE: { ar: 'بلجيكا', dial: '+32', currency: '€', minDigits: 8, maxDigits: 9 },
    DE: { ar: 'ألمانيا', dial: '+49', currency: '€', minDigits: 10, maxDigits: 11 },
    IT: { ar: 'إيطاليا', dial: '+39', currency: '€', minDigits: 9, maxDigits: 10 },
    ES: { ar: 'إسبانيا', dial: '+34', currency: '€', minDigits: 9, maxDigits: 9 },
    NL: { ar: 'هولندا', dial: '+31', currency: '€', minDigits: 9, maxDigits: 9 },
    CH: { ar: 'سويسرا', dial: '+41', currency: 'CHF', minDigits: 9, maxDigits: 9 },
    GB: { ar: 'بريطانيا', dial: '+44', currency: '£', minDigits: 10, maxDigits: 10 },
    US: { ar: 'الولايات المتحدة', dial: '+1', currency: '$', minDigits: 10, maxDigits: 10 },
    CA: { ar: 'كندا', dial: '+1', currency: 'CAD', minDigits: 10, maxDigits: 10 },
    TR: { ar: 'تركيا', dial: '+90', currency: '₺', minDigits: 10, maxDigits: 10 }
  };

  const DEFAULT_COUNTRY = { code: 'TN', ar: 'تونس', dial: '+216', currency: 'د.ت', minDigits: 7, maxDigits: 15 };

  // 2) نقاط مرجعية احتياطية عند تعذر GPS
  const TN_GOVERNORATES = [
    { ar: 'تونس', lat: 36.8065, lng: 10.1815 },
    { ar: 'أريانة', lat: 36.8665, lng: 10.1647 },
    { ar: 'بن عروس', lat: 36.7533, lng: 10.2282 },
    { ar: 'منوبة', lat: 36.8081, lng: 10.0972 },
    { ar: 'نابل', lat: 36.4561, lng: 10.7376 },
    { ar: 'زغوان', lat: 36.4029, lng: 10.1429 },
    { ar: 'بنزرت', lat: 37.2744, lng: 9.8739 },
    { ar: 'باجة', lat: 36.7256, lng: 9.1817 },
    { ar: 'جندوبة', lat: 36.5011, lng: 8.7802 },
    { ar: 'الكاف', lat: 36.1742, lng: 8.7049 },
    { ar: 'سليانة', lat: 36.0849, lng: 9.3708 },
    { ar: 'سوسة', lat: 35.8256, lng: 10.6369 },
    { ar: 'المنستير', lat: 35.7643, lng: 10.8113 },
    { ar: 'المهدية', lat: 35.5047, lng: 11.0622 },
    { ar: 'صفاقس', lat: 34.7406, lng: 10.7603 },
    { ar: 'القيروان', lat: 35.6781, lng: 10.0963 },
    { ar: 'القصرين', lat: 35.1676, lng: 8.8365 },
    { ar: 'سيدي بوزيد', lat: 35.0382, lng: 9.4849 },
    { ar: 'قابس', lat: 33.8815, lng: 10.0982 },
    { ar: 'مدنين', lat: 33.3549, lng: 10.5055 },
    { ar: 'تطاوين', lat: 32.9297, lng: 10.4518 },
    { ar: 'قفصة', lat: 34.4250, lng: 8.7842 },
    { ar: 'توزر', lat: 33.9197, lng: 8.1335 },
    { ar: 'قبلي', lat: 33.7044, lng: 8.9690 }
  ];

  // 3) فئات الخضر والغلال واللحوم والباعة المتجولين والأسواق الأسبوعية
  const MARKET_CATS = [
    { id: 'all', label: 'الكل', icon: '✨' },
    { id: 'produce', label: 'خضر وغلال طازجة', icon: '🥬' },
    { id: 'meat', label: 'لحوم ودواجن', icon: '🥩' },
    { id: 'fish', label: 'أسماك وغلال البحر', icon: '🐟' },
    { id: 'weekly_market', label: 'نصبات وأسواق أسبوعية', icon: '🎪' },
    { id: 'fruit_bulk', label: 'عروض الربا والفاكهة', icon: '🍊' },
    { id: 'dairy', label: 'أجبان وألبان وبيض', icon: '🧀' },
    { id: 'olive_oil', label: 'زيت زيتون وعسل وتمور', icon: '🫒' },
    { id: 'bakery', label: 'خبز ومأكولات يومية', icon: '🥖' },
    { id: 'livestock', label: 'مواشي وأعلاف وفلاحة', icon: '🐑' },
    { id: 'daily_goods', label: 'مستلزمات وحاجيات حياتية', icon: '🧺' }
  ];

  const CRAFT_GROUPS = [{ id: 'all', label: 'الكل', icon: '🧺' }];
  const CRAFT_CATS = [{ id: 'all', label: 'الكل', icon: '🧺', group: 'all' }];
  const CRAFT_PRICE_GUIDE = {};

  // 4) مفاتيح الاتصال بـ Supabase
  const existing = window.KB_CONFIG || {};
  const SUPABASE_URL = existing.SUPABASE_URL || 'https://tlgfwkbsgaiyylhhmywv.supabase.co';
  const SUPABASE_ANON_KEY = existing.SUPABASE_ANON_KEY || 'Sb_publishable_oW2H_1p5MCX82_bJOObyfA_AplDj2bk';

  // 5) حسابات الإدارة المعتمدة
  const ADMIN_EMAILS = Array.from(new Set([
    ...(Array.isArray(existing.ADMIN_EMAILS) ? existing.ADMIN_EMAILS : []),
    'Jabeurj011@gmail.com'
  ]));
  const ADMIN_USER_IDS = Array.isArray(existing.ADMIN_USER_IDS) ? existing.ADMIN_USER_IDS : [];

  window.KB_CONFIG = {
    ...existing,
    HR,
    COUNTRY_META,
    DEFAULT_COUNTRY,
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    ADMIN_EMAILS,
    ADMIN_USER_IDS,
    TN_GOVERNORATES,
    MARKET_CATS,
    CRAFT_GROUPS,
    CRAFT_CATS,
    CRAFT_PRICE_GUIDE
  };
})();