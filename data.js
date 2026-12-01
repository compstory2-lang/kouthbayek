// وسيطك — طبقة البيانات والاتصال السحابي والهواتف والعملات الدولية (data.js)
(() => {
  'use strict';

  const C = window.KB_CONFIG || {};

  const STORE_KEYS = {
    prefs: 'ws_prefs_v2',
    favCats: 'ws_fav_cats_v2',
    offers: 'ws_offers_v2',
    crafts: 'ws_crafts_v2',
    emergencies: 'ws_emergencies_v2',
    account: 'ws_account_v2'
  };

  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function lsSet(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeAr(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[ً-ٟ]/g, '')
      .trim();
  }

  function getCountryMeta(code) {
    const cc = String(code || 'TN').toUpperCase();
    const found = C.COUNTRY_META && C.COUNTRY_META[cc];
    if (found) return { code: cc, ...found };
    return { code: cc || 'TN', ...(C.DEFAULT_COUNTRY || { ar: 'تونس', dial: '+216', currency: 'د.ت', minDigits: 7, maxDigits: 15 }) };
  }

  function cleanPhone(raw) {
    const s = String(raw || '').trim();
    const hasPlus = s.startsWith('+');
    const digits = s.replace(/\D+/g, '');
    if (!digits) return '';
    return hasPlus ? '+' + digits : digits;
  }

  function formatIntlPhoneForCall(rawPhone, defaultDial) {
    const cleaned = cleanPhone(rawPhone);
    if (!cleaned) return '';
    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('00')) return '+' + cleaned.slice(2);
    const dial = String(defaultDial || '+216').trim();
    const dialDigits = dial.replace(/\D+/g, '');
    // If local number already starts with the country dial digits (e.g. 21655192340 or 21891...)
    if (dialDigits && cleaned.startsWith(dialDigits) && cleaned.length >= dialDigits.length + 7) {
      return '+' + cleaned;
    }
    // Strip leading trunk '0' (e.g. 06... in France/Morocco/Algeria -> +336...)
    const localNoZero = cleaned.replace(/^0+/, '');
    return (dial.startsWith('+') ? dial : '+' + dialDigits) + localNoZero;
  }

  function formatIntlPhoneForWa(rawPhone, defaultDial) {
    return formatIntlPhoneForCall(rawPhone, defaultDial).replace(/\D+/g, '');
  }

  function isValidGlobalPhone(rawPhone) {
    const digits = String(rawPhone || '').replace(/\D+/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  function isValidTnPhone(rawPhone) {
    return isValidGlobalPhone(rawPhone);
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getGovObj(name) {
    const list = C.TN_GOVERNORATES || [];
    return list.find((g) => g.ar === name) || list[18] || { ar: name || 'قابس', lat: 33.8815, lng: 10.0982 };
  }

  function detectNearestGov(lat, lng) {
    const list = C.TN_GOVERNORATES || [];
    let best = list[0] || { ar: 'تونس', lat: 36.8065, lng: 10.1815 };
    let minD = Infinity;
    for (const g of list) {
      const d = haversineKm(lat, lng, g.lat, g.lng);
      if (d < minD) {
        minD = d;
        best = g;
      }
    }
    return best;
  }

  function t(key, lang = 'ar', vars = {}) {
    const dict = (C.I18N && C.I18N[lang]) || (C.I18N && C.I18N.ar) || {};
    const fallback = (C.I18N && C.I18N.ar) || {};
    let str = dict[key] !== undefined ? dict[key] : (fallback[key] !== undefined ? fallback[key] : key);
    for (const [k, v] of Object.entries(vars || {})) {
      str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v));
    }
    return str;
  }

  function getCountryName(meta, lang = 'ar') {
    if (!meta) return '';
    return meta[lang] || meta.ar || meta.en || '';
  }

  function getMarketCatInfo(id, lang = 'ar') {
    const list = C.MARKET_CATS || [];
    const found = list.find((c) => c.id === id) || { id: id || 'other', label: 'عروض متنوعة', label_fr: 'Offres diverses', label_de: 'Verschiedenes', label_en: 'Various Offers', icon: '🧺' };
    const locLabel = lang === 'fr' ? (found.label_fr || found.label)
      : (lang === 'de' ? (found.label_de || found.label)
      : (lang === 'en' ? (found.label_en || found.label) : found.label));
    return { ...found, label: locLabel };
  }

  function getCraftCatInfo(id) {
    const list = C.CRAFT_CATS || [];
    return list.find((c) => c.id === id) || { id: id || 'all', label: 'بائع', icon: '🧺' };
  }

  function formatRemaining(expiresAt) {
    if (!expiresAt) return '24 س';
    const diff = Number(expiresAt) - Date.now();
    if (diff <= 0) return 'منتهي';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins} د`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    return remM ? `${hrs} س ${remM} د` : `${hrs} س`;
  }

  function formatAgo(createdAt) {
    const diff = Math.max(0, Date.now() - Number(createdAt || Date.now()));
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return `منذ ${mins} د`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `منذ ${hrs} س`;
    return `منذ ${Math.floor(hrs / 24)} ي`;
  }

  function checkContentModeration(text) {
    const t = normalizeAr(text);
    const banned = ['خمر', 'خمور', 'كحول', 'مخدرات', 'زطلة', 'قنب', 'سلاح', 'مسدس'];
    for (const w of banned) {
      if (t.includes(normalizeAr(w))) {
        return { ok: false, reason: '⚠️ هذا المحتوى مخالف لشروط الاستخدام ولا يُسمح بنشره.' };
      }
    }
    return { ok: true };
  }

  async function compressImageFile(file, maxDim = 680, maxBytes = 55000) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read_error'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('img_error'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          let q = 0.78;
          let dataUrl = canvas.toDataURL('image/jpeg', q);
          while (dataUrl.length * 0.75 > maxBytes && q > 0.32) {
            q -= 0.1;
            dataUrl = canvas.toDataURL('image/jpeg', q);
          }
          fetch(dataUrl)
            .then((r) => r.blob())
            .then((blob) => {
              resolve({ dataUrl, blob, sizeKb: Math.max(1, Math.round(blob.size / 1024)) });
            })
            .catch(reject);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ==================== SUPABASE CLIENT ====================
  let sb = null;
  function getSb() {
    if (sb) return sb;
    if (window.supabase && C.SUPABASE_URL && C.SUPABASE_ANON_KEY && !String(C.SUPABASE_ANON_KEY).includes('YOUR_')) {
      sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    }
    return sb;
  }

  function isSupabaseConnected() {
    return Boolean(getSb());
  }

  async function getAuthUser() {
    const client = getSb();
    if (!client) return null;
    try {
      const { data } = await client.auth.getUser();
      return (data && data.user) || null;
    } catch (_) {
      return null;
    }
  }

  async function signInWithGoogle() {
    const client = getSb();
    if (!client) throw new Error('Supabase غير مهيأ');
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) throw error;
  }

  async function signOutGoogle() {
    const client = getSb();
    if (client) {
      try { await client.auth.signOut(); } catch (_) {}
    }
    try { localStorage.removeItem(STORE_KEYS.account); } catch (_) {}
  }

  async function fetchCloudAccount(userId) {
    const client = getSb();
    if (!client || !userId) return null;
    try {
      const { data, error } = await client
        .from('kb_accounts')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return {
        userId: data.user_id,
        email: data.email || '',
        name: data.name || '',
        role: data.role || 'mobile_vendor',
        phone: data.phone || '',
        dialCode: data.dial_code || '+216',
        countryCode: data.country_code || 'TN',
        currency: data.currency || 'د.ت',
        gov: data.gov || '',
        createdAt: data.created_at ? new Date(data.created_at).getTime() : Date.now(),
        trialEndsAt: data.trial_ends_at ? new Date(data.trial_ends_at).getTime() : (Date.now() + 60 * 86400000),
        verified: Boolean(data.verified)
      };
    } catch (_) {
      return null;
    }
  }

  async function saveCloudAccount(acc) {
    const client = getSb();
    if (!client) return { ok: true, createdAt: acc.createdAt, trialEndsAt: acc.trialEndsAt };
    try {
      const payload = {
        user_id: acc.userId,
        email: acc.email || '',
        name: acc.name,
        role: acc.role,
        phone: acc.phone,
        gov: acc.gov || '',
        verified: true
      };
      const { error } = await client.from('kb_accounts').upsert(payload, { onConflict: 'user_id' });
      if (error) return { ok: false, error: error.message };
      return { ok: true, createdAt: acc.createdAt, trialEndsAt: acc.trialEndsAt };
    } catch (e) {
      return { ok: false, error: e.message || 'خطأ في الحفظ' };
    }
  }

  async function deleteUserAccountAndData(userId) {
    const client = getSb();
    if (client && userId) {
      try {
        await client.from('kb_offers').delete().eq('user_id', userId);
        await client.from('kb_craftsmen').delete().eq('user_id', userId);
        await client.from('kb_accounts').delete().eq('user_id', userId);
      } catch (_) {}
    }
    await signOutGoogle();
  }

  function mapOfferRow(r) {
    return {
      id: r.id,
      title: r.title || '',
      cat: r.cat || 'produce',
      price: Number(r.price || 0),
      prevPrice: r.prev_price !== null && r.prev_price !== undefined ? Number(r.prev_price) : null,
      currency: r.currency || '',
      dialCode: r.dial_code || '',
      countryCode: r.country_code || '',
      gov: r.gov || '',
      phone: r.phone || '',
      seller: r.seller || '',
      desc: r.description || r.desc || '',
      imageUrl: r.image_url || '',
      status: r.status || 'active',
      userId: r.user_id || '',
      lat: Number(r.lat || 0),
      lng: Number(r.lng || 0),
      liveLocation: Boolean(r.live_location),
      createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
      expiresAt: r.expires_at ? new Date(r.expires_at).getTime() : (Date.now() + 24 * 3600000)
    };
  }

  async function syncFromSupabase(state, force = false) {
    const client = getSb();
    if (!client) return false;
    try {
      const nowIso = new Date().toISOString();
      const { data: offersData, error } = await client
        .from('kb_offers')
        .select('*')
        .eq('status', 'active')
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
        .limit(250);

      if (!error && Array.isArray(offersData)) {
        state.offers = offersData.map(mapOfferRow);
        lsSet(STORE_KEYS.offers, state.offers);
        return true;
      }
      return Boolean(force);
    } catch (_) {
      return false;
    }
  }

  async function uploadOfferImage(blob, userId, prefix = 'of') {
    const client = getSb();
    if (!client || !blob) return { ok: false, error: 'Supabase غير متصل' };
    try {
      const path = `${prefix}/${userId || 'anon'}_${Date.now()}.jpg`;
      const { error } = await client.storage.from('kb-media').upload(path, blob, {
        contentType: 'image/jpeg',
        upsert: true
      });
      if (error) return { ok: false, error: error.message };
      const { data } = client.storage.from('kb-media').getPublicUrl(path);
      return { ok: true, url: (data && data.publicUrl) || '' };
    } catch (e) {
      return { ok: false, error: e.message || 'فشل رفع الصورة' };
    }
  }

  async function pushOffer(of) {
    const client = getSb();
    if (!client) return { ok: true, id: of.id };
    try {
      const metaTag = (of.currency || of.dialCode)
        ? ` [${of.currency || ''}${of.dialCode ? ' • ' + of.dialCode : ''}]`
        : '';
      const row = {
        title: of.title,
        cat: of.cat,
        price: of.price,
        gov: of.gov || '',
        phone: of.phone,
        seller: of.seller,
        description: (of.desc || '') + metaTag,
        image_url: of.imageUrl || '',
        status: 'active',
        user_id: of.userId || null,
        lat: of.lat,
        lng: of.lng,
        live_location: Boolean(of.liveLocation),
        expires_at: new Date(of.expiresAt).toISOString()
      };
      const { data, error } = await client.from('kb_offers').insert(row).select('id').single();
      if (error) return { ok: false, error: error.message };
      return { ok: true, id: (data && data.id) || of.id };
    } catch (e) {
      return { ok: false, error: e.message || 'خطأ في النشر' };
    }
  }

  async function markOfferSold(offerId, userId) {
    const client = getSb();
    if (!client) return { ok: true };
    try {
      const { error } = await client
        .from('kb_offers')
        .update({ status: 'sold', live_location: false })
        .eq('id', offerId)
        .eq('user_id', userId);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  async function updateOfferPrice(offerId, userId, newPrice, oldPrice) {
    const client = getSb();
    const prevPrice = newPrice < oldPrice ? oldPrice : null;
    if (!client) return { ok: true, prevPrice };
    try {
      const { error } = await client
        .from('kb_offers')
        .update({ price: newPrice, prev_price: prevPrice })
        .eq('id', offerId)
        .eq('user_id', userId);
      if (error) return { ok: false, error: error.message };
      return { ok: true, prevPrice };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  async function updateOfferLiveLocation(offerId, userId, lat, lng, active) {
    const client = getSb();
    if (!client) return { ok: true };
    try {
      const patch = active
        ? { lat, lng, live_location: true }
        : { live_location: false };
      const { error } = await client
        .from('kb_offers')
        .update(patch)
        .eq('id', offerId)
        .eq('user_id', userId);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  async function submitReport(targetType, targetId, reason, userId) {
    const client = getSb();
    if (!client) return { ok: true };
    try {
      const { error } = await client.from('kb_reports').insert({
        target_type: targetType,
        target_id: String(targetId),
        reason,
        reporter_id: userId || null
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  // Stubs kept for backward compatibility
  function subscribeEmergencies() {}
  async function pushEmergency() { return { ok: false, error: 'disabled' }; }
  async function claimEmergencyAtomic() { return { ok: false }; }
  async function markEmergencyCraftsmanStatus() { return { ok: false }; }
  async function confirmEmergencyOwner() { return { ok: false }; }
  async function reopenEmergencyOwner() { return { ok: false }; }
  async function pushCraft() { return { ok: false }; }
  async function updateCraft() { return { ok: false }; }
  async function deleteCraft() { return { ok: false }; }

  window.KB_DATA = {
    STORE_KEYS,
    lsGet,
    lsSet,
    escHtml,
    normalizeAr,
    getCountryMeta,
    cleanPhone,
    formatIntlPhoneForCall,
    formatIntlPhoneForWa,
    isValidGlobalPhone,
    isValidTnPhone,
    haversineKm,
    getGovObj,
    detectNearestGov,
    t,
    getCountryName,
    getMarketCatInfo,
    getCraftCatInfo,
    formatRemaining,
    formatAgo,
    checkContentModeration,
    compressImageFile,
    isSupabaseConnected,
    getAuthUser,
    signInWithGoogle,
    signOutGoogle,
    fetchCloudAccount,
    saveCloudAccount,
    deleteUserAccountAndData,
    syncFromSupabase,
    uploadOfferImage,
    pushOffer,
    markOfferSold,
    updateOfferPrice,
    updateOfferLiveLocation,
    submitReport,
    subscribeEmergencies,
    pushEmergency,
    claimEmergencyAtomic,
    markEmergencyCraftsmanStatus,
    confirmEmergencyOwner,
    reopenEmergencyOwner,
    pushCraft,
    updateCraft,
    deleteCraft
  };
})();