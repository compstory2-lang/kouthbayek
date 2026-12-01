// وسيطك — وحدة الحساب والنشر والمشاركة والبلاغات (account.js)
(() => {
  'use strict';

  const C = window.KB_CONFIG || {};
  const D = window.KB_DATA || {};
  const $ = (id) => document.getElementById(id);

  function createAccountModule(state, geo, market, callbacks) {
    function isAccountActive() {
      return Boolean(state.account && state.account.verified && D.isValidGlobalPhone(state.account.phone));
    }

    function requireActiveAccount(reasonMsg) {
      if (isAccountActive()) return true;
      if (callbacks.showToast) callbacks.showToast(reasonMsg || '⚠️ سجّل دخولك عبر Google وأكمل رقم هاتفك أولاً.');
      if (callbacks.switchTab) callbacks.switchTab('account');
      return false;
    }

    function renderAccount() {
      const authBox = $('accountGoogleBox');
      const phoneBox = $('accountPhoneStepBox');
      const dashBox = $('accountDashBox');
      if (!authBox || !phoneBox || !dashBox) return;

      if (isAccountActive()) {
        authBox.classList.add('hidden');
        phoneBox.classList.add('hidden');
        dashBox.classList.remove('hidden');

        const acc = state.account;
        const roleLbl = acc.role === 'mobile_vendor' ? '🚚 متجول' : (acc.role === 'weekly_stall' ? '🎪 سوق أسبوعي' : '🛒 صاحب نصبة / محل');
        if ($('dashName')) $('dashName').textContent = acc.name;
        if ($('dashMeta')) $('dashMeta').textContent = `${roleLbl} • ${D.formatIntlPhoneForCall(acc.phone, acc.dialCode || state.dialCode)} • ${acc.gov}`;
        if ($('dashEmail')) $('dashEmail').textContent = acc.email ? `📧 ${acc.email}` : '';

        const myOffers = state.offers.filter((o) => market.isOfferOwner(o) && o.status === 'active');
        if ($('myPostsList')) {
          $('myPostsList').innerHTML = myOffers.length
            ? myOffers.map((o) => `
              <div class="rounded-xl bg-[#F8FAF9] border border-[#E4EAE8] px-3 py-2 text-[#132A23] space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate font-black">🧺 ${D.escHtml(o.title)} (${D.escHtml(o.price)} ${D.escHtml(market.getOfferMeta(o).currency)})</span>
                  <span class="shrink-0 text-[10px] font-bold text-amber-800">${D.escHtml(D.formatRemaining(o.expiresAt))}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1">
                  <button type="button" data-live-loc-offer="${D.escHtml(o.id)}" class="rounded-lg ${state.liveOfferId === o.id ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-900'} px-2 py-1 text-[10px] font-extrabold">${state.liveOfferId === o.id ? '⏹️ إيقاف البث' : '📍 أنا هنا الآن'}</button>
                  <button type="button" data-edit-price-offer="${D.escHtml(o.id)}" class="rounded-lg bg-blue-100 text-blue-900 px-2 py-1 text-[10px] font-extrabold">🏷️ تعديل السعر</button>
                  <button type="button" data-mark-sold="${D.escHtml(o.id)}" class="rounded-lg bg-amber-100 text-amber-950 px-2 py-1 text-[10px] font-extrabold">${D.escHtml(D.t('soldBtn', state.lang))}</button>
                </div>
              </div>
            `).join('')
            : '<p class="text-slate-400">لم تنشر بعد أي عروض بهذا الحساب.</p>';
        }
        return;
      }

      dashBox.classList.add('hidden');
      if (state.authUser) {
        authBox.classList.add('hidden');
        phoneBox.classList.remove('hidden');
        if ($('googleSignedEmail')) $('googleSignedEmail').textContent = state.authUser.email || '';
        if ($('accName') && !$('accName').value && state.authUser.user_metadata && state.authUser.user_metadata.full_name) {
          $('accName').value = state.authUser.user_metadata.full_name;
        }
      } else {
        authBox.classList.remove('hidden');
        phoneBox.classList.add('hidden');
      }
    }

    function buildShareText(item) {
      const base = window.location.origin + window.location.pathname;
      const url = `${base}?offer=${encodeURIComponent(item.id)}`;
      const meta = market.getOfferMeta(item);
      return {
        url,
        text: `🧺 ${item.title}\n💰 السعر: ${item.price} ${meta.currency} — 📍 ${item.gov}\n📞 ${D.formatIntlPhoneForCall(item.phone, meta.dialCode)}\n📲 افتح تطبيق وسيطك: ${url}`
      };
    }

    return { isAccountActive, requireActiveAccount, renderAccount, buildShareText };
  }

  window.KB_ACCOUNT = { createAccountModule };
})();