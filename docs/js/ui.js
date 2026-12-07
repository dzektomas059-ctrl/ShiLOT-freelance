import { sb, SUPABASE_URL, REF_CONFIG, PLATFORM_COMMISSION } from './config.min.js?v=38'
import { $, $$, esc, fmtMoney, fmtDate, fmtDateTime, safeUrl, initials, colorFor, uid, plural, reviewsWord, ordersWord, debounce, shuffle, formatCountdown, getPluralForm, fmtAmount, toast, CATS, catName, CATEGORY_MAPPER, fallbackCounts, stripTagsToText, sanitiseRichText, notFound, emptyState, stars, skeletonCards, DEADLINE_OPTIONS, fmtBytes } from './utils.min.js?v=38'
import { App, fromProfile, fromJob, fromService, fromApplication, fromOrder, fromChat, fromMessage, fromReview, fromProposal, fromPortfolio, fromBookmark, fromComplaint, fromWithdrawal, fromTavernProject, fromTavernProposal, upsertById, removeById, ensureBucket, checkConnects, spendConnect, renderCountersUI, applyFallbackCounters, updateCategoryCounters, incrementQuestProgress, getQuests, showQuestsModal, showQuestsModal_impl, validateForm, applyFieldErrors, changeUserStatus, compressAndConvertImage, showCustomNotification, toggleVoiceRecord } from './api.min.js?v=38'
import { clearErrors, setErr } from './auth.min.js?v=38'
import { ChatController } from './chat-controller.min.js?v=38'

/* ---------- core UI ---------- */
export function aviStyle(user, size){
  if (!user) return '';
  const base = 'background-size:cover;background-position:center;';
  const av = safeUrl(user.avatar);
  if (av) return base + "background-image:url('" + esc(av) + "');";
  return base + 'background-color:' + colorFor(user.id||user.name) + ';';
}
export function aviHTML(user, cls){
  if (cls === undefined) cls = '';
  if (!user) return '<span class="avi-wrap ' + cls + '"><div class="avi ' + cls + '">?</div></span>';
  const online = App.isOnline(user) ? 'online' : '';
  const av = safeUrl(user.avatar);
  const inner = av
    ? '<img src="' + esc(av) + '" alt="' + esc(user.name) + '" loading="lazy" decoding="async" width="40" height="40" style="object-fit:cover">'
    : esc(initials(user.name));
  return '<span class="avi-wrap ' + cls + ' ' + online + '"><div class="avi ' + cls + '">' + inner + '</div></span>';
}

/* ---------- modal ---------- */
export function openModal(html, modalClass){
  const root = $('#modalRoot');
  root.innerHTML = '<div class="modal-bg open' + (modalClass ? ' ' + modalClass : '') + '"><div class="modal-wrap"><div class="modal' + (modalClass ? ' ' + modalClass : '') + '">' + html + '</div></div></div>';
  const bg = root.firstElementChild;
  bg.addEventListener('click', function(e) {
    if (e.target === bg || e.target.closest('.modal .close') || e.target.closest('[data-close]')) closeModal();
  });
  document.addEventListener('keydown', escClose);
  const modal = bg.querySelector('.modal');
  if (modal) trapFocus(modal);
  if (modal && window.matchMedia('(max-width: 900px)').matches) {
    enableSheetDragDismiss(modal);
  }
  setTimeout(function() { (modal?.querySelector('input,textarea,select,button,[tabindex]') || modal)?.focus(); }, 50);
  document.body.classList.add('modal-open');
  return bg;
}
window._openModal = openModal;
export function closeModal(){
  $('#modalRoot').innerHTML = '';
  document.removeEventListener('keydown', escClose);
  document.body.classList.remove('modal-open');
}
window._closeModal = closeModal;
function escClose(e){ if (e.key === 'Escape') closeModal(); }

var _lb = null;
export function openLightbox(images, startIndex, meta){
  if (!images || !images.length) return;
  images = images.map(function(u){ return safeUrl(u); }).filter(Boolean);
  if (!images.length) return;
  if (typeof startIndex !== 'number' || startIndex < 0 || startIndex >= images.length) startIndex = 0;
  var root = $('#lightboxRoot');
  var pUrl = meta?.projectUrl ? safeUrl(meta.projectUrl) : '';
  root.innerHTML = '<div class="lightbox-bg" role="dialog" aria-modal="true" aria-label="' + esc(meta?.title || 'Просмотр изображения') + '">' +
    '<button class="lightbox-close" data-lb="close" aria-label="Закрыть">×</button>' +
    (images.length > 1 ? '<span class="lightbox-counter" data-lb="counter">' + (startIndex+1) + ' / ' + images.length + '</span>' : '') +
    '<div class="lightbox-stage">' +
    '<button class="lightbox-nav prev" data-lb="prev" aria-label="Предыдущее"' + (images.length<2?' disabled':'') + '>‹</button>' +
    '<img class="lightbox-img" data-lb="img" src="' + esc(images[startIndex]) + '" alt="' + esc(meta?.title || '') + '">' +
    '<button class="lightbox-nav next" data-lb="next" aria-label="Следующее"' + (images.length<2?' disabled':'') + '>›</button>' +
    '</div>' +
    '<div class="lightbox-meta">' +
    (meta?.title ? '<h3 class="lb-title">' + esc(meta.title) + '</h3>' : '') +
    (meta?.description ? '<p class="lb-desc">' + esc(meta.description) + '</p>' : '') +
    (pUrl ? '<p style="margin-top:8px"><a href="' + esc(pUrl) + '" target="_blank" rel="noopener" style="color:var(--green)">🔗 Открыть проект</a></p>' : '') +
    (images.length > 1 ? '<div class="lightbox-thumbs">' + images.map(function(u, i) { return '<img src="' + esc(u) + '" data-lb-thumb="' + i + '" class="' + (i===startIndex?'active':'') + '" loading="lazy" alt="Фото '+(i+1)+'">'; }).join('') + '</div>' : '') +
    '</div></div>';
  _lb = { images: images, index: startIndex, meta: meta || {}, root: root };

  var navigate = function(delta) {
    if (!_lb) return;
    var next = (_lb.index + delta + _lb.images.length) % _lb.images.length;
    setLbIndex(next);
  };
  var setLbIndex = function(i) {
    if (!_lb) return;
    _lb.index = i;
    var imgEl = root.querySelector('[data-lb="img"]');
    if (imgEl){
      imgEl.style.opacity = '0';
      var preload = new Image();
      preload.onload = function() {
        imgEl.src = _lb.images[i];
        imgEl.style.opacity = '1';
      };
      preload.onerror = function() {
        imgEl.src = _lb.images[i];
        imgEl.style.opacity = '1';
        toast('Не удалось загрузить изображение','error');
      };
      preload.src = _lb.images[i];
    }
    var counter = root.querySelector('[data-lb="counter"]');
    if (counter) counter.textContent = (i+1) + ' / ' + _lb.images.length;
    root.querySelectorAll('[data-lb-thumb]').forEach(function(t) {
      t.classList.toggle('active', Number(t.dataset.lbThumb) === i);
    });
  };

  root.querySelector('[data-lb="close"]').onclick = closeLightbox;
  var prev = root.querySelector('[data-lb="prev"]');
  var next = root.querySelector('[data-lb="next"]');
  if (prev) prev.onclick = function() { navigate(-1); };
  if (next) next.onclick = function() { navigate(1); };
  root.querySelectorAll('[data-lb-thumb]').forEach(function(t) {
    t.onclick = function() { setLbIndex(Number(t.dataset.lbThumb)); };
  });
  root.querySelector('.lightbox-bg').addEventListener('click', function(e) {
    if (e.target.closest('.lightbox-img') || e.target.closest('.lightbox-nav') ||
        e.target.closest('.lightbox-close') || e.target.closest('.lightbox-thumbs') ||
        e.target.closest('.lightbox-meta')) return;
    closeLightbox();
  });
  var onKey = function(e) {
    if (!_lb) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') navigate(-1);
    else if (e.key === 'ArrowRight') navigate(1);
  };
  document.addEventListener('keydown', onKey);
  _lb._onKey = onKey;

  var stage = root.querySelector('.lightbox-stage');
  var touchStartX = 0, touchStartY = 0;
  stage.addEventListener('touchstart', function(e) {
    if (!e.touches[0]) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', function(e) {
    if (!e.changedTouches[0] || !_lb) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    var dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) navigate(dx > 0 ? -1 : 1);
  }, { passive: true });

  document.body.style.overflow = 'hidden';
}
export function closeLightbox(){
  if (!_lb) return;
  if (_lb._onKey) document.removeEventListener('keydown', _lb._onKey);
  $('#lightboxRoot').innerHTML = '';
  document.body.style.overflow = '';
  _lb = null;
}
if (typeof window !== 'undefined') window._openLightbox = openLightbox;
export function openPortfolioLightbox(userId, portfolioId, startIndex){
  var me = App.me();
  var isOwn = me && String(me.id) === String(userId);
  var items = App.portfolioFor(userId);
  if (!items.length){ toast('Портфолио пусто','info'); return; }
  var startIdx = Math.max(0, items.findIndex(function(x) { return String(x.id) === String(portfolioId); }));
  var images = items.flatMap(function(p) { return p.imageUrls || (p.imageUrl ? [p.imageUrl] : []); });
  if (!images.length){ toast('В портфолио нет изображений','info'); return; }
  var offset = 0;
  for (var i = 0; i < startIdx; i++){
    offset += (items[i].imageUrls || []).length || (items[i].imageUrl ? 1 : 0);
  }
  var item = items[startIdx] || items[0];
  var idxInItem = Math.max(0, Math.min(startIndex || 0, ((item.imageUrls||[]).length || 1) - 1));
  openLightbox(images, offset + idxInItem, {
    title: item.title,
    description: item.description,
    projectUrl: item.projectUrl,
  });
}
export function trapFocus(container){
  var focusable = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';
  container.addEventListener('keydown', function(e) {
    if (e.key !== 'Tab') return;
    var els = [...container.querySelectorAll(focusable)].filter(function(el) { return el.offsetParent !== null; });
    if (!els.length) return;
    var first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}
window._trapFocus = trapFocus;
export function enableSheetDragDismiss(el){
  var startY = 0, dy = 0, dragging = false;
  var onStart = function(e) {
    var t = e.touches ? e.touches[0] : e;
    var rect = el.getBoundingClientRect();
    if (t.clientY - rect.top > 64 && el.scrollTop > 0) return;
    startY = t.clientY; dy = 0; dragging = true;
    el.style.transition = 'none';
  };
  var onMove = function(e) {
    if (!dragging) return;
    var t = e.touches ? e.touches[0] : e;
    dy = Math.max(0, t.clientY - startY);
    if (dy > 4 && e.cancelable) e.preventDefault();
    el.style.transform = 'translateY(' + dy + 'px)';
  };
  var onEnd = function() {
    if (!dragging) return;
    dragging = false;
    el.style.transition = 'transform .22s ease';
    if (dy > 110) {
      el.style.transform = 'translateY(100%)';
      setTimeout(closeModal, 180);
    } else {
      el.style.transform = '';
    }
  };
  el.addEventListener('touchstart', onStart, { passive: true });
  el.addEventListener('touchmove',  onMove, { passive: false });
  el.addEventListener('touchend',   onEnd, { passive: true });
  el.addEventListener('touchcancel',onEnd, { passive: true });
}

/* ---------- view functions ---------- */
const HOME_TOPIC_ITEMS = [
  { slug:'dev', name:'Код и Скрипты', desc:'Боты, сайты, API и автоматизация', tone:'sky', svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5"/>' },
  { slug:'design', name:'Дизайн и Арт', desc:'Интерфейсы, брендинг, иллюстрации', tone:'teal', svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M9.53 16.122l9.37-9.37a2.25 2.25 0 113.182 3.182l-9.37 9.37a4.5 4.5 0 01-1.63 1.03l-2.9 1a.75.75 0 01-.94-.94l1-2.9a4.5 4.5 0 011.03-1.63z"/>' },
  { slug:'gaming', name:'Гейминг и Dota 2', desc:'Бустинг, коучинг, калибровка и пати', tone:'mint', svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M6 12h4m-2-2v4m7-1h.01M17 11h.01M5 7h14a3 3 0 0 1 3 3v4a5 5 0 0 1-5 5h-1.5l-2-2h-3l-2 2H7a5 5 0 0 1-5-5v-4a3 3 0 0 1 3-3z"/>' },
  { slug:'ai', name:'ИИ и Нейросети', desc:'Промпты, генерация, LLM-интеграции', tone:'indigo', svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M12 3v3m0 12v3M3 12h3m12 0h3m-3.6-6.4-2.1 2.1M7.7 16.3l-2.1 2.1m0-12.8 2.1 2.1m8.6 8.6 2.1 2.1"/>' },
  { slug:'text', name:'Тексты и Локализация', desc:'Статьи, сценарии, перевод и редактура', tone:'slate', svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>' },
  { slug:'traffic', name:'Продвижение и Трафик', desc:'SEO, реклама, контент и аналитика', tone:'cyan', svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22"/>' }
];

function getPlatformStats(){
  return {
    users: App.state.users.length,
    tasks: App.tavernProjects().length || App.state.tasks.length,
    services: App.state.services.filter(function(s){ return s.moderationStatus === 'approved'; }).length || App.state.services.length,
    orders: App.state.orders.length,
    freelancers: App.state.users.filter(function(u){ return u.role === 'freelancer'; }).length,
    completed: App.state.orders.filter(function(o){ return o.status === 'completed'; }).length,
  };
}

export function viewGuestWelcome(){
  var stats = getPlatformStats();
  var activeTheme = (typeof window._getTheme === 'function') ? window._getTheme() : 'light';
  var googleIconSvg = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20H42V20H24v8h11.3c-1.1 3.4-4 5.8-7.6 6.6l.1.1 6.2 4.8.4.2C39.2 36.4 44 30.8 44 24c0-1.4-.1-2.8-.4-4z"/><path fill="#FF3D00" d="M10.5 28.2 10.4 28.2l-6.2-4.8-.2-.2C3.1 25.3 3 26.7 3 28c0 5.2 2.1 10 5.6 13.4l.1-.1 6.2-4.8.1-.1C13.1 34.2 11.5 31.3 10.5 28.2z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.8 13.5-4.8l-6.2-4.8c-1.8 1.2-4.1 2-6.7 2-3.1 0-5.9-1.2-8-3.2l-.1.1-6.2 4.8-.1.1C11.9 40.4 17.6 44 24 44z"/><path fill="#1976D2" d="M24 12c3.1 0 5.9 1.2 8 3.2l.1-.1 5.5-5.5.1-.1C33.8 6.4 29.1 4 24 4 17.6 4 11.9 7.6 8.9 12.6l.1.1 6.2 4.8.1-.1C14.8 16.3 16.3 13.3 19 11.7 20.5 10.7 22.2 12 24 12z"/></svg>';

  return '<section class="guest-welcome-page">' +
    '<header class="guest-welcome-topbar">' +
      '<div class="guest-topbar-brand">' +
        '<a class="logo" href="/tavern" data-link>' +
          '<span class="mark"><img src="./icons/logo.png?v=2" alt="ShiLOT" width="20" height="20"></span>' +
          '<span class="name"><b>Shi</b>LOT</span>' +
        '</a>' +
        '<span class="beta-badge">БЕТА | 0%</span>' +
      '</div>' +
      '<div class="guest-theme-switcher" role="group" aria-label="Выбор темы">' +
        '<button type="button" class="guest-theme-btn' + (activeTheme==='light'?' active':'') + '" data-guest-theme="light" title="Светлая тема">' +
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-15.66 5.66-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>' +
          '<span>Светлая</span>' +
        '</button>' +
        '<button type="button" class="guest-theme-btn' + (activeTheme==='dark'?' active':'') + '" data-guest-theme="dark" title="Тёмная тема">' +
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>' +
          '<span>Тёмная</span>' +
        '</button>' +
        '<button type="button" class="guest-theme-btn' + (activeTheme==='auto'?' active':'') + '" data-guest-theme="auto" title="Системная тема">' +
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>' +
          '<span>Авто</span>' +
        '</button>' +
      '</div>' +
    '</header>' +

    '<div class="guest-welcome-center">' +
      '<div class="guest-welcome-card">' +
        '<div class="guest-welcome-left">' +
          '<div id="guestLoginPane">' +
            '<h1 class="guest-welcome-title">Добро пожаловать в ShiLOT</h1>' +
            '<button type="button" class="guest-google-btn" id="guestGoogleBtn">' +
              googleIconSvg +
              '<span>Продолжить с Google</span>' +
            '</button>' +
            '<div class="guest-or-divider"><span>ИЛИ</span></div>' +
            '<form id="guestLoginForm" onsubmit="event.preventDefault(); return false;">' +
              '<div class="guest-field">' +
                '<input class="guest-input" type="email" name="email" required placeholder="you@mail.ru" autocomplete="email" aria-label="Email">' +
                '<div class="err" data-err="email"></div>' +
              '</div>' +
              '<div class="guest-field">' +
                '<input class="guest-input" type="password" name="password" required minlength="6" placeholder="Пароль" autocomplete="current-password" aria-label="Пароль">' +
                '<div class="err" data-err="password"></div>' +
              '</div>' +
              '<button type="submit" class="guest-submit-btn">Войти</button>' +
            '</form>' +
            '<div class="guest-auth-links">' +
              '<span>Впервые в ShiLOT? <button type="button" class="guest-inline-link" id="switchToGuestReg">Регистрация</button></span>' +
              '<div class="guest-auth-sublinks">' +
                '<button type="button" class="guest-inline-link" id="guestForgotLink">Забыли пароль?</button>' +
                '<span class="guest-dot">·</span>' +
                '<button type="button" class="guest-inline-link" id="guestDemoFill" title="Заполнить данные демо-аккаунта">Демо-вход</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div id="guestRegisterPane" hidden>' +
            '<h1 class="guest-welcome-title">Создать аккаунт в ShiLOT</h1>' +
            '<button type="button" class="guest-google-btn" id="guestGoogleRegBtn">' +
              googleIconSvg +
              '<span>Продолжить с Google</span>' +
            '</button>' +
            '<div class="guest-or-divider"><span>ИЛИ</span></div>' +
            '<form id="guestRegisterForm" onsubmit="event.preventDefault(); return false;">' +
              '<div class="guest-field">' +
                '<input class="guest-input" type="text" name="name" required minlength="2" placeholder="Ваше имя" autocomplete="name" aria-label="Имя">' +
                '<div class="err" data-err="name"></div>' +
              '</div>' +
              '<div class="guest-field">' +
                '<input class="guest-input" type="email" name="email" required placeholder="you@mail.ru" autocomplete="email" aria-label="Email">' +
                '<div class="err" data-err="email"></div>' +
              '</div>' +
              '<div class="guest-field">' +
                '<input class="guest-input" type="password" name="password" required minlength="6" placeholder="Пароль (от 6 символов)" autocomplete="new-password" aria-label="Пароль">' +
                '<div class="err" data-err="password"></div>' +
              '</div>' +
              '<div class="guest-role-row" data-guest-role-picker>' +
                '<button type="button" class="guest-role-chip active" data-role="freelancer">Фрилансер</button>' +
                '<button type="button" class="guest-role-chip" data-role="client">Заказчик</button>' +
                '<input type="hidden" name="role" value="freelancer">' +
              '</div>' +
              '<button type="submit" class="guest-submit-btn">Зарегистрироваться</button>' +
            '</form>' +
            '<div class="guest-auth-links">' +
              '<span>Уже есть аккаунт? <button type="button" class="guest-inline-link" id="switchToGuestLogin">Войти</button></span>' +
            '</div>' +
          '</div>' +

          '<div class="guest-browse-wrap">' +
            '<a class="guest-browse-link" href="/tavern" data-link>Перейти к бирже без входа →</a>' +
          '</div>' +
        '</div>' +

        '<div class="guest-welcome-right">' +
          '<div class="guest-crystal-stage" aria-hidden="true">' +
            '<div class="crystal-glow"></div>' +
            '<div class="crystal-facets">' +
              '<div class="crystal-tile t-tl"></div>' +
              '<div class="crystal-tile t-tr"></div>' +
              '<div class="crystal-tile t-bl"></div>' +
              '<div class="crystal-tile t-br"></div>' +
              '<div class="crystal-core">' +
                '<img src="./icons/logo.png?v=2" alt="ShiLOT" width="44" height="44">' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="guest-facts-divider"><span>ПЛАТФОРМА НОВОГО ПОКОЛЕНИЯ</span></div>' +

          '<div class="guest-facts-grid">' +
            '<div class="guest-fact-item">' +
              '<span class="guest-fact-icon"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>' +
              '<div><b>0% комиссия в бете</b><span>Прямые заказы в Таверне</span></div>' +
            '</div>' +
            '<div class="guest-fact-item">' +
              '<span class="guest-fact-icon"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></span>' +
              '<div><b>Safe Deal эскроу</b><span>Оплата после приёмки</span></div>' +
            '</div>' +
            '<div class="guest-fact-item">' +
              '<span class="guest-fact-icon"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></span>' +
              '<div><b>Выплаты USDC Polygon</b><span>Быстрый ввод и вывод</span></div>' +
            '</div>' +
            '<div class="guest-fact-item">' +
              '<span class="guest-fact-icon"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>' +
              '<div><b>Прямой чат и файлы</b><span>Мгновенные сообщения, файлы и голосовые</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</section>';
}

function renderHomeFeedHTML(tab, me){
  var tavern = App.tavernProjects().slice();
  var tasks = (App.state.tasks || []).slice();
  var services = App.state.services.filter(function(s){ return s.moderationStatus === 'approved'; });
  var freelancers = App.state.users
    .filter(function(u){ return u.role === 'freelancer'; })
    .slice()
    .sort(function(a, b){ return (b.rating||0) - (a.rating||0) || (b.orders_done||0) - (a.orders_done||0); });

  if (tab === 'services'){
    return services.length
      ? '<div class="contra-services-grid">' + services.slice(0, 8).map(function(s){ return serviceCard(s); }).join('') + '</div>'
        + '<div class="home-feed-more"><a class="btn-outline" href="/services" data-link>Все услуги (' + services.length + ') →</a></div>'
      : emptyState('Одобренных услуг пока нет', '<a class="btn-primary" href="/services" data-link>Открыть каталог</a>');
  }
  if (tab === 'tavern'){
    return tavern.length
      ? '<div class="contra-feed-stack">' + tavern.slice(0, 10).map(function(p){ return tavernProjectCard(p, me); }).join('') + '</div>'
        + '<div class="home-feed-more"><a class="btn-outline" href="/tavern" data-link>Все проекты Таверны →</a></div>'
      : emptyState('Открытых проектов в Таверне пока нет', '<button class="btn-primary" type="button" onclick="openCreateActionModal()">Создать проект</button>');
  }
  if (tab === 'tasks'){
    return tasks.length
      ? '<div class="contra-feed-stack">' + tasks.slice(0, 10).map(function(t){
          var resp = me ? App.state.responses.some(function(r){ return String(r.taskId) === String(t.id) && String(r.freelancerId) === String(me.id); }) : false;
          var own = me ? String(t.clientId) === String(me.id) : false;
          return taskCard(t, resp, own);
        }).join('') + '</div>'
        + '<div class="home-feed-more"><a class="btn-outline" href="/tavern" data-link>Смотреть все задания →</a></div>'
      : emptyState('Опубликованных заданий пока нет', '<button class="btn-primary" type="button" onclick="openCreateActionModal()">Разместить задание</button>');
  }
  if (tab === 'freelancers'){
    return freelancers.length
      ? '<div class="contra-freelancers-grid">' + freelancers.slice(0, 8).map(function(u){ return freelancerCard(u); }).join('') + '</div>'
        + '<div class="home-feed-more"><a class="btn-outline" href="/freelancers" data-link>Все исполнители (' + freelancers.length + ') →</a></div>'
      : emptyState('Исполнителей пока нет', '<a class="btn-primary" href="/freelancers" data-link>Список исполнителей</a>');
  }
  if (tab === 'gaming'){
    var gProjects = tavern.filter(function(p){ return p.category === 'gaming' || p.category === 'boost'; });
    var gServices = services.filter(function(s){ return s.category === 'gaming' || s.category === 'boost'; });
    if (!gProjects.length && !gServices.length){
      return emptyState('Пока нет активных предложений по Dota 2 и бустингу', '<a class="btn-primary" href="/services?cat=gaming" data-link>Раздел Dota 2</a>');
    }
    return (gProjects.length ? '<div class="contra-feed-stack">' + gProjects.slice(0, 6).map(function(p){ return tavernProjectCard(p, me); }).join('') + '</div>' : '')
      + (gServices.length ? '<div class="contra-services-grid" style="margin-top:16px">' + gServices.slice(0, 6).map(function(s){ return serviceCard(s); }).join('') + '</div>' : '')
      + '<div class="home-feed-more"><a class="btn-outline" href="/services?cat=gaming" data-link>Все услуги Dota 2 →</a></div>';
  }

  /* 'foryou' or 'all': combined live marketplace feed */
  var topProjects = tavern.slice(0, 5);
  var topServices = services.slice(0, 4);
  var html = '';
  if (topProjects.length){
    html += '<div class="contra-feed-stack">' + topProjects.map(function(p){ return tavernProjectCard(p, me); }).join('') + '</div>';
  }
  if (topServices.length){
    html += '<div class="contra-feed-subhead"><span>Популярные услуги</span><a href="/services" data-link>Все услуги →</a></div>'
      + '<div class="contra-services-grid">' + topServices.map(function(s){ return serviceCard(s); }).join('') + '</div>';
  }
  if (!html){
    html = emptyState('Лента пока пуста — опубликуйте первый проект или услугу!', '<button class="btn-primary" type="button" onclick="openCreateActionModal()">+ Разместить</button>');
  } else {
    html += '<div class="home-feed-more"><a class="btn-outline" href="/tavern" data-link>Открыть всю Таверну →</a><a class="btn-outline" href="/services" data-link>Каталог услуг →</a></div>';
  }
  return html;
}

export function viewHome(opts){
  var me = App.me();
  if (opts && opts.isGuestRoot && !me){
    return viewGuestWelcome();
  }

  var stats = getPlatformStats();
  var tavern = App.tavernProjects();
  var services = App.state.services.filter(function(s){ return s.moderationStatus === 'approved'; });
  var connectsLeft = me ? (me.connectsRemaining ?? 50) : 50;
  var activeTab = App.state._homeFeedTab || 'foryou';

  var filterTabs = [
    { key:'foryou', label:'Для вас', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' },
    { key:'all', label:'Все', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>' },
    { key:'services', label:'Услуги', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>' },
    { key:'tavern', label:'Таверна', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' },
    { key:'tasks', label:'Задания', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' },
    { key:'freelancers', label:'Фрилансеры', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>' },
    { key:'gaming', label:'Dota 2', icon:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 12h4m-2-2v4m7-1h.01M17 11h.01M5 7h14a3 3 0 0 1 3 3v4a5 5 0 0 1-5 5h-1.5l-2-2h-3l-2 2H7a5 5 0 0 1-5-5v-4a3 3 0 0 1 3-3z"/></svg>' }
  ];

  var topicCardsHtml = HOME_TOPIC_ITEMS.map(function(c){
    var pCount = tavern.filter(function(p){ return p.category === c.slug; }).length;
    var sCount = services.filter(function(s){ return s.category === c.slug; }).length;
    var total = pCount + sCount;
    var targetHref = c.slug === 'gaming' ? '/services?cat=gaming' : '/tavern?cat=' + c.slug;
    var countText = total > 0
      ? '<span><b>' + total + '</b> ' + plural(total, ['предложение', 'предложения', 'предложений']) + '</span>'
      : '<span class="muted">Новый раздел</span>';
    return '<a class="contra-topic-card tone-' + c.tone + '" href="' + targetHref + '" data-link>' +
      '<div class="contra-topic-top">' +
        '<span class="contra-topic-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">' + c.svg + '</svg></span>' +
        '<span class="contra-topic-arrow">→</span>' +
      '</div>' +
      '<div class="contra-topic-title">' + esc(c.name) + '</div>' +
      '<div class="contra-topic-desc">' + esc(c.desc) + '</div>' +
      '<div class="contra-topic-meta">' +
        countText +
        '<span>0% комиссия</span>' +
      '</div>' +
    '</a>';
  }).join('');

  var trendingTagsHtml = HOME_TOPIC_ITEMS.map(function(c){
    var count = tavern.filter(function(p){ return p.category === c.slug; }).length + services.filter(function(s){ return s.category === c.slug; }).length;
    return { c: c, count: count };
  }).filter(function(item){ return item.count > 0; }).map(function(item){
    var c = item.c;
    var count = item.count;
    var href = c.slug === 'gaming' ? '/services?cat=gaming' : '/tavern?cat=' + c.slug;
    return '<a class="contra-trending-item" href="' + href + '" data-link>' +
      '<div class="contra-trending-tag">#' + esc(c.slug) + ' · ' + esc(c.name) + '</div>' +
      '<div class="contra-trending-sub">' + count + ' ' + plural(count, ['активный лот', 'активных лота', 'активных лотов']) + '</div>' +
    '</a>';
  }).join('') || '<div class="muted small" style="padding:8px 0">Активных лотов пока нет.</div>';

  var railChallengesHtml = tavern.slice(0, 3).map(function(p){
    var author = App.user(p.clientId);
    var href = p.isJob ? '/task/' + p.id : '/tavern?view=project&project=' + p.id;
    return '<a class="contra-challenge-row" href="' + href + '" data-link>' +
      '<div class="contra-challenge-avi">' + aviHTML(author) + '</div>' +
      '<div class="contra-challenge-info">' +
        '<div class="contra-challenge-title">' + esc(p.title) + '</div>' +
        '<div class="contra-challenge-meta">' + fmtMoney(p.budget) + ' · ' + (p.proposalCount||0) + ' ' + plural(p.proposalCount||0, ['отклик', 'отклика', 'откликов']) + '</div>' +
      '</div>' +
    '</a>';
  }).join('') || '<div class="muted small" style="padding:8px 0">Открытых проектов пока нет.</div>';

  var composerAvatar = me
    ? aviHTML(me)
    : '<span class="contra-guest-mark"><img src="./icons/logo.png?v=2" alt="ShiLOT" width="22" height="22"></span>';
  var firstName = me && me.name ? esc(me.name.split(' ')[0]) : '';

  return '<div class="contra-home-wrap">' +
    '<div class="contra-home-grid">' +
      '<div class="contra-feed-main">' +
        '<div class="contra-filter-tabs" role="tablist" aria-label="Фильтр ленты">' +
          filterTabs.map(function(t){
            return '<button type="button" role="tab" aria-selected="' + (activeTab===t.key?'true':'false') + '" class="contra-filter-tab' + (activeTab===t.key?' active':'') + '" data-contra-tab="' + t.key + '">' +
              t.icon + '<span>' + t.label + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +

        '<section class="contra-composer" aria-label="Быстрое создание">' +
          '<div class="contra-composer-top">' +
            composerAvatar +
            '<input id="homeComposerInput" type="text" class="contra-composer-input" placeholder="' + (firstName ? 'Опишите задачу или предложите услугу, ' + firstName + '...' : 'Опишите задачу или предложите услугу...') + '" maxlength="120">' +
          '</div>' +
          '<div class="contra-composer-actions">' +
            '<div class="contra-composer-shortcuts">' +
              '<button type="button" class="contra-shortcut-btn" data-composer-kind="task" title="Создать задание">' +
                '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' +
                '<span>Задание</span>' +
              '</button>' +
              '<button type="button" class="contra-shortcut-btn" data-composer-kind="service" title="Добавить услугу">' +
                '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>' +
                '<span>Услуга</span>' +
              '</button>' +
              '<button type="button" class="contra-shortcut-btn" data-composer-kind="tavern" title="Опубликовать проект в Таверне">' +
                '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' +
                '<span>Таверна</span>' +
              '</button>' +
              '<a class="contra-shortcut-btn" href="/services?cat=gaming" data-link>' +
                '<span># Dota 2</span>' +
              '</a>' +
            '</div>' +
            '<button type="button" class="btn-primary btn-sm contra-composer-submit" id="homeComposerSubmit">Создать</button>' +
          '</div>' +
        '</section>' +

        '<section class="contra-topics-section">' +
          '<div class="contra-section-kicker-row">' +
            '<span class="contra-section-kicker">АКТУАЛЬНЫЕ НАПРАВЛЕНИЯ</span>' +
            '<a class="contra-kicker-link" href="/tavern" data-link>Все разделы →</a>' +
          '</div>' +
          '<div class="contra-topics-row">' + topicCardsHtml + '</div>' +
        '</section>' +

        '<section class="contra-feed-list" id="homeDiscoveryFeed">' +
          renderHomeFeedHTML(activeTab, me) +
        '</section>' +
      '</div>' +

      '<aside class="contra-right-rail">' +
        '<div class="contra-rail-pills">' +
          (function(){
            var connectsText = connectsLeft > 50
              ? connectsLeft + ' ' + plural(connectsLeft, ['коннект','коннекта','коннектов'])
              : connectsLeft + '/50 ' + plural(connectsLeft, ['коннект','коннекта','коннектов']);
            var connectsTitle = connectsLeft > 50 ? '50 базовых + ' + (connectsLeft - 50) + ' за квесты' : 'Коннекты';
            return '<button type="button" class="contra-rail-pill" id="railConnectsBtn" title="' + esc(connectsTitle) + '">' +
              '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' +
              '<span>' + connectsText + '</span>' +
            '</button>';
          })() +
          '<button type="button" class="contra-rail-pill" id="railQuestsBtn">' +
            '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>' +
            '<span>Квесты</span>' +
          '</button>' +
          '<a class="contra-rail-icon-pill" href="/bookmarks" data-link aria-label="Избранное" title="Избранное">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>' +
          '</a>' +
        '</div>' +

        '<div class="contra-rail-card">' +
          '<div class="contra-rail-card-head">' +
            '<span>АКТИВНЫЕ ПРОЕКТЫ ТАВЕРНЫ</span>' +
            '<a href="/tavern" data-link>Все</a>' +
          '</div>' +
          '<div class="contra-challenge-list">' + railChallengesHtml + '</div>' +
          '<div class="contra-rail-stats-foot">' +
            '<span><b>' + stats.tasks + '</b> ' + plural(stats.tasks, ['проект','проекта','проектов']) + '</span>' +
            '<span><b>' + stats.services + '</b> ' + plural(stats.services, ['услуга','услуги','услуг']) + '</span>' +
            '<span><b>' + stats.freelancers + '</b> ' + plural(stats.freelancers, ['фрилансер','фрилансера','фрилансеров']) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="contra-rail-card contra-trending-card">' +
          '<div class="contra-rail-card-head">' +
            '<span>ПОПУЛЯРНЫЕ РАЗДЕЛЫ</span>' +
          '</div>' +
          '<div class="contra-trending-list">' + trendingTagsHtml + '</div>' +
        '</div>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

function formatTavernTimer(expiresStr, createdStr){
  var expiresDate = expiresStr ? new Date(expiresStr) : new Date(NaN);
  if (isNaN(expiresDate.getTime())){
    var cDate = createdStr ? new Date(createdStr) : new Date();
    if (isNaN(cDate.getTime())) cDate = new Date();
    expiresDate = new Date(cDate.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
  var diff = expiresDate - Date.now();
  if (diff <= 0) return 'Истекло';
  var days = Math.floor(diff / 86400000);
  var hours = Math.floor((diff % 86400000) / 3600000);
  var minutes = Math.floor((diff % 3600000) / 60000);
  var seconds = Math.floor((diff % 60000) / 1000);
  var s = '';
  if (days > 0) s += days + 'д ';
  if (hours > 0 || days > 0) s += hours + 'ч ';
  s += minutes + 'м ' + seconds + 'с';
  return s;
}

function tavernProjectCard(p, me){
  const author = App.user(p.clientId);
  const authorName = author ? esc(author.name) : '—';
  const authorAvatarUrl = author ? safeUrl(author.avatar) : '';
  const authorAvi = authorAvatarUrl
    ? `<img class="contra-avi" src="${esc(authorAvatarUrl)}" alt="Аватар ${esc(author.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="contra-avi-init" style="display:none">${initials(author.name)}</div>`
    : `<div class="contra-avi-init">${author && author.name ? initials(author.name) : '?'}</div>`;
  const link = p.isJob ? `/task/${p.id}` : `/tavern?view=project&project=${p.id}`;
  const expiresAt = p.createdAt ? new Date(p.createdAt + 7 * 24 * 60 * 60 * 1000).toISOString() : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const createdAtStr = p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString();
  const responded = me ? (
    p.isJob
      ? (App.state.responses||[]).some(r => String(r.taskId) === String(p.id) && String(r.freelancerId) === String(me.id))
      : (App._tavernProposals||[]).some(r => String(r.projectId) === String(p.id) && String(r.freelancerId) === String(me.id))
  ) : false;
  const authorOrders = (App.state.orders || []).filter(o => String(o.clientId) === String(p.clientId));
  const customerOrders = Math.max(author ? (author.orders_total || 0) : 0, authorOrders.length);
  const authorPosts = (App.state.tasks || []).filter(t => String(t.clientId) === String(p.clientId)).length + (App._tavernProjects || []).filter(tp => String(tp.clientId) === String(p.clientId)).length;
  const hireRate = customerOrders > 0 ? Math.min(100, Math.round((customerOrders / Math.max(authorPosts, customerOrders)) * 100)) : 0;
  const authorMeta = customerOrders > 0
    ? `${customerOrders} ${ordersWord(customerOrders)}${hireRate > 0 ? ' · наём ' + hireRate + '%' : ''}`
    : 'Новый заказчик';
  const canRespond = me && String(me.id) !== String(p.clientId) && me.role === 'freelancer' && p.status === 'open' && !p.isJob;
  return `
    <div class="contra-card" data-project="${p.id}" data-expires="${expiresAt}" data-created="${createdAtStr}">
      <div class="contra-card-header">
        <div class="contra-card-user">
          <a href="/profile/${p.clientId}" data-link>${authorAvi}</a>
          <div class="contra-card-user-info">
            <a class="contra-card-user-name" href="/profile/${p.clientId}" data-link>${authorName}</a>
            <span class="contra-card-user-meta">${authorMeta}</span>
          </div>
        </div>
        <div class="contra-card-menu">
          <button class="contra-menu-btn" data-menu-btn="${p.id}" type="button" aria-label="Меню">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
          </button>
          <div class="contra-dropdown" data-menu="${p.id}">
            <button class="contra-dropdown-item" data-bookmark="project|${p.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>
              <span>В закладки</span>
            </button>
            <button class="contra-dropdown-item" data-report="${p.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              <span>Пожаловаться</span>
            </button>
          </div>
        </div>
      </div>
      <div class="contra-card-body">
        <div class="contra-card-title" data-go="${link}">${esc(p.title)}</div>
        <div class="contra-card-meta">
          <span class="contra-meta-item contra-meta-budget">${fmtMoney(p.budget)}</span>
          <span class="contra-meta-item contra-meta-proposals">${p.proposalCount||0} ${plural(p.proposalCount||0, ['отклик', 'отклика', 'откликов'])}</span>
          <span class="contra-meta-item contra-meta-time"><span class="contra-timer-text">${formatTavernTimer(expiresAt, createdAtStr)}</span></span>
        </div>
        <div class="contra-card-desc">${esc(p.description.substring(0,120))}${p.description.length > 120 ? '…' : ''}</div>
        <div class="contra-card-tags">
          <span class="contra-tag">${esc(catName(p.category))}</span>
          ${responded ? '<span class="contra-tag contra-tag-green">Вы откликнулись</span>' : ''}
          ${p.status === 'closed' ? '<span class="contra-tag contra-tag-gray">Закрыт</span>' : ''}
        </div>
      </div>
      <div class="contra-card-actions">
        <a class="contra-btn contra-btn-outline" href="${link}" data-link>Подробнее</a>
        ${!responded && canRespond ? `<button class="contra-btn contra-btn-primary" data-respond="${p.id}">Откликнуться</button>` : ''}
        ${!p.isJob && me && me.id === p.clientId && p.status === 'open' ? `<button class="contra-btn contra-btn-outline" data-close-project="${p.id}">Закрыть</button>` : ''}
      </div>
    </div>`;
}
function tavernProjectViews(projectId){
  try {
    var key = 'shilot_views_' + projectId;
    var seenKey = key + '_seen';
    var n = Number(localStorage.getItem(key) || 0);
    if (!localStorage.getItem(seenKey)){ n += 1; localStorage.setItem(key, String(n)); localStorage.setItem(seenKey, '1'); }
    return n;
  } catch(_){ return 1; }
}
function renderTavernProjectSkeleton(){
  return `
    <div class="td-shell">
      <div class="td-topbar">
        <div class="td-skel td-skel-back"></div>
        <div class="td-skel td-skel-share"></div>
      </div>
      <div class="td-grid">
        <div class="td-main">
          <div class="td-card">
            <div class="td-skel td-skel-cat"></div>
            <div class="td-skel td-skel-title"></div>
            <div class="td-skel td-skel-title td-skel-title-sm"></div>
            <div class="td-skel td-skel-timeline"></div>
            <div class="td-skel td-skel-line"></div>
            <div class="td-skel td-skel-line"></div>
            <div class="td-skel td-skel-line td-skel-line-sm"></div>
          </div>
        </div>
        <div class="td-side">
          <div class="td-card">
            <div class="td-skel td-skel-budget"></div>
            <div class="td-skel td-skel-line"></div>
            <div class="td-skel td-skel-line td-skel-line-sm"></div>
            <div class="td-skel td-skel-btn"></div>
          </div>
        </div>
      </div>
    </div>`;
}
function renderTavernProjectError(){
  return `
    <div class="td-shell">
      <div class="td-card td-error-card">
        <div class="td-error-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
        </div>
        <h2>Заказ не найден или был удален</h2>
        <p class="td-error-text">Возможно, проект уже закрыт и больше не доступен, либо ссылка указана неверно.</p>
        <a class="td-btn td-btn-primary td-error-cta" href="/tavern" data-link>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          Вернуться в Таверну
        </a>
      </div>
    </div>`;
}
async function loadTavernProjectDetailAsync(projectId){
  var missing = window._tdMissingProjects = window._tdMissingProjects || {};
  try {
    var p = await App.fetchTavernProject(projectId);
    if (!p){ missing[projectId] = true; render(); return; }
    await App.loadTavernProposals(projectId);
    render();
  } catch(_){
    missing[projectId] = true;
    render();
  }
}
function renderTavernProjectDetail(projectId, sidebar, me){
  const p = App.tavernProject(projectId);
  if (!p){
    if (window._tdMissingProjects && window._tdMissingProjects[projectId]) return renderTavernProjectError();
    return renderTavernProjectSkeleton();
  }
  const author = App.user(p.clientId);
  const authorName = author ? esc(author.name) : '—';
  const authorAvatarUrl = author ? safeUrl(author.avatar) : '';
  const authorAvi = authorAvatarUrl
    ? `<img class="td-client-avi" src="${esc(authorAvatarUrl)}" alt="Аватар ${esc(authorName)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="td-client-avi-init" style="display:none">${initials(author.name)}</div>`
    : `<div class="td-client-avi-init">${author && author.name ? initials(author.name) : '?'}</div>`;
  const proposals = App.tavernProposalsForProject(projectId);
  const myProposal = me ? proposals.find(pr => String(pr.freelancerId) === String(me.id)) : null;
  const isOwner = !!me && String(me.id) === String(p.clientId);
  const isOpen = p.status === 'open';
  const authorOrders = (App.state.orders || []).filter(o => String(o.clientId) === String(p.clientId));
  const customerOrders = Math.max(author ? (author.orders_total || 0) : 0, authorOrders.length);
  const authorPosts = (App.state.tasks || []).filter(t => String(t.clientId) === String(p.clientId)).length + (App._tavernProjects || []).filter(tp => String(tp.clientId) === String(p.clientId)).length;
  const hireRate = customerOrders > 0 ? Math.min(100, Math.round((customerOrders / Math.max(authorPosts, customerOrders)) * 100)) : 0;
  const authorRating = author ? Math.max(0, Number(author.rating) || 0) : 0;
  const authorDate = author && author.createdAt ? fmtDate(author.createdAt) : '—';
  const reviewsCount = author ? (author.reviews_count || 0) : 0;
  const pubDate = p.createdAt ? fmtDate(p.createdAt) : '';
  const views = tavernProjectViews(projectId);
  const budgetStr = fmtMoney(p.budget);

  const headBadges = `
    <div class="td-head">
      <span class="td-badge td-badge-cat">${esc(catName(p.category))}</span>
      ${pubDate ? `<span class="td-badge td-badge-time"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${esc(pubDate)}</span>` : ''}
      ${isOpen
        ? '<span class="td-badge td-badge-open"><span class="td-badge-dot"></span>Приём откликов</span>'
        : '<span class="td-badge td-badge-closed">Проект закрыт</span>'}
    </div>`;

  const timelineActive = isOpen ? 0 : 3;
  const tlLabels = ['Сбор заявок', 'Выбор исполнителя', 'Проект в работе', 'Завершён'];
  let timelineHtml = '<div class="td-timeline">';
  for (let ti = 0; ti < tlLabels.length; ti++){
    const st = ti === timelineActive ? 'active' : (ti < timelineActive ? 'done' : 'todo');
    timelineHtml += `<div class="td-tl-step ${st}">
      <div class="td-tl-dot">${ti < timelineActive ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : ''}</div>
      ${ti < tlLabels.length - 1 ? '<div class="td-tl-line"></div>' : ''}
      <span class="td-tl-label">${tlLabels[ti]}</span>
    </div>`;
  }
  timelineHtml += '</div>';

  const zeroBanner = `
    <div class="td-zero">
      <div class="td-zero-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      </div>
      <div class="td-zero-body">
        <strong>Прямая связь · 0% комиссии</strong>
        <p>Обсуждайте детали и обменивайтесь контактами прямо в чате ShiLOT без посредников.</p>
      </div>
    </div>`;

  const ratingHtml = authorRating > 0
    ? `<span class="td-stars">${stars(Math.round(authorRating))}</span><span class="td-client-score">${authorRating.toFixed(1)}</span>`
    : '<span class="td-client-score">Новый профиль</span>';
  const clientCard = `
    <div class="td-card td-client-card">
      <div class="td-client-head">
        <a href="/profile/${p.clientId}" data-link>${authorAvi}</a>
        <div class="td-client-info">
          <a class="td-client-name" href="/profile/${p.clientId}" data-link>${authorName}</a>
          <div class="td-client-rating">
            ${ratingHtml}
            ${reviewsCount ? `<span class="td-client-reviews">· ${reviewsCount} ${reviewsWord(reviewsCount)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="td-client-stats">
        <div class="td-client-stat"><span class="td-stat-num">${customerOrders}</span><span class="td-stat-label">проектов</span></div>
        <div class="td-client-stat"><span class="td-stat-num">${hireRate > 0 ? hireRate + '%' : '—'}</span><span class="td-stat-label">нанимает</span></div>
        <div class="td-client-stat"><span class="td-stat-num">${esc(authorDate)}</span><span class="td-stat-label">на ShiLOT</span></div>
      </div>
      <a class="td-btn td-btn-outline td-client-link" href="/profile/${p.clientId}" data-link>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        Профиль заказчика
      </a>
    </div>`;

  const proposalsSection = isOwner ? `
    <div class="td-card td-proposals">
      <div class="td-proposals-head">
        <h2>Отклики</h2>
        <span class="td-proposals-count">${proposals.length}</span>
      </div>
      ${proposals.length ? proposals.map(pr => {
        const fr = App.user(pr.freelancerId);
        const frName = fr ? esc(fr.name) : '—';
        const frAviUrl = fr ? safeUrl(fr.avatar) : '';
        const frAvi = frAviUrl
          ? `<img class="td-proposal-avi" src="${esc(frAviUrl)}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="td-client-avi-init td-proposal-avi" style="display:none">${initials(fr.name)}</div>`
          : `<div class="td-client-avi-init td-proposal-avi">${fr && fr.name ? initials(fr.name) : '?'}</div>`;
        const stLabel = pr.status === 'accepted' ? 'Принят' : (pr.status === 'rejected' ? 'Отклонён' : 'На рассмотрении');
        return `<div class="td-proposal-item">
          <a href="/profile/${pr.freelancerId}" data-link>${frAvi}</a>
          <div class="td-proposal-body">
            <div class="td-proposal-top">
              <a class="td-proposal-name" href="/profile/${pr.freelancerId}" data-link>${frName}</a>
              <span class="td-proposal-status td-proposal-status-${pr.status || 'pending'}">${stLabel}</span>
            </div>
            <div class="td-proposal-price">${fmtMoney(pr.price)}</div>
            ${pr.coverLetter ? `<div class="td-proposal-cover">${esc(pr.coverLetter)}</div>` : ''}
          </div>
        </div>`;
      }).join('') : '<div class="td-proposals-empty">Пока нет откликов. Поделитесь ссылкой на проект, чтобы получать больше предложений.</div>'}
    </div>` : '';

  let applyArea = '';
  if (isOwner){
    applyArea = isOpen
      ? `<button class="td-btn td-btn-danger td-apply" data-close-project="${p.id}" type="button">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          Закрыть проект
        </button>
        <p class="td-apply-note">После закрытия отклики больше не принимаются.</p>`
      : '<div class="td-applied"><div class="td-applied-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div><div><strong>Проект закрыт</strong><span>Отклики больше не принимаются</span></div></div>';
  } else if (!me){
    applyArea = '<button class="td-btn td-btn-primary td-apply" type="button" onclick="requireAuth()">Войдите, чтобы откликнуться</button>';
  } else if (myProposal){
    applyArea = `<div class="td-applied"><div class="td-applied-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div><div><strong>Вы откликнулись</strong><span>Ваша цена: ${fmtMoney(myProposal.price)}</span></div></div>`;
  } else if (me.role === 'freelancer'){
    applyArea = isOpen
      ? `<button class="td-btn td-btn-primary td-apply" data-respond="${p.id}" type="button">Откликнуться на заказ</button>`
      : '<div class="td-applied td-applied-muted"><div class="td-applied-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div><div><strong>Приём откликов завершён</strong><span>Проект уже закрыт</span></div></div>';
  } else {
    applyArea = '<div class="td-role-note">Этот заказ доступен для откликов фрилансерам.</div>';
  }
  const chatBtn = isOwner ? '' : `<button class="td-btn td-btn-ghost td-chat" type="button" onclick="openChatWith('${p.clientId}')">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
    Написать заказчику
  </button>`;

  const sideCard = `
    <div class="td-card td-side-card">
      <div class="td-budget">
        <div class="td-budget-label">Бюджет</div>
        <div class="td-budget-value">${budgetStr}</div>
      </div>
      <div class="td-params">
        <div class="td-param"><span class="td-param-label">Срок</span><span class="td-param-value">Обсуждается</span></div>
        <div class="td-param"><span class="td-param-label">Откликов</span><span class="td-param-value">${p.proposalCount || 0}</span></div>
        <div class="td-param"><span class="td-param-label">Просмотров</span><span class="td-param-value">${views}</span></div>
        <div class="td-param td-param-comm"><span class="td-param-label">Комиссия сервиса</span><span class="td-param-value td-param-zero">0%</span></div>
      </div>
      <div class="td-cta-stack">
        ${applyArea}
        ${chatBtn}
      </div>
      <div class="td-tags">
        <span class="td-tag">${esc(catName(p.category))}</span>
        ${isOpen ? '<span class="td-tag td-tag-open">Открыт</span>' : '<span class="td-tag td-tag-closed">Закрыт</span>'}
      </div>
    </div>`;

  return `
    <div class="td-shell">
      <div class="td-topbar">
        <a class="td-back" href="/tavern" data-link>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          Назад в Таверну
        </a>
        <button class="td-btn td-btn-outline td-share" id="shareProjectBtn" type="button">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          Поделиться
        </button>
      </div>
      <div class="td-grid">
        <div class="td-main">
          <div class="td-card td-project-card">
            ${headBadges}
            <h1 class="td-title">${esc(p.title)}</h1>
            ${timelineHtml}
            <div class="td-desc">${esc(p.description)}</div>
            ${zeroBanner}
          </div>
          ${clientCard}
          ${proposalsSection}
        </div>
        <div class="td-side">
          ${sideCard}
        </div>
      </div>
    </div>`;
}
function renderTavernProposalsList(projectId, proposals){
  if (!proposals.length) return '<div class="tavern-proposals-section"><h3>Отклики (0)</h3><div class="empty-state">Пока нет откликов</div></div>';
  return `
    <div class="tavern-proposals-section">
      <h3>Отклики (${proposals.length})</h3>
      ${proposals.map(pr => {
        const fr = App.user(pr.freelancerId);
        const frName = fr ? esc(fr.name) : '—';
        const frAvatarUrl = fr ? safeUrl(fr.avatar_url || fr.avatar) : '';
        const frAvatar = frAvatarUrl ? `<img class="tavern-card-avatar-img" src="${esc(frAvatarUrl)}" alt="Аватар ${esc(frName)}">` : `<div class="tavern-card-avatar-initials">${initials(frName)}</div>`;
        const statusColor = pr.status === 'pending' ? '' : (pr.status === 'accepted' ? 'var(--green)' : '#ef4444');
        return `<div class="tavern-proposal-item" data-proposal="${pr.id}">
          <div class="tavern-card-author">
            <a href="/profile/${pr.freelancerId}" data-link>${frAvatar}<span class="tavern-card-author-name">${frName}</span></a>
            <span style="color:${statusColor};font-size:13px">${pr.status === 'pending' ? 'На рассмотрении' : (pr.status === 'accepted' ? 'Принят' : 'Отклонён')}</span>
          </div>
          <div class="tavern-proposal-cover" style="white-space:pre-wrap">${esc(pr.coverLetter)}</div>
          <div class="tavern-card-meta"><strong>${fmtMoney(pr.price)}</strong></div>
        </div>`;
      }).join('')}
    </div>`;
}
function startTavernTimers(){
  if (window.tavernTimerInterval) clearInterval(window.tavernTimerInterval);
  var updateTimers = function(){
    var cards = document.querySelectorAll('.contra-card[data-expires]');
    if (!cards.length){
      if (window.tavernTimerInterval){ clearInterval(window.tavernTimerInterval); window.tavernTimerInterval = null; }
      return;
    }
    cards.forEach(function(card){
      var el = card.querySelector('.contra-timer-text');
      if (!el) return;
      el.textContent = formatTavernTimer(card.getAttribute('data-expires'), card.getAttribute('data-created'));
    });
  };
  updateTimers();
  window.tavernTimerInterval = setInterval(updateTimers, 1000);
}
export function viewTavern(params){
  setTimeout(() => incrementQuestProgress('respondTavern'), 100);
  params = params || {};
  var urlParams = new URLSearchParams(window.location.search);
  if (!params.view) params.view = urlParams.get('view');
  if (!params.project) params.project = urlParams.get('project');
  const me = App.me();
  const cat = params.cat || '';
  const q   = params.q || '';
  const min = params.min || '';
  const max = params.max || '';
  const showArchive = params.show === 'archive';
  const sview = params.view || 'browse';
  const projects = App.tavernProjects({ category: cat, q, budgetMin: min, budgetMax: max, show: showArchive ? 'archive' : 'active' });
  const myProjects = me ? App.tavernProjects({ includeExpired: true }).filter(p => String(p.clientId) === String(me.id)) : [];
  const connectsLeft = me ? (me.connectsRemaining ?? 50) : 0;
  const categoryOptions = CATS.map(function(c){ return { value: c.id, label: c.name }; });
  const sidebar = `
    <div class="tavern-sidebar">
      <h3>Фильтры</h3>
      <form id="tavernFilterForm" class="tavern-filters">
        <input class="input" name="q" placeholder="Поиск по тексту" value="${esc(q)}">
        ${renderCustomSelect('cat', categoryOptions, cat)}
        <div class="tavern-budget-row">
          <input class="input" name="min" type="number" min="0" placeholder="От, ₽" value="${esc(min)}">
          <input class="input" name="max" type="number" min="0" placeholder="До, ₽" value="${esc(max)}">
        </div>
        <label class="tavern-archive-toggle">
          <input type="checkbox" name="show" value="archive"${showArchive ? ' checked' : ''}>
          <span>Архив / истёкшие</span>
        </label>
        <button class="btn-primary" type="submit" style="width:100%">Применить</button>
        <button class="btn-ghost" type="button" id="tavernResetFilter" style="width:100%">Сбросить</button>
      </form>
      ${me && me.role === 'freelancer' ? `
        <div class="tavern-connects">
          <strong>Коннекты:</strong> <span class="tavern-connects-count">${connectsLeft}</span>
          <div class="muted small">${connectsLeft > 50 ? '50 базовых + ' + (connectsLeft - 50) + ' бонус' : 'из 50 коннектов'}</div>
          <div class="tavern-connects-bar"><div class="tavern-connects-fill" style="width:${Math.min(100, Math.round(connectsLeft/50*100))}%"></div></div>
        </div>
      ` : ''}
      ${me && myProjects.length ? `
        <div class="tavern-my-projects">
          <h4 style="margin:16px 0 8px;font-size:14px">Мои проекты (${myProjects.length})</h4>
          ${myProjects.slice(0,10).map(p => `<a class="tavern-my-link" href="/tavern?project=${p.id}" data-link>${esc(p.title)}</a>`).join('')}
        </div>
      ` : ''}
    </div>`;
  if (sview === 'project' && params.project){
    return renderTavernProjectDetail(params.project, sidebar, me);
  }
  const page = Math.max(1, Number(params.page||1));
  const perPage = 20;
  const totalPages = Math.max(1, Math.ceil(projects.length / perPage));
  const paged = projects.slice((page-1)*perPage, page*perPage);
  const content = `
    <div class="tavern-main">
      <div class="page-title"><h1>Таверна</h1><div class="muted">${showArchive ? 'Архив проектов' : 'Биржа проектов'}</div></div>
      <div class="muted small" style="margin:6px 2px 14px">Найдено: <b>${projects.length}</b></div>
      ${projects.length ? `<div class="tavern-cards">${paged.map(p => tavernProjectCard(p, me)).join('')}</div>` + paginationHtml(page, totalPages, params) : `<div class="empty-state">${showArchive ? 'Истёкших или закрытых проектов нет.' : 'Активных заданий пока нет. Создайте первый проект!'}</div>`}
    </div>`;
  return `<div class="container tavern-layout">${sidebar}${content}</div>`;
}
function paginationHtml(page, total, params){
  if (total <= 1) return '';
  const qs = new URLSearchParams();
  if (params.cat) qs.set('cat', params.cat);
  if (params.q) qs.set('q', params.q);
  if (params.min) qs.set('min', params.min);
  if (params.max) qs.set('max', params.max);
  if (params.show) qs.set('show', params.show);
  const base = '/tavern?' + qs.toString() + (qs.toString() ? '&' : '');
  let html = '<div class="tavern-pagination">';
  if (page > 1) html += `<a href="${base}page=${page-1}" data-link>‹</a>`;
  const range = 3;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= page - range && i <= page + range)) {
      html += i === page ? `<span class="tavern-page active">${i}</span>` : `<a href="${base}page=${i}" data-link>${i}</a>`;
    } else if (i === page - range - 1 || i === page + range + 1) {
      html += '<span class="tavern-page-dots">…</span>';
    }
  }
  if (page < total) html += `<a href="${base}page=${page+1}" data-link>›</a>`;
  html += '</div>';
  return html;
}


/* ---------- custom select (replaces <select>) ---------- */
export function renderCustomSelect(name, options, selectedValue, placeholder){
  placeholder = placeholder || 'Все категории';
  var currentLabel = placeholder;
  var optsHtml = '<div class="custom-select-option'+(selectedValue===''?' selected':'')+'" data-value="">'+esc(placeholder)+'</div>';
  options.forEach(function(o){
    var sel = o.value === selectedValue ? ' selected' : '';
    if (sel) currentLabel = o.label;
    optsHtml += '<div class="custom-select-option'+sel+'" data-value="'+esc(o.value)+'">'+esc(o.label)+'</div>';
  });
  return '<div class="custom-select-wrapper" data-cs-name="'+name+'">'+
    '<button class="custom-select-trigger" type="button">'+
      '<span class="cs-value">'+esc(currentLabel)+'</span>'+
      '<svg class="cs-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>'+
    '</button>'+
    '<div class="custom-select-options">'+optsHtml+'</div>'+
    '<input type="hidden" name="'+name+'" value="'+esc(selectedValue||'')+'">'+
  '</div>';
}

export function viewServices(params){
  var me = App.me();
  var cat = params.cat || '';
  var q = params.q || '';
  var min = params.min || '';
  var max = params.max || '';
  var items = App.state.services.filter(function(s){
    if (cat && s.category !== cat) return false;
    if (q && !(s.title.toLowerCase().includes(q.toLowerCase()) || s.description.toLowerCase().includes(q.toLowerCase()))) return false;
    var minN = Number(min)||0, maxN = Number(max)||Infinity;
    if (s.price < minN || s.price > maxN) return false;
    return true;
  });
  return '<div class="container">'+
    '<div class="page-title">'+
      '<h1>Услуги фрилансеров</h1>'+
      '<button class="btn-primary" id="btnNewService">+ Добавить услугу</button>'+
    '</div>'+
    '<div class="card">'+
      '<form id="filterForm" class="row" style="gap:12px;flex-wrap:wrap" onsubmit="event.preventDefault(); return false;">'+
        '<input class="input" name="q" placeholder="Поиск" value="'+esc(q)+'" style="flex:1;min-width:240px">'+
        renderCustomSelect('cat', CATS.map(function(c){ return { value: c.id, label: c.name }; }), cat)+
        '<input class="input" name="min" type="number" placeholder="Цена от" value="'+esc(min)+'" style="width:140px">'+
        '<input class="input" name="max" type="number" placeholder="Цена до" value="'+esc(max)+'" style="width:140px">'+
        '<button class="btn-primary" type="submit">Применить</button>'+
        '<button class="btn-ghost" type="button" id="resetFilters">Сбросить</button>'+
      '</form>'+
    '</div>'+
    '<div class="muted small" style="margin:6px 2px 14px">Найдено: <b>'+items.length+'</b></div>'+
    (items.length ? '<div class="svc-grid stagger-list">'+items.map(serviceCard).join('')+'</div>' : emptyState('Услуг по фильтрам не нашлось.'))+
  '</div>';
}

/* ---------- viewTask, viewService ---------- */
export function viewTask(id){
  const loading = !App.state.isLoaded || App.state.loadingTask === id;
  var t = App.task(id);
  if (!t && !loading && !App.state._taskNotFound?.[id]) {
    App.ensureTaskAndClient(id);
    return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid var(--t-line);border-top-color:var(--green);border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загрузка...</div></div>';
  }
  if (loading) return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid var(--t-line);border-top-color:var(--green);border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загрузка...</div></div>';
  if (!t) return '<div class="container" style="padding:60px 0;text-align:center">' + emptyState('Задание не найдено или у вас нет к нему доступа', '<a class="btn-primary" href="/tavern" data-link>← Все задания</a>') + '</div>';

  var u = App.user(t?.clientId);
  if (t?.clientId && !u && !App.state._loadedProfileIds?.[t?.clientId]) {
    App.ensureProfileById(t?.clientId);
  }
  var me = App.me();
  var responses = App.state.responses.filter(function(r){ return r && String(r?.taskId) === String(id); });
  var own = me && u && String(me?.id) === String(u?.id);
  return '<div class="container">'+
    '<a class="btn-ghost" href="/tavern" data-link>← Все задания</a>'+
    '<div class="card" style="margin-top:8px">'+
      '<div class="between" style="margin-bottom:8px">'+
        '<span class="chip">'+esc(catName(t?.category))+'</span>'+
        '<span class="muted small">'+fmtDateTime(t?.createdAt)+'</span>'+
      '</div>'+
      '<h1 style="margin:4px 0 8px">'+esc(t?.title || 'Без названия')+'</h1>'+
      '<p style="margin:0 0 18px;color:var(--t-text)">'+esc(t?.description || '')+'</p>'+
      '<div class="between">'+
        '<div class="row">'+
          aviHTML(u)+
          '<div>'+
            '<div style="font-weight:600">'+esc(u ? u?.name : '—')+'</div>'+
            '<a class="small" href="/profile/'+(u?.id || t?.clientId || '')+'" data-link>профиль заказчика</a>'+
          '</div>'+
        '</div>'+
        '<div style="text-align:right">'+
          '<div class="muted small">Бюджет</div>'+
          '<div class="price" style="font-size:22px">'+fmtMoney(t?.budget)+'</div>'+
          (own
            ? '<button class="btn-outline btn-sm" id="deleteTask" style="margin-top:6px">Удалить</button>'
            : '<div class="row" style="gap:8px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap">'+
                '<a class="btn-outline" href="/offer/'+(t?.id || '')+'" data-link>Предложить услугу</a>'+
                '<button class="btn-primary" id="respondCta">Откликнуться</button>'+
              '</div>')+
        '</div>'+
      '</div>'+
    '</div>'+
    '<h3>Отклики ('+responses.length+')</h3>'+
    (responses.length ? responses.map(function(r){
      var f = App.user(r?.freelancerId);
      if (r?.freelancerId && !f && !App.state._loadedProfileIds?.[r?.freelancerId]) {
        App.ensureProfileById(r?.freelancerId);
      }
      return '<div class="card flat" style="margin-bottom:10px">'+
        '<div class="row" style="align-items:flex-start">'+
          aviHTML(f)+
          '<div style="flex:1">'+
            '<div class="between"><a href="/profile/'+(f?.id || r?.freelancerId || '')+'" data-link><b>'+esc(f ? f?.name : 'Фрилансер')+'</b></a><span class="muted small">'+fmtDateTime(r?.createdAt)+'</span></div>'+
            '<div style="margin-top:4px">'+esc(r?.message || '')+'</div>'+
          '</div>'+
          (own ? '<button class="btn-outline btn-sm" data-msg-user="'+(f?.id || r?.freelancerId || '')+'">Написать</button>' : '')+
        '</div>'+
      '</div>';
    }).join('') : emptyState('Откликов пока нет — будьте первым!'))+
    (function(){
      var proposals = App.proposalsForProject ? App.proposalsForProject(t?.id) : [];
      if (!proposals.length) return '';
      return '<h3 style="margin-top:24px">Предложения услуг ('+proposals.length+')</h3>'+
        proposals.map(function(p){
          var f = App.user(p?.freelancerId);
          if (p?.freelancerId && !f && !App.state._loadedProfileIds?.[p?.freelancerId]) {
            App.ensureProfileById(p?.freelancerId);
          }
          return '<div class="card flat" style="margin-bottom:10px">'+
            '<div class="row" style="align-items:flex-start">'+
              aviHTML(f)+
              '<div style="flex:1;min-width:0">'+
                '<div class="between" style="gap:8px;flex-wrap:wrap">'+
                  '<a href="/profile/'+(f?.id || p?.freelancerId || '')+'" data-link><b>'+esc(f ? f?.name : '—')+'</b></a>'+
                  '<span class="muted small">'+fmtDateTime(p?.createdAt)+'</span>'+
                '</div>'+
                '<div style="margin:4px 0;font-weight:600">'+esc(p?.title || '')+'</div>'+
                '<div class="proposal-desc-preview">'+sanitiseRichText(p?.description || '')+'</div>'+
                '<div class="row" style="gap:14px;flex-wrap:wrap;margin-top:6px;color:var(--t-text)">'+
                  '<span><b>'+fmtMoney(p?.price)+'</b></span>'+
                  '<span class="muted small">Срок: '+esc(p?.deadline || '')+'</span>'+
                  (p?.videoUrl && safeUrl(p.videoUrl) ? '<a class="small" href="'+esc(safeUrl(p.videoUrl))+'" target="_blank" rel="noopener">📹 Видео-визитка</a>' : '')+
                '</div>'+
              '</div>'+
              (own ? '<button class="btn-outline btn-sm" data-msg-user="'+(f?.id || p?.freelancerId || '')+'">Написать</button>' : '')+
            '</div>'+
            (p?.videoUrl && safeUrl(p.videoUrl) ? '<video class="proposal-video" src="'+esc(safeUrl(p.videoUrl))+'" controls preload="metadata" style="margin-top:10px;max-width:480px;width:100%;border-radius:8px"></video>' : '')+
          '</div>';
        }).join('');
    })()+
  '</div>';
}

export function viewService(id){
  const loading = !App.state.isLoaded || App.state.loadingService === id;
  var s = App.service(id);
  if (!s && !loading && !App.state._serviceNotFound?.[id]) {
    App.ensureServiceAndProfile(id);
    return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid var(--t-line);border-top-color:var(--green);border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загрузка...</div></div>';
  }
  if (loading) return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid var(--t-line);border-top-color:var(--green);border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загрузка...</div></div>';
  if (!s) return '<div class="container" style="padding:60px 0;text-align:center">' + emptyState('Услуга не найдена или у вас нет к ней доступа', '<a class="btn-primary" href="/services" data-link>← Все услуги</a>') + '</div>';

  var f = App.user(s?.freelancerId);
  if (s?.freelancerId && !f && !App.state._loadedProfileIds?.[s?.freelancerId]) {
    App.ensureProfileById(s?.freelancerId);
  }
  var me = App.me();
  var own = me && f && String(me?.id) === String(f?.id);
  return '<div class="container">'+
    '<a class="btn-ghost" href="/services" data-link>← Все услуги</a>'+
    '<div class="card" style="margin-top:8px">'+
      '<div class="between" style="margin-bottom:8px">'+
        '<span class="chip">'+esc(catName(s?.category))+'</span>'+
        '<span class="muted small">'+fmtDateTime(s?.createdAt)+'</span>'+
      '</div>'+
      '<h1 style="margin:4px 0 8px">'+esc(s?.title || 'Без названия')+'</h1>'+
      '<p style="color:var(--t-text);margin:0 0 16px">'+esc(s?.description || '')+'</p>'+
      '<div class="between">'+
        '<a class="row" href="/profile/'+(f?.id || s?.freelancerId || '')+'" data-link style="text-decoration:none">'+
          aviHTML(f,'lg')+
          '<div>'+
            '<div style="font-weight:600;color:var(--t-text)">'+esc(f ? f?.name : 'Фрилансер')+'</div>'+
            '<div class="muted small">'+esc(f?.specialization||'Фрилансер ShiLOT')+'</div>'+
          '</div>'+
        '</a>'+
        '<div style="text-align:right">'+
          '<div class="muted small">Стоимость</div>'+
          '<div class="price" style="font-size:24px">'+fmtMoney(s?.price)+'</div>'+
          (own
            ? '<button class="btn-outline btn-sm" id="deleteService" style="margin-top:6px">Удалить</button>'
            : '<button class="btn-primary" id="orderCta" style="margin-top:6px">Заказать</button>')+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}
export function viewOrders(query){
  var me = App.me();
  if (!me) return '<div class="container">'+emptyState('Авторизуйтесь для просмотра заказов','<a class="btn-primary" onclick="window.navigate(\'#login\')">Войти</a>')+'</div>';
  var orders = App.state.orders.filter(function(o){ return String(o.clientId) === String(me.id) || String(o.freelancerId) === String(me.id); });
  var totalSpent = orders.filter(function(o){ return String(o.clientId) === String(me.id) && o.status === 'completed'; }).reduce(function(s,o){ return s+(o.amount||o.total||0); },0);
  var totalEarned = orders.filter(function(o){ return String(o.freelancerId) === String(me.id) && o.status === 'completed'; }).reduce(function(s,o){ return s+(o.amount||o.total||0); },0);
  var statusCounts = {active:0,completed:0,pending:0,review:0,negotiation:0,cancelled:0};
  orders.forEach(function(o){ if (statusCounts[o.status] !== undefined) statusCounts[o.status]++; });
  return '<div class="container"><div class="orders-page">'+
    '<div class="orders-header"><h1 style="margin:0">📋 Мои заказы</h1>'+
    '<div class="orders-tabs">'+
    ['all','active','pending','review','negotiation','completed','cancelled'].map(function(s){
      return '<button class="tab-btn'+(s==='all'?' active':'')+'" data-status="'+s+'">'+({all:'Все','active':'Активные '+(statusCounts.active||''),'pending':'Ожидают '+(statusCounts.pending||''),'review':'На проверке '+(statusCounts.review||''),'negotiation':'Обсуждение','completed':'Завершённые','cancelled':'Отменённые'}[s])+'</button>';
    }).join('')+
    '</div></div>'+
    '<div class="orders-stats">'+
    '<div class="stat-card"><span class="stat-val">₽'+totalSpent.toLocaleString()+'</span><span class="stat-lbl">Потрачено</span></div>'+
    '<div class="stat-card"><span class="stat-val">₽'+totalEarned.toLocaleString()+'</span><span class="stat-lbl">Заработано</span></div>'+
    '<div class="stat-card"><span class="stat-val">'+orders.length+'</span><span class="stat-lbl">Всего заказов</span></div>'+
    '</div>'+
    '<div class="orders-list">'+
    (orders.length ? orders.map(function(o){ return orderCard(o); }).join('') : emptyState('Заказов пока нет'))+
    '</div></div></div>';
}
function _profileImgSrc(url){
  if (!url) return ''
  return 'src="'+esc(url)+'" onload="this.classList.add(\'loaded\')" onerror="this.classList.add(\'loaded\')"'
}
export function viewProfile(id){
  const loading = !App.state.isLoaded || App.state._loadedProfileIds?.[id] === 'loading';
  var cached = null; try { cached = App._restoreProfile ? App._restoreProfile() : null } catch(_){}
  var u = App.user(id);
  if (!u && cached && String(id) === String(App.state.session)) {
    u = { id: App.state.session, name: cached.name, avatar: cached.avatar, cover_url: cached.cover_url, role: 'freelancer', bio: '', specialization: '', rating: 0, reviews_count: 0, orders_done: 0, orders_total: 0, lastSeen: 0, activity_status: 'free' };
  }
  if (!u && !loading && !App.state._loadedProfileIds?.[id]) {
    App.ensureProfileById(id);
    return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid var(--t-line);border-top-color:var(--green);border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загрузка...</div></div>';
  }
  if (loading) return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid var(--t-line);border-top-color:var(--green);border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загрузка...</div></div>';
  if (!u) return '<div class="container" style="padding:60px 0;text-align:center">' + emptyState('Пользователь не найден или удалён', '<a class="btn-primary" href="/freelancers" data-link>← Исполнители</a>') + '</div>';

  const me = App.me();
  if (me && String(me.id) !== String(id) && u?.role === 'freelancer') incrementQuestProgress('viewProfiles');
  const own = me && String(me?.id) === String(id);
  const m = App.metrics(id) || {};
  const services = App.state.services.filter(s => s && String(s?.freelancerId) === String(id));
  const reviews = App.reviewsFor(id) || [];
  const portfolio = App.portfolioFor(id) || [];
  const safeAvatar = safeUrl(u?.avatar);
  const safeCover = safeUrl(u?.cover_url);
  var avatarImg = safeAvatar ? '<img '+_profileImgSrc(safeAvatar)+' alt="'+esc(u?.name)+'">' : '<span class="avi-initial">'+esc(initials(u?.name))+'</span>';
  var coverImg = safeCover ? '<img '+_profileImgSrc(safeCover)+' alt="Обложка">' : '';
  return `
  <div class="container">
    <div class="card" style="padding:0;overflow:hidden">
      <div class="profile-cover">
        ${coverImg}
        ${own ? `<button class="cover-edit" id="uploadCover"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>Изменить обложку</button>` : ''}
      </div>
      <div class="profile-header">
        <div class="avatar-xl">${avatarImg}</div>
        <div class="profile-info-block">
          <h1 class="profile-name">${esc(u?.name || 'Пользователь')} <span class="profile-status-badge"><span class="status-indicator-dot ${u?.activity_status === 'busy' ? 'status-busy' : u?.activity_status === 'dota' ? 'status-dota' : 'status-free'}"></span><span class="status-text-label">${u?.activity_status === 'busy' ? 'Занят работой' : u?.activity_status === 'dota' ? 'В игре (Dota 2)' : 'Свободен для заказов'}</span></span></h1>
          <div class="profile-meta-main">
            <span class="profile-specialization">${esc(u?.specialization || (u?.role==='client'?'Заказчик':'Фрилансер'))}</span>
            <span class="profile-role-badge ${u?.role}">${u?.role==='client'?'Заказчик':'Фрилансер'}</span>
          </div>
          <div class="profile-meta-details">
            <div class="meta-detail-item profile-join-date">
              <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
              </svg>
              <span>на ShiLOT с ${u?.createdAt ? new Date(u.createdAt).toLocaleDateString('ru-RU', {month:'long',year:'numeric'}) : 'недавно'}</span>
            </div>
            <span class="meta-separator">|</span>
            <div class="meta-detail-item profile-stars-wrap">
              <div class="rating-stars">${stars(m.ratingAvg || 0)}</div>
              <span class="rating-count">(${m.reviewsCount || 0} ${reviewsWord(m.reviewsCount || 0)})</span>
            </div>
            <span class="meta-separator">|</span>
            <div class="meta-detail-item">
              Заказов выполнено: <strong class="highlight-val">${m.ordersDone || 0} из ${m.ordersTotal || 0}</strong>
            </div>
            <span class="meta-separator">|</span>
            <div class="meta-detail-item">
              Успешность: <strong class="highlight-val">${m.completionRate || 100}%</strong>
            </div>
          </div>
          <p style="margin:6px 0 0;color:var(--t-muted)">${esc(u?.bio || '')}</p>
        </div>
      </div>
      <div class="profile-actions">
        ${own ? `<button class="btn-outline" id="editProfile">Редактировать</button>` : (me ? `<button class="btn-primary" id="msgUser">Написать</button> <button class="btn-bookmark ${App.isBookmarked('freelancer', u?.id)?'on':''}" data-bookmark="freelancer|${u?.id}" title="${App.isBookmarked('freelancer', u?.id)?'В избранном':'В избранное'}">${App.isBookmarked('freelancer', u?.id)?'★':'☆'}</button>` : '')}
      </div>
    </div>
    ${u?.role==='freelancer' ? `
      <h2 style="margin-top:24px">Услуги (${services.length})</h2>
      ${services.length ? `<div class="svc-grid">${services.map(serviceCard).join('')}</div>` : emptyState(own?'Вы пока не добавили услуги':'У этого фрилансера пока нет услуг', own?'<a class="btn-primary" href="/me?tab=services" data-link>Добавить услугу</a>':'')}
    `:''}
    <div class="portfolio-section">
      <div class="between" style="margin-bottom:14px">
        <h2 style="margin:0">Портфолио (${portfolio.length})</h2>
        ${own ? `<button class="btn-primary btn-sm" id="addPortfolio">+ Добавить</button>` : ''}
      </div>
      ${portfolio.length ? `<div class="portfolio-grid">${portfolio.map((p, i) => {
        const imgs = (p?.imageUrls && p?.imageUrls.length) ? p.imageUrls : (p?.imageUrl ? [p.imageUrl] : []);
        const cover = safeUrl(imgs[0] || '');
        const pUrl = safeUrl(p?.projectUrl);
        return `
        <div class="portfolio-item" data-portfolio="${p?.id}" data-portfolio-uid="${id}" style="animation-delay:${i * 0.05}s">
          <div class="p-cover">
            ${cover ? `<img src="${esc(cover)}" alt="${esc(p?.title)}" loading="lazy" decoding="async" onload="this.classList.add('loaded')" onerror="this.classList.add('loaded')">` : '<div style="width:100%;height:100%;background:var(--t-surface-2);display:flex;align-items:center;justify-content:center;color:var(--t-muted);font-size:13px">Нет изображения</div>'}
            ${imgs.length > 1 ? `<span class="p-count">📷 ${imgs.length}</span>` : ''}
            <div class="p-overlay">
              <div class="p-title">${esc(p?.title)}</div>
              ${p?.description ? `<div class="p-desc">${esc(p?.description)}</div>` : ''}
              ${pUrl ? `<a href="${esc(pUrl)}" target="_blank" rel="noopener" style="font-size:12px;color:rgba(255,255,255,.85);margin:2px 0 0;display:inline-block">🔗 Открыть проект</a>` : ''}
              ${own ? `<div class="p-actions"><button class="btn-outline btn-sm" data-delete-portfolio="${p?.id}">Удалить</button></div>` : ''}
            </div>
          </div>
        </div>`;
      }).join('')}` : `<div class="portfolio-empty">${own ? 'Вы ещё не добавили работы в портфолио' : 'Портфолио пока пусто'}</div>`}
    </div>
    <h2 style="margin-top:24px">Отзывы (${reviews.length})</h2>
    <div class="card">
      ${reviews.length ? reviews.map(r => {
        const c = App.user(r?.reviewerId);
        if (r?.reviewerId && !c && !App.state._loadedProfileIds?.[r?.reviewerId]) {
          App.ensureProfileById(r?.reviewerId);
        }
        const roleLabel = r?.targetRole === 'client' ? ' (фрилансер)' : ' (заказчик)';
        return `<div class="review">
          <div class="top">${aviHTML(c)}<div><div class="name">${esc(c ? c?.name : 'Пользователь')}${roleLabel}</div><div class="muted small">${fmtDateTime(r?.createdAt)}</div></div><div class="spacer"></div><div class="stars">${stars(r?.rating)}</div></div>
          <div class="text">${esc(r?.text)}</div>
        </div>`;
      }).join('') : `<div class="muted">Отзывов пока нет.</div>`}
    </div>
  </div>`;
}

export function viewMe(tabParam){
  const me = App.me();
  if (!me) return `<div class="container">${emptyState('Войдите, чтобы открыть личный кабинет','<button class="btn-primary" id="reqLogin">Войти</button>')}</div>`;
  const urlTab = typeof parsePath === 'function' ? parsePath().params.tab : null;
  const tab = (tabParam || urlTab || (me.role === 'freelancer' ? 'services' : 'orders')).replace('withdrawals', 'transactions');
  const m = App.metrics(me.id);
  const myOrders = App.state.orders.filter(o => String(o.clientId) === String(me.id) || String(o.freelancerId) === String(me.id));
  const myServices = App.state.services.filter(s => String(s.freelancerId) === String(me.id));
  const myTasks = App.state.tasks.filter(t => String(t.clientId) === String(me.id));
  const myResponses = App.state.responses.filter(r => String(r.freelancerId) === String(me.id));
  var pushSub = false; try { pushSub = !!localStorage.getItem('push_sub') } catch(_){}
  return `
  <div class="container">
    <div class="page-title">
      <h1>Личный кабинет</h1>
      <div class="row" style="gap:8px">
        <a class="btn-outline" href="/profile/${me.id}" data-link>Открыть профиль</a>
        <button class="btn-primary" id="editProfile">Редактировать профиль</button>
      </div>
    </div>
    <div class="metric-tiles">
      <div class="tile"><div class="label">Заказов</div><div class="value">${m.ordersTotal}</div></div>
      <div class="tile"><div class="label">Выполнено</div><div class="value">${m.ordersDone}</div></div>
      <div class="tile"><div class="label">% выполненных</div><div class="value">${m.completionRate}%</div></div>
      <div class="tile"><div class="label">Средний рейтинг</div><div class="value">${m.ratingAvg||'—'} ★</div></div>
    </div>
    <div class="notif-settings-block">
      <div class="notif-settings-header">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span class="notif-settings-title">Настройки уведомлений</span>
      </div>
      <div class="notif-settings-sub">Управляйте уведомлениями по каждому типу событий</div>
      <div class="notif-grid">
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.order)!==false?' active':''}">
          <input type="checkbox" data-notif="orders"${(me.notifPrefs&&me.notifPrefs.order)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">📋 Заказы</strong><span class="notif-card-body">Новые заказы, изменения статусов</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.proposal)!==false?' active':''}">
          <input type="checkbox" data-notif="responses"${(me.notifPrefs&&me.notifPrefs.proposal)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">📝 Отклики</strong><span class="notif-card-body">Новые отклики на ваши заказы</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.message)!==false?' active':''}">
          <input type="checkbox" data-notif="messages"${(me.notifPrefs&&me.notifPrefs.message)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">💬 Сообщения</strong><span class="notif-card-body">Новые сообщения в чатах</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.review)!==false?' active':''}">
          <input type="checkbox" data-notif="reviews"${(me.notifPrefs&&me.notifPrefs.review)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">⭐ Отзывы</strong><span class="notif-card-body">Новые отзывы о вашей работе</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.system)!==false?' active':''}">
          <input type="checkbox" data-notif="system"${(me.notifPrefs&&me.notifPrefs.system)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">🔔 Системные</strong><span class="notif-card-body">Платёжные и системные уведомления</span></div>
        </label>
      </div>
      <label class="notif-push-card${pushSub?' active':''}">
        <input type="checkbox" data-notif="push"${pushSub?' checked':''}>
        <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
        <div class="notif-card-content">
          <strong class="notif-card-title">📲 Push-уведомления</strong>
          <span class="notif-card-body">Мгновенные уведомления на устройство через браузер</span>
        </div>
      </label>
    </div>
    <div class="card">
      <div class="tabs">
        <button class="tab ${tab==='orders'?'active':''}" data-tab="orders">Мои заказы</button>
        <button class="tab ${tab==='services'?'active':''}" data-tab="services">Мои услуги</button>
        <button class="tab ${tab==='tasks'?'active':''}" data-tab="tasks">Мои задания</button>
        <button class="tab ${tab==='responses'?'active':''}" data-tab="responses">Мои отклики</button>
        <button class="tab ${tab==='transactions'?'active':''}" data-tab="transactions">Транзакции</button>
      </div>
      <div id="tabContent">
        ${tab==='orders'    ? meOrders(myOrders, me) : ''}
        ${tab==='services'  ? meServices(myServices, me) : ''}
        ${tab==='tasks'     ? meTasks(myTasks, me) : ''}
        ${tab==='responses' ? meResponses(myResponses, me) : ''}
        ${tab==='transactions' ? '<div id="myTransactions"><div class="muted" style="text-align:center;padding:20px">Загрузка...</div></div>' : ''}
      </div>
    </div>
  </div>`;
}
function autoCloseBannerHTML(o, isFree){
  if (o.status !== 'under_review' || !o.autoCloseAt) return '';
  const now = Date.now();
  const ms = o.autoCloseAt - now;
  const total = (o.autoCloseDays || 3) * 24 * 60 * 60 * 1000;
  const elapsed = Math.max(0, total - Math.max(0, ms));
  const pct = Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
  const overdue = ms <= 0;
  const color = overdue ? '#EF4444' : (pct >= 80 ? '#F97316' : (pct >= 50 ? '#D97706' : 'var(--green)'));
  const text = overdue ? '⏳ Авто-закрытие выполняется…' : formatCountdown(ms);
  const remaining = overdue ? '' : 'до авто-закрытия';
  const hint = isFree
    ? `Клиент должен принять работу${overdue ? ' (время вышло)' : ' до ' + fmtDateTime(o.autoCloseAt)}, иначе заказ закроется автоматически и деньги переведутся вам.`
    : `Если не примете работу${overdue ? ' (время вышло)' : ' до ' + fmtDateTime(o.autoCloseAt)}, заказ закроется автоматически в пользу исполнителя. Можно открыть спор.`;
  return `
    <div class="auto-close-banner" data-deadline="${o.autoCloseAt}" style="margin-top:8px;padding:10px 12px;border-radius:10px;background:${overdue?'rgba(239,68,68,.1)':'rgba(245,158,11,.1)'};border:1px solid ${overdue?'rgba(239,68,68,.28)':'rgba(245,158,11,.28)'};font-size:13px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="color:${color}">⚡ ${text} ${remaining}</strong>
        <span class="auto-close-banner-meta" style="color:${color};font-size:12px">${overdue ? 'проверяем…' : pct + '%'}</span>
      </div>
      <div style="height:6px;background:var(--t-line);border-radius:3px;margin-top:6px;overflow:hidden">
        <div class="auto-close-bar" style="width:${pct}%;height:100%;background:${color};transition:width .3s"></div>
      </div>
      <div class="small" style="margin-top:6px;color:var(--t-text);opacity:.85">${esc(hint)}</div>
    </div>`;
}
export function meOrders(orders, me){
  if (!orders.length) return emptyState('Заказов пока нет');
  const statusLabels = {
    created:'Ожидает оплаты', paid_escrow:'Оплачено (эскроу)',
    in_progress:'В работе', under_review:'На проверке',
    completed:'Завершён', cancelled:'Отменён', disputed:'Спор',
  };
  const statusHints = {
    created:'Оплатите заказ через PayGate',
    paid_escrow:'Средства в эскроу. Ожидайте начала работы.',
    in_progress:'Исполнитель работает над заказом.',
    under_review:'Исполнитель сдал работу. Проверьте и примите.',
    completed:'Заказ завершён. Оставьте отзыв!',
    cancelled:'Заказ отменён. Средства возвращены.',
    disputed:'Открыт спор. Админ разберётся.',
  };
  const html = orders.map(o => {
    const isFree = String(me.id) === String(o.freelancerId);
    const other = App.user(isFree ? o.clientId : o.freelancerId);
    const canPay = !isFree && o.status === 'created';
    const canStart = isFree && o.status === 'paid_escrow';
    const canDeliver = isFree && (o.status === 'in_progress' || o.status === 'under_review');
    const canApprove = !isFree && o.status === 'under_review';
    const canDispute = o.status === 'paid_escrow' || o.status === 'in_progress' || o.status === 'under_review';
    const canCancel = o.status !== 'completed' && o.status !== 'cancelled' && o.status !== 'disputed';
    const canReviewClient = isFree && o.status === 'completed' && !App.state.reviews.some(r => String(r.orderId) === String(o.id) && String(r.reviewerId) === String(me.id) && r.targetRole === 'client');
    const canReviewFl = !isFree && o.status === 'completed' && !App.state.reviews.some(r => String(r.orderId) === String(o.id) && String(r.reviewerId) === String(me.id) && r.targetRole === 'freelancer');
    const statusColor = {
      created:'rgba(245,158,11,.14),#D97706', paid_escrow:'var(--green-l),var(--green)',
      in_progress:'var(--t-surface-2),var(--t-text)', under_review:'rgba(139,92,246,.14),#8B5CF6',
      completed:'var(--green-l),var(--green)', cancelled:'rgba(239,68,68,.14),#EF4444',
      disputed:'rgba(245,158,11,.16),#D97706',
    };
    const [bg, fg] = (statusColor[o.status]||'var(--t-surface-2),var(--t-text)').split(',');
    const escrowBadge = o.escrowAmount > 0 && o.status !== 'completed' && o.status !== 'cancelled'
      ? `<span class="chip" style="background:rgba(14,165,233,.14);color:var(--ice-cyan);font-size:11px">🛡️ Эскроу ${fmtMoney(o.escrowAmount)}</span>` : '';
    const autoClosedBadge = o.closedAt && o.status === 'completed'
      ? `<span class="chip" style="background:rgba(245,158,11,.14);color:#D97706;font-size:11px">⚡ Авто-закрыт</span>` : '';
    const deliverLabel = o.status === 'under_review' ? '🔁 Сдать заново' : '📤 Сдал работу';
    return `
      <div class="list-card" style="margin-bottom:10px">
        ${aviHTML(other)}
        <div class="body">
          <div class="title">${esc(o.title)}</div>
          <div class="meta">
            <span class="card-badge" style="background:${bg};color:${fg}">${statusLabels[o.status]||o.status}</span>
            ${escrowBadge}
            ${autoClosedBadge}
            <span>${isFree?'Заказчик':'Исполнитель'}: <b>${esc(other?other.name:'—')}</b></span>
            <span>${fmtDateTime(o.createdAt)}</span>
          </div>
          <div class="muted small" style="margin-top:4px">${statusHints[o.status]||''}</div>
          ${autoCloseBannerHTML(o, isFree)}
          ${o.disputeReason ? `<div class="small" style="margin-top:4px;color:#D97706">⚠ Причина спора: ${esc(o.disputeReason)}</div>` : ''}
          <div class="time-tracking small muted" data-order="${o.id}" style="margin-top:4px;font-size:11px"></div>
          ${App.state.reviews.filter(r=>String(r.orderId)===String(o.id)).map(r=>`<span>★ ${r.rating}</span>`).join('')}
        </div>
        <div class="right">
          <div class="price">${fmtMoney(o.price)}</div>
          <div class="row" style="gap:6px">
            ${canPay   ? `<button class="btn-primary btn-sm" data-pay="${o.id}">💳 Оплатить</button>`:''}
            ${canStart  ? `<button class="btn-primary btn-sm" data-status="${o.id}|in_progress">✅ Принять в работу</button>`:''}
            ${canDeliver ? `<button class="btn-primary btn-sm" data-deliver="${o.id}">${deliverLabel}</button>`:''}
            ${canApprove ? `<button class="btn-primary btn-sm" data-accept="${o.id}">✔ Принять и завершить</button>`:''}
            ${canDispute ? `<button class="btn-outline btn-sm" data-dispute="${o.id}" style="color:#D97706;border-color:rgba(245,158,11,.45)">⚠ Оспорить</button>` : ''}
            ${canReviewFl ? `<button class="btn-primary btn-sm" data-review="${o.id}|freelancer">Оставить отзыв</button>`:''}
            ${canReviewClient ? `<button class="btn-outline btn-sm" data-review="${o.id}|client">Оценить заказчика</button>`:''}
            ${o.chatId || true ? `<button class="btn-outline btn-sm" data-msg-user="${other.id}">💬 Чат</button>` : ''}
            ${(canStart || canDeliver || o.status === 'in_progress' || o.status === 'under_review') && isFree ? `<button class="btn-outline btn-sm timer-btn" data-timer="${o.id}" data-running="${localStorage.getItem('timer_'+o.id) ? '1' : '0'}">${localStorage.getItem('timer_'+o.id) ? '⏹ Стоп' : '⏱ Старт'}</button>` : ''}
          </div>
        </div>
      </div>`;
  }).join('');
  return '<div class="stagger-list">' + html + '</div>';
}
export function meServices(services, me){
  return `
    <div class="row" style="margin-bottom:10px;justify-content:flex-end">
      <button class="btn-primary btn-sm" id="btnNewService">+ Добавить услугу</button>
    </div>
    ${services.length ? `<div class="svc-grid stagger-list">${services.map(s => `${serviceCard(s)}`).join('')}</div>` : emptyState('Вы ещё не добавили услуги')}
  `;
}
export function meTasks(tasks, me){
  return `
    <div class="row" style="margin-bottom:10px;justify-content:flex-end">
      <button class="btn-primary btn-sm" id="btnNewTask">+ Разместить задание</button>
    </div>
    ${tasks.length ? `<div class="stagger-list">${tasks.map(t => taskCard(t)).join('')}</div>` : emptyState('Вы ещё не размещали заданий')}
  `;
}
export function meResponses(rs, me){
  if (!rs.length) return emptyState('Откликов пока нет');
  return rs.map(r => {
    const t = App.task(r.taskId); if (!t) return '';
    const u = App.user(t.clientId);
    return `<div class="list-card">
      ${aviHTML(u)}
      <div class="body">
        <div class="title" data-go="/task/${t.id}">${esc(t.title)}</div>
        <div class="meta"><span>Заказчик: <b>${esc(u?u.name:'—')}</b></span><span>${fmtDateTime(r.createdAt)}</span></div>
        <div style="margin-top:6px;color:var(--t-text)">${esc(r.message)}</div>
      </div>
      <div class="right">
        <div class="price">${fmtMoney(t.budget)}</div>
        ${u ? `<button class="btn-outline btn-sm" data-msg-user="${u.id}">Открыть чат</button>` : ''}
      </div>
    </div>`;
  }).join('');
}
const INFO_PAGES = {
  'about': {
    title: 'О проекте',
    lead: 'ShiLOT — это российский фриланс-маркетплейс нового поколения, где встречаются заказчики и исполнители из самых разных профессий.',
    body: `
      <p>Мы делаем сделки между фрилансерами и заказчиками простыми, быстрыми и понятными. Заказчик получает исполнителя за пару кликов, фрилансер — стабильный поток заказов и понятные правила работы.</p>
      <h3>Наши принципы</h3>
      <ul>
        <li><b>Прозрачность.</b> Цена и сроки видны до начала работы — никаких скрытых платежей.</li>
        <li><b>Скорость.</b> Откликнуться на задание или заказать услугу можно за минуту.</li>
        <li><b>Доверие.</b> Рейтинги и отзывы помогают принимать взвешенные решения.</li>
      </ul>
      <h3>Что у нас есть</h3>
      <ul>
        <li><a href="/tavern" data-link>Таверна проектов</a> — заказчики публикуют задачи, фрилансеры откликаются.</li>
        <li><a href="/services" data-link>Магазин услуг</a> — готовые предложения от исполнителей по фиксированной цене.</li>
        <li>Личный кабинет с заказами, услугами, метриками и отзывами.</li>
        <li>Realtime-чат между сторонами сделки.</li>
      </ul>
    `,
  },
  'terms': {
    title: 'Пользовательское соглашение',
    lead: 'Используя сервис ShiLOT, вы соглашаетесь с условиями ниже.',
    body: `
      <h3>1. Общие положения</h3>
      <p>Настоящее соглашение регулирует отношения между ООО «ShiLOT» (далее — «сервис») и пользователем — заказчиком или исполнителем — при использовании платформы.</p>
      <h3>2. Права и обязанности</h3>
      <p>Пользователь обязуется размещать достоверную информацию, соблюдать условия сделок и законодательство РФ. Сервис обязуется обеспечивать стабильную работу платформы и сохранность данных.</p>
      <h3>3. Сделки и расчёты</h3>
      <p>Все сделки заключаются напрямую между заказчиком и исполнителем. Сервис не несёт ответственности за предмет сделки и качество исполнения, но предоставляет инструменты для разрешения споров.</p>
      <h3>4. Ответственность</h3>
      <p>Сервис не несёт ответственности за прямые или косвенные убытки, возникшие в результате использования платформы, за исключением случаев, прямо предусмотренных законодательством.</p>
      <h3>5. Изменения</h3>
      <p>Сервис может изменять условия соглашения. Актуальная версия публикуется на этой странице.</p>
    `,
  },
  'privacy': {
    title: 'Политика конфиденциальности',
    lead: 'Мы уважаем вашу приватность и обрабатываем персональные данные в соответствии с требованиями законодательства РФ.',
    body: `
      <h3>Какие данные мы собираем</h3>
      <ul>
        <li>Email и имя — при регистрации.</li>
        <li>Аватар, био, специализация — если вы их указали.</li>
        <li>Содержимое заданий, услуг, сообщений и откликов.</li>
        <li>Технические данные: время онлайн, IP-адрес сессии.</li>
      </ul>
      <h3>Зачем это нужно</h3>
      <ul>
        <li>Обеспечить работу платформы (вход, профиль, сделки, чат).</li>
        <li>Предотвращать злоупотребления и обеспечивать безопасность.</li>
        <li>Улучшать продукт на основе агрегированной статистики.</li>
      </ul>
      <h3>Передача третьим лицам</h3>
      <p>Мы не продаём и не передаём ваши данные третьим лицам, за исключением случаев, прямо требуемых законом или необходимых для работы инфраструктуры (Supabase для хранения данных и аутентификации).</p>
      <h3>Как удалить данные</h3>
      <p>Напишите нам на <a href="mailto:support@shilot.dev">support@shilot.dev</a> с темой «Удаление аккаунта», и мы удалим ваш профиль и связанные данные в течение 7 рабочих дней.</p>
    `,
  },
  'how-it-works': {
    title: 'Как начать',
    lead: 'Три шага — и вы внутри ShiLOT.',
    body: `
      <ol class="info-steps">
        <li><b>Регистрация.</b> Email, имя, выбор роли (заказчик или фрилансер). Можно использовать демо-аккаунт <code>demo@mail.ru / 123456</code>.</li>
        <li><b>Профиль.</b> Загрузите аватар, опишите специализацию и опыт. Чем подробнее — тем выше доверие.</li>
        <li><b>Действие.</b> Заказчик размещает задание или заказывает услугу. Фрилансер откликается на задания и публикует свои услуги.</li>
      </ol>
    `,
  },
  'buyers': {
    title: 'Покупателям',
    lead: 'Получите исполнителя за пару кликов — и возвращайтесь снова, когда нужно.',
    body: `
      <h3>Два способа найти исполнителя</h3>
      <ol>
        <li><b><a href="/tavern" data-link>Разместить задание</a></b> — опишите задачу, бюджет и сроки. Фрилансеры пришлют отклики, а вы выберете лучшего.</li>
        <li><b><a href="/services" data-link>Заказать готовую услугу</a></b> — выберите карточку из магазина услуг и оплатите фиксированную цену.</li>
      </ol>
    `,
  },
  'freelancers': {
    title: 'Фрилансерам',
    lead: 'Стабильный поток заказов и понятные правила работы.',
    body: `
      <h3>Как начать зарабатывать</h3>
      <ol>
        <li>Зарегистрируйтесь и выберите роль «Фрилансер».</li>
        <li>Заполните профиль: специализация, био, аватар.</li>
        <li>Опубликуйте 1–3 услуги в магазине — это ваша витрина.</li>
        <li>Откликайтесь на задания на бирже.</li>
      </ol>
    `,
  },
};
export { INFO_PAGES };
export function viewInfo(slug){
  const page = INFO_PAGES[slug];
  if (!page) return notFound('Страница не найдена');
  return `
    <div class="container info-shell">
      <a class="info-back" href="/home" data-link>← На главную</a>
      <article class="info-page card">
        <h1>${esc(page.title)}</h1>
        <p class="info-lead">${esc(page.lead)}</p>
        <div class="info-body">${page.body}</div>
      </article>
    </div>
  `;
}

/* ==========================================================================
   INFO PAGES V2 — PREMIUM INFO PAGES + REFERRAL PROGRAM
   ========================================================================== */

const INFO_PAGES_DATA = {
  'about': {
    title: 'О проекте ShiLOT',
    subtitle: 'Фриланс-платформа нового поколения',
    sections: [
      { title: 'Наша миссия', content: 'Мы создаем децентрализованную, прозрачную и безопасную экосистему для фрилансеров и заказчиков по всему миру. Никаких скрытых комиссий, полная автономия благодаря смарт-логике Supabase RLS.' },
      { title: 'Почему ShiLOT?', content: 'Мы отказались от тяжелых фреймворков в пользу чистого Vanilla JS. Это делает интерфейс мгновенным, легким и доступным на любом устройстве без долгой загрузки.' },
    ],
  },
  'terms': {
    title: 'Пользовательское соглашение',
    subtitle: 'Правила использования платформы',
    sections: [
      { title: '1. Общие положения', content: 'Регистрируясь на ShiLOT, вы соглашаетесь с тем, что все сделки регулируются правилами платформы. Фронтенд работает в режиме Zero Trust, безопасность транзакций гарантирована на стороне СУБД.' },
      { title: '2. Обязанности сторон', content: 'Исполнитель обязуется выполнять работу качественно и в срок. Заказчик обязуется своевременно оплачивать принятую работу. Платформа не несет ответственности за прямые соглашения вне сервиса.' },
    ],
  },
  'privacy': {
    title: 'Политика конфиденциальности',
    subtitle: 'Как мы защищаем ваши персональные данные',
    sections: [
      { title: 'Сбор данных', content: 'Мы собираем только минимально необходимый набор данных для авторизации и проведения транзакций (Email, Имя, метаданные профиля). Ваши пароли хешируются алгоритмами Supabase Auth.' },
      { title: 'Безопасность передачи', content: 'Все данные передаются по зашифрованным протоколам HTTPS и SSL напрямую в инфраструктуру базы данных Supabase.' },
    ],
  },
  'careers': {
    title: 'Карьера в ShiLOT',
    subtitle: 'Присоединяйтесь к нашей распределенной команде',
    sections: [
      { title: 'Мы в поиске талантов', content: 'Ищем Senior JS-разработчиков, системных архитекторов PostgreSQL и UI/UX дизайнеров, влюбленных в минимализм и скорость.' },
      { title: 'Условия работы', content: '100% удаленка, гибкий график, оплата в стабильной валюте, отсутствие бюрократии и бесконечных созвонов.' },
    ],
  },
  'habr': {
    title: 'ShiLOT на Хабре',
    subtitle: 'Наш технический блог и кейсы',
    sections: [
      { title: 'Почему мы пишем на Хабр?', content: 'Мы делимся уникальным опытом разработки высоконагруженного SPA без единого шага сборки, секретами построения RLS политик на PostgreSQL и оптимизации Supabase.' },
      { title: 'Популярные статьи', content: 'Читайте наши разборы: «Как выжать максимум из Vanilla JS», «Zero Trust архитектура во фрилансе», «Наш путь к первому миллиону транзакций».' },
    ],
  },
  'cases': {
    title: 'Успешные Кейсы',
    subtitle: 'Истории успеха наших пользователей',
    sections: [
      { title: 'Кейс: Студия дизайна за 3 дня', content: 'Как команда дизайнеров из 3 человек организовала работу через ShiLOT, сократила издержки на комиссии бирж на 80% и закрыла проект на $12,000.' },
      { title: 'Кейс: Разработка мобильного приложения', content: 'Интеграция Supabase Realtime позволила заказчику контролировать процесс разработки чат-бота в реальном времени, сэкономив 50 часов на менеджменте.' },
    ],
  },
  'blog': {
    title: 'Блог платформы',
    subtitle: 'Новости, тренды фриланса и обновления',
    sections: [
      { title: 'Тренды удаленной работы в 2026 году', content: 'Автоматизация рутины с помощью ИИ, децентрализованные платежные системы и рост спроса на узкопрофильных специалистов.' },
      { title: 'Обновление ShiLOT 2.5', content: 'Встречайте обновленный интерфейс, улучшенную систему мгновенных чатов и новую многоуровневую реферальную программу с доходностью до 7%!' },
    ],
  },
  'for-buyers': {
    title: 'Покупателям',
    subtitle: 'Инструкция для заказчиков услуг',
    sections: [
      { title: 'Как опубликовать заказ?', content: 'Перейдите в раздел Таверна, нажмите «Создать задачу», укажите бюджет, подробное описание и дедлайн. Первые отклики появятся в течение 10 минут.' },
      { title: 'Безопасная сделка', content: 'Ваши средства резервируются на балансе платформы и переводятся исполнителю только после того, как вы подтвердите успешное выполнение работы.' },
    ],
  },
  'for-freelancers': {
    title: 'Фрилансерам',
    subtitle: 'Всё, что нужно для успешного старта',
    sections: [
      { title: 'Как начать зарабатывать?', content: 'Заполните свой профиль, укажите ключевые навыки и откликайтесь на открытые заказы в Таверне. Качественное портфолио увеличивает шансы выбора в 3 раза.' },
      { title: 'Моментальный вывод', content: 'Забудьте о недельных ожиданиях выплат. Как только заказчик принимает работу, средства мгновенно зачисляются на ваш баланс.' },
    ],
  },
  'how-it-works': {
    title: 'Как это работает',
    subtitle: 'Простой цикл взаимодействия на ShiLOT',
    sections: [
      { title: '1. Публикация и Отклик', content: 'Заказчик размещает задачу. Исполнители предлагают свои кандидатуры с указанием цены и сроков.' },
      { title: '2. Выполнение и Контроль', content: 'Заказчик выбирает исполнителя, обсуждает детали в чате реального времени. Исполнитель сдает работу.' },
      { title: '3. Оплата и Отзывы', content: 'Средства переводятся на баланс исполнителя. Стороны обмениваются честными оценками и отзывами.' },
    ],
  },
  'mobile': {
    title: 'Мобильное приложение',
    subtitle: 'ShiLOT всегда под рукой',
    sections: [
      { title: 'PWA Технологии', content: 'Наше приложение является прогрессивным веб-приложением (PWA). Вам не нужно скачивать его из App Store или Google Play — просто нажмите «Добавить на главный экран» в меню браузера.' },
      { title: 'Преимущества мобильной версии', content: 'Push-уведомления о новых сообщениях и откликах, офлайн-доступ к сохраненным диалогам и пониженное потребление трафика.' },
    ],
  },
  'faq': {
    title: 'Вопросы и ответы (FAQ)',
    subtitle: 'Быстрые ответы на популярные вопросы',
    sections: [
      { title: 'Какая комиссия на платформе?', content: 'Базовая комиссия платформы составляет всего ' + Math.round(PLATFORM_COMMISSION * 100) + '%. Из этих средств мы также выплачиваем реферальные бонусы вашим пригласителям.' },
      { title: 'Что делать, если возник спор?', content: 'Вы можете открыть спор прямо внутри карточки заказа. Наша служба поддержки изучит переписку и историю изменений кода в течение 24 часов.' },
    ],
  },
  'support': {
    title: 'Служба поддержки',
    subtitle: 'Мы на связи 24/7',
    sections: [
      { title: 'Связь через тикеты', content: 'Если у вас возникла техническая проблема, напишите нам во внутренний чат поддержки или создайте обращение, отправив письмо на support@shilot.ru.' },
      { title: 'Связь в Telegram', content: 'Быстрая линия поддержки доступна в нашем официальном Telegram-боте. Среднее время ответа оператора — 3 минуты.' },
    ],
  },
};

export { INFO_PAGES_DATA };

export function viewInfoPage(pageKey) {
  const appContainer = document.getElementById('app');
  if (!appContainer) return '';

  if (pageKey === 'referral') {
    renderReferralPage(appContainer);
    return '';
  }

  renderStandardInfoPage(appContainer, pageKey);
  return '';
}

function renderStandardInfoPage(container, pageKey) {
  const data = INFO_PAGES_DATA[pageKey] || { title: 'Страница', subtitle: 'Информация загружается...', sections: [] };

  container.innerHTML = `
    <div class="info-page-container fade-in">
      <div class="info-header">
        <span class="info-badge">Раздел: ${pageKey.toUpperCase()}</span>
        <h1 class="info-title">${esc(data.title)}</h1>
        <p class="info-subtitle">${esc(data.subtitle)}</p>
      </div>
      <div class="info-content-grid">
        <div class="accordion-wrapper">
          ${data.sections.map((sec, index) => `
            <div class="accordion-item" data-index="${index}">
              <div class="accordion-header">
                <span>${esc(sec.title)}</span>
                <div class="accordion-icon">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
                </div>
              </div>
              <div class="accordion-content">
                <div class="accordion-inner">
                  <p>${esc(sec.content)}</p>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="info-footer-actions">
        <a class="btn-primary" href="/tavern" onclick="event.stopPropagation();">Вернуться в Таверну</a>
      </div>
    </div>
  `;

  setTimeout(initAccordionEvents, 0);
}

/* ---------- referral page (two-phase render) ---------- */
function renderReferralPage(container) {
  const me = App.me();
  const userId = me ? me.id : null;
  const hasPremium = me ? (me.hasPremium || false) : false;
  const basePath = typeof _spaBase !== 'undefined' ? _spaBase : (window.location.pathname.includes('/shilot-freelance') ? '/shilot-freelance' : '');
  const refLink = userId ? `${window.location.origin}${basePath}/#register?ref=${userId}` : 'Зарегистрируйтесь, чтобы получить ссылку';

  /* Phase A — render skeleton immediately (no await) */
  container.innerHTML = `
    <div class="info-page-container referral-page fade-in">
      <div class="info-header">
        <span class="coming-soon-badge">🔒 СКОРО / В РАЗРАБОТКЕ</span>
        <span class="info-badge animate-pulse">Партнерская программа ShiLOT</span>
        <h1 class="info-title-glowing">Зарабатывайте вместе с друзьями</h1>
        <p class="info-subtitle">Приглашайте фрилансеров и заказчиков. Получайте пожизненный процент от их сделок на платформе!</p>
      </div>

      <div class="referral-grid">
        <div class="referral-card glass-card calc-card">
          <h3>Калькулятор доходности</h3>
          <p class="card-desc">Рассчитайте свой пассивный доход в реальном времени</p>

          <div class="calc-group">
            <label>Приглашено друзей: <span id="friends-val">10</span></label>
            <input type="range" id="slider-friends" min="1" max="100" value="10" class="neon-slider">
          </div>

          <div class="calc-group">
            <label>Ср. оборот друга в месяц: <span id="volume-val">50,000 ₽</span></label>
            <input type="range" id="slider-volume" min="5000" max="300000" step="5000" value="50000" class="neon-slider">
          </div>

          <div class="calc-group subscription-toggle">
            <label class="switch-container">
              <input type="checkbox" id="premium-toggle" ${hasPremium ? 'checked' : ''}>
              <span class="switch-slider"></span>
              <span class="switch-label">Подписка ShiLOT Premium (выплата ${Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100)}% вместо ${Math.round(REF_CONFIG.ORDER_COMMISSION * 100)}%)</span>
            </label>
          </div>

          <div class="calc-result">
            <span class="result-label">Ваш ориентировочный доход:</span>
            <div class="result-amount-wrapper">
              <span id="calc-result-amount" class="glow-text">15,000</span> <span class="ruble">₽ / мес.</span>
            </div>
          </div>
        </div>

        <div class="referral-card glass-card stats-card">
          <h3>Ваша партнерская ссылка</h3>
          <p class="card-desc">Поделитесь этой ссылкой в соцсетях или блоге</p>

          <div class="ref-link-box">
            <input type="text" id="ref-link-input" readonly value="${esc(refLink)}">
            <button id="btn-copy-ref" class="btn-neon" disabled title="Запуск после завершения Бета-теста" onclick="event.stopPropagation();">
              <span class="btn-text">Копировать</span>
            </button>
          </div>

          <div class="status-badge-container">
            Текущий статус выплат:
            <span class="badge ${hasPremium ? 'badge-premium' : 'badge-basic'}">
              ${hasPremium ? 'Premium (' + Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100) + '%)' : 'Базовый (' + Math.round(REF_CONFIG.ORDER_COMMISSION * 100) + '%)'}
            </span>
          </div>

          <hr class="card-divider">

          <h3>Ваша личная статистика</h3>
          <div class="stats-mini-grid">
            <div class="stat-mini-box">
              <span class="stat-num glow-green" id="ref-count-val"><span class="skel" style="width:40px;display:inline-block">&nbsp;</span></span>
              <span class="stat-lbl">Приглашено друзей</span>
            </div>
            <div class="stat-mini-box">
              <span class="stat-num glow-green" id="ref-earned-val"><span class="skel" style="width:70px;display:inline-block">&nbsp;</span></span>
              <span class="stat-lbl">Всего заработано</span>
            </div>
          </div>
        </div>
      </div>

      <div class="referral-beta-notice">
        Партнёрская программа запустится сразу после завершения открытого Бета-теста. Приглашайте друзей сейчас, реферальные связи уже фиксируются! Вы сможете выводить реферальные бонусы сразу после окончания Бета-теста.
      </div>
      <div class="referral-card glass-card table-card" id="ref-table-card">
        <h3>История начислений</h3>
        <p class="card-desc">Реальное время поступления партнерских выплат</p>
        <div class="table-responsive" id="ref-table-body">
          <div class="empty-state">Загрузка данных...</div>
        </div>
      </div>

      <div class="referral-faq-wrapper">
        <h3>FAQ по партнерской программе</h3>
        <div class="accordion-wrapper">
          <div class="accordion-item">
            <div class="accordion-header"><span>Как работает реферальная система?</span><div class="accordion-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg></div></div>
            <div class="accordion-content"><div class="accordion-inner"><p>Вы делитесь реферальной ссылкой. Когда новый пользователь регистрируется по ней, он навсегда привязывается к вашему аккаунту в качестве реферала. Как только он завершает сделку (как исполнитель), вы мгновенно получаете процент на ваш баланс.</p></div></div>
          </div>
          <div class="accordion-item">
            <div class="accordion-header"><span>Какая разница между ${Math.round(REF_CONFIG.ORDER_COMMISSION * 100)}% и ${Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100)}% выплат?</span><div class="accordion-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg></div></div>
            <div class="accordion-content"><div class="accordion-inner"><p>По умолчанию у всех активна базовая ставка — ${Math.round(REF_CONFIG.ORDER_COMMISSION * 100)}%. Если вы оформляете подписку Premium, ваша ставка автоматически вырастает до ${Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100)}% на все транзакции ваших рефералов, совершенные во время действия подписки.</p></div></div>
          </div>
        </div>
      </div>
    </div>
  `;

  /* Phase B — fire-and-forget data fetch (non-blocking) */
  initCalculatorEvents();
  setTimeout(initAccordionEvents, 0);

  if (userId) {
    loadReferralStatsAsync(userId);
  } else {
    /* Show zeros if not logged in */
    const countEl = document.getElementById('ref-count-val');
    const earnedEl = document.getElementById('ref-earned-val');
    const tableBody = document.getElementById('ref-table-body');
    if (countEl) countEl.textContent = '0';
    if (earnedEl) earnedEl.textContent = '0 ₽';
    if (tableBody) tableBody.innerHTML = '<div class="empty-state">Войдите в аккаунт, чтобы увидеть статистику.</div>';
  }
}

async function loadReferralStatsAsync(userId) {
  let referralCount = 0;
  let totalEarned = 0;
  let earningsHistory = [];

  try {
    const [{ count }, { data: earnings }] = await Promise.all([
      sb.from('profiles').select('id', { count: 'exact', head: true }).eq('referred_by', userId),
      sb.from('referral_earnings').select('*').eq('referrer_id', userId).order('created_at', { ascending: false })
    ]);
    referralCount = count || 0;
    if (earnings) {
      earningsHistory = earnings;
      totalEarned = earnings.reduce((sum, item) => sum + Number(item.amount), 0);
    }
  } catch (e) {
    console.warn('referral data error:', e);
  }

  /* Update stats */
  const countEl = document.getElementById('ref-count-val');
  const earnedEl = document.getElementById('ref-earned-val');
  const tableBody = document.getElementById('ref-table-body');

  if (countEl) countEl.textContent = String(referralCount);
  if (earnedEl) earnedEl.textContent = totalEarned.toLocaleString() + ' ₽';

  if (tableBody) {
    if (earningsHistory.length > 0) {
      tableBody.innerHTML = `
        <table class="ref-table">
          <thead>
            <tr><th>Дата</th><th>ID Реферала</th><th>Ставка %</th><th>Ваш Доход</th></tr>
          </thead>
          <tbody>
            ${earningsHistory.map(function(item) {
              return '<tr><td>' + new Date(item.created_at).toLocaleDateString() + '</td><td><code>' + String(item.referee_id).substring(0, 8) + '...</code></td><td><span class="badge ' + (item.percentage === 7 ? 'badge-premium' : 'badge-basic') + '">' + item.percentage + '%</span></td><td class="text-green">+' + Number(item.amount).toLocaleString() + ' ₽</td></tr>';
            }).join('')}
          </tbody>
        </table>
      `;
    } else {
      tableBody.innerHTML = '<div class="empty-state">У вас пока нет начислений. Пригласите первого друга, чтобы начать зарабатывать!</div>';
    }
  }
}

/* ---------- 404 page ---------- */
export function view404() {
  return `
    <div class="container" style="min-height:60vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:60px 20px">
      <div style="max-width:480px">
        <div style="font-size:96px;font-weight:800;line-height:1;color:var(--green);margin-bottom:12px">404</div>
        <h1 style="font-size:24px;margin:0 0 12px">Страница не найдена</h1>
        <p style="color:var(--t-muted,#888);margin:0 0 28px;line-height:1.6">Этой страницы не существует или она была удалена.<br>Воспользуйтесь навигацией или вернитесь на главную.</p>
        <a href="/home" class="btn-primary" data-link style="display:inline-flex;align-items:center;gap:8px;padding:12px 28px;font-size:16px">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>
          На главную
        </a>
      </div>
    </div>
  `;
}

/* ---------- about page (custom premium render) ---------- */
export function viewAboutPage() {
  return `
    <style>
      .about-hero {
        background: linear-gradient(135deg, var(--green-l) 0%, rgba(14,165,233,.06) 55%, transparent 100%);
        border: 1px solid var(--t-line);
        border-radius: 18px; padding: 52px 44px; margin-bottom: 28px;
        position: relative; overflow: hidden;
      }
      .about-hero::before {
        content: ''; position: absolute; right: -60px; top: -60px;
        width: 260px; height: 260px; border-radius: 50%;
        background: radial-gradient(circle, var(--green-l), transparent 70%);
      }
      .about-hero h1 { margin: 0 0 12px; font-size: 34px; font-weight: 800; letter-spacing: -.3px; color: var(--t-text); }
      .about-hero p  { margin: 0; font-size: 16px; color: var(--t-muted); max-width: 680px; line-height: 1.6; }

      .about-values { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; margin-bottom: 32px; }
      .about-value-card {
        background: var(--t-surface); border: 1px solid var(--t-line);
        border-radius: 16px; padding: 28px 24px; cursor: default; box-shadow: var(--shadow);
        transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
      }
      .about-value-card:hover {
        transform: translateY(-4px); border-color: var(--green);
        box-shadow: var(--shadow-md);
      }
      .about-value-icon {
        width: 44px; height: 44px; border-radius: 12px;
        background: var(--green-l); border: 1px solid rgba(13,148,136,.24); display: flex;
        align-items: center; justify-content: center; margin-bottom: 16px;
        color: var(--green); flex-shrink: 0;
      }
      .about-value-card h3 { margin: 0 0 8px; font-size: 17px; font-weight: 700; color: var(--t-text); }
      .about-value-card p  { margin: 0; font-size: 13px; color: var(--t-muted); line-height: 1.55; }

      .about-roadmap { margin-bottom: 32px; }
      .about-roadmap h2 { font-size: 22px; font-weight: 700; margin: 0 0 6px; color: var(--t-text); }
      .about-roadmap > .muted { margin: 0 0 24px; }
      .timeline { position: relative; padding-left: 36px; }
      .timeline::before {
        content: ''; position: absolute; left: 13px; top: 8px; bottom: 8px;
        width: 2px; background: var(--t-line);
      }
      .tl-item { position: relative; margin-bottom: 24px; padding-left: 20px; }
      .tl-dot {
        position: absolute; left: -36px; top: 4px; width: 16px; height: 16px;
        border-radius: 50%; border: 2px solid var(--green); background: var(--t-surface);
        z-index: 1;
      }
      .tl-dot.done { background: var(--green); box-shadow: 0 0 0 4px var(--green-l); }
      .tl-dot.future { border-color: var(--t-muted); animation: tlPulse 2s infinite; background: var(--t-surface); }
      @keyframes tlPulse { 0%,100% { box-shadow: 0 0 0 0 var(--green-l); } 50% { box-shadow: 0 0 0 6px var(--green-l); } }
      .tl-label { font-weight: 600; font-size: 14px; margin: 0 0 2px; color: var(--t-text); }
      .tl-desc  { font-size: 13px; color: var(--t-muted); margin: 0 0 6px; }
      .tl-badge {
        display: inline-block; font-size: 11px; font-weight: 600; padding: 2px 10px;
        border-radius: 8px; background: var(--green-l); color: var(--green);
      }
      .tl-badge.future { background: var(--t-surface-2); color: var(--t-muted); }

      .about-faq { margin-bottom: 16px; }
      .about-faq h2 { font-size: 22px; font-weight: 700; margin: 0 0 16px; }
      .about-faq details {
        border: 1px solid var(--line); border-radius: 10px; margin-bottom: 10px;
        overflow: hidden; transition: border-color .2s;
        background: var(--card-bg,#fff);
      }
      .about-faq details[open] { border-color: var(--green); }
      .about-faq summary {
        padding: 16px 20px; font-weight: 600; font-size: 14px; cursor: pointer;
        display: flex; align-items: center; justify-content: space-between;
        list-style: none; user-select: none;
      }
      .about-faq summary::-webkit-details-marker { display: none; }
      .about-faq summary::after {
        content: '❯'; font-size: 18px; color: var(--green); font-weight: 700;
        transition: transform .3s ease; display: inline-block;
      }
      .about-faq details[open] summary::after { transform: rotate(90deg); }
      .about-faq .faq-body { padding: 0 20px 16px; font-size: 13px; color: var(--gray); line-height: 1.55; }
      @media (max-width: 900px) {
        .about-hero { padding: 28px 18px; }
        .about-hero h1 { font-size: 24px; }
        .about-hero p { font-size: 14px; }
        .about-values { grid-template-columns: 1fr; gap: 12px; }
        .about-value-card { padding: 20px 18px; }
        .about-roadmap h2 { font-size: 19px; }
        .about-faq h2 { font-size: 19px; }
        .about-faq summary { padding: 14px 16px; font-size: 13px; }
        .about-faq .faq-body { padding: 0 16px 14px; }
        .about-faq summary::after { font-size: 18px; }
        .timeline { padding-left: 28px; }
        .tl-dot { left: -28px; width: 14px; height: 14px; }
        .info-footer-actions { display: flex; flex-direction: column; gap: 10px; }
        .info-footer-actions a { width: 100%; text-align: center; margin-left: 0 !important; }
      }
      @media (max-width: 480px) {
        .about-hero { padding: 20px 14px; border-radius: 12px; }
        .about-hero h1 { font-size: 20px; }
        .about-value-card { padding: 16px 14px; }
        .about-value-icon { width: 36px; height: 36px; }
        .about-value-icon svg { width: 18px; height: 18px; }
        .about-value-card h3 { font-size: 15px; }
        .info-footer-actions { flex-direction: column; gap: 8px; }
        .info-footer-actions a { width: 100%; text-align: center; margin-left: 0 !important; }
      }
    </style>
    <div class="container info-shell">
      <a class="info-back" href="/home" data-link>← На главную</a>

      <div class="about-hero reveal">
        <h1>О проекте ShiLOT</h1>
        <p>ShiLOT — фриланс-маркетплейс нового поколения, где ценят качество и скорость. Мы объединяем заказчиков и исполнителей со всего мира, делая сделки прозрачными, быстрыми и безопасными.</p>
      </div>

      <div class="about-values reveal">
        <div class="about-value-card">
          <div class="about-value-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <h3>Прозрачность</h3>
          <p>Цена и сроки видны до начала работы — никаких скрытых платежей. Каждая сделка защищена безопасным арбитражем.</p>
        </div>
        <div class="about-value-card">
          <div class="about-value-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <h3>Скорость</h3>
          <p>Откликнуться на задание или заказать услугу можно за минуту. Realtime-чат и push-уведомления ускоряют согласование.</p>
        </div>
        <div class="about-value-card">
          <div class="about-value-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
          </div>
          <h3>Доверие</h3>
          <p>Рейтинги, отзывы и портфолио помогают принимать взвешенные решения. Верификация исполнителей снижает риски заказчика.</p>
        </div>
      </div>

      <div class="about-roadmap reveal">
        <h2>Дорожная карта</h2>
        <p class="muted">Ключевые вехи развития платформы</p>
        <div class="timeline">
          <div class="tl-item reveal">
            <span class="tl-dot done"></span>
            <div class="tl-label">2025 (Q1–Q2)</div>
            <div class="tl-desc">Запуск беты и базовой биржи</div>
            <span class="tl-badge">Выполнено</span>
          </div>
          <div class="tl-item reveal">
            <span class="tl-dot done"></span>
            <div class="tl-label">2025 (Q3–Q4)</div>
            <div class="tl-desc">Открытие Таверны проектов и системы коннектов</div>
            <span class="tl-badge">Выполнено</span>
          </div>
          <div class="tl-item reveal">
            <span class="tl-dot done"></span>
            <div class="tl-label">2026 (Q1–Q2)</div>
            <div class="tl-desc">Запуск реферальной программы и PWA-приложения</div>
            <span class="tl-badge">Внедрено</span>
          </div>
          <div class="tl-item reveal">
            <span class="tl-dot future"></span>
            <div class="tl-label">2026 (Q3–Q4)</div>
            <div class="tl-desc">Внедрение ИИ-помощников и автоматической модерации</div>
            <span class="tl-badge future">В планах</span>
          </div>
        </div>
      </div>

      <div class="about-faq reveal">
        <h2>Часто задаваемые вопросы</h2>
        <details>
          <summary>Как обеспечивается безопасность сделок?</summary>
          <div class="faq-body">
            На этапе Бета-теста заказчики и исполнители взаимодействуют напрямую без посредников. В будущем будет подключена автоматическая система Escrow (Безопасная сделка).
          </div>
        </details>
        <details>
          <summary>Как быстро я могу вывести заработанные средства?</summary>
          <div class="faq-body">
            Вывод доступен моментально после принятия заказа. Средства зачисляются на ваш баланс, откуда их можно вывести на внешний кошелёк в любой момент.
          </div>
        </details>
        <details>
          <summary>Какая комиссия на платформе?</summary>
          <div class="faq-body">
            ⚡ 0% — Платформа полностью бесплатная! На этапе Бета-тестирования мы не берем никаких комиссий ни с заказчиков, ни с исполнителей. Фрилансер получает 100% от суммы сделки.
          </div>
        </details>
        <details>
          <summary>Могу ли я одновременно быть заказчиком и исполнителем?</summary>
          <div class="faq-body">
            Да, вы можете совмещать роли. В профиле можно переключаться между режимами «Заказчик» и «Фрилансер» — это позволяет и публиковать задания, и откликаться на чужие.
          </div>
        </details>
      </div>

      <div class="info-footer-actions reveal">
        <a class="btn-primary" href="/tavern" data-link>Перейти к заданиям</a>
        <a class="btn-outline" href="/services" data-link style="margin-left:10px">Магазин услуг</a>
      </div>
    </div>
  `;
}

/* ---------- careers page ---------- */
export function viewCareersPage() {
  var tg = 'https://t.me/shilot_support'
  return `
    <div class="container info-shell">
      <a class="info-back" href="/home" data-link>← На главную</a>
      <div class="careers-page">

        <div class="careers-hero reveal">
          <h1>Развивай ShiLOT вместе с нами 🚀</h1>
          <p>Мы не ищем сотрудников на скучный оклад. Мы создаем сообщество энтузиастов, которые строят фриланс будущего и растут вместе с платформой!</p>
        </div>

        <h2 class="careers-section-title reveal">Выбери свою роль в экосистеме</h2>

        <div class="careers-grid reveal">
          <div class="career-card">
            <span class="career-badge">🔥 POPULAR</span>
            <h3>Контент-мейкер / Амбассадор</h3>
            <p>Снимаешь ролики в TikTok, Shorts или вести паблики? Делай контент про ShiLOT, привлекай юзеров и забирай пожизненный % с рефералов + уникальную плашку [CREATOR] в профиле!</p>
            <a class="btn-career" href="${tg}" target="_blank">Стать Амбассадором →</a>
          </div>

          <div class="career-card">
            <span class="career-badge">⚡ БОНУСЫ</span>
            <h3>Бета-тестер (Bug Hunter)</h3>
            <p>Ловишь баги быстрее всех? Находи уязвимости и недоработки на сайте, отправляй нам и получай бесплатные Коннекты, ShiLOT Premium и секретную ачивку в профиль!</p>
            <a class="btn-career" href="mailto:careers@shilot.dev?subject=Bug%20Report" target="_blank">Отправить баг →</a>
          </div>

          <div class="career-card">
            <span class="career-badge">🛡️ VIP</span>
            <h3>Модератор Сообщества</h3>
            <p>Любишь порядок и общение? Следи за чатами и проектами в Таверне, помогай новичкам и получи статус Модератора с приоритетом ваших услуг в каталоге!</p>
            <a class="btn-career" href="${tg}" target="_blank">Подать заявку →</a>
          </div>

          <div class="career-card">
            <span class="career-badge">💻 PORTFOLIO</span>
            <h3>Co-Founder / Open-Source Developer</h3>
            <p>Пишешь на JS/Supabase или верстаешь UI? Помоги улучшить код платформы, получи сильный кейс в портфолио или войди в состав сооснователей проекта!</p>
            <a class="btn-career" href="${tg}" target="_blank">Написать основателю →</a>
          </div>
        </div>

        <div class="careers-cta reveal">
          <h3>Готов внести вклад?</h3>
          <p>Напиши нам в Telegram — обсудим твою роль в экосистеме ShiLOT!</p>
          <a class="btn-career-big" href="${tg}" target="_blank">Написать в Telegram →</a>
        </div>

      </div>
    </div>
  `;
}

/* ---------- cases page ---------- */
export function viewCasesPage() {
  var pct = REF_CONFIG ? Math.round(REF_CONFIG.ORDER_COMMISSION * 100) : 3;
  return `
    <style>
      .cases-hero {
        background: linear-gradient(135deg, var(--green-l) 0%, rgba(14,165,233,.06) 55%, transparent 100%);
        border: 1px solid var(--t-line);
        border-radius: 18px; padding: 48px 44px; margin-bottom: 28px;
        position: relative; overflow: hidden;
      }
      .cases-hero::before {
        content: ''; position: absolute; right: -50px; top: -50px;
        width: 200px; height: 200px; border-radius: 50%;
        background: radial-gradient(circle, var(--green-l), transparent 70%);
      }
      .cases-hero h1 { margin: 0 0 10px; font-size: 32px; font-weight: 800; letter-spacing: -.3px; color: var(--t-text); }
      .cases-hero p  { margin: 0; font-size: 15px; color: var(--t-muted); max-width: 640px; line-height: 1.6; }

      .cases-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; margin-bottom: 28px; }
      .case-card {
        background: var(--t-surface); border: 1px solid var(--t-line);
        border-radius: 16px; overflow: hidden; box-shadow: var(--shadow);
        transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
        display: flex; flex-direction: column;
      }
      .case-card:hover {
        transform: translateY(-4px); border-color: var(--green);
        box-shadow: var(--shadow-md);
      }
      .case-card-top {
        padding: 24px 22px 16px; display: flex; flex-direction: column; gap: 10px;
      }
      .case-badge {
        display: inline-block; align-self: flex-start;
        font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em;
        padding: 3px 12px; border-radius: 6px;
        background: var(--green-l); color: var(--green);
      }
      .case-card h3 { margin: 0; font-size: 17px; font-weight: 700; line-height: 1.35; color: var(--t-text); }
      .case-card .case-meta { font-size: 13px; color: var(--t-muted); margin: 0; }
      .case-card .case-stats {
        display: flex; gap: 18px; margin: 6px 0 0;
        font-size: 14px; color: var(--t-muted);
      }
      .case-card .case-stats b { color: var(--green); font-size: 18px; display: block; }
      .case-card details {
        border-top: 1px solid var(--t-line); margin-top: auto;
        transition: border-color .2s;
      }
      .case-card details summary {
        padding: 14px 22px; cursor: pointer; list-style: none;
        display: flex; align-items: center; justify-content: space-between;
        font-size: 13px; font-weight: 600; color: var(--green);
      }
      .case-card details summary::-webkit-details-marker { display: none; }
      .case-card details summary::after {
        content: '+'; font-size: 18px; transition: transform .2s;
      }
      .case-card details[open] summary::after { content: '−'; }
      .case-card .case-detail-body {
        padding: 0 22px 18px; font-size: 13px; color: var(--t-muted); line-height: 1.55;
      }
      .case-card .case-detail-body p { margin: 0 0 8px; }
      .case-card .case-detail-body ul { margin: 4px 0 8px; padding-left: 18px; }
      .case-card .case-detail-body li { margin: 3px 0; }

      @media (max-width: 900px) {
        .cases-hero { padding: 28px 18px; }
        .cases-hero h1 { font-size: 24px; }
        .cases-hero p { font-size: 14px; }
        .cases-grid { grid-template-columns: 1fr; gap: 14px; }
        .case-card-top { padding: 18px 16px 12px; }
        .case-card h3 { font-size: 15px; }
        .case-card details summary { padding: 12px 16px; }
        .case-card .case-detail-body { padding: 0 16px 14px; }
        .case-card .case-stats { gap: 12px; }
        .info-footer-actions { display: flex; flex-direction: column; gap: 10px; }
        .info-footer-actions a { width: 100%; text-align: center; margin-left: 0 !important; }
      }
      @media (max-width: 480px) {
        .cases-hero { padding: 20px 14px; border-radius: 12px; }
        .cases-hero h1 { font-size: 20px; }
        .case-card-top { padding: 14px 12px 10px; }
        .case-card h3 { font-size: 14px; }
        .case-card details summary { padding: 10px 12px; font-size: 12px; }
        .case-card .case-detail-body { padding: 0 12px 12px; font-size: 12px; }
        .case-card .case-stats { flex-wrap: wrap; gap: 8px; }
        .case-card .case-stats b { font-size: 16px; }
        .case-badge { font-size: 10px; padding: 2px 10px; }
        .info-footer-actions { flex-direction: column; gap: 8px; }
        .info-footer-actions a { width: 100%; text-align: center; margin-left: 0 !important; }
      }
    </style>
    <div class="container info-shell">
      <a class="info-back" href="/home" data-link>← На главную</a>

      <div class="cases-hero reveal">
        <h1>Истории успеха на ShiLOT</h1>
        <p>Как наши заказчики находят идеальных исполнителей, а фрилансеры создают крутые продукты и зарабатывают</p>
      </div>

      <div class="cases-grid">
        <div class="case-card reveal">
          <div class="case-card-top">
            <span class="case-badge">Разработка</span>
            <h3>Запуск MVP мобильного приложения за 5 дней</h3>
            <div class="case-meta">Заказчик: Иван Соколов · Исполнитель: Дмитрий Ковалёв</div>
            <div class="case-stats">
              <span><b>5</b> дней</span>
              <span><b>18 000</b> ₽</span>
            </div>
          </div>
          <details>
            <summary>Подробнее о кейсе</summary>
            <div class="case-detail-body">
              <p>Требовалось быстро запустить MVP для стартапа. Заказчик разместил задание на бирже, в течение часа получил 4 отклика.</p>
              <p><strong>Процесс:</strong></p>
              <ul>
                <li>Согласование ТЗ и макетов — 1 день</li>
                <li>Разработка бэкенда на Supabase — 2 дня</li>
                <li>Сборка фронтенда и деплой — 2 дня</li>
              </ul>
              <p>Продукт запущен строго в срок, бюджет составил 18 000 ₽. Комиссия платформы — ${pct}%.</p>
            </div>
          </details>
        </div>

        <div class="case-card reveal">
          <div class="case-card-top">
            <span class="case-badge">Дизайн</span>
            <h3>Редизайн интерфейса, увеличивший конверсию на 40%</h3>
            <div class="case-meta">Заказчик: ООО «ТехноСофт» · Исполнитель: Анна Петрова</div>
            <div class="case-stats">
              <span><b>+40%</b> конверсия</span>
              <span><b>12 000</b> ₽</span>
            </div>
          </div>
          <details>
            <summary>Подробнее о кейсе</summary>
            <div class="case-detail-body">
              <p>Заказчику требовалось обновить устаревший интерфейс CRM-системы. Фрилансер провёл аудит UX и предложил новую структуру.</p>
              <p><strong>Что сделано:</strong></p>
              <ul>
                <li>Полный редизайн UI Kit в Figma</li>
                <li>Прототипирование ключевых сценариев</li>
                <li>Переработка дашборда аналитики</li>
              </ul>
              <p>Результат: конверсия в целевое действие выросла на 40%, пользователи оценили новый интерфейс.</p>
            </div>
          </details>
        </div>

        <div class="case-card reveal">
          <div class="case-card-top">
            <span class="case-badge">Маркетинг</span>
            <h3>Вывод бренда в топ поисковой выдачи по 12 запросам</h3>
            <div class="case-meta">Заказчик: интернет-магазин «ЭкоМаркет» · Исполнитель: Мария Орлова</div>
            <div class="case-stats">
              <span><b>12</b> запросов в топ-3</span>
              <span><b>9 500</b> ₽</span>
            </div>
          </div>
          <details>
            <summary>Подробнее о кейсе</summary>
            <div class="case-detail-body">
              <p>Интернет-магазину нужен был рост органического трафика. Фрилансер провёл SEO-аудит и запустил оптимизацию.</p>
              <p><strong>Проделанная работа:</strong></p>
              <ul>
                <li>Аудит технического SEO и исправление ошибок</li>
                <li>Составление семантического ядра (48 запросов)</li>
                <li>Написание и оптимизация 15 карточек товаров</li>
              </ul>
              <p>Через 3 месяца 12 запросов из семантики вошли в топ-3 поисковой выдачи, трафик вырос на 120%.</p>
            </div>
          </details>
        </div>
      </div>

      <div class="info-footer-actions reveal">
        <a class="btn-primary" href="/tavern" data-link>Найти исполнителя</a>
        <a class="btn-outline" href="/services" data-link style="margin-left:10px">Посмотреть услуги</a>
      </div>
    </div>
  `;
}

var LEGAL_MENU_ITEMS = [
  { id: 'terms', label: 'Пользовательское соглашение', href: '/terms', icon: '⚖️' },
  { id: 'privacy', label: 'Политика конфиденциальности', href: '/privacy', icon: '🛡️' },
]

function legalSidebarHTML(current) {
  return '<nav class="legal-sidebar" aria-label="Юридические страницы">' +
    LEGAL_MENU_ITEMS.map(function(item) {
      return '<a href="' + item.href + '" data-link class="legal-sidebar-item' +
        (item.id === current ? ' active' : '') + '">' +
        '<span class="legal-sidebar-icon">' + item.icon + '</span>' +
        '<span class="legal-sidebar-label">' + item.label + '</span>' +
        '</a>'
    }).join('') +
    '</nav>'
}

export function viewTermsPage() {
  return `
    <style>
      .legal-wrapper {
        display: grid;
        grid-template-columns: 240px 1fr;
        gap: 28px;
        max-width: 1200px;
        margin: 0 auto;
        padding: 28px 16px 60px;
        align-items: start;
      }
      .legal-hero {
        grid-column: 1 / -1;
        background: linear-gradient(135deg, var(--green-l) 0%, rgba(14,165,233,.06) 55%, var(--t-surface) 100%);
        border-radius: 18px;
        padding: 40px 44px;
        position: relative;
        overflow: hidden;
        border: 1px solid var(--t-line);
      }
      .legal-hero::before {
        content: '';
        position: absolute;
        right: -60px;
        top: -60px;
        width: 240px;
        height: 240px;
        border-radius: 50%;
        background: radial-gradient(circle, var(--green-l), transparent 70%);
        pointer-events: none;
      }
      .legal-hero .legal-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: var(--green-l);
        color: var(--green);
        border: 1px solid rgba(13,148,136,.25);
        padding: 4px 12px;
        border-radius: 8px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: .5px;
        text-transform: uppercase;
        margin-bottom: 14px;
      }
      .legal-hero h1 {
        margin: 0 0 10px;
        font-size: 32px;
        font-weight: 800;
        letter-spacing: -.4px;
        line-height: 1.2;
        color: var(--t-text);
      }
      .legal-hero .legal-date {
        font-size: 13px;
        color: var(--t-muted);
        margin: 0;
      }
      .legal-sidebar {
        position: sticky;
        top: 80px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 14px;
        background: var(--t-surface);
        border-radius: 16px;
        border: 1px solid var(--t-line);
        box-shadow: var(--shadow);
      }
      .legal-sidebar-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 14px;
        border-radius: 10px;
        color: var(--t-text);
        font-size: 13px;
        font-weight: 500;
        transition: all .2s ease;
        text-decoration: none;
      }
      .legal-sidebar-item:hover {
        background: var(--t-surface-hover);
        color: var(--green);
        text-decoration: none;
      }
      .legal-sidebar-item.active {
        background: var(--green-l);
        color: var(--green);
        font-weight: 600;
      }
      .legal-sidebar-icon {
        font-size: 18px;
        width: 28px;
        text-align: center;
        flex-shrink: 0;
      }
      .legal-sidebar-label {
        line-height: 1.3;
      }
      .legal-content {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .legal-card {
        background: var(--t-surface);
        border: 1px solid var(--t-line);
        border-radius: 16px;
        padding: 28px 30px;
        box-shadow: var(--shadow);
        transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
      }
      .legal-card:hover {
        transform: translateY(-2px);
        border-color: rgba(13,148,136,.35);
        box-shadow: var(--shadow-md);
      }
      .legal-card h2 {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 0 14px;
        font-size: 18px;
        font-weight: 700;
        color: var(--t-text);
      }
      .legal-card h2 .legal-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: var(--green-l);
        color: var(--green);
        font-size: 13px;
        font-weight: 800;
        flex-shrink: 0;
      }
      .legal-card p {
        margin: 0 0 10px;
        font-size: 14px;
        line-height: 1.7;
        color: var(--t-muted);
      }
      .legal-card p:last-child { margin-bottom: 0; }
      .legal-card ul {
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .legal-card ul li {
        padding: 10px 14px;
        background: var(--t-surface-2);
        border-radius: 10px;
        font-size: 13px;
        line-height: 1.5;
        color: var(--t-muted);
        border-left: 3px solid var(--green);
      }
      .legal-card ul li b {
        color: var(--t-text);
      }
      .legal-card .legal-highlight {
        background: rgba(245,158,11,.1);
        border: 1px solid rgba(245,158,11,.25);
        border-radius: 10px;
        padding: 14px 18px;
        font-size: 13px;
        line-height: 1.6;
        color: var(--t-text);
        margin-top: 12px;
      }
      .legal-card .legal-highlight strong {
        color: #D97706;
      }
      .legal-footer-note {
        grid-column: 1 / -1;
        text-align: center;
        padding: 20px;
        background: var(--t-surface);
        border-radius: 14px;
        border: 1px solid var(--t-line);
        font-size: 13px;
        color: var(--t-muted);
      }
      .legal-footer-note a {
        color: var(--green);
        text-decoration: none;
      }
      .legal-footer-note a:hover {
        text-decoration: underline;
      }
      @media (max-width: 860px) {
        .legal-wrapper { grid-template-columns: 1fr; }
        .legal-hero { padding: 28px 20px; }
        .legal-hero h1 { font-size: 24px; }
        .legal-sidebar { position: static; flex-direction: row; overflow-x: auto; padding: 12px; gap: 4px; }
        .legal-sidebar-item { white-space: nowrap; font-size: 12px; padding: 8px 12px; }
        .legal-card { padding: 20px 18px; }
        .legal-card h2 { font-size: 16px; }
      }
      @media (max-width: 480px) {
        .legal-hero { padding: 20px 14px; border-radius: 14px; }
        .legal-hero h1 { font-size: 20px; }
        .legal-card { padding: 16px 14px; }
        .legal-card h2 { font-size: 15px; }
      }
    </style>
    <div class="legal-wrapper">
      <div class="legal-hero">
        <div class="legal-badge">📜 БЕТА-ВЕРСИЯ ПЛАТФОРМЫ</div>
        <h1>Пользовательское соглашение ShiLOT</h1>
        <p class="legal-date">Последнее обновление: 26 июля 2026 г.</p>
      </div>
      ' + legalSidebarHTML('terms') + '
      <div class="legal-content">
        <div class="legal-card">
          <h2><span class="legal-num">1</span> Статус платформы</h2>
          <p>ShiLOT находится в режиме <strong>открытого бета-тестирования</strong>. Все услуги на платформе предоставляются «как есть» (as is). Администрация не гарантирует бесперебойную работу сервиса, но прилагает все усилия для стабильности и безопасности.</p>
          <p>На период бета-тестирования <strong>комиссия платформы составляет 0%</strong> — все средства от заказов поступают исполнителю в полном объёме (за вычетом фиксированной комиссии платёжных систем, если применимо).</p>
          <div class="legal-highlight">⚡ <strong>Важно:</strong> Администрация оставляет за собой право изменять размер комиссии после завершения бета-теста, уведомив пользователей не менее чем за 14 дней через публикацию на данной странице.</div>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">2</span> Правила взаимодействия сторон</h2>
          <p>Заказчик и Исполнитель обязуются:</p>
          <ul>
            <li><b>Добросовестность.</b> Предоставлять достоверную информацию о себе, своих навыках и требованиях к проекту.</li>
            <li><b>Соблюдение сроков.</b> Исполнитель выполняет работу в оговорённый срок. Заказчик принимает и оплачивает работу в согласованные сроки.</li>
            <li><b>Коммуникация.</b> Вести переписку исключительно в чате платформы — это служит доказательством при разрешении споров.</li>
            <li><b>Safe Deal.</b> Для финансовых расчётов использовать безопасную сделку (эскроу). Средства резервируются на балансе и перечисляются исполнителю после подтверждения заказчиком.</li>
          </ul>
          <p>Запрещены: попытки обойти платформу для проведения сделок напрямую, использование нецензурной лексики, угрозы, шантаж и иные формы токсичного поведения.</p>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">3</span> Правила публикации контента</h2>
          <p>При публикации заданий, услуг, откликов и сообщений пользователь обязуется соблюдать следующие правила:</p>
          <ul>
            <li><b>Запрещён спам.</b> Не допускается многократная публикация одинаковых заданий или услуг, а также рассылка рекламных сообщений.</li>
            <li><b>Запрещён нелегальный контент.</b> Нельзя публиковать материалы, нарушающие законодательство РФ или международное право: экстремизм, наркотики, оружие, порнография, призывы к насилию.</li>
            <li><b>Запрещён мат и оскорбления.</b> Вся коммуникация на платформе должна быть вежливой и профессиональной.</li>
            <li><b>Модерация.</b> Администрация оставляет за собой право удалять любой контент без объяснения причин, а также блокировать пользователей за нарушение правил.</li>
          </ul>
          <div class="legal-highlight">🛡 <strong>Фильтр:</strong> Все задания и услуги проходят предварительную модерацию перед публикацией. Контент, нарушающий правила, отклоняется автоматически.</div>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">4</span> Отказ от ответственности</h2>
          <p>ShiLOT является <strong>информационной площадкой</strong> и не участвует непосредственно в сделках между заказчиками и исполнителями. Платформа предоставляет инструменты для поиска, коммуникации и расчётов, но не несёт ответственности за:</p>
          <ul>
            <li><b>Качество работ.</b> Платформа не проверяет и не гарантирует качество выполнения услуг фрилансерами.</li>
            <li><b>Соблюдение сроков.</b> Исполнители самостоятельно определяют сроки; платформа не отвечает за их нарушение.</li>
            <li><b>Убытки.</b> Платформа не несёт ответственности за прямые или косвенные убытки, возникшие в результате использования сервиса.</li>
            <li><b>Действия третьих лиц.</b> Платформа не отвечает за действия других пользователей, включая мошенничество.</li>
          </ul>
          <p>Все споры разрешаются через <strong>арбитраж платформы</strong>: пользователь может открыть спор в карточке заказа. Администрация рассматривает доказательства (переписку, файлы, историю) и выносит решение о распределении зарезервированных средств. Решение администрации является окончательным.</p>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">5</span> Заключительные положения</h2>
          <p>Настоящее соглашение вступает в силу с момента регистрации пользователя на платформе ShiLOT и действует бессрочно. Администрация имеет право вносить изменения в соглашение в одностороннем порядке с обязательной публикацией актуальной версии на этой странице.</p>
          <p>Если какое-либо положение соглашения будет признано недействительным, это не затрагивает действительность остальных положений.</p>
          <p>По всем вопросам, связанным с соглашением, обращайтесь: <a href="mailto:support@shilot.dev">support@shilot.dev</a></p>
        </div>
      </div>
      <div class="legal-footer-note">
        Используя ShiLOT, вы подтверждаете, что ознакомились и согласны с условиями Пользовательского соглашения.
      </div>
    </div>
  `
}

export function viewPrivacyPage() {
  return `
    <style>
      .pp-hero{text-align:center;padding:56px 16px 36px;position:relative;background:radial-gradient(ellipse at 50% 0%,var(--green-l) 0%,transparent 70%)}
      .pp-badge{display:inline-flex;align-items:center;gap:6px;background:var(--green-l);color:var(--green);border:1px solid rgba(13,148,136,.25);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}
      .pp-pulse-dot{width:6px;height:6px;border-radius:50%;background:var(--green);display:inline-block;animation:ppPulse 1.5s ease-in-out infinite}
      @keyframes ppPulse{0%,100%{opacity:1;box-shadow:0 0 0 0 var(--green-l)}50%{opacity:.6;box-shadow:0 0 0 6px transparent}}
      .pp-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,var(--t-text) 0%,var(--green) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
      .pp-hero p{font-size:15px;line-height:1.7;color:var(--t-muted);max-width:620px;margin:0 auto}
      .pp-wrapper{display:grid;grid-template-columns:240px 1fr;gap:28px;max-width:1200px;margin:0 auto;padding:0 16px 60px;align-items:start}
      .pp-content{display:flex;flex-direction:column;gap:20px}
      .pp-card{background:var(--t-surface);border:1px solid var(--t-line);border-radius:20px;padding:28px 30px;box-shadow:var(--shadow);transition:transform .25s ease,border-color .25s ease,box-shadow .25s ease}
      .pp-card:hover{transform:translateY(-3px);border-color:rgba(13,148,136,.35);box-shadow:var(--shadow-md)}
      .pp-card h2{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:18px;font-weight:700;color:var(--t-text)}
      .pp-card p{margin:0 0 10px;font-size:14px;line-height:1.7;color:var(--t-muted)}
      .pp-card p:last-child{margin-bottom:0}
      .pp-card ul{margin:8px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
      .pp-card ul li{padding:10px 14px;background:var(--t-surface-2);border-radius:10px;font-size:13px;line-height:1.5;color:var(--t-muted);display:flex;align-items:flex-start;gap:10px}
      .pp-card ul li::before{content:"✓";color:var(--green);font-weight:800;font-size:15px;flex-shrink:0;margin-top:1px}
      .pp-card ul li b{color:var(--t-text)}
      .pp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
      .pp-grid-card{background:var(--t-surface);border:1px solid var(--t-line);border-radius:20px;padding:28px 24px;text-align:center;box-shadow:var(--shadow);transition:transform .25s ease,border-color .25s ease,box-shadow .25s ease}
      .pp-grid-card:hover{transform:translateY(-3px);border-color:rgba(13,148,136,.35);box-shadow:var(--shadow-md)}
      .pp-grid-card .pp-gc-icon{font-size:38px;margin-bottom:14px;display:block}
      .pp-grid-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text)}
      .pp-grid-card p{font-size:13px;line-height:1.6;color:var(--t-muted);margin:0}
      .pp-section-title{font-size:20px;font-weight:700;margin:12px 0 18px;color:var(--t-text);grid-column:1/-1}
      .pp-section-title:first-of-type{margin-top:0}
      .pp-guarantee{background:var(--green-l);border:1px solid rgba(13,148,136,.24);border-radius:16px;padding:28px 32px;text-align:center;font-size:16px;font-weight:600;color:var(--t-text);line-height:1.5}
      .pp-guarantee .pp-g-icon{font-size:34px;display:block;margin-bottom:8px}
      .pp-guarantee .pp-g-sub{font-size:13px;font-weight:400;color:var(--t-muted);margin-top:10px;line-height:1.6}
      .pp-actions{display:flex;gap:14px;flex-wrap:wrap;margin-top:16px}
      .pp-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 24px;border-radius:12px;font-size:13px;font-weight:600;border:1px solid var(--t-line);background:var(--t-surface-2);color:var(--t-text);cursor:pointer;transition:all .2s ease;text-decoration:none}
      .pp-btn:hover{border-color:var(--green);background:var(--green-l);color:var(--green);text-decoration:none}
      .pp-btn.primary{background:var(--cta-bg);border-color:var(--cta-bg);color:var(--cta-fg)}
      .pp-btn.primary:hover{background:var(--cta-hover);border-color:var(--cta-hover);color:var(--cta-fg)}
      .pp-footer-note{grid-column:1/-1;text-align:center;padding:20px;background:var(--t-surface);border-radius:14px;border:1px solid var(--t-line);font-size:13px;color:var(--t-muted)}
      .pp-footer-note a{color:var(--green);text-decoration:none}
      .pp-footer-note a:hover{text-decoration:underline}
      .pp-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--t-surface);border:1px solid var(--green);border-radius:14px;padding:14px 22px;font-size:13px;color:var(--t-text);box-shadow:var(--shadow-md);z-index:9999;opacity:0;transition:opacity .3s ease;pointer-events:none}
      .pp-toast.show{opacity:1}
      .pp-shield-anim{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:16px;background:var(--green-l);font-size:30px;margin-bottom:14px}
      @media(max-width:860px){.pp-wrapper{grid-template-columns:1fr}.pp-grid{grid-template-columns:1fr}.pp-hero{padding:40px 16px 24px}.pp-hero h1{font-size:24px}.pp-card,.pp-grid-card{padding:20px 18px}.pp-guarantee{padding:20px 18px;font-size:14px}.pp-actions{flex-direction:column}.pp-btn{width:100%;justify-content:center}}
      @media(max-width:480px){.pp-hero{padding:32px 14px 20px}.pp-hero h1{font-size:20px}.pp-card{padding:16px 14px}}
    </style>
    <div class="pp-wrapper">
      <div class="pp-hero" style="grid-column:1/-1">
        <div class="pp-badge"><span class="pp-pulse-dot"></span> 🛡️ PRIVACY & SECURITY</div>
        <div class="pp-shield-anim">🛡️</div>
        <h1>Защита персональных данных</h1>
        <p>Ваша конфиденциальность — наш приоритет. Мы храним данные в зашифрованном виде на серверах Supabase и обрабатываем их в соответствии с Законом Республики Беларусь № 99-З «О защите персональных данных» и международными стандартами приватности.</p>
      </div>
      ${legalSidebarHTML('privacy')}
      <div class="pp-content">
        <div class="pp-grid">
          <div class="pp-section-title">Что мы собираем и зачем</div>
          <div class="pp-grid-card"><span class="pp-gc-icon">📧</span><h3>Email и Аккаунт</h3><p>Ваш email и имя используются для авторизации через Supabase Auth / Google OAuth. Мы никогда не раскрываем ваш email другим пользователям.</p></div>
          <div class="pp-grid-card"><span class="pp-gc-icon">💬</span><h3>Сообщения и Файлы</h3><p>Тексты сообщений, изображения, файлы и голосовые сообщения хранятся в Supabase Realtime и необходимы для работы чата, заказов и разрешения споров.</p></div>
          <div class="pp-grid-card"><span class="pp-gc-icon">🍪</span><h3>Кэш и Метрика</h3><p>Мы используем Service Worker для кэширования статики и Яндекс.Метрику для сбора анонимной статистики посещений. Файлы cookie не используются для трекинга.</p></div>
        </div>
        <div class="pp-guarantee">
          <span class="pp-g-icon">🤝</span>
          Мы никогда не продаем ваши данные третьим лицам
          <div class="pp-g-sub">За исключением случаев, прямо предусмотренных законодательством, или при необходимости для функционирования инфраструктуры (хостинг Supabase, CDN jsDelivr). Все данные передаются исключительно по зашифрованным каналам (HTTPS / TLS 1.3).</div>
        </div>
        <div class="pp-card">
          <h2>🔐 Ваши права</h2>
          <p>В соответствии с законодательством вы имеете право:</p>
          <ul>
            <li><b>Доступ к данным.</b> Запросить полную информацию о том, какие данные мы храним.</li>
            <li><b>Исправление данных.</b> Изменить или дополнить свои персональные данные в настройках профиля.</li>
            <li><b>Удаление данных.</b> Запросить полное удаление вашего аккаунта и всех связанных данных.</li>
            <li><b>Экспорт данных.</b> Получить копию всех ваших данных в машиночитаемом формате.</li>
            <li><b>Отзыв согласия.</b> В любой момент отозвать согласие на обработку данных, что повлечёт удаление аккаунта.</li>
          </ul>
          <div class="pp-actions">
            <button class="pp-btn primary" onclick="window.__PP_TOAST('Запрос отправлен администрации ShiLOT. Мы свяжемся с вами в ближайшее время.')">🗑️ Запросить удаление аккаунта</button>
            <button class="pp-btn" onclick="window.__PP_TOAST('Запрос на экспорт данных отправлен. Вы получите архив на email в течение 48 часов.')">📥 Запросить экспорт данных</button>
          </div>
        </div>
        <div class="pp-card">
          <h2>🕒 Хранение и защита</h2>
          <p>Все персональные данные хранятся на серверах Supabase (AWS Frankfurt, Германия) и защищены следующими мерами:</p>
          <ul>
            <li><b>Шифрование HTTPS / TLS 1.3.</b> Все данные передаются по защищённому протоколу. Пароли хешируются алгоритмом bcrypt встроенными средствами Supabase Auth.</li>
            <li><b>RLS-политики Supabase.</b> Пользователь видит только свои данные. Даже администратор не имеет прямого доступа к содержимому приватных сообщений.</li>
            <li><b>Резервное копирование.</b> База данных ежедневно резервируется. Срок хранения резервных копий — 30 дней, после чего они автоматически удаляются.</li>
            <li><b>Срок хранения.</b> Мы храним ваши данные до момента удаления аккаунта. После запроса на удаление все данные безвозвратно удаляются в течение 7 рабочих дней.</li>
          </ul>
        </div>
      </div>
      <div class="pp-footer-note">
        По вопросам обработки персональных данных: <a href="mailto:support@shilot.xyz">support@shilot.xyz</a>
      </div>
    </div>
    <div id="ppToast" class="pp-toast"></div>
  `
}

window.__PP_TOAST = function(msg) {
  var el = document.getElementById('ppToast')
  if (!el) return
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(el._t)
  el._t = setTimeout(function(){ el.classList.remove('show') }, 4000)
}
function initCalculatorEvents() {
  var sFriends = document.getElementById('slider-friends');
  var sVolume = document.getElementById('slider-volume');
  var pToggle = document.getElementById('premium-toggle');
  var vFriends = document.getElementById('friends-val');
  var vVolume = document.getElementById('volume-val');
  var rAmount = document.getElementById('calc-result-amount');
  var btnCopy = document.getElementById('btn-copy-ref');
  var inputRef = document.getElementById('ref-link-input');
  if (!sFriends || !sVolume || !rAmount) return;

  function recalculate() {
    var friends = parseInt(sFriends.value);
    var volume = parseInt(sVolume.value);
    var isPremium = pToggle.checked;
    var percent = isPremium ? REF_CONFIG.SUBSCRIPTION_COMMISSION : REF_CONFIG.ORDER_COMMISSION;
    if (vFriends) vFriends.textContent = friends;
    if (vVolume) vVolume.textContent = volume.toLocaleString() + ' ₽';
    var revenue = Math.round(friends * volume * percent);
    animateCounter(rAmount, parseInt(String(rAmount.textContent).replace(/\s/g, '')) || 0, revenue);
  }

  sFriends.addEventListener('input', recalculate);
  sVolume.addEventListener('input', recalculate);
  if (pToggle) pToggle.addEventListener('change', recalculate);

  if (btnCopy && inputRef) {
    btnCopy.addEventListener('click', function(e) {
      e.stopPropagation();
      if (inputRef.value.includes('register')) {
        navigator.clipboard.writeText(inputRef.value).then(function() {
          btnCopy.innerHTML = '<span class="btn-text">Скопировано! ✓</span>';
          btnCopy.classList.add('copied');
          setTimeout(function() {
            btnCopy.innerHTML = '<span class="btn-text">Копировать</span>';
            btnCopy.classList.remove('copied');
          }, 2000);
        });
      }
    });
  }
  recalculate();
}

function animateCounter(element, start, end) {
  if (start === end) return;
  var duration = 400;
  var startTime = performance.now();

  function update(now) {
    var elapsed = now - startTime;
    var progress = Math.min(elapsed / duration, 1);
    var ease = 1 - Math.pow(1 - progress, 3);
    var current = Math.floor(start + (end - start) * ease);
    element.textContent = current.toLocaleString();
    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.textContent = end.toLocaleString();
    }
  }
  requestAnimationFrame(update);
}

function initAccordionEvents() {
  document.querySelectorAll('.accordion-item').forEach(function(item) {
    var header = item.querySelector('.accordion-header');
    if (header && !header._accordionBound) {
      header._accordionBound = true;
      header.addEventListener('click', function(e) {
        e.stopPropagation();
        var isActive = item.classList.contains('active');
        document.querySelectorAll('.accordion-item').forEach(function(el) {
          el.classList.remove('active');
        });
        if (!isActive)       item.classList.add('active');
      });
    }
  });
}

export function viewHowItWorksPage() {
  return '<div id="hiw-app">' +
    '<style>' +
    '#hiw-app{--hiw-bg:radial-gradient(ellipse at 50% 0%,var(--green-l) 0%,transparent 70%);--hiw-card-bg:var(--t-surface);--hiw-border:var(--t-line);--hiw-neon:var(--green);--hiw-neon-soft:var(--green-l);min-height:100vh;padding-bottom:60px}' +
    '.hiw-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.hiw-hero{text-align:center;padding:56px 16px 36px;position:relative;background:var(--hiw-bg)}' +
    '.hiw-badge{display:inline-flex;align-items:center;gap:6px;background:var(--hiw-neon-soft);color:var(--hiw-neon);border:1px solid rgba(13,148,136,.25);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.hiw-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 14px;background:linear-gradient(135deg,var(--t-text) 0%,var(--green) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.hiw-hero p{font-size:16px;line-height:1.6;color:var(--t-muted);max-width:580px;margin:0 auto 28px}' +
    '.hiw-toggle-group{display:inline-flex;background:var(--t-surface);border-radius:14px;padding:4px;border:1px solid var(--hiw-border);margin-bottom:36px;box-shadow:var(--shadow)}' +
    '.hiw-toggle-btn{padding:10px 24px;border-radius:10px;font-size:14px;font-weight:600;border:none;background:transparent;color:var(--t-muted);cursor:pointer;transition:all .2s ease;outline:none}' +
    '.hiw-toggle-btn.active{background:var(--cta-bg);color:var(--cta-fg)}' +
    '.hiw-toggle-btn:hover:not(.active){color:var(--t-text);background:var(--t-surface-2)}' +
    '.hiw-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:44px}' +
    '.hiw-step{background:var(--hiw-card-bg);border:1px solid var(--hiw-border);border-radius:18px;padding:26px 20px;text-align:center;box-shadow:var(--shadow);transition:all .25s ease;position:relative;overflow:hidden}' +
    '.hiw-step:hover{transform:translateY(-4px);border-color:var(--green);box-shadow:var(--shadow-md)}' +
    '.hiw-step::before{content:"";position:absolute;top:-50%;left:-50%;width:200%;height:200%;background:radial-gradient(circle at center,var(--green-l),transparent 70%);opacity:0;transition:opacity .4s ease;pointer-events:none}' +
    '.hiw-step:hover::before{opacity:.4}' +
    '.hiw-step-num{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;background:var(--hiw-neon-soft);color:var(--hiw-neon);font-size:18px;font-weight:800;margin-bottom:14px;transition:all .2s ease;position:relative}' +
    '.hiw-step:hover .hiw-step-num{background:var(--green);color:var(--cta-fg)}' +
    '.hiw-step-num::after{display:none}' +
    '.hiw-step-icon{font-size:30px;margin-bottom:10px;display:block}' +
    '.hiw-step h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text);line-height:1.3}' +
    '.hiw-step p{font-size:13px;line-height:1.6;color:var(--t-muted);margin:0}' +
    '.hiw-compare{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}' +
    '.hiw-compare-card{background:var(--hiw-card-bg);border:1px solid var(--hiw-border);border-radius:18px;padding:28px 24px;box-shadow:var(--shadow);transition:all .25s ease}' +
    '.hiw-compare-card:hover{border-color:var(--green);box-shadow:var(--shadow-md);transform:translateY(-2px)}' +
    '.hiw-compare-card.hiw-customer{background:linear-gradient(135deg,var(--green-l),var(--t-surface))}' +
    '.hiw-compare-card h3{font-size:17px;font-weight:700;margin:0 0 6px;color:var(--t-text)}' +
    '.hiw-compare-card .hiw-role-badge{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;padding:3px 10px;border-radius:6px;margin-bottom:10px}' +
    '.hiw-customer .hiw-role-badge{background:var(--green-l);color:var(--green)}' +
    '.hiw-freelancer .hiw-role-badge{background:rgba(14,165,233,.12);color:var(--ice-cyan)}' +
    '.hiw-compare-card.hiw-freelancer{background:linear-gradient(135deg,rgba(14,165,233,.08),var(--t-surface))}' +
    '.hiw-compare-card ul{list-style:none;padding:0;margin:12px 0 0;display:flex;flex-direction:column;gap:8px}' +
    '.hiw-compare-card ul li{padding:10px 14px;background:var(--t-surface-2);border-radius:10px;font-size:13px;line-height:1.5;color:var(--t-muted);display:flex;align-items:center;gap:8px}' +
    '.hiw-compare-card ul li::before{content:"✨";font-size:14px}' +
    '.hiw-compare-card ul li b{color:var(--t-text)}' +
    '.hiw-cta{text-align:center;padding:48px 16px}' +
    '.hiw-cta h2{font-size:28px;font-weight:800;margin:0 0 10px;color:var(--t-text)}' +
    '.hiw-cta p{color:var(--t-muted);margin:0 0 24px;font-size:15px}' +
    '.hiw-cta .hiw-cta-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 32px;border-radius:12px;font-size:15px;font-weight:700;border:none;background:var(--cta-bg);color:var(--cta-fg);cursor:pointer;transition:all .2s ease;text-decoration:none;box-shadow:var(--shadow)}' +
    '.hiw-cta .hiw-cta-btn:hover{transform:translateY(-2px);background:var(--cta-hover);box-shadow:var(--shadow-md)}' +
    '@media(max-width:900px){.hiw-steps{grid-template-columns:repeat(2,1fr)}.hiw-compare{grid-template-columns:1fr}}' +
    '@media(max-width:500px){.hiw-steps{grid-template-columns:1fr}.hiw-hero{padding:40px 16px 24px}.hiw-step{padding:20px 16px}.hiw-compare-card{padding:20px 16px}}' +
    '</style>' +
    '<div class="hiw-hero"><div class="hiw-badge">🚀 ПОШАГОВОЕ РУКОВОДСТВО</div><h1>Простой путь от идеи до готового результата ⚡</h1><p>ShiLOT — фриланс-маркетплейс с нулевой комиссией. Выберите свою роль ниже и узнайте, как начать зарабатывать или находить исполнителей.</p><div class="hiw-toggle-group"><button class="hiw-toggle-btn active" data-hiw-role="customer" onclick="document.getElementById('+"'hiw-app'"+').setAttribute('+"'data-hiw-role'"+','+"'customer'"+');this.parentElement.querySelectorAll('+"'.hiw-toggle-btn'"+').forEach(function(b){b.classList.remove('+"'active'"+')});this.classList.add('+"'active'"+');document.getElementById('+"'hiw-steps-grid'"+').innerHTML=window.__HIW_CUSTOMER">👤 Я Заказчик</button><button class="hiw-toggle-btn" data-hiw-role="freelancer" onclick="document.getElementById('+"'hiw-app'"+').setAttribute('+"'data-hiw-role'"+','+"'freelancer'"+');this.parentElement.querySelectorAll('+"'.hiw-toggle-btn'"+').forEach(function(b){b.classList.remove('+"'active'"+')});this.classList.add('+"'active'"+');document.getElementById('+"'hiw-steps-grid'"+').innerHTML=window.__HIW_FREELANCER">💼 Я Фрилансер</button></div></div>' +
    '<div class="hiw-container"><div id="hiw-steps-grid" class="hiw-steps"></div>' +
    '<div class="hiw-compare"><div class="hiw-compare-card hiw-customer"><div class="hiw-role-badge">👤 ЗАКАЗЧИК</div><h3>Для тех, кто ищет исполнителей</h3><ul><li><b>Разместите заказ</b> — бесплатно, за 30 секунд</li><li><b>Выберите исполнителя</b> по портфолио в Таверне</li><li><b>Работайте в чате</b> с Realtime-безопасностью</li><li><b>Оплата после приёмки</b> — Safe Deal с эскроу</li></ul></div><div class="hiw-compare-card hiw-freelancer"><div class="hiw-role-badge">💼 ФРИЛАНСЕР</div><h3>Для тех, кто хочет зарабатывать</h3><ul><li><b>Создайте профиль</b> и витрину услуг</li><li><b>Откликайтесь бесплатно</b> в ленте Таверны</li><li><b>Выполняйте заказ</b> в удобном рабочем пространстве</li><li><b>Получайте 100% оплаты</b> без комиссий платформы</li></ul></div></div>' +
    '<div class="hiw-cta"><h2>Готовы начать? 🚀</h2><p>Присоединяйтесь к сообществу ShiLOT прямо сейчас</p><a href="/register" data-link class="hiw-cta-btn">Начать бесплатно →</a></div></div></div>'
}

window.__HIW_CUSTOMER = [
  '<div class="hiw-step"><span class="hiw-step-icon">📝</span><div class="hiw-step-num">1</div><h3>Публикация заказа за 30 секунд</h3><p>Разместите задание бесплатно — подробное описание, бюджет, сроки. Мгновенная модерация и попадание в ленту Таверны.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">👥</span><div class="hiw-step-num">2</div><h3>Выбор исполнителя по портфолио</h3><p>Просматривайте отклики, изучайте портфолио и рейтинг фрилансеров. Свяжитесь с подходящим кандидатом через чат.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">🤝</span><div class="hiw-step-num">3</div><h3>Безопасная работа через чат</h3><p>Realtime-чат, обмен файлами, голосовые сообщения. Встроенный Safe Deal резервирует средства на время работы.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">✅</span><div class="hiw-step-num">4</div><h3>Приём работы без комиссий</h3><p>Проверьте результат, подтвердите выполнение. Исполнитель получает 100% оплаты — ShiLOT не берёт комиссию на этапе бета-теста.</p></div>'
].join('')

window.__HIW_FREELANCER = [
  '<div class="hiw-step"><span class="hiw-step-icon">🎨</span><div class="hiw-step-num">1</div><h3>Создание профиля и витрины услуг</h3><p>Заполните портфолио, укажите навыки, создайте витрину услуг с примерами работ. Получайте заявки от заказчиков напрямую.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">🎯</span><div class="hiw-step-num">2</div><h3>Бесплатные отклики в Таверне</h3><p>Просматривайте задания в ленте Таверны и откликайтесь бесплатно. Никаких планов и коннектов — только ваш талант.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-num">3</span><h3>Выполнение заказа</h3><p>Работайте в структурированном рабочем пространстве с чек-листами, файлами и чатом. Заказчик видит прогресс в реальном времени.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-num">4</span><h3>Получение 100% оплаты на счёт</h3><p>После подтверждения заказчиком средства мгновенно поступают на баланс. Вывод без задержек на любую карту РФ.</p></div>'
].join('')

document.addEventListener('DOMContentLoaded', function() {
  var el = document.getElementById('hiw-steps-grid')
  if (el && !el.innerHTML) el.innerHTML = window.__HIW_CUSTOMER
})

export function viewFaqPage() {
  return '<div id="faq-app">' +
    '<style>' +
    '#faq-app{min-height:100vh;padding-bottom:60px}' +
    '.faq-hero{text-align:center;padding:56px 16px 36px;position:relative;background:radial-gradient(ellipse at 50% 0%,rgba(14,165,233,.1) 0%,transparent 70%)}' +
    '.faq-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(14,165,233,.12);color:var(--ice-cyan);border:1px solid rgba(14,165,233,.24);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.faq-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 14px;background:linear-gradient(135deg,var(--t-text) 0%,var(--green) 60%,var(--ice-cyan) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.faq-hero p{font-size:16px;line-height:1.6;color:var(--t-muted);max-width:560px;margin:0 auto}' +
    '.faq-container{max-width:820px;margin:0 auto;padding:0 16px}' +
    '.faq-search-wrap{position:relative;margin-bottom:24px}' +
    '.faq-search-wrap .faq-search-icon{position:absolute;left:18px;top:50%;transform:translateY(-50%);font-size:18px;opacity:.6;pointer-events:none}' +
    '.faq-search{width:100%;padding:15px 18px 15px 50px;border-radius:14px;border:1px solid var(--t-line);background:var(--t-surface);color:var(--t-text);font-size:14px;outline:none;transition:all .2s ease;box-sizing:border-box;box-shadow:var(--shadow)}' +
    '.faq-search::placeholder{color:var(--t-muted)}' +
    '.faq-search:focus{border-color:var(--green);box-shadow:0 0 0 3px var(--green-l)}' +
    '.faq-chip-group{display:flex;gap:8px;margin-bottom:28px;flex-wrap:wrap}' +
    '.faq-chip{padding:8px 16px;border-radius:10px;font-size:13px;font-weight:600;border:1px solid var(--t-line);background:var(--t-surface);color:var(--t-muted);cursor:pointer;transition:all .2s ease;outline:none;white-space:nowrap}' +
    '.faq-chip:hover{border-color:var(--green);color:var(--t-text)}' +
    '.faq-chip.active{background:var(--green-l);border-color:var(--green);color:var(--green)}' +
    '.faq-list{display:flex;flex-direction:column;gap:12px}' +
    '.faq-accordion{background:var(--t-surface);border:1px solid var(--t-line);border-radius:16px;overflow:hidden;box-shadow:var(--shadow);transition:all .25s ease}' +
    '.faq-accordion:hover{border-color:rgba(13,148,136,.35);box-shadow:var(--shadow-md)}' +
    '.faq-accordion.open{border-color:var(--green)}' +
    '.faq-accordion .faq-q{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;background:none;border:none;color:var(--t-text);font-size:14px;font-weight:600;cursor:pointer;text-align:left;transition:all .2s ease;outline:none;line-height:1.4}' +
    '.faq-accordion:hover .faq-q{color:var(--green)}' +
    '.faq-accordion .faq-arrow{flex-shrink:0;width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:var(--t-surface-2);font-size:12px;transition:all .25s ease;color:var(--t-muted)}' +
    '.faq-accordion.open .faq-arrow{transform:rotate(180deg);background:var(--green-l);color:var(--green)}' +
    '.faq-accordion .faq-body{max-height:0;overflow:hidden;transition:max-height .4s cubic-bezier(.22,1,.36,1),opacity .3s ease,padding .3s ease;opacity:0;padding:0 22px}' +
    '.faq-accordion.open .faq-body{max-height:400px;opacity:1;padding:0 22px 20px}' +
    '.faq-accordion .faq-body-inner{font-size:13px;line-height:1.7;color:var(--t-muted)}' +
    '.faq-accordion .faq-body-inner a{color:var(--green);text-decoration:none}' +
    '.faq-accordion .faq-body-inner a:hover{text-decoration:underline}' +
    '.faq-accordion .faq-tag{display:inline-block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding:2px 8px;border-radius:6px;margin-left:10px}' +
    '.faq-tag-safety{background:var(--green-l);color:var(--green)}' +
    '.faq-tag-payment{background:rgba(245,158,11,.14);color:#D97706}' +
    '.faq-tag-orders{background:rgba(14,165,233,.14);color:var(--ice-cyan)}' +
    '.faq-tag-account{background:rgba(139,92,246,.14);color:#8B5CF6}' +
    '.faq-empty{text-align:center;padding:48px 16px;color:var(--t-muted);font-size:15px}' +
    '.faq-empty .faq-empty-icon{font-size:48px;margin-bottom:12px;display:block}' +
    '@media(max-width:500px){.faq-hero{padding:40px 16px 24px}.faq-accordion .faq-q{padding:14px 16px;font-size:13px}.faq-chip{padding:6px 14px;font-size:12px}.faq-search{padding:14px 14px 14px 44px;font-size:13px}}' +
    '</style>' +
    '<div class="faq-hero"><div class="faq-badge">❓ HEY, LOOK HERE!</div><h1>Вопросы и ответы</h1><p>Всё, что вы хотели знать о фриланс-маркетплейсе ShiLOT. Найдите ответ с помощью поиска или выберите категорию.</p></div>' +
    '<div class="faq-container"><div class="faq-search-wrap"><span class="faq-search-icon">🔍</span><input class="faq-search" id="faqSearch" type="text" placeholder="Ищите ответ (например, комиссия, профиль, чат)..." oninput="window.__FAQ_FILTER&&window.__FAQ_FILTER()"></div>' +
    '<div class="faq-chip-group" id="faqChips"><button class="faq-chip active" data-faq-cat="all" onclick="window.__FAQ_SETCAT(this)">🔥 Все вопросы</button><button class="faq-chip" data-faq-cat="safety" onclick="window.__FAQ_SETCAT(this)">🛡️ Безопасность</button><button class="faq-chip" data-faq-cat="payment" onclick="window.__FAQ_SETCAT(this)">💳 Оплата</button><button class="faq-chip" data-faq-cat="orders" onclick="window.__FAQ_SETCAT(this)">📦 Заказы</button><button class="faq-chip" data-faq-cat="account" onclick="window.__FAQ_SETCAT(this)">👤 Аккаунт</button></div>' +
    '<div class="faq-list" id="faqList"></div></div></div>'
}

window.__FAQ_DATA = [
  {q:"Почему на ShiLOT 0% комиссии?",a:"Мы находимся в режиме <b>Открытого Бета-теста</b> и развиваем экосистему. В этот период платформа не взимает комиссию с заказов — исполнитель получает 100% оплаты. Это наша инвестиция в сообщество: мы хотим, чтобы как можно больше фрилансеров и заказчиков попробовали ShiLOT и помогли нам сделать его лучше. После выхода из беты комиссия составит 5–10% (точные условия будут объявлены заранее за 14 дней).",cat:"payment"},
  {q:"Как безопасно оплатить заказ?",a:"ShiLOT использует механизм <b>Safe Deal</b>: вы пополняете баланс, средства резервируются на платформе (эскроу) и перечисляются исполнителю только после вашего подтверждения, что работа выполнена. Никаких предоплат напрямую фрилансеру — ваши деньги защищены. В случае спора администрация рассматривает доказательства и выносит решение.",cat:"safety"},
  {q:"Как связаться с исполнителем или заказчиком?",a:"На платформе есть встроенный <b>Realtime-чат</b>, доступный из карточки заказа или профиля пользователя. Чат поддерживает текстовые сообщения, обмен файлами, изображениями и голосовыми сообщениями. Вся переписка хранится на сервере и может быть использована как доказательство при разрешении споров. Настоятельно рекомендуем <b>не переходить</b> в сторонние мессенджеры — это лишает вас защиты платформы.",cat:"orders"},
  {q:"Что делать, если возник спор по заказу?",a:"Если вы не можете прийти к соглашению с исполнителем/заказчиком, откройте <b>диспут</b> в карточке заказа. Администрация ShiLOT изучит переписку, приложенные файлы и историю действий, после чего вынесет решение о распределении зарезервированных средств. Обычно ответ занимает до 24 часов. Для срочных вопросов пишите на <a href='mailto:support@shilot.dev'>support@shilot.dev</a>.",cat:"orders"},
  {q:"Как пополнить баланс и вывести деньги?",a:"На данный момент <b>пополнение и вывод средств находятся в разработке</b>. В бета-версии все заказы обрабатываются через резервирование внутреннего баланса. Когда станут доступны интеграции с платёжными системами (СБП, карты РФ), мы объявим об этом отдельно. Следите за обновлениями!",cat:"payment"},
  {q:"Как стать Амбассадором или Модератором?",a:"ShiLOT активно ищет активных участников сообщества! Перейдите на страницу <a href='/careers' data-link>Карьера</a> и заполните анкету. Мы рассматриваем кандидатов с опытом в модерации, SMM, разработке или активной помощью новичкам. Амбассадоры получают ранний доступ к новым функциям, бонусы и расширенные привилегии.",cat:"account"},
  {q:"Как удалить аккаунт?",a:"Вы можете в любой момент запросить удаление аккаунта, написав на <a href='mailto:support@shilot.dev?subject=Запрос%20удаления%20аккаунта'>support@shilot.dev</a>. Все ваши данные будут безвозвратно удалены в течение 7 рабочих дней. Обратите внимание: после удаления восстановить аккаунт невозможно. Если вы просто хотите отдохнуть, можно деактивировать профиль в настройках.",cat:"account"},
  {q:"Как работает модерация контента?",a:"Все задания, услуги, отклики и сообщения проходят автоматическую модерацию. Нарушения правил (спам, нецензурная лексика, нелегальный контент) блокируются алгоритмами. При повторных нарушениях аккаунт может быть заблокирован без возможности восстановления. Вы всегда можете обжаловать блокировку в поддержке.",cat:"safety"}
]

window.__FAQ_FILTER = function() {
  var input = document.getElementById('faqSearch')
  var query = input ? input.value.trim().toLowerCase() : ''
  var cat = (document.querySelector('.faq-chip.active') || {}).getAttribute && document.querySelector('.faq-chip.active').getAttribute('data-faq-cat') || 'all'
  var list = document.getElementById('faqList')
  if (!list) return
  var items = window.__FAQ_DATA.filter(function(item) {
    if (cat !== 'all' && item.cat !== cat) return false
    if (query && item.q.toLowerCase().indexOf(query) === -1 && item.a.toLowerCase().indexOf(query) === -1) return false
    return true
  })
  if (!items.length) {
    list.innerHTML = '<div class="faq-empty"><span class="faq-empty-icon">🔍</span>Ничего не найдено. Попробуйте изменить запрос или категорию.</div>'
    return
  }
  list.innerHTML = items.map(function(item, i) {
    var tagClass = 'faq-tag-' + item.cat
    var tagLabel = {safety:'Безопасность',payment:'Оплата',orders:'Заказы',account:'Аккаунт'}[item.cat] || item.cat
    return '<div class="faq-accordion" data-faq-idx="' + i + '">' +
      '<button class="faq-q" onclick="window.__FAQ_TOGGLE(this)">' +
      '<span>' + item.q + '<span class="faq-tag ' + tagClass + '">' + tagLabel + '</span></span>' +
      '<span class="faq-arrow">▼</span></button>' +
      '<div class="faq-body"><div class="faq-body-inner">' + item.a + '</div></div></div>'
  }).join('')
}

window.__FAQ_SETCAT = function(btn) {
  document.querySelectorAll('.faq-chip').forEach(function(b) { b.classList.remove('active') })
  btn.classList.add('active')
  window.__FAQ_FILTER()
}

window.__FAQ_TOGGLE = function(btn) {
  var accordion = btn.closest('.faq-accordion')
  if (!accordion) return
  var isOpen = accordion.classList.contains('open')
  document.querySelectorAll('.faq-accordion.open').forEach(function(el) { el.classList.remove('open') })
  if (!isOpen) accordion.classList.add('open')
}

document.addEventListener('DOMContentLoaded', function() {
  if (document.getElementById('faqList') && !document.getElementById('faqList').innerHTML) {
    window.__FAQ_FILTER()
  }
})

export function viewForClientsPage() {
  return '<div id="fc-app">' +
    '<style>' +
    '#fc-app{--fc-bg:radial-gradient(ellipse at 50% 0%,var(--green-l) 0%,transparent 70%);--fc-card:var(--t-surface);--fc-border:var(--t-line);--fc-neon:var(--green);--fc-neon2:var(--ice-cyan);min-height:100vh;padding-bottom:60px}' +
    '.fc-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.fc-hero{text-align:center;padding:56px 16px 36px;position:relative;background:var(--fc-bg)}' +
    '.fc-badge{display:inline-flex;align-items:center;gap:6px;background:var(--green-l);color:var(--fc-neon);border:1px solid rgba(13,148,136,.25);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.fc-pulse-dot{width:6px;height:6px;border-radius:50%;background:var(--fc-neon);display:inline-block;animation:fcPulse 1.5s ease-in-out infinite}' +
    '@keyframes fcPulse{0%,100%{opacity:1;box-shadow:0 0 0 0 var(--green-l)}50%{opacity:.6;box-shadow:0 0 0 6px transparent}}' +
    '.fc-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,var(--t-text) 0%,var(--fc-neon) 55%,var(--fc-neon2) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.fc-hero p{font-size:16px;line-height:1.7;color:var(--t-muted);max-width:620px;margin:0 auto 28px}' +
    '.fc-cta-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 32px;border-radius:12px;font-size:15px;font-weight:700;border:none;background:var(--cta-bg);color:var(--cta-fg);cursor:pointer;transition:all .2s ease;text-decoration:none;box-shadow:var(--shadow)}' +
    '.fc-cta-btn:hover{transform:translateY(-2px);background:var(--cta-hover);box-shadow:var(--shadow-md)}' +
    '.fc-section-title{font-size:22px;font-weight:800;margin:48px 0 4px;text-align:center;letter-spacing:-.3px;color:var(--t-text)}' +
    '.fc-section-sub{text-align:center;color:var(--t-muted);font-size:14px;margin:0 0 28px}' +
    '.fc-compare{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:32px 0}' +
    '.fc-compare-card{background:var(--fc-card);border:1px solid var(--fc-border);border-radius:18px;padding:28px 24px;box-shadow:var(--shadow);transition:all .25s ease}' +
    '.fc-compare-card:hover{transform:translateY(-3px);box-shadow:var(--shadow-md)}' +
    '.fc-compare-card.fc-old{border-color:rgba(239,68,68,.25)}' +
    '.fc-compare-card.fc-old:hover{border-color:rgba(239,68,68,.45)}' +
    '.fc-compare-card.fc-old .fc-compare-head{color:#EF4444}' +
    '.fc-compare-card.fc-shilot{border-color:rgba(13,148,136,.3);background:linear-gradient(135deg,var(--green-l),var(--t-surface))}' +
    '.fc-compare-card.fc-shilot:hover{border-color:var(--green)}' +
    '.fc-compare-card.fc-shilot .fc-compare-head{color:var(--fc-neon)}' +
    '.fc-compare-head{font-size:17px;font-weight:700;margin:0 0 4px;display:flex;align-items:center;gap:8px}' +
    '.fc-compare-sub{font-size:12px;color:var(--t-muted);margin:0 0 16px}' +
    '.fc-compare-card ul{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px}' +
    '.fc-compare-card ul li{padding:10px 14px;background:var(--t-surface-2);border-radius:10px;font-size:13px;line-height:1.5;color:var(--t-muted);display:flex;align-items:center;gap:10px}' +
    '.fc-compare-card ul li b{color:var(--t-text)}' +
    '.fc-compare-card.fc-old ul li::before{content:"❌";font-size:13px}' +
    '.fc-compare-card.fc-shilot ul li::before{content:"✅";font-size:13px}' +
    '.fc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 48px}' +
    '.fc-card{background:var(--fc-card);border:1px solid var(--fc-border);border-radius:18px;padding:26px 20px;text-align:center;box-shadow:var(--shadow);transition:all .25s ease;position:relative;overflow:hidden}' +
    '.fc-card:hover{transform:translateY(-4px);border-color:var(--green);box-shadow:var(--shadow-md)}' +
    '.fc-card::before{display:none}' +
    '.fc-card-icon{font-size:34px;margin-bottom:12px;display:block}' +
    '.fc-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text)}' +
    '.fc-card p{font-size:13px;line-height:1.6;color:var(--t-muted);margin:0}' +
    '.fc-cta-section{text-align:center;padding:40px 16px 48px}' +
    '.fc-cta-section h2{font-size:28px;font-weight:800;margin:0 0 10px;color:var(--t-text)}' +
    '.fc-cta-section p{color:var(--t-muted);margin:0 0 24px;font-size:15px}' +
    '@media(max-width:900px){.fc-compare,.fc-grid{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:500px){.fc-hero{padding:40px 16px 24px}.fc-compare,.fc-grid{grid-template-columns:1fr}.fc-card{padding:20px 16px}.fc-compare-card{padding:20px 16px}}' +
    '</style>' +
    '<div class="fc-hero"><div class="fc-badge"><span class="fc-pulse-dot"></span> ДЛЯ ЗАКАЗЧИКОВ</div><h1>Найдите идеального исполнителя без переплат 💎</h1><p>Экономьте до 20% на каждом заказе за счет нулевой комиссии платформы. Прямой чат, прозрачные портфолио и быстрое выполнение — всё, чтобы ваш проект стал реальностью.</p><a href="/tavern" data-link class="fc-cta-btn">Разместить задание бесплатно →</a></div>' +
    '<div class="fc-container"><h2 class="fc-section-title">Сравнение площадок</h2><p class="fc-section-sub">Посмотрите, сколько вы переплачиваете на других биржах</p>' +
    '<div class="fc-compare"><div class="fc-compare-card fc-old"><div class="fc-compare-head">❌ Обычные биржи</div><div class="fc-compare-sub">Средние показатели по рынку</div><ul><li><b>Комиссия до 20%</b> — скрытые наценки к каждой сделке</li><li><b>Долгий вывод</b> — до 5 рабочих дней на выплату</li><li><b>Ограничения</b> — платные подписки и коннекты</li><li><b>Сложные договоры</b> — бюрократия при каждом заказе</li></ul></div>' +
    '<div class="fc-compare-card fc-shilot"><div class="fc-compare-head">✅ ShiLOT (0% Комиссия)</div><div class="fc-compare-sub">Бета-версия — никаких наценок</div><ul><li><b>0% наценок</b> на услуги — платформа бесплатна</li><li><b>Прямое общение</b> с исполнителем в Realtime-чате</li><li><b>Умный поиск</b> по навыкам, рейтингу и портфолио</li><li><b>Мгновенный запуск</b> — заказ опубликован за 30 секунд</li></ul></div></div>' +
    '<h2 class="fc-section-title">Почему заказчики выбирают ShiLOT</h2><p class="fc-section-sub">Четыре причины, которые сэкономят ваши деньги и время</p>' +
    '<div class="fc-grid"><div class="fc-card"><span class="fc-card-icon">⚡</span><h3>Скорость</h3><p>Первые отклики от проверенных фрилансеров уже через 5 минут после публикации. Запускайте проекты без ожидания.</p></div>' +
    '<div class="fc-card"><span class="fc-card-icon">🛡️</span><h3>Гарантия качества</h3><p>Честные отзывы и оценки только после реальных выполненных проектов. Никаких накруток — только реальный опыт.</p></div>' +
    '<div class="fc-card"><span class="fc-card-icon">💬</span><h3>Удобный Realtime-чат</h3><p>Обменивайтесь файлами, ТЗ и голосовыми сообщениями напрямую. Больше не нужно прыгать между мессенджерами.</p></div>' +
    '<div class="fc-card"><span class="fc-card-icon">🎯</span><h3>Без ограничений</h3><p>Создавайте проекты любого масштаба бесплатно. Никаких платных тарифов — только flat rate 0% для всех.</p></div></div>' +
    '<div class="fc-cta-section"><h2>Готовы попробовать? 🚀</h2><p>Опубликуйте своё первое задание бесплатно уже сегодня</p><a href="/tavern" data-link class="fc-cta-btn">Начать бесплатно →</a></div></div></div>'
}

export function viewForFreelancersPage() {
  return '<div id="ff-app">' +
    '<style>' +
    '#ff-app{--ff-bg:radial-gradient(ellipse at 50% 0%,rgba(14,165,233,.1) 0%,transparent 70%);--ff-card:var(--t-surface);--ff-border:var(--t-line);--ff-neon:var(--ice-cyan);--ff-accent:var(--green);min-height:100vh;padding-bottom:60px}' +
    '.ff-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.ff-hero{text-align:center;padding:56px 16px 36px;position:relative;background:var(--ff-bg)}' +
    '.ff-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(14,165,233,.12);color:var(--ff-neon);border:1px solid rgba(14,165,233,.25);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.ff-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,var(--t-text) 0%,var(--ff-neon) 50%,var(--ff-accent) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.ff-hero p{font-size:16px;line-height:1.7;color:var(--t-muted);max-width:620px;margin:0 auto 28px}' +
    '.ff-cta-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 32px;border-radius:12px;font-size:15px;font-weight:700;border:none;background:var(--cta-bg);color:var(--cta-fg);cursor:pointer;transition:all .2s ease;text-decoration:none;box-shadow:var(--shadow)}' +
    '.ff-cta-btn:hover{transform:translateY(-2px);background:var(--cta-hover);box-shadow:var(--shadow-md)}' +
    '.ff-section-title{font-size:22px;font-weight:800;margin:48px 0 4px;text-align:center;letter-spacing:-.3px;color:var(--t-text)}' +
    '.ff-section-sub{text-align:center;color:var(--t-muted);font-size:14px;margin:0 0 28px}' +
    '.ff-calc{background:var(--ff-card);border:1px solid var(--ff-border);border-radius:20px;padding:32px 28px;margin:32px 0;box-shadow:var(--shadow);transition:all .25s ease}' +
    '.ff-calc:hover{border-color:rgba(13,148,136,.35);box-shadow:var(--shadow-md)}' +
    '.ff-calc h3{font-size:17px;font-weight:700;margin:0 0 24px;text-align:center;color:var(--t-text)}' +
    '.ff-calc-row{display:flex;align-items:center;gap:20px;flex-wrap:wrap}' +
    '.ff-calc-label{font-size:14px;font-weight:600;min-width:200px;color:var(--t-text)}' +
    '.ff-calc-input{flex:1;min-width:200px}' +
    '.ff-calc-input input[type="range"]{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:3px;background:var(--t-line);outline:none;cursor:pointer;transition:background .3s ease}' +
    '.ff-calc-input input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:22px;height:22px;border-radius:50%;background:var(--green);cursor:pointer;box-shadow:var(--shadow);transition:transform .2s ease}' +
    '.ff-calc-input input[type="range"]::-webkit-slider-thumb:hover{transform:scale(1.12)}' +
    '.ff-calc-input input[type="range"]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--green);cursor:pointer;border:none;box-shadow:var(--shadow)}' +
    '.ff-calc-val{font-size:28px;font-weight:800;color:var(--green);min-width:130px;text-align:right}' +
    '.ff-calc-results{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:28px}' +
    '.ff-calc-result-card{border-radius:16px;padding:20px 22px;text-align:center;transition:all .25s ease}' +
    '.ff-calc-result-card.ff-loss{background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.22)}' +
    '.ff-calc-result-card.ff-loss .ff-calc-rc-num{color:#EF4444}' +
    '.ff-calc-result-card.ff-gain{background:var(--green-l);border:1px solid rgba(13,148,136,.25)}' +
    '.ff-calc-result-card.ff-gain .ff-calc-rc-num{color:var(--ff-accent)}' +
    '.ff-calc-rc-label{font-size:12px;text-transform:uppercase;letter-spacing:.5px;font-weight:600;color:var(--t-muted);margin-bottom:6px}' +
    '.ff-calc-rc-num{font-size:30px;font-weight:800}' +
    '.ff-calc-rc-sub{font-size:12px;color:var(--t-muted);margin-top:6px}' +
    '.ff-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 48px}' +
    '.ff-card{background:var(--ff-card);border:1px solid var(--ff-border);border-radius:18px;padding:26px 20px;text-align:center;box-shadow:var(--shadow);transition:all .25s ease;position:relative;overflow:hidden}' +
    '.ff-card:hover{transform:translateY(-4px);border-color:var(--green);box-shadow:var(--shadow-md)}' +
    '.ff-card::before{display:none}' +
    '.ff-card-icon{font-size:34px;margin-bottom:12px;display:block}' +
    '.ff-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text)}' +
    '.ff-card p{font-size:13px;line-height:1.6;color:var(--t-muted);margin:0}' +
    '.ff-cta-section{text-align:center;padding:40px 16px 48px}' +
    '.ff-cta-section h2{font-size:28px;font-weight:800;margin:0 0 10px;color:var(--t-text)}' +
    '.ff-cta-section p{color:var(--t-muted);margin:0 0 24px;font-size:15px}' +
    '@media(max-width:900px){.ff-grid{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:500px){.ff-hero{padding:40px 16px 24px}.ff-grid{grid-template-columns:1fr}.ff-card{padding:20px 16px}.ff-calc{padding:20px 16px}.ff-calc-row{flex-direction:column;align-items:stretch;gap:12px}.ff-calc-val{text-align:left;min-width:auto}.ff-calc-results{grid-template-columns:1fr}}' +
    '</style>' +
    '<div class="ff-hero"><div class="ff-badge">💼 ДЛЯ ФРИЛАНСЕРОВ</div><h1>Зарабатывайте 100% от суммы ваших сделок 🚀</h1><p>Хватит отдавать 15–25% своего дохода сторонним сервисам. Работайте на себя на площадке нового поколения с нулевой комиссией и Realtime-коммуникациями.</p><a href="/create-service" data-link class="ff-cta-btn">Создать услугу в каталоге →</a></div>' +
    '<div class="ff-container"><h2 class="ff-section-title">Калькулятор сэкономленных денег</h2><p class="ff-section-sub">Увидьте разницу своими глазами — сколько вы теряете на старых биржах</p>' +
    '<div class="ff-calc"><h3>💰 Ваш доход на ShiLOT</h3><div class="ff-calc-row"><span class="ff-calc-label">Ваш заработок в месяц:</span><div class="ff-calc-input"><input type="range" id="ffCalcSlider" min="10000" max="300000" step="10000" value="100000" oninput="window.__FF_CALC(this.value)"></div><span class="ff-calc-val" id="ffCalcVal">100 000 ₽</span></div>' +
    '<div class="ff-calc-results"><div class="ff-calc-result-card ff-loss"><div class="ff-calc-rc-label">🔥 Сгорает на старых биржах</div><div class="ff-calc-rc-num" id="ffCalcLoss">-20 000 ₽</div><div class="ff-calc-rc-sub">20% комиссии — деньги в мусорку</div></div>' +
    '<div class="ff-calc-result-card ff-gain"><div class="ff-calc-rc-label">✅ Вы забираете на ShiLOT</div><div class="ff-calc-rc-num" id="ffCalcGain">100 000 ₽</div><div class="ff-calc-rc-sub">100% ваших денег — без комиссий</div></div></div></div>' +
    '<h2 class="ff-section-title">Ваши возможности на ShiLOT</h2><p class="ff-section-sub">Всё, что нужно для успешной карьеры фрилансера</p>' +
    '<div class="ff-grid"><div class="ff-card"><span class="ff-card-icon">💰</span><h3>0% Комиссия</h3><p>Вся оплата от заказчика переходит вам полностью. ShiLOT не берёт процент на этапе бета-теста — 100% вашего труда остаются с вами.</p></div>' +
    '<div class="ff-card"><span class="ff-card-icon">🚀</span><h3>Бесплатный старт</h3><p>Коннекты для откликов выдаются каждому пользователю бесплатно. Никаких платных подписок — только ваш талант и желание работать.</p></div>' +
    '<div class="ff-card"><span class="ff-card-icon">📈</span><h3>Быстрый рост профиля</h3><p>Продвигайте свои услуги в Топ каталога, собирайте реальные отзывы и получайте постоянный поток заказов с минимальными усилиями.</p></div>' +
    '<div class="ff-card"><span class="ff-card-icon">🤝</span><h3>Сообщество</h3><p>Становитесь Амбассадором или Модератором ShiLOT, получайте постоянные бонусы, ранний доступ к функциям и расширенные привилегии.</p></div></div>' +
    '<div class="ff-cta-section"><h2>Начните зарабатывать прямо сейчас 💎</h2><p>Создайте свою первую услугу в каталоге и получайте заказы уже сегодня</p><a href="/services" data-link class="ff-cta-btn">Создать услугу →</a></div></div></div>'
}

window.__FF_CALC = function(val) {
  var v = parseInt(val) || 100000
  var elVal = document.getElementById('ffCalcVal')
  var elLoss = document.getElementById('ffCalcLoss')
  var elGain = document.getElementById('ffCalcGain')
  var loss = Math.round(v * 0.2)
  if (elVal) elVal.textContent = v.toLocaleString('ru-RU') + ' ₽'
  if (elLoss) elLoss.textContent = '-' + loss.toLocaleString('ru-RU') + ' ₽'
  if (elGain) elGain.textContent = v.toLocaleString('ru-RU') + ' ₽'
}

document.addEventListener('DOMContentLoaded', function() {
  if (document.getElementById('ffCalcSlider')) { window.__FF_CALC(document.getElementById('ffCalcSlider').value) }
})

export function viewBlogPage() {
  var CATS = [
    { id:'all', label:'🔥 Все статьи' },
    { id:'updates', label:'⚡ Обновления платформы' },
    { id:'guides-f', label:'📘 Гайды фрилансерам' },
    { id:'guides-c', label:'📋 Заказчикам' }
  ]
  var FEATURED = {
    title:'Запуск Открытого Бета-теста ShiLOT: 0% комиссия для всех пользователей',
    tags:['🔥 Главное','3 мин чтения','2026 год'],
    desc:'Рассказываем, почему мы отказались от комиссий на старте, как работает Таверна проектов и что ждет платформу в ближайшем будущем.',
    date:'26 июля 2026',
    gradient:'linear-gradient(135deg,var(--green),var(--ice-cyan))'
  }
  var ARTICLES = [
    { cat:'guides-f', title:'Как получать первые заказы без опыта и отзывов', date:'24 июля 2026', read:'4 мин', gradient:'linear-gradient(135deg,#0EA5E9,#0D9488)',
      body:'<p>Начинающим фрилансерам всегда сложно сделать первый шаг. Кажется, что без портфолио и отзывов никто не доверит заказ. На самом деле, стратегия "нулевого старта" проще, чем вы думаете.</p><p><b>1. Заполните профиль под ключ.</b> Укажите навыки, добавьте хотя бы 2-3 примера работ (даже учебных), напишите подробное описание. Используйте ключевые слова, по которым вас будут искать.</p><p><b>2. Откликайтесь первыми.</b> В Таверне ShiLOT задания сортируются по дате. Чем раньше вы откликнетесь, тем выше шанс, что заказчик прочитает ваше предложение. Пишите индивидуально — не копируйте шаблоны.</p><p><b>3. Предложите минимальный объём.</b> Возьмите небольшую часть работы бесплатно или за символическую плату — создайте прототип, напишите структуру, сделайте набросок. Это покажет ваш уровень и завоюет доверие.</p><p><b>4. Соберите первые отзывы.</b> После каждого выполненного заказа просите заказчика оставить отзыв. Даже 2-3 положительных отзыва кардинально меняют восприятие вашего профиля.</p><p><b>5. Используйте программу Амбассадоров.</b> Активные пользователи получают бонусы и продвижение профиля. Подробнее — на странице Карьера.</p><p>Помните: каждый топ-фрилансер когда-то начинал с нуля. ShiLOT даёт вам равные возможности — пользуйтесь!</p>' },
    { cat:'all', title:'Защита данных и безопасное общение в чате ShiLOT', date:'20 июля 2026', read:'3 мин', gradient:'linear-gradient(135deg,#10B981,#0F766E)',
      body:'<p>Безопасность данных — наш главный приоритет. Мы построили платформу на стеке Supabase с RLS-политиками, которые гарантируют, что каждый пользователь видит только свои данные.</p><p><b>Шифрование передачи.</b> Все соединения защищены протоколом TLS 1.3. Realtime-чат использует WebSocket с end-to-end шифрованием.</p><p><b>RLS-политики.</b> Даже администратор платформы не имеет прямого доступа к содержимому приватных сообщений — только к метаданным (кто, когда, кому).</p><p><b>Safe Deal.</b> Средства резервируются на платформе и перечисляются исполнителю только после подтверждения заказчиком. Никаких предоплат напрямую.</p><p><b>Советы пользователям:</b> Не переходите в сторонние мессенджеры — это лишает вас защиты платформы. Не передавайте пароли и коды подтверждения. В случае подозрительной активности — немедленно пишите в поддержку.</p>' },
    { cat:'all', title:'Программа Амбассадоров: Зарабатывайте на контенте', date:'15 июля 2026', read:'5 мин', gradient:'linear-gradient(135deg,#0284C7,#0D9488)',
      body:'<p>Программа Амбассадоров ShiLOT — это возможность для активных пользователей монетизировать свой контент и влиять на развитие платформы.</p><p><b>Кто может стать Амбассадором?</b> Любой пользователь с активным профилем и желанием помогать сообществу. Мы ищем авторов контента, модераторов, организаторов мероприятий и просто активных участников.</p><p><b>Что нужно делать?</b> Публиковать полезный контент о фрилансе в соцсетях, помогать новичкам в чатах, участвовать в тестировании новых функций, давать обратную связь команде ShiLOT.</p><p><b>Что вы получаете?</b> Ранний доступ к новым функциям, расширенные привилегии на платформе, бонусы и промокоды, доступ к закрытому чату Амбассадоров с командой ShiLOT, мерч и сувениры.</p><p>Подать заявку можно на странице <a href="/careers" data-link>Карьера</a>. Мы рассматриваем все заявки в течение 7 дней.</p>' }
  ]

  return '<div id="blog-app">' +
    '<style>' +
    '#blog-app{--blog-card:var(--t-surface);--blog-border:var(--t-line);min-height:100vh;padding-bottom:60px}' +
    '.blog-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.blog-hero{text-align:center;padding:56px 16px 36px;position:relative;background:radial-gradient(ellipse at 50% 0%,var(--green-l) 0%,transparent 70%)}' +
    '.blog-badge{display:inline-flex;align-items:center;gap:6px;background:var(--green-l);color:var(--green);border:1px solid rgba(13,148,136,.25);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.blog-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,var(--t-text) 0%,var(--green) 55%,var(--ice-cyan) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.blog-hero p{font-size:16px;line-height:1.6;color:var(--t-muted);max-width:560px;margin:0 auto}' +
    '.blog-chips{display:flex;gap:8px;margin:28px 0 32px;flex-wrap:wrap;justify-content:center}' +
    '.blog-chip{padding:8px 16px;border-radius:10px;font-size:13px;font-weight:600;border:1px solid var(--blog-border);background:var(--t-surface);color:var(--t-muted);cursor:pointer;transition:all .2s ease;outline:none}' +
    '.blog-chip:hover{border-color:var(--green);color:var(--t-text)}' +
    '.blog-chip.active{background:var(--green-l);border-color:var(--green);color:var(--green)}' +
    '.blog-featured{display:block;border-radius:20px;overflow:hidden;margin-bottom:32px;text-decoration:none;box-shadow:var(--shadow);transition:all .25s ease}' +
    '.blog-featured:hover{transform:translateY(-3px);box-shadow:var(--shadow-md);text-decoration:none}' +
    '.blog-featured-inner{display:grid;grid-template-columns:1fr 1fr;min-height:280px}' +
    '.blog-featured-visual{background:' + FEATURED.gradient + ';display:flex;align-items:center;justify-content:center;padding:32px;position:relative;overflow:hidden}' +
    '.blog-featured-visual::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 30% 70%,rgba(255,255,255,.15),transparent 60%)}' +
    '.blog-featured-visual span{font-size:72px;position:relative;z-index:1}' +
    '.blog-featured-body{background:var(--blog-card);border:1px solid var(--blog-border);border-left:none;padding:32px 28px;display:flex;flex-direction:column;justify-content:center}' +
    '.blog-featured .blog-tags{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}' +
    '.blog-featured .blog-tags span{padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;background:var(--green-l);color:var(--green)}' +
    '.blog-featured h2{font-size:20px;font-weight:700;margin:0 0 10px;color:var(--t-text);line-height:1.3}' +
    '.blog-featured p{font-size:13px;line-height:1.6;color:var(--t-muted);margin:0 0 14px}' +
    '.blog-featured .blog-date{font-size:12px;color:var(--t-muted)}' +
    '.blog-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:48px}' +
    '.blog-card{background:var(--blog-card);border:1px solid var(--blog-border);border-radius:18px;overflow:hidden;box-shadow:var(--shadow);transition:all .25s ease;cursor:pointer}' +
    '.blog-card:hover{transform:translateY(-4px);border-color:var(--green);box-shadow:var(--shadow-md)}' +
    '.blog-card-visual{height:140px;display:flex;align-items:center;justify-content:center;font-size:44px;position:relative;overflow:hidden}' +
    '.blog-card-body{padding:20px 18px}' +
    '.blog-card .blog-cat-tag{display:inline-block;padding:2px 10px;border-radius:6px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:10px;background:var(--green-l)!important;color:var(--green)!important}' +
    '.blog-card h3{font-size:14px;font-weight:700;margin:0 0 8px;color:var(--t-text);line-height:1.3}' +
    '.blog-card .blog-meta{font-size:11px;color:var(--t-muted);margin-bottom:12px}' +
    '.blog-card .blog-read-btn{padding:8px 16px;border-radius:10px;font-size:12px;font-weight:600;border:1px solid var(--blog-border);background:var(--t-surface-2);color:var(--t-text);cursor:pointer;transition:all .2s ease}' +
    '.blog-card:hover .blog-read-btn{border-color:var(--green);color:var(--green);background:var(--green-l)}' +
    '#blogModal{display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);backdrop-filter:blur(8px);align-items:center;justify-content:center;padding:20px}' +
    '#blogModal.open{display:flex}' +
    '#blogModal .blog-modal-inner{background:var(--t-surface);border:1px solid var(--blog-border);border-radius:20px;max-width:640px;width:100%;max-height:80vh;overflow-y:auto;padding:36px 32px;position:relative;box-shadow:var(--shadow-md)}' +
    '#blogModal .blog-modal-close{position:absolute;top:16px;right:18px;width:36px;height:36px;border-radius:50%;border:1px solid var(--t-line);background:var(--t-surface-2);color:var(--t-muted);font-size:16px;cursor:pointer;transition:all .2s ease;display:flex;align-items:center;justify-content:center}' +
    '#blogModal .blog-modal-close:hover{background:var(--t-surface-hover);color:var(--t-text)}' +
    '#blogModal .blog-modal-cat{display:inline-block;padding:3px 10px;border-radius:6px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:12px;background:var(--green-l);color:var(--green)}' +
    '#blogModal h2{font-size:22px;font-weight:800;margin:0 0 12px;color:var(--t-text);line-height:1.25}' +
    '#blogModal .blog-modal-meta{font-size:12px;color:var(--t-muted);margin-bottom:20px}' +
    '#blogModal .blog-modal-body{font-size:14px;line-height:1.8;color:var(--t-muted)}' +
    '#blogModal .blog-modal-body p{margin:0 0 14px}' +
    '#blogModal .blog-modal-body b{color:var(--t-text)}' +
    '.blog-empty{text-align:center;padding:48px 16px;color:var(--t-muted);font-size:15px;grid-column:1/-1}' +
    '@media(max-width:860px){.blog-featured-inner{grid-template-columns:1fr}.blog-featured-visual{min-height:160px}.blog-grid{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:500px){.blog-hero{padding:40px 16px 24px}.blog-grid{grid-template-columns:1fr}.blog-featured-body{padding:24px 18px}.blog-featured h2{font-size:17px}#blogModal .blog-modal-inner{padding:24px 18px}}' +
    '</style>' +
    '<div class="blog-hero"><div class="blog-badge">📰 НОВОСТИ И ГАЙДЫ</div><h1>Блог ShiLOT: Экосистема, обновления и фриланс 📰</h1><p>Свежие новости платформы, практические гайды для фрилансеров и заказчиков, истории успеха и анонсы.</p></div>' +
    '<div class="blog-container">' +
    '<div class="blog-chips" id="blogChips">' + CATS.map(function(c){return '<button class="blog-chip' + (c.id==='all'?' active':'') + '" data-blog-cat="' + c.id + '" onclick="window.__BLOG_FILTER(this)">' + c.label + '</button>'}).join('') + '</div>' +
    '<a class="blog-featured blog-featured-all" href="javascript:void(0)" onclick="window.__BLOG_OPEN(' + "'" + FEATURED.title.replace(/'/g,"\\'") + "','" + FEATURED.tags[0] + "','" + FEATURED.date + "','" + FEATURED.desc.replace(/'/g,"\\'") + "'" + ')">' +
    '<div class="blog-featured-inner"><div class="blog-featured-visual"><span>🚀</span></div><div class="blog-featured-body"><div class="blog-tags">' + FEATURED.tags.map(function(t){return '<span>' + t + '</span>'}).join('') + '</div><h2>' + FEATURED.title + '</h2><p>' + FEATURED.desc + '</p><span class="blog-date">' + FEATURED.date + '</span></div></div></a>' +
    '<div class="blog-grid" id="blogGrid"></div></div>' +
    '<div id="blogModal"><div class="blog-modal-inner"><button class="blog-modal-close" onclick="document.getElementById('+"'blogModal'"+').classList.remove('+"'open'"+')">✕</button><div class="blog-modal-cat" id="blogModalCat"></div><h2 id="blogModalTitle"></h2><div class="blog-modal-meta" id="blogModalMeta"></div><div class="blog-modal-body" id="blogModalBody"></div></div></div></div>'
}

window.__BLOG_CATS = { 'guides-f':'📘 Гайды','guides-c':'📋 Советы','updates':'⚡ Обновления','all':'🔥 Все' }
window.__BLOG_DATA = [
  { cat:'guides-f', title:'Как получать первые заказы без опыта и отзывов', date:'24 июля 2026', read:'4 мин', gradient:'linear-gradient(135deg,#a78bfa,#6366f1)', icon:'🚀',
    body:'<p>Начинающим фрилансерам всегда сложно сделать первый шаг. Кажется, что без портфолио и отзывов никто не доверит заказ. На самом деле, стратегия "нулевого старта" проще, чем вы думаете.</p><p><b>1. Заполните профиль под ключ.</b> Укажите навыки, добавьте хотя бы 2-3 примера работ (даже учебных), напишите подробное описание. Используйте ключевые слова, по которым вас будут искать.</p><p><b>2. Откликайтесь первыми.</b> В Таверне ShiLOT задания сортируются по дате. Чем раньше вы откликнетесь, тем выше шанс, что заказчик прочитает ваше предложение. Пишите индивидуально — не копируйте шаблоны.</p><p><b>3. Предложите минимальный объём.</b> Возьмите небольшую часть работы бесплатно или за символическую плату — создайте прототип, напишите структуру, сделайте набросок. Это покажет ваш уровень и завоюет доверие.</p><p><b>4. Соберите первые отзывы.</b> После каждого выполненного заказа просите заказчика оставить отзыв. Даже 2-3 положительных отзыва кардинально меняют восприятие вашего профиля.</p><p><b>5. Используйте программу Амбассадоров.</b> Активные пользователи получают бонусы и продвижение профиля. Подробнее — на странице Карьера.</p><p>Помните: каждый топ-фрилансер когда-то начинал с нуля. ShiLOT даёт вам равные возможности — пользуйтесь!</p>' },
  { cat:'all', title:'Защита данных и безопасное общение в чате ShiLOT', date:'20 июля 2026', read:'3 мин', gradient:'linear-gradient(135deg,#34d399,#059669)', icon:'🛡️',
    body:'<p>Безопасность данных — наш главный приоритет. Мы построили платформу на стеке Supabase с RLS-политиками, которые гарантируют, что каждый пользователь видит только свои данные.</p><p><b>Шифрование передачи.</b> Все соединения защищены протоколом TLS 1.3. Realtime-чат использует WebSocket с end-to-end шифрованием.</p><p><b>RLS-политики.</b> Даже администратор платформы не имеет прямого доступа к содержимому приватных сообщений — только к метаданным (кто, когда, кому).</p><p><b>Safe Deal.</b> Средства резервируются на платформе и перечисляются исполнителю только после подтверждения заказчиком. Никаких предоплат напрямую.</p><p><b>Советы пользователям:</b> Не переходите в сторонние мессенджеры — это лишает вас защиты платформы. Не передавайте пароли и коды подтверждения. В случае подозрительной активности — немедленно пишите в поддержку.</p>' },
  { cat:'all', title:'Программа Амбассадоров: Зарабатывайте на контенте', date:'15 июля 2026', read:'5 мин', gradient:'linear-gradient(135deg,#fbbf24,#f59e0b)', icon:'🌟',
    body:'<p>Программа Амбассадоров ShiLOT — это возможность для активных пользователей монетизировать свой контент и влиять на развитие платформы.</p><p><b>Кто может стать Амбассадором?</b> Любой пользователь с активным профилем и желанием помогать сообществу. Мы ищем авторов контента, модераторов, организаторов мероприятий и просто активных участников.</p><p><b>Что нужно делать?</b> Публиковать полезный контент о фрилансе в соцсетях, помогать новичкам в чатах, участвовать в тестировании новых функций, давать обратную связь команде ShiLOT.</p><p><b>Что вы получаете?</b> Ранний доступ к новым функциям, расширенные привилегии на платформе, бонусы и промокоды, доступ к закрытому чату Амбассадоров с командой ShiLOT, мерч и сувениры.</p><p>Подать заявку можно на странице <a href="/careers" data-link>Карьера</a>. Мы рассматриваем все заявки в течение 7 дней.</p>' }
]

window.__BLOG_FILTER = function(btn) {
  document.querySelectorAll('.blog-chip').forEach(function(b){b.classList.remove('active')})
  btn.classList.add('active')
  var cat = btn.getAttribute('data-blog-cat')
  var grid = document.getElementById('blogGrid')
  if (!grid) return
  var items = cat === 'all' ? window.__BLOG_DATA : window.__BLOG_DATA.filter(function(a){ return a.cat === cat || a.cat === 'all' })
  if (!items.length) { grid.innerHTML = '<div class="blog-empty">😕 Статей в этой категории пока нет</div>'; return }
  grid.innerHTML = items.map(function(a,i){
    var cl = window.__BLOG_CATS[a.cat] || 'Статья'
    return '<div class="blog-card" onclick="window.__BLOG_OPEN(' + "'" + a.title.replace(/'/g,"\\'") + "','" + cl + "','" + a.date + ' · ' + a.read + "','" + a.body.replace(/'/g,"\\'").replace(/\n/g,'') + "'" + ')">' +
      '<div class="blog-card-visual" style="background:' + a.gradient + '"><span>' + a.icon + '</span></div>' +
      '<div class="blog-card-body"><span class="blog-cat-tag" style="background:' + a.gradient.replace('linear-gradient','').replace('deg','') + '1;color:' + a.gradient.split(',')[1].trim() + '">' + cl + '</span>' +
      '<h3>' + a.title + '</h3><div class="blog-meta">' + a.date + ' · ' + a.read + '</div>' +
      '<button class="blog-read-btn">📖 Читать статью</button></div></div>'
  }).join('')
}

window.__BLOG_OPEN = function(title, cat, meta, body) {
  document.getElementById('blogModalCat').textContent = cat
  document.getElementById('blogModalTitle').textContent = title
  document.getElementById('blogModalMeta').textContent = meta
  document.getElementById('blogModalBody').innerHTML = body
  document.getElementById('blogModal').classList.add('open')
}

document.addEventListener('DOMContentLoaded', function() {
  if (document.getElementById('blogGrid') && !document.getElementById('blogGrid').innerHTML) window.__BLOG_FILTER(document.querySelector('.blog-chip.active') || document.querySelector('.blog-chip'))
})
document.addEventListener('click', function(e) {
  var m = document.getElementById('blogModal')
  if (m && m.classList.contains('open') && e.target === m) m.classList.remove('open')
})

export function viewMobilePage() {
  return '<div id="mobile-app">' +
    '<style>' +
    '#mobile-app{--mb-card:var(--t-surface);--mb-border:var(--t-line);--mb-neon:var(--ice-cyan);--mb-accent:var(--green);min-height:100vh;padding-bottom:60px}' +
    '.mb-container{max-width:960px;margin:0 auto;padding:0 16px}' +
    '.mb-hero{text-align:center;padding:56px 16px 36px;position:relative;background:radial-gradient(ellipse at 50% 0%,rgba(14,165,233,.1) 0%,transparent 70%)}' +
    '.mb-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(14,165,233,.12);color:var(--mb-neon);border:1px solid rgba(14,165,233,.25);padding:4px 12px;border-radius:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.mb-pulse-dot{width:6px;height:6px;border-radius:50%;background:var(--mb-neon);display:inline-block;animation:mbPulse 1.5s ease-in-out infinite}' +
    '@keyframes mbPulse{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(14,165,233,.35)}50%{opacity:.6;box-shadow:0 0 0 6px transparent}}' +
    '.mb-hero h1{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,var(--t-text) 0%,var(--mb-neon) 50%,var(--mb-accent) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.mb-hero p{font-size:16px;line-height:1.7;color:var(--t-muted);max-width:560px;margin:0 auto 28px}' +
    '.mb-install-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 32px;border-radius:12px;font-size:15px;font-weight:700;border:none;background:var(--cta-bg);color:var(--cta-fg);cursor:pointer;transition:all .2s ease;text-decoration:none;box-shadow:var(--shadow)}' +
    '.mb-install-btn:hover{transform:translateY(-2px);background:var(--cta-hover);box-shadow:var(--shadow-md)}' +
    '.mb-install-btn:disabled{opacity:.5;cursor:not-allowed;transform:none}' +
    '.mb-mockup{display:flex;justify-content:center;margin:36px 0 20px;position:relative}' +
    '.mb-mockup-frame{width:220px;height:420px;border-radius:36px;border:3px solid var(--t-line);background:var(--t-surface);position:relative;overflow:hidden;box-shadow:var(--shadow-md)}' +
    '.mb-mockup-frame::before{content:"";position:absolute;top:0;left:0;right:0;height:26px;background:var(--t-surface-2)}' +
    '.mb-mockup-frame::after{content:"•";position:absolute;top:5px;left:50%;transform:translateX(-50%);font-size:8px;color:var(--t-muted);letter-spacing:4px}' +
    '.mb-mockup-screen{position:absolute;inset:26px 8px 36px;border-radius:18px;background:linear-gradient(180deg,var(--green-l),rgba(14,165,233,.08));display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center}' +
    '.mb-mockup-screen .mb-logo-text{font-size:22px;font-weight:800;background:linear-gradient(135deg,var(--t-text) 0%,var(--green) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:6px}' +
    '.mb-mockup-screen .mb-logo-sub{font-size:11px;color:var(--t-muted)}' +
    '.mb-mockup-screen .mb-notif{background:var(--t-surface);border-radius:10px;padding:8px 12px;margin-top:12px;width:100%;font-size:10px;color:var(--t-text);border-left:2px solid var(--green);box-shadow:var(--shadow)}' +
    '.mb-section-title{font-size:20px;font-weight:700;margin:48px 0 4px;text-align:center;letter-spacing:-.3px;color:var(--t-text)}' +
    '.mb-section-sub{text-align:center;color:var(--t-muted);font-size:14px;margin:0 0 28px}' +
    '.mb-tabs{display:flex;gap:8px;margin-bottom:24px;justify-content:center}' +
    '.mb-tab{padding:10px 22px;border-radius:10px;font-size:13px;font-weight:600;border:1px solid var(--mb-border);background:var(--t-surface);color:var(--t-muted);cursor:pointer;transition:all .2s ease;outline:none;display:flex;align-items:center;gap:8px}' +
    '.mb-tab:hover{border-color:var(--green);color:var(--t-text)}' +
    '.mb-tab.active{background:var(--green-l);border-color:var(--green);color:var(--green)}' +
    '.mb-steps{display:flex;flex-direction:column;gap:12px;margin-bottom:40px}' +
    '.mb-step{display:flex;align-items:center;gap:16px;background:var(--mb-card);border:1px solid var(--mb-border);border-radius:16px;padding:18px 20px;box-shadow:var(--shadow);transition:all .2s ease}' +
    '.mb-step:hover{border-color:var(--green);transform:translateX(4px)}' +
    '.mb-step-num{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:var(--green-l);color:var(--green);font-size:15px;font-weight:800;flex-shrink:0}' +
    '.mb-step-body{flex:1}' +
    '.mb-step-body .mb-step-title{font-size:14px;font-weight:600;color:var(--t-text);margin-bottom:2px}' +
    '.mb-step-body .mb-step-desc{font-size:12px;color:var(--t-muted);line-height:1.4}' +
    '.mb-step-icon{font-size:28px;flex-shrink:0}' +
    '.mb-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 48px}' +
    '.mb-card{background:var(--mb-card);border:1px solid var(--mb-border);border-radius:18px;padding:26px 20px;text-align:center;box-shadow:var(--shadow);transition:all .25s ease;position:relative;overflow:hidden}' +
    '.mb-card:hover{transform:translateY(-4px);border-color:var(--green);box-shadow:var(--shadow-md)}' +
    '.mb-card::before{display:none}' +
    '.mb-card-icon{font-size:34px;margin-bottom:12px;display:block}' +
    '.mb-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text)}' +
    '.mb-card p{font-size:13px;line-height:1.6;color:var(--t-muted);margin:0}' +
    '.mb-cta{text-align:center;padding:32px 16px 48px}' +
    '.mb-cta h2{font-size:24px;font-weight:800;margin:0 0 8px;color:var(--t-text)}' +
    '.mb-cta p{color:var(--t-muted);margin:0 0 24px;font-size:14px}' +
    '.mb-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--t-surface);border:1px solid var(--green);border-radius:14px;padding:14px 22px;font-size:13px;color:var(--t-text);box-shadow:var(--shadow-md);z-index:9999;opacity:0;transition:opacity .3s ease;pointer-events:none}' +
    '.mb-toast.show{opacity:1}' +
    '@media(max-width:860px){.mb-grid{grid-template-columns:repeat(2,1fr)}.mb-mockup-frame{width:180px;height:360px}}' +
    '@media(max-width:500px){.mb-hero{padding:40px 16px 24px}.mb-grid{grid-template-columns:1fr}.mb-card{padding:20px 16px}.mb-mockup-frame{width:160px;height:320px;border-radius:28px}.mb-step{padding:14px 16px}}' +
    '</style>' +
    '<div class="mb-hero"><div class="mb-badge"><span class="mb-pulse-dot"></span> PWA APPLICATION</div><h1>ShiLOT всегда под рукой на твоем телефоне 📱</h1><p>Установите официальное PWA-приложение без App Store и Google Play за 10 секунд. Работает на iOS, Android, Windows и macOS.</p><div class="mb-mockup"><div class="mb-mockup-frame"><div class="mb-mockup-screen"><div class="mb-logo-text">ShiLOT</div><div class="mb-logo-sub">Фриланс 0%</div><div class="mb-notif">💬 Новый отклик на заказ</div></div></div></div>' +
    '<button class="mb-install-btn" id="mbInstallBtn" onclick="window.__MB_INSTALL()">📲 Установить приложение</button><div style="margin-top:10px;font-size:12px;color:var(--t-muted,#555)">или откройте меню браузера → «Добавить на главный экран»</div></div>' +
    '<div class="mb-container"><h2 class="mb-section-title">Как установить на ваш телефон</h2><p class="mb-section-sub">Выберите вашу платформу — пошаговая инструкция с подсказками</p>' +
    '<div class="mb-tabs" id="mbTabs"><button class="mb-tab active" data-mb-os="ios" onclick="window.__MB_SETOS(this)">🍎 iOS (Safari)</button><button class="mb-tab" data-mb-os="android" onclick="window.__MB_SETOS(this)">🤖 Android (Chrome)</button></div>' +
    '<div id="mbStepsIos" class="mb-steps"><div class="mb-step"><span class="mb-step-num">1</span><span class="mb-step-icon">🌐</span><div class="mb-step-body"><div class="mb-step-title">Откройте shilot.xyz в Safari</div><div class="mb-step-desc">Перейдите на сайт ShiLOT через браузер Safari на вашем iPhone или iPad</div></div></div><div class="mb-step"><span class="mb-step-num">2</span><span class="mb-step-icon">📤</span><div class="mb-step-body"><div class="mb-step-title">Нажмите кнопку «Поделиться»</div><div class="mb-step-desc">В нижней панели Safari нажмите иконку квадрата со стрелкой вверх (Share)</div></div></div><div class="mb-step"><span class="mb-step-num">3</span><span class="mb-step-icon">➕</span><div class="mb-step-body"><div class="mb-step-title">Выберите «На экран Домой»</div><div class="mb-step-desc">Прокрутите меню и нажмите «Add to Home Screen» (Добавить на главный экран)</div></div></div></div>' +
    '<div id="mbStepsAndroid" class="mb-steps" style="display:none"><div class="mb-step"><span class="mb-step-num">1</span><span class="mb-step-icon">🌐</span><div class="mb-step-body"><div class="mb-step-title">Откройте shilot.xyz в Chrome</div><div class="mb-step-desc">Перейдите на сайт ShiLOT через браузер Chrome на вашем Android-устройстве</div></div></div><div class="mb-step"><span class="mb-step-num">2</span><span class="mb-step-icon">⋮</span><div class="mb-step-body"><div class="mb-step-title">Нажмите меню (три точки)</div><div class="mb-step-desc">В правом верхнем углу Chrome нажмите на иконку вертикального меню</div></div></div><div class="mb-step"><span class="mb-step-num">3</span><span class="mb-step-icon">📲</span><div class="mb-step-body"><div class="mb-step-title">Выберите «Установить приложение»</div><div class="mb-step-desc">В меню нажмите «Install app» или «Добавить на главный экран»</div></div></div></div>' +
    '<h2 class="mb-section-title">Преимущества PWA-версии</h2><p class="mb-section-sub">Почему тысячи пользователей выбирают веб-приложение</p>' +
    '<div class="mb-grid"><div class="mb-card"><span class="mb-card-icon">⚡</span><h3>Мгновенный доступ</h3><p>Запуск в 1 клик с иконки на рабочем столе. Не нужно искать приложение в магазине — оно всегда под рукой.</p></div>' +
    '<div class="mb-card"><span class="mb-card-icon">🔔</span><h3>Push-уведомления</h3><p>Получайте уведомления о новых заказах, сообщениях в чате и статусах сделок даже при закрытом браузере.</p></div>' +
    '<div class="mb-card"><span class="mb-card-icon">💾</span><h3>0 МБ памяти</h3><p>PWA не занимает место в памяти устройства. Весь код кэшируется Service Worker и работает офлайн.</p></div>' +
    '<div class="mb-card"><span class="mb-card-icon">🔒</span><h3>Полная безопасность</h3><p>Шифрование TLS 1.3, RLS-политики Supabase и отсутствие сторонних трекеров — ваши данные под защитой.</p></div></div>' +
    '<div class="mb-cta"><h2>Установите ShiLOT на свой телефон 📱</h2><p>Вся платформа в одном приложении — заказы, чаты, уведомления</p><button class="mb-install-btn" onclick="window.__MB_INSTALL()">📲 Установить прямо сейчас</button></div></div>' +
    '<div id="mbToast" class="mb-toast"></div></div>'
}

window.__MB_INSTALL = (function() {
  var deferredPrompt = null
  window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault()
    deferredPrompt = e
    var btn = document.getElementById('mbInstallBtn')
    if (btn) { btn.disabled = false; btn.textContent = '📲 Установить приложение' }
  })
  return function() {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      deferredPrompt.userChoice.then(function(result) {
        if (result.outcome === 'accepted') {
          var t = document.getElementById('mbToast')
          if (t) { t.textContent = '✅ ShiLOT установлен! Найдите иконку на рабочем столе.'; t.classList.add('show'); setTimeout(function(){t.classList.remove('show')},4000) }
        }
        deferredPrompt = null
      })
    } else {
      var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
      if (isIOS) {
        window.__MB_SETOS(document.querySelector('[data-mb-os="ios"]'))
        document.getElementById('mbToast').textContent = '📱 На iPhone: нажмите Share → Add to Home Screen. Следуйте инструкции выше.'
      } else {
        document.getElementById('mbToast').textContent = '🌐 Откройте меню браузера → «Установить приложение» или «Добавить на главный экран»'
      }
      var t = document.getElementById('mbToast'); t.classList.add('show'); setTimeout(function(){t.classList.remove('show')},5000)
    }
  }
})()

window.__MB_SETOS = function(btn) {
  document.querySelectorAll('.mb-tab').forEach(function(b){b.classList.remove('active')})
  btn.classList.add('active')
  var os = btn.getAttribute('data-mb-os')
  document.getElementById('mbStepsIos').style.display = os === 'ios' ? 'flex' : 'none'
  document.getElementById('mbStepsAndroid').style.display = os === 'android' ? 'flex' : 'none'
}

document.addEventListener('DOMContentLoaded', function() {
  var btn = document.getElementById('mbInstallBtn')
  if (btn && !window.__MB_DEFERRED) btn.textContent = '📲 Установить приложение'
})

export function viewSupportPage() {
  return '<div class="container" style="min-height:60vh;display:flex;align-items:center;justify-content:center;padding:60px 16px">' +
    '<div style="text-align:center;max-width:520px;background:var(--t-surface);border:1px solid var(--t-line);border-radius:20px;padding:44px 34px;box-shadow:var(--shadow-md)">' +
    '<div style="font-size:52px;margin-bottom:16px">🎧</div>' +
    '<h1 style="font-size:28px;font-weight:800;margin:0 0 12px;color:var(--t-text)">Служба поддержки</h1>' +
    '<p style="font-size:15px;line-height:1.7;color:var(--t-muted);margin:0 0 22px">Напишите нам на почту, и мы ответим в ближайшее время.</p>' +
    '<a href="mailto:support@shilot.dev" class="btn-primary" style="display:inline-flex;align-items:center;gap:8px;padding:12px 26px;border-radius:12px;font-size:14px;font-weight:600;text-decoration:none">✉️ support@shilot.dev</a>' +
    '<div style="margin-top:16px"><a href="/" data-link class="btn-ghost" style="display:inline-flex;align-items:center;gap:8px;padding:10px 20px;font-size:13px;text-decoration:none">← На главную</a></div></div></div>'
}

export function viewCommunityPage() {
  return '<div class="container" style="min-height:60vh;display:flex;align-items:center;justify-content:center;padding:60px 16px">' +
    '<div style="text-align:center;max-width:560px;background:var(--t-surface);border:1px solid var(--t-line);border-radius:20px;padding:44px 34px;box-shadow:var(--shadow-md)">' +
    '<div style="font-size:52px;margin-bottom:16px">🌐</div>' +
    '<h1 style="font-size:28px;font-weight:800;margin:0 0 12px;color:var(--t-text)">Сообщество ShiLOT</h1>' +
    '<p style="font-size:15px;line-height:1.7;color:var(--t-muted);margin:0 0 12px">Присоединяйтесь к нашему сообществу фрилансеров и заказчиков. Делитесь опытом, находите партнёров и участвуйте в жизни платформы.</p>' +
    '<p style="font-size:13px;line-height:1.6;color:var(--t-muted);margin:0 0 26px">Страница сообщества находится в разработке. Следите за обновлениями!</p>' +
    '<a href="/" data-link class="btn-primary" style="display:inline-flex;align-items:center;gap:8px;padding:12px 26px;border-radius:12px;font-size:14px;font-weight:600;text-decoration:none">← На главную</a></div></div>'
}

export function viewMyTasks(){
  const me = App.me();
  if (!me){
    return `
    <div class="container">
      <div class="page-title"><h1>Мои задания</h1></div>
      ${emptyState('Войдите в аккаунт, чтобы увидеть свои задания.', '<button class="btn-primary" id="ctaLoginMy">Войти</button>')}
    </div>`;
  }
  const myTasks = App.state.tasks
    .filter(t => String(t.clientId) === String(me.id))
    .sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
  const total = myTasks.length;
  const totalBudget = myTasks.reduce((s,t) => s + Number(t.budget||0), 0);
  return `
  <div class="container">
    <div class="page-title">
      <h1>Мои задания</h1>
      <button class="btn-primary" id="btnNewTask">+ Разместить задание</button>
    </div>
    <div class="card flat" style="margin-bottom:16px">
      <div class="row" style="gap:24px;flex-wrap:wrap">
        <div><span class="muted small">Всего заданий:</span> <b>${total}</b></div>
        <div><span class="muted small">Общий бюджет:</span> <b>${fmtMoney(totalBudget)}</b></div>
      </div>
    </div>
    ${total
      ? myTasks.map(t => myTaskCard(t)).join('')
      : emptyState('У вас пока нет заданий. Разместите первое — фрилансеры быстро откликнутся.', '<button class="btn-primary" id="btnNewTaskEmpty">+ Разместить задание</button>')}
  </div>`;
}
export function viewBookmarks(){
  const me = App.me();
  if (!me) return `<div class="container">${emptyState('Войдите, чтобы увидеть избранное.', '<button class="btn-primary" id="ctaLogin">Войти</button>')}</div>`;
  const bms = App.getBookmarks();
  const jobs = bms.filter(b => b.targetType === 'job').map(b => ({ bm: b, item: App.task(b.targetId) })).filter(x => x.item);
  const services = bms.filter(b => b.targetType === 'service').map(b => ({ bm: b, item: App.service(b.targetId) })).filter(x => x.item);
  const freelancers = bms.filter(b => b.targetType === 'freelancer').map(b => ({ bm: b, item: App.user(b.targetId) })).filter(x => x.item);
  const has = jobs.length || services.length || freelancers.length;
  return `
  <div class="container">
    <div class="page-title"><h1>Избранное</h1></div>
    ${!has ? emptyState('У вас пока нет избранных записей. Нажимайте ☆ на заданиях, услугах и профилях, чтобы добавить их сюда.') : ''}
    ${jobs.length ? `<h2 style="margin-top:20px">Задания (${jobs.length})</h2><div style="margin-top:8px">${jobs.map(x => taskCard(x.item)).join('')}</div>` : ''}
    ${services.length ? `<h2 style="margin-top:20px">Услуги (${services.length})</h2><div class="svc-grid">${services.map(x => serviceCard(x.item)).join('')}</div>` : ''}
    ${freelancers.length ? `<h2 style="margin-top:20px">Фрилансеры (${freelancers.length})</h2>
      <div style="margin-top:8px">${freelancers.map(x => {
        const p = x.item;
        return `<div class="card flat" style="display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:8px">
          ${aviHTML(p)}<div style="flex:1"><a href="/profile/${p.id}" data-link style="font-weight:600;color:var(--t-text)">${esc(p.name)}</a>
          <div class="muted small">${esc(p.specialization || (p.role==='client'?'Заказчик':'Фрилансер'))}</div></div>
          <button class="btn-bookmark on" data-bookmark="freelancer|${p.id}" title="Убрать из избранного">★</button>
        </div>`;
      }).join('')}</div>` : ''}
  </div>`;
}
export function viewMessages(activeChatId){
  const me = App.me();
  if (!me){
    return `<div class="container">${emptyState('Войдите, чтобы открыть переписку', '<button class="btn-primary" id="reqLogin">Войти</button>')}</div>`;
  }
  const chats = App.chatsFor(me.id);
  if (!chats.length){
    return `<div class="container"><div class="page-title"><h1>Сообщения</h1></div>
      ${emptyState('У вас пока нет диалогов. Откликнитесь на задание или закажите услугу — и здесь появится переписка.', '<a class="btn-primary" href="/tavern" data-link>Перейти к Таверне</a>')}
    </div>`;
  }
  const active = chats.find(c => String(c.id) === String(activeChatId)) || chats[0];
  const other = App.otherInChat(active, me.id);
  const msgs = App.messagesIn(active.id);
  return `
  <div class="container">
    <div class="page-title"><h1>Сообщения</h1></div>
    <div class="chat-layout">
      <div class="chat-list">
        <div class="chat-list-head">Диалоги (${chats.length})</div>
        <div class="chat-items">
          ${chats.map(c => {
            const o = App.otherInChat(c, me.id);
            var last = (c.lastText || '—');
            if (last.startsWith('[VOICE_MSG]:')) last = '🎤 Голосовое сообщение';
            else if (last.startsWith('[IMAGE_MSG]:')) last = '📷 Фотография';
            else if (last.startsWith('[FILE_MSG]:')) last = '📎 Файл';
            return `<div class="chat-item ${String(c.id)===String(active.id)?'active':''}" data-chat="${c.id}">
              ${aviHTML(o)}
              <div class="ci-body">
                <div class="ci-top">
                  <span class="ci-name">${esc(o?o.name:'—')}</span>
                  <span class="ci-date">${fmtDate(c.lastAt||c.createdAt)}</span>
                </div>
                <div class="ci-prev">${esc(last.length>50?last.slice(0,50)+'…':last)}</div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="chat-pane">
        <div class="chat-head">
          <button type="button" class="chat-back" id="chatBackBtn" aria-label="К диалогам">← К диалогам</button>
          ${aviHTML(other)}
          <div>
            <div class="name">${esc(other?other.name:'—')}</div>
            <div class="muted small">${other ? (App.isOnline(other) ? '<span class="online-dot"></span> Онлайн' : 'Был(а) ' + fmtDate(other.lastSeen)) : ''}</div>
            <div class="typing-indicator" id="typingIndicator">\u043F\u0435\u0447\u0430\u0442\u0430\u0435\u0442...</div>
          </div>
          <div class="spacer"></div>
          ${other ? `<div class="chat-head-actions">
            <button type="button" class="btn-outline btn-sm chat-delete-btn" id="deleteChatBtn" title="\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0447\u0430\u0442" aria-label="\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0447\u0430\u0442">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
            </button>
            <a class="btn-outline btn-sm" href="/profile/${other.id}" data-link>Профиль</a>
          </div>` : ''}
        </div>
        <div class="chat-body" id="chatBody">
          ${renderChatMessagesBody(msgs, me)}
        </div>
        <form class="chat-form" id="chatForm">
          <div class="chat-form-inner">
            <div class="chat-preview" id="chatPreview"></div>
            <div class="chat-form-row">
              <input class="input" id="chatText" placeholder="Напишите сообщение..." autocomplete="off">
              <button type="button" class="chat-attach-btn" id="chatAttachBtn" aria-label="Прикрепить файл">📎</button>
              <button type="button" class="chat-action-btn" id="chatVoiceBtn" aria-label="Голосовое сообщение">
                <svg class="icon-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 19v4M8 23h8"/>
                </svg>
              </button>
              <button class="btn-primary" type="submit" id="sendBtn">Отправить</button>
            </div>
          </div>
          <input type="file" id="chatFileInput" class="chat-file-input" accept="image/jpeg,image/png,image/webp,application/pdf,audio/webm" multiple>
        </form>
      </div>
    </div>
  </div>`;
}

export function renderChatMessagesBody(msgs, me){
  return msgs.map(m => {
    const isMine = String(m.senderId) === String(me.id);
    const isDeleted = m.deletedAt && m.deletedForAll

    if (isDeleted) {
      return '<div class="bubble ' + (isMine ? 'out' : 'in') + ' deleted-msg" data-id="' + esc(m.id) + '"><span class="deleted-stub">\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0443\u0434\u0430\u043B\u0435\u043D\u043E</span></div>'
    }

    let statusHtml = '';
    if (isMine){
      if (m._pending) statusHtml = '<span class="msg-status"><span class="check">\u23F3</span></span>';
      else if (m.readAt) statusHtml = '<span class="msg-status"><span class="check read">\u2713\u2713</span></span>';
      else if (m.deliveredAt) statusHtml = '<span class="msg-status"><span class="check done">\u2713\u2713</span></span>';
      else statusHtml = '<span class="msg-status"><span class="check">\u2713</span></span>';
    }
    const editedHtml = m.editedAt ? ' <span class="edited-label">\u0438\u0437\u043C\u0435\u043D\u0435\u043D\u043E</span>' : '';
    const safeMediaUrl = m.imageUrl ? safeUrl(m.imageUrl) : '';
    const imgHtml = safeMediaUrl && (!m.fileType || m.fileType.startsWith('image/')) ? '<img class="chat-img" src="' + esc(safeMediaUrl) + '" alt="\u0418\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435 \u0432 \u0447\u0430\u0442\u0435" loading="lazy" decoding="async">' : '';
    const fileHtml = m.fileName && safeMediaUrl && (m.fileType && !m.fileType.startsWith('image/')) ? '<div class="chat-file"><a href="' + esc(safeMediaUrl) + '" download="' + esc(m.fileName) + '" class="chat-file-link">\uD83D\uDCCE ' + esc(m.fileName) + '</a></div>' : '';
    var textHtml = '';
    if (m.text){
      if (m.text.startsWith('[VOICE_MSG]:')){
        const safeVoiceUrl = safeUrl(m.text.replace('[VOICE_MSG]:',''));
        if (safeVoiceUrl) textHtml = '<audio src="'+esc(safeVoiceUrl)+'" controls class="chat-audio-player"></audio>';
      } else if (m.text.startsWith('[IMAGE_MSG]:')){
        const safeAttUrl = safeUrl(m.text.replace('[IMAGE_MSG]:',''));
        if (safeAttUrl) textHtml = '<img src="'+esc(safeAttUrl)+'" class="chat-image-attachment" alt="\u0412\u043B\u043E\u0436\u0435\u043D\u043D\u043E\u0435 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435" loading="lazy" decoding="async">';
      } else {
        textHtml = '<span class="msg-text">' + esc(m.text) + '</span>';
      }
    }
    const eid = esc(m.id)
    const menuBtn = isMine ? '<button type="button" class="chat-msg-menu-btn" data-id="' + eid + '" aria-label="\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u0441 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435\u043C">\u22EE</button>' : '';
    return '<div class="bubble ' + (isMine ? 'out' : 'in') + '" data-id="' + eid + '">' + menuBtn + imgHtml + fileHtml + textHtml + '<span class="time">' + fmtDate(m.createdAt) + editedHtml + statusHtml + '</span></div>';
  }).join('');
}

export function renderChatMessages(chatId){
  const me = App.me();
  if (!me) return '';
  const msgs = App.messagesIn(chatId);
  return renderChatMessagesBody(msgs, me);
}
export function viewFreelancers(params){
  const me = App.me();
  const q = (params.q||'').toLowerCase().trim();
  const spec = params.spec||'';
  const sort = params.sort||'rating';
  let freelancers = App.state.users.filter(u => u.role === 'freelancer');
  if (q) freelancers = freelancers.filter(u => (u.name||'').toLowerCase().includes(q) || (u.specialization||'').toLowerCase().includes(q));
  if (spec) freelancers = freelancers.filter(u => u.specialization === spec);
  if (sort === 'rating') freelancers.sort((a,b) => (b.rating||0) - (a.rating||0));
  else if (sort === 'orders') freelancers.sort((a,b) => (b.orders_done||0) - (a.orders_done||0));
  else freelancers.sort((a,b) => (a.createdAt||0) - (b.createdAt||0));
  return `
  <div class="container">
    <div class="page-title"><h1>Фрилансеры</h1></div>
    <div class="card">
      <form id="flFilterForm" class="row" style="gap:12px;flex-wrap:wrap" onsubmit="event.preventDefault(); return false;">
        <input class="input" name="q" placeholder="Поиск по имени или специализации" value="${esc(q)}" style="flex:1;min-width:200px">
        <select class="select" name="spec" style="width:180px">
          <option value="">Все специализации</option>
          ${CATS.map(c => `<option value="${c.id}" ${c.id===spec?'selected':''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select class="select" name="sort" style="width:160px">
          <option value="rating" ${sort==='rating'?'selected':''}>По рейтингу</option>
          <option value="orders" ${sort==='orders'?'selected':''}>По заказам</option>
          <option value="new" ${sort==='new'?'selected':''}>Новые</option>
        </select>
        <button class="btn-primary" type="submit">Применить</button>
        <button class="btn-ghost" type="button" id="flReset">Сбросить</button>
      </form>
    </div>
    <div class="muted small" style="margin:6px 2px 14px">Найдено: <b>${freelancers.length}</b></div>
    <div class="stagger-list">${freelancers.length ? freelancers.map(freelancerCard).join('') : emptyState('Фрилансеры не найдены. Попробуйте изменить параметры поиска.')}</div>
    ${App.state.hasMore.users ? `<div style="text-align:center;margin-top:16px"><button class="btn-outline" onclick="App.loadMore('users').then(()=>render())">Загрузить ещё фрилансеров</button></div>` : ''}
  </div>`;
}
export function freelancerCard(u){
  const m = App.metrics(u.id);
  const safeAvatar = safeUrl(u.avatar);
  return `
  <a class="fl-card" href="/profile/${u.id}" data-link>
    <div class="fl-avi">${safeAvatar ? `<img src="${esc(safeAvatar)}" alt="Аватар ${esc(u.name)}" loading="lazy" decoding="async" width="48" height="48" style="object-fit:cover">` : `<span class="avi-initial">${esc(initials(u.name))}</span>`}</div>
    <div class="fl-body">
      <div class="fl-name">${esc(u.name)}</div>
      <div class="fl-spec">${esc(u.specialization || (u.role==='freelancer'?'Фрилансер':'Заказчик'))}</div>
      <div class="fl-meta">
        <span class="chip">${esc(catName(u.specialization||''))}</span>
        <span>★ ${m.ratingAvg||'—'} (${m.reviewsCount})</span>
        <span>✓ ${ordersWord(m.ordersTotal)}: ${m.ordersDone}/${m.ordersTotal}</span>
      </div>
    </div>
    <div class="fl-price">от ${fmtMoney(u.orders_done ? 500 : 300)}</div>
  </a>`;
}
/* ---------- offer / admin ---------- */
export function viewOffer(taskId){
  const t = App.task(taskId);
  if (!t) return notFound('Задание не найдено');
  const me = App.me();
  const client = App.user(t.clientId);
  const own = me && String(me.id) === String(t.clientId);
  const already = me ? App.state.proposals.find(p => String(p.projectId) === String(t.id) && String(p.freelancerId) === String(me.id)) : null;
  if (!me){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <h1>Предложить услугу</h1>
        <p class="muted">Чтобы предложить услугу по этому заданию, войдите в аккаунт фрилансера.</p>
        <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
          <button class="btn-primary" id="offerLogin">Войти</button>
          <button class="btn-ghost"   id="offerRegister">Регистрация</button>
          <a class="btn-ghost" href="/task/${t.id}" data-link>← К заданию</a>
        </div>
      </div>
    </div>`;
  }
  if (own){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <h1>Это ваше задание</h1>
        <p class="muted">Заказчик не может оставлять предложения по собственному проекту.</p>
        <a class="btn-ghost" href="/task/${t.id}" data-link>← К заданию</a>
      </div>
    </div>`;
  }
  if (me.role !== 'freelancer'){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <h1>Только для фрилансеров</h1>
        <p class="muted">Чтобы предлагать услуги, переключите роль на «Фрилансер» в профиле.</p>
        <a class="btn-ghost" href="/me" data-link>← В личный кабинет</a>
      </div>
    </div>`;
  }
  if (already){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <div style="font-size:38px;margin-bottom:6px">✅</div>
        <h1>Предложение уже отправлено</h1>
        <p class="muted">Вы откликнулись на это задание ${fmtDateTime(already.createdAt)}.</p>
        <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap;justify-content:center">
          <a class="btn-primary" href="/task/${t.id}" data-link>К заданию</a>
          <a class="btn-ghost"   href="/me?tab=responses" data-link>Мои отклики</a>
        </div>
      </div>
    </div>`;
  }
  return `
  <div class="offer-shell">
    <a class="offer-back" href="/task/${t.id}" data-link>← Назад к заданию</a>
    <section class="offer-card offer-project">
      <div class="offer-project-head">
        <span class="chip">${esc(catName(t.category))}</span>
        <span class="muted small">Опубликовано ${fmtDateTime(t.createdAt)}</span>
      </div>
      <h1 class="offer-project-title">${esc(t.title)}</h1>
      <div class="offer-project-grid">
        <div>
          <div class="muted small">Описание проекта</div>
          <div class="offer-project-desc">${esc(t.description||'—')}</div>
        </div>
        <aside class="offer-project-meta">
          <div class="offer-budget">
            <div class="muted small">Бюджет заказчика</div>
            <div class="offer-price">${fmtMoney(t.budget)}</div>
          </div>
          <div class="offer-client">
            ${aviHTML(client)}
            <div>
              <div style="font-weight:600">${esc(client?client.name:'—')}</div>
              <a class="small" href="/profile/${client?.id||''}" data-link>профиль заказчика</a>
            </div>
          </div>
        </aside>
      </div>
    </section>
    <section class="offer-card offer-form-card">
      <header class="offer-form-head">
        <h2>Предложите свою услугу</h2>
        <p class="muted">Расскажите, как именно решите задачу. Чем конкретнее, тем выше шанс получить заказ.</p>
      </header>
      <form id="offerForm" class="offer-form" novalidate onsubmit="event.preventDefault(); return false;">
        <div class="offer-grid-2">
          <div class="offer-field">
            <label for="offTitle">Заголовок предложения</label>
            <input id="offTitle" name="title" class="input" type="text" maxlength="70"
                   placeholder="Например: Сделаю лендинг под ключ за 5 дней" required>
            <div class="offer-row-meta">
              <div class="offer-err" id="offTitleErr"></div>
              <div class="offer-counter"><span id="offTitleCount">0</span> / 70</div>
            </div>
          </div>
          <div class="offer-field">
            <label for="offPrice">Ваша цена</label>
            <div class="offer-price-input">
              <input id="offPrice" name="price" class="input" type="number" min="0" step="100"
                     inputmode="numeric" placeholder="${Math.max(1000, t.budget||10000)}" required>
              <span class="offer-currency">₽</span>
            </div>
            <div class="offer-row-meta">
              <div class="offer-err" id="offPriceErr"></div>
              <div class="offer-counter" id="offPriceHint"></div>
            </div>
          </div>
        </div>
        <div class="offer-field">
          <label for="offDeadline">Срок выполнения</label>
          <select id="offDeadline" name="deadline" class="input" required>
            <option value="">— выберите срок —</option>
            ${DEADLINE_OPTIONS.map(o => `<option value="${esc(o.val)}">${esc(o.label)}</option>`).join('')}
          </select>
          <div class="offer-err" id="offDeadlineErr"></div>
        </div>
        <div class="offer-field">
          <label for="offDescription">Описание предложения</label>
          <div id="offDescription"
               class="offer-rte"
               contenteditable="true"
               spellcheck="true"
               data-placeholder="Что вы сделаете, как, в какие сроки. Можно перечислить этапы работы списком."
               role="textbox"
               aria-multiline="true"><div><br></div></div>
          <div class="offer-row-meta">
            <div class="offer-err" id="offDescErr"></div>
            <div class="offer-counter">
              <span id="offDescCount">0</span> из 2000 символов <span class="muted">(минимум 50)</span>
            </div>
          </div>
        </div>
        <div class="offer-field">
          <label>Видео-визитка (необязательно, до 50 МБ)</label>
          <div class="offer-video">
            <input id="offVideo" name="video" type="file"
                   accept="video/mp4,video/webm,video/quicktime,video/*" hidden>
            <button type="button" class="offer-video-btn" id="offVideoPick">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M4 5h12a2 2 0 0 1 2 2v3.5l4-2.5v12l-4-2.5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v10h12V7H4z"/>
              </svg>
              <span>Загрузить видео-визитку</span>
              <span class="muted small">MP4 / WebM, до 50 МБ</span>
            </button>
            <div class="offer-video-preview" id="offVideoPreview" hidden>
              <video id="offVideoEl" controls preload="metadata"></video>
              <div class="offer-video-meta">
                <div>
                  <div id="offVideoName" style="font-weight:600;word-break:break-word"></div>
                  <div class="muted small" id="offVideoSize"></div>
                </div>
                <button type="button" class="btn-outline btn-sm" id="offVideoRemove">Убрать</button>
              </div>
            </div>
            <div class="offer-err" id="offVideoErr"></div>
          </div>
        </div>
        <div class="offer-progress" id="offProgress" hidden>
          <div class="offer-progress-head">
            <span id="offProgressLabel">Загрузка видео…</span>
            <span id="offProgressPct">0%</span>
          </div>
          <div class="offer-progress-bar"><div class="offer-progress-fill" id="offProgressFill"></div></div>
        </div>
        <div class="offer-actions">
          <a class="btn-ghost" href="/task/${t.id}" data-link>Отмена</a>
          <button id="offSubmit" class="btn-primary btn-lg" type="submit" disabled>
            <span class="offer-submit-label">Отправить предложение</span>
            <span class="offer-spinner" aria-hidden="true"></span>
          </button>
        </div>
      </form>
    </section>
  </div>`;
}

/* ---------- card helpers ---------- */
function taskCard(t, alreadyResponded, ownTask){
  if (alreadyResponded === undefined) alreadyResponded = false;
  if (ownTask === undefined) ownTask = false;
  var u = App.user(t.clientId);
  var responses = App.state.responses.filter(function(r){ return String(r.taskId) === String(t.id); }).length;
  var bookmarked = App.me() ? App.isBookmarked('job', t.id) : false;
  return '<article class="list-card" data-task="'+t.id+'">'+
    aviHTML(u)+
    '<div class="body">'+
      '<h3 class="title" data-go="/task/'+t.id+'">'+esc(t.title)+'</h3>'+
      '<p class="desc">'+esc(t.description)+'</p>'+
      '<div class="meta">'+
        '<span class="chip">'+esc(catName(t.category))+'</span>'+
        '<span>Заказчик: <b>'+esc(u?u.name:'—')+'</b></span>'+
        '<span>Откликов: <b>'+responses+'</b></span>'+
        '<span>'+fmtDate(t.createdAt)+'</span>'+
      '</div>'+
    '</div>'+
    '<div class="right">'+
      '<div class="price">'+fmtMoney(t.budget)+'</div>'+
      (ownTask
        ? '<button class="btn-own-task btn-sm" disabled aria-disabled="true" title="Это ваше задание">Ваше задание</button>'
        : alreadyResponded
          ? '<button class="btn-outline btn-sm" disabled>Вы откликнулись</button>'
          : '<button class="btn-primary btn-sm" data-respond="'+t.id+'">Откликнуться</button>')+
      '<button class="btn-bookmark '+(bookmarked?'on':'')+'" data-bookmark="job|'+t.id+'" title="'+(bookmarked?'В избранном':'В избранное')+'">'+(bookmarked?'★':'☆')+'</button>'+
    '</div>'+
  '</article>';
}

function myTaskCard(t){
  var responses = App.state.responses.filter(function(r){ return String(r.taskId) === String(t.id); }).length;
  var proposals = App.proposalsForProject ? App.proposalsForProject(t.id).length : 0;
  return '<article class="list-card" data-task="'+t.id+'">'+
    '<div class="body">'+
      '<h3 class="title" data-go="/task/'+t.id+'">'+esc(t.title)+'</h3>'+
      '<p class="desc">'+esc(t.description)+'</p>'+
      '<div class="meta">'+
        '<span class="chip">'+esc(catName(t.category))+'</span>'+
        '<span>Откликов: <b>'+responses+'</b></span>'+
        (proposals ? '<span>Предложений услуг: <b>'+proposals+'</b></span>' : '')+
        '<span>'+fmtDate(t.createdAt)+'</span>'+
      '</div>'+
    '</div>'+
    '<div class="right">'+
      '<div class="price">'+fmtMoney(t.budget)+'</div>'+
      '<div class="row" style="gap:6px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap">'+
        '<a class="btn-outline btn-sm" href="/task/'+t.id+'" data-link>Открыть</a>'+
        '<button class="btn-outline btn-sm" data-delete-task="'+t.id+'">Удалить</button>'+
      '</div>'+
    '</div>'+
  '</article>';
}
function serviceCategorySvg(cat){
  var p = '';
  switch (cat) {
    case 'dev':     p = '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'; break;
    case 'design':  p = '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/>'; break;
    case 'text':    p = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'; break;
    case 'seo':     p = '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'; break;
    case 'smm':     p = '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'; break;
    case 'av':      p = '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>'; break;
    case 'biz':     p = '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'; break;
    case 'gaming':
    case 'boost':   p = '<path d="M6 12h4m-2-2v4m7-1h.01M17 11h.01M5 7h14a3 3 0 0 1 3 3v4a5 5 0 0 1-5 5h-1.5l-2-2h-3l-2 2H7a5 5 0 0 1-5-5v-4a3 3 0 0 1 3-3z"/>'; break;
    case 'ai':      p = '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3M20 9h3m-3 6h3"/><circle cx="12" cy="12" r="2"/>'; break;
    case 'traffic': p = '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'; break;
    default:        p = '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'; break;
  }
  return '<svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
}
function serviceCard(s){
  if (!s) return '';
  var f = App.user(s?.freelancerId);
  if (s?.freelancerId && !f && !App.state._loadedProfileIds?.[s?.freelancerId]) {
    App.ensureProfileById(s?.freelancerId);
  }
  var m = f && f?.id ? App.metrics(f?.id) : { ratingAvg: 0, reviewsCount: 0 };
  var bookmarked = App.me() ? App.isBookmarked('service', s?.id) : false;
  var titleStr = String(s?.title || 'Услуга без названия');
  var cat = s?.category || 'other';
  var coverUrl = safeUrl(s?.imageUrl || s?.coverUrl || '');
  var ratingLine = (m.reviewsCount || 0) > 0
    ? '<div class="muted">★ '+(m.ratingAvg||'—')+' · '+m.reviewsCount+' '+reviewsWord(m.reviewsCount)+'</div>'
    : '<div class="muted"><span class="svc-new-badge">Новая услуга</span></div>';
  return '<a class="svc-card c-'+cat+'" data-go="/service/'+(s?.id || '')+'">'+
    '<div class="svc-cover">'+
      (coverUrl
        ? '<img class="svc-cover-img" src="'+esc(coverUrl)+'" alt="'+esc(titleStr)+'" loading="lazy" decoding="async">'
        : '<span class="svc-cover-icon">'+serviceCategorySvg(cat)+'</span>')+
      '<span class="svc-cover-badge">'+esc(catName(cat))+'</span>'+
      '<button type="button" class="btn-bookmark-svc '+(bookmarked?'on':'')+'" data-bookmark="service|'+(s?.id || '')+'" title="'+(bookmarked?'В избранном':'В избранное')+'" aria-label="'+(bookmarked?'В избранном':'В избранное')+'">'+(bookmarked?'★':'☆')+'</button>'+
    '</div>'+
    '<div class="svc-body">'+
      '<div class="svc-title">'+esc(titleStr)+'</div>'+
      '<div class="row" style="gap:8px">'+aviHTML(f)+
        '<div style="font-size:12px;min-width:0">'+
          '<div class="svc-author">'+esc(f ? f?.name : 'Фрилансер')+'</div>'+
          ratingLine+
        '</div>'+
      '</div>'+
      '<div class="svc-meta">'+
        '<span class="chip">'+esc(catName(cat))+'</span>'+
        '<span class="price">'+fmtMoney(s?.price)+'</span>'+
      '</div>'+
    '</div>'+
  '</a>';
}
function proposalCard(p){
  if (!p) return '';
  var f = App.user(p?.freelancerId);
  if (p?.freelancerId && !f && !App.state._loadedProfileIds?.[p?.freelancerId]) {
    App.ensureProfileById(p?.freelancerId);
  }
  return '<div class="card flat" style="margin-bottom:10px"><div class="row" style="align-items:flex-start">'+
    aviHTML(f)+
    '<div style="flex:1"><div class="between"><a href="/profile/'+(f?.id || p?.freelancerId || '')+'" data-link><b>'+esc(f ? f?.name : 'Фрилансер')+'</b></a><span class="muted small">'+fmtDateTime(p?.createdAt)+'</span></div>'+
    '<div style="margin-top:4px">'+esc(p?.coverLetter||p?.description||'')+'</div>'+
    '<div class="row" style="gap:14px;margin-top:6px;color:var(--t-text)"><span><b>'+fmtMoney(p?.amount||p?.price)+'</b></span></div></div>'+
    '</div></div>';
}
function orderCard(o){
  if (!o) return '';
  var me = App.me();
  var isFree = me && me?.id === o?.freelancerId;
  var other = App.user(isFree ? o?.clientId : o?.freelancerId);
  if ((isFree ? o?.clientId : o?.freelancerId) && !other && !App.state._loadedProfileIds?.[isFree ? o?.clientId : o?.freelancerId]) {
    App.ensureProfileById(isFree ? o?.clientId : o?.freelancerId);
  }
  var statusLabels = {
    created:'Ожидает оплаты', paid_escrow:'Оплачено (эскроу)',
    in_progress:'В работе', under_review:'На проверке',
    completed:'Завершён', cancelled:'Отменён', disputed:'Спор',
  };
  var statusColor = {
    created:'rgba(245,158,11,.14),#D97706', paid_escrow:'var(--green-l),var(--green)',
    in_progress:'var(--t-surface-2),var(--t-muted)', under_review:'rgba(139,92,246,.14),#7C3AED',
    completed:'var(--green-l),var(--green)', cancelled:'rgba(239,68,68,.14),#EF4444',
    disputed:'rgba(245,158,11,.16),#D97706',
  };
  var sc = (statusColor[o.status]||'var(--t-surface-2),var(--t-text)').split(',');
  return '<div class="list-card" style="margin-bottom:10px">'+
    aviHTML(other)+
    '<div class="body"><div class="title">'+esc(o.title)+'</div>'+
    '<div class="meta"><span class="card-badge" style="background:'+sc[0]+';color:'+sc[1]+'">'+(statusLabels[o.status]||o.status)+'</span>'+
    '<span>'+(isFree?'Заказчик':'Исполнитель')+': <b>'+esc(other?other.name:'—')+'</b></span>'+
    '<span>'+fmtDateTime(o.createdAt)+'</span></div></div>'+
    '<div class="right"><div class="price">'+fmtMoney(o.amount||o.total||o.price)+'</div></div></div>';
}

function userCardSmall(user){
  if (!user) return '<div class="muted">Пользователь удалён</div>';
  return '<div class="row" style="gap:8px;align-items:center">'+
    aviHTML(user,'sm')+
    '<div><div style="font-weight:600">'+esc(user.name)+'</div>'+
    (user.specialization ? '<div class="muted small">'+esc(user.specialization)+'</div>' : '')+
    '</div></div>';
}
function portfolioItemHTML(p){
  var imgs = (p.imageUrls && p.imageUrls.length) ? p.imageUrls : (p.imageUrl ? [p.imageUrl] : []);
  var cover = imgs[0] || '';
  var more = imgs.length > 1 ? imgs.length - 1 : 0;
  return '<div class="portfolio-item">'+
    '<div class="p-cover">'+
    (cover ? '<img src="'+esc(cover)+'" alt="'+esc(p.title)+'" loading="lazy" decoding="async">' : '<div style="height:180px;background:var(--t-surface-2);display:flex;align-items:center;justify-content:center;color:var(--t-muted)">Нет изображения</div>')+
    (imgs.length > 1 ? '<span class="p-count">📷 '+imgs.length+'</span>' : '')+
    '</div>'+
    '<div class="p-info"><div class="p-title">'+esc(p.title)+'</div>'+
    (p.projectUrl ? '<a href="'+esc(p.projectUrl)+'" target="_blank" rel="noopener" style="font-size:13px;color:var(--green);margin:4px 0;display:inline-block">🔗 Открыть проект</a>' : '')+
    '<div class="p-desc">'+esc(p.description||'')+'</div></div></div>';
}
function reviewCard(r){
  var c = App.user(r.reviewerId);
  return '<div class="review"><div class="top">'+aviHTML(c)+
    '<div><div class="name">'+esc(c?c.name:'—')+'</div><div class="muted small">'+fmtDateTime(r.createdAt)+'</div></div>'+
    '<div class="spacer"></div><div class="stars">'+stars(r.rating)+'</div></div>'+
    '<div class="text">'+esc(r.text)+'</div></div>';
}
export function statusLabel(s){
  return ({ new:'Новый', in_progress:'В работе', done:'Выполнен', cancelled:'Отменён' })[s] || s;
}

/* ---------- admin ---------- */
export function viewAdmin(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  var totalUsers = App.state.users.length;
  var freelancers = App.state.users.filter(function(u){ return u.role === 'freelancer'; }).length;
  var totalOrders = App.state.orders.length;
  var completedOrders = App.state.orders.filter(function(o){ return o.status === 'completed'; }).length;
  var totalRevenue = App.state.orders.filter(function(o){ return o.status === 'completed'; }).reduce(function(s,o){ return s+(o.price||0); },0);
  var withdrawalsCount = App.state.withdrawals ? App.state.withdrawals.length : 0;
  var pendingJobs = App.state.tasks.filter(function(t){ return t.moderationStatus === 'pending'; }).length;
  var pendingServices = App.state.services.filter(function(s){ return s.moderationStatus === 'pending'; }).length;
  var pendingComplaints = App.state.complaints ? App.state.complaints.filter(function(c){ return c.status === 'pending'; }).length : '—';
  var openDisputes = (App.state.disputes||[]).filter(function(d){ return d.status === 'open'; }).length;

  function icon(path, fill){
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="'+fill+'" stroke="none"><path d="'+path+'"/></svg>';
  }
  function card(label, value, svgPath, link){
    var cls = link ? 'admin-card linkable' : 'admin-card';
    var tag = link ? 'a' : 'div';
    var attrs = link ? ' href="'+link+'" data-link style="text-decoration:none"' : '';
    return '<'+tag+' class="'+cls+'"'+attrs+'><div class="admin-card-icon">'+
      icon(svgPath, '#fff')+'</div><div class="admin-card-body"><div class="admin-card-label">'+label+'</div>'+
      '<div class="admin-card-value">'+value+'</div></div></'+tag+'>';
  }

  return '<div class="container">'+
    '<div class="page-title"><h1>Админ-панель</h1></div>'+

    '<div class="admin-section-title">Статистика платформы</div>'+
    '<div class="admin-grid admin-grid-4">'+
      card('Пользователей', totalUsers, 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z', '#admin-users')+
      card('Фрилансеров', freelancers, 'M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM5.25 15.75a6 6 0 0112 0M15 12a3 3 0 11-6 0 3 3 0 016 0z')+
      card('Заказов всего', totalOrders, 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01')+
      card('Выполнено', completedOrders, 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z')+
    '</div>'+

    '<div class="admin-section-title">Финансы</div>'+
    '<div class="admin-grid admin-grid-2">'+
      card('Выручка', fmtMoney(totalRevenue), 'M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z')+
      card('Выводы средств', withdrawalsCount, 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2zm12 5l-4 4m0 0l-4-4m4 4V9', '#admin-withdrawals')+
    '</div>'+

    '<div class="admin-section-title">Действия</div>'+
    '<div style="margin-bottom:20px"><button class="btn-primary btn-sm" id="adminCreateOrderBtn">+ Создать заказ от клиента</button></div>'+

    '<div class="admin-section-title">Модерация и Безопасность</div>'+
    '<div class="admin-grid admin-grid-4">'+
      card('Задания на модерации', pendingJobs, 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z', '#admin-jobs')+
      card('Услуги на модерации', pendingServices, 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z', '#admin-services')+
      card('Жалобы', pendingComplaints, 'M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z', '#admin-complaints')+
      card('Споры', openDisputes, 'M8.25 9.75h4.5a4.5 4.5 0 010 9h-4.5m2.25-15.75v15m0-15a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z', '#admin-disputes')+
    '</div>'+

  '</div>';
}
export function viewAdminJobs(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  var items = App.state.tasks.filter(function(t){ var s = t.moderationStatus || t.moderation_status; return s === 'pending'; }).sort(function(a,b){ return (b.createdAt||0) - (a.createdAt||0); });
  console.log('[viewAdminJobs] filtered items:', items.length, items);
  return '<div class="container"><div class="page-title"><h1>Модерация заданий</h1><a class="btn-ghost" href="/admin" data-link>← Назад</a></div>'+
    (items.length ? items.map(function(t){
      var u = App.user(t.clientId);
      return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
        '<div style="flex:1"><div style="font-weight:600">'+esc(t.title)+'</div>'+
        '<div class="small muted">'+esc(u?u.name:'—')+' · '+fmtDateTime(t.createdAt)+'</div>'+
        '<div class="row" style="gap:8px;margin-top:4px"><span class="chip">'+esc(catName(t.category))+'</span>'+
        '<span class="chip" style="background:'+(t.moderationStatus==='pending'?'rgba(245,158,11,.14);color:#D97706':t.moderationStatus==='approved'?'var(--green-l);color:var(--green)':'rgba(239,68,68,.14);color:#EF4444')+'">'+
        (t.moderationStatus==='pending'?'На проверке':t.moderationStatus==='approved'?'Одобрено':'Отклонено')+'</span></div></div>'+
        '<div class="row" style="gap:6px;flex-wrap:wrap">'+
        (t.moderationStatus !== 'approved' ? '<button class="btn-primary btn-sm" data-moderate-job="'+t.id+'|approved">Одобрить</button>' : '')+
        (t.moderationStatus !== 'rejected' ? '<button class="btn-outline btn-sm" data-moderate-job="'+t.id+'|rejected">Отклонить</button>' : '')+
        '<a class="btn-ghost btn-sm" href="/task/'+t.id+'" data-link>Открыть</a></div></div></div>';
    }).join('') : emptyState('Нет заданий'))+'</div>';
}

function openAdminCreateOrderModal(){
  var users = (App.state.users||[]).filter(function(u){ return u.role === 'client' || u.role === 'freelancer'; });
  if (!users.length){ toast('Нет пользователей для выбора','error'); return; }
  openModal('<button class="close" data-close>&times;</button><h2>Создать заказ от клиента</h2>'+
    '<p class="sub">Администратор создаёт задание от имени выбранного пользователя.</p>'+
    '<form id="adminCreateOrderForm" onsubmit="event.preventDefault(); return false;">'+
    '<div class="form-row"><label>Клиент</label><select class="select" name="clientId" required>'+
    users.map(function(u){ return '<option value="'+u.id+'">'+esc(u.name)+(u.email?' ('+esc(u.email)+')':'')+'</option>'; }).join('')+
    '</select></div>'+
    '<div class="form-row"><label>Название</label><input class="input" name="title" required maxlength="120" placeholder="Например, лендинг для онлайн-курса"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>Описание</label><textarea class="textarea" name="description" required minlength="20" placeholder="Опишите задачу: что нужно сделать, ссылки, дедлайн..."></textarea><div class="err" data-err="description"></div></div>'+
    '<div class="row-2"><div class="form-row"><label>Категория</label><select class="select" name="category" required>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+
    '</select></div><div class="form-row"><label>Бюджет, ₽</label><input class="input" name="budget" type="number" min="100" required placeholder="например, 15000"><div class="err" data-err="budget"></div></div></div>'+
    '<label class="modal-checkbox-label"><input type="checkbox" name="autoApprove" value="1"> Опубликовать сразу (минуя модерацию)</label>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Создать заказ</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#adminCreateOrderForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var data = {
      title: fd.get('title').toString().trim(),
      description: fd.get('description').toString().trim(),
      category: fd.get('category').toString(),
      budget: Number(fd.get('budget')),
      clientId: fd.get('clientId').toString(),
      autoApprove: fd.get('autoApprove') === '1',
    };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({
      title: { required:true, label:'Название', minLen:5 },
      description: { required:true, label:'Описание', minLen:20 },
      budget: { required:true, label:'Бюджет', fieldType:'money', minVal:100 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'Создаём…';
    try { await App.adminCreateTask(data); }
    catch(err){ btn.disabled = false; btn.textContent = oldText; toast('Ошибка: '+(err.message||err),'error'); return; }
    closeModal(); toast('Заказ создан','success'); navigate('/admin'); render();
  });
}

export function viewAdminServices(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  var items = App.state.services.filter(function(s){ var m = s.moderationStatus || s.moderation_status; return m === 'pending'; }).sort(function(a,b){ return (b.createdAt||0) - (a.createdAt||0); });
  console.log('[viewAdminServices] filtered items:', items.length, items);
  return '<div class="container"><div class="page-title"><h1>Модерация услуг</h1><a class="btn-ghost" href="/admin" data-link>← Назад</a></div>'+
    (items.length ? items.map(function(s){
      var f = App.user(s.freelancerId);
      return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
        '<div style="flex:1"><div style="font-weight:600">'+esc(s.title)+'</div>'+
        '<div class="small muted">'+esc(f?f.name:'—')+' · '+fmtDateTime(s.createdAt)+'</div>'+
        '<div class="row" style="gap:8px;margin-top:4px"><span class="chip">'+esc(catName(s.category))+'</span>'+
        '<span class="chip" style="background:'+(s.moderationStatus==='pending'?'rgba(245,158,11,.14);color:#D97706':s.moderationStatus==='approved'?'var(--green-l);color:var(--green)':'rgba(239,68,68,.14);color:#EF4444')+'">'+
        (s.moderationStatus==='pending'?'На проверке':s.moderationStatus==='approved'?'Одобрено':'Отклонено')+'</span></div></div>'+
        '<div class="row" style="gap:6px;flex-wrap:wrap">'+
        (s.moderationStatus !== 'approved' ? '<button class="btn-primary btn-sm" data-moderate-service="'+s.id+'|approved">Одобрить</button>' : '')+
        (s.moderationStatus !== 'rejected' ? '<button class="btn-outline btn-sm" data-moderate-service="'+s.id+'|rejected">Отклонить</button>' : '')+
        '<a class="btn-ghost btn-sm" href="/service/'+s.id+'" data-link>Открыть</a></div></div></div>';
    }).join('') : emptyState('Нет услуг'))+'</div>';
}
export function viewAdminUsers(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  var me = App.me();
  var html = '<div class="container"><div class="page-title"><h1>Пользователи</h1><a class="btn-ghost" href="/admin" data-link>← Назад</a></div>'+
    '<div id="adminUsersWrap" class="admin-table-wrapper"><table class="admin-table">'+
    '<thead><tr><th>Пользователь</th><th>Роль</th><th>Статус</th><th>Баланс</th><th>Действия</th></tr></thead>'+
    '<tbody id="adminUsersBody"><tr><td colspan="5" style="text-align:center;padding:40px;color:var(--t-muted)">Загрузка…</td></tr></tbody></table></div></div>';
  App.getAdminProfiles().then(function(users){
    var tbody = document.getElementById('adminUsersBody');
    if (!tbody) return;
    tbody.innerHTML = users.map(function(u){
      var roleLabel = u.role === 'freelancer' ? 'Фрилансер' : u.role === 'client' ? 'Заказчик' : u.role || '—';
      if (u.isAdmin) roleLabel += ' (админ)';
      var isBlocked = !!u.banned;
      var dotColor = isBlocked ? '#ef4444' : '#22c55e';
      var statusText = isBlocked ? 'Заблокирован' : 'Активен';
      var roleDot = u.isAdmin ? '#a855f7' : u.role === 'freelancer' ? '#60a5fa' : '#34d399';
      var isSelf = String(u.id) === String(me?.id);
      return '<tr>'+
        '<td class="admin-user-cell" data-label="Пользователь"><a href="/profile/'+u.id+'" data-link class="admin-user-name">'+esc(u.name||'Без имени')+'</a><div class="admin-user-email">'+esc(u.email||'')+'</div></td>'+
        '<td data-label="Роль"><span class="admin-dot" style="background:'+roleDot+'"></span> '+roleLabel+'</td>'+
        '<td data-label="Статус"><span class="admin-dot" style="background:'+dotColor+'"></span> '+statusText+'</td>'+
        '<td class="admin-balance-cell" data-label="Баланс">'+fmtMoney(u.balance||0)+'</td>'+
        '<td data-label="Действия">'+
        (isSelf ? '<span class="admin-self-label">—</span>' : '<div class="admin-actions-row">'+
          '<button class="admin-action-btn" data-'+(isBlocked?'unban':'ban')+'="'+u.id+'"><span class="button-content"><span class="title">Блок</span><span class="subtitle">Статус</span></span><span class="icon"><span class="action-led"></span></span></button>'+
          '<button class="admin-action-btn" data-setrole="'+u.id+'|'+(u.role==='freelancer'?'client':'freelancer')+'"><span class="button-content"><span class="title">Роль</span><span class="subtitle">Сменить</span></span><span class="icon">+</span></button>'+
          '<button class="admin-action-btn" data-'+(u.isAdmin?'removeadmin':'makeadmin')+'="'+u.id+'"><span class="button-content"><span class="title">Админ</span><span class="subtitle">'+(u.isAdmin?'Снять':'Назначить')+'</span></span><span class="icon">★</span></button>'+
          '<button class="admin-action-btn" data-resetbalance="'+u.id+'"><span class="button-content"><span class="title">Обнулить</span><span class="subtitle">Баланс</span></span><span class="icon">↺</span></button>'+
        '</div>')+
        '</td></tr>';
    }).join('');
  }).catch(function(e){ console.warn('getAdminProfiles error:', e); });
  return html;
}
export function viewAdminComplaints(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  return '<div class="container"><div class="page-title"><h1>Жалобы</h1><a class="btn-ghost" href="/admin" data-link>← Назад</a></div>'+
    '<div id="adminComplaintsList"><div class="card" style="text-align:center;padding:30px">Загрузка…</div></div></div>';
}
export function viewAdminDisputes(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  var disputes = App.state.disputes || [];
  return '<div class="container"><div class="page-title"><h1>⚠ Арбитраж споров</h1><a class="btn-ghost" href="/admin" data-link>← Назад</a></div>'+
    '<div id="adminDisputesList">'+
    (disputes.length ? disputes.map(function(d){
      var o = App.order(d.orderId);
      if (!o) return '';
      var client = App.user(o.clientId);
      var freelancer = App.user(o.freelancerId);
      var opener = App.user(d.openedBy);
      var isOpen = d.status === 'open';
      return '<div class="card flat" style="margin-bottom:12px;padding:16px;border-left:4px solid '+(isOpen?'#D97706':'var(--green)')+'">'+
        '<div class="between" style="gap:12px;flex-wrap:wrap"><div style="flex:1">'+
        '<div style="font-weight:600">'+esc(o.title)+'</div>'+
        '<div class="small muted">Заказчик: '+esc(client?client.name:'—')+' · Исполнитель: '+esc(freelancer?freelancer.name:'—')+'</div>'+
        '<div class="small muted">Сумма заказа: '+fmtMoney(o.price)+' · Эскроу: '+fmtMoney(o.escrowAmount||o.price)+'</div>'+
        '<div class="small muted">Спор открыл: '+esc(opener?opener.name:'—')+' · '+fmtDateTime(d.createdAt)+'</div>'+
        '<div style="margin:6px 0;padding:8px 10px;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.25);border-radius:8px;font-size:13px;color:#D97706"><strong>Причина спора:</strong> '+esc(d.reason||'Не указана')+'</div>'+
        (d.adminDecision ? '<div style="margin:4px 0;padding:8px 10px;background:var(--green-l);border-radius:8px;font-size:12px;color:var(--green)"><strong>Решение:</strong> '+esc(d.adminDecision)+'</div>' : '')+
        (isOpen ? '' : '<div style="margin-top:4px"><span class="chip" style="background:var(--green-l);color:var(--green)">Разрешён '+fmtDateTime(d.resolvedAt)+'</span></div>')+
        '</div>'+
        (isOpen ? '<div class="row" style="gap:8px;flex-wrap:wrap;flex-direction:column;min-width:200px">'+
          '<div class="small" style="font-weight:600;margin-bottom:4px">Распределение эскроу:</div>'+
          '<div class="form-row" style="margin:0"><label class="small">Заказчику</label><input class="input" type="number" id="cs_'+d.id+'" value="'+o.price+'" min="0" max="'+o.price+'" style="width:100%"></div>'+
          '<div class="form-row" style="margin:0"><label class="small">Исполнителю</label><input class="input" type="number" id="fs_'+d.id+'" value="0" min="0" max="'+o.price+'" style="width:100%"></div>'+
          '<button class="btn-primary btn-sm" data-resolve-dispute="'+d.id+'" style="margin-top:6px">⚖ Разрешить спор</button>'+
          '</div>' : '')+
        '</div></div>';
    }).join('') : emptyState('Нет споров'))+
    '</div></div>';
}
export function viewAdminWithdrawals(){
  if (!App.isAdmin()) return notFound('Доступ только администратору');
  return '<div class="container"><div class="page-title"><h1>Запросы на вывод средств</h1><a class="btn-ghost" href="/admin" data-link>← Назад</a></div>'+
    '<div id="adminWithdrawalsList"><div class="card" style="text-align:center;padding:30px">Загрузка…</div></div></div>';
}

/* ---------- bindOfferForm ---------- */
export function bindOfferForm(taskId){
  var form = $('#offerForm');
  if (!form) return;
  var t = App.task(taskId);
  var me = App.me();
  if (!t || !me) return;
  var titleEl = $('#offTitle');
  var titleCount = $('#offTitleCount');
  var titleErr = $('#offTitleErr');
  var priceEl = $('#offPrice');
  var priceHint = $('#offPriceHint');
  var priceErr  = $('#offPriceErr');
  var deadlineEl = $('#offDeadline');
  var deadlineErr = $('#offDeadlineErr');
  var descEl   = $('#offDescription');
  var descCount = $('#offDescCount');
  var descErr  = $('#offDescErr');
  var videoInput   = $('#offVideo');
  var videoPick    = $('#offVideoPick');
  var videoPreview = $('#offVideoPreview');
  var videoEl      = $('#offVideoEl');
  var videoName    = $('#offVideoName');
  var videoSize    = $('#offVideoSize');
  var videoRemove  = $('#offVideoRemove');
  var videoErr     = $('#offVideoErr');
  var progressBox  = $('#offProgress');
  var progressLbl  = $('#offProgressLabel');
  var progressPct  = $('#offProgressPct');
  var progressFill = $('#offProgressFill');
  var submitBtn  = $('#offSubmit');
  if (descEl.innerHTML.replace(/\s+/g,'').toLowerCase() !== '<div><br></div>')
    descEl.innerHTML = '<div><br></div>';
  var chosenFile = null;
  var touched = { title:false, price:false, deadline:false, desc:false };
  function setProgress(pct, label){
    progressBox.hidden = false;
    progressFill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    progressPct.textContent = Math.round(pct) + '%';
    if (label) progressLbl.textContent = label;
  }
  function hideProgress(){ progressBox.hidden = true; progressFill.style.width = '0%'; }
  function pureLen(){ return stripTagsToText(descEl.innerHTML).length; }
  function validate(){
    var ok = true;
    var tVal = titleEl.value.trim();
    titleCount.textContent = tVal.length;
    var tMsg = '';
    if (!tVal) tMsg = 'Введите заголовок';
    else if (tVal.length > 70) tMsg = 'Не более 70 символов';
    titleErr.textContent = touched.title ? tMsg : '';
    titleEl.classList.toggle('is-invalid', touched.title && !!tMsg);
    if (tMsg) ok = false;
    var priceVal = Number(priceEl.value);
    var pMsg = '';
    if (!priceEl.value || isNaN(priceVal) || priceVal <= 0) pMsg = 'Укажите цену';
    else if (priceVal > 10000000) pMsg = 'Слишком большая сумма';
    priceErr.textContent = touched.price ? pMsg : '';
    priceEl.classList.toggle('is-invalid', touched.price && !!pMsg);
    if (pMsg) ok = false;
    priceHint.textContent = (!isNaN(priceVal) && priceVal > 0) ? priceVal.toLocaleString('ru-RU') + ' ₽' : '';
    var dMsg = !deadlineEl.value ? 'Выберите срок' : '';
    deadlineErr.textContent = touched.deadline ? dMsg : '';
    deadlineEl.classList.toggle('is-invalid', touched.deadline && !!dMsg);
    if (dMsg) ok = false;
    var len = pureLen();
    descCount.textContent = len;
    var descMsg = '';
    if (len === 0) descMsg = 'Опишите ваше предложение';
    else if (len < 50) descMsg = 'Ещё '+(50-len)+' '+plural(50-len,['символ','символа','символов'])+' до минимума';
    else if (len > 2000) descMsg = 'Превышено на '+(len-2000);
    descErr.textContent = touched.desc ? descMsg : '';
    descEl.classList.toggle('is-invalid', touched.desc && !!descMsg);
    descCount.parentElement.classList.toggle('is-invalid', touched.desc && (len < 50 || len > 2000));
    if (descMsg) ok = false;
    submitBtn.disabled = !ok;
    return ok;
  }
  function markAllTouched(){ for (var k in touched) touched[k] = true; }
  titleEl.addEventListener('input', function(){ touched.title = true; validate(); });
  titleEl.addEventListener('blur',  function(){ touched.title = true; validate(); });
  priceEl.addEventListener('input', function(){ touched.price = true; validate(); });
  priceEl.addEventListener('blur',  function(){ touched.price = true; validate(); });
  deadlineEl.addEventListener('change', function(){ touched.deadline = true; validate(); });
  deadlineEl.addEventListener('blur',   function(){ touched.deadline = true; validate(); });
  descEl.addEventListener('input', function(){
    touched.desc = true;
    var text = stripTagsToText(descEl.innerHTML);
    if (text.length > 2000){
      descEl.textContent = text.slice(0,2000);
      var range = document.createRange();
      range.selectNodeContents(descEl); range.collapse(false);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    }
    validate();
  });
  descEl.addEventListener('paste', function(e){
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData('text/plain');
    var sel = window.getSelection();
    if (!sel.rangeCount) return;
    sel.deleteFromDocument();
    sel.getRangeAt(0).insertNode(document.createTextNode(text));
    sel.collapseToEnd();
    validate();
  });
  descEl.addEventListener('blur', function(){
    var text = stripTagsToText(descEl.innerHTML);
    if (!text) descEl.innerHTML = '<div><br></div>';
  });
  videoPick.addEventListener('click', function(){ videoInput.click(); });
  videoInput.addEventListener('change', function(){
    videoErr.textContent = '';
    var f = videoInput.files && videoInput.files[0];
    if (!f){ chosenFile = null; videoPreview.hidden = true; return; }
    if (!/^video\//.test(f.type)){
      videoErr.textContent = 'Это не видео-файл';
      videoInput.value = ''; chosenFile = null; videoPreview.hidden = true; return;
    }
    if (f.size > 50*1024*1024){
      videoErr.textContent = 'Файл слишком большой (максимум 50 МБ)';
      videoInput.value = ''; chosenFile = null; videoPreview.hidden = true;
      toast('Файл слишком большой','error');
      return;
    }
    chosenFile = f;
    var url = URL.createObjectURL(f);
    videoEl.src = url;
    videoName.textContent = f.name;
    videoSize.textContent = fmtBytes(f.size) + ' · ' + (f.type || 'video');
    videoPreview.hidden = false;
    videoPick.classList.add('is-changed');
    videoPick.querySelector('span').textContent = 'Заменить видео';
  });
  videoRemove.addEventListener('click', function(){
    chosenFile = null;
    videoInput.value = '';
    try { URL.revokeObjectURL(videoEl.src); } catch(_){}
    videoEl.removeAttribute('src');
    videoPreview.hidden = true;
    videoErr.textContent = '';
    videoPick.classList.remove('is-changed');
    videoPick.querySelector('span').textContent = 'Загрузить видео-визитку';
  });
  form.addEventListener('submit', async function(e){
    e.preventDefault();
    markAllTouched();
    if (!validate()) return;
    if (submitBtn.disabled) return;
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    var wasLabel = submitBtn.querySelector('.offer-submit-label').textContent;
    submitBtn.querySelector('.offer-submit-label').textContent = chosenFile ? 'Загружаем видео…' : 'Отправляем…';
    var safeHtml = sanitiseRichText(descEl.innerHTML);
    try {
      if (chosenFile) setProgress(5, 'Загрузка видео…');
      var res = await App.createProposal({
        projectId: taskId,
        freelancerId: me.id,
        title: titleEl.value.trim(),
        description: safeHtml,
        price: Number(priceEl.value),
        deadline: deadlineEl.value,
        file: chosenFile,
        onUploadProgress: function(pct){ setProgress(pct, pct < 100 ? (chosenFile ? 'Загрузка видео…' : 'Сохранение…') : 'Готово'); },
      });
      if (!res.ok){
        hideProgress();
        submitBtn.querySelector('.offer-submit-label').textContent = wasLabel;
        submitBtn.classList.remove('is-loading');
        submitBtn.disabled = false;
        toast(res.error || 'Не удалось отправить заявку', 'error');
        return;
      }
      setProgress(100, 'Готово');
      toast('Заявка успешно отправлена', 'success');
      setTimeout(function(){ navigate('/task/' + taskId); }, 600);
    } catch(err){
      hideProgress();
      submitBtn.querySelector('.offer-submit-label').textContent = wasLabel;
      submitBtn.classList.remove('is-loading');
      submitBtn.disabled = false;
      var msg = (err && err.message) || 'Сетевая ошибка. Проверьте соединение.';
      toast(msg, 'error');
    }
  });
  validate();
}
export function refreshAutoCloseBanners(){
  if (typeof $$ === 'undefined') return;
  $$('.auto-close-banner').forEach(b => {
    const deadline = Number(b.dataset.deadline);
    if (!deadline) return;
    const ms = deadline - Date.now();
    const text = b.querySelector('strong');
    if (text){
      const isOver = ms <= 0;
      text.textContent = isOver ? '⏳ Авто-закрытие выполняется…' : formatCountdown(ms) + ' до авто-закрытия';
    }
  });
}

/* ---------- form modals ---------- */
export function openCreateActionModal(prefillTitle){
  var me = App.me();
  if (!me){ window.showRegister ? window.showRegister() : requireAuth(); return; }
  openModal(
    '<button class="close" data-close aria-label="Закрыть">&times;</button>' +
    '<h2>Что вы хотите разместить?</h2>' +
    '<p class="sub">Выберите формат публикации на ShiLOT</p>' +
    '<div class="role-options-list">' +
      '<button class="role-option" type="button" data-create-pick="tavern">' +
        '<span class="role-opt-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></span>' +
        '<span><span class="role-opt-title">Проект в Таверне</span><span class="role-opt-desc">Открытый конкурс с откликами исполнителей и 0% комиссией</span></span>' +
      '</button>' +
      '<button class="role-option" type="button" data-create-pick="task">' +
        '<span class="role-opt-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></span>' +
        '<span><span class="role-opt-title">Новое задание</span><span class="role-opt-desc">Публикация задачи в ленте с фиксированным бюджетом</span></span>' +
      '</button>' +
      '<button class="role-option" type="button" data-create-pick="service">' +
        '<span class="role-opt-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg></span>' +
        '<span><span class="role-opt-title">Готовая услуга</span><span class="role-opt-desc">' + (me.role==='freelancer' ? 'Карточка услуги на витрине с мгновенным заказом' : 'Доступно для аккаунтов в роли «Фрилансер»') + '</span></span>' +
      '</button>' +
    '</div>'
  );
  $('#modalRoot [data-close]').onclick = closeModal;
  $$('#modalRoot [data-create-pick]').forEach(function(btn){
    btn.onclick = function(){
      var pick = btn.dataset.createPick;
      closeModal();
      if (pick === 'tavern'){ openTavernCreateModal(prefillTitle); }
      else if (pick === 'task'){ openTaskForm(prefillTitle); }
      else if (pick === 'service'){
        if (me.role !== 'freelancer'){
          toast('Услуги добавляют фрилансеры. Переключите роль в профиле.','error');
          return;
        }
        openServiceForm(prefillTitle);
      }
    };
  });
}

export function openTaskForm(prefillTitle){
  openModal('<button class="close" data-close>&times;</button><h2>Новое задание</h2>'+
    '<p class="sub">Заполните детали — задание появится в общем списке мгновенно.</p>'+
    '<form id="taskForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Название</label><input class="input" name="title" required maxlength="120" value="'+esc(prefillTitle||'')+'" placeholder="Например, лендинг для онлайн-курса"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>Описание</label><textarea class="textarea" name="description" required minlength="20" placeholder="Опишите задачу: что нужно сделать, ссылки, дедлайн..."></textarea><div class="err" data-err="description"></div></div>'+
    '<div class="row-2"><div class="form-row"><label>Категория</label><select class="select" name="category" required>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+
    '</select></div><div class="form-row"><label>Бюджет, ₽</label><input class="input" name="budget" type="number" min="100" required placeholder="например, 15000"><div class="err" data-err="budget"></div></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Опубликовать</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#taskForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var data = { title: fd.get('title').toString().trim(), description: fd.get('description').toString().trim(), category: fd.get('category').toString(), budget: Number(fd.get('budget')) };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({
      title: { required:true, label:'Название', minLen:5 },
      description: { required:true, label:'Описание', minLen:20 },
      budget: { required:true, label:'Бюджет', fieldType:'money', minVal:100 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'Публикуем…';
    try { await App.createTask(data); incrementQuestProgress('createTask'); }
    catch(err){ btn.disabled = false; btn.textContent = oldText; toast('Ошибка: ' + (err.message||err),'error'); return; }
    closeModal(); toast('Задание опубликовано','success'); navigate('/tavern'); render();
  });
}
export function openServiceForm(prefillTitle){
  openModal('<button class="close" data-close>&times;</button><h2>Новая услуга</h2>'+
    '<p class="sub">Опишите свою услугу — она появится на витрине.</p>'+
    '<form id="svcForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Название</label><input class="input" name="title" required maxlength="120" value="'+esc(prefillTitle||'')+'" placeholder="Например, дизайн лендинга в Figma"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>Описание</label><textarea class="textarea" name="description" required minlength="20" placeholder="Что входит в услугу, сроки, формат сдачи..."></textarea><div class="err" data-err="description"></div></div>'+
    '<div class="row-2"><div class="form-row"><label>Категория</label><select class="select" name="category" required>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+
    '</select></div><div class="form-row"><label>Цена, ₽</label><input class="input" name="price" type="number" min="100" required placeholder="например, 12000"><div class="err" data-err="price"></div></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Опубликовать услугу</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#svcForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var data = { title: fd.get('title').toString().trim(), description: fd.get('description').toString().trim(), category: fd.get('category').toString(), price: Number(fd.get('price')) };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({
      title: { required:true, label:'Название', minLen:5 },
      description: { required:true, label:'Описание', minLen:20 },
      price: { required:true, label:'Цена', fieldType:'money', minVal:100 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'Публикуем…';
    try { await App.createService(data); }
    catch(err){ btn.disabled = false; btn.textContent = oldText; toast('Ошибка: ' + (err.message||err),'error'); return; }
    closeModal(); toast('Услуга добавлена','success'); navigate('/services'); render();
  });
}

export function openRespondForm(taskId){
  var t = App.task(taskId); if (!t) return;
  var me = App.me();
  if (me && String(t?.clientId) === String(me?.id)){ toast('Вы не можете откликнуться на своё задание','error'); return; }
  openModal('<button class="close" data-close>&times;</button><h2>Откликнуться на задание</h2>'+
    '<p class="sub">'+esc(t?.title)+' · бюджет '+fmtMoney(t?.budget)+'</p>'+
    '<form id="respForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Сопроводительное сообщение</label>'+
    '<textarea class="textarea" name="message" required minlength="10" placeholder="Расскажите о себе и опыте, предложите цену и срок..."></textarea><div class="err" data-err="message"></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Отправить отклик</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#respForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var data = { message: e.target.message.value.trim() };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({ message: { required:true, label:'Сообщение', minLen:10 } }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'Отправляем…';
    var r = await App.respond(taskId, data.message);
    btn.disabled = false; btn.textContent = oldText;
    if (r && r.dup){ setErr(e.target,'message','Вы уже откликались на это задание'); return; }
    if (r && r.err){ toast('Ошибка: ' + r.err,'error'); return; }
    closeModal(); toast('Отклик отправлен. Открыт чат с заказчиком.','success');
    if (r && r.chatId) navigate('/messages?chat=' + r.chatId);
  });
}
export function openOrderForm(serviceId){
  var s = App.service(serviceId); if (!s) return;
  var me = App.me();
  if (me && (String(me.id) === String(s?.freelancerId) || String(me.id) === String(s?.userId))){ toast('Нельзя заказать собственную услугу','error'); return; }
  var balance = me ? (me.balance || 0) : 0;
  var enough = balance >= (s?.price || 0);
  openModal('<button class="close" data-close aria-label="Закрыть">&times;</button><h2>Оформление заказа</h2>'+
    '<p class="sub">'+esc(s?.title)+' · '+fmtMoney(s?.price)+'</p>'+
    '<div class="modal-info-box">'+
    '<p style="margin:0 0 4px"><strong>Safe Deal · Эскроу-защита</strong></p><p style="margin:0;color:var(--t-muted)">Средства будут зарезервированы на платформе и переведутся исполнителю только после вашего подтверждения. При отмене — полный возврат.</p>'+
    '<hr style="margin:10px 0;border:none;border-top:1px solid var(--t-line)"><p style="margin:0">Ваш баланс: <b style="color:'+(enough?'var(--green)':'#ef4444')+'">'+fmtMoney(balance)+'</b>'+
    (!enough ? '<br><span style="color:#ef4444">Недостаточно средств — пополните баланс на '+fmtMoney((s?.price || 0) - balance)+'</span>' : '')+'</p></div>'+
    '<form id="ordForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Комментарий к заказу (необязательно)</label><textarea class="textarea" name="message" placeholder="Что важно учесть исполнителю..."></textarea></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit" '+(enough?'':'disabled')+'>'+(enough?'Оплатить через Safe Deal':'Недостаточно средств')+'</button>'+
    (!enough ? '<button type="button" class="btn-outline btn-block" id="ordDepositBtn" style="margin-top:8px">Пополнить баланс</button>' : '')+'</form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var depositBtn = $('#ordDepositBtn');
  if (depositBtn) depositBtn.onclick = function(){ closeModal(); showDepositModal('deposit'); };
  $('#ordForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'Оформляем…';
    var r = await App.orderService(serviceId, e.target.message.value.trim());
    btn.disabled = false; btn.textContent = oldText;
    if (r && r.self){ toast('Нельзя заказать свою услугу','error'); return; }
    if (r && r.dup){ toast('Вы уже оформили этот заказ','error'); return; }
    if (r && r.err){ toast('Ошибка: ' + r.err,'error'); return; }
    incrementQuestProgress('makeOrder');
    closeModal(); toast('Заказ оформлен и оплачен через Safe Deal!','success');
    if (r && r.chatId) navigate('/messages?chat=' + r.chatId);
  });
}

export function openReviewForm(orderId, targetRole){
  var o = App.order(orderId); if (!o) return;
  targetRole = targetRole || 'freelancer';
  var label = targetRole === 'freelancer' ? 'фрилансера' : 'заказчика';
  var chosen = 5;
  openModal('<button class="close" data-close>&times;</button><h2>Оставить отзыв на '+label+'</h2>'+
    '<p class="sub">Заказ: '+esc(o?.title)+'</p>'+
    '<form id="revForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Оценка</label>'+
    '<div class="row" id="starPick" style="font-size:28px;color:var(--yellow);user-select:none;cursor:pointer">'+
    [1,2,3,4,5].map(function(n){ return '<span data-n="'+n+'">★</span>'; }).join('')+
    '</div><input type="hidden" name="rating" value="5"></div>'+
    '<div class="form-row"><label>Комментарий</label><textarea class="textarea" name="text" required minlength="10" placeholder="Поделитесь впечатлениями..."></textarea><div class="err" data-err="text"></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Опубликовать отзыв</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var pick = $('#starPick');
  var update = function(n){ $$('span', pick).forEach(function(s){ s.style.color = Number(s.dataset.n) <= n ? 'var(--yellow)' : 'var(--t-line)'; }); };
  update(5);
  pick.onclick = function(e){ var s = e.target.closest('span'); if(!s) return; chosen = Number(s.dataset.n); $('input[name=rating]').value = chosen; update(chosen); };
  $('#revForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var text = e.target.text.value.trim();
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (text.length < 10){ setErr(e.target,'text','Минимум 10 символов'); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'Публикуем…';
    var r = await App.addReview({ orderId: orderId, rating: chosen, text: text, targetRole: targetRole });
    btn.disabled = false; btn.textContent = oldText;
    if (r && r.dup){ toast('Вы уже оставляли отзыв','error'); return; }
    if (r && r.err){ toast('Ошибка: ' + r.err,'error'); return; }
    closeModal(); toast('Спасибо за отзыв!','success'); render();
  });
}
export function openDisputeModal(orderId){
  var o = App.order(orderId); if (!o) return;
  var me = App.me(); if (!me) return;
  if (o.status !== 'paid_escrow' && o.status !== 'in_progress' && o.status !== 'under_review'){
    toast('Оспорить можно только активный заказ','error'); return;
  }
  openModal('<button class="close" data-close aria-label="Закрыть">&times;</button><h2>Открыть спор</h2>'+
    '<p class="sub">Заказ «'+esc(o.title)+'» на сумму '+fmtMoney(o.price)+'</p>'+
    '<div class="modal-warn-box">'+
    '<strong>Что происходит при открытии спора:</strong><br>• Средства замораживаются в эскроу до разрешения<br>• Заказ переходит в статус «Спор»<br>• Администрация рассмотрит ситуацию и примет решение<br>• Работа приостанавливается до завершения спора</div>'+
    '<div class="form-row"><label>Опишите причину спора</label><textarea class="textarea" id="disputeReason" required minlength="20" placeholder="Подробно опишите, в чём проблема. Минимум 20 символов."></textarea><div class="err" id="disputeErr"></div></div>'+
    '<button class="btn-danger btn-block btn-lg" id="submitDispute">Открыть спор</button>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#submitDispute').onclick = async function(){
    var reason = $('#disputeReason').value.trim();
    var errEl = $('#disputeErr');
    if (!reason || reason.length < 20){ errEl.textContent = 'Опишите причину подробнее (минимум 20 символов)'; return; }
    errEl.textContent = '';
    var btn = $('#submitDispute');
    btn.disabled = true; btn.textContent = 'Открываем спор…';
    var ok = await App.setOrderStatus(orderId, 'disputed', null, reason);
    if (!ok){ toast('Не удалось открыть спор','error'); btn.disabled = false; btn.textContent = 'Открыть спор'; return; }
    try {
      await sb.from('disputes').insert({ order_id: orderId, opened_by: App.me().id, reason: reason });
    } catch(e){ console.warn('dispute record insert failed:', e); }
    closeModal(); toast('Спор открыт. Администрация разберётся в ситуации.','success'); render();
  };
}

export function openEditProfile(){
  var me = App.me(); if (!me) return;
  openModal('<button class="close" data-close>&times;</button><h2>Редактирование профиля</h2>'+
    '<form id="profForm" onsubmit="event.preventDefault(); return false;"><div class="row" style="gap:14px;margin-bottom:14px">'+
    '<div id="aviPreview" class="avi xl" style="'+aviStyle(me)+'">'+(me.avatar?'':esc(initials(me.name)))+'</div>'+
    '<div><label class="btn-outline" style="display:inline-block">Загрузить фото<input type="file" accept="image/*" id="aviFile" style="display:none"></label>'+
    '<div class="muted small" style="margin-top:6px">JPG/PNG до 1 МБ</div>'+
    (me.avatar?'<button type="button" class="btn-ghost btn-sm" id="aviClear">Удалить</button>':'')+'</div></div>'+
    '<div class="form-row"><label>Имя</label><input class="input" name="name" required value="'+esc(me.name)+'"><div class="err" data-err="name"></div></div>'+
    '<div class="form-row"><label>Специализация</label><input class="input" name="specialization" value="'+esc(me.specialization||'')+'" placeholder="например, UI/UX-дизайнер"></div>'+
    '<div class="form-row"><label>О себе</label><textarea class="textarea" name="bio">'+esc(me.bio||'')+'</textarea></div>'+
    '<div class="form-row"><label>Реквизиты для оплаты (карта)</label><textarea class="textarea" name="payment_details" placeholder="Номер карты, банк, имя получателя... Эти данные увидит заказчик при оплате.">'+esc(me.paymentDetails||'')+'</textarea>'+
    '<div class="muted small">Указывается только фрилансерами для получения оплаты от заказчиков</div></div>'+
    '<div class="form-row"><label>Роль</label><div class="chips" data-role-picker>'+
    '<span class="chip '+(me.role==='freelancer'?'active':'')+'" data-role="freelancer">Фрилансер</span>'+
    '<span class="chip '+(me.role==='client'?'active':'')+'" data-role="client">Заказчик</span></div>'+
    '<input type="hidden" name="role" value="'+esc(me.role)+'"></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Сохранить</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var avatar = me.avatar || '';
  var pendingFile = null;
  $('#aviFile').addEventListener('change', function(e){
    var file = e.target.files[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024){ toast('Файл больше 5 МБ','error'); return; }
    if (!/^image\//.test(file.type)){ toast('Только изображения','error'); return; }
    pendingFile = file;
    var fr = new FileReader();
    fr.onload = function(){
      avatar = fr.result;
      var p = $('#aviPreview');
      p.style.backgroundImage = "url('" + avatar + "')";
      p.style.backgroundSize = 'cover'; p.style.backgroundPosition = 'center'; p.textContent = '';
    };
    fr.readAsDataURL(file);
  });
  var aviClearBtn = $('#aviClear');
  if (aviClearBtn) {
    aviClearBtn.addEventListener('click', function(){
      avatar=''; pendingFile = null;
      var p=$('#aviPreview'); p.style.backgroundImage = 'none'; p.style.backgroundColor = colorFor(me.id); p.textContent = initials(me.name);
    });
  }
  var picker = $('[data-role-picker]');
  picker.addEventListener('click', function(e){
    var c = e.target.closest('.chip'); if (!c) return;
    $$('.chip', picker).forEach(function(x){ x.classList.remove('active'); });
    c.classList.add('active');
    $('input[name=role]').value = c.dataset.role;
  });
  $('#profForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var name = fd.get('name').toString().trim();
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (name.length < 2){ setErr(e.target,'name','Минимум 2 символа'); return; }
    btn.disabled = true; var oldText = btn.textContent;
    try {
      var avatar_url = me.avatar;
      if (pendingFile){ btn.textContent = 'Загружаем фото…'; avatar_url = await App.uploadAvatar(pendingFile); }
      else if (avatar === '' && me.avatar) avatar_url = '';
      btn.textContent = 'Сохраняем…';
      await App.updateProfile({
        name: name, specialization: fd.get('specialization').toString().trim(),
        bio: fd.get('bio').toString().trim(), payment_details: fd.get('payment_details').toString().trim(),
        role: fd.get('role').toString(), avatar_url: avatar_url,
      });
    } catch(err){ btn.disabled = false; btn.textContent = oldText; toast('Ошибка: ' + (err.message||err),'error'); return; }
    closeModal(); toast('Профиль обновлён','success');
    renderTopActions(); render();
  });
}

export async function openPaymentModal(orderId){
  var o = App.order(orderId); if (!o) return;
  var me = App.me();
  var freelancer = App.user(o.freelancerId);
  if (o.status !== 'created'){ toast('Заказ уже оплачен или обрабатывается','info'); return; }
  var balance = me ? (me.balance || 0) : 0;
  var enough = balance >= o.price;
  openModal('<button class="close" data-close aria-label="Закрыть">&times;</button><h2>Оплата через Safe Deal</h2>'+
    '<p class="sub">'+esc(o.title)+' — <b>'+fmtMoney(o.price)+'</b></p>'+
    '<div class="modal-info-box">'+
    '<p style="margin:0 0 4px"><strong>Безопасная сделка (эскроу)</strong></p>'+
    '<p style="margin:0;color:var(--t-muted)">Средства резервируются на платформе и переводятся исполнителю <b>только после подтверждения</b> вами получения работы.</p>'+
    '<hr style="margin:10px 0;border:none;border-top:1px solid var(--t-line)">'+
    '<p style="margin:0 0 4px"><strong>Ваш баланс:</strong> <span style="font-size:18px;font-weight:700;color:'+(enough?'var(--green)':'#ef4444')+'">'+fmtMoney(balance)+'</span></p>'+
    (enough ? '<p style="margin:0;font-size:13px;color:var(--green)">Достаточно для оплаты</p>' : '<p style="margin:0;font-size:13px;color:#ef4444">Недостаточно средств</p>')+
    '</div>'+
    '<div class="tabs" style="margin:12px 0">'+
    '<button class="tab active" data-pay-tab="balance">Баланс</button>'+
    '<button class="tab" data-pay-tab="paygate">USDC (PayGate)</button></div>'+
    '<div data-pay-section="balance">'+
    (!enough ? '<div class="form-row"><label>Пополнить баланс</label><input class="input" id="depositAmount" type="number" min="'+(o.price-balance)+'" placeholder="'+(o.price-balance)+'" value="'+(o.price-balance)+'"><div class="muted small">Минимум '+fmtMoney(o.price-balance)+' для оплаты заказа</div></div>' : '')+
    '<button class="btn-primary btn-block btn-lg" id="confirmPayBtn" '+(enough?'':'disabled')+'>'+(enough?'Оплатить из баланса':'Недостаточно средств')+'</button>'+
    (!enough ? '<button class="btn-outline btn-block" id="depositPayBtn" style="margin-top:8px">Пополнить и оплатить</button>' : '')+
    '</div>'+
    '<div data-pay-section="paygate" style="display:none">'+
    '<p style="font-size:13px;color:var(--t-muted)">Сумма: <b>'+fmtMoney(o.price)+'</b> · Конвертация по курсу 90 ₽/USD · Итоговая сумма в USDC будет рассчитана сервером</p>'+
    '<div id="paygateInfo" class="modal-info-box" style="text-align:center;display:none">'+
    '<p style="font-size:14px;font-weight:600;margin:0 0 8px">Отправьте USDC на этот адрес:</p>'+
    '<div id="paygateWallet" style="font-size:13px;background:var(--t-surface);border:1px solid var(--t-line);padding:10px;border-radius:8px;word-break:break-all;font-family:monospace;user-select:all;cursor:text"></div>'+
    '<div id="paygateQrWrap" style="display:none;justify-content:center;align-items:center;width:100%;margin:16px 0"><img id="pgQrPayImg" style="display:none"><img id="paygateQr" style="margin:0 auto;display:block;border-radius:14px;background:#fff;padding:10px;width:180px;height:180px;border:1px solid var(--t-line);box-shadow:var(--shadow-md)" alt="QR Code" loading="lazy" decoding="async"></div>'+
    '<div style="margin:8px 0"><button id="paygateCopyBtn" class="wallet-chip" type="button" title="Копировать адрес">Копировать</button></div>'+
    '<p class="muted small" id="paygateAmountLine">Сеть: <b>Polygon</b> · Только USDC</p>'+
    '<p class="muted small" id="paygateExpiry" style="margin-top:4px"></p></div>'+
    '<button class="btn-primary btn-block" id="paygateStartBtn">Оплатить USDC</button>'+
    '<button class="btn-outline btn-block" id="paygateCheckBtn" style="display:none;margin-top:8px">Проверить оплату</button>'+
    '</div>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $$('[data-pay-tab]').forEach(function(tab){
    tab.onclick = function(){
      $$('[data-pay-tab]').forEach(function(t){ t.classList.remove('active'); });
      tab.classList.add('active');
      $$('[data-pay-section]').forEach(function(s){ s.style.display = 'none'; });
      var section = document.querySelector('[data-pay-section="'+tab.dataset.payTab+'"]');
      if (section) section.style.display = 'block';
    };
  });
  var confirmBtn = $('#confirmPayBtn');
  var depositInput = $('#depositAmount');
  var depositBtnEl = $('#depositPayBtn');
  if (!enough && depositBtnEl){
    depositBtnEl.onclick = async function(){
      var amount = depositInput ? Number(depositInput.value) : (o.price - balance);
      if (!amount || amount < (o.price - balance)){ toast('Укажите сумму для пополнения','error'); return; }
      depositBtnEl.disabled = true; depositBtnEl.textContent = 'Пополняем…';
      try { await App.deposit(amount); toast('Баланс пополнен','success'); closeModal(); setTimeout(function(){ openPaymentModal(orderId); }, 300); }
      catch(e){ toast('Ошибка пополнения: ' + e.message, 'error'); depositBtnEl.disabled = false; depositBtnEl.textContent = 'Пополнить и оплатить'; }
    };
  }
  if (enough && confirmBtn){
    confirmBtn.onclick = async function(){
      confirmBtn.disabled = true; confirmBtn.textContent = 'Оплачиваем…';
      try {
        var escrowRes = await sb.rpc('escrow_pay', { p_order_id: orderId });
        if (escrowRes.error || !escrowRes.data){ toast('Ошибка оплаты: ' + (escrowRes.error?.message || 'Недостаточно средств'), 'error'); confirmBtn.disabled = false; confirmBtn.textContent = 'Оплатить из баланса'; return; }
        var updatedOrder = await sb.from('orders').select('*').eq('id', orderId).single();
        if (updatedOrder.data) upsertById(App.state.orders, fromOrder(updatedOrder.data));
        closeModal(); toast('Оплата прошла! Средства в эскроу. Ожидайте начала работы.','success'); render();
        if (freelancer && freelancer.email) App.sendEmail(freelancer.email, 'Заказ оплачен — ShiLOT', '<h2>Заказ #'+o.id+' оплачен</h2><p>Заказ «'+esc(o.title)+'» оплачен через Safe Deal. Можете приступать к работе.</p>');
        App.createNotification(o.freelancerId, 'order', 'Заказ оплачен через Safe Deal', '«'+o.title+'» — '+fmtMoney(o.price)+'. Можете приступать к работе.', { orderId: o.id }, '#me?tab=orders');
      } catch(e){ toast('Ошибка: ' + (e.message||'Не удалось оплатить'), 'error'); confirmBtn.disabled = false; confirmBtn.textContent = 'Оплатить из баланса'; }
    };
  }
  var paygateStartBtn = $('#paygateStartBtn');
  var paygateCheckBtn = $('#paygateCheckBtn');
  var paygateCopyBtn = $('#paygateCopyBtn');
  var paygateInfo = $('#paygateInfo');
  var paygateWallet = $('#paygateWallet');
  var paygateAmountLine = $('#paygateAmountLine');
  var paygateExpiry = $('#paygateExpiry');
  var paygatePaymentId = localStorage.getItem('pg_pay_order_' + orderId);
  var existingPaymentData = null;
  if (paygatePaymentId) {
    try { var stored = localStorage.getItem('pg_payment_' + paygatePaymentId); if (stored) existingPaymentData = JSON.parse(stored); } catch(_){}
  }
  if (existingPaymentData && existingPaymentData.expires_at && new Date(existingPaymentData.expires_at) > new Date()){
    paygateStartBtn.disabled = true;
    paygateStartBtn.textContent = '⏳ Восстанавливаем платёж…';
    (async function(){
      try {
        var { data: pm } = await sb.from('paygate_payments').select('id, status, payin_address, quoted_usdc_amount, expires_at').eq('id', paygatePaymentId).single();
        if (pm && pm.status === 'pending'){
          paygatePaymentId = pm.id;
          paygateWallet.textContent = pm.payin_address || '—';
          const pQr1 = document.getElementById('paygateQr');
          const pQrWrap1 = document.getElementById('paygateQrWrap');
          const pAddr1 = pm.payin_address || '—';
          if (pQr1 && pQrWrap1 && pAddr1 !== '—') {
            pQr1.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(pAddr1);
            pQrWrap1.style.display = 'flex';
          }
          if (pm.quoted_usdc_amount) paygateAmountLine.textContent = 'Сумма: <b>' + pm.quoted_usdc_amount + ' USDC</b> · Сеть: <b>Polygon</b>';
          if (pm.expires_at) paygateExpiry.textContent = '⏳ Истекает: ' + fmtDateTime(new Date(pm.expires_at).getTime());
          paygateInfo.style.display = 'block';
          paygateStartBtn.textContent = '✅ Платёж восстановлен';
          paygateCheckBtn.style.display = 'block';
          return;
        }
      } catch(_){}
      paygateStartBtn.disabled = false;
      paygateStartBtn.textContent = '💳 Оплатить USDC';
      localStorage.removeItem('pg_pay_order_' + orderId);
    })();
  }
  if (paygateStartBtn){
    paygateStartBtn.onclick = async function(){
      if (paygateStartBtn.disabled) return;
      paygateStartBtn.disabled = true; paygateStartBtn.textContent = 'Создаём платёж…';
      var loadingTimeout = setTimeout(function(){
        if(paygateStartBtn.textContent === 'Создаём платёж…') paygateStartBtn.textContent = '⏳ Платёж ещё создаётся…';
      }, 3000);
      try {
        var data = await App.createPayGatePayment(null, orderId);
        clearTimeout(loadingTimeout);
        paygatePaymentId = data.id;
        try { localStorage.setItem('pg_pay_order_' + orderId, data.id); } catch(_){}
        paygateWallet.textContent = data.payin_address || '—';
        const pQr2 = document.getElementById('paygateQr');
        const pQrWrap2 = document.getElementById('paygateQrWrap');
        const pAddr2 = data.payin_address || '—';
        if (pQr2 && pQrWrap2 && pAddr2 !== '—') {
          pQr2.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(pAddr2);
          pQrWrap2.style.display = 'flex';
        }
        if (data.quoted_usdc_amount) paygateAmountLine.innerHTML = 'Сумма: <b>' + esc(data.quoted_usdc_amount) + ' USDC</b> · Сеть: <b>Polygon</b>';
        if (data.expires_at) paygateExpiry.textContent = '⏳ Истекает: ' + fmtDateTime(new Date(data.expires_at).getTime());
        paygateInfo.style.display = 'block';
        paygateStartBtn.textContent = '✅ Платёж создан';
        paygateCheckBtn.style.display = 'block';
      } catch(e){ clearTimeout(loadingTimeout); toast('Ошибка: ' + (e.message||'Не удалось создать платёж'), 'error'); paygateStartBtn.disabled = false; paygateStartBtn.textContent = '💳 Оплатить USDC'; }
    };
  }
  if (paygateCopyBtn){
    paygateCopyBtn.onclick = function(){
      var addr = paygateWallet ? paygateWallet.textContent : '';
      if (addr && addr !== '—'){ navigator.clipboard.writeText(addr).then(function(){ toast('Адрес скопирован','success'); }).catch(function(){}) }
    };
  }
  if (paygateCheckBtn){
    paygateCheckBtn.onclick = async function(){
      if (!paygatePaymentId){ toast('Сначала создайте платёж','error'); return; }
      paygateCheckBtn.disabled = true; paygateCheckBtn.textContent = 'Проверяем…';
      try {
        var { data: pm } = await sb.from('paygate_payments').select('id, status').eq('id', paygatePaymentId).single();
        if (pm && pm.status === 'paid'){
          try { localStorage.removeItem('pg_pay_order_' + orderId); try { localStorage.removeItem('pg_payment_' + paygatePaymentId) } catch(_){} } catch(_){}
          closeModal(); toast('Оплата получена! Заказ в работе.','success'); render();
        } else {
          toast('Оплата ещё не получена. Отправьте USDC на указанный адрес.','info');
          paygateCheckBtn.disabled = false; paygateCheckBtn.textContent = '🔄 Проверить оплату';
        }
      } catch(e){ toast('Ошибка: ' + (e.message||'Не удалось проверить статус'), 'error'); paygateCheckBtn.disabled = false; paygateCheckBtn.textContent = '🔄 Проверить оплату'; }
    };
  }
}

export function openPortfolioModal(){
  var me = App.me(); if (!me) return;
  openModal('<button class="close" data-close>&times;</button><h2>Добавить в портфолио</h2>'+
    '<form id="portfolioForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Название</label><input class="input" name="title" required placeholder="Например: Редизайн интернет-магазина"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>Описание</label><textarea class="textarea" name="description" placeholder="Кратко опишите проект..."></textarea></div>'+
    '<div class="form-row"><label>Ссылка на проект <span class="muted small">(необязательно)</span></label><input class="input" name="project_url" placeholder="https://github.com/... или https://мой-сайт.рф"></div>'+
    '<div class="form-row"><label>Изображения <span class="muted small">(до 8 шт, JPG/PNG, до 5 МБ каждое)</span></label>'+
    '<div id="portfolioImgPreview" style="width:100%;min-height:120px;border:2px dashed var(--line);border-radius:8px;padding:8px;margin-bottom:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-start">'+
    '<span id="portfolioImgPlaceholder" style="color:var(--gray);font-size:13px;width:100%;text-align:center;padding:14px 0">Нажмите «Выбрать» или перетащите файлы</span></div>'+
    '<label class="btn-outline" style="display:inline-block;cursor:pointer">＋ Выбрать изображения<input type="file" accept="image/*" multiple id="portfolioImgFile" style="display:none"></label>'+
    '<div class="muted small" style="margin-top:6px">Можно выбрать несколько файлов сразу. Первое станет обложкой.</div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Добавить</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var pendingFiles = [];
  var MAX_FILES = 8, MAX_SIZE = 5 * 1024 * 1024;
  function renderPreviews(){
    var wrap = $('#portfolioImgPreview');
    var placeholder = $('#portfolioImgPlaceholder');
    if (pendingFiles.length) placeholder.style.display = 'none';
    else placeholder.style.display = '';
    wrap.querySelectorAll('.pf-thumb').forEach(function(n){ n.remove(); });
    pendingFiles.forEach(function(file, idx){
      var url = URL.createObjectURL(file);
      var t = document.createElement('div');
      t.className = 'pf-thumb';
      t.style.cssText = 'position:relative;width:80px;height:80px;border-radius:8px;overflow:hidden;background:var(--t-surface-2);border:1px solid var(--t-line);flex:0 0 auto';
      t.innerHTML = '<img src="'+url+'" style="width:100%;height:100%;object-fit:cover" loading="lazy" decoding="async">'+
        '<button type="button" data-rm="'+idx+'" aria-label="Удалить" style="position:absolute;top:2px;right:2px;width:22px;height:22px;border:none;border-radius:50%;background:rgba(15,23,42,.72);color:#fff;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1">×</button>'+
        (idx===0?'<span style="position:absolute;bottom:2px;left:2px;background:var(--cta-bg);color:var(--cta-fg);font-size:9px;padding:1px 5px;border-radius:4px;font-weight:700">COVER</span>':'');
      wrap.appendChild(t);
    });
    wrap.querySelectorAll('[data-rm]').forEach(function(b){ b.onclick = function(){ pendingFiles.splice(Number(b.dataset.rm), 1); renderPreviews(); }; });
  }
  function addFiles(fileList){
    var arr = Array.from(fileList || []);
    for (var i = 0; i < arr.length; i++){
      var file = arr[i];
      if (pendingFiles.length >= MAX_FILES){ toast('Максимум '+MAX_FILES+' изображений','error'); break; }
      if (file.size > MAX_SIZE){ toast('«'+file.name+'» больше 5 МБ','error'); continue; }
      if (!/^image\//.test(file.type)){ toast('«'+file.name+'» не изображение','error'); continue; }
      pendingFiles.push(file);
    }
    renderPreviews();
  }
  $('#portfolioImgFile').addEventListener('change', function(e){ addFiles(e.target.files); e.target.value = ''; });
  var dropZone = $('#portfolioImgPreview');
  ['dragenter','dragover'].forEach(function(ev){ dropZone.addEventListener(ev, function(e){ e.preventDefault(); dropZone.style.borderColor = 'var(--green)'; }); });
  ['dragleave','drop'].forEach(function(ev){ dropZone.addEventListener(ev, function(e){ e.preventDefault(); dropZone.style.borderColor = ''; }); });
  dropZone.addEventListener('drop', function(e){ if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
  $('#portfolioForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var title = fd.get('title').toString().trim();
    var description = fd.get('description').toString().trim();
    var project_url = fd.get('project_url').toString().trim();
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (title.length < 2){ setErr(e.target,'title','Минимум 2 символа'); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = pendingFiles.length ? 'Загружаем 0/'+pendingFiles.length+'...' : 'Добавляем...';
    try {
      var image_url = '';
      var image_urls = [];
      if (pendingFiles.length){
        await ensureBucket('portfolio');
        for (var i = 0; i < pendingFiles.length; i++){
          var f = pendingFiles[i];
          btn.textContent = 'Загружаем '+(i+1)+'/'+pendingFiles.length+'...';
          var ext = (f.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'') || 'jpg';
          var path = me.id+'/'+Date.now()+'_'+i+'.'+ext;
          var upRes = await sb.storage.from('portfolio').upload(path, f, { upsert: true, cacheControl: '31536000', contentType: f.type || undefined });
          if (upRes.error) throw upRes.error;
          var pubUrl = sb.storage.from('portfolio').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
          image_urls.push(pubUrl);
          if (i === 0) image_url = pubUrl;
        }
      }
      await App.addPortfolio({ title: title, description: description, image_url: image_url, image_urls: image_urls, project_url: project_url });
      incrementQuestProgress('addPortfolio');
      closeModal(); toast('Работа добавлена'+(image_urls.length ? ' ('+image_urls.length+' фото)' : ''),'success'); render();
    } catch(err){ btn.disabled = false; btn.textContent = oldText; toast('Ошибка: ' + (err.message||err),'error'); }
  });
}
export async function openChatWith(userId){
  if (!requireAuth()) return;
  var me = App.me(); if (String(me.id) === String(userId)){ toast('Это вы сами 🙂','error'); return; }
  try {
    var c = await App.ensureChat(me.id, userId, {});
    navigate('/messages?chat=' + c.id);
  } catch(err){ toast('Ошибка: ' + (err.message||err),'error'); }
}

/* ---------- bindAfterRender ---------- */
export function bindAfterRender(route, param, params){
  if (route === 'home' || route === 'register'){
    try {
      updateCategoryCounters();

      /* Guest Welcome Page bindings */
      if (document.querySelector('.guest-welcome-page')){
        document.querySelectorAll('[data-guest-theme]').forEach(function(btn){
          btn.onclick = function(){
            if (typeof window._applyTheme === 'function') window._applyTheme(btn.dataset.guestTheme);
          };
        });
        var loginPane = $('#guestLoginPane');
        var regPane = $('#guestRegisterPane');
        $('#switchToGuestReg')?.addEventListener('click', function(){
          if (loginPane) loginPane.setAttribute('hidden', '');
          if (regPane) regPane.removeAttribute('hidden');
        });
        $('#switchToGuestLogin')?.addEventListener('click', function(){
          if (regPane) regPane.setAttribute('hidden', '');
          if (loginPane) loginPane.removeAttribute('hidden');
        });
        $('#guestForgotLink')?.addEventListener('click', function(){
          if (typeof window.showForgotPassword === 'function') window.showForgotPassword();
        });
        $('#guestDemoFill')?.addEventListener('click', function(){
          var form = $('#guestLoginForm');
          if (!form) return;
          var em = form.querySelector('input[name="email"]');
          var pw = form.querySelector('input[name="password"]');
          if (em) em.value = 'demo@mail.ru';
          if (pw) pw.value = '123456';
          em?.focus();
        });
        var startGoogle = async function(){
          try {
            var r = await sb.auth.signInWithOAuth({
              provider: 'google',
              options: { redirectTo: window.location.origin + window.location.pathname }
            });
            if (r && r.error) toast(r.error.message || 'Ошибка входа через Google', 'error');
          } catch(err){
            toast('Ошибка входа через Google: ' + (err.message || 'попробуйте ещё раз'), 'error');
          }
        };
        $('#guestGoogleBtn')?.addEventListener('click', startGoogle);
        $('#guestGoogleRegBtn')?.addEventListener('click', startGoogle);

        var rolePicker = $('[data-guest-role-picker]');
        if (rolePicker){
          rolePicker.addEventListener('click', function(e){
            var c = e.target.closest('.guest-role-chip'); if (!c) return;
            $$('.guest-role-chip', rolePicker).forEach(function(x){ x.classList.remove('active'); });
            c.classList.add('active');
            var hiddenRole = rolePicker.querySelector('input[name="role"]');
            if (hiddenRole) hiddenRole.value = c.dataset.role;
          });
        }

        $('#guestLoginForm')?.addEventListener('submit', async function(e){
          e.preventDefault();
          var fd = new FormData(e.target);
          var email = (fd.get('email')||'').toString().trim();
          var password = (fd.get('password')||'').toString();
          var btn = e.target.querySelector('button[type="submit"]');
          clearErrors(e.target);
          if (!email) return setErr(e.target, 'email', 'Введите email');
          if (password.length < 6) return setErr(e.target, 'password', 'Минимум 6 символов');
          var oldText = btn.textContent;
          btn.disabled = true; btn.textContent = 'Входим…';
          try {
            var res = await App.login(email, password);
            if (!res.ok){ setErr(e.target, 'password', res.err || 'Неверный email или пароль'); return; }
            toast('Добро пожаловать, ' + (res.user?.name || '') + '!', 'success');
            window.renderTopActions();
            window.render();
          } catch(err){
            setErr(e.target, 'password', (err && err.message) || 'Ошибка входа');
          } finally {
            if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = oldText; }
          }
        });

        $('#guestRegisterForm')?.addEventListener('submit', async function(e){
          e.preventDefault();
          var fd = new FormData(e.target);
          var data = {
            name: (fd.get('name')||'').toString().trim(),
            email: (fd.get('email')||'').toString().trim(),
            password: (fd.get('password')||'').toString(),
            role: (fd.get('role')||'freelancer').toString(),
          };
          var btn = e.target.querySelector('button[type="submit"]');
          clearErrors(e.target);
          var errs = validateForm({
            name: { required:true, label:'Имя', minLen:2 },
            email: { required:true, label:'Email', fieldType:'email' },
            password: { required:true, label:'Пароль', minLen:6 },
          }, data);
          if (errs){ applyFieldErrors(e.target, errs); return; }
          var oldText = btn.textContent;
          btn.disabled = true; btn.textContent = 'Создаём…';
          try {
            var res = await App.register(data);
            if (!res || !res.ok){ setErr(e.target, 'email', (res && res.err) || 'Не удалось создать аккаунт'); return; }
            toast('Аккаунт создан. Добро пожаловать!', 'success');
            window.renderTopActions();
            window.render();
          } catch(err){
            setErr(e.target, 'email', (err && err.message) || 'Не удалось создать аккаунт');
          } finally {
            if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = oldText; }
          }
        });
      }

      /* 3-Column Contra Home Workspace bindings */
      if (document.querySelector('.contra-home-wrap')){
        var me = App.me();
        document.querySelectorAll('[data-contra-tab]').forEach(function(btn){
          btn.onclick = function(){
            var key = btn.dataset.contraTab;
            App.state._homeFeedTab = key;
            document.querySelectorAll('[data-contra-tab]').forEach(function(b){
              var active = b === btn;
              b.classList.toggle('active', active);
              b.setAttribute('aria-selected', active ? 'true' : 'false');
            });
            var feedEl = document.getElementById('homeDiscoveryFeed');
            if (feedEl){
              feedEl.innerHTML = renderHomeFeedHTML(key, App.me());
              bindContraCardMenus();
              startTavernTimers();
            }
          };
        });

        var composerInput = document.getElementById('homeComposerInput');
        var getComposerText = function(){ return (composerInput && composerInput.value || '').trim(); };
        document.getElementById('homeComposerSubmit')?.addEventListener('click', function(){
          openCreateActionModal(getComposerText());
        });
        composerInput?.addEventListener('keydown', function(e){
          if (e.key === 'Enter'){ e.preventDefault(); openCreateActionModal(getComposerText()); }
        });
        document.querySelectorAll('[data-composer-kind]').forEach(function(btn){
          btn.onclick = function(){
            var kind = btn.dataset.composerKind;
            var txt = getComposerText();
            if (!App.me()){ window.showRegister ? window.showRegister() : requireAuth(); return; }
            if (kind === 'tavern') openTavernCreateModal(txt);
            else if (kind === 'task') openTaskForm(txt);
            else if (kind === 'service'){
              if (App.me()?.role !== 'freelancer'){ toast('Услуги добавляют фрилансеры. Переключите роль в профиле.','error'); return; }
              openServiceForm(txt);
            }
          };
        });
        document.getElementById('railConnectsBtn')?.addEventListener('click', function(){
          if (!App.me()){ window.showRegister ? window.showRegister() : requireAuth(); return; }
          showQuestsModal();
        });
        document.getElementById('railQuestsBtn')?.addEventListener('click', function(){
          if (!App.me()){ window.showLogin ? window.showLogin() : requireAuth(); return; }
          showQuestsModal();
        });
        bindContraCardMenus();
        startTavernTimers();
      }
    } catch(_) {}
  }
  if (route === 'task'){
    $('#respondCta')?.addEventListener('click', function(){ requireAuth() && openRespondForm(param); });
    $('#deleteTask')?.addEventListener('click', async function(){
      if (!confirm('Удалить задание?')) return;
      if (await App.deleteTask(param)){ toast('Задание удалено','success'); navigate('/tavern'); render(); }
      else toast('Не удалось удалить','error');
    });
    $$('[data-msg-user]').forEach(function(b){ b.onclick = function(){ openChatWith(b.dataset.msgUser); }; });
  }
  if (route === 'services'){
    $('#btnNewService')?.addEventListener('click', function(){
      if (!requireAuth()) return;
      if (App.me()?.role !== 'freelancer'){ toast('Услуги добавляют фрилансеры. Переключите роль в профиле.','error'); return; }
      openServiceForm();
    });
    var svcFilterForm = $('#filterForm');
    if (svcFilterForm) svcFilterForm.addEventListener('submit', function(e){
      e.preventDefault();
      var fd = new FormData(e.target);
      var u = new URLSearchParams();
      for (var entry of fd.entries()){ if (entry[1]) u.set(entry[0], entry[1]); }
      navigate('/services' + (u.toString() ? '?' + u.toString() : ''));
    });
    $('#resetFilters')?.addEventListener('click', function(){ navigate('/services'); });
  }
  if (route === 'service'){
    $('#orderCta')?.addEventListener('click', function(){ requireAuth() && openOrderForm(param); });
    $('#deleteService')?.addEventListener('click', async function(){
      if (!confirm('Удалить услугу?')) return;
      if (await App.deleteService(param)){ toast('Услуга удалена','success'); navigate('/services'); render(); }
      else toast('Не удалось удалить','error');
    });
  }

  if (route === 'messages'){
    $('#reqLogin')?.addEventListener('click', function(){ showLogin(); });
    const me = App.me();
    const chats = me ? App.chatsFor(me.id) : [];
    const activeChatId = params.chat || (chats[0]?.id || null);
    if (activeChatId) App.markMessagesRead(activeChatId);

    ChatController.mount(activeChatId);
  }

  if (route === 'profile'){
    $('#editProfile')?.addEventListener('click', function(){ openEditProfile(); });
    $('#msgUser')?.addEventListener('click', function(){ openChatWith(param); });
    $('#uploadCover')?.addEventListener('click', function(){
      var input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*';
      input.onchange = async function(){
        var file = input.files[0];
        if (!file) return;
        try { await App.uploadCover(file); toast('Обложка обновлена', 'success'); render(); }
        catch(e){ toast('Ошибка загрузки обложки: ' + e.message, 'error'); }
      };
      input.click();
    });
    $('#addPortfolio')?.addEventListener('click', function(){ openPortfolioModal(); });
    $$('[data-portfolio]').forEach(function(el){ el.onclick = function(e){
      if (e.target.closest('[data-delete-portfolio]')) return;
      var pid = el.dataset.portfolio;
      var uid = el.dataset.portfolioUid;
      if (uid && pid) openPortfolioLightbox(uid, pid, 0);
    }; });
    $$('[data-delete-portfolio]').forEach(function(b){ b.onclick = async function(){
      var id = b.dataset.deletePortfolio;
      if (!confirm('Удалить работу из портфолио?')) return;
      try { await App.deletePortfolio(id); toast('Работа удалена', 'success'); render(); }
      catch(e){ toast('Не удалось удалить', 'error'); }
    }; });
  }
  if (route === 'me'){
    $('#editProfile')?.addEventListener('click', function(){ openEditProfile(); });
    $$('[data-tab]').forEach(function(b){ b.onclick = function(){ navigate('/me?tab=' + b.dataset.tab); }; });
    $('#btnNewService')?.addEventListener('click', function(){
      if (App.me().role !== 'freelancer'){ toast('Услуги добавляют фрилансеры. Переключите роль в профиле.','error'); return; }
      openServiceForm();
    });
    $('#btnNewTask')?.addEventListener('click', function(){ openTaskForm(); });
    $$('[data-status]').forEach(function(b){ b.onclick = async function(){
      var parts = b.dataset.status.split('|');
      if (await App.setOrderStatus(parts[0], parts[1])){ toast('Статус обновлён','success'); render(); }
    }; });
    $$('[data-accept]').forEach(function(b){ b.onclick = async function(){
      var id = b.dataset.accept; b.disabled = true;
      try { if (await App.acceptWork(id)){ toast('Заказ принят! Средства переведены исполнителю за вычетом комиссии ' + Math.round(PLATFORM_COMMISSION * 100) + '%.','success'); render(); } }
      catch(e){ toast('Ошибка: ' + e.message, 'error'); }
      finally { b.disabled = false; }
    }; });
    $$('[data-deliver]').forEach(function(b){ b.onclick = async function(){
      var id = b.dataset.deliver; b.disabled = true;
      try { if (await App.markOrderDone(id)) render(); }
      finally { b.disabled = false; }
    }; });
    $$('[data-review]').forEach(function(b){ b.onclick = function(){ var parts = b.dataset.review.split('|'); openReviewForm(parts[0], parts[1] || 'freelancer'); }; });
    $$('[data-msg-user]').forEach(function(b){ b.onclick = function(){ openChatWith(b.dataset.msgUser); }; });
    $$('[data-pay]').forEach(function(b){ b.onclick = function(){ openPaymentModal(b.dataset.pay); }; });
    $$('[data-dispute]').forEach(function(b){ b.onclick = function(){ openDisputeModal(b.dataset.dispute); }; });
    $$('[data-timer]').forEach(function(b){ b.onclick = async function(){
      var orderId = b.dataset.timer;
      var key = 'timer_' + orderId;
      var activeEntryId = localStorage.getItem(key);
      try {
        if (activeEntryId){ await App.stopTimer(activeEntryId); localStorage.removeItem(key); toast('Таймер остановлен','success'); }
        else { var entry = await App.startTimer(orderId); localStorage.setItem(key, entry.id); toast('Таймер запущен','success'); }
        render();
      } catch(e){ toast('Ошибка таймера','error'); }
    }; });
    $$('.notif-settings-block .notif-card,.notif-settings-block .notif-push-card').forEach(function(lbl){ lbl.onclick = function(e){ e.stopPropagation(); }; });
    $$('.notif-settings-block input[type=checkbox]').forEach(function(cb){ cb.onchange = async function(e){
      e.stopPropagation();
      var card = cb.closest('.notif-card,.notif-push-card');
      if (card){ card.classList.toggle('active', cb.checked); }
      if (cb.dataset.notif === 'push'){
        if (cb.checked){
          var ok = true;
          if (typeof subscribePush === 'function'){ ok = await subscribePush(); }
          else if (typeof App.subscribePush === 'function'){ ok = await App.subscribePush(); }
          else { console.log('Push-уведомления временно недоступны'); ok = false; }
          if (!ok){ cb.checked = false; if (card) card.classList.remove('active'); toast('Push-уведомления недоступны (нужен VAPID ключ)','error'); }
          else toast('Push-уведомления включены','success');
        } else {
          if (typeof unsubscribePush === 'function'){ await unsubscribePush(); }
          else if (typeof App.unsubscribePush === 'function'){ await App.unsubscribePush(); }
          else { console.log('Отписка от push временно недоступна'); }
          toast('Push-уведомления выключены','success');
        }
        return;
      }
      var me = App.me(); if (!me) return;
      var map = {orders:'order',responses:'proposal',messages:'message',reviews:'review',system:'system'};
      var type = map[cb.dataset.notif]; if (!type) return;
      var val = cb.checked;
      me.notifPrefs = me.notifPrefs || {};
      me.notifPrefs[type] = val;
      try {
        await sb.from('profiles').update({ notif_prefs: me.notifPrefs }).eq('id', me.id);
        toast('Настройка сохранена','success');
      } catch(e) {
        cb.checked = !val;
        if (card) card.classList.toggle('active', cb.checked);
        toast('Ошибка сохранения','error');
      }
    }; });
    (async function(){
      var els = $$('.time-tracking[data-order]');
      var orderIds = [...new Set(els.map(function(el){ return el.dataset.order; }))];
      await Promise.all(orderIds.map(async function(id){
        var total = await App.getTotalTime(id);
        var el = document.querySelector('.time-tracking[data-order="'+id+'"]');
        if (el){
          var mins = Math.floor(total / 60);
          var secs = total % 60;
          el.textContent = total > 0 ? '⏱ Затрачено: '+mins+' мин '+secs+' сек' : '';
        }
      }));
    })();
    if (params.tab === 'withdrawals' || params.tab === 'transactions'){
      (async function(){
        var root = $('#myTransactions');
        if (!root) return;
        try {
          var wds = await App.getMyWithdrawals();
          var dps = await App.getMyDeposits();

          function txStatusBadge(status, type){
            var map = {
              pending:   { bg:'rgba(245,158,11,.14)', fg:'#D97706', label:'Ожидает' },
              paid:      { bg:'var(--green-l)', fg:'var(--green)', label:'Зачислено' },
              completed: { bg:'var(--green-l)', fg:'var(--green)', label:'Выплачен' },
              rejected:  { bg:'rgba(239,68,68,.14)', fg:'#EF4444', label:'Отклонён' },
              failed:    { bg:'rgba(239,68,68,.14)', fg:'#EF4444', label:'Ошибка' },
              expired:   { bg:'var(--t-surface-2)', fg:'var(--t-muted)', label:'Истёк' },
            };
            var m = map[status||'pending']||{ bg:'var(--t-surface-2)', fg:'var(--t-text)', label:status };
            return '<span class="status-badge" style="background:'+m.bg+';color:'+m.fg+';padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600;white-space:nowrap">'+m.label+'</span>';
          }

          var allTx = [];
          wds.forEach(function(w){ allTx.push({ type:'withdraw', amount:-w.amount, status:w.status, createdAt:w.createdAt, walletAddress:w.walletAddress, id:w.id }); });
          dps.forEach(function(d){ allTx.push({ type:'deposit', amount:d.amount, status:d.status, createdAt:d.createdAt, id:d.id }); });
          allTx.sort(function(a,b){ return b.createdAt - a.createdAt; });

          var pendingTx = allTx.filter(function(t){ return t.status === 'pending'; });
          var html = '';

          if (pendingTx.length){
            html += '<div class="card" style="border-left:3px solid #D97706;background:rgba(245,158,11,.08);margin-bottom:16px">'+
              '<h3 style="margin:0 0 10px;font-size:14px;font-weight:600;color:#D97706">📌 Активные заявки ('+pendingTx.length+')</h3>';
            pendingTx.forEach(function(t){
              var icon = t.type === 'deposit' ? '↓' : '↑';
              var sign = t.amount > 0 ? '+'+fmtMoney(t.amount) : fmtMoney(Math.abs(t.amount));
              html += '<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--t-line);font-size:13px">'+
                '<span>'+icon+' '+sign+'</span><span>'+fmtDateTime(t.createdAt)+'</span><span>'+txStatusBadge(t.status)+'</span></div>';
            });
            html += '</div>';
          }

          html += '<div class="row" style="margin-bottom:12px;gap:6px" id="txFilters">'+
            '<button type="button" class="chip active" data-tx-filter="all">Все</button>'+
            '<button type="button" class="chip" data-tx-filter="deposit">Пополнения</button>'+
            '<button type="button" class="chip" data-tx-filter="withdraw">Выводы</button>'+
          '</div>';

          if (!allTx.length){
            html += emptyState('Здесь появится история пополнений и выводов');
          } else {
            html += '<div id="txList">'+allTx.map(function(t){
              var icon = t.type === 'deposit' ? '↓' : '↑';
              var color = t.type === 'deposit' ? 'var(--green)' : 'var(--t-muted)';
              var sign = t.amount > 0 ? '+'+fmtMoney(t.amount) : fmtMoney(Math.abs(t.amount));
              var extra = t.walletAddress ? '<span class="muted small" style="margin-left:8px">'+esc(t.walletAddress.slice(0,10))+'…</span>' : '';
              return '<div class="list-card tx-item" data-tx-type="'+t.type+'">'+
                '<div class="body"><div class="row" style="justify-content:space-between">'+
                '<div><strong style="color:'+color+'">'+icon+' '+sign+'</strong>'+extra+'</div>'+
                txStatusBadge(t.status)+'</div>'+
                '<div class="meta" style="margin-top:4px"><span>'+fmtDateTime(t.createdAt)+'</span></div></div></div>';
            }).join('')+'</div>';
          }

          root.innerHTML = html;

          // Filter chips
          $$('#txFilters [data-tx-filter]').forEach(function(btn){
            btn.onclick = function(){
              $$('#txFilters [data-tx-filter]').forEach(function(b){ b.classList.remove('active'); });
              btn.classList.add('active');
              var filter = btn.dataset.txFilter;
              $$('#txList .tx-item').forEach(function(el){
                if (filter === 'all'){ el.style.display = ''; return; }
                el.style.display = el.dataset.txType === filter ? '' : 'none';
              });
            };
          });
        } catch(e){ root.innerHTML = emptyState('Ошибка загрузки: ' + esc(e.message)); }
      })();
    }
  }

  if (route === 'mytasks'){
    $('#ctaLoginMy')?.addEventListener('click', function(){ showLogin(); });
    $('#btnNewTask')?.addEventListener('click', function(){ requireAuth() && openTaskForm(); });
    $('#btnNewTaskEmpty')?.addEventListener('click', function(){ requireAuth() && openTaskForm(); });
    $$('[data-delete-task]').forEach(function(b){ b.onclick = async function(){
      var id = b.dataset.deleteTask;
      if (!confirm('Удалить задание?')) return;
      if (await App.deleteTask(id)){ toast('Задание удалено','success'); render(); }
      else toast('Не удалось удалить','error');
    }; });
  }
  if (route === 'offer'){
    $('#offerLogin')?.addEventListener('click', function(){ showLogin(); });
    $('#offerRegister')?.addEventListener('click', function(){ showRegister(); });
    bindOfferForm(param);
  }
  var gs = $('#globalSearch');
  if (gs){
    gs.value = route === 'services' ? (params.q || '') : '';
    var submitSearch = function(){
      var q = gs.value.trim();
      var target = (route==='services') ? 'services' : 'tavern';
      navigate('/' + target + (q ? '?q=' + encodeURIComponent(q) : ''));
    };
    gs.onkeydown = function(e){ if (e.key === 'Enter'){ e.preventDefault(); submitSearch(); } };
    var sbtn = document.querySelector('.search .btn');
    if (sbtn) sbtn.onclick = function(e){ e.preventDefault(); submitSearch(); };
  }
  if (route === 'admin' || route === 'admin-jobs' || route === 'admin-services' || route === 'admin-users'){
    $('#adminCreateOrderBtn')?.addEventListener('click', function(){ openAdminCreateOrderModal(); });
    $$('[data-moderate-job]').forEach(function(b){ b.onclick = async function(){
      var parts = b.dataset.moderateJob.split('|');
      try { await App.moderateJob(parts[0], parts[1]); toast('Статус задания обновлён','success'); render(); }
      catch(e){ toast(e.message,'error'); }
    }; });
    $$('[data-moderate-service]').forEach(function(b){ b.onclick = async function(){
      var parts = b.dataset.moderateService.split('|');
      try { await App.moderateService(parts[0], parts[1]); toast('Статус услуги обновлён','success'); render(); }
      catch(e){ toast(e.message,'error'); }
    }; });
    document.getElementById('adminUsersWrap')?.addEventListener('click', async function(e){
      var btn = e.target.closest('.admin-action-btn');
      if (!btn) return;
      if (btn.dataset.ban !== undefined){
        if (!confirm('Заблокировать пользователя?')) return;
        try { await App.banUser(btn.dataset.ban); toast('Пользователь заблокирован','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.unban !== undefined){
        if (!confirm('Разблокировать пользователя?')) return;
        try { await App.unbanUser(btn.dataset.unban); toast('Пользователь разблокирован','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.setrole !== undefined){
        var parts = btn.dataset.setrole.split('|');
        if (!confirm('Сменить роль пользователю на «'+(parts[1]==='freelancer'?'Фрилансер':'Заказчик')+'»?')) return;
        try { await App.setUserRole(parts[0], parts[1]); toast('Роль изменена','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.makeadmin !== undefined){
        if (!confirm('Назначить пользователя администратором?')) return;
        try { await App.setUserAdmin(btn.dataset.makeadmin, true); toast('Администратор назначен','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.removeadmin !== undefined){
        if (!confirm('Снять права администратора?')) return;
        try { await App.setUserAdmin(btn.dataset.removeadmin, false); toast('Администратор снят','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.resetbalance !== undefined){
        var uid = btn.dataset.resetbalance;
        var u = App.state.users.find(function(x){ return String(x.id) === String(uid); });
        if (!confirm('Вы уверены, что хотите обнулить баланс пользователя «'+(u?esc(u.name):'')+'»?')) return;
        try { await App.resetUserBalance(uid); toast('Баланс обнулён','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      }
    });
  }

  if (route === 'admin-complaints'){
    (async function(){
      var root = document.getElementById('adminComplaintsList');
      if (!root) return;
      try {
        var complaints = await App.getComplaints();
        root.innerHTML = complaints.length ? complaints.map(function(c){
          var u = App.user(c.complainantId);
          var targetLabel = c.targetType === 'job' ? 'Задание' : c.targetType === 'service' ? 'Услуга' : 'Пользователь';
          var targetLink = c.targetType === 'job' ? '#task/'+c.targetId : c.targetType === 'service' ? '#service/'+c.targetId : '#profile/'+c.targetId;
          return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
            '<div style="flex:1"><div style="font-weight:600">Жалоба на '+targetLabel.toLowerCase()+'</div>'+
            '<div class="small muted">От: '+esc(u?u.name:'—')+' · '+fmtDateTime(c.createdAt)+'</div>'+
            '<div style="margin:4px 0">'+esc(c.reason)+'</div>'+
            '<div><span class="chip">'+(c.status==='pending'?'Открыта':c.status==='resolved'?'Решена':'Отклонена')+'</span></div></div>'+
            '<div class="row" style="gap:6px;flex-wrap:wrap">'+
            (c.status === 'pending' ? '<button class="btn-primary btn-sm" data-resolve-complaint="'+c.id+'|resolved">Решить</button><button class="btn-outline btn-sm" data-resolve-complaint="'+c.id+'|dismissed">Отклонить</button>' : '')+
            '<a class="btn-ghost btn-sm" href="'+targetLink+'" data-link>Перейти</a></div></div></div>';
        }).join('') : emptyState('Жалоб нет');
        $$('[data-resolve-complaint]').forEach(function(b){ b.onclick = async function(){
          var parts = b.dataset.resolveComplaint.split('|');
          try { await App.resolveComplaint(parts[0], parts[1]); toast('Статус обновлён','success'); render(); }
          catch(e){ toast(e.message,'error'); }
        }; });
        $$('[data-resolve-dispute]').forEach(function(b){ b.onclick = async function(){
          var disputeId = b.dataset.resolveDispute;
          var cs = document.getElementById('cs_'+disputeId);
          var fs = document.getElementById('fs_'+disputeId);
          var clientShare = cs ? Number(cs.value) : 0;
          var freelancerShare = fs ? Number(fs.value) : 0;
          if (clientShare + freelancerShare <= 0){ toast('Укажите суммы распределения','error'); return; }
          if (!confirm('Распределить эскроу: заказчику '+fmtMoney(clientShare)+', исполнителю '+fmtMoney(freelancerShare)+'?')) return;
          b.disabled = true; b.textContent = 'Разрешаем…';
          try {
            await App.resolveDispute(disputeId, clientShare, freelancerShare);
            toast('Спор разрешён! Средства распределены.','success');
            render();
          } catch(e){ toast('Ошибка: '+e.message,'error'); b.disabled = false; b.textContent = '⚖ Разрешить спор'; }
        }; });
      } catch(e){ root.innerHTML = emptyState('Ошибка загрузки: ' + esc(e.message)); }
    })();
  }
  if (route === 'admin-withdrawals'){
    (async function(){
      var root = document.getElementById('adminWithdrawalsList');
      if (!root) return;
      try {
        var withdrawals = await App.getWithdrawals();
        root.innerHTML = withdrawals.length ? withdrawals.map(function(w){
          var u = App.user(w.userId);
          return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
            '<div style="flex:1"><div style="font-weight:600">'+fmtMoney(w.amount)+'</div>'+
            '<div class="small muted">'+esc(u?u.name:'—')+' · '+fmtDateTime(w.createdAt)+'</div>'+
            '<div class="small">Кошелёк: '+esc(w.walletAddress)+'</div>'+
            '<div><span class="chip" style="background:'+(w.status==='pending'?'rgba(245,158,11,.14);color:#D97706':w.status==='completed'?'var(--green-l);color:var(--green)':'rgba(239,68,68,.14);color:#EF4444')+'">'+(w.status==='pending'?'Ожидает':w.status==='completed'?'Выплачен':'Отклонён')+'</span></div></div>'+
            '<div class="row" style="gap:6px;flex-wrap:wrap">'+
            (w.status === 'pending' ? '<button class="btn-primary btn-sm" data-approve-wd="'+w.id+'">Подтвердить выплату</button><button class="btn-outline btn-sm" data-reject-wd="'+w.id+'">Отклонить</button>' : '')+
            '</div></div></div>';
        }).join('') : emptyState('Нет запросов на вывод');
        $$('[data-approve-wd]').forEach(function(b){ b.onclick = async function(){
          if (!confirm('Подтвердить выплату?')) return;
          try { await App.approveWithdrawal(b.dataset.approveWd); toast('Выплата подтверждена','success'); render(); }
          catch(e){ toast(e.message,'error'); }
        }; });
        $$('[data-reject-wd]').forEach(function(b){ b.onclick = async function(){
          if (!confirm('Отклонить запрос? Средства вернутся на баланс.')) return;
          try { await App.rejectWithdrawal(b.dataset.rejectWd); toast('Запрос отклонён','success'); render(); }
          catch(e){ toast(e.message,'error'); }
        }; });
      } catch(e){ root.innerHTML = emptyState('Ошибка загрузки: ' + esc(e.message)); }
    })();
  }
  if (route === 'tavern'){
    startTavernTimers();
    if (params.view === 'project' && params.project){
      App.loadTavernProposals(params.project);
      if (!App.tavernProject(params.project)) loadTavernProjectDetailAsync(params.project);
    }
    $('#tavernFilterForm')?.addEventListener('submit', function(e){
      e.preventDefault();
      var fd = new FormData(e.target);
      var u = new URLSearchParams();
      for (var entry of fd.entries()){ if (entry[1]) u.set(entry[0], entry[1]); }
      navigate('/tavern' + (u.toString() ? '?' + u.toString() : ''));
    });
    $('#tavernFilterForm input[name="show"]')?.addEventListener('change', function(e){
      e.target.form?.requestSubmit();
    });
    $('#tavernResetFilter')?.addEventListener('click', function(){ navigate('/tavern'); });
    $$('[data-respond]').forEach(function(b){ b.onclick = function(e){
      e.stopPropagation();
      if (!requireAuth()) return;
      var pid = b.dataset.respond;
      var me = App.me();
      if (me && (App._tavernProposals||[]).some(function(p){ return String(p.projectId) === String(pid) && String(p.freelancerId) === String(me.id); })){
        toast('Вы уже откликнулись на этот проект','error'); return;
      }
      openTavernRespondModal(pid);
    }; });
    $$('[data-close-project]').forEach(function(b){ b.onclick = async function(e){
      e.stopPropagation();
      var id = b.dataset.closeProject;
      if (!confirm('Закрыть проект? Отклики больше не принимаются.')) return;
      if (await App.closeTavernProject(id)){ toast('Проект закрыт','success'); render(); }
    }; });
    $$('[data-menu-btn]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var id = btn.dataset.menuBtn;
        $$('.contra-dropdown.open').forEach(function(m){ if (m.dataset.menu !== id) m.classList.remove('open'); });
        document.querySelector('[data-menu="'+id+'"]')?.classList.toggle('open');
      });
    });
    if (!window._contraMenuBound) {
      window._contraMenuBound = true;
      document.addEventListener('click', function(e){
        if (!e.target.closest('.contra-card-menu')) {
          $$('.contra-dropdown.open').forEach(function(m){ m.classList.remove('open'); });
        }
      });
    }
    $$('[data-report]').forEach(function(btn){
      btn.addEventListener('click', async function(e){
        e.stopPropagation();
        var pid = btn.dataset.report;
        var reason = prompt('Укажите причину жалобы:');
        if (!reason || !reason.trim()) return;
        try {
          await App.fileComplaint('tavern_project', pid, reason.trim());
          toast('Жалоба отправлена', 'success');
        } catch(err) {
          toast('Ошибка: ' + esc(err.message), 'error');
        }
      });
    });
    var shareBtn = document.getElementById('shareProjectBtn');
    if (shareBtn){
      shareBtn.addEventListener('click', function(){
        var url = window.location.href;
        var orig = shareBtn.innerHTML;
        navigator.clipboard.writeText(url).then(function(){
          shareBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Скопировано';
          shareBtn.classList.add('btn-share-success');
          toast('Ссылка на проект скопирована','success');
          setTimeout(function(){
            shareBtn.innerHTML = orig;
            shareBtn.classList.remove('btn-share-success');
          }, 2000);
        });
      });
    }
  }
}

function openTavernRespondModal(projectId){
  var p = App.tavernProject(projectId);
  if (!p) return;
  var connectsLeft = App.me() ? (App.me().connectsRemaining ?? 50) : 0;
  openModal('<div class="tavern-respond-modal"><button class="close" data-close>&times;</button><h2>Откликнуться на проект</h2>'+
    '<p class="sub">'+esc(p.title)+' · бюджет '+fmtMoney(p.budget)+'</p>'+
    '<p class="small muted">Спишется 1 коннект. У вас осталось: <strong>'+connectsLeft+'</strong></p>'+
    '<form id="tavernRespForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Сопроводительное письмо</label>'+
    '<textarea name="coverLetter" required minlength="10" placeholder="Расскажите, почему именно вы справитесь с этим проектом..."></textarea></div>'+
    '<div class="form-row"><label>Ваша цена (₽)</label><input class="input" name="price" type="number" min="0" required placeholder="Например: 1500"></div>'+
    '<div class="form-row" style="text-align:right"><button class="btn-primary" type="submit">Откликнуться</button></div></form></div>');
  var form = $('#tavernRespForm');
  if (form){
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      var fd = new FormData(form);
      var data = { coverLetter: (fd.get('coverLetter')||'').toString().trim(), price: Number(fd.get('price')||0) };
      var errs = validateForm({ coverLetter: { required:true, label:'Письмо', minLen:10 }, price: { required:true, label:'Цена', fieldType:'money', minVal:1 } }, data);
      if (errs){ applyFieldErrors(form, errs); return; }
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'Отправка...';
      var result = await App.respondTavern(projectId, data.coverLetter, data.price);
      btn.disabled = false; btn.textContent = 'Откликнуться';
      if (result.error){ toast(result.error, 'error'); return; }
      toast('Вы откликнулись на проект','success'); closeModal(); render();
    });
  }
}
export function openTavernCreateModal(prefillTitle){
  openModal('<div class="tavern-create-modal"><button class="close" data-close aria-label="Закрыть">&times;</button><h2>Создать проект</h2>'+
    '<p class="sub">Опишите задачу — фрилансеры Таверны откликнутся с предложениями.</p>'+
    '<form id="tavernCreateForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>Название</label><input class="input" name="title" required value="'+esc(prefillTitle||'')+'" placeholder="Краткое название проекта"></div>'+
    '<div class="form-row"><label>Описание</label><textarea class="textarea" name="description" required minlength="20" placeholder="Подробно опишите задачу, требования и условия..."></textarea></div>'+
    '<div class="form-row"><label>Категория</label><select class="select" name="category" required><option value="">Выберите категорию</option>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+'</select></div>'+
    '<div class="form-row"><label>Бюджет (₽)</label><input class="input" name="budget" type="number" min="0" placeholder="Например: 5000"></div>'+
    '<div class="form-row" style="text-align:right"><button class="btn-primary btn-block btn-lg" type="submit">Опубликовать</button></div></form></div>');
  var form = $('#tavernCreateForm');
  if (form){
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      var fd = new FormData(form);
      var data = { title: (fd.get('title')||'').toString().trim(), description: (fd.get('description')||'').toString().trim(), category: fd.get('category')||'', budget: Number(fd.get('budget')||0) };
      var errs = validateForm({ title: { required:true, label:'Название', minLen:5 }, description: { required:true, label:'Описание', minLen:20 }, budget: { required:true, label:'Бюджет', fieldType:'money', minVal:1 } }, data);
      if (errs){ applyFieldErrors(form, errs); return; }
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'Публикация...';
      try {
        var result = await App.createTavernProject({ title: data.title, description: data.description, category: data.category, budget: data.budget });
        btn.disabled = false; btn.textContent = 'Опубликовать';
        toast('Проект опубликован','success'); closeModal(); navigate('/tavern?view=project&project=' + result.id); render();
      } catch(err){ btn.disabled = false; btn.textContent = 'Опубликовать'; toast('Ошибка: ' + (err.message||'Не удалось создать проект'),'error'); }
    });
  }
}

function bindContraCardMenus(){
  $$('[data-menu-btn]').forEach(function(btn){
    btn.onclick = function(e){
      e.stopPropagation();
      var id = btn.dataset.menuBtn;
      $$('.contra-dropdown.open').forEach(function(m){ if (m.dataset.menu !== id) m.classList.remove('open'); });
      document.querySelector('[data-menu="'+id+'"]')?.classList.toggle('open');
    };
  });
  if (!window._contraMenuBound){
    window._contraMenuBound = true;
    document.addEventListener('click', function(e){
      if (!e.target.closest('.contra-card-menu')){
        $$('.contra-dropdown.open').forEach(function(m){ m.classList.remove('open'); });
      }
    });
  }
  $$('[data-report]').forEach(function(btn){
    btn.onclick = async function(e){
      e.stopPropagation();
      var pid = btn.dataset.report;
      var reason = prompt('Укажите причину жалобы:');
      if (!reason || !reason.trim()) return;
      try {
        await App.fileComplaint('tavern_project', pid, reason.trim());
        toast('Жалоба отправлена', 'success');
      } catch(err) {
        toast('Ошибка: ' + esc(err.message), 'error');
      }
    };
  });
}
