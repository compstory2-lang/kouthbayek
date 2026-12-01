// وسيطك — وحدة تحديد الموقع واللغة والرمز الدولي والعملة (geo.js)
(() => {
  'use strict';

  const C = window.KB_CONFIG || {};
  const D = window.KB_DATA || {};
  const $ = (id) => document.getElementById(id);

  function createGeoModule(state, callbacks) {
    function getReferencePoint() {
      if (state.userCoords) return state.userCoords;
      if (state.gov) {
        const g = D.getGovObj(state.gov);
        if (g) return { lat: g.lat, lng: g.lng };
      }
      return { lat: 33.8815, lng: 10.0982 };
    }

    function distanceOf(item) {
      if (!item || !Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lng))) return 99999;
      const ref = getReferencePoint();
      return D.haversineKm(ref.lat, ref.lng, Number(item.lat), Number(item.lng));
    }

    function matchesGeo(item) {
      const maxKm = Number(state.radius) || 15;
      if (Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)) && !(Number(item.lat) === 0 && Number(item.lng) === 0)) {
        return distanceOf(item) <= maxKm;
      }
      if (state.gov && item.gov) return item.gov === state.gov;
      return false;
    }

    function getDistBadge(item) {
      if (!item || !Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lng))) return '';
      const km = distanceOf(item);
      return km < 1 ? D.t('lessThan1Km', state.lang) : `${km.toFixed(1)} ${D.t('kmUnit', state.lang)}`;
    }

    function getGoogleMapsDirUrl(item) {
      if (!item) return '';
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
        return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lat + ',' + lng)}`;
      }
      if (item.gov) {
        const g = D.getGovObj(item.gov);
        if (g && Number.isFinite(Number(g.lat)) && Number.isFinite(Number(g.lng))) {
          return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(g.lat + ',' + g.lng)}`;
        }
      }
      return '';
    }

    function applyLanguage(langCode) {
      const lang = ['ar', 'fr', 'de', 'en'].includes(langCode) ? langCode : 'ar';
      state.lang = lang;
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      if ($('brandTitleTxt')) $('brandTitleTxt').textContent = D.t('appName', lang);
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const k = el.getAttribute('data-i18n');
        if (k) el.textContent = D.t(k, lang);
      });
      document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
        const k = el.getAttribute('data-i18n-ph');
        if (k) el.setAttribute('placeholder', D.t(k, lang));
      });
      if ($('langSelect')) $('langSelect').value = state.langMode || 'auto';
    }

    function updateLocationLabels() {
      const meta = D.getCountryMeta(state.countryCode);
      state.dialCode = meta.dial;
      state.currency = meta.currency;
      if (state.langMode === 'auto' && meta.lang) {
        applyLanguage(meta.lang);
      } else {
        applyLanguage(state.lang);
      }
      const lang = state.lang;
      const cName = D.getCountryName(meta, lang);
      const placePart = state.gov ? `${state.gov} (${cName})` : cName;
      const label = `📍 ${placePart}`;
      if ($('detectedPlaceBtnTxt')) $('detectedPlaceBtnTxt').textContent = state.userCoords ? `${label} • GPS` : label;
      if ($('headerRegionBadge')) $('headerRegionBadge').textContent = `${cName} • ${meta.currency}`;
      if ($('detectedCoordsHint')) {
        $('detectedCoordsHint').textContent = state.userCoords
          ? `✓ ${placePart} • ${D.t('dialWord', lang)} ${meta.dial} • ${D.t('curWord', lang)} ${meta.currency}`
          : D.t('autoDetectHint', lang, { dial: meta.dial, cur: meta.currency });
      }
      if ($('accAutoLocTxt')) {
        $('accAutoLocTxt').textContent = state.userCoords
          ? `✓ ${placePart} (${meta.dial} • ${meta.currency})`
          : `${D.t('updateLocBtn', lang)} (${meta.dial} • ${meta.currency})`;
      }
      if ($('accDialBadge')) $('accDialBadge').textContent = meta.dial;
      if ($('ofDialBadge')) $('ofDialBadge').textContent = meta.dial;
      if ($('ofCurrencyLbl')) $('ofCurrencyLbl').textContent = meta.currency;
      document.querySelectorAll('.js-cur-lbl').forEach((el) => { el.textContent = meta.currency; });
      if ($('locStatusTxt')) $('locStatusTxt').textContent = state.gov ? `الموقع: ${state.gov}` : 'الموقع: تلقائي';
    }

    async function resolvePlaceFromCoords(lat, lng) {
      try {
        const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=${encodeURIComponent(state.lang || 'ar')}`);
        if (resp && resp.ok) {
          const data = await resp.json();
          const addr = data && data.address ? data.address : {};
          const cc = String(addr.country_code || '').toUpperCase();
          const place = addr.city || addr.town || addr.village || addr.county || addr.state || '';
          const cleanPlace = place ? String(place).replace(/^ولاية\s+/u, '').trim() : '';
          if (cc || cleanPlace) return { place: cleanPlace, countryCode: cc || state.countryCode || 'TN' };
        }
      } catch (_) {}
      const nearest = D.detectNearestGov ? D.detectNearestGov(lat, lng) : null;
      return { place: (nearest && nearest.ar) || '', countryCode: state.countryCode || 'TN' };
    }

    function savePrefs() {
      D.lsSet(D.STORE_KEYS.prefs, {
        gov: state.gov,
        countryCode: state.countryCode,
        dialCode: state.dialCode,
        currency: state.currency,
        langMode: state.langMode,
        lang: state.lang,
        radius: state.radius
      });
    }

    function detectUserLocationAuto(silent = false) {
      if (!navigator.geolocation) {
        updateLocationLabels();
        return;
      }
      if (!silent && callbacks.showToast) callbacks.showToast('📡 جاري اكتشاف موقعك وبلدك والرمز الدولي...');
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          state.userCoords = { lat: latitude, lng: longitude };
          state.offerCoords = { lat: latitude, lng: longitude };
          const info = await resolvePlaceFromCoords(latitude, longitude);
          if (info && info.place) state.gov = info.place;
          if (info && info.countryCode) {
            state.countryCode = info.countryCode;
            const meta = D.getCountryMeta(state.countryCode);
            state.dialCode = meta.dial;
            state.currency = meta.currency;
            if (state.langMode === 'auto' && meta.lang) state.lang = meta.lang;
          }
          savePrefs();
          updateLocationLabels();
          if (callbacks.onLocationUpdated) callbacks.onLocationUpdated();
          if (!silent && callbacks.showToast) {
            callbacks.showToast(`✓ ${state.gov || ''} (${state.dialCode} • ${state.currency})`);
          }
          if (D.isSupabaseConnected() && await D.syncFromSupabase(state, true) && callbacks.onLocationUpdated) {
            callbacks.onLocationUpdated();
          }
        },
        () => {
          updateLocationLabels();
          if (!silent && callbacks.showToast) callbacks.showToast('⚠️ تعذر قراءة GPS؛ تأكد من تفعيل الموقع.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }

    return {
      getReferencePoint,
      distanceOf,
      matchesGeo,
      getDistBadge,
      getGoogleMapsDirUrl,
      applyLanguage,
      updateLocationLabels,
      savePrefs,
      detectUserLocationAuto
    };
  }

  window.KB_GEO = { createGeoModule };
})();