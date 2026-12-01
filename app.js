// وسيطك — المنسّق الرئيسي للتطبيق (app.js)
(() => {
  'use strict';

  const C = window.KB_CONFIG || {};
  const D = window.KB_DATA || {};
  const $ = (id) => document.getElementById(id);

  const savedPrefs = D.lsGet(D.STORE_KEYS.prefs, { gov: '', countryCode: 'TN', dialCode: '+216', currency: 'د.ت', langMode: 'auto', lang: 'ar', radius: '15' });
  const defaultFavs = D.lsGet(D.STORE_KEYS.favCats, ['produce', 'meat', 'fish', 'dairy', 'weekly_market', 'fruit_bulk']);

  const state = {
    activeTab: 'market',
    gov: savedPrefs.gov || '',
    countryCode: savedPrefs.countryCode || 'TN',
    dialCode: savedPrefs.dialCode || '+216',
    currency: savedPrefs.currency || 'د.ت',
    langMode: savedPrefs.langMode || 'auto',
    lang: savedPrefs.lang || 'ar',
    radius: ['15', '50', '100'].includes(String(savedPrefs.radius)) ? String(savedPrefs.radius) : '15',
    userCoords: null,
    marketSearch: '',
    marketCat: 'all',
    showMarketCatGrid: false,
    showFavsOnly: false,
    showFavsPanel: false,
    favCats: Array.isArray(defaultFavs) ? defaultFavs : [],
    showMarketFilters: false,
    marketSort: 'nearest',
    minPrice: '',
    maxPrice: '',
    marketLimit: 15,
    offers: D.lsGet(D.STORE_KEYS.offers, []),
    authUser: null,
    account: D.lsGet(D.STORE_KEYS.account, null),
    offerCoords: null,
    pendingOfferPhoto: null,
    reportTarget: null,
    quickPriceTarget: null,
    shareTarget: null,
    sharedOfferId: null,
    liveWatchId: null,
    liveOfferId: null,
    lastLivePushAt: 0
  };

  let toastTimer = null;
  function showToast(msg) {
    const el = $('kbToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
  }

  let mapInstance = null;
  let mapMarkersLayer = null;

  function renderMap() {
    if (!window.L || !$('mainMap')) return;
    const ref = geo.getReferencePoint();
    if (!mapInstance) {
      mapInstance = window.L.map('mainMap').setView([ref.lat, ref.lng], 12);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      }).addTo(mapInstance);
      mapMarkersLayer = window.L.layerGroup().addTo(mapInstance);
    } else {
      mapInstance.setView([ref.lat, ref.lng], 12);
    }
    mapMarkersLayer.clearLayers();
    const list = market.getFilteredOffers();
    list.forEach((o) => {
      if (!Number.isFinite(Number(o.lat)) || !Number.isFinite(Number(o.lng))) return;
      const meta = market.getOfferMeta(o);
      const m = window.L.marker([Number(o.lat), Number(o.lng)]).addTo(mapMarkersLayer);
      m.on('click', () => {
        if ($('mapDetailCard')) {
          $('mapDetailCard').innerHTML = `
            <div class="space-y-1.5 text-xs">
              <div class="font-black text-[#132A23] text-sm">${D.escHtml(o.title)} — ${D.escHtml(o.price)} ${D.escHtml(meta.currency)}</div>
              <div class="font-bold text-slate-600">${D.escHtml(o.seller)} • ${D.escHtml(o.gov)}</div>
              <p class="text-slate-700">${D.escHtml(meta.cleanDesc)}</p>
            </div>
          `;
        }
      });
    });
    setTimeout(() => { if (mapInstance) mapInstance.invalidateSize(); }, 120);
  }

  function renderAll() {
    geo.updateLocationLabels();
    market.populateOfferCategories();
    market.renderMarket();
    acct.renderAccount();
    if (state.activeTab === 'map') renderMap();
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach((sec) => {
      sec.classList.toggle('hidden', sec.id !== 'tab-' + tabId);
    });
    document.querySelectorAll('.kb-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    if (tabId === 'map') renderMap();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const geo = window.KB_GEO.createGeoModule(state, {
    showToast,
    onLocationUpdated: renderAll
  });

  const market = window.KB_MARKET.createMarketModule(state, geo, {
    isAccountActive: () => acct.isAccountActive()
  });

  const acct = window.KB_ACCOUNT.createAccountModule(state, geo, market, {
    showToast,
    switchTab
  });

  function openModal(id) {
    if (id === 'offerModal' && !acct.requireActiveAccount('⚠️ لنشر عرض، سجّل دخولك عبر Google وأكمل رقم هاتفك أولاً.')) return;
    const el = $(id);
    if (!el) return;
    el.classList.remove('hidden');
    if (id === 'offerModal') {
      if ($('ofPhone')) $('ofPhone').value = (state.account && state.account.phone) || '';
      if ($('ofSeller')) $('ofSeller').value = (state.account && state.account.name) || '';
      if ($('ofDurationHours')) $('ofDurationHours').value = '24';
      state.pendingOfferPhoto = null;
      state.offerCoords = state.userCoords ? { ...state.userCoords } : null;
      if ($('ofPhotoPreview')) $('ofPhotoPreview').classList.add('hidden');
      if ($('ofPhotoStatus')) $('ofPhotoStatus').textContent = '📸 اضغط لاختيار صورة من المعرض أو الكاميرا (تُضغط تلقائياً < 55 KB)';
      if ($('ofGpsStatus')) $('ofGpsStatus').textContent = state.offerCoords ? `✓ موقع GPS جاهز (${state.offerCoords.lat.toFixed(3)}, ${state.offerCoords.lng.toFixed(3)})` : 'سيُستخدم موقعك الحالي أو اضغط لتحديد موقعك الدقيق';
    }
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function stopLiveLocationBroadcast(silent = false) {
    if (state.liveWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(state.liveWatchId);
    const prevId = state.liveOfferId;
    state.liveWatchId = null;
    state.liveOfferId = null;
    if (prevId && state.account && state.account.userId) {
      D.updateOfferLiveLocation(prevId, state.account.userId, 0, 0, false).catch(() => {});
      state.offers = state.offers.map((o) => o.id === prevId ? { ...o, liveLocation: false } : o);
      D.lsSet(D.STORE_KEYS.offers, state.offers);
      renderAll();
      if (!silent) showToast('⏹️ تم إيقاف بث موقعك المباشر.');
    }
  }

  function startLiveLocationBroadcast(offerId) {
    if (!navigator.geolocation) return showToast('⚠️ GPS غير متاح.');
    if (state.liveOfferId && state.liveOfferId !== offerId) stopLiveLocationBroadcast(true);
    state.liveOfferId = offerId;
    state.lastLivePushAt = 0;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      const res = await D.updateOfferLiveLocation(offerId, state.account.userId, latitude, longitude, true);
      if (res.ok) {
        state.offers = state.offers.map((o) => o.id === offerId ? { ...o, lat: latitude, lng: longitude, liveLocation: true } : o);
        D.lsSet(D.STORE_KEYS.offers, state.offers);
        renderAll();
        showToast('🟢 تم تفعيل «أنا هنا الآن».');
      }
    });
    state.liveWatchId = navigator.geolocation.watchPosition(async (pos) => {
      const now = Date.now();
      if (state.liveOfferId !== offerId || (now - state.lastLivePushAt) < 25000) return;
      state.lastLivePushAt = now;
      await D.updateOfferLiveLocation(offerId, state.account.userId, pos.coords.latitude, pos.coords.longitude, true);
    });
  }

  function bindEvents() {
    if ($('langSelect')) $('langSelect').addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'auto') {
        state.langMode = 'auto';
        state.lang = D.getCountryMeta(state.countryCode).lang || 'ar';
      } else {
        state.langMode = 'manual';
        state.lang = val;
      }
      geo.savePrefs();
      renderAll();
    });

    if ($('radiusSelect')) $('radiusSelect').addEventListener('change', async (e) => {
      state.radius = e.target.value;
      state.marketLimit = 15;
      geo.savePrefs();
      renderAll();
      if (D.isSupabaseConnected() && await D.syncFromSupabase(state, true)) renderAll();
    });

    if ($('geoBtn')) $('geoBtn').addEventListener('click', () => geo.detectUserLocationAuto(false));
    if ($('accDetectGpsBtn')) $('accDetectGpsBtn').addEventListener('click', () => geo.detectUserLocationAuto(false));

    if ($('marketShowAllBtn')) $('marketShowAllBtn').addEventListener('click', () => {
      state.marketCat = 'all'; state.showMarketCatGrid = false; state.showFavsOnly = false; state.showFavsPanel = false; state.marketLimit = 15;
      renderAll();
    });
    if ($('marketToggleCatsBtn')) $('marketToggleCatsBtn').addEventListener('click', () => {
      state.showMarketCatGrid = !state.showMarketCatGrid; state.showFavsPanel = false; market.renderMarket();
    });
    if ($('marketFavsBtn')) $('marketFavsBtn').addEventListener('click', () => {
      state.showFavsOnly = !state.showFavsOnly; state.showFavsPanel = state.showFavsOnly; state.showMarketCatGrid = false; state.marketCat = 'all';
      market.renderMarket();
    });
    if ($('closeFavPanelBtn')) $('closeFavPanelBtn').addEventListener('click', () => { state.showFavsPanel = false; market.renderMarket(); });
    if ($('marketFiltersToggleBtn')) $('marketFiltersToggleBtn').addEventListener('click', () => { state.showMarketFilters = !state.showMarketFilters; market.renderMarket(); });
    if ($('marketSortSelect')) $('marketSortSelect').addEventListener('change', (e) => { state.marketSort = e.target.value; market.renderMarket(); });
    if ($('filterMinPrice')) $('filterMinPrice').addEventListener('input', (e) => { state.minPrice = e.target.value; market.renderMarket(); });
    if ($('filterMaxPrice')) $('filterMaxPrice').addEventListener('input', (e) => { state.maxPrice = e.target.value; market.renderMarket(); });
    if ($('clearMarketFiltersBtn')) $('clearMarketFiltersBtn').addEventListener('click', () => {
      state.marketSort = 'nearest'; state.minPrice = ''; state.maxPrice = '';
      if ($('marketSortSelect')) $('marketSortSelect').value = 'nearest';
      if ($('filterMinPrice')) $('filterMinPrice').value = '';
      if ($('filterMaxPrice')) $('filterMaxPrice').value = '';
      market.renderMarket();
    });
    if ($('marketClearCatBtn')) $('marketClearCatBtn').addEventListener('click', () => { state.marketCat = 'all'; renderAll(); });
    if ($('marketSearch')) $('marketSearch').addEventListener('input', (e) => { state.marketSearch = e.target.value || ''; state.marketLimit = 15; market.renderMarket(); });

    if ($('openOfferModalBtn')) $('openOfferModalBtn').addEventListener('click', () => openModal('offerModal'));
    if ($('dashAddOfferBtn')) $('dashAddOfferBtn').addEventListener('click', () => openModal('offerModal'));
    if ($('openTermsBtn')) $('openTermsBtn').addEventListener('click', () => openModal('termsModal'));
    if ($('openInstallModalBtn')) $('openInstallModalBtn').addEventListener('click', () => openModal('installAppModal'));
    if ($('openDeleteAccModalBtn')) $('openDeleteAccModalBtn').addEventListener('click', () => openModal('deleteAccountModal'));

    if ($('copyAppLinkBtn')) $('copyAppLinkBtn').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(window.location.href); showToast('📋 تم نسخ رابط التطبيق.'); } catch (_) {}
    });

    if ($('ofPhotoInput')) $('ofPhotoInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const res = await D.compressImageFile(file, 680, 55000);
        state.pendingOfferPhoto = res;
        if ($('ofPhotoPreview')) { $('ofPhotoPreview').src = res.dataUrl; $('ofPhotoPreview').classList.remove('hidden'); }
        if ($('ofPhotoStatus')) $('ofPhotoStatus').textContent = `✓ الصورة جاهزة (${res.sizeKb} KB)`;
      } catch (_) {}
    });

    if ($('ofGpsBtn')) $('ofGpsBtn').addEventListener('click', () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        state.offerCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if ($('ofGpsStatus')) $('ofGpsStatus').textContent = `✓ (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`;
      });
    });

    if ($('offerForm')) $('offerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!acct.requireActiveAccount()) return;
      const rawPh = ($('ofPhone') && $('ofPhone').value) || state.account.phone;
      if (!D.isValidGlobalPhone(rawPh)) return showToast('⚠️ يرجى إدخال رقم هاتف صحيح.');
      const title = (($('ofTitle') && $('ofTitle').value) || '').trim();
      const desc = (($('ofDesc') && $('ofDesc').value) || '').trim();
      const price = Number(($('ofPrice') && $('ofPrice').value) || 0);
      if (!Number.isFinite(price) || price <= 0) return showToast('⚠️ أدخل سعراً صحيحاً.');
      const mod = D.checkContentModeration(`${title} ${desc}`);
      if (!mod.ok) return showToast(mod.reason);

      const durHrs = Math.min(24, Math.max(1, Number(($('ofDurationHours') && $('ofDurationHours').value) || 24)));
      const refPt = state.offerCoords || geo.getReferencePoint();
      let imageUrl = '';
      if (state.pendingOfferPhoto) {
        const up = await D.uploadOfferImage(state.pendingOfferPhoto.blob, state.account.userId, 'of');
        if (up.ok) imageUrl = up.url;
      }
      const newOf = {
        id: 'of-' + Date.now(),
        title,
        cat: ($('ofCat') && $('ofCat').value) || 'produce',
        price,
        prevPrice: null,
        currency: state.currency,
        dialCode: state.dialCode,
        countryCode: state.countryCode,
        gov: state.gov || D.getCountryMeta(state.countryCode).ar,
        phone: D.formatIntlPhoneForCall(rawPh, state.dialCode),
        seller: (($('ofSeller') && $('ofSeller').value) || '').trim(),
        desc,
        imageUrl,
        status: 'active',
        userId: state.account.userId || '',
        lat: refPt.lat,
        lng: refPt.lng,
        liveLocation: false,
        createdAt: Date.now(),
        expiresAt: Date.now() + durHrs * (C.HR || 3600000)
      };
      const res = await D.pushOffer(newOf);
      if (!res.ok) return showToast('⚠️ تعذر النشر: ' + (res.error || 'حاول مجدداً'));
      newOf.id = res.id || newOf.id;
      state.offers.unshift(newOf);
      D.lsSet(D.STORE_KEYS.offers, state.offers);
      e.target.reset();
      state.pendingOfferPhoto = null;
      closeModal('offerModal');
      renderAll();
      showToast('✓ تم نشر العرض بنجاح.');
    });

    if ($('googleSignInBtn')) $('googleSignInBtn').addEventListener('click', async () => {
      try { await D.signInWithGoogle(); } catch (err) { showToast('⚠️ ' + ((err && err.message) || 'خطأ في الدخول')); }
    });

    if ($('phoneActivationForm')) $('phoneActivationForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawPh = ($('accPhone') && $('accPhone').value) || '';
      if (!D.isValidGlobalPhone(rawPh)) return showToast('⚠️ أدخل رقم هاتف صحيح.');
      const name = (($('accName') && $('accName').value) || '').trim();
      if (!name) return showToast('⚠️ أدخل الاسم أو اسم النشاط.');
      const now = Date.now();
      const acc = {
        userId: (state.authUser && state.authUser.id) || '',
        email: (state.authUser && state.authUser.email) || '',
        name,
        role: ($('accRole') && $('accRole').value) || 'mobile_vendor',
        phone: D.formatIntlPhoneForCall(rawPh, state.dialCode),
        dialCode: state.dialCode,
        countryCode: state.countryCode,
        currency: state.currency,
        gov: state.gov || D.getCountryMeta(state.countryCode).ar,
        createdAt: now,
        trialEndsAt: now + 60 * 86400000,
        verified: true
      };
      const saved = await D.saveCloudAccount(acc);
      if (!saved.ok) return showToast('⚠️ تعذر حفظ الحساب: ' + (saved.error || 'حاول مجدداً'));
      state.account = acc;
      D.lsSet(D.STORE_KEYS.account, acc);
      acct.renderAccount();
      showToast('🎉 تم تفعيل حسابك على وسيطك.');
    });

    const signOutHandler = async () => {
      stopLiveLocationBroadcast(true);
      await D.signOutGoogle();
      state.authUser = null;
      state.account = null;
      renderAll();
    };
    if ($('logoutBtn')) $('logoutBtn').addEventListener('click', signOutHandler);
    if ($('switchAccountBtn')) $('switchAccountBtn').addEventListener('click', signOutHandler);
    if ($('cancelGoogleStepBtn')) $('cancelGoogleStepBtn').addEventListener('click', signOutHandler);

    if ($('confirmDeleteAccBtn')) $('confirmDeleteAccBtn').addEventListener('click', async () => {
      stopLiveLocationBroadcast(true);
      const uid = (state.account && state.account.userId) || (state.authUser && state.authUser.id) || '';
      await D.deleteUserAccountAndData(uid);
      state.authUser = null;
      state.account = null;
      closeModal('deleteAccountModal');
      renderAll();
    });

    if ($('quickPriceForm')) $('quickPriceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.quickPriceTarget || !acct.isAccountActive()) return;
      const newPrice = Number(($('quickNewPrice') && $('quickNewPrice').value) || 0);
      if (!Number.isFinite(newPrice) || newPrice <= 0) return;
      const o = state.quickPriceTarget;
      const res = await D.updateOfferPrice(o.id, state.account.userId, newPrice, Number(o.price));
      if (res.ok) {
        state.offers = state.offers.map((x) => x.id === o.id ? { ...x, price: newPrice, prevPrice: res.prevPrice } : x);
        D.lsSet(D.STORE_KEYS.offers, state.offers);
        closeModal('quickPriceModal');
        renderAll();
      }
    });

    if ($('reportForm')) $('reportForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.reportTarget) return;
      await D.submitReport(state.reportTarget.type, state.reportTarget.id, ($('reportReason') && $('reportReason').value) || '', state.account && state.account.userId);
      closeModal('reportModal');
      showToast('🚩 تم إرسال البلاغ.');
    });

    if ($('shareFbBtn')) $('shareFbBtn').addEventListener('click', () => {
      if (!state.shareTarget) return;
      const { url, text } = acct.buildShareText(state.shareTarget);
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`, '_blank', 'noopener');
      closeModal('shareModal');
    });
    if ($('shareWaBtn')) $('shareWaBtn').addEventListener('click', () => {
      if (!state.shareTarget) return;
      const { text } = acct.buildShareText(state.shareTarget);
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      closeModal('shareModal');
    });
    if ($('shareCopyBtn')) $('shareCopyBtn').addEventListener('click', async () => {
      if (!state.shareTarget) return;
      const { text } = acct.buildShareText(state.shareTarget);
      try { await navigator.clipboard.writeText(text); showToast('📋 تم النسخ.'); } catch (_) {}
      closeModal('shareModal');
    });

    document.addEventListener('click', async (e) => {
      const navBtn = e.target.closest('[data-tab]');
      if (navBtn) return switchTab(navBtn.dataset.tab);

      const favToggle = e.target.closest('[data-toggle-fav-cat]');
      if (favToggle) {
        const cid = favToggle.dataset.toggleFavCat;
        state.favCats = state.favCats.includes(cid) ? state.favCats.filter((x) => x !== cid) : [...state.favCats, cid];
        D.lsSet(D.STORE_KEYS.favCats, state.favCats);
        market.renderMarket();
        return;
      }

      const mCat = e.target.closest('[data-market-cat]');
      if (mCat) {
        state.marketCat = mCat.dataset.marketCat;
        state.showMarketCatGrid = false;
        state.showFavsOnly = false;
        state.showFavsPanel = false;
        market.renderMarket();
        return;
      }

      if (e.target.closest('[data-load-more-market]')) { state.marketLimit += 15; market.renderMarket(); return; }
      if (e.target.closest('[data-expand-radius]')) {
        state.radius = '100';
        if ($('radiusSelect')) $('radiusSelect').value = '100';
        geo.savePrefs();
        renderAll();
        if (D.isSupabaseConnected() && await D.syncFromSupabase(state, true)) renderAll();
        return;
      }

      const focusBtn = e.target.closest('[data-focus-map]');
      if (focusBtn) return switchTab('map');

      const liveBtn = e.target.closest('[data-live-loc-offer]');
      if (liveBtn) {
        const id = liveBtn.dataset.liveLocOffer;
        if (state.liveOfferId === id) stopLiveLocationBroadcast();
        else startLiveLocationBroadcast(id);
        return;
      }

      const editPriceBtn = e.target.closest('[data-edit-price-offer]');
      if (editPriceBtn) {
        const o = state.offers.find((x) => x.id === editPriceBtn.dataset.editPriceOffer);
        if (!o) return;
        state.quickPriceTarget = o;
        if ($('quickPriceTitle')) $('quickPriceTitle').textContent = o.title;
        if ($('quickCurrentPrice')) $('quickCurrentPrice').textContent = `${o.price} ${market.getOfferMeta(o).currency}`;
        if ($('quickNewPrice')) $('quickNewPrice').value = String(o.price);
        openModal('quickPriceModal');
        return;
      }

      const soldBtn = e.target.closest('[data-mark-sold]');
      if (soldBtn) {
        const id = soldBtn.dataset.markSold;
        if (state.liveOfferId === id) stopLiveLocationBroadcast(true);
        const res = await D.markOfferSold(id, state.account && state.account.userId);
        if (res.ok) {
          state.offers = state.offers.map((o) => o.id === id ? { ...o, status: 'sold', liveLocation: false } : o);
          D.lsSet(D.STORE_KEYS.offers, state.offers);
          renderAll();
        }
        return;
      }

      const shareBtn = e.target.closest('[data-share-offer]');
      if (shareBtn) {
        const o = state.offers.find((x) => x.id === shareBtn.dataset.shareOffer);
        if (!o) return;
        state.shareTarget = o;
        if ($('shareOfferTitle')) $('shareOfferTitle').textContent = `${o.title} — ${o.price} ${market.getOfferMeta(o).currency}`;
        openModal('shareModal');
        return;
      }

      const repBtn = e.target.closest('[data-report-offer]');
      if (repBtn) {
        const o = state.offers.find((x) => x.id === repBtn.dataset.reportOffer);
        if (!o) return;
        state.reportTarget = { type: 'offer', id: o.id, title: o.title };
        if ($('reportTargetTitle')) $('reportTargetTitle').textContent = o.title;
        openModal('reportModal');
        return;
      }

      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) closeModal(closeBtn.dataset.closeModal);
    });
  }

  async function init() {
    bindEvents();
    renderAll();
    geo.detectUserLocationAuto(true);
    if (D.isSupabaseConnected()) {
      if ($('syncBadge')) $('syncBadge').textContent = '🟢 متصل بـ Supabase';
      const [authUser, synced] = await Promise.all([D.getAuthUser(), D.syncFromSupabase(state, true)]);
      if (authUser) {
        state.authUser = authUser;
        const cloudAcc = await D.fetchCloudAccount(authUser.id);
        if (cloudAcc && cloudAcc.verified) {
          state.account = cloudAcc;
          D.lsSet(D.STORE_KEYS.account, cloudAcc);
        }
      }
      if (synced || authUser) renderAll();
    }
  }

  init();
})();