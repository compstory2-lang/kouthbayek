// وسيطك — وحدة السوق والفئات والعروض بأسلوب Material Design 3 عالي التباين (market.js)
(() => {
  'use strict';

  const C = window.KB_CONFIG || {};
  const D = window.KB_DATA || {};
  const $ = (id) => document.getElementById(id);

  function createMarketModule(state, geo, callbacks) {
    function getOfferMeta(o) {
      const fallbackMeta = D.getCountryMeta(state.countryCode);
      let cur = (o && o.currency) || '';
      let dial = (o && o.dialCode) || '';
      const descStr = String((o && o.desc) || '');
      const m = descStr.match(/\[([^\]•]+)\s*•\s*(\+\d+)\]\s*$/);
      if (m) {
        if (!cur) cur = m[1].trim();
        if (!dial) dial = m[2].trim();
      }
      return {
        currency: cur || fallbackMeta.currency,
        dialCode: dial || fallbackMeta.dial,
        cleanDesc: descStr.replace(/\s*\[[^\]•]+\s*•\s*\+\d+\]\s*$/, '').trim()
      };
    }

    function isOfferOwner(o) {
      if (!callbacks.isAccountActive || !callbacks.isAccountActive()) return false;
      return Boolean(o.userId && state.account && state.account.userId && o.userId === state.account.userId);
    }

    function getFilteredOffers() {
      const q = D.normalizeAr(state.marketSearch);
      const minP = state.minPrice !== '' ? Number(state.minPrice) : null;
      const maxP = state.maxPrice !== '' ? Number(state.maxPrice) : null;
      return state.offers.filter((o) => {
        if (o.status !== 'active') return false;
        if (o.expiresAt && o.expiresAt <= Date.now()) return false;
        if (!geo.matchesGeo(o)) return false;
        if (state.marketCat !== 'all' && o.cat !== state.marketCat) return false;
        if (state.showFavsOnly && state.favCats.length && !state.favCats.includes(o.cat)) return false;
        if (minP !== null && Number(o.price) < minP) return false;
        if (maxP !== null && Number(o.price) > maxP) return false;
        if (q) {
          const hay = D.normalizeAr(`${o.title} ${o.desc || ''} ${o.seller} ${o.gov} ${D.getMarketCatInfo(o.cat, state.lang).label}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      }).sort((a, b) => {
        if (state.showFavsOnly) {
          const fa = state.favCats.includes(a.cat) ? 0 : 1;
          const fb = state.favCats.includes(b.cat) ? 0 : 1;
          if (fa !== fb) return fa - fb;
        }
        if (state.marketSort === 'newest') return (b.createdAt - a.createdAt);
        if (state.marketSort === 'cheapest') return (Number(a.price) - Number(b.price));
        return geo.distanceOf(a) - geo.distanceOf(b) || (b.createdAt - a.createdAt);
      });
    }

    function renderFavCatsPanel() {
      if ($('favCatsCount')) $('favCatsCount').textContent = String(state.favCats.length);
      const btn = $('marketFavsBtn');
      if (btn) {
        btn.className = state.showFavsOnly
          ? 'min-h-[44px] rounded-full border-2 border-[#2C1600] bg-[#FFB951] px-3 py-2 text-xs font-black text-[#2C1600] shadow-sm'
          : 'min-h-[44px] rounded-full border-2 border-[#FFB951] bg-[#FFDCBE] px-3 py-2 text-xs font-black text-[#2C1600]';
      }
      if ($('favCatsPanel')) $('favCatsPanel').classList.toggle('hidden', !state.showFavsPanel);
      if ($('favCatsChips')) {
        $('favCatsChips').innerHTML = (C.MARKET_CATS || []).filter((c) => c.id !== 'all').map((c) => {
          const active = state.favCats.includes(c.id);
          const cls = active
            ? 'bg-[#006B58] text-white border-[#006B58]'
            : 'bg-white text-[#0D1D19] border-[#BFCAC6]';
          return `<button type="button" data-toggle-fav-cat="${D.escHtml(c.id)}" class="min-h-[40px] rounded-full border-2 px-3.5 py-1.5 text-xs font-black transition ${cls}">${active ? '⭐' : '+'} ${c.icon} ${D.escHtml(D.getMarketCatInfo(c.id, state.lang).label)}</button>`;
        }).join('');
      }
    }

    function renderCategoryGrid() {
      if (!$('marketCatBar')) return;
      const geoOffers = state.offers.filter((o) => o.status === 'active' && (!o.expiresAt || o.expiresAt > Date.now()) && geo.matchesGeo(o));
      $('marketCatBar').innerHTML = (C.MARKET_CATS || []).filter((c) => c.id !== 'all').map((c) => {
        const cnt = geoOffers.filter((o) => o.cat === c.id).length;
        const isSelected = state.marketCat === c.id;
        const isFav = state.favCats.includes(c.id);
        const tileCls = isSelected
          ? 'border-2 border-[#006B58] bg-[#C5F4E6]'
          : (cnt > 0 ? 'border-2 border-[#FFB951] bg-[#FFF8F0]' : 'border-2 border-[#BFCAC6] bg-white');
        const pillCls = cnt > 0 ? 'bg-[#FFDCBE] text-[#2C1600] border border-[#FFB951]' : 'bg-[#E9F0ED] text-[#384944]';
        return `
          <button type="button" data-market-cat="${D.escHtml(c.id)}" class="kb-cat-tile relative ${tileCls} p-4 text-center shadow-sm flex flex-col items-center justify-center gap-2">
            ${isFav ? '<span class="absolute top-2.5 left-3 text-sm">⭐</span>' : ''}
            <span class="text-3xl leading-none">${c.icon}</span>
            <span class="text-xs sm:text-sm font-black text-[#0D1D19] leading-snug">${D.escHtml(D.getMarketCatInfo(c.id, state.lang).label)}</span>
            <span class="rounded-full ${pillCls} px-3 py-0.5 text-[11px] font-black">${D.escHtml(D.t('offersToday', state.lang, { n: cnt }))}</span>
          </button>
        `;
      }).join('');
    }

    function renderMarket() {
      renderFavCatsPanel();
      renderCategoryGrid();
      const list = getFilteredOffers();
      const totalActive = state.offers.filter((o) => o.status === 'active' && (!o.expiresAt || o.expiresAt > Date.now()) && geo.matchesGeo(o)).length;
      if ($('statOffersCount')) $('statOffersCount').textContent = String(totalActive);
      const sortLbl = state.marketSort === 'newest' ? D.t('newest', state.lang) : (state.marketSort === 'cheapest' ? D.t('cheapest', state.lang) : D.t('nearestFirst', state.lang));
      if ($('marketResultCount')) $('marketResultCount').textContent = `${list.length} ${D.t('offerUnit', state.lang)} • ${sortLbl}`;

      if ($('marketCatGridWrap')) $('marketCatGridWrap').classList.toggle('hidden', !state.showMarketCatGrid);
      if ($('marketFiltersBox')) $('marketFiltersBox').classList.toggle('hidden', !state.showMarketFilters);

      const activeChip = $('marketActiveCatChip');
      if (activeChip) {
        if (state.marketCat !== 'all') {
          const ci = D.getMarketCatInfo(state.marketCat, state.lang);
          if ($('marketActiveCatLbl')) $('marketActiveCatLbl').textContent = `${ci.icon} ${ci.label}`;
          activeChip.classList.remove('hidden');
        } else {
          activeChip.classList.add('hidden');
        }
      }

      const box = $('marketList');
      if (!box) return;
      if (!list.length) {
        box.innerHTML = `
          <div class="m3-card p-6 text-center space-y-3">
            <div class="text-4xl">🧺</div>
            <p class="text-sm font-black text-[#0D1D19]">${D.escHtml(D.t('emptyOffers', state.lang, { km: state.radius }))}</p>
            <button type="button" data-expand-radius="100" class="m3-btn-tonal w-full px-4 py-3 text-xs sm:text-sm">${D.escHtml(D.t('expand100Btn', state.lang))}</button>
          </div>
        `;
        return;
      }

      const visibleList = list.slice(0, state.marketLimit);
      const cardsHtml = visibleList.map((o, idx) => {
        const cat = D.getMarketCatInfo(o.cat, state.lang);
        const oMeta = getOfferMeta(o);
        const callPh = D.formatIntlPhoneForCall(o.phone, oMeta.dialCode);
        const waPh = D.formatIntlPhoneForWa(o.phone, oMeta.dialCode);
        const dist = geo.getDistBadge(o);
        const owner = isOfferOwner(o);
        const isClosest = idx === 0 && state.marketSort === 'nearest';
        const hasDiscount = Number.isFinite(o.prevPrice) && o.prevPrice > Number(o.price);
        const isBroadcasting = state.liveOfferId === o.id || Boolean(o.liveLocation);
        const cardBorder = isClosest ? 'border-2 border-[#FFB951] shadow-md' : 'border-2 border-[#BFCAC6] shadow-sm';
        const topBadge = isClosest
          ? `<span class="inline-flex items-center gap-1 rounded-full bg-[#FFDCBE] border border-[#FFB951] px-3 py-1 text-xs font-black text-[#2C1600]">${D.escHtml(D.t('closestBadge', state.lang))}</span>`
          : `<span class="inline-flex items-center gap-1 rounded-full bg-[#E9F0ED] border border-[#BFCAC6] px-3 py-1 text-xs font-black text-[#0D1D19]">${cat.icon} ${D.escHtml(cat.label)}</span>`;
        const imgBlock = o.imageUrl
          ? `<div class="overflow-hidden rounded-2xl border-2 border-[#BFCAC6] bg-[#E9F0ED]"><img src="${D.escHtml(o.imageUrl)}" alt="${D.escHtml(o.title)}" loading="lazy" decoding="async" class="h-56 w-full object-cover" /></div>`
          : `<div class="flex h-36 w-full flex-col items-center justify-center rounded-2xl border-2 border-[#BFCAC6] bg-gradient-to-br from-[#C5F4E6] via-[#F4F8F6] to-[#FFDCBE]/60 text-center px-4">
               <div class="text-4xl">${cat.icon}</div>
               <div class="mt-1.5 text-xs font-black text-[#00201A]">${D.escHtml(cat.label)} • ${D.escHtml(o.gov)}</div>
             </div>`;
        const mapsDirUrl = geo.getGoogleMapsDirUrl(o);
        return `
          <article id="offer-card-${D.escHtml(o.id)}" class="rounded-[28px] ${state.sharedOfferId === o.id ? 'border-2 border-[#006B58] ring-4 ring-[#A6EDD8] shadow-lg' : cardBorder} bg-white p-4 space-y-3.5 transition">
            <div class="flex items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                ${topBadge}
                ${hasDiscount ? `<span class="inline-flex items-center gap-0.5 rounded-full bg-rose-700 px-3 py-1 text-[11px] font-black text-white shadow-sm">${D.escHtml(D.t('discountBadge', state.lang))}</span>` : ''}
                ${isBroadcasting ? `<span class="inline-flex items-center gap-1 rounded-full bg-[#C5F4E6] border border-[#006B58] px-3 py-1 text-[11px] font-black text-[#00201A]">${D.escHtml(D.t('liveHereBadge', state.lang))}</span>` : ''}
              </div>
              ${dist ? `<span class="shrink-0 rounded-full bg-[#C5F4E6] border border-[#006B58] px-3 py-1 text-xs font-black text-[#00201A]">📍 ${D.escHtml(dist)}</span>` : ''}
            </div>

            <div class="space-y-1">
              <h3 class="text-base sm:text-lg font-black text-[#0D1D19] leading-snug">${D.escHtml(o.title)}</h3>
              <div class="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-[#384944]">
                <span class="text-[#0D1D19]">${D.escHtml(o.seller)}</span>
                <span class="inline-flex items-center gap-0.5 rounded-full bg-[#C5F4E6] px-2 py-0.5 text-[10px] font-black text-[#00201A]">✓ Google</span>
                <span>• ${D.escHtml(o.gov)}</span>
                <span class="text-[#8A5100]">• ⏱️ ${D.escHtml(D.formatRemaining(o.expiresAt))}</span>
              </div>
            </div>

            ${imgBlock}

            <!-- M3 Tonal High-Contrast Price Container -->
            <div class="rounded-2xl border-2 ${hasDiscount ? 'border-rose-400 bg-rose-50' : 'border-[#8AD8C2] bg-[#E9F7F3]'} px-4 py-3 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs sm:text-sm font-black text-[#0D1D19]">${D.escHtml(D.t('priceLabel', state.lang))}</span>
                <div class="flex items-center gap-2">
                  ${hasDiscount ? `<span class="text-xs font-extrabold text-slate-500 line-through">${D.escHtml(o.prevPrice)} ${D.escHtml(oMeta.currency)}</span>` : ''}
                  <span class="text-lg sm:text-xl font-black ${hasDiscount ? 'text-rose-800' : 'text-[#004D3F]'}">${D.escHtml(o.price)} ${D.escHtml(oMeta.currency)}</span>
                </div>
              </div>
              ${oMeta.cleanDesc ? `<p class="text-xs sm:text-sm font-bold text-[#0D1D19] leading-relaxed pt-1.5 border-t border-[#BFCAC6]">${D.escHtml(oMeta.cleanDesc)}</p>` : ''}
            </div>

            <!-- M3 Wide High-Contrast Action Buttons (2x2 Grid, 48px Height) -->
            <div class="grid grid-cols-2 gap-2 pt-0.5">
              ${callPh ? `<a href="tel:${D.escHtml(callPh)}" class="min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[#006B58] hover:bg-[#005445] py-2.5 px-3 text-xs sm:text-sm font-black text-white shadow-sm transition"><span>📞</span><span>${D.escHtml(D.t('callBtn', state.lang))}</span></a>` : '<span></span>'}
              ${waPh ? `<a href="https://wa.me/${D.escHtml(waPh)}?text=${encodeURIComponent('مرحباً، بخصوص عرضك على وسيطك: ' + o.title)}" target="_blank" rel="noopener" class="min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[#128C7E] hover:bg-[#0E7267] py-2.5 px-3 text-xs sm:text-sm font-black text-white shadow-sm transition"><span>💬</span><span>${D.escHtml(D.t('waBtn', state.lang))}</span></a>` : '<span></span>'}
              <button type="button" data-focus-map="market:${D.escHtml(o.id)}" class="min-h-[46px] flex items-center justify-center gap-2 rounded-full border-2 border-[#006B58] bg-[#C5F4E6] hover:bg-[#B0ECD9] py-2 px-3 text-xs sm:text-sm font-black text-[#00201A] transition"><span>🗺️</span><span>${D.escHtml(D.t('mapBtn', state.lang))}</span></button>
              ${mapsDirUrl ? `<a href="${D.escHtml(mapsDirUrl)}" target="_blank" rel="noopener" class="min-h-[46px] flex items-center justify-center gap-2 rounded-full border-2 border-[#BFCAC6] bg-[#F4F8F6] hover:bg-[#E9F0ED] py-2 px-3 text-xs sm:text-sm font-black text-[#0D1D19] transition"><span>🧭</span><span>${D.escHtml(D.t('gmapsBtn', state.lang))}</span></a>` : '<span></span>'}
            </div>

            <!-- Secondary Utility Row -->
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t-2 border-[#E9F0ED] text-xs font-black">
              <div class="flex items-center gap-2">
                <button type="button" data-share-offer="${D.escHtml(o.id)}" class="min-h-[40px] rounded-full border-2 border-[#BFCAC6] bg-white hover:bg-[#F4F8F6] px-3.5 py-1.5 text-[#0D1D19] transition">📤 ${D.escHtml(D.t('shareBtn', state.lang))}</button>
                <button type="button" data-report-offer="${D.escHtml(o.id)}" class="min-h-[40px] rounded-full border-2 border-rose-300 bg-rose-50 hover:bg-rose-100 px-3.5 py-1.5 text-rose-900 transition">🚩 ${D.escHtml(D.t('reportBtn', state.lang))}</button>
              </div>
              ${owner ? `
                <div class="flex flex-wrap items-center gap-1.5 w-full sm:w-auto pt-1 sm:pt-0">
                  <button type="button" data-live-loc-offer="${D.escHtml(o.id)}" class="min-h-[40px] flex-1 sm:flex-initial rounded-full ${state.liveOfferId === o.id ? 'bg-rose-700 text-white' : 'bg-[#C5F4E6] text-[#00201A] border-2 border-[#006B58]'} px-3 py-1.5 transition">${state.liveOfferId === o.id ? '⏹️ إيقاف البث' : '📍 أنا هنا الآن'}</button>
                  <button type="button" data-edit-price-offer="${D.escHtml(o.id)}" class="min-h-[40px] flex-1 sm:flex-initial rounded-full bg-blue-50 border-2 border-blue-300 px-3 py-1.5 text-blue-950 transition">🏷️ السعر</button>
                  <button type="button" data-mark-sold="${D.escHtml(o.id)}" class="min-h-[40px] flex-1 sm:flex-initial rounded-full bg-[#FFDCBE] border-2 border-[#FFB951] px-3 py-1.5 text-[#2C1600] transition">${D.escHtml(D.t('soldBtn', state.lang))}</button>
                </div>
              ` : ''}
            </div>
          </article>
        `;
      }).join('');

      const moreBtn = list.length > state.marketLimit
        ? `<button type="button" data-load-more-market="1" class="m3-btn-tonal w-full py-3.5 text-sm">⬇️ عرض المزيد (${list.length - state.marketLimit} عرض متبقٍ)</button>`
        : '';
      box.innerHTML = cardsHtml + moreBtn;
    }

    function populateOfferCategories() {
      if (!$('ofCat')) return;
      $('ofCat').innerHTML = (C.MARKET_CATS || []).filter((c) => c.id !== 'all')
        .map((c) => `<option value="${D.escHtml(c.id)}">${c.icon} ${D.escHtml(D.getMarketCatInfo(c.id, state.lang).label)}</option>`).join('');
    }

    return { getOfferMeta, isOfferOwner, getFilteredOffers, renderMarket, populateOfferCategories };
  }

  window.KB_MARKET = { createMarketModule };
})();