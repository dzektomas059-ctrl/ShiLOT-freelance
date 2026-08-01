import { sb, SUPABASE_URL, REF_CONFIG, PLATFORM_COMMISSION } from './config.min.js?v=32'
import { $, $$, esc, fmtMoney, fmtDate, fmtDateTime, safeUrl, initials, colorFor, uid, plural, reviewsWord, ordersWord, debounce, shuffle, formatCountdown, getPluralForm, fmtAmount, toast, CATS, catName, CATEGORY_MAPPER, fallbackCounts, stripTagsToText, sanitiseRichText, notFound, emptyState, stars, skeletonCards, DEADLINE_OPTIONS, fmtBytes } from './utils.min.js?v=32'
import { App, fromProfile, fromJob, fromService, fromApplication, fromOrder, fromChat, fromMessage, fromReview, fromProposal, fromPortfolio, fromBookmark, fromComplaint, fromWithdrawal, fromTavernProject, fromTavernProposal, upsertById, removeById, ensureBucket, checkConnects, spendConnect, renderCountersUI, applyFallbackCounters, updateCategoryCounters, incrementQuestProgress, getQuests, showQuestsModal, showQuestsModal_impl, validateForm, applyFieldErrors, changeUserStatus, compressAndConvertImage, showCustomNotification, toggleVoiceRecord } from './api.min.js?v=32'
import { clearErrors, setErr } from './auth.min.js?v=32'
import { ChatController } from './chat-controller.min.js?v=32'

/* ---------- core UI ---------- */
export function aviStyle(user, size){
  if (!user) return '';
  const base = 'background-size:cover;background-position:center;';
  if (user.avatar) return base + "background-image:url('" + esc(user.avatar) + "');";
  return base + 'background-color:' + colorFor(user.id||user.name) + ';';
}
export function aviHTML(user, cls){
  if (cls === undefined) cls = '';
  if (!user) return '<span class="avi-wrap ' + cls + '"><div class="avi ' + cls + '">?</div></span>';
  const online = App.isOnline(user) ? 'online' : '';
  const inner = user.avatar
    ? '<img src="' + esc(user.avatar) + '" alt="' + esc(user.name) + '" loading="lazy" decoding="async" width="40" height="40" style="object-fit:cover">'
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
  if (typeof startIndex !== 'number' || startIndex < 0 || startIndex >= images.length) startIndex = 0;
  var root = $('#lightboxRoot');
  root.innerHTML = '<div class="lightbox-bg" role="dialog" aria-modal="true" aria-label="' + esc(meta?.title || 'РџСЂРѕСЃРјРѕС‚СЂ РёР·РѕР±СЂР°Р¶РµРЅРёСЏ') + '">' +
    '<button class="lightbox-close" data-lb="close" aria-label="Р—Р°РєСЂС‹С‚СЊ">Г—</button>' +
    (images.length > 1 ? '<span class="lightbox-counter" data-lb="counter">' + (startIndex+1) + ' / ' + images.length + '</span>' : '') +
    '<div class="lightbox-stage">' +
    '<button class="lightbox-nav prev" data-lb="prev" aria-label="РџСЂРµРґС‹РґСѓС‰РµРµ"' + (images.length<2?' disabled':'') + '>вЂ№</button>' +
    '<img class="lightbox-img" data-lb="img" src="' + esc(images[startIndex]) + '" alt="' + esc(meta?.title || '') + '">' +
    '<button class="lightbox-nav next" data-lb="next" aria-label="РЎР»РµРґСѓСЋС‰РµРµ"' + (images.length<2?' disabled':'') + '>вЂє</button>' +
    '</div>' +
    '<div class="lightbox-meta">' +
    (meta?.title ? '<h3 class="lb-title">' + esc(meta.title) + '</h3>' : '') +
    (meta?.description ? '<p class="lb-desc">' + esc(meta.description) + '</p>' : '') +
    (meta?.projectUrl ? '<p style="margin-top:8px"><a href="' + esc(meta.projectUrl) + '" target="_blank" rel="noopener" style="color:#1DBF73">рџ”— РћС‚РєСЂС‹С‚СЊ РїСЂРѕРµРєС‚</a></p>' : '') +
    (images.length > 1 ? '<div class="lightbox-thumbs">' + images.map(function(u, i) { return '<img src="' + esc(u) + '" data-lb-thumb="' + i + '" class="' + (i===startIndex?'active':'') + '" loading="lazy" alt="Р¤РѕС‚Рѕ '+(i+1)+'">'; }).join('') + '</div>' : '') +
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
        toast('РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ РёР·РѕР±СЂР°Р¶РµРЅРёРµ','error');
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
export function openPortfolioLightbox(userId, portfolioId, startIndex){
  var me = App.me();
  var isOwn = me && me.id === userId;
  var items = App.portfolioFor(userId);
  if (!items.length){ toast('РџРѕСЂС‚С„РѕР»РёРѕ РїСѓСЃС‚Рѕ','info'); return; }
  var startIdx = Math.max(0, items.findIndex(function(x) { return x.id === portfolioId; }));
  var images = items.flatMap(function(p) { return p.imageUrls || (p.imageUrl ? [p.imageUrl] : []); });
  if (!images.length){ toast('Р’ РїРѕСЂС‚С„РѕР»РёРѕ РЅРµС‚ РёР·РѕР±СЂР°Р¶РµРЅРёР№','info'); return; }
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
export function viewHome(){
  var me = App.me();
  var tasks = App.tavernProjects().slice(0, 4);
  var services = App.state.services.filter(function(s){ return s.moderationStatus === 'approved'; }).slice(0,3);
  var stats = {
    users: App.state.users.length,
    tasks: App.state.tasks.length,
    services: App.state.services.length,
    orders: App.state.orders.length,
    freelancers: App.state.users.filter(function(u){ return u.role === 'freelancer' }).length,
    completed: App.state.orders.filter(function(o){ return o.status === 'completed' }).length,
  };
  var isGuest = !me;
  var connectsPct = me ? Math.round((me.connectsRemaining??50)/50*100) : 0;
  var landing = '<div class="landing">'
    + '<section class="landing-section landing-hero">'
    + '<div class="parallax-bg"></div>'
    + '<div class="particles">' + Array.from({length:20},function(_,i){return '<div class="particle" style="left:'+(Math.random()*100)+'%;top:'+(Math.random()*100)+'%;animation-delay:'+(Math.random()*8)+'s"></div>';}).join('') + '</div>'
    + '<div class="container landing-hero-content">'
    + '<h1 class="hero-title">Р¤СЂРёР»Р°РЅСЃ, РІ РєРѕС‚РѕСЂРѕРј РІСЃС‘<br><span style="color:var(--green)">РЅР° СЃРІРѕРёС… РјРµСЃС‚Р°С…</span></h1>'
    + '<p class="hero-sub">ShiLOT вЂ” Р±РёСЂР¶Р° Р·Р°РєР°Р·РѕРІ Рё РјР°РіР°Р·РёРЅ СѓСЃР»СѓРі РІ РѕРґРЅРѕРј РѕРєРЅРµ. Р—Р°РєР°Р·С‡РёРєРё РїРѕР»СѓС‡Р°СЋС‚ РёСЃРїРѕР»РЅРёС‚РµР»РµР№ Р·Р° РїР°СЂСѓ РєР»РёРєРѕРІ, С„СЂРёР»Р°РЅСЃРµСЂС‹ вЂ” СЃС‚Р°Р±РёР»СЊРЅС‹Р№ РїРѕС‚РѕРє Р·Р°РєР°Р·РѕРІ Рё РїРѕРЅСЏС‚РЅС‹Рµ РїСЂР°РІРёР»Р°.</p>'
    + '<div class="cta-group hero-cta">'
    + '<a class="btn-primary btn-lg" href="/tavern" data-link>РќР°Р№С‚Рё Р·Р°РґР°РЅРёРµ</a>'
    + '<a class="btn-outline btn-lg" href="/services" data-link>РџРѕСЃРјРѕС‚СЂРµС‚СЊ СѓСЃР»СѓРіРё</a>'
    + '</div></div></section>'
    + '<section class="landing-section landing-stats"><div class="container"><div class="stats-grid">'
    + '<div class="premium-card stat-mega reveal"><span class="counter-val" data-target="'+stats.users+'">0</span><span class="stat-label">РџРѕР»СЊР·РѕРІР°С‚РµР»РµР№</span></div>'
    + '<div class="premium-card stat-mega reveal"><span class="counter-val" data-target="'+stats.freelancers+'">0</span><span class="stat-label">Р¤СЂРёР»Р°РЅСЃРµСЂРѕРІ</span></div>'
    + '<div class="premium-card stat-mega reveal"><span class="counter-val" data-target="'+stats.tasks+'">0</span><span class="stat-label">РђРєС‚РёРІРЅС‹С… Р·Р°РґР°РЅРёР№</span></div>'
    + '<div class="premium-card stat-mega reveal"><span class="counter-val" data-target="'+stats.services+'">0</span><span class="stat-label">РЈСЃР»СѓРі РЅР° РІРёС‚СЂРёРЅРµ</span></div>'
    + '<div class="premium-card stat-mega reveal"><span class="counter-val" data-target="'+stats.orders+'">0</span><span class="stat-label">РЎРґРµР»РѕРє РїСЂРѕРІРµРґРµРЅРѕ</span></div>'
    + '<div class="premium-card stat-mega reveal"><span class="counter-val" data-target="'+stats.completed+'">0</span><span class="stat-label">Р—Р°РІРµСЂС€РµРЅРѕ РїСЂРѕРµРєС‚РѕРІ</span></div>'
    + '</div></div></section>'
    + '<section class="landing-section"><div class="container"><h2 class="reveal" style="text-align:center;font-size:28px;margin:0 0 40px">РљР°Рє СЌС‚Рѕ СЂР°Р±РѕС‚Р°РµС‚</h2>'
    + '<div class="hiw-grid">'
    + ['Р РµРіРёСЃС‚СЂРёСЂСѓРµС€СЊСЃСЏ Р·Р° 30 СЃРµРєСѓРЅРґ','РќР°С…РѕРґРёС€СЊ Р·Р°РґР°РЅРёРµ РёР»Рё СѓСЃР»СѓРіСѓ','Р”РѕРіРѕРІР°СЂРёРІР°РµС€СЊСЃСЏ РІ С‡Р°С‚Рµ','РџРѕР»СѓС‡Р°РµС€СЊ РѕРїР»Р°С‚Сѓ','РћСЃС‚Р°РІР»СЏРµС€СЊ РѕС‚Р·С‹РІ','Р Р°Р·РІРёРІР°РµС€СЊ РїРѕСЂС‚С„РѕР»РёРѕ'].map(function(txt,i){return '<div class="premium-card hiw-card reveal"><div class="hiw-num">'+(i+1)+'</div><h3>'+txt+'</h3><p>РџСЂРѕСЃС‚Р°СЏ СЃРёСЃС‚РµРјР° Р±РµР· Р»РёС€РЅРёС… С€Р°РіРѕРІ</p></div>';}).join('')
    + '</div></div></section>'
    + '<section class="landing-section"><div class="container"><div class="tavern-demo reveal">'
    + '<div class="tavern-demo-inner"><div>'
    + '<h2 style="font-size:24px;margin:0 0 12px">вљЎ РўР°РІРµСЂРЅР° РїСЂРѕРµРєС‚РѕРІ</h2>'
    + '<p style="opacity:.7;line-height:1.6">РџСЂРѕРґРІРёРЅСѓС‚Р°СЏ Р±РёСЂР¶Р° СЃ РєРѕРЅРЅРµРєС‚Р°РјРё. РљР°Р¶РґС‹Р№ С„СЂРёР»Р°РЅСЃРµСЂ РїРѕР»СѓС‡Р°РµС‚ <strong>50 РєРѕРЅРЅРµРєС‚РѕРІ</strong> РІ РјРµСЃСЏС† РЅР° РѕС‚РєР»РёРєРё. РўСЂР°С‚СЊ РёС… СЃ СѓРјРѕРј!</p>'
    + (me ? '<a class="btn-primary" href="/tavern" data-link style="margin-top:8px">РџРµСЂРµР№С‚Рё РІ РўР°РІРµСЂРЅСѓ</a>' : '<button class="btn-outline" onclick="showRegister()" style="margin-top:8px">РџСЂРёСЃРѕРµРґРёРЅРёС‚СЊСЃСЏ</button>')
    + '</div><div class="connects-scale reveal fade-right">'
    + '<span class="cs-label">РўРІРѕРё РєРѕРЅРЅРµРєС‚С‹</span>'
    + '<div class="cs-bar"><div class="cs-fill" style="width:'+connectsPct+'%"></div></div>'
    + '<span class="cs-count">'+ (me ? (me.connectsRemaining??50) : 50) +' / 50</span>'
    + '</div></div></div></div></section>'
    + '<section class="categories-section reveal"><h2 class="section-title">РљР°С‚РµРіРѕСЂРёРё СѓСЃР»СѓРі</h2><div class="categories-grid">'
    + [
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5"/>', name:'РљРѕРґ Рё РЎРєСЂРёРїС‚С‹', count:'12 Р°РєС‚РёРІРЅС‹С… Р·Р°РґР°С‡'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M9.53 16.122l9.37-9.37a2.25 2.25 0 113.182 3.182l-9.37 9.37a4.5 4.5 0 01-1.63 1.03l-2.9 1a.75.75 0 01-.94-.94l1-2.9a4.5 4.5 0 011.03-1.63zm0 0L6.75 12"/>', name:'Р”РёР·Р°Р№РЅ Рё РђСЂС‚', count:'18 РїСЂРµРґР»РѕР¶РµРЅРёР№'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"/>', name:'РўРµРєСЃС‚С‹ Рё Р›РѕРєР°Р»РёР·Р°С†РёСЏ', count:'8 Р·Р°РєР°Р·РѕРІ'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941"/>', name:'РџСЂРѕРґРІРёР¶РµРЅРёРµ Рё РўСЂР°С„РёРє', count:'15 СѓСЃР»СѓРі'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72V10.5z"/>', name:'РЎР°СѓРЅРґ Рё Р’РёРґРµРѕРјРѕРЅС‚Р°Р¶', count:'9 РёСЃРїРѕР»РЅРёС‚РµР»РµР№'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"/>', name:'РР Рё РќРµР№СЂРѕСЃРµС‚Рё', count:'6 РїСЂРѕРµРєС‚РѕРІ'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z"/>', name:'Р‘СѓСЃС‚ Рё РЈСЃР»СѓРіРё', count:'4 Р°РєС‚РёРІРЅС‹С… Р·Р°РґР°С‡Рё'},
      {svg:'<path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"/>', name:'Р“РµР№РјРёРЅРі Рё Dota 2', count:'РџРѕСЃРјРѕС‚СЂРµС‚СЊ РІСЃРµ'},
    ].map(function(c) { return '<a class="category-card premium-card reveal" data-category="'+c.name+'" href="/tavern?cat='+({
      'РљРѕРґ Рё РЎРєСЂРёРїС‚С‹':'dev','Р”РёР·Р°Р№РЅ Рё РђСЂС‚':'design','РўРµРєСЃС‚С‹ Рё Р›РѕРєР°Р»РёР·Р°С†РёСЏ':'text','РџСЂРѕРґРІРёР¶РµРЅРёРµ Рё РўСЂР°С„РёРє':'traffic','РЎР°СѓРЅРґ Рё Р’РёРґРµРѕРјРѕРЅС‚Р°Р¶':'av','РР Рё РќРµР№СЂРѕСЃРµС‚Рё':'ai','Р‘СѓСЃС‚ Рё РЈСЃР»СѓРіРё':'boost','Р“РµР№РјРёРЅРі Рё Dota 2':'gaming'
    }[c.name]||'')+'" data-link><div class="category-icon-wrapper"><svg class="category-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">'+c.svg+'</svg></div><h3 class="category-name">'+c.name+'</h3><span class="category-count">Р—Р°РіСЂСѓР·РєР°...</span></a>';}).join('') + '</div></section>'
    + '<section class="benefits-section reveal"><h2 class="section-title">РџРѕС‡РµРјСѓ РёРјРµРЅРЅРѕ ShiLOT?</h2><p class="section-subtitle">РЎРѕР·РґР°РµРј С‡РµСЃС‚РЅСѓСЋ СЌРєРѕСЃРёСЃС‚РµРјСѓ РґР»СЏ С„СЂРёР»Р°РЅСЃР° Р±СѓРґСѓС‰РµРіРѕ</p><div class="benefits-grid">'
    + '<div class="benefit-card premium-card"><div class="benefit-icon-box shield-glow"><svg class="benefit-svg" viewBox="0 0 24 24" fill="none" stroke="#1DBF73" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.57-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"/></svg></div><h3 class="benefit-title">Р‘РµР·РѕРїР°СЃРЅС‹Рµ СЃРґРµР»РєРё</h3><p class="benefit-desc">Р’СЃС‚СЂРѕРµРЅРЅР°СЏ СЃРёСЃС‚РµРјР° РґРµРїРѕРЅРёСЂРѕРІР°РЅРёСЏ СЃСЂРµРґСЃС‚РІ. Р”РµРЅСЊРіРё РїРµСЂРµРІРѕРґСЏС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ РїРѕР»РЅРѕРіРѕ СѓС‚РІРµСЂР¶РґРµРЅРёСЏ РІР°РјРё РІС‹РїРѕР»РЅРµРЅРЅРѕР№ СЂР°Р±РѕС‚С‹.</p></div>'
    + '<div class="benefit-card premium-card"><div class="benefit-icon-box ai-glow"><svg class="benefit-svg" viewBox="0 0 24 24" fill="none" stroke="#1DBF73" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904L9 21m0 0l-.813-5.096M9 21h3m-3.414-9.414a2 2 0 112.828-2.828L15 11.25m-3.414-3.414a2 2 0 112.828-2.828L18 7.5m-1.5 6L21 12m0 0l-1.5-1.5M21 12h-3M3 12h3M3 12l1.5 1.5M3 12l1.5-1.5m10.5 4.5v3m0 0h-3m3 0h3"/></svg></div><h3 class="benefit-title">РРЅС‚РµР»Р»РµРєС‚СѓР°Р»СЊРЅС‹Рµ Р°Р»РіРѕСЂРёС‚РјС‹</h3><p class="benefit-desc">РЈРјРЅС‹Р№ РїРѕРґР±РѕСЂ РёСЃРїРѕР»РЅРёС‚РµР»РµР№ РЅР° РѕСЃРЅРѕРІРµ СЃРїРµС†РёР°Р»РёР·Р°С†РёРё, СЂРµР№С‚РёРЅРіР° Рё РёСЃС‚РѕСЂРёРё СЃРґР°РЅРЅС‹С… РїСЂРѕРµРєС‚РѕРІ РІ РўР°РІРµСЂРЅРµ.</p></div>'
    + '<div class="benefit-card premium-card"><div class="benefit-icon-box chat-glow"><svg class="benefit-svg" viewBox="0 0 24 24" fill="none" stroke="#1DBF73" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20.25 8.511c.084.29.125.597.125.904 0 2.2-2.438 4.025-5.5 4.025-1.167 0-2.257-.263-3.158-.722l-4.5 1.8 1.35-4.05C7.438 10.368 7.125 9.423 7.125 8.5c0-2.2 2.438-4.025 5.5-4.025 3.062 0 5.5 1.825 5.5 4.025z"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 10.5h.008v.008H9V10.5zm3 0h.008v.008H12V10.5zm3 0h.008v.008H15V10.5z"/></svg></div><h3 class="benefit-title">Р РµР°Р»С‚Р°Р№Рј СЌРєРѕСЃРёСЃС‚РµРјР°</h3><p class="benefit-desc">РњРіРЅРѕРІРµРЅРЅС‹Р№ РѕР±РјРµРЅ СЃРѕРѕР±С‰РµРЅРёСЏРјРё, С„Р°Р№Р»Р°РјРё Рё РѕР±РЅРѕРІР»РµРЅРёСЏРјРё СЃС‚Р°С‚СѓСЃРѕРІ Р·Р°РєР°Р·РѕРІ Р±РµР· Р·Р°РґРµСЂР¶РµРє Рё РїРµСЂРµР·Р°РіСЂСѓР·РѕРє СЃС‚СЂР°РЅРёС†.</p></div>'
    + '</div></section>'
    + '<section class="landing-section final-cta"><div class="container"><div class="final-cta-inner reveal">'
    + '<h2>Р“РѕС‚РѕРІ РЅР°С‡Р°С‚СЊ?</h2>'
    + '<p>РџСЂРёСЃРѕРµРґРёРЅСЏР№СЃСЏ Рє СЃРѕРѕР±С‰РµСЃС‚РІСѓ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ.</p>'
    + (isGuest ? '' : '<a class="btn-primary" href="/tavern" data-link>Рљ Р·Р°РґР°РЅРёСЏРј в†’</a>')
    + '</div></div></section>'
    + '</div>';
  var tasksBlock = tasks.length ? '<div class="page-title" style="margin-top:24px"><h2 style="margin:0">РЎРІРµР¶РёРµ Р·Р°РґР°РЅРёСЏ</h2><a class="btn-ghost" href="/tavern" data-link>Р’СЃРµ Р·Р°РґР°РЅРёСЏ в†’</a></div><div class="stagger-list">' + tasks.map(function(t) { return tavernProjectCard(t, me); }).join('') + '</div>' : '';
  var svcBlock = services.length ? '<div class="page-title" style="margin-top:24px"><h2 style="margin:0">РўРѕРї СѓСЃР»СѓРі</h2><a class="btn-ghost" href="/services" data-link>Р’СЃРµ СѓСЃР»СѓРіРё в†’</a></div><div class="svc-grid">' + services.map(function(s) { return serviceCard(s); }).join('') + '</div>' : '';
  return landing + '<div class="container">' + tasksBlock + svcBlock + '</div>';
}

function tavernProjectCard(p, me){
  const author = App.user(p.clientId);
  const authorName = author ? esc(author.name) : 'вЂ”';
  const authorAvi = author && author.avatar
    ? `<img class="contra-avi" src="${esc(author.avatar)}" alt="РђРІР°С‚Р°СЂ ${esc(author.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="contra-avi-init" style="display:none">${initials(author.name)}</div>`
    : `<div class="contra-avi-init">${author && author.name ? initials(author.name) : '?'}</div>`;
  const link = p.isJob ? `/task/${p.id}` : `/tavern?view=project&project=${p.id}`;
  const expiresAt = p.createdAt ? new Date(p.createdAt + 7 * 24 * 60 * 60 * 1000).toISOString() : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const createdAtStr = p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString();
  const responded = me ? (
    p.isJob
      ? (App.state.responses||[]).some(r => r.taskId === p.id && r.freelancerId === me.id)
      : (App._tavernProposals||[]).some(r => r.projectId === p.id && r.freelancerId === me.id)
  ) : false;
  const customerOrders = author ? ((author.orders_total||0) + Math.floor(Math.random() * 15)) : 0;
  const hireRate = author ? Math.min(95, Math.floor(Math.random() * 60) + 40) : 50;
  const canRespond = me && me.id !== p.clientId && me.role === 'freelancer' && p.status === 'open' && !p.isJob;
  return `
    <div class="contra-card" data-project="${p.id}" data-expires="${expiresAt}" data-created="${createdAtStr}">
      <div class="contra-card-header">
        <div class="contra-card-user">
          <a href="/profile/${p.clientId}" data-link>${authorAvi}</a>
          <div class="contra-card-user-info">
            <a class="contra-card-user-name" href="/profile/${p.clientId}" data-link>${authorName}</a>
            <span class="contra-card-user-meta">${customerOrders} РїСЂРѕРµРєС‚РѕРІ В· РЅР°С‘Рј ${hireRate}%</span>
          </div>
        </div>
        <div class="contra-card-menu">
          <button class="contra-menu-btn" data-menu-btn="${p.id}" type="button" aria-label="РњРµРЅСЋ">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
          </button>
          <div class="contra-dropdown" data-menu="${p.id}">
            <button class="contra-dropdown-item" data-bookmark="project|${p.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>
              <span>Р’ Р·Р°РєР»Р°РґРєРё</span>
            </button>
            <button class="contra-dropdown-item" data-report="${p.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              <span>РџРѕР¶Р°Р»РѕРІР°С‚СЊСЃСЏ</span>
            </button>
          </div>
        </div>
      </div>
      <div class="contra-card-body">
        <div class="contra-card-title" data-go="${link}">${esc(p.title)}</div>
        <div class="contra-card-meta">
          <span class="contra-meta-item contra-meta-budget">${fmtMoney(p.budget)}</span>
          <span class="contra-meta-item contra-meta-proposals">${p.proposalCount||0} РѕС‚РєР»РёРєРѕРІ</span>
          <span class="contra-meta-item contra-meta-time"><span class="contra-timer-text">Р—Р°РіСЂСѓР·РєР°...</span></span>
        </div>
        <div class="contra-card-desc">${esc(p.description.substring(0,120))}${p.description.length > 120 ? 'вЂ¦' : ''}</div>
        <div class="contra-card-tags">
          <span class="contra-tag">${esc(catName(p.category))}</span>
          ${responded ? '<span class="contra-tag contra-tag-green">Р’С‹ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ</span>' : ''}
          ${p.status === 'closed' ? '<span class="contra-tag contra-tag-gray">Р—Р°РєСЂС‹С‚</span>' : ''}
        </div>
      </div>
      <div class="contra-card-actions">
        <a class="contra-btn contra-btn-outline" href="${link}" data-link>РџРѕРґСЂРѕР±РЅРµРµ</a>
        ${!responded && canRespond ? `<button class="contra-btn contra-btn-primary" data-respond="${p.id}">РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ</button>` : ''}
        ${!p.isJob && me && me.id === p.clientId && p.status === 'open' ? `<button class="contra-btn contra-btn-outline" data-close-project="${p.id}">Р—Р°РєСЂС‹С‚СЊ</button>` : ''}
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
        <h2>Р—Р°РєР°Р· РЅРµ РЅР°Р№РґРµРЅ РёР»Рё Р±С‹Р» СѓРґР°Р»РµРЅ</h2>
        <p class="td-error-text">Р’РѕР·РјРѕР¶РЅРѕ, РїСЂРѕРµРєС‚ СѓР¶Рµ Р·Р°РєСЂС‹С‚ Рё Р±РѕР»СЊС€Рµ РЅРµ РґРѕСЃС‚СѓРїРµРЅ, Р»РёР±Рѕ СЃСЃС‹Р»РєР° СѓРєР°Р·Р°РЅР° РЅРµРІРµСЂРЅРѕ.</p>
        <a class="td-btn td-btn-primary td-error-cta" href="/tavern" data-link>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          Р’РµСЂРЅСѓС‚СЊСЃСЏ РІ РўР°РІРµСЂРЅСѓ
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
  const authorName = author ? esc(author.name) : 'вЂ”';
  const authorAvi = author && author.avatar
    ? `<img class="td-client-avi" src="${esc(author.avatar)}" alt="РђРІР°С‚Р°СЂ ${esc(authorName)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="td-client-avi-init" style="display:none">${initials(author.name)}</div>`
    : `<div class="td-client-avi-init">${author && author.name ? initials(author.name) : '?'}</div>`;
  const proposals = App.tavernProposalsForProject(projectId);
  const myProposal = me ? proposals.find(pr => pr.freelancerId === me.id) : null;
  const isOwner = !!me && me.id === p.clientId;
  const isOpen = p.status === 'open';
  const customerOrders = author ? (author.orders_total || 0) : 0;
  const hireRate = author ? Math.min(95, Math.floor(Math.random() * 60) + 40) : 50;
  const authorRating = author ? Math.max(0, Number(author.rating) || 0) : 0;
  const authorDate = author && author.createdAt ? fmtDate(author.createdAt) : 'вЂ”';
  const reviewsCount = author ? (author.reviews_count || 0) : 0;
  const pubDate = p.createdAt ? fmtDate(p.createdAt) : '';
  const views = tavernProjectViews(projectId);
  const budgetStr = fmtMoney(p.budget);

  const headBadges = `
    <div class="td-head">
      <span class="td-badge td-badge-cat">${esc(catName(p.category))}</span>
      ${pubDate ? `<span class="td-badge td-badge-time"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${esc(pubDate)}</span>` : ''}
      ${isOpen
        ? '<span class="td-badge td-badge-open"><span class="td-badge-dot"></span>РџСЂРёС‘Рј РѕС‚РєР»РёРєРѕРІ</span>'
        : '<span class="td-badge td-badge-closed">РџСЂРѕРµРєС‚ Р·Р°РєСЂС‹С‚</span>'}
    </div>`;

  const timelineActive = isOpen ? 0 : 3;
  const tlLabels = ['РЎР±РѕСЂ Р·Р°СЏРІРѕРє', 'Р’С‹Р±РѕСЂ РёСЃРїРѕР»РЅРёС‚РµР»СЏ', 'РџСЂРѕРµРєС‚ РІ СЂР°Р±РѕС‚Рµ', 'Р—Р°РІРµСЂС€С‘РЅ'];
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
        <strong>РџСЂСЏРјР°СЏ СЃРІСЏР·СЊ В· 0% РєРѕРјРёСЃСЃРёРё</strong>
        <p>РћР±СЃСѓР¶РґР°Р№С‚Рµ РґРµС‚Р°Р»Рё Рё РѕР±РјРµРЅРёРІР°Р№С‚РµСЃСЊ РєРѕРЅС‚Р°РєС‚Р°РјРё РїСЂСЏРјРѕ РІ С‡Р°С‚Рµ ShiLOT Р±РµР· РїРѕСЃСЂРµРґРЅРёРєРѕРІ.</p>
      </div>
    </div>`;

  const ratingHtml = authorRating > 0
    ? `<span class="td-stars">${stars(Math.round(authorRating))}</span><span class="td-client-score">${authorRating.toFixed(1)}</span>`
    : '<span class="td-client-score">РќРѕРІС‹Р№ РїСЂРѕС„РёР»СЊ</span>';
  const clientCard = `
    <div class="td-card td-client-card">
      <div class="td-client-head">
        <a href="/profile/${p.clientId}" data-link>${authorAvi}</a>
        <div class="td-client-info">
          <a class="td-client-name" href="/profile/${p.clientId}" data-link>${authorName}</a>
          <div class="td-client-rating">
            ${ratingHtml}
            ${reviewsCount ? `<span class="td-client-reviews">В· ${reviewsCount} ${reviewsWord(reviewsCount)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="td-client-stats">
        <div class="td-client-stat"><span class="td-stat-num">${customerOrders}</span><span class="td-stat-label">РїСЂРѕРµРєС‚РѕРІ</span></div>
        <div class="td-client-stat"><span class="td-stat-num">${hireRate}%</span><span class="td-stat-label">РЅР°РЅРёРјР°РµС‚</span></div>
        <div class="td-client-stat"><span class="td-stat-num">${esc(authorDate)}</span><span class="td-stat-label">РЅР° ShiLOT</span></div>
      </div>
      <a class="td-btn td-btn-outline td-client-link" href="/profile/${p.clientId}" data-link>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        РџСЂРѕС„РёР»СЊ Р·Р°РєР°Р·С‡РёРєР°
      </a>
    </div>`;

  const proposalsSection = isOwner ? `
    <div class="td-card td-proposals">
      <div class="td-proposals-head">
        <h2>РћС‚РєР»РёРєРё</h2>
        <span class="td-proposals-count">${proposals.length}</span>
      </div>
      ${proposals.length ? proposals.map(pr => {
        const fr = App.user(pr.freelancerId);
        const frName = fr ? esc(fr.name) : 'вЂ”';
        const frAvi = fr && fr.avatar
          ? `<img class="td-proposal-avi" src="${esc(fr.avatar)}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="td-client-avi-init td-proposal-avi" style="display:none">${initials(fr.name)}</div>`
          : `<div class="td-client-avi-init td-proposal-avi">${fr && fr.name ? initials(fr.name) : '?'}</div>`;
        const stLabel = pr.status === 'accepted' ? 'РџСЂРёРЅСЏС‚' : (pr.status === 'rejected' ? 'РћС‚РєР»РѕРЅС‘РЅ' : 'РќР° СЂР°СЃСЃРјРѕС‚СЂРµРЅРёРё');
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
      }).join('') : '<div class="td-proposals-empty">РџРѕРєР° РЅРµС‚ РѕС‚РєР»РёРєРѕРІ. РџРѕРґРµР»РёС‚РµСЃСЊ СЃСЃС‹Р»РєРѕР№ РЅР° РїСЂРѕРµРєС‚, С‡С‚РѕР±С‹ РїРѕР»СѓС‡Р°С‚СЊ Р±РѕР»СЊС€Рµ РїСЂРµРґР»РѕР¶РµРЅРёР№.</div>'}
    </div>` : '';

  let applyArea = '';
  if (isOwner){
    applyArea = isOpen
      ? `<button class="td-btn td-btn-danger td-apply" data-close-project="${p.id}" type="button">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          Р—Р°РєСЂС‹С‚СЊ РїСЂРѕРµРєС‚
        </button>
        <p class="td-apply-note">РџРѕСЃР»Рµ Р·Р°РєСЂС‹С‚РёСЏ РѕС‚РєР»РёРєРё Р±РѕР»СЊС€Рµ РЅРµ РїСЂРёРЅРёРјР°СЋС‚СЃСЏ.</p>`
      : '<div class="td-applied"><div class="td-applied-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div><div><strong>РџСЂРѕРµРєС‚ Р·Р°РєСЂС‹С‚</strong><span>РћС‚РєР»РёРєРё Р±РѕР»СЊС€Рµ РЅРµ РїСЂРёРЅРёРјР°СЋС‚СЃСЏ</span></div></div>';
  } else if (!me){
    applyArea = '<button class="td-btn td-btn-primary td-apply" type="button" onclick="requireAuth()">Р’РѕР№РґРёС‚Рµ, С‡С‚РѕР±С‹ РѕС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ</button>';
  } else if (myProposal){
    applyArea = `<div class="td-applied"><div class="td-applied-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div><div><strong>Р’С‹ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ</strong><span>Р’Р°С€Р° С†РµРЅР°: ${fmtMoney(myProposal.price)}</span></div></div>`;
  } else if (me.role === 'freelancer'){
    applyArea = isOpen
      ? `<button class="td-btn td-btn-primary td-apply" data-respond="${p.id}" type="button">РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° Р·Р°РєР°Р·</button>`
      : '<div class="td-applied td-applied-muted"><div class="td-applied-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div><div><strong>РџСЂРёС‘Рј РѕС‚РєР»РёРєРѕРІ Р·Р°РІРµСЂС€С‘РЅ</strong><span>РџСЂРѕРµРєС‚ СѓР¶Рµ Р·Р°РєСЂС‹С‚</span></div></div>';
  } else {
    applyArea = '<div class="td-role-note">Р­С‚РѕС‚ Р·Р°РєР°Р· РґРѕСЃС‚СѓРїРµРЅ РґР»СЏ РѕС‚РєР»РёРєРѕРІ С„СЂРёР»Р°РЅСЃРµСЂР°Рј.</div>';
  }
  const chatBtn = isOwner ? '' : `<button class="td-btn td-btn-ghost td-chat" type="button" onclick="openChatWith('${p.clientId}')">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
    РќР°РїРёСЃР°С‚СЊ Р·Р°РєР°Р·С‡РёРєСѓ
  </button>`;

  const sideCard = `
    <div class="td-card td-side-card">
      <div class="td-budget">
        <div class="td-budget-label">Р‘СЋРґР¶РµС‚</div>
        <div class="td-budget-value">${budgetStr}</div>
      </div>
      <div class="td-params">
        <div class="td-param"><span class="td-param-label">РЎСЂРѕРє</span><span class="td-param-value">РћР±СЃСѓР¶РґР°РµС‚СЃСЏ</span></div>
        <div class="td-param"><span class="td-param-label">РћС‚РєР»РёРєРѕРІ</span><span class="td-param-value">${p.proposalCount || 0}</span></div>
        <div class="td-param"><span class="td-param-label">РџСЂРѕСЃРјРѕС‚СЂРѕРІ</span><span class="td-param-value">${views}</span></div>
        <div class="td-param td-param-comm"><span class="td-param-label">РљРѕРјРёСЃСЃРёСЏ СЃРµСЂРІРёСЃР°</span><span class="td-param-value td-param-zero">0%</span></div>
      </div>
      <div class="td-cta-stack">
        ${applyArea}
        ${chatBtn}
      </div>
      <div class="td-tags">
        <span class="td-tag">${esc(catName(p.category))}</span>
        ${isOpen ? '<span class="td-tag td-tag-open">РћС‚РєСЂС‹С‚</span>' : '<span class="td-tag td-tag-closed">Р—Р°РєСЂС‹С‚</span>'}
      </div>
    </div>`;

  return `
    <div class="td-shell">
      <div class="td-topbar">
        <a class="td-back" href="/tavern" data-link>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          РќР°Р·Р°Рґ РІ РўР°РІРµСЂРЅСѓ
        </a>
        <button class="td-btn td-btn-outline td-share" id="shareProjectBtn" type="button">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          РџРѕРґРµР»РёС‚СЊСЃСЏ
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
  if (!proposals.length) return '<div class="tavern-proposals-section"><h3>РћС‚РєР»РёРєРё (0)</h3><div class="empty-state">РџРѕРєР° РЅРµС‚ РѕС‚РєР»РёРєРѕРІ</div></div>';
  return `
    <div class="tavern-proposals-section">
      <h3>РћС‚РєР»РёРєРё (${proposals.length})</h3>
      ${proposals.map(pr => {
        const fr = App.user(pr.freelancerId);
        const frName = fr ? esc(fr.name) : 'вЂ”';
        const frAvatar = fr && fr.avatar_url ? `<img class="tavern-card-avatar-img" src="${esc(fr.avatar_url)}" alt="РђРІР°С‚Р°СЂ ${esc(frName)}">` : `<div class="tavern-card-avatar-initials">${initials(frName)}</div>`;
        const statusColor = pr.status === 'pending' ? '' : (pr.status === 'accepted' ? 'var(--green)' : '#ef4444');
        return `<div class="tavern-proposal-item" data-proposal="${pr.id}">
          <div class="tavern-card-author">
            <a href="/profile/${pr.freelancerId}" data-link>${frAvatar}<span class="tavern-card-author-name">${frName}</span></a>
            <span style="color:${statusColor};font-size:13px">${pr.status === 'pending' ? 'РќР° СЂР°СЃСЃРјРѕС‚СЂРµРЅРёРё' : (pr.status === 'accepted' ? 'РџСЂРёРЅСЏС‚' : 'РћС‚РєР»РѕРЅС‘РЅ')}</span>
          </div>
          <div class="tavern-proposal-cover" style="white-space:pre-wrap">${esc(pr.coverLetter)}</div>
          <div class="tavern-card-meta"><strong>${fmtMoney(pr.price)}</strong></div>
        </div>`;
      }).join('')}
    </div>`;
}
function startTavernTimers(){
  if (window.tavernTimerInterval) clearInterval(window.tavernTimerInterval);
  window.tavernTimerInterval = setInterval(function(){
    var cards = document.querySelectorAll('.contra-card[data-expires]');
    if (!cards.length){ clearInterval(window.tavernTimerInterval); return; }
    cards.forEach(function(card){
      var expiresStr = card.getAttribute('data-expires');
      var expiresDate = new Date(expiresStr);
      if (isNaN(expiresDate.getTime())){
        var createdStr = card.getAttribute('data-created') || new Date().toISOString();
        expiresDate = new Date(new Date(createdStr).getTime() + 7 * 24 * 60 * 60 * 1000);
      }
      var now = new Date();
      var diff = expiresDate - now;
      var el = card.querySelector('.contra-timer-text');
      if (!el) return;
      if (diff <= 0){
        el.textContent = 'РСЃС‚РµРєР»Рѕ';
        return;
      }
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var minutes = Math.floor((diff % 3600000) / 60000);
      var seconds = Math.floor((diff % 60000) / 1000);
      var s = '';
      if (days > 0) s += days + 'Рґ ';
      if (hours > 0 || days > 0) s += hours + 'С‡ ';
      s += minutes + 'Рј ' + seconds + 'СЃ';
      el.textContent = s;
    });
  }, 1000);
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
  const sview = params.view || 'browse';
  const projects = App.tavernProjects({ category: cat, q, budgetMin: min, budgetMax: max });
  const myProjects = me ? App.tavernProjects().filter(p => p.clientId === me.id) : [];
  const connectsLeft = me ? (me.connectsRemaining ?? 50) : 0;
  const categoryOptions = CATS.map(function(c){ return { value: c.id, label: c.name }; });
  const sidebar = `
    <div class="tavern-sidebar">
      <h3>Р¤РёР»СЊС‚СЂС‹</h3>
      <form id="tavernFilterForm" class="tavern-filters" onsubmit="event.preventDefault(); return false;">
        <input class="input" name="q" placeholder="РџРѕРёСЃРє РїРѕ С‚РµРєСЃС‚Сѓ" value="${esc(q)}">
        ${renderCustomSelect('cat', categoryOptions, cat)}
        <div class="tavern-budget-row">
          <input class="input" name="min" type="number" min="0" placeholder="Р‘СЋРґР¶РµС‚ РѕС‚" value="${esc(min)}">
          <input class="input" name="max" type="number" min="0" placeholder="Р‘СЋРґР¶РµС‚ РґРѕ" value="${esc(max)}">
        </div>
        <button class="btn-primary" type="submit" style="width:100%">РџСЂРёРјРµРЅРёС‚СЊ</button>
        <button class="btn-ghost" type="button" id="tavernResetFilter" style="width:100%">РЎР±СЂРѕСЃРёС‚СЊ</button>
      </form>
      ${me && me.role === 'freelancer' ? `
        <div class="tavern-connects">
          <strong>РљРѕРЅРЅРµРєС‚С‹:</strong> <span class="tavern-connects-count">${connectsLeft}</span>
          <div class="muted small">РёР· 50 РєРѕРЅРЅРµРєС‚РѕРІ</div>
          <div class="tavern-connects-bar"><div class="tavern-connects-fill" style="width:${Math.round(connectsLeft/50*100)}%"></div></div>
        </div>
      ` : ''}
      ${me && me.role !== 'freelancer' ? `
        <button class="btn-primary" id="tavernCreateBtn" style="width:100%;margin-top:12px">+ РЎРѕР·РґР°С‚СЊ РїСЂРѕРµРєС‚</button>
      ` : ''}
      ${me && myProjects.length ? `
        <div class="tavern-my-projects">
          <h4 style="margin:16px 0 8px;font-size:14px">РњРѕРё РїСЂРѕРµРєС‚С‹ (${myProjects.length})</h4>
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
      <div class="page-title"><h1>РўР°РІРµСЂРЅР°</h1><div class="muted">Р‘РёСЂР¶Р° РїСЂРѕРµРєС‚РѕРІ</div></div>
      <div class="muted small" style="margin:6px 2px 14px">РќР°Р№РґРµРЅРѕ: <b>${projects.length}</b></div>
      ${projects.length ? `<div class="tavern-cards">${paged.map(p => tavernProjectCard(p, me)).join('')}</div>` + paginationHtml(page, totalPages, params) : '<div class="empty-state">Р—Р°РґР°РЅРёР№ РїРѕРєР° РЅРµС‚. РЎРѕР·РґР°Р№С‚Рµ РїРµСЂРІС‹Р№ РїСЂРѕРµРєС‚!</div>'}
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
  const base = '/tavern?' + qs.toString() + (qs.toString() ? '&' : '');
  let html = '<div class="tavern-pagination">';
  if (page > 1) html += `<a href="${base}page=${page-1}" data-link>вЂ№</a>`;
  const range = 3;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= page - range && i <= page + range)) {
      html += i === page ? `<span class="tavern-page active">${i}</span>` : `<a href="${base}page=${i}" data-link>${i}</a>`;
    } else if (i === page - range - 1 || i === page + range + 1) {
      html += '<span class="tavern-page-dots">вЂ¦</span>';
    }
  }
  if (page < total) html += `<a href="${base}page=${page+1}" data-link>вЂє</a>`;
  html += '</div>';
  return html;
}


/* ---------- custom select (replaces <select>) ---------- */
export function renderCustomSelect(name, options, selectedValue, placeholder){
  placeholder = placeholder || 'Р’СЃРµ РєР°С‚РµРіРѕСЂРёРё';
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
      '<h1>РЈСЃР»СѓРіРё С„СЂРёР»Р°РЅСЃРµСЂРѕРІ</h1>'+
      '<button class="btn-primary" id="btnNewService">+ Р”РѕР±Р°РІРёС‚СЊ СѓСЃР»СѓРіСѓ</button>'+
    '</div>'+
    '<div class="card">'+
      '<form id="filterForm" class="row" style="gap:12px;flex-wrap:wrap" onsubmit="event.preventDefault(); return false;">'+
        '<input class="input" name="q" placeholder="РџРѕРёСЃРє" value="'+esc(q)+'" style="flex:1;min-width:240px">'+
        renderCustomSelect('cat', CATS.map(function(c){ return { value: c.id, label: c.name }; }), cat)+
        '<input class="input" name="min" type="number" placeholder="Р¦РµРЅР° РѕС‚" value="'+esc(min)+'" style="width:140px">'+
        '<input class="input" name="max" type="number" placeholder="Р¦РµРЅР° РґРѕ" value="'+esc(max)+'" style="width:140px">'+
        '<button class="btn-primary" type="submit">РџСЂРёРјРµРЅРёС‚СЊ</button>'+
        '<button class="btn-ghost" type="button" id="resetFilters">РЎР±СЂРѕСЃРёС‚СЊ</button>'+
      '</form>'+
    '</div>'+
    '<div class="muted small" style="margin:6px 2px 14px">РќР°Р№РґРµРЅРѕ: <b>'+items.length+'</b></div>'+
    (items.length ? '<div class="svc-grid stagger-list">'+items.map(serviceCard).join('')+'</div>' : emptyState('РЈСЃР»СѓРі РїРѕ С„РёР»СЊС‚СЂР°Рј РЅРµ РЅР°С€Р»РѕСЃСЊ.'))+
  '</div>';
}

/* ---------- viewTask, viewService ---------- */
export function viewTask(id){
  const loading = !App.state.isLoaded || App.state.loadingTask === id;
  var t = App.task(id);
  if (!t && !loading && !App.state._taskNotFound?.[id]) {
    App.ensureTaskAndClient(id);
    return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Р—Р°РіСЂСѓР·РєР°...</div></div>';
  }
  if (loading) return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Р—Р°РіСЂСѓР·РєР°...</div></div>';
  if (!t) return '<div class="container" style="padding:60px 0;text-align:center">' + emptyState('Р—Р°РґР°РЅРёРµ РЅРµ РЅР°Р№РґРµРЅРѕ РёР»Рё Сѓ РІР°СЃ РЅРµС‚ Рє РЅРµРјСѓ РґРѕСЃС‚СѓРїР°', '<a class="btn-primary" href="/tavern" data-link>в†ђ Р’СЃРµ Р·Р°РґР°РЅРёСЏ</a>') + '</div>';

  var u = App.user(t?.clientId);
  if (t?.clientId && !u && !App.state._loadedProfileIds?.[t?.clientId]) {
    App.ensureProfileById(t?.clientId);
  }
  var me = App.me();
  var responses = App.state.responses.filter(function(r){ return r && r?.taskId === id; });
  var own = me && u && me?.id === u?.id;
  return '<div class="container">'+
    '<a class="btn-ghost" href="/tavern" data-link>в†ђ Р’СЃРµ Р·Р°РґР°РЅРёСЏ</a>'+
    '<div class="card" style="margin-top:8px">'+
      '<div class="between" style="margin-bottom:8px">'+
        '<span class="chip">'+esc(catName(t?.category))+'</span>'+
        '<span class="muted small">'+fmtDateTime(t?.createdAt)+'</span>'+
      '</div>'+
      '<h1 style="margin:4px 0 8px">'+esc(t?.title || 'Р‘РµР· РЅР°Р·РІР°РЅРёСЏ')+'</h1>'+
      '<p style="margin:0 0 18px;color:#1f2937">'+esc(t?.description || '')+'</p>'+
      '<div class="between">'+
        '<div class="row">'+
          aviHTML(u)+
          '<div>'+
            '<div style="font-weight:600">'+esc(u ? u?.name : 'вЂ”')+'</div>'+
            '<a class="small" href="/profile/'+(u?.id || t?.clientId || '')+'" data-link>РїСЂРѕС„РёР»СЊ Р·Р°РєР°Р·С‡РёРєР°</a>'+
          '</div>'+
        '</div>'+
        '<div style="text-align:right">'+
          '<div class="muted small">Р‘СЋРґР¶РµС‚</div>'+
          '<div class="price" style="font-size:22px">'+fmtMoney(t?.budget)+'</div>'+
          (own
            ? '<button class="btn-outline btn-sm" id="deleteTask" style="margin-top:6px">РЈРґР°Р»РёС‚СЊ</button>'
            : '<div class="row" style="gap:8px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap">'+
                '<a class="btn-outline" href="/offer/'+(t?.id || '')+'" data-link>РџСЂРµРґР»РѕР¶РёС‚СЊ СѓСЃР»СѓРіСѓ</a>'+
                '<button class="btn-primary" id="respondCta">РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ</button>'+
              '</div>')+
        '</div>'+
      '</div>'+
    '</div>'+
    '<h3>РћС‚РєР»РёРєРё ('+responses.length+')</h3>'+
    (responses.length ? responses.map(function(r){
      var f = App.user(r?.freelancerId);
      if (r?.freelancerId && !f && !App.state._loadedProfileIds?.[r?.freelancerId]) {
        App.ensureProfileById(r?.freelancerId);
      }
      return '<div class="card flat" style="margin-bottom:10px">'+
        '<div class="row" style="align-items:flex-start">'+
          aviHTML(f)+
          '<div style="flex:1">'+
            '<div class="between"><a href="/profile/'+(f?.id || r?.freelancerId || '')+'" data-link><b>'+esc(f ? f?.name : 'Р¤СЂРёР»Р°РЅСЃРµСЂ')+'</b></a><span class="muted small">'+fmtDateTime(r?.createdAt)+'</span></div>'+
            '<div style="margin-top:4px">'+esc(r?.message || '')+'</div>'+
          '</div>'+
          (own ? '<button class="btn-outline btn-sm" data-msg-user="'+(f?.id || r?.freelancerId || '')+'">РќР°РїРёСЃР°С‚СЊ</button>' : '')+
        '</div>'+
      '</div>';
    }).join('') : emptyState('РћС‚РєР»РёРєРѕРІ РїРѕРєР° РЅРµС‚ вЂ” Р±СѓРґСЊС‚Рµ РїРµСЂРІС‹Рј!'))+
    (function(){
      var proposals = App.proposalsForProject ? App.proposalsForProject(t?.id) : [];
      if (!proposals.length) return '';
      return '<h3 style="margin-top:24px">РџСЂРµРґР»РѕР¶РµРЅРёСЏ СѓСЃР»СѓРі ('+proposals.length+')</h3>'+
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
                  '<a href="/profile/'+(f?.id || p?.freelancerId || '')+'" data-link><b>'+esc(f ? f?.name : 'вЂ”')+'</b></a>'+
                  '<span class="muted small">'+fmtDateTime(p?.createdAt)+'</span>'+
                '</div>'+
                '<div style="margin:4px 0;font-weight:600">'+esc(p?.title || '')+'</div>'+
                '<div class="proposal-desc-preview">'+sanitiseRichText(p?.description || '')+'</div>'+
                '<div class="row" style="gap:14px;flex-wrap:wrap;margin-top:6px;color:#374151">'+
                  '<span><b>'+fmtMoney(p?.price)+'</b></span>'+
                  '<span class="muted small">РЎСЂРѕРє: '+esc(p?.deadline || '')+'</span>'+
                  (p?.videoUrl ? '<a class="small" href="'+esc(p.videoUrl)+'" target="_blank" rel="noopener">рџ“№ Р’РёРґРµРѕ-РІРёР·РёС‚РєР°</a>' : '')+
                '</div>'+
              '</div>'+
              (own ? '<button class="btn-outline btn-sm" data-msg-user="'+(f?.id || p?.freelancerId || '')+'">РќР°РїРёСЃР°С‚СЊ</button>' : '')+
            '</div>'+
            (p?.videoUrl ? '<video class="proposal-video" src="'+esc(p.videoUrl)+'" controls preload="metadata" style="margin-top:10px;max-width:480px;width:100%;border-radius:8px"></video>' : '')+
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
    return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Р—Р°РіСЂСѓР·РєР°...</div></div>';
  }
  if (loading) return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Р—Р°РіСЂСѓР·РєР°...</div></div>';
  if (!s) return '<div class="container" style="padding:60px 0;text-align:center">' + emptyState('РЈСЃР»СѓРіР° РЅРµ РЅР°Р№РґРµРЅР° РёР»Рё Сѓ РІР°СЃ РЅРµС‚ Рє РЅРµР№ РґРѕСЃС‚СѓРїР°', '<a class="btn-primary" href="/services" data-link>в†ђ Р’СЃРµ СѓСЃР»СѓРіРё</a>') + '</div>';

  var f = App.user(s?.freelancerId);
  if (s?.freelancerId && !f && !App.state._loadedProfileIds?.[s?.freelancerId]) {
    App.ensureProfileById(s?.freelancerId);
  }
  var me = App.me();
  var own = me && f && me?.id === f?.id;
  return '<div class="container">'+
    '<a class="btn-ghost" href="/services" data-link>в†ђ Р’СЃРµ СѓСЃР»СѓРіРё</a>'+
    '<div class="card" style="margin-top:8px">'+
      '<div class="between" style="margin-bottom:8px">'+
        '<span class="chip">'+esc(catName(s?.category))+'</span>'+
        '<span class="muted small">'+fmtDateTime(s?.createdAt)+'</span>'+
      '</div>'+
      '<h1 style="margin:4px 0 8px">'+esc(s?.title || 'Р‘РµР· РЅР°Р·РІР°РЅРёСЏ')+'</h1>'+
      '<p style="color:#1f2937;margin:0 0 16px">'+esc(s?.description || '')+'</p>'+
      '<div class="between">'+
        '<a class="row" href="/profile/'+(f?.id || s?.freelancerId || '')+'" data-link style="text-decoration:none">'+
          aviHTML(f,'lg')+
          '<div>'+
            '<div style="font-weight:600;color:#1f2937">'+esc(f ? f?.name : 'Р¤СЂРёР»Р°РЅСЃРµСЂ')+'</div>'+
            '<div class="muted small">'+esc(f?.specialization||'Р¤СЂРёР»Р°РЅСЃРµСЂ ShiLOT')+'</div>'+
          '</div>'+
        '</a>'+
        '<div style="text-align:right">'+
          '<div class="muted small">РЎС‚РѕРёРјРѕСЃС‚СЊ</div>'+
          '<div class="price" style="font-size:24px">'+fmtMoney(s?.price)+'</div>'+
          (own
            ? '<button class="btn-outline btn-sm" id="deleteService" style="margin-top:6px">РЈРґР°Р»РёС‚СЊ</button>'
            : '<button class="btn-primary" id="orderCta" style="margin-top:6px">Р—Р°РєР°Р·Р°С‚СЊ</button>')+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}
export function viewOrders(query){
  var me = App.me();
  if (!me) return '<div class="container">'+emptyState('РђРІС‚РѕСЂРёР·СѓР№С‚РµСЃСЊ РґР»СЏ РїСЂРѕСЃРјРѕС‚СЂР° Р·Р°РєР°Р·РѕРІ','<a class="btn-primary" onclick="window.navigate(\'#login\')">Р’РѕР№С‚Рё</a>')+'</div>';
  var orders = App.state.orders.filter(function(o){ return o.clientId === me.id || o.freelancerId === me.id; });
  var totalSpent = orders.filter(function(o){ return o.clientId === me.id && o.status === 'completed'; }).reduce(function(s,o){ return s+(o.amount||o.total||0); },0);
  var totalEarned = orders.filter(function(o){ return o.freelancerId === me.id && o.status === 'completed'; }).reduce(function(s,o){ return s+(o.amount||o.total||0); },0);
  var statusCounts = {active:0,completed:0,pending:0,review:0,negotiation:0,cancelled:0};
  orders.forEach(function(o){ if (statusCounts[o.status] !== undefined) statusCounts[o.status]++; });
  return '<div class="container"><div class="orders-page">'+
    '<div class="orders-header"><h1 style="margin:0">рџ“‹ РњРѕРё Р·Р°РєР°Р·С‹</h1>'+
    '<div class="orders-tabs">'+
    ['all','active','pending','review','negotiation','completed','cancelled'].map(function(s){
      return '<button class="tab-btn'+(s==='all'?' active':'')+'" data-status="'+s+'">'+({all:'Р’СЃРµ','active':'РђРєС‚РёРІРЅС‹Рµ '+(statusCounts.active||''),'pending':'РћР¶РёРґР°СЋС‚ '+(statusCounts.pending||''),'review':'РќР° РїСЂРѕРІРµСЂРєРµ '+(statusCounts.review||''),'negotiation':'РћР±СЃСѓР¶РґРµРЅРёРµ','completed':'Р—Р°РІРµСЂС€С‘РЅРЅС‹Рµ','cancelled':'РћС‚РјРµРЅС‘РЅРЅС‹Рµ'}[s])+'</button>';
    }).join('')+
    '</div></div>'+
    '<div class="orders-stats">'+
    '<div class="stat-card"><span class="stat-val">в‚Ѕ'+totalSpent.toLocaleString()+'</span><span class="stat-lbl">РџРѕС‚СЂР°С‡РµРЅРѕ</span></div>'+
    '<div class="stat-card"><span class="stat-val">в‚Ѕ'+totalEarned.toLocaleString()+'</span><span class="stat-lbl">Р—Р°СЂР°Р±РѕС‚Р°РЅРѕ</span></div>'+
    '<div class="stat-card"><span class="stat-val">'+orders.length+'</span><span class="stat-lbl">Р’СЃРµРіРѕ Р·Р°РєР°Р·РѕРІ</span></div>'+
    '</div>'+
    '<div class="orders-list">'+
    (orders.length ? orders.map(function(o){ return orderCard(o); }).join('') : emptyState('Р—Р°РєР°Р·РѕРІ РїРѕРєР° РЅРµС‚'))+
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
  if (!u && cached && id === App.state.session) {
    u = { id: App.state.session, name: cached.name, avatar: cached.avatar, cover_url: cached.cover_url, role: 'freelancer', bio: '', specialization: '', rating: 0, reviews_count: 0, orders_done: 0, orders_total: 0, lastSeen: 0, activity_status: 'free' };
  }
  if (!u && !loading && !App.state._loadedProfileIds?.[id]) {
    App.ensureProfileById(id);
    return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Р—Р°РіСЂСѓР·РєР°...</div></div>';
  }
  if (loading) return '<div class="container" style="padding:60px 0;text-align:center"><div style="display:inline-block;width:32px;height:32px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Р—Р°РіСЂСѓР·РєР°...</div></div>';
  if (!u) return '<div class="container" style="padding:60px 0;text-align:center">' + emptyState('РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ РЅРµ РЅР°Р№РґРµРЅ РёР»Рё СѓРґР°Р»С‘РЅ', '<a class="btn-primary" href="/freelancers" data-link>в†ђ РСЃРїРѕР»РЅРёС‚РµР»Рё</a>') + '</div>';

  const me = App.me();
  if (me && me.id !== id && u?.role === 'freelancer') incrementQuestProgress('viewProfiles');
  const own = me && me?.id === id;
  const m = App.metrics(id) || {};
  const services = App.state.services.filter(s => s && s?.freelancerId === id);
  const reviews = App.reviewsFor(id) || [];
  const portfolio = App.portfolioFor(id) || [];
  var avatarImg = u?.avatar ? '<img '+_profileImgSrc(u.avatar)+' alt="'+esc(u?.name)+'">' : '<span class="avi-initial">'+esc(initials(u?.name))+'</span>';
  var coverImg = u?.cover_url ? '<img '+_profileImgSrc(u.cover_url)+' alt="РћР±Р»РѕР¶РєР°">' : '';
  return `
  <div class="container">
    <div class="card" style="padding:0;overflow:hidden">
      <div class="profile-cover">
        ${coverImg}
        ${own ? `<button class="cover-edit" id="uploadCover"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>РР·РјРµРЅРёС‚СЊ РѕР±Р»РѕР¶РєСѓ</button>` : ''}
      </div>
      <div class="profile-header">
        <div class="avatar-xl">${avatarImg}</div>
        <div class="profile-info-block">
          <h1 class="profile-name">${esc(u?.name || 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ')} <span class="profile-status-badge"><span class="status-indicator-dot ${u?.activity_status === 'busy' ? 'status-busy' : u?.activity_status === 'dota' ? 'status-dota' : 'status-free'}"></span><span class="status-text-label">${u?.activity_status === 'busy' ? 'Р—Р°РЅСЏС‚ СЂР°Р±РѕС‚РѕР№' : u?.activity_status === 'dota' ? 'Р’ РёРіСЂРµ (Dota 2)' : 'РЎРІРѕР±РѕРґРµРЅ РґР»СЏ Р·Р°РєР°Р·РѕРІ'}</span></span></h1>
          <div class="profile-meta-main">
            <span class="profile-specialization">${esc(u?.specialization || (u?.role==='client'?'Р—Р°РєР°Р·С‡РёРє':'Р¤СЂРёР»Р°РЅСЃРµСЂ'))}</span>
            <span class="profile-role-badge ${u?.role}">${u?.role==='client'?'Р—Р°РєР°Р·С‡РёРє':'Р¤СЂРёР»Р°РЅСЃРµСЂ'}</span>
          </div>
          <div class="profile-meta-details">
            <div class="meta-detail-item profile-join-date">
              <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
              </svg>
              <span>РЅР° ShiLOT СЃ ${u?.createdAt ? new Date(u.createdAt).toLocaleDateString('ru-RU', {month:'long',year:'numeric'}) : 'РЅРµРґР°РІРЅРѕ'}</span>
            </div>
            <span class="meta-separator">|</span>
            <div class="meta-detail-item profile-stars-wrap">
              <div class="rating-stars">${stars(m.ratingAvg || 0)}</div>
              <span class="rating-count">(${m.reviewsCount || 0} ${reviewsWord(m.reviewsCount || 0)})</span>
            </div>
            <span class="meta-separator">|</span>
            <div class="meta-detail-item">
              Р—Р°РєР°Р·РѕРІ РІС‹РїРѕР»РЅРµРЅРѕ: <strong class="highlight-val">${m.ordersDone || 0} РёР· ${m.ordersTotal || 0}</strong>
            </div>
            <span class="meta-separator">|</span>
            <div class="meta-detail-item">
              РЈСЃРїРµС€РЅРѕСЃС‚СЊ: <strong class="highlight-val">${m.completionRate || 100}%</strong>
            </div>
          </div>
          <p style="margin:6px 0 0;color:#a3a3a3">${esc(u?.bio || '')}</p>
        </div>
      </div>
      <div class="profile-actions">
        ${own ? `<button class="btn-outline" id="editProfile">Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ</button>` : (me ? `<button class="btn-primary" id="msgUser">РќР°РїРёСЃР°С‚СЊ</button> <button class="btn-bookmark ${App.isBookmarked('freelancer', u?.id)?'on':''}" data-bookmark="freelancer|${u?.id}" title="${App.isBookmarked('freelancer', u?.id)?'Р’ РёР·Р±СЂР°РЅРЅРѕРј':'Р’ РёР·Р±СЂР°РЅРЅРѕРµ'}">${App.isBookmarked('freelancer', u?.id)?'в…':'в†'}</button>` : '')}
      </div>
    </div>
    ${u?.role==='freelancer' ? `
      <h2 style="margin-top:24px">РЈСЃР»СѓРіРё (${services.length})</h2>
      ${services.length ? `<div class="svc-grid">${services.map(serviceCard).join('')}</div>` : emptyState(own?'Р’С‹ РїРѕРєР° РЅРµ РґРѕР±Р°РІРёР»Рё СѓСЃР»СѓРіРё':'РЈ СЌС‚РѕРіРѕ С„СЂРёР»Р°РЅСЃРµСЂР° РїРѕРєР° РЅРµС‚ СѓСЃР»СѓРі', own?'<a class="btn-primary" href="/me?tab=services" data-link>Р”РѕР±Р°РІРёС‚СЊ СѓСЃР»СѓРіСѓ</a>':'')}
    `:''}
    <div class="portfolio-section">
      <div class="between" style="margin-bottom:14px">
        <h2 style="margin:0">РџРѕСЂС‚С„РѕР»РёРѕ (${portfolio.length})</h2>
        ${own ? `<button class="btn-primary btn-sm" id="addPortfolio">+ Р”РѕР±Р°РІРёС‚СЊ</button>` : ''}
      </div>
      ${portfolio.length ? `<div class="portfolio-grid">${portfolio.map((p, i) => {
        const imgs = (p?.imageUrls && p?.imageUrls.length) ? p.imageUrls : (p?.imageUrl ? [p.imageUrl] : []);
        const cover = imgs[0] || '';
        return `
        <div class="portfolio-item" data-portfolio="${p?.id}" data-portfolio-uid="${id}" style="animation-delay:${i * 0.05}s">
          <div class="p-cover">
            ${cover ? `<img src="${esc(cover)}" alt="${esc(p?.title)}" loading="lazy" decoding="async" onload="this.classList.add('loaded')" onerror="this.classList.add('loaded')">` : '<div style="width:100%;height:100%;background:#181818;display:flex;align-items:center;justify-content:center;color:#666;font-size:13px">РќРµС‚ РёР·РѕР±СЂР°Р¶РµРЅРёСЏ</div>'}
            ${imgs.length > 1 ? `<span class="p-count">рџ“· ${imgs.length}</span>` : ''}
            <div class="p-overlay">
              <div class="p-title">${esc(p?.title)}</div>
              ${p?.description ? `<div class="p-desc">${esc(p?.description)}</div>` : ''}
              ${p?.projectUrl ? `<a href="${esc(p.projectUrl)}" target="_blank" rel="noopener" style="font-size:12px;color:rgba(255,255,255,.85);margin:2px 0 0;display:inline-block">рџ”— РћС‚РєСЂС‹С‚СЊ РїСЂРѕРµРєС‚</a>` : ''}
              ${own ? `<div class="p-actions"><button class="btn-outline btn-sm" data-delete-portfolio="${p?.id}">РЈРґР°Р»РёС‚СЊ</button></div>` : ''}
            </div>
          </div>
        </div>`;
      }).join('')}` : `<div class="portfolio-empty">${own ? 'Р’С‹ РµС‰С‘ РЅРµ РґРѕР±Р°РІРёР»Рё СЂР°Р±РѕС‚С‹ РІ РїРѕСЂС‚С„РѕР»РёРѕ' : 'РџРѕСЂС‚С„РѕР»РёРѕ РїРѕРєР° РїСѓСЃС‚Рѕ'}</div>`}
    </div>
    <h2 style="margin-top:24px">РћС‚Р·С‹РІС‹ (${reviews.length})</h2>
    <div class="card">
      ${reviews.length ? reviews.map(r => {
        const c = App.user(r?.reviewerId);
        if (r?.reviewerId && !c && !App.state._loadedProfileIds?.[r?.reviewerId]) {
          App.ensureProfileById(r?.reviewerId);
        }
        const roleLabel = r?.targetRole === 'client' ? ' (С„СЂРёР»Р°РЅСЃРµСЂ)' : ' (Р·Р°РєР°Р·С‡РёРє)';
        return `<div class="review">
          <div class="top">${aviHTML(c)}<div><div class="name">${esc(c ? c?.name : 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ')}${roleLabel}</div><div class="muted small">${fmtDateTime(r?.createdAt)}</div></div><div class="spacer"></div><div class="stars">${stars(r?.rating)}</div></div>
          <div class="text">${esc(r?.text)}</div>
        </div>`;
      }).join('') : `<div class="muted">РћС‚Р·С‹РІРѕРІ РїРѕРєР° РЅРµС‚.</div>`}
    </div>
  </div>`;
}

export function viewMe(tabParam){
  const me = App.me();
  if (!me) return `<div class="container">${emptyState('Р’РѕР№РґРёС‚Рµ, С‡С‚РѕР±С‹ РѕС‚РєСЂС‹С‚СЊ Р»РёС‡РЅС‹Р№ РєР°Р±РёРЅРµС‚','<button class="btn-primary" id="reqLogin">Р’РѕР№С‚Рё</button>')}</div>`;
  const urlTab = typeof parsePath === 'function' ? parsePath().params.tab : null;
  const tab = (tabParam || urlTab || (me.role === 'freelancer' ? 'services' : 'orders')).replace('withdrawals', 'transactions');
  const m = App.metrics(me.id);
  const myOrders = App.state.orders.filter(o => o.clientId === me.id || o.freelancerId === me.id);
  const myServices = App.state.services.filter(s => s.freelancerId === me.id);
  const myTasks = App.state.tasks.filter(t => t.clientId === me.id);
  const myResponses = App.state.responses.filter(r => r.freelancerId === me.id);
  var pushSub = false; try { pushSub = !!localStorage.getItem('push_sub') } catch(_){}
  return `
  <div class="container">
    <div class="page-title">
      <h1>Р›РёС‡РЅС‹Р№ РєР°Р±РёРЅРµС‚</h1>
      <div class="row" style="gap:8px">
        <a class="btn-outline" href="/profile/${me.id}" data-link>РћС‚РєСЂС‹С‚СЊ РїСЂРѕС„РёР»СЊ</a>
        <button class="btn-primary" id="editProfile">Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ РїСЂРѕС„РёР»СЊ</button>
      </div>
    </div>
    <div class="metric-tiles">
      <div class="tile"><div class="label">Р—Р°РєР°Р·РѕРІ</div><div class="value">${m.ordersTotal}</div></div>
      <div class="tile"><div class="label">Р’С‹РїРѕР»РЅРµРЅРѕ</div><div class="value">${m.ordersDone}</div></div>
      <div class="tile"><div class="label">% РІС‹РїРѕР»РЅРµРЅРЅС‹С…</div><div class="value">${m.completionRate}%</div></div>
      <div class="tile"><div class="label">РЎСЂРµРґРЅРёР№ СЂРµР№С‚РёРЅРі</div><div class="value">${m.ratingAvg||'вЂ”'} в…</div></div>
    </div>
    <div class="notif-settings-block">
      <div class="notif-settings-header">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span class="notif-settings-title">РќР°СЃС‚СЂРѕР№РєРё СѓРІРµРґРѕРјР»РµРЅРёР№</span>
      </div>
      <div class="notif-settings-sub">РЈРїСЂР°РІР»СЏР№С‚Рµ СѓРІРµРґРѕРјР»РµРЅРёСЏРјРё РїРѕ РєР°Р¶РґРѕРјСѓ С‚РёРїСѓ СЃРѕР±С‹С‚РёР№</div>
      <div class="notif-grid">
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.order)!==false?' active':''}">
          <input type="checkbox" data-notif="orders"${(me.notifPrefs&&me.notifPrefs.order)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">рџ“‹ Р—Р°РєР°Р·С‹</strong><span class="notif-card-body">РќРѕРІС‹Рµ Р·Р°РєР°Р·С‹, РёР·РјРµРЅРµРЅРёСЏ СЃС‚Р°С‚СѓСЃРѕРІ</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.proposal)!==false?' active':''}">
          <input type="checkbox" data-notif="responses"${(me.notifPrefs&&me.notifPrefs.proposal)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">рџ“ќ РћС‚РєР»РёРєРё</strong><span class="notif-card-body">РќРѕРІС‹Рµ РѕС‚РєР»РёРєРё РЅР° РІР°С€Рё Р·Р°РєР°Р·С‹</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.message)!==false?' active':''}">
          <input type="checkbox" data-notif="messages"${(me.notifPrefs&&me.notifPrefs.message)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">рџ’¬ РЎРѕРѕР±С‰РµРЅРёСЏ</strong><span class="notif-card-body">РќРѕРІС‹Рµ СЃРѕРѕР±С‰РµРЅРёСЏ РІ С‡Р°С‚Р°С…</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.review)!==false?' active':''}">
          <input type="checkbox" data-notif="reviews"${(me.notifPrefs&&me.notifPrefs.review)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">в­ђ РћС‚Р·С‹РІС‹</strong><span class="notif-card-body">РќРѕРІС‹Рµ РѕС‚Р·С‹РІС‹ Рѕ РІР°С€РµР№ СЂР°Р±РѕС‚Рµ</span></div>
        </label>
        <label class="notif-card${(me.notifPrefs&&me.notifPrefs.system)!==false?' active':''}">
          <input type="checkbox" data-notif="system"${(me.notifPrefs&&me.notifPrefs.system)!==false?' checked':''}>
          <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
          <div class="notif-card-content"><strong class="notif-card-title">рџ”” РЎРёСЃС‚РµРјРЅС‹Рµ</strong><span class="notif-card-body">РџР»Р°С‚С‘Р¶РЅС‹Рµ Рё СЃРёСЃС‚РµРјРЅС‹Рµ СѓРІРµРґРѕРјР»РµРЅРёСЏ</span></div>
        </label>
      </div>
      <label class="notif-push-card${pushSub?' active':''}">
        <input type="checkbox" data-notif="push"${pushSub?' checked':''}>
        <span class="notif-card-toggle"><span class="toggle-track"><span class="toggle-knob"></span></span></span>
        <div class="notif-card-content">
          <strong class="notif-card-title">рџ“І Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ</strong>
          <span class="notif-card-body">РњРіРЅРѕРІРµРЅРЅС‹Рµ СѓРІРµРґРѕРјР»РµРЅРёСЏ РЅР° СѓСЃС‚СЂРѕР№СЃС‚РІРѕ С‡РµСЂРµР· Р±СЂР°СѓР·РµСЂ</span>
        </div>
      </label>
    </div>
    <div class="card">
      <div class="tabs">
        <button class="tab ${tab==='orders'?'active':''}" data-tab="orders">РњРѕРё Р·Р°РєР°Р·С‹</button>
        <button class="tab ${tab==='services'?'active':''}" data-tab="services">РњРѕРё СѓСЃР»СѓРіРё</button>
        <button class="tab ${tab==='tasks'?'active':''}" data-tab="tasks">РњРѕРё Р·Р°РґР°РЅРёСЏ</button>
        <button class="tab ${tab==='responses'?'active':''}" data-tab="responses">РњРѕРё РѕС‚РєР»РёРєРё</button>
        <button class="tab ${tab==='transactions'?'active':''}" data-tab="transactions">РўСЂР°РЅР·Р°РєС†РёРё</button>
      </div>
      <div id="tabContent">
        ${tab==='orders'    ? meOrders(myOrders, me) : ''}
        ${tab==='services'  ? meServices(myServices, me) : ''}
        ${tab==='tasks'     ? meTasks(myTasks, me) : ''}
        ${tab==='responses' ? meResponses(myResponses, me) : ''}
        ${tab==='transactions' ? '<div id="myTransactions"><div class="muted" style="text-align:center;padding:20px">Р—Р°РіСЂСѓР·РєР°...</div></div>' : ''}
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
  const color = overdue ? '#dc2626' : (pct >= 80 ? '#ea580c' : (pct >= 50 ? '#d97706' : '#16a34a'));
  const text = overdue ? 'вЏі РђРІС‚Рѕ-Р·Р°РєСЂС‹С‚РёРµ РІС‹РїРѕР»РЅСЏРµС‚СЃСЏвЂ¦' : formatCountdown(ms);
  const remaining = overdue ? '' : 'РґРѕ Р°РІС‚Рѕ-Р·Р°РєСЂС‹С‚РёСЏ';
  const hint = isFree
    ? `РљР»РёРµРЅС‚ РґРѕР»Р¶РµРЅ РїСЂРёРЅСЏС‚СЊ СЂР°Р±РѕС‚Сѓ${overdue ? ' (РІСЂРµРјСЏ РІС‹С€Р»Рѕ)' : ' РґРѕ ' + fmtDateTime(o.autoCloseAt)}, РёРЅР°С‡Рµ Р·Р°РєР°Р· Р·Р°РєСЂРѕРµС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё Рё РґРµРЅСЊРіРё РїРµСЂРµРІРµРґСѓС‚СЃСЏ РІР°Рј.`
    : `Р•СЃР»Рё РЅРµ РїСЂРёРјРµС‚Рµ СЂР°Р±РѕС‚Сѓ${overdue ? ' (РІСЂРµРјСЏ РІС‹С€Р»Рѕ)' : ' РґРѕ ' + fmtDateTime(o.autoCloseAt)}, Р·Р°РєР°Р· Р·Р°РєСЂРѕРµС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё РІ РїРѕР»СЊР·Сѓ РёСЃРїРѕР»РЅРёС‚РµР»СЏ. РњРѕР¶РЅРѕ РѕС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ.`;
  return `
    <div class="auto-close-banner" data-deadline="${o.autoCloseAt}" style="margin-top:8px;padding:10px 12px;border-radius:8px;background:${overdue?'#fee2e2':'#fffbeb'};border:1px solid ${overdue?'#fecaca':'#fde68a'};font-size:13px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="color:${color}">вљЎ ${text} ${remaining}</strong>
        <span class="auto-close-banner-meta" style="color:${color};font-size:12px">${overdue ? 'РїСЂРѕРІРµСЂСЏРµРјвЂ¦' : pct + '%'}</span>
      </div>
      <div style="height:6px;background:#fde68a;border-radius:3px;margin-top:6px;overflow:hidden">
        <div class="auto-close-bar" style="width:${pct}%;height:100%;background:${color};transition:width .3s"></div>
      </div>
      <div class="small" style="margin-top:6px;color:#92400e">${esc(hint)}</div>
    </div>`;
}
export function meOrders(orders, me){
  if (!orders.length) return emptyState('Р—Р°РєР°Р·РѕРІ РїРѕРєР° РЅРµС‚');
  const statusLabels = {
    created:'РћР¶РёРґР°РµС‚ РѕРїР»Р°С‚С‹', paid_escrow:'РћРїР»Р°С‡РµРЅРѕ (СЌСЃРєСЂРѕСѓ)',
    in_progress:'Р’ СЂР°Р±РѕС‚Рµ', under_review:'РќР° РїСЂРѕРІРµСЂРєРµ',
    completed:'Р—Р°РІРµСЂС€С‘РЅ', cancelled:'РћС‚РјРµРЅС‘РЅ', disputed:'РЎРїРѕСЂ',
  };
  const statusHints = {
    created:'РћРїР»Р°С‚РёС‚Рµ Р·Р°РєР°Р· С‡РµСЂРµР· PayGate',
    paid_escrow:'РЎСЂРµРґСЃС‚РІР° РІ СЌСЃРєСЂРѕСѓ. РћР¶РёРґР°Р№С‚Рµ РЅР°С‡Р°Р»Р° СЂР°Р±РѕС‚С‹.',
    in_progress:'РСЃРїРѕР»РЅРёС‚РµР»СЊ СЂР°Р±РѕС‚Р°РµС‚ РЅР°Рґ Р·Р°РєР°Р·РѕРј.',
    under_review:'РСЃРїРѕР»РЅРёС‚РµР»СЊ СЃРґР°Р» СЂР°Р±РѕС‚Сѓ. РџСЂРѕРІРµСЂСЊС‚Рµ Рё РїСЂРёРјРёС‚Рµ.',
    completed:'Р—Р°РєР°Р· Р·Р°РІРµСЂС€С‘РЅ. РћСЃС‚Р°РІСЊС‚Рµ РѕС‚Р·С‹РІ!',
    cancelled:'Р—Р°РєР°Р· РѕС‚РјРµРЅС‘РЅ. РЎСЂРµРґСЃС‚РІР° РІРѕР·РІСЂР°С‰РµРЅС‹.',
    disputed:'РћС‚РєСЂС‹С‚ СЃРїРѕСЂ. РђРґРјРёРЅ СЂР°Р·Р±РµСЂС‘С‚СЃСЏ.',
  };
  const html = orders.map(o => {
    const isFree = me.id === o.freelancerId;
    const other = App.user(isFree ? o.clientId : o.freelancerId);
    const canPay = !isFree && o.status === 'created';
    const canStart = isFree && o.status === 'paid_escrow';
    const canDeliver = isFree && (o.status === 'in_progress' || o.status === 'under_review');
    const canApprove = !isFree && o.status === 'under_review';
    const canDispute = o.status === 'paid_escrow' || o.status === 'in_progress' || o.status === 'under_review';
    const canCancel = o.status !== 'completed' && o.status !== 'cancelled' && o.status !== 'disputed';
    const canReviewClient = isFree && o.status === 'completed' && !App.state.reviews.some(r => r.orderId === o.id && r.reviewerId === me.id && r.targetRole === 'client');
    const canReviewFl = !isFree && o.status === 'completed' && !App.state.reviews.some(r => r.orderId === o.id && r.reviewerId === me.id && r.targetRole === 'freelancer');
    const statusColor = {
      created:'#fef3c7,#92400e', paid_escrow:'#d1fae5,#065f46',
      in_progress:'#e5e7eb,#374151', under_review:'#f3e8ff,#6b21a8',
      completed:'#d1fae5,#065f46', cancelled:'#fee2e2,#991b1c',
      disputed:'#fef3c7,#b45309',
    };
    const [bg, fg] = (statusColor[o.status]||'#e6e9ee,#1f2937').split(',');
    const escrowBadge = o.escrowAmount > 0 && o.status !== 'completed' && o.status !== 'cancelled'
      ? `<span class="chip" style="background:#dbeafe;color:#1d4ed8;font-size:11px">рџ›ЎпёЏ Р­СЃРєСЂРѕСѓ ${fmtMoney(o.escrowAmount)}</span>` : '';
    const autoClosedBadge = o.closedAt && o.status === 'completed'
      ? `<span class="chip" style="background:#fef3c7;color:#92400e;font-size:11px">вљЎ РђРІС‚Рѕ-Р·Р°РєСЂС‹С‚</span>` : '';
    const deliverLabel = o.status === 'under_review' ? 'рџ”Ѓ РЎРґР°С‚СЊ Р·Р°РЅРѕРІРѕ' : 'рџ“¤ РЎРґР°Р» СЂР°Р±РѕС‚Сѓ';
    return `
      <div class="list-card" style="margin-bottom:10px">
        ${aviHTML(other)}
        <div class="body">
          <div class="title">${esc(o.title)}</div>
          <div class="meta">
            <span class="card-badge" style="background:${bg};color:${fg}">${statusLabels[o.status]||o.status}</span>
            ${escrowBadge}
            ${autoClosedBadge}
            <span>${isFree?'Р—Р°РєР°Р·С‡РёРє':'РСЃРїРѕР»РЅРёС‚РµР»СЊ'}: <b>${esc(other?other.name:'вЂ”')}</b></span>
            <span>${fmtDateTime(o.createdAt)}</span>
          </div>
          <div class="muted small" style="margin-top:4px">${statusHints[o.status]||''}</div>
          ${autoCloseBannerHTML(o, isFree)}
          ${o.disputeReason ? `<div class="small" style="margin-top:4px;color:#b45309">вљ  РџСЂРёС‡РёРЅР° СЃРїРѕСЂР°: ${esc(o.disputeReason)}</div>` : ''}
          <div class="time-tracking small muted" data-order="${o.id}" style="margin-top:4px;font-size:11px"></div>
          ${App.state.reviews.filter(r=>r.orderId===o.id).map(r=>`<span>в… ${r.rating}</span>`).join('')}
        </div>
        <div class="right">
          <div class="price">${fmtMoney(o.price)}</div>
          <div class="row" style="gap:6px">
            ${canPay   ? `<button class="btn-primary btn-sm" data-pay="${o.id}">рџ’і РћРїР»Р°С‚РёС‚СЊ</button>`:''}
            ${canStart  ? `<button class="btn-primary btn-sm" data-status="${o.id}|in_progress">вњ… РџСЂРёРЅСЏС‚СЊ РІ СЂР°Р±РѕС‚Сѓ</button>`:''}
            ${canDeliver ? `<button class="btn-primary btn-sm" data-deliver="${o.id}">${deliverLabel}</button>`:''}
            ${canApprove ? `<button class="btn-primary btn-sm" data-accept="${o.id}">вњ” РџСЂРёРЅСЏС‚СЊ Рё Р·Р°РІРµСЂС€РёС‚СЊ</button>`:''}
            ${canDispute ? `<button class="btn-outline btn-sm" data-dispute="${o.id}" style="color:#b45309;border-color:#b45309">вљ  РћСЃРїРѕСЂРёС‚СЊ</button>` : ''}
            ${canReviewFl ? `<button class="btn-primary btn-sm" data-review="${o.id}|freelancer">РћСЃС‚Р°РІРёС‚СЊ РѕС‚Р·С‹РІ</button>`:''}
            ${canReviewClient ? `<button class="btn-outline btn-sm" data-review="${o.id}|client">РћС†РµРЅРёС‚СЊ Р·Р°РєР°Р·С‡РёРєР°</button>`:''}
            ${o.chatId || true ? `<button class="btn-outline btn-sm" data-msg-user="${other.id}">рџ’¬ Р§Р°С‚</button>` : ''}
            ${(canStart || canDeliver || o.status === 'in_progress' || o.status === 'under_review') && isFree ? `<button class="btn-outline btn-sm timer-btn" data-timer="${o.id}" data-running="${localStorage.getItem('timer_'+o.id) ? '1' : '0'}">${localStorage.getItem('timer_'+o.id) ? 'вЏ№ РЎС‚РѕРї' : 'вЏ± РЎС‚Р°СЂС‚'}</button>` : ''}
          </div>
        </div>
      </div>`;
  }).join('');
  return '<div class="stagger-list">' + html + '</div>';
}
export function meServices(services, me){
  return `
    <div class="row" style="margin-bottom:10px;justify-content:flex-end">
      <button class="btn-primary btn-sm" id="btnNewService">+ Р”РѕР±Р°РІРёС‚СЊ СѓСЃР»СѓРіСѓ</button>
    </div>
    ${services.length ? `<div class="svc-grid stagger-list">${services.map(s => `${serviceCard(s)}`).join('')}</div>` : emptyState('Р’С‹ РµС‰С‘ РЅРµ РґРѕР±Р°РІРёР»Рё СѓСЃР»СѓРіРё')}
  `;
}
export function meTasks(tasks, me){
  return `
    <div class="row" style="margin-bottom:10px;justify-content:flex-end">
      <button class="btn-primary btn-sm" id="btnNewTask">+ Р Р°Р·РјРµСЃС‚РёС‚СЊ Р·Р°РґР°РЅРёРµ</button>
    </div>
    ${tasks.length ? `<div class="stagger-list">${tasks.map(t => taskCard(t)).join('')}</div>` : emptyState('Р’С‹ РµС‰С‘ РЅРµ СЂР°Р·РјРµС‰Р°Р»Рё Р·Р°РґР°РЅРёР№')}
  `;
}
export function meResponses(rs, me){
  if (!rs.length) return emptyState('РћС‚РєР»РёРєРѕРІ РїРѕРєР° РЅРµС‚');
  return rs.map(r => {
    const t = App.task(r.taskId); if (!t) return '';
    const u = App.user(t.clientId);
    return `<div class="list-card">
      ${aviHTML(u)}
      <div class="body">
        <div class="title" data-go="/task/${t.id}">${esc(t.title)}</div>
        <div class="meta"><span>Р—Р°РєР°Р·С‡РёРє: <b>${esc(u?u.name:'вЂ”')}</b></span><span>${fmtDateTime(r.createdAt)}</span></div>
        <div style="margin-top:6px;color:#1f2937">${esc(r.message)}</div>
      </div>
      <div class="right">
        <div class="price">${fmtMoney(t.budget)}</div>
        ${u ? `<button class="btn-outline btn-sm" data-msg-user="${u.id}">РћС‚РєСЂС‹С‚СЊ С‡Р°С‚</button>` : ''}
      </div>
    </div>`;
  }).join('');
}
const INFO_PAGES = {
  'about': {
    title: 'Рћ РїСЂРѕРµРєС‚Рµ',
    lead: 'ShiLOT вЂ” СЌС‚Рѕ СЂРѕСЃСЃРёР№СЃРєРёР№ С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃ РЅРѕРІРѕРіРѕ РїРѕРєРѕР»РµРЅРёСЏ, РіРґРµ РІСЃС‚СЂРµС‡Р°СЋС‚СЃСЏ Р·Р°РєР°Р·С‡РёРєРё Рё РёСЃРїРѕР»РЅРёС‚РµР»Рё РёР· СЃР°РјС‹С… СЂР°Р·РЅС‹С… РїСЂРѕС„РµСЃСЃРёР№.',
    body: `
      <p>РњС‹ РґРµР»Р°РµРј СЃРґРµР»РєРё РјРµР¶РґСѓ С„СЂРёР»Р°РЅСЃРµСЂР°РјРё Рё Р·Р°РєР°Р·С‡РёРєР°РјРё РїСЂРѕСЃС‚С‹РјРё, Р±С‹СЃС‚СЂС‹РјРё Рё РїРѕРЅСЏС‚РЅС‹РјРё. Р—Р°РєР°Р·С‡РёРє РїРѕР»СѓС‡Р°РµС‚ РёСЃРїРѕР»РЅРёС‚РµР»СЏ Р·Р° РїР°СЂСѓ РєР»РёРєРѕРІ, С„СЂРёР»Р°РЅСЃРµСЂ вЂ” СЃС‚Р°Р±РёР»СЊРЅС‹Р№ РїРѕС‚РѕРє Р·Р°РєР°Р·РѕРІ Рё РїРѕРЅСЏС‚РЅС‹Рµ РїСЂР°РІРёР»Р° СЂР°Р±РѕС‚С‹.</p>
      <h3>РќР°С€Рё РїСЂРёРЅС†РёРїС‹</h3>
      <ul>
        <li><b>РџСЂРѕР·СЂР°С‡РЅРѕСЃС‚СЊ.</b> Р¦РµРЅР° Рё СЃСЂРѕРєРё РІРёРґРЅС‹ РґРѕ РЅР°С‡Р°Р»Р° СЂР°Р±РѕС‚С‹ вЂ” РЅРёРєР°РєРёС… СЃРєСЂС‹С‚С‹С… РїР»Р°С‚РµР¶РµР№.</li>
        <li><b>РЎРєРѕСЂРѕСЃС‚СЊ.</b> РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° Р·Р°РґР°РЅРёРµ РёР»Рё Р·Р°РєР°Р·Р°С‚СЊ СѓСЃР»СѓРіСѓ РјРѕР¶РЅРѕ Р·Р° РјРёРЅСѓС‚Сѓ.</li>
        <li><b>Р”РѕРІРµСЂРёРµ.</b> Р РµР№С‚РёРЅРіРё Рё РѕС‚Р·С‹РІС‹ РїРѕРјРѕРіР°СЋС‚ РїСЂРёРЅРёРјР°С‚СЊ РІР·РІРµС€РµРЅРЅС‹Рµ СЂРµС€РµРЅРёСЏ.</li>
      </ul>
      <h3>Р§С‚Рѕ Сѓ РЅР°СЃ РµСЃС‚СЊ</h3>
      <ul>
        <li><a href="/tavern" data-link>РўР°РІРµСЂРЅР° РїСЂРѕРµРєС‚РѕРІ</a> вЂ” Р·Р°РєР°Р·С‡РёРєРё РїСѓР±Р»РёРєСѓСЋС‚ Р·Р°РґР°С‡Рё, С„СЂРёР»Р°РЅСЃРµСЂС‹ РѕС‚РєР»РёРєР°СЋС‚СЃСЏ.</li>
        <li><a href="/services" data-link>РњР°РіР°Р·РёРЅ СѓСЃР»СѓРі</a> вЂ” РіРѕС‚РѕРІС‹Рµ РїСЂРµРґР»РѕР¶РµРЅРёСЏ РѕС‚ РёСЃРїРѕР»РЅРёС‚РµР»РµР№ РїРѕ С„РёРєСЃРёСЂРѕРІР°РЅРЅРѕР№ С†РµРЅРµ.</li>
        <li>Р›РёС‡РЅС‹Р№ РєР°Р±РёРЅРµС‚ СЃ Р·Р°РєР°Р·Р°РјРё, СѓСЃР»СѓРіР°РјРё, РјРµС‚СЂРёРєР°РјРё Рё РѕС‚Р·С‹РІР°РјРё.</li>
        <li>Realtime-С‡Р°С‚ РјРµР¶РґСѓ СЃС‚РѕСЂРѕРЅР°РјРё СЃРґРµР»РєРё.</li>
      </ul>
    `,
  },
  'terms': {
    title: 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРµ СЃРѕРіР»Р°С€РµРЅРёРµ',
    lead: 'РСЃРїРѕР»СЊР·СѓСЏ СЃРµСЂРІРёСЃ ShiLOT, РІС‹ СЃРѕРіР»Р°С€Р°РµС‚РµСЃСЊ СЃ СѓСЃР»РѕРІРёСЏРјРё РЅРёР¶Рµ.',
    body: `
      <h3>1. РћР±С‰РёРµ РїРѕР»РѕР¶РµРЅРёСЏ</h3>
      <p>РќР°СЃС‚РѕСЏС‰РµРµ СЃРѕРіР»Р°С€РµРЅРёРµ СЂРµРіСѓР»РёСЂСѓРµС‚ РѕС‚РЅРѕС€РµРЅРёСЏ РјРµР¶РґСѓ РћРћРћ В«ShiLOTВ» (РґР°Р»РµРµ вЂ” В«СЃРµСЂРІРёСЃВ») Рё РїРѕР»СЊР·РѕРІР°С‚РµР»РµРј вЂ” Р·Р°РєР°Р·С‡РёРєРѕРј РёР»Рё РёСЃРїРѕР»РЅРёС‚РµР»РµРј вЂ” РїСЂРё РёСЃРїРѕР»СЊР·РѕРІР°РЅРёРё РїР»Р°С‚С„РѕСЂРјС‹.</p>
      <h3>2. РџСЂР°РІР° Рё РѕР±СЏР·Р°РЅРЅРѕСЃС‚Рё</h3>
      <p>РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ РѕР±СЏР·СѓРµС‚СЃСЏ СЂР°Р·РјРµС‰Р°С‚СЊ РґРѕСЃС‚РѕРІРµСЂРЅСѓСЋ РёРЅС„РѕСЂРјР°С†РёСЋ, СЃРѕР±Р»СЋРґР°С‚СЊ СѓСЃР»РѕРІРёСЏ СЃРґРµР»РѕРє Рё Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІРѕ Р Р¤. РЎРµСЂРІРёСЃ РѕР±СЏР·СѓРµС‚СЃСЏ РѕР±РµСЃРїРµС‡РёРІР°С‚СЊ СЃС‚Р°Р±РёР»СЊРЅСѓСЋ СЂР°Р±РѕС‚Сѓ РїР»Р°С‚С„РѕСЂРјС‹ Рё СЃРѕС…СЂР°РЅРЅРѕСЃС‚СЊ РґР°РЅРЅС‹С….</p>
      <h3>3. РЎРґРµР»РєРё Рё СЂР°СЃС‡С‘С‚С‹</h3>
      <p>Р’СЃРµ СЃРґРµР»РєРё Р·Р°РєР»СЋС‡Р°СЋС‚СЃСЏ РЅР°РїСЂСЏРјСѓСЋ РјРµР¶РґСѓ Р·Р°РєР°Р·С‡РёРєРѕРј Рё РёСЃРїРѕР»РЅРёС‚РµР»РµРј. РЎРµСЂРІРёСЃ РЅРµ РЅРµСЃС‘С‚ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚Рё Р·Р° РїСЂРµРґРјРµС‚ СЃРґРµР»РєРё Рё РєР°С‡РµСЃС‚РІРѕ РёСЃРїРѕР»РЅРµРЅРёСЏ, РЅРѕ РїСЂРµРґРѕСЃС‚Р°РІР»СЏРµС‚ РёРЅСЃС‚СЂСѓРјРµРЅС‚С‹ РґР»СЏ СЂР°Р·СЂРµС€РµРЅРёСЏ СЃРїРѕСЂРѕРІ.</p>
      <h3>4. РћС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚СЊ</h3>
      <p>РЎРµСЂРІРёСЃ РЅРµ РЅРµСЃС‘С‚ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚Рё Р·Р° РїСЂСЏРјС‹Рµ РёР»Рё РєРѕСЃРІРµРЅРЅС‹Рµ СѓР±С‹С‚РєРё, РІРѕР·РЅРёРєС€РёРµ РІ СЂРµР·СѓР»СЊС‚Р°С‚Рµ РёСЃРїРѕР»СЊР·РѕРІР°РЅРёСЏ РїР»Р°С‚С„РѕСЂРјС‹, Р·Р° РёСЃРєР»СЋС‡РµРЅРёРµРј СЃР»СѓС‡Р°РµРІ, РїСЂСЏРјРѕ РїСЂРµРґСѓСЃРјРѕС‚СЂРµРЅРЅС‹С… Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІРѕРј.</p>
      <h3>5. РР·РјРµРЅРµРЅРёСЏ</h3>
      <p>РЎРµСЂРІРёСЃ РјРѕР¶РµС‚ РёР·РјРµРЅСЏС‚СЊ СѓСЃР»РѕРІРёСЏ СЃРѕРіР»Р°С€РµРЅРёСЏ. РђРєС‚СѓР°Р»СЊРЅР°СЏ РІРµСЂСЃРёСЏ РїСѓР±Р»РёРєСѓРµС‚СЃСЏ РЅР° СЌС‚РѕР№ СЃС‚СЂР°РЅРёС†Рµ.</p>
    `,
  },
  'privacy': {
    title: 'РџРѕР»РёС‚РёРєР° РєРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚Рё',
    lead: 'РњС‹ СѓРІР°Р¶Р°РµРј РІР°С€Сѓ РїСЂРёРІР°С‚РЅРѕСЃС‚СЊ Рё РѕР±СЂР°Р±Р°С‚С‹РІР°РµРј РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹Рµ РґР°РЅРЅС‹Рµ РІ СЃРѕРѕС‚РІРµС‚СЃС‚РІРёРё СЃ С‚СЂРµР±РѕРІР°РЅРёСЏРјРё Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІР° Р Р¤.',
    body: `
      <h3>РљР°РєРёРµ РґР°РЅРЅС‹Рµ РјС‹ СЃРѕР±РёСЂР°РµРј</h3>
      <ul>
        <li>Email Рё РёРјСЏ вЂ” РїСЂРё СЂРµРіРёСЃС‚СЂР°С†РёРё.</li>
        <li>РђРІР°С‚Р°СЂ, Р±РёРѕ, СЃРїРµС†РёР°Р»РёР·Р°С†РёСЏ вЂ” РµСЃР»Рё РІС‹ РёС… СѓРєР°Р·Р°Р»Рё.</li>
        <li>РЎРѕРґРµСЂР¶РёРјРѕРµ Р·Р°РґР°РЅРёР№, СѓСЃР»СѓРі, СЃРѕРѕР±С‰РµРЅРёР№ Рё РѕС‚РєР»РёРєРѕРІ.</li>
        <li>РўРµС…РЅРёС‡РµСЃРєРёРµ РґР°РЅРЅС‹Рµ: РІСЂРµРјСЏ РѕРЅР»Р°Р№РЅ, IP-Р°РґСЂРµСЃ СЃРµСЃСЃРёРё.</li>
      </ul>
      <h3>Р—Р°С‡РµРј СЌС‚Рѕ РЅСѓР¶РЅРѕ</h3>
      <ul>
        <li>РћР±РµСЃРїРµС‡РёС‚СЊ СЂР°Р±РѕС‚Сѓ РїР»Р°С‚С„РѕСЂРјС‹ (РІС…РѕРґ, РїСЂРѕС„РёР»СЊ, СЃРґРµР»РєРё, С‡Р°С‚).</li>
        <li>РџСЂРµРґРѕС‚РІСЂР°С‰Р°С‚СЊ Р·Р»РѕСѓРїРѕС‚СЂРµР±Р»РµРЅРёСЏ Рё РѕР±РµСЃРїРµС‡РёРІР°С‚СЊ Р±РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ.</li>
        <li>РЈР»СѓС‡С€Р°С‚СЊ РїСЂРѕРґСѓРєС‚ РЅР° РѕСЃРЅРѕРІРµ Р°РіСЂРµРіРёСЂРѕРІР°РЅРЅРѕР№ СЃС‚Р°С‚РёСЃС‚РёРєРё.</li>
      </ul>
      <h3>РџРµСЂРµРґР°С‡Р° С‚СЂРµС‚СЊРёРј Р»РёС†Р°Рј</h3>
      <p>РњС‹ РЅРµ РїСЂРѕРґР°С‘Рј Рё РЅРµ РїРµСЂРµРґР°С‘Рј РІР°С€Рё РґР°РЅРЅС‹Рµ С‚СЂРµС‚СЊРёРј Р»РёС†Р°Рј, Р·Р° РёСЃРєР»СЋС‡РµРЅРёРµРј СЃР»СѓС‡Р°РµРІ, РїСЂСЏРјРѕ С‚СЂРµР±СѓРµРјС‹С… Р·Р°РєРѕРЅРѕРј РёР»Рё РЅРµРѕР±С…РѕРґРёРјС‹С… РґР»СЏ СЂР°Р±РѕС‚С‹ РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂС‹ (Supabase РґР»СЏ С…СЂР°РЅРµРЅРёСЏ РґР°РЅРЅС‹С… Рё Р°СѓС‚РµРЅС‚РёС„РёРєР°С†РёРё).</p>
      <h3>РљР°Рє СѓРґР°Р»РёС‚СЊ РґР°РЅРЅС‹Рµ</h3>
      <p>РќР°РїРёС€РёС‚Рµ РЅР°Рј РЅР° <a href="mailto:support@shilot.dev">support@shilot.dev</a> СЃ С‚РµРјРѕР№ В«РЈРґР°Р»РµРЅРёРµ Р°РєРєР°СѓРЅС‚Р°В», Рё РјС‹ СѓРґР°Р»РёРј РІР°С€ РїСЂРѕС„РёР»СЊ Рё СЃРІСЏР·Р°РЅРЅС‹Рµ РґР°РЅРЅС‹Рµ РІ С‚РµС‡РµРЅРёРµ 7 СЂР°Р±РѕС‡РёС… РґРЅРµР№.</p>
    `,
  },
  'how-it-works': {
    title: 'РљР°Рє РЅР°С‡Р°С‚СЊ',
    lead: 'РўСЂРё С€Р°РіР° вЂ” Рё РІС‹ РІРЅСѓС‚СЂРё ShiLOT.',
    body: `
      <ol class="info-steps">
        <li><b>Р РµРіРёСЃС‚СЂР°С†РёСЏ.</b> Email, РёРјСЏ, РІС‹Р±РѕСЂ СЂРѕР»Рё (Р·Р°РєР°Р·С‡РёРє РёР»Рё С„СЂРёР»Р°РЅСЃРµСЂ). РњРѕР¶РЅРѕ РёСЃРїРѕР»СЊР·РѕРІР°С‚СЊ РґРµРјРѕ-Р°РєРєР°СѓРЅС‚ <code>demo@mail.ru / 123456</code>.</li>
        <li><b>РџСЂРѕС„РёР»СЊ.</b> Р—Р°РіСЂСѓР·РёС‚Рµ Р°РІР°С‚Р°СЂ, РѕРїРёС€РёС‚Рµ СЃРїРµС†РёР°Р»РёР·Р°С†РёСЋ Рё РѕРїС‹С‚. Р§РµРј РїРѕРґСЂРѕР±РЅРµРµ вЂ” С‚РµРј РІС‹С€Рµ РґРѕРІРµСЂРёРµ.</li>
        <li><b>Р”РµР№СЃС‚РІРёРµ.</b> Р—Р°РєР°Р·С‡РёРє СЂР°Р·РјРµС‰Р°РµС‚ Р·Р°РґР°РЅРёРµ РёР»Рё Р·Р°РєР°Р·С‹РІР°РµС‚ СѓСЃР»СѓРіСѓ. Р¤СЂРёР»Р°РЅСЃРµСЂ РѕС‚РєР»РёРєР°РµС‚СЃСЏ РЅР° Р·Р°РґР°РЅРёСЏ Рё РїСѓР±Р»РёРєСѓРµС‚ СЃРІРѕРё СѓСЃР»СѓРіРё.</li>
      </ol>
    `,
  },
  'buyers': {
    title: 'РџРѕРєСѓРїР°С‚РµР»СЏРј',
    lead: 'РџРѕР»СѓС‡РёС‚Рµ РёСЃРїРѕР»РЅРёС‚РµР»СЏ Р·Р° РїР°СЂСѓ РєР»РёРєРѕРІ вЂ” Рё РІРѕР·РІСЂР°С‰Р°Р№С‚РµСЃСЊ СЃРЅРѕРІР°, РєРѕРіРґР° РЅСѓР¶РЅРѕ.',
    body: `
      <h3>Р”РІР° СЃРїРѕСЃРѕР±Р° РЅР°Р№С‚Рё РёСЃРїРѕР»РЅРёС‚РµР»СЏ</h3>
      <ol>
        <li><b><a href="/tavern" data-link>Р Р°Р·РјРµСЃС‚РёС‚СЊ Р·Р°РґР°РЅРёРµ</a></b> вЂ” РѕРїРёС€РёС‚Рµ Р·Р°РґР°С‡Сѓ, Р±СЋРґР¶РµС‚ Рё СЃСЂРѕРєРё. Р¤СЂРёР»Р°РЅСЃРµСЂС‹ РїСЂРёС€Р»СЋС‚ РѕС‚РєР»РёРєРё, Р° РІС‹ РІС‹Р±РµСЂРµС‚Рµ Р»СѓС‡С€РµРіРѕ.</li>
        <li><b><a href="/services" data-link>Р—Р°РєР°Р·Р°С‚СЊ РіРѕС‚РѕРІСѓСЋ СѓСЃР»СѓРіСѓ</a></b> вЂ” РІС‹Р±РµСЂРёС‚Рµ РєР°СЂС‚РѕС‡РєСѓ РёР· РјР°РіР°Р·РёРЅР° СѓСЃР»СѓРі Рё РѕРїР»Р°С‚РёС‚Рµ С„РёРєСЃРёСЂРѕРІР°РЅРЅСѓСЋ С†РµРЅСѓ.</li>
      </ol>
    `,
  },
  'freelancers': {
    title: 'Р¤СЂРёР»Р°РЅСЃРµСЂР°Рј',
    lead: 'РЎС‚Р°Р±РёР»СЊРЅС‹Р№ РїРѕС‚РѕРє Р·Р°РєР°Р·РѕРІ Рё РїРѕРЅСЏС‚РЅС‹Рµ РїСЂР°РІРёР»Р° СЂР°Р±РѕС‚С‹.',
    body: `
      <h3>РљР°Рє РЅР°С‡Р°С‚СЊ Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ</h3>
      <ol>
        <li>Р—Р°СЂРµРіРёСЃС‚СЂРёСЂСѓР№С‚РµСЃСЊ Рё РІС‹Р±РµСЂРёС‚Рµ СЂРѕР»СЊ В«Р¤СЂРёР»Р°РЅСЃРµСЂВ».</li>
        <li>Р—Р°РїРѕР»РЅРёС‚Рµ РїСЂРѕС„РёР»СЊ: СЃРїРµС†РёР°Р»РёР·Р°С†РёСЏ, Р±РёРѕ, Р°РІР°С‚Р°СЂ.</li>
        <li>РћРїСѓР±Р»РёРєСѓР№С‚Рµ 1вЂ“3 СѓСЃР»СѓРіРё РІ РјР°РіР°Р·РёРЅРµ вЂ” СЌС‚Рѕ РІР°С€Р° РІРёС‚СЂРёРЅР°.</li>
        <li>РћС‚РєР»РёРєР°Р№С‚РµСЃСЊ РЅР° Р·Р°РґР°РЅРёСЏ РЅР° Р±РёСЂР¶Рµ.</li>
      </ol>
    `,
  },
};
export { INFO_PAGES };
export function viewInfo(slug){
  const page = INFO_PAGES[slug];
  if (!page) return notFound('РЎС‚СЂР°РЅРёС†Р° РЅРµ РЅР°Р№РґРµРЅР°');
  return `
    <div class="container info-shell">
      <a class="info-back" href="/home" data-link>в†ђ РќР° РіР»Р°РІРЅСѓСЋ</a>
      <article class="info-page card">
        <h1>${esc(page.title)}</h1>
        <p class="info-lead">${esc(page.lead)}</p>
        <div class="info-body">${page.body}</div>
      </article>
    </div>
  `;
}

/* ==========================================================================
   INFO PAGES V2 вЂ” PREMIUM INFO PAGES + REFERRAL PROGRAM
   ========================================================================== */

const INFO_PAGES_DATA = {
  'about': {
    title: 'Рћ РїСЂРѕРµРєС‚Рµ ShiLOT',
    subtitle: 'Р¤СЂРёР»Р°РЅСЃ-РїР»Р°С‚С„РѕСЂРјР° РЅРѕРІРѕРіРѕ РїРѕРєРѕР»РµРЅРёСЏ',
    sections: [
      { title: 'РќР°С€Р° РјРёСЃСЃРёСЏ', content: 'РњС‹ СЃРѕР·РґР°РµРј РґРµС†РµРЅС‚СЂР°Р»РёР·РѕРІР°РЅРЅСѓСЋ, РїСЂРѕР·СЂР°С‡РЅСѓСЋ Рё Р±РµР·РѕРїР°СЃРЅСѓСЋ СЌРєРѕСЃРёСЃС‚РµРјСѓ РґР»СЏ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ РїРѕ РІСЃРµРјСѓ РјРёСЂСѓ. РќРёРєР°РєРёС… СЃРєСЂС‹С‚С‹С… РєРѕРјРёСЃСЃРёР№, РїРѕР»РЅР°СЏ Р°РІС‚РѕРЅРѕРјРёСЏ Р±Р»Р°РіРѕРґР°СЂСЏ СЃРјР°СЂС‚-Р»РѕРіРёРєРµ Supabase RLS.' },
      { title: 'РџРѕС‡РµРјСѓ ShiLOT?', content: 'РњС‹ РѕС‚РєР°Р·Р°Р»РёСЃСЊ РѕС‚ С‚СЏР¶РµР»С‹С… С„СЂРµР№РјРІРѕСЂРєРѕРІ РІ РїРѕР»СЊР·Сѓ С‡РёСЃС‚РѕРіРѕ Vanilla JS. Р­С‚Рѕ РґРµР»Р°РµС‚ РёРЅС‚РµСЂС„РµР№СЃ РјРіРЅРѕРІРµРЅРЅС‹Рј, Р»РµРіРєРёРј Рё РґРѕСЃС‚СѓРїРЅС‹Рј РЅР° Р»СЋР±РѕРј СѓСЃС‚СЂРѕР№СЃС‚РІРµ Р±РµР· РґРѕР»РіРѕР№ Р·Р°РіСЂСѓР·РєРё.' },
    ],
  },
  'terms': {
    title: 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРµ СЃРѕРіР»Р°С€РµРЅРёРµ',
    subtitle: 'РџСЂР°РІРёР»Р° РёСЃРїРѕР»СЊР·РѕРІР°РЅРёСЏ РїР»Р°С‚С„РѕСЂРјС‹',
    sections: [
      { title: '1. РћР±С‰РёРµ РїРѕР»РѕР¶РµРЅРёСЏ', content: 'Р РµРіРёСЃС‚СЂРёСЂСѓСЏСЃСЊ РЅР° ShiLOT, РІС‹ СЃРѕРіР»Р°С€Р°РµС‚РµСЃСЊ СЃ С‚РµРј, С‡С‚Рѕ РІСЃРµ СЃРґРµР»РєРё СЂРµРіСѓР»РёСЂСѓСЋС‚СЃСЏ РїСЂР°РІРёР»Р°РјРё РїР»Р°С‚С„РѕСЂРјС‹. Р¤СЂРѕРЅС‚РµРЅРґ СЂР°Р±РѕС‚Р°РµС‚ РІ СЂРµР¶РёРјРµ Zero Trust, Р±РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ С‚СЂР°РЅР·Р°РєС†РёР№ РіР°СЂР°РЅС‚РёСЂРѕРІР°РЅР° РЅР° СЃС‚РѕСЂРѕРЅРµ РЎРЈР‘Р”.' },
      { title: '2. РћР±СЏР·Р°РЅРЅРѕСЃС‚Рё СЃС‚РѕСЂРѕРЅ', content: 'РСЃРїРѕР»РЅРёС‚РµР»СЊ РѕР±СЏР·СѓРµС‚СЃСЏ РІС‹РїРѕР»РЅСЏС‚СЊ СЂР°Р±РѕС‚Сѓ РєР°С‡РµСЃС‚РІРµРЅРЅРѕ Рё РІ СЃСЂРѕРє. Р—Р°РєР°Р·С‡РёРє РѕР±СЏР·СѓРµС‚СЃСЏ СЃРІРѕРµРІСЂРµРјРµРЅРЅРѕ РѕРїР»Р°С‡РёРІР°С‚СЊ РїСЂРёРЅСЏС‚СѓСЋ СЂР°Р±РѕС‚Сѓ. РџР»Р°С‚С„РѕСЂРјР° РЅРµ РЅРµСЃРµС‚ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚Рё Р·Р° РїСЂСЏРјС‹Рµ СЃРѕРіР»Р°С€РµРЅРёСЏ РІРЅРµ СЃРµСЂРІРёСЃР°.' },
    ],
  },
  'privacy': {
    title: 'РџРѕР»РёС‚РёРєР° РєРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚Рё',
    subtitle: 'РљР°Рє РјС‹ Р·Р°С‰РёС‰Р°РµРј РІР°С€Рё РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹Рµ РґР°РЅРЅС‹Рµ',
    sections: [
      { title: 'РЎР±РѕСЂ РґР°РЅРЅС‹С…', content: 'РњС‹ СЃРѕР±РёСЂР°РµРј С‚РѕР»СЊРєРѕ РјРёРЅРёРјР°Р»СЊРЅРѕ РЅРµРѕР±С…РѕРґРёРјС‹Р№ РЅР°Р±РѕСЂ РґР°РЅРЅС‹С… РґР»СЏ Р°РІС‚РѕСЂРёР·Р°С†РёРё Рё РїСЂРѕРІРµРґРµРЅРёСЏ С‚СЂР°РЅР·Р°РєС†РёР№ (Email, РРјСЏ, РјРµС‚Р°РґР°РЅРЅС‹Рµ РїСЂРѕС„РёР»СЏ). Р’Р°С€Рё РїР°СЂРѕР»Рё С…РµС€РёСЂСѓСЋС‚СЃСЏ Р°Р»РіРѕСЂРёС‚РјР°РјРё Supabase Auth.' },
      { title: 'Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ РїРµСЂРµРґР°С‡Рё', content: 'Р’СЃРµ РґР°РЅРЅС‹Рµ РїРµСЂРµРґР°СЋС‚СЃСЏ РїРѕ Р·Р°С€РёС„СЂРѕРІР°РЅРЅС‹Рј РїСЂРѕС‚РѕРєРѕР»Р°Рј HTTPS Рё SSL РЅР°РїСЂСЏРјСѓСЋ РІ РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂСѓ Р±Р°Р·С‹ РґР°РЅРЅС‹С… Supabase.' },
    ],
  },
  'careers': {
    title: 'РљР°СЂСЊРµСЂР° РІ ShiLOT',
    subtitle: 'РџСЂРёСЃРѕРµРґРёРЅСЏР№С‚РµСЃСЊ Рє РЅР°С€РµР№ СЂР°СЃРїСЂРµРґРµР»РµРЅРЅРѕР№ РєРѕРјР°РЅРґРµ',
    sections: [
      { title: 'РњС‹ РІ РїРѕРёСЃРєРµ С‚Р°Р»Р°РЅС‚РѕРІ', content: 'РС‰РµРј Senior JS-СЂР°Р·СЂР°Р±РѕС‚С‡РёРєРѕРІ, СЃРёСЃС‚РµРјРЅС‹С… Р°СЂС…РёС‚РµРєС‚РѕСЂРѕРІ PostgreSQL Рё UI/UX РґРёР·Р°Р№РЅРµСЂРѕРІ, РІР»СЋР±Р»РµРЅРЅС‹С… РІ РјРёРЅРёРјР°Р»РёР·Рј Рё СЃРєРѕСЂРѕСЃС‚СЊ.' },
      { title: 'РЈСЃР»РѕРІРёСЏ СЂР°Р±РѕС‚С‹', content: '100% СѓРґР°Р»РµРЅРєР°, РіРёР±РєРёР№ РіСЂР°С„РёРє, РѕРїР»Р°С‚Р° РІ СЃС‚Р°Р±РёР»СЊРЅРѕР№ РІР°Р»СЋС‚Рµ, РѕС‚СЃСѓС‚СЃС‚РІРёРµ Р±СЋСЂРѕРєСЂР°С‚РёРё Рё Р±РµСЃРєРѕРЅРµС‡РЅС‹С… СЃРѕР·РІРѕРЅРѕРІ.' },
    ],
  },
  'habr': {
    title: 'ShiLOT РЅР° РҐР°Р±СЂРµ',
    subtitle: 'РќР°С€ С‚РµС…РЅРёС‡РµСЃРєРёР№ Р±Р»РѕРі Рё РєРµР№СЃС‹',
    sections: [
      { title: 'РџРѕС‡РµРјСѓ РјС‹ РїРёС€РµРј РЅР° РҐР°Р±СЂ?', content: 'РњС‹ РґРµР»РёРјСЃСЏ СѓРЅРёРєР°Р»СЊРЅС‹Рј РѕРїС‹С‚РѕРј СЂР°Р·СЂР°Р±РѕС‚РєРё РІС‹СЃРѕРєРѕРЅР°РіСЂСѓР¶РµРЅРЅРѕРіРѕ SPA Р±РµР· РµРґРёРЅРѕРіРѕ С€Р°РіР° СЃР±РѕСЂРєРё, СЃРµРєСЂРµС‚Р°РјРё РїРѕСЃС‚СЂРѕРµРЅРёСЏ RLS РїРѕР»РёС‚РёРє РЅР° PostgreSQL Рё РѕРїС‚РёРјРёР·Р°С†РёРё Supabase.' },
      { title: 'РџРѕРїСѓР»СЏСЂРЅС‹Рµ СЃС‚Р°С‚СЊРё', content: 'Р§РёС‚Р°Р№С‚Рµ РЅР°С€Рё СЂР°Р·Р±РѕСЂС‹: В«РљР°Рє РІС‹Р¶Р°С‚СЊ РјР°РєСЃРёРјСѓРј РёР· Vanilla JSВ», В«Zero Trust Р°СЂС…РёС‚РµРєС‚СѓСЂР° РІРѕ С„СЂРёР»Р°РЅСЃРµВ», В«РќР°С€ РїСѓС‚СЊ Рє РїРµСЂРІРѕРјСѓ РјРёР»Р»РёРѕРЅСѓ С‚СЂР°РЅР·Р°РєС†РёР№В».' },
    ],
  },
  'cases': {
    title: 'РЈСЃРїРµС€РЅС‹Рµ РљРµР№СЃС‹',
    subtitle: 'РСЃС‚РѕСЂРёРё СѓСЃРїРµС…Р° РЅР°С€РёС… РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№',
    sections: [
      { title: 'РљРµР№СЃ: РЎС‚СѓРґРёСЏ РґРёР·Р°Р№РЅР° Р·Р° 3 РґРЅСЏ', content: 'РљР°Рє РєРѕРјР°РЅРґР° РґРёР·Р°Р№РЅРµСЂРѕРІ РёР· 3 С‡РµР»РѕРІРµРє РѕСЂРіР°РЅРёР·РѕРІР°Р»Р° СЂР°Р±РѕС‚Сѓ С‡РµСЂРµР· ShiLOT, СЃРѕРєСЂР°С‚РёР»Р° РёР·РґРµСЂР¶РєРё РЅР° РєРѕРјРёСЃСЃРёРё Р±РёСЂР¶ РЅР° 80% Рё Р·Р°РєСЂС‹Р»Р° РїСЂРѕРµРєС‚ РЅР° $12,000.' },
      { title: 'РљРµР№СЃ: Р Р°Р·СЂР°Р±РѕС‚РєР° РјРѕР±РёР»СЊРЅРѕРіРѕ РїСЂРёР»РѕР¶РµРЅРёСЏ', content: 'РРЅС‚РµРіСЂР°С†РёСЏ Supabase Realtime РїРѕР·РІРѕР»РёР»Р° Р·Р°РєР°Р·С‡РёРєСѓ РєРѕРЅС‚СЂРѕР»РёСЂРѕРІР°С‚СЊ РїСЂРѕС†РµСЃСЃ СЂР°Р·СЂР°Р±РѕС‚РєРё С‡Р°С‚-Р±РѕС‚Р° РІ СЂРµР°Р»СЊРЅРѕРј РІСЂРµРјРµРЅРё, СЃСЌРєРѕРЅРѕРјРёРІ 50 С‡Р°СЃРѕРІ РЅР° РјРµРЅРµРґР¶РјРµРЅС‚Рµ.' },
    ],
  },
  'blog': {
    title: 'Р‘Р»РѕРі РїР»Р°С‚С„РѕСЂРјС‹',
    subtitle: 'РќРѕРІРѕСЃС‚Рё, С‚СЂРµРЅРґС‹ С„СЂРёР»Р°РЅСЃР° Рё РѕР±РЅРѕРІР»РµРЅРёСЏ',
    sections: [
      { title: 'РўСЂРµРЅРґС‹ СѓРґР°Р»РµРЅРЅРѕР№ СЂР°Р±РѕС‚С‹ РІ 2026 РіРѕРґСѓ', content: 'РђРІС‚РѕРјР°С‚РёР·Р°С†РёСЏ СЂСѓС‚РёРЅС‹ СЃ РїРѕРјРѕС‰СЊСЋ РР, РґРµС†РµРЅС‚СЂР°Р»РёР·РѕРІР°РЅРЅС‹Рµ РїР»Р°С‚РµР¶РЅС‹Рµ СЃРёСЃС‚РµРјС‹ Рё СЂРѕСЃС‚ СЃРїСЂРѕСЃР° РЅР° СѓР·РєРѕРїСЂРѕС„РёР»СЊРЅС‹С… СЃРїРµС†РёР°Р»РёСЃС‚РѕРІ.' },
      { title: 'РћР±РЅРѕРІР»РµРЅРёРµ ShiLOT 2.5', content: 'Р’СЃС‚СЂРµС‡Р°Р№С‚Рµ РѕР±РЅРѕРІР»РµРЅРЅС‹Р№ РёРЅС‚РµСЂС„РµР№СЃ, СѓР»СѓС‡С€РµРЅРЅСѓСЋ СЃРёСЃС‚РµРјСѓ РјРіРЅРѕРІРµРЅРЅС‹С… С‡Р°С‚РѕРІ Рё РЅРѕРІСѓСЋ РјРЅРѕРіРѕСѓСЂРѕРІРЅРµРІСѓСЋ СЂРµС„РµСЂР°Р»СЊРЅСѓСЋ РїСЂРѕРіСЂР°РјРјСѓ СЃ РґРѕС…РѕРґРЅРѕСЃС‚СЊСЋ РґРѕ 7%!' },
    ],
  },
  'for-buyers': {
    title: 'РџРѕРєСѓРїР°С‚РµР»СЏРј',
    subtitle: 'РРЅСЃС‚СЂСѓРєС†РёСЏ РґР»СЏ Р·Р°РєР°Р·С‡РёРєРѕРІ СѓСЃР»СѓРі',
    sections: [
      { title: 'РљР°Рє РѕРїСѓР±Р»РёРєРѕРІР°С‚СЊ Р·Р°РєР°Р·?', content: 'РџРµСЂРµР№РґРёС‚Рµ РІ СЂР°Р·РґРµР» РўР°РІРµСЂРЅР°, РЅР°Р¶РјРёС‚Рµ В«РЎРѕР·РґР°С‚СЊ Р·Р°РґР°С‡СѓВ», СѓРєР°Р¶РёС‚Рµ Р±СЋРґР¶РµС‚, РїРѕРґСЂРѕР±РЅРѕРµ РѕРїРёСЃР°РЅРёРµ Рё РґРµРґР»Р°Р№РЅ. РџРµСЂРІС‹Рµ РѕС‚РєР»РёРєРё РїРѕСЏРІСЏС‚СЃСЏ РІ С‚РµС‡РµРЅРёРµ 10 РјРёРЅСѓС‚.' },
      { title: 'Р‘РµР·РѕРїР°СЃРЅР°СЏ СЃРґРµР»РєР°', content: 'Р’Р°С€Рё СЃСЂРµРґСЃС‚РІР° СЂРµР·РµСЂРІРёСЂСѓСЋС‚СЃСЏ РЅР° Р±Р°Р»Р°РЅСЃРµ РїР»Р°С‚С„РѕСЂРјС‹ Рё РїРµСЂРµРІРѕРґСЏС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ С‚РѕРіРѕ, РєР°Рє РІС‹ РїРѕРґС‚РІРµСЂРґРёС‚Рµ СѓСЃРїРµС€РЅРѕРµ РІС‹РїРѕР»РЅРµРЅРёРµ СЂР°Р±РѕС‚С‹.' },
    ],
  },
  'for-freelancers': {
    title: 'Р¤СЂРёР»Р°РЅСЃРµСЂР°Рј',
    subtitle: 'Р’СЃС‘, С‡С‚Рѕ РЅСѓР¶РЅРѕ РґР»СЏ СѓСЃРїРµС€РЅРѕРіРѕ СЃС‚Р°СЂС‚Р°',
    sections: [
      { title: 'РљР°Рє РЅР°С‡Р°С‚СЊ Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ?', content: 'Р—Р°РїРѕР»РЅРёС‚Рµ СЃРІРѕР№ РїСЂРѕС„РёР»СЊ, СѓРєР°Р¶РёС‚Рµ РєР»СЋС‡РµРІС‹Рµ РЅР°РІС‹РєРё Рё РѕС‚РєР»РёРєР°Р№С‚РµСЃСЊ РЅР° РѕС‚РєСЂС‹С‚С‹Рµ Р·Р°РєР°Р·С‹ РІ РўР°РІРµСЂРЅРµ. РљР°С‡РµСЃС‚РІРµРЅРЅРѕРµ РїРѕСЂС‚С„РѕР»РёРѕ СѓРІРµР»РёС‡РёРІР°РµС‚ С€Р°РЅСЃС‹ РІС‹Р±РѕСЂР° РІ 3 СЂР°Р·Р°.' },
      { title: 'РњРѕРјРµРЅС‚Р°Р»СЊРЅС‹Р№ РІС‹РІРѕРґ', content: 'Р—Р°Р±СѓРґСЊС‚Рµ Рѕ РЅРµРґРµР»СЊРЅС‹С… РѕР¶РёРґР°РЅРёСЏС… РІС‹РїР»Р°С‚. РљР°Рє С‚РѕР»СЊРєРѕ Р·Р°РєР°Р·С‡РёРє РїСЂРёРЅРёРјР°РµС‚ СЂР°Р±РѕС‚Сѓ, СЃСЂРµРґСЃС‚РІР° РјРіРЅРѕРІРµРЅРЅРѕ Р·Р°С‡РёСЃР»СЏСЋС‚СЃСЏ РЅР° РІР°С€ Р±Р°Р»Р°РЅСЃ.' },
    ],
  },
  'how-it-works': {
    title: 'РљР°Рє СЌС‚Рѕ СЂР°Р±РѕС‚Р°РµС‚',
    subtitle: 'РџСЂРѕСЃС‚РѕР№ С†РёРєР» РІР·Р°РёРјРѕРґРµР№СЃС‚РІРёСЏ РЅР° ShiLOT',
    sections: [
      { title: '1. РџСѓР±Р»РёРєР°С†РёСЏ Рё РћС‚РєР»РёРє', content: 'Р—Р°РєР°Р·С‡РёРє СЂР°Р·РјРµС‰Р°РµС‚ Р·Р°РґР°С‡Сѓ. РСЃРїРѕР»РЅРёС‚РµР»Рё РїСЂРµРґР»Р°РіР°СЋС‚ СЃРІРѕРё РєР°РЅРґРёРґР°С‚СѓСЂС‹ СЃ СѓРєР°Р·Р°РЅРёРµРј С†РµРЅС‹ Рё СЃСЂРѕРєРѕРІ.' },
      { title: '2. Р’С‹РїРѕР»РЅРµРЅРёРµ Рё РљРѕРЅС‚СЂРѕР»СЊ', content: 'Р—Р°РєР°Р·С‡РёРє РІС‹Р±РёСЂР°РµС‚ РёСЃРїРѕР»РЅРёС‚РµР»СЏ, РѕР±СЃСѓР¶РґР°РµС‚ РґРµС‚Р°Р»Рё РІ С‡Р°С‚Рµ СЂРµР°Р»СЊРЅРѕРіРѕ РІСЂРµРјРµРЅРё. РСЃРїРѕР»РЅРёС‚РµР»СЊ СЃРґР°РµС‚ СЂР°Р±РѕС‚Сѓ.' },
      { title: '3. РћРїР»Р°С‚Р° Рё РћС‚Р·С‹РІС‹', content: 'РЎСЂРµРґСЃС‚РІР° РїРµСЂРµРІРѕРґСЏС‚СЃСЏ РЅР° Р±Р°Р»Р°РЅСЃ РёСЃРїРѕР»РЅРёС‚РµР»СЏ. РЎС‚РѕСЂРѕРЅС‹ РѕР±РјРµРЅРёРІР°СЋС‚СЃСЏ С‡РµСЃС‚РЅС‹РјРё РѕС†РµРЅРєР°РјРё Рё РѕС‚Р·С‹РІР°РјРё.' },
    ],
  },
  'mobile': {
    title: 'РњРѕР±РёР»СЊРЅРѕРµ РїСЂРёР»РѕР¶РµРЅРёРµ',
    subtitle: 'ShiLOT РІСЃРµРіРґР° РїРѕРґ СЂСѓРєРѕР№',
    sections: [
      { title: 'PWA РўРµС…РЅРѕР»РѕРіРёРё', content: 'РќР°С€Рµ РїСЂРёР»РѕР¶РµРЅРёРµ СЏРІР»СЏРµС‚СЃСЏ РїСЂРѕРіСЂРµСЃСЃРёРІРЅС‹Рј РІРµР±-РїСЂРёР»РѕР¶РµРЅРёРµРј (PWA). Р’Р°Рј РЅРµ РЅСѓР¶РЅРѕ СЃРєР°С‡РёРІР°С‚СЊ РµРіРѕ РёР· App Store РёР»Рё Google Play вЂ” РїСЂРѕСЃС‚Рѕ РЅР°Р¶РјРёС‚Рµ В«Р”РѕР±Р°РІРёС‚СЊ РЅР° РіР»Р°РІРЅС‹Р№ СЌРєСЂР°РЅВ» РІ РјРµРЅСЋ Р±СЂР°СѓР·РµСЂР°.' },
      { title: 'РџСЂРµРёРјСѓС‰РµСЃС‚РІР° РјРѕР±РёР»СЊРЅРѕР№ РІРµСЂСЃРёРё', content: 'Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ Рѕ РЅРѕРІС‹С… СЃРѕРѕР±С‰РµРЅРёСЏС… Рё РѕС‚РєР»РёРєР°С…, РѕС„Р»Р°Р№РЅ-РґРѕСЃС‚СѓРї Рє СЃРѕС…СЂР°РЅРµРЅРЅС‹Рј РґРёР°Р»РѕРіР°Рј Рё РїРѕРЅРёР¶РµРЅРЅРѕРµ РїРѕС‚СЂРµР±Р»РµРЅРёРµ С‚СЂР°С„РёРєР°.' },
    ],
  },
  'faq': {
    title: 'Р’РѕРїСЂРѕСЃС‹ Рё РѕС‚РІРµС‚С‹ (FAQ)',
    subtitle: 'Р‘С‹СЃС‚СЂС‹Рµ РѕС‚РІРµС‚С‹ РЅР° РїРѕРїСѓР»СЏСЂРЅС‹Рµ РІРѕРїСЂРѕСЃС‹',
    sections: [
      { title: 'РљР°РєР°СЏ РєРѕРјРёСЃСЃРёСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ?', content: 'Р‘Р°Р·РѕРІР°СЏ РєРѕРјРёСЃСЃРёСЏ РїР»Р°С‚С„РѕСЂРјС‹ СЃРѕСЃС‚Р°РІР»СЏРµС‚ РІСЃРµРіРѕ ' + Math.round(PLATFORM_COMMISSION * 100) + '%. РР· СЌС‚РёС… СЃСЂРµРґСЃС‚РІ РјС‹ С‚Р°РєР¶Рµ РІС‹РїР»Р°С‡РёРІР°РµРј СЂРµС„РµСЂР°Р»СЊРЅС‹Рµ Р±РѕРЅСѓСЃС‹ РІР°С€РёРј РїСЂРёРіР»Р°СЃРёС‚РµР»СЏРј.' },
      { title: 'Р§С‚Рѕ РґРµР»Р°С‚СЊ, РµСЃР»Рё РІРѕР·РЅРёРє СЃРїРѕСЂ?', content: 'Р’С‹ РјРѕР¶РµС‚Рµ РѕС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ РїСЂСЏРјРѕ РІРЅСѓС‚СЂРё РєР°СЂС‚РѕС‡РєРё Р·Р°РєР°Р·Р°. РќР°С€Р° СЃР»СѓР¶Р±Р° РїРѕРґРґРµСЂР¶РєРё РёР·СѓС‡РёС‚ РїРµСЂРµРїРёСЃРєСѓ Рё РёСЃС‚РѕСЂРёСЋ РёР·РјРµРЅРµРЅРёР№ РєРѕРґР° РІ С‚РµС‡РµРЅРёРµ 24 С‡Р°СЃРѕРІ.' },
    ],
  },
  'support': {
    title: 'РЎР»СѓР¶Р±Р° РїРѕРґРґРµСЂР¶РєРё',
    subtitle: 'РњС‹ РЅР° СЃРІСЏР·Рё 24/7',
    sections: [
      { title: 'РЎРІСЏР·СЊ С‡РµСЂРµР· С‚РёРєРµС‚С‹', content: 'Р•СЃР»Рё Сѓ РІР°СЃ РІРѕР·РЅРёРєР»Р° С‚РµС…РЅРёС‡РµСЃРєР°СЏ РїСЂРѕР±Р»РµРјР°, РЅР°РїРёС€РёС‚Рµ РЅР°Рј РІРѕ РІРЅСѓС‚СЂРµРЅРЅРёР№ С‡Р°С‚ РїРѕРґРґРµСЂР¶РєРё РёР»Рё СЃРѕР·РґР°Р№С‚Рµ РѕР±СЂР°С‰РµРЅРёРµ, РѕС‚РїСЂР°РІРёРІ РїРёСЃСЊРјРѕ РЅР° support@shilot.ru.' },
      { title: 'РЎРІСЏР·СЊ РІ Telegram', content: 'Р‘С‹СЃС‚СЂР°СЏ Р»РёРЅРёСЏ РїРѕРґРґРµСЂР¶РєРё РґРѕСЃС‚СѓРїРЅР° РІ РЅР°С€РµРј РѕС„РёС†РёР°Р»СЊРЅРѕРј Telegram-Р±РѕС‚Рµ. РЎСЂРµРґРЅРµРµ РІСЂРµРјСЏ РѕС‚РІРµС‚Р° РѕРїРµСЂР°С‚РѕСЂР° вЂ” 3 РјРёРЅСѓС‚С‹.' },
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
  const data = INFO_PAGES_DATA[pageKey] || { title: 'РЎС‚СЂР°РЅРёС†Р°', subtitle: 'РРЅС„РѕСЂРјР°С†РёСЏ Р·Р°РіСЂСѓР¶Р°РµС‚СЃСЏ...', sections: [] };

  container.innerHTML = `
    <div class="info-page-container fade-in">
      <div class="info-header">
        <span class="info-badge">Р Р°Р·РґРµР»: ${pageKey.toUpperCase()}</span>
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
        <a class="btn-primary" href="/tavern" onclick="event.stopPropagation();">Р’РµСЂРЅСѓС‚СЊСЃСЏ РІ РўР°РІРµСЂРЅСѓ</a>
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
  const refLink = userId ? `${window.location.origin}${basePath}/#register?ref=${userId}` : 'Р—Р°СЂРµРіРёСЃС‚СЂРёСЂСѓР№С‚РµСЃСЊ, С‡С‚РѕР±С‹ РїРѕР»СѓС‡РёС‚СЊ СЃСЃС‹Р»РєСѓ';

  /* Phase A вЂ” render skeleton immediately (no await) */
  container.innerHTML = `
    <div class="info-page-container referral-page fade-in">
      <div class="info-header">
        <span class="coming-soon-badge">рџ”’ РЎРљРћР Рћ / Р’ Р РђР—Р РђР‘РћРўРљР•</span>
        <span class="info-badge animate-pulse">РџР°СЂС‚РЅРµСЂСЃРєР°СЏ РїСЂРѕРіСЂР°РјРјР° ShiLOT</span>
        <h1 class="info-title-glowing">Р—Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ РІРјРµСЃС‚Рµ СЃ РґСЂСѓР·СЊСЏРјРё</h1>
        <p class="info-subtitle">РџСЂРёРіР»Р°С€Р°Р№С‚Рµ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ. РџРѕР»СѓС‡Р°Р№С‚Рµ РїРѕР¶РёР·РЅРµРЅРЅС‹Р№ РїСЂРѕС†РµРЅС‚ РѕС‚ РёС… СЃРґРµР»РѕРє РЅР° РїР»Р°С‚С„РѕСЂРјРµ!</p>
      </div>

      <div class="referral-grid">
        <div class="referral-card glass-card calc-card">
          <h3>РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ РґРѕС…РѕРґРЅРѕСЃС‚Рё</h3>
          <p class="card-desc">Р Р°СЃСЃС‡РёС‚Р°Р№С‚Рµ СЃРІРѕР№ РїР°СЃСЃРёРІРЅС‹Р№ РґРѕС…РѕРґ РІ СЂРµР°Р»СЊРЅРѕРј РІСЂРµРјРµРЅРё</p>

          <div class="calc-group">
            <label>РџСЂРёРіР»Р°С€РµРЅРѕ РґСЂСѓР·РµР№: <span id="friends-val">10</span></label>
            <input type="range" id="slider-friends" min="1" max="100" value="10" class="neon-slider">
          </div>

          <div class="calc-group">
            <label>РЎСЂ. РѕР±РѕСЂРѕС‚ РґСЂСѓРіР° РІ РјРµСЃСЏС†: <span id="volume-val">50,000 в‚Ѕ</span></label>
            <input type="range" id="slider-volume" min="5000" max="300000" step="5000" value="50000" class="neon-slider">
          </div>

          <div class="calc-group subscription-toggle">
            <label class="switch-container">
              <input type="checkbox" id="premium-toggle" ${hasPremium ? 'checked' : ''}>
              <span class="switch-slider"></span>
              <span class="switch-label">РџРѕРґРїРёСЃРєР° ShiLOT Premium (РІС‹РїР»Р°С‚Р° ${Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100)}% РІРјРµСЃС‚Рѕ ${Math.round(REF_CONFIG.ORDER_COMMISSION * 100)}%)</span>
            </label>
          </div>

          <div class="calc-result">
            <span class="result-label">Р’Р°С€ РѕСЂРёРµРЅС‚РёСЂРѕРІРѕС‡РЅС‹Р№ РґРѕС…РѕРґ:</span>
            <div class="result-amount-wrapper">
              <span id="calc-result-amount" class="glow-text">15,000</span> <span class="ruble">в‚Ѕ / РјРµСЃ.</span>
            </div>
          </div>
        </div>

        <div class="referral-card glass-card stats-card">
          <h3>Р’Р°С€Р° РїР°СЂС‚РЅРµСЂСЃРєР°СЏ СЃСЃС‹Р»РєР°</h3>
          <p class="card-desc">РџРѕРґРµР»РёС‚РµСЃСЊ СЌС‚РѕР№ СЃСЃС‹Р»РєРѕР№ РІ СЃРѕС†СЃРµС‚СЏС… РёР»Рё Р±Р»РѕРіРµ</p>

          <div class="ref-link-box">
            <input type="text" id="ref-link-input" readonly value="${esc(refLink)}">
            <button id="btn-copy-ref" class="btn-neon" disabled title="Р—Р°РїСѓСЃРє РїРѕСЃР»Рµ Р·Р°РІРµСЂС€РµРЅРёСЏ Р‘РµС‚Р°-С‚РµСЃС‚Р°" onclick="event.stopPropagation();">
              <span class="btn-text">РљРѕРїРёСЂРѕРІР°С‚СЊ</span>
            </button>
          </div>

          <div class="status-badge-container">
            РўРµРєСѓС‰РёР№ СЃС‚Р°С‚СѓСЃ РІС‹РїР»Р°С‚:
            <span class="badge ${hasPremium ? 'badge-premium' : 'badge-basic'}">
              ${hasPremium ? 'Premium (' + Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100) + '%)' : 'Р‘Р°Р·РѕРІС‹Р№ (' + Math.round(REF_CONFIG.ORDER_COMMISSION * 100) + '%)'}
            </span>
          </div>

          <hr class="card-divider">

          <h3>Р’Р°С€Р° Р»РёС‡РЅР°СЏ СЃС‚Р°С‚РёСЃС‚РёРєР°</h3>
          <div class="stats-mini-grid">
            <div class="stat-mini-box">
              <span class="stat-num glow-green" id="ref-count-val"><span class="skel" style="width:40px;display:inline-block">&nbsp;</span></span>
              <span class="stat-lbl">РџСЂРёРіР»Р°С€РµРЅРѕ РґСЂСѓР·РµР№</span>
            </div>
            <div class="stat-mini-box">
              <span class="stat-num glow-green" id="ref-earned-val"><span class="skel" style="width:70px;display:inline-block">&nbsp;</span></span>
              <span class="stat-lbl">Р’СЃРµРіРѕ Р·Р°СЂР°Р±РѕС‚Р°РЅРѕ</span>
            </div>
          </div>
        </div>
      </div>

      <div class="referral-beta-notice">
        РџР°СЂС‚РЅС‘СЂСЃРєР°СЏ РїСЂРѕРіСЂР°РјРјР° Р·Р°РїСѓСЃС‚РёС‚СЃСЏ СЃСЂР°Р·Сѓ РїРѕСЃР»Рµ Р·Р°РІРµСЂС€РµРЅРёСЏ РѕС‚РєСЂС‹С‚РѕРіРѕ Р‘РµС‚Р°-С‚РµСЃС‚Р°. РџСЂРёРіР»Р°С€Р°Р№С‚Рµ РґСЂСѓР·РµР№ СЃРµР№С‡Р°СЃ, СЂРµС„РµСЂР°Р»СЊРЅС‹Рµ СЃРІСЏР·Рё СѓР¶Рµ С„РёРєСЃРёСЂСѓСЋС‚СЃСЏ! Р’С‹ СЃРјРѕР¶РµС‚Рµ РІС‹РІРѕРґРёС‚СЊ СЂРµС„РµСЂР°Р»СЊРЅС‹Рµ Р±РѕРЅСѓСЃС‹ СЃСЂР°Р·Сѓ РїРѕСЃР»Рµ РѕРєРѕРЅС‡Р°РЅРёСЏ Р‘РµС‚Р°-С‚РµСЃС‚Р°.
      </div>
      <div class="referral-card glass-card table-card" id="ref-table-card">
        <h3>РСЃС‚РѕСЂРёСЏ РЅР°С‡РёСЃР»РµРЅРёР№</h3>
        <p class="card-desc">Р РµР°Р»СЊРЅРѕРµ РІСЂРµРјСЏ РїРѕСЃС‚СѓРїР»РµРЅРёСЏ РїР°СЂС‚РЅРµСЂСЃРєРёС… РІС‹РїР»Р°С‚</p>
        <div class="table-responsive" id="ref-table-body">
          <div class="empty-state">Р—Р°РіСЂСѓР·РєР° РґР°РЅРЅС‹С…...</div>
        </div>
      </div>

      <div class="referral-faq-wrapper">
        <h3>FAQ РїРѕ РїР°СЂС‚РЅРµСЂСЃРєРѕР№ РїСЂРѕРіСЂР°РјРјРµ</h3>
        <div class="accordion-wrapper">
          <div class="accordion-item">
            <div class="accordion-header"><span>РљР°Рє СЂР°Р±РѕС‚Р°РµС‚ СЂРµС„РµСЂР°Р»СЊРЅР°СЏ СЃРёСЃС‚РµРјР°?</span><div class="accordion-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg></div></div>
            <div class="accordion-content"><div class="accordion-inner"><p>Р’С‹ РґРµР»РёС‚РµСЃСЊ СЂРµС„РµСЂР°Р»СЊРЅРѕР№ СЃСЃС‹Р»РєРѕР№. РљРѕРіРґР° РЅРѕРІС‹Р№ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ СЂРµРіРёСЃС‚СЂРёСЂСѓРµС‚СЃСЏ РїРѕ РЅРµР№, РѕРЅ РЅР°РІСЃРµРіРґР° РїСЂРёРІСЏР·С‹РІР°РµС‚СЃСЏ Рє РІР°С€РµРјСѓ Р°РєРєР°СѓРЅС‚Сѓ РІ РєР°С‡РµСЃС‚РІРµ СЂРµС„РµСЂР°Р»Р°. РљР°Рє С‚РѕР»СЊРєРѕ РѕРЅ Р·Р°РІРµСЂС€Р°РµС‚ СЃРґРµР»РєСѓ (РєР°Рє РёСЃРїРѕР»РЅРёС‚РµР»СЊ), РІС‹ РјРіРЅРѕРІРµРЅРЅРѕ РїРѕР»СѓС‡Р°РµС‚Рµ РїСЂРѕС†РµРЅС‚ РЅР° РІР°С€ Р±Р°Р»Р°РЅСЃ.</p></div></div>
          </div>
          <div class="accordion-item">
            <div class="accordion-header"><span>РљР°РєР°СЏ СЂР°Р·РЅРёС†Р° РјРµР¶РґСѓ ${Math.round(REF_CONFIG.ORDER_COMMISSION * 100)}% Рё ${Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100)}% РІС‹РїР»Р°С‚?</span><div class="accordion-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg></div></div>
            <div class="accordion-content"><div class="accordion-inner"><p>РџРѕ СѓРјРѕР»С‡Р°РЅРёСЋ Сѓ РІСЃРµС… Р°РєС‚РёРІРЅР° Р±Р°Р·РѕРІР°СЏ СЃС‚Р°РІРєР° вЂ” ${Math.round(REF_CONFIG.ORDER_COMMISSION * 100)}%. Р•СЃР»Рё РІС‹ РѕС„РѕСЂРјР»СЏРµС‚Рµ РїРѕРґРїРёСЃРєСѓ Premium, РІР°С€Р° СЃС‚Р°РІРєР° Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё РІС‹СЂР°СЃС‚Р°РµС‚ РґРѕ ${Math.round(REF_CONFIG.SUBSCRIPTION_COMMISSION * 100)}% РЅР° РІСЃРµ С‚СЂР°РЅР·Р°РєС†РёРё РІР°С€РёС… СЂРµС„РµСЂР°Р»РѕРІ, СЃРѕРІРµСЂС€РµРЅРЅС‹Рµ РІРѕ РІСЂРµРјСЏ РґРµР№СЃС‚РІРёСЏ РїРѕРґРїРёСЃРєРё.</p></div></div>
          </div>
        </div>
      </div>
    </div>
  `;

  /* Phase B вЂ” fire-and-forget data fetch (non-blocking) */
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
    if (earnedEl) earnedEl.textContent = '0 в‚Ѕ';
    if (tableBody) tableBody.innerHTML = '<div class="empty-state">Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚, С‡С‚РѕР±С‹ СѓРІРёРґРµС‚СЊ СЃС‚Р°С‚РёСЃС‚РёРєСѓ.</div>';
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
  if (earnedEl) earnedEl.textContent = totalEarned.toLocaleString() + ' в‚Ѕ';

  if (tableBody) {
    if (earningsHistory.length > 0) {
      tableBody.innerHTML = `
        <table class="ref-table">
          <thead>
            <tr><th>Р”Р°С‚Р°</th><th>ID Р РµС„РµСЂР°Р»Р°</th><th>РЎС‚Р°РІРєР° %</th><th>Р’Р°С€ Р”РѕС…РѕРґ</th></tr>
          </thead>
          <tbody>
            ${earningsHistory.map(function(item) {
              return '<tr><td>' + new Date(item.created_at).toLocaleDateString() + '</td><td><code>' + String(item.referee_id).substring(0, 8) + '...</code></td><td><span class="badge ' + (item.percentage === 7 ? 'badge-premium' : 'badge-basic') + '">' + item.percentage + '%</span></td><td class="text-green">+' + Number(item.amount).toLocaleString() + ' в‚Ѕ</td></tr>';
            }).join('')}
          </tbody>
        </table>
      `;
    } else {
      tableBody.innerHTML = '<div class="empty-state">РЈ РІР°СЃ РїРѕРєР° РЅРµС‚ РЅР°С‡РёСЃР»РµРЅРёР№. РџСЂРёРіР»Р°СЃРёС‚Рµ РїРµСЂРІРѕРіРѕ РґСЂСѓРіР°, С‡С‚РѕР±С‹ РЅР°С‡Р°С‚СЊ Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ!</div>';
    }
  }
}

/* ---------- 404 page ---------- */
export function view404() {
  return `
    <div class="container" style="min-height:60vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:60px 20px">
      <div style="max-width:480px">
        <div style="font-size:96px;font-weight:800;line-height:1;color:var(--green);margin-bottom:12px">404</div>
        <h1 style="font-size:24px;margin:0 0 12px">РЎС‚СЂР°РЅРёС†Р° РЅРµ РЅР°Р№РґРµРЅР°</h1>
        <p style="color:var(--t-muted,#888);margin:0 0 28px;line-height:1.6">Р­С‚РѕР№ СЃС‚СЂР°РЅРёС†С‹ РЅРµ СЃСѓС‰РµСЃС‚РІСѓРµС‚ РёР»Рё РѕРЅР° Р±С‹Р»Р° СѓРґР°Р»РµРЅР°.<br>Р’РѕСЃРїРѕР»СЊР·СѓР№С‚РµСЃСЊ РЅР°РІРёРіР°С†РёРµР№ РёР»Рё РІРµСЂРЅРёС‚РµСЃСЊ РЅР° РіР»Р°РІРЅСѓСЋ.</p>
        <a href="/home" class="btn-primary" data-link style="display:inline-flex;align-items:center;gap:8px;padding:12px 28px;font-size:16px">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>
          РќР° РіР»Р°РІРЅСѓСЋ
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
        background: linear-gradient(135deg, rgba(29,191,115,.12) 0%, transparent 60%);
        border-radius: 16px; padding: 56px 48px; margin-bottom: 28px;
        position: relative; overflow: hidden;
      }
      .about-hero::before {
        content: ''; position: absolute; right: -60px; top: -60px;
        width: 260px; height: 260px; border-radius: 50%;
        background: radial-gradient(circle, rgba(29,191,115,.15), transparent 70%);
      }
      .about-hero h1 { margin: 0 0 12px; font-size: 34px; font-weight: 800; letter-spacing: -.3px; }
      .about-hero p  { margin: 0; font-size: 16px; color: var(--gray); max-width: 680px; line-height: 1.6; }

      .about-values { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; margin-bottom: 32px; }
      .about-value-card {
        background: var(--card-bg,#fff); border: 1px solid var(--line);
        border-radius: 14px; padding: 28px 24px; cursor: default;
        transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      }
      .about-value-card:hover {
        transform: translateY(-5px); border-color: var(--green);
        box-shadow: 0 12px 32px rgba(29,191,115,.12);
      }
      .about-value-icon {
        width: 44px; height: 44px; border-radius: 12px;
        border: 1.5px solid var(--green); display: flex;
        align-items: center; justify-content: center; margin-bottom: 16px;
        color: var(--green); flex-shrink: 0;
      }
      .about-value-card h3 { margin: 0 0 8px; font-size: 17px; font-weight: 700; }
      .about-value-card p  { margin: 0; font-size: 13px; color: var(--gray); line-height: 1.55; }

      .about-roadmap { margin-bottom: 32px; }
      .about-roadmap h2 { font-size: 22px; font-weight: 700; margin: 0 0 6px; }
      .about-roadmap > .muted { margin: 0 0 24px; }
      .timeline { position: relative; padding-left: 36px; }
      .timeline::before {
        content: ''; position: absolute; left: 13px; top: 8px; bottom: 8px;
        width: 2px; background: var(--line);
      }
      .tl-item { position: relative; margin-bottom: 24px; padding-left: 20px; }
      .tl-dot {
        position: absolute; left: -36px; top: 4px; width: 16px; height: 16px;
        border-radius: 50%; border: 2px solid var(--green); background: var(--card-bg,#fff);
        z-index: 1;
      }
      .tl-dot.done { background: var(--green); box-shadow: 0 0 8px rgba(29,191,115,.4); }
      .tl-dot.future { border-color: #888; animation: tlPulse 2s infinite; background: var(--card-bg,#fff); }
      @keyframes tlPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(29,191,115,.4); } 50% { box-shadow: 0 0 0 6px rgba(29,191,115,.15); } }
      .tl-label { font-weight: 600; font-size: 14px; margin: 0 0 2px; }
      .tl-desc  { font-size: 13px; color: var(--gray); margin: 0 0 4px; }
      .tl-badge {
        display: inline-block; font-size: 11px; font-weight: 600; padding: 2px 10px;
        border-radius: 10px; background: var(--green-l); color: var(--green-d);
      }
      .tl-badge.future { background: #f3f4f6; color: #6b7280; }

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
        content: 'вќЇ'; font-size: 18px; color: var(--green); font-weight: 700;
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
      <a class="info-back" href="/home" data-link>в†ђ РќР° РіР»Р°РІРЅСѓСЋ</a>

      <div class="about-hero reveal">
        <h1>Рћ РїСЂРѕРµРєС‚Рµ ShiLOT</h1>
        <p>ShiLOT вЂ” С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃ РЅРѕРІРѕРіРѕ РїРѕРєРѕР»РµРЅРёСЏ, РіРґРµ С†РµРЅСЏС‚ РєР°С‡РµСЃС‚РІРѕ Рё СЃРєРѕСЂРѕСЃС‚СЊ. РњС‹ РѕР±СЉРµРґРёРЅСЏРµРј Р·Р°РєР°Р·С‡РёРєРѕРІ Рё РёСЃРїРѕР»РЅРёС‚РµР»РµР№ СЃРѕ РІСЃРµРіРѕ РјРёСЂР°, РґРµР»Р°СЏ СЃРґРµР»РєРё РїСЂРѕР·СЂР°С‡РЅС‹РјРё, Р±С‹СЃС‚СЂС‹РјРё Рё Р±РµР·РѕРїР°СЃРЅС‹РјРё.</p>
      </div>

      <div class="about-values reveal">
        <div class="about-value-card">
          <div class="about-value-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <h3>РџСЂРѕР·СЂР°С‡РЅРѕСЃС‚СЊ</h3>
          <p>Р¦РµРЅР° Рё СЃСЂРѕРєРё РІРёРґРЅС‹ РґРѕ РЅР°С‡Р°Р»Р° СЂР°Р±РѕС‚С‹ вЂ” РЅРёРєР°РєРёС… СЃРєСЂС‹С‚С‹С… РїР»Р°С‚РµР¶РµР№. РљР°Р¶РґР°СЏ СЃРґРµР»РєР° Р·Р°С‰РёС‰РµРЅР° Р±РµР·РѕРїР°СЃРЅС‹Рј Р°СЂР±РёС‚СЂР°Р¶РµРј.</p>
        </div>
        <div class="about-value-card">
          <div class="about-value-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <h3>РЎРєРѕСЂРѕСЃС‚СЊ</h3>
          <p>РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° Р·Р°РґР°РЅРёРµ РёР»Рё Р·Р°РєР°Р·Р°С‚СЊ СѓСЃР»СѓРіСѓ РјРѕР¶РЅРѕ Р·Р° РјРёРЅСѓС‚Сѓ. Realtime-С‡Р°С‚ Рё push-СѓРІРµРґРѕРјР»РµРЅРёСЏ СѓСЃРєРѕСЂСЏСЋС‚ СЃРѕРіР»Р°СЃРѕРІР°РЅРёРµ.</p>
        </div>
        <div class="about-value-card">
          <div class="about-value-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
          </div>
          <h3>Р”РѕРІРµСЂРёРµ</h3>
          <p>Р РµР№С‚РёРЅРіРё, РѕС‚Р·С‹РІС‹ Рё РїРѕСЂС‚С„РѕР»РёРѕ РїРѕРјРѕРіР°СЋС‚ РїСЂРёРЅРёРјР°С‚СЊ РІР·РІРµС€РµРЅРЅС‹Рµ СЂРµС€РµРЅРёСЏ. Р’РµСЂРёС„РёРєР°С†РёСЏ РёСЃРїРѕР»РЅРёС‚РµР»РµР№ СЃРЅРёР¶Р°РµС‚ СЂРёСЃРєРё Р·Р°РєР°Р·С‡РёРєР°.</p>
        </div>
      </div>

      <div class="about-roadmap reveal">
        <h2>Р”РѕСЂРѕР¶РЅР°СЏ РєР°СЂС‚Р°</h2>
        <p class="muted">РљР»СЋС‡РµРІС‹Рµ РІРµС…Рё СЂР°Р·РІРёС‚РёСЏ РїР»Р°С‚С„РѕСЂРјС‹</p>
        <div class="timeline">
          <div class="tl-item reveal">
            <span class="tl-dot done"></span>
            <div class="tl-label">2025 (Q1вЂ“Q2)</div>
            <div class="tl-desc">Р—Р°РїСѓСЃРє Р±РµС‚С‹ Рё Р±Р°Р·РѕРІРѕР№ Р±РёСЂР¶Рё</div>
            <span class="tl-badge">Р’С‹РїРѕР»РЅРµРЅРѕ</span>
          </div>
          <div class="tl-item reveal">
            <span class="tl-dot done"></span>
            <div class="tl-label">2025 (Q3вЂ“Q4)</div>
            <div class="tl-desc">РћС‚РєСЂС‹С‚РёРµ РўР°РІРµСЂРЅС‹ РїСЂРѕРµРєС‚РѕРІ Рё СЃРёСЃС‚РµРјС‹ РєРѕРЅРЅРµРєС‚РѕРІ</div>
            <span class="tl-badge">Р’С‹РїРѕР»РЅРµРЅРѕ</span>
          </div>
          <div class="tl-item reveal">
            <span class="tl-dot done"></span>
            <div class="tl-label">2026 (Q1вЂ“Q2)</div>
            <div class="tl-desc">Р—Р°РїСѓСЃРє СЂРµС„РµСЂР°Р»СЊРЅРѕР№ РїСЂРѕРіСЂР°РјРјС‹ Рё PWA-РїСЂРёР»РѕР¶РµРЅРёСЏ</div>
            <span class="tl-badge">Р’РЅРµРґСЂРµРЅРѕ</span>
          </div>
          <div class="tl-item reveal">
            <span class="tl-dot future"></span>
            <div class="tl-label">2026 (Q3вЂ“Q4)</div>
            <div class="tl-desc">Р’РЅРµРґСЂРµРЅРёРµ РР-РїРѕРјРѕС‰РЅРёРєРѕРІ Рё Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРѕР№ РјРѕРґРµСЂР°С†РёРё</div>
            <span class="tl-badge future">Р’ РїР»Р°РЅР°С…</span>
          </div>
        </div>
      </div>

      <div class="about-faq reveal">
        <h2>Р§Р°СЃС‚Рѕ Р·Р°РґР°РІР°РµРјС‹Рµ РІРѕРїСЂРѕСЃС‹</h2>
        <details>
          <summary>РљР°Рє РѕР±РµСЃРїРµС‡РёРІР°РµС‚СЃСЏ Р±РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ СЃРґРµР»РѕРє?</summary>
          <div class="faq-body">
            РќР° СЌС‚Р°РїРµ Р‘РµС‚Р°-С‚РµСЃС‚Р° Р·Р°РєР°Р·С‡РёРєРё Рё РёСЃРїРѕР»РЅРёС‚РµР»Рё РІР·Р°РёРјРѕРґРµР№СЃС‚РІСѓСЋС‚ РЅР°РїСЂСЏРјСѓСЋ Р±РµР· РїРѕСЃСЂРµРґРЅРёРєРѕРІ. Р’ Р±СѓРґСѓС‰РµРј Р±СѓРґРµС‚ РїРѕРґРєР»СЋС‡РµРЅР° Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєР°СЏ СЃРёСЃС‚РµРјР° Escrow (Р‘РµР·РѕРїР°СЃРЅР°СЏ СЃРґРµР»РєР°).
          </div>
        </details>
        <details>
          <summary>РљР°Рє Р±С‹СЃС‚СЂРѕ СЏ РјРѕРіСѓ РІС‹РІРµСЃС‚Рё Р·Р°СЂР°Р±РѕС‚Р°РЅРЅС‹Рµ СЃСЂРµРґСЃС‚РІР°?</summary>
          <div class="faq-body">
            Р’С‹РІРѕРґ РґРѕСЃС‚СѓРїРµРЅ РјРѕРјРµРЅС‚Р°Р»СЊРЅРѕ РїРѕСЃР»Рµ РїСЂРёРЅСЏС‚РёСЏ Р·Р°РєР°Р·Р°. РЎСЂРµРґСЃС‚РІР° Р·Р°С‡РёСЃР»СЏСЋС‚СЃСЏ РЅР° РІР°С€ Р±Р°Р»Р°РЅСЃ, РѕС‚РєСѓРґР° РёС… РјРѕР¶РЅРѕ РІС‹РІРµСЃС‚Рё РЅР° РІРЅРµС€РЅРёР№ РєРѕС€РµР»С‘Рє РІ Р»СЋР±РѕР№ РјРѕРјРµРЅС‚.
          </div>
        </details>
        <details>
          <summary>РљР°РєР°СЏ РєРѕРјРёСЃСЃРёСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ?</summary>
          <div class="faq-body">
            вљЎ 0% вЂ” РџР»Р°С‚С„РѕСЂРјР° РїРѕР»РЅРѕСЃС‚СЊСЋ Р±РµСЃРїР»Р°С‚РЅР°СЏ! РќР° СЌС‚Р°РїРµ Р‘РµС‚Р°-С‚РµСЃС‚РёСЂРѕРІР°РЅРёСЏ РјС‹ РЅРµ Р±РµСЂРµРј РЅРёРєР°РєРёС… РєРѕРјРёСЃСЃРёР№ РЅРё СЃ Р·Р°РєР°Р·С‡РёРєРѕРІ, РЅРё СЃ РёСЃРїРѕР»РЅРёС‚РµР»РµР№. Р¤СЂРёР»Р°РЅСЃРµСЂ РїРѕР»СѓС‡Р°РµС‚ 100% РѕС‚ СЃСѓРјРјС‹ СЃРґРµР»РєРё.
          </div>
        </details>
        <details>
          <summary>РњРѕРіСѓ Р»Рё СЏ РѕРґРЅРѕРІСЂРµРјРµРЅРЅРѕ Р±С‹С‚СЊ Р·Р°РєР°Р·С‡РёРєРѕРј Рё РёСЃРїРѕР»РЅРёС‚РµР»РµРј?</summary>
          <div class="faq-body">
            Р”Р°, РІС‹ РјРѕР¶РµС‚Рµ СЃРѕРІРјРµС‰Р°С‚СЊ СЂРѕР»Рё. Р’ РїСЂРѕС„РёР»Рµ РјРѕР¶РЅРѕ РїРµСЂРµРєР»СЋС‡Р°С‚СЊСЃСЏ РјРµР¶РґСѓ СЂРµР¶РёРјР°РјРё В«Р—Р°РєР°Р·С‡РёРєВ» Рё В«Р¤СЂРёР»Р°РЅСЃРµСЂВ» вЂ” СЌС‚Рѕ РїРѕР·РІРѕР»СЏРµС‚ Рё РїСѓР±Р»РёРєРѕРІР°С‚СЊ Р·Р°РґР°РЅРёСЏ, Рё РѕС‚РєР»РёРєР°С‚СЊСЃСЏ РЅР° С‡СѓР¶РёРµ.
          </div>
        </details>
      </div>

      <div class="info-footer-actions reveal">
        <a class="btn-primary" href="/tavern" data-link>РџРµСЂРµР№С‚Рё Рє Р·Р°РґР°РЅРёСЏРј</a>
        <a class="btn-outline" href="/services" data-link style="margin-left:10px">РњР°РіР°Р·РёРЅ СѓСЃР»СѓРі</a>
      </div>
    </div>
  `;
}

/* ---------- careers page ---------- */
export function viewCareersPage() {
  var tg = 'https://t.me/shilot_support'
  return `
    <div class="container info-shell">
      <a class="info-back" href="/home" data-link>в†ђ РќР° РіР»Р°РІРЅСѓСЋ</a>
      <div class="careers-page">

        <div class="careers-hero reveal">
          <h1>Р Р°Р·РІРёРІР°Р№ ShiLOT РІРјРµСЃС‚Рµ СЃ РЅР°РјРё рџљЂ</h1>
          <p>РњС‹ РЅРµ РёС‰РµРј СЃРѕС‚СЂСѓРґРЅРёРєРѕРІ РЅР° СЃРєСѓС‡РЅС‹Р№ РѕРєР»Р°Рґ. РњС‹ СЃРѕР·РґР°РµРј СЃРѕРѕР±С‰РµСЃС‚РІРѕ СЌРЅС‚СѓР·РёР°СЃС‚РѕРІ, РєРѕС‚РѕСЂС‹Рµ СЃС‚СЂРѕСЏС‚ С„СЂРёР»Р°РЅСЃ Р±СѓРґСѓС‰РµРіРѕ Рё СЂР°СЃС‚СѓС‚ РІРјРµСЃС‚Рµ СЃ РїР»Р°С‚С„РѕСЂРјРѕР№!</p>
        </div>

        <h2 class="careers-section-title reveal">Р’С‹Р±РµСЂРё СЃРІРѕСЋ СЂРѕР»СЊ РІ СЌРєРѕСЃРёСЃС‚РµРјРµ</h2>

        <div class="careers-grid reveal">
          <div class="career-card">
            <span class="career-badge">рџ”Ґ POPULAR</span>
            <h3>РљРѕРЅС‚РµРЅС‚-РјРµР№РєРµСЂ / РђРјР±Р°СЃСЃР°РґРѕСЂ</h3>
            <p>РЎРЅРёРјР°РµС€СЊ СЂРѕР»РёРєРё РІ TikTok, Shorts РёР»Рё РІРµСЃС‚Рё РїР°Р±Р»РёРєРё? Р”РµР»Р°Р№ РєРѕРЅС‚РµРЅС‚ РїСЂРѕ ShiLOT, РїСЂРёРІР»РµРєР°Р№ СЋР·РµСЂРѕРІ Рё Р·Р°Р±РёСЂР°Р№ РїРѕР¶РёР·РЅРµРЅРЅС‹Р№ % СЃ СЂРµС„РµСЂР°Р»РѕРІ + СѓРЅРёРєР°Р»СЊРЅСѓСЋ РїР»Р°С€РєСѓ [CREATOR] РІ РїСЂРѕС„РёР»Рµ!</p>
            <a class="btn-career" href="${tg}" target="_blank">РЎС‚Р°С‚СЊ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРј в†’</a>
          </div>

          <div class="career-card">
            <span class="career-badge">вљЎ Р‘РћРќРЈРЎР«</span>
            <h3>Р‘РµС‚Р°-С‚РµСЃС‚РµСЂ (Bug Hunter)</h3>
            <p>Р›РѕРІРёС€СЊ Р±Р°РіРё Р±С‹СЃС‚СЂРµРµ РІСЃРµС…? РќР°С…РѕРґРё СѓСЏР·РІРёРјРѕСЃС‚Рё Рё РЅРµРґРѕСЂР°Р±РѕС‚РєРё РЅР° СЃР°Р№С‚Рµ, РѕС‚РїСЂР°РІР»СЏР№ РЅР°Рј Рё РїРѕР»СѓС‡Р°Р№ Р±РµСЃРїР»Р°С‚РЅС‹Рµ РљРѕРЅРЅРµРєС‚С‹, ShiLOT Premium Рё СЃРµРєСЂРµС‚РЅСѓСЋ Р°С‡РёРІРєСѓ РІ РїСЂРѕС„РёР»СЊ!</p>
            <a class="btn-career" href="mailto:careers@shilot.dev?subject=Bug%20Report" target="_blank">РћС‚РїСЂР°РІРёС‚СЊ Р±Р°Рі в†’</a>
          </div>

          <div class="career-card">
            <span class="career-badge">рџ›ЎпёЏ VIP</span>
            <h3>РњРѕРґРµСЂР°С‚РѕСЂ РЎРѕРѕР±С‰РµСЃС‚РІР°</h3>
            <p>Р›СЋР±РёС€СЊ РїРѕСЂСЏРґРѕРє Рё РѕР±С‰РµРЅРёРµ? РЎР»РµРґРё Р·Р° С‡Р°С‚Р°РјРё Рё РїСЂРѕРµРєС‚Р°РјРё РІ РўР°РІРµСЂРЅРµ, РїРѕРјРѕРіР°Р№ РЅРѕРІРёС‡РєР°Рј Рё РїРѕР»СѓС‡Рё СЃС‚Р°С‚СѓСЃ РњРѕРґРµСЂР°С‚РѕСЂР° СЃ РїСЂРёРѕСЂРёС‚РµС‚РѕРј РІР°С€РёС… СѓСЃР»СѓРі РІ РєР°С‚Р°Р»РѕРіРµ!</p>
            <a class="btn-career" href="${tg}" target="_blank">РџРѕРґР°С‚СЊ Р·Р°СЏРІРєСѓ в†’</a>
          </div>

          <div class="career-card">
            <span class="career-badge">рџ’» PORTFOLIO</span>
            <h3>Co-Founder / Open-Source Developer</h3>
            <p>РџРёС€РµС€СЊ РЅР° JS/Supabase РёР»Рё РІРµСЂСЃС‚Р°РµС€СЊ UI? РџРѕРјРѕРіРё СѓР»СѓС‡С€РёС‚СЊ РєРѕРґ РїР»Р°С‚С„РѕСЂРјС‹, РїРѕР»СѓС‡Рё СЃРёР»СЊРЅС‹Р№ РєРµР№СЃ РІ РїРѕСЂС‚С„РѕР»РёРѕ РёР»Рё РІРѕР№РґРё РІ СЃРѕСЃС‚Р°РІ СЃРѕРѕСЃРЅРѕРІР°С‚РµР»РµР№ РїСЂРѕРµРєС‚Р°!</p>
            <a class="btn-career" href="${tg}" target="_blank">РќР°РїРёСЃР°С‚СЊ РѕСЃРЅРѕРІР°С‚РµР»СЋ в†’</a>
          </div>
        </div>

        <div class="careers-cta reveal">
          <h3>Р“РѕС‚РѕРІ РІРЅРµСЃС‚Рё РІРєР»Р°Рґ?</h3>
          <p>РќР°РїРёС€Рё РЅР°Рј РІ Telegram вЂ” РѕР±СЃСѓРґРёРј С‚РІРѕСЋ СЂРѕР»СЊ РІ СЌРєРѕСЃРёСЃС‚РµРјРµ ShiLOT!</p>
          <a class="btn-career-big" href="${tg}" target="_blank">РќР°РїРёСЃР°С‚СЊ РІ Telegram в†’</a>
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
        background: linear-gradient(135deg, rgba(29,191,115,.1) 0%, transparent 60%);
        border-radius: 16px; padding: 52px 44px; margin-bottom: 28px;
        position: relative; overflow: hidden;
      }
      .cases-hero::before {
        content: ''; position: absolute; right: -50px; top: -50px;
        width: 200px; height: 200px; border-radius: 50%;
        background: radial-gradient(circle, rgba(29,191,115,.12), transparent 70%);
      }
      .cases-hero h1 { margin: 0 0 10px; font-size: 32px; font-weight: 800; letter-spacing: -.3px; }
      .cases-hero p  { margin: 0; font-size: 15px; color: var(--gray); max-width: 640px; line-height: 1.6; }

      .cases-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; margin-bottom: 28px; }
      .case-card {
        background: var(--card-bg,#fff); border: 1px solid var(--line);
        border-radius: 14px; overflow: hidden;
        transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
        display: flex; flex-direction: column;
      }
      .case-card:hover {
        transform: translateY(-4px); border-color: var(--green);
        box-shadow: 0 12px 32px rgba(29,191,115,.12);
      }
      .case-card-top {
        padding: 24px 22px 16px; display: flex; flex-direction: column; gap: 10px;
      }
      .case-badge {
        display: inline-block; align-self: flex-start;
        font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em;
        padding: 3px 12px; border-radius: 6px;
        background: rgba(29,191,115,.12); color: var(--green);
      }
      .case-card h3 { margin: 0; font-size: 17px; font-weight: 700; line-height: 1.35; }
      .case-card .case-meta { font-size: 13px; color: var(--gray); margin: 0; }
      .case-card .case-stats {
        display: flex; gap: 18px; margin: 6px 0 0;
        font-size: 14px; color: var(--gray);
      }
      .case-card .case-stats b { color: var(--green); font-size: 18px; display: block; }
      .case-card details {
        border-top: 1px solid var(--line); margin-top: auto;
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
      .case-card details[open] summary::after { content: 'в€’'; }
      .case-card .case-detail-body {
        padding: 0 22px 18px; font-size: 13px; color: var(--gray); line-height: 1.55;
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
      <a class="info-back" href="/home" data-link>в†ђ РќР° РіР»Р°РІРЅСѓСЋ</a>

      <div class="cases-hero reveal">
        <h1>РСЃС‚РѕСЂРёРё СѓСЃРїРµС…Р° РЅР° ShiLOT</h1>
        <p>РљР°Рє РЅР°С€Рё Р·Р°РєР°Р·С‡РёРєРё РЅР°С…РѕРґСЏС‚ РёРґРµР°Р»СЊРЅС‹С… РёСЃРїРѕР»РЅРёС‚РµР»РµР№, Р° С„СЂРёР»Р°РЅСЃРµСЂС‹ СЃРѕР·РґР°СЋС‚ РєСЂСѓС‚С‹Рµ РїСЂРѕРґСѓРєС‚С‹ Рё Р·Р°СЂР°Р±Р°С‚С‹РІР°СЋС‚</p>
      </div>

      <div class="cases-grid">
        <div class="case-card reveal">
          <div class="case-card-top">
            <span class="case-badge">Р Р°Р·СЂР°Р±РѕС‚РєР°</span>
            <h3>Р—Р°РїСѓСЃРє MVP РјРѕР±РёР»СЊРЅРѕРіРѕ РїСЂРёР»РѕР¶РµРЅРёСЏ Р·Р° 5 РґРЅРµР№</h3>
            <div class="case-meta">Р—Р°РєР°Р·С‡РёРє: РРІР°РЅ РЎРѕРєРѕР»РѕРІ В· РСЃРїРѕР»РЅРёС‚РµР»СЊ: Р”РјРёС‚СЂРёР№ РљРѕРІР°Р»С‘РІ</div>
            <div class="case-stats">
              <span><b>5</b> РґРЅРµР№</span>
              <span><b>18 000</b> в‚Ѕ</span>
            </div>
          </div>
          <details>
            <summary>РџРѕРґСЂРѕР±РЅРµРµ Рѕ РєРµР№СЃРµ</summary>
            <div class="case-detail-body">
              <p>РўСЂРµР±РѕРІР°Р»РѕСЃСЊ Р±С‹СЃС‚СЂРѕ Р·Р°РїСѓСЃС‚РёС‚СЊ MVP РґР»СЏ СЃС‚Р°СЂС‚Р°РїР°. Р—Р°РєР°Р·С‡РёРє СЂР°Р·РјРµСЃС‚РёР» Р·Р°РґР°РЅРёРµ РЅР° Р±РёСЂР¶Рµ, РІ С‚РµС‡РµРЅРёРµ С‡Р°СЃР° РїРѕР»СѓС‡РёР» 4 РѕС‚РєР»РёРєР°.</p>
              <p><strong>РџСЂРѕС†РµСЃСЃ:</strong></p>
              <ul>
                <li>РЎРѕРіР»Р°СЃРѕРІР°РЅРёРµ РўР— Рё РјР°РєРµС‚РѕРІ вЂ” 1 РґРµРЅСЊ</li>
                <li>Р Р°Р·СЂР°Р±РѕС‚РєР° Р±СЌРєРµРЅРґР° РЅР° Supabase вЂ” 2 РґРЅСЏ</li>
                <li>РЎР±РѕСЂРєР° С„СЂРѕРЅС‚РµРЅРґР° Рё РґРµРїР»РѕР№ вЂ” 2 РґРЅСЏ</li>
              </ul>
              <p>РџСЂРѕРґСѓРєС‚ Р·Р°РїСѓС‰РµРЅ СЃС‚СЂРѕРіРѕ РІ СЃСЂРѕРє, Р±СЋРґР¶РµС‚ СЃРѕСЃС‚Р°РІРёР» 18 000 в‚Ѕ. РљРѕРјРёСЃСЃРёСЏ РїР»Р°С‚С„РѕСЂРјС‹ вЂ” ${pct}%.</p>
            </div>
          </details>
        </div>

        <div class="case-card reveal">
          <div class="case-card-top">
            <span class="case-badge">Р”РёР·Р°Р№РЅ</span>
            <h3>Р РµРґРёР·Р°Р№РЅ РёРЅС‚РµСЂС„РµР№СЃР°, СѓРІРµР»РёС‡РёРІС€РёР№ РєРѕРЅРІРµСЂСЃРёСЋ РЅР° 40%</h3>
            <div class="case-meta">Р—Р°РєР°Р·С‡РёРє: РћРћРћ В«РўРµС…РЅРѕРЎРѕС„С‚В» В· РСЃРїРѕР»РЅРёС‚РµР»СЊ: РђРЅРЅР° РџРµС‚СЂРѕРІР°</div>
            <div class="case-stats">
              <span><b>+40%</b> РєРѕРЅРІРµСЂСЃРёСЏ</span>
              <span><b>12 000</b> в‚Ѕ</span>
            </div>
          </div>
          <details>
            <summary>РџРѕРґСЂРѕР±РЅРµРµ Рѕ РєРµР№СЃРµ</summary>
            <div class="case-detail-body">
              <p>Р—Р°РєР°Р·С‡РёРєСѓ С‚СЂРµР±РѕРІР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ СѓСЃС‚Р°СЂРµРІС€РёР№ РёРЅС‚РµСЂС„РµР№СЃ CRM-СЃРёСЃС‚РµРјС‹. Р¤СЂРёР»Р°РЅСЃРµСЂ РїСЂРѕРІС‘Р» Р°СѓРґРёС‚ UX Рё РїСЂРµРґР»РѕР¶РёР» РЅРѕРІСѓСЋ СЃС‚СЂСѓРєС‚СѓСЂСѓ.</p>
              <p><strong>Р§С‚Рѕ СЃРґРµР»Р°РЅРѕ:</strong></p>
              <ul>
                <li>РџРѕР»РЅС‹Р№ СЂРµРґРёР·Р°Р№РЅ UI Kit РІ Figma</li>
                <li>РџСЂРѕС‚РѕС‚РёРїРёСЂРѕРІР°РЅРёРµ РєР»СЋС‡РµРІС‹С… СЃС†РµРЅР°СЂРёРµРІ</li>
                <li>РџРµСЂРµСЂР°Р±РѕС‚РєР° РґР°С€Р±РѕСЂРґР° Р°РЅР°Р»РёС‚РёРєРё</li>
              </ul>
              <p>Р РµР·СѓР»СЊС‚Р°С‚: РєРѕРЅРІРµСЂСЃРёСЏ РІ С†РµР»РµРІРѕРµ РґРµР№СЃС‚РІРёРµ РІС‹СЂРѕСЃР»Р° РЅР° 40%, РїРѕР»СЊР·РѕРІР°С‚РµР»Рё РѕС†РµРЅРёР»Рё РЅРѕРІС‹Р№ РёРЅС‚РµСЂС„РµР№СЃ.</p>
            </div>
          </details>
        </div>

        <div class="case-card reveal">
          <div class="case-card-top">
            <span class="case-badge">РњР°СЂРєРµС‚РёРЅРі</span>
            <h3>Р’С‹РІРѕРґ Р±СЂРµРЅРґР° РІ С‚РѕРї РїРѕРёСЃРєРѕРІРѕР№ РІС‹РґР°С‡Рё РїРѕ 12 Р·Р°РїСЂРѕСЃР°Рј</h3>
            <div class="case-meta">Р—Р°РєР°Р·С‡РёРє: РёРЅС‚РµСЂРЅРµС‚-РјР°РіР°Р·РёРЅ В«Р­РєРѕРњР°СЂРєРµС‚В» В· РСЃРїРѕР»РЅРёС‚РµР»СЊ: РњР°СЂРёСЏ РћСЂР»РѕРІР°</div>
            <div class="case-stats">
              <span><b>12</b> Р·Р°РїСЂРѕСЃРѕРІ РІ С‚РѕРї-3</span>
              <span><b>9 500</b> в‚Ѕ</span>
            </div>
          </div>
          <details>
            <summary>РџРѕРґСЂРѕР±РЅРµРµ Рѕ РєРµР№СЃРµ</summary>
            <div class="case-detail-body">
              <p>РРЅС‚РµСЂРЅРµС‚-РјР°РіР°Р·РёРЅСѓ РЅСѓР¶РµРЅ Р±С‹Р» СЂРѕСЃС‚ РѕСЂРіР°РЅРёС‡РµСЃРєРѕРіРѕ С‚СЂР°С„РёРєР°. Р¤СЂРёР»Р°РЅСЃРµСЂ РїСЂРѕРІС‘Р» SEO-Р°СѓРґРёС‚ Рё Р·Р°РїСѓСЃС‚РёР» РѕРїС‚РёРјРёР·Р°С†РёСЋ.</p>
              <p><strong>РџСЂРѕРґРµР»Р°РЅРЅР°СЏ СЂР°Р±РѕС‚Р°:</strong></p>
              <ul>
                <li>РђСѓРґРёС‚ С‚РµС…РЅРёС‡РµСЃРєРѕРіРѕ SEO Рё РёСЃРїСЂР°РІР»РµРЅРёРµ РѕС€РёР±РѕРє</li>
                <li>РЎРѕСЃС‚Р°РІР»РµРЅРёРµ СЃРµРјР°РЅС‚РёС‡РµСЃРєРѕРіРѕ СЏРґСЂР° (48 Р·Р°РїСЂРѕСЃРѕРІ)</li>
                <li>РќР°РїРёСЃР°РЅРёРµ Рё РѕРїС‚РёРјРёР·Р°С†РёСЏ 15 РєР°СЂС‚РѕС‡РµРє С‚РѕРІР°СЂРѕРІ</li>
              </ul>
              <p>Р§РµСЂРµР· 3 РјРµСЃСЏС†Р° 12 Р·Р°РїСЂРѕСЃРѕРІ РёР· СЃРµРјР°РЅС‚РёРєРё РІРѕС€Р»Рё РІ С‚РѕРї-3 РїРѕРёСЃРєРѕРІРѕР№ РІС‹РґР°С‡Рё, С‚СЂР°С„РёРє РІС‹СЂРѕСЃ РЅР° 120%.</p>
            </div>
          </details>
        </div>
      </div>

      <div class="info-footer-actions reveal">
        <a class="btn-primary" href="/tavern" data-link>РќР°Р№С‚Рё РёСЃРїРѕР»РЅРёС‚РµР»СЏ</a>
        <a class="btn-outline" href="/services" data-link style="margin-left:10px">РџРѕСЃРјРѕС‚СЂРµС‚СЊ СѓСЃР»СѓРіРё</a>
      </div>
    </div>
  `;
}

var LEGAL_MENU_ITEMS = [
  { id: 'terms', label: 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРµ СЃРѕРіР»Р°С€РµРЅРёРµ', href: '/terms', icon: 'вљ–пёЏ' },
  { id: 'privacy', label: 'РџРѕР»РёС‚РёРєР° РєРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚Рё', href: '/privacy', icon: 'рџ›ЎпёЏ' },
]

function legalSidebarHTML(current) {
  return '<nav class="legal-sidebar" aria-label="Р®СЂРёРґРёС‡РµСЃРєРёРµ СЃС‚СЂР°РЅРёС†С‹">' +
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
        background: linear-gradient(135deg, rgba(29,191,115,.08) 0%, rgba(0,230,118,.03) 50%, transparent 80%);
        border-radius: 18px;
        padding: 44px 48px;
        position: relative;
        overflow: hidden;
        border: 1px solid rgba(29,191,115,.1);
      }
      .legal-hero::before {
        content: '';
        position: absolute;
        right: -60px;
        top: -60px;
        width: 240px;
        height: 240px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(0,230,118,.1), transparent 70%);
        pointer-events: none;
      }
      .legal-hero .legal-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: rgba(0,230,118,.12);
        color: #00E676;
        border: 1px solid rgba(0,230,118,.25);
        padding: 4px 14px;
        border-radius: 20px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: .5px;
        text-transform: uppercase;
        margin-bottom: 14px;
      }
      .legal-hero h1 {
        margin: 0 0 10px;
        font-size: 34px;
        font-weight: 800;
        letter-spacing: -.5px;
        line-height: 1.2;
      }
      .legal-hero .legal-date {
        font-size: 13px;
        color: var(--t-muted, #888);
        margin: 0;
      }
      .legal-sidebar {
        position: sticky;
        top: 80px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 16px;
        background: rgba(18, 18, 22, 0.5);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,.06);
      }
      .legal-sidebar-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 14px;
        border-radius: 10px;
        color: var(--t-text, #e0e0e0);
        font-size: 13px;
        font-weight: 500;
        transition: all .25s ease;
        text-decoration: none;
      }
      .legal-sidebar-item:hover {
        background: rgba(29,191,115,.08);
        color: var(--green, #1DBF73);
        text-decoration: none;
      }
      .legal-sidebar-item.active {
        background: rgba(0,230,118,.12);
        color: #00E676;
        font-weight: 600;
        box-shadow: 0 0 12px rgba(0,230,118,.08);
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
        background: rgba(18, 18, 22, 0.55);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255,255,255,.06);
        border-radius: 16px;
        padding: 28px 30px;
        transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
      }
      .legal-card:hover {
        transform: translateY(-3px);
        border-color: rgba(29,191,115,.15);
        box-shadow: 0 8px 28px rgba(0,0,0,.15);
      }
      .legal-card h2 {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 0 14px;
        font-size: 18px;
        font-weight: 700;
        color: var(--t-text, #e0e0e0);
      }
      .legal-card h2 .legal-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: rgba(29,191,115,.12);
        color: var(--green, #1DBF73);
        font-size: 13px;
        font-weight: 800;
        flex-shrink: 0;
      }
      .legal-card p {
        margin: 0 0 10px;
        font-size: 14px;
        line-height: 1.7;
        color: var(--t-muted, #888);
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
        background: rgba(255,255,255,.03);
        border-radius: 10px;
        font-size: 13px;
        line-height: 1.5;
        color: var(--t-muted, #888);
        border-left: 3px solid rgba(29,191,115,.2);
      }
      .legal-card ul li b {
        color: var(--t-text, #e0e0e0);
      }
      .legal-card .legal-highlight {
        background: rgba(255,183,0,.08);
        border: 1px solid rgba(255,183,0,.15);
        border-radius: 10px;
        padding: 14px 18px;
        font-size: 13px;
        line-height: 1.6;
        color: #ffb700;
        margin-top: 12px;
      }
      .legal-card .legal-highlight strong {
        color: #ffd700;
      }
      .legal-footer-note {
        grid-column: 1 / -1;
        text-align: center;
        padding: 24px;
        background: rgba(18, 18, 22, 0.35);
        backdrop-filter: blur(8px);
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,.04);
        font-size: 13px;
        color: var(--t-muted, #666);
      }
      .legal-footer-note a {
        color: var(--green, #1DBF73);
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
        <div class="legal-badge">рџ“њ Р‘Р•РўРђ-Р’Р•Р РЎРРЇ РџР›РђРўР¤РћР РњР«</div>
        <h1>РџРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРµ СЃРѕРіР»Р°С€РµРЅРёРµ ShiLOT</h1>
        <p class="legal-date">РџРѕСЃР»РµРґРЅРµРµ РѕР±РЅРѕРІР»РµРЅРёРµ: 26 РёСЋР»СЏ 2026 Рі.</p>
      </div>
      ' + legalSidebarHTML('terms') + '
      <div class="legal-content">
        <div class="legal-card">
          <h2><span class="legal-num">1</span> РЎС‚Р°С‚СѓСЃ РїР»Р°С‚С„РѕСЂРјС‹</h2>
          <p>ShiLOT РЅР°С…РѕРґРёС‚СЃСЏ РІ СЂРµР¶РёРјРµ <strong>РѕС‚РєСЂС‹С‚РѕРіРѕ Р±РµС‚Р°-С‚РµСЃС‚РёСЂРѕРІР°РЅРёСЏ</strong>. Р’СЃРµ СѓСЃР»СѓРіРё РЅР° РїР»Р°С‚С„РѕСЂРјРµ РїСЂРµРґРѕСЃС‚Р°РІР»СЏСЋС‚СЃСЏ В«РєР°Рє РµСЃС‚СЊВ» (as is). РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ РЅРµ РіР°СЂР°РЅС‚РёСЂСѓРµС‚ Р±РµСЃРїРµСЂРµР±РѕР№РЅСѓСЋ СЂР°Р±РѕС‚Сѓ СЃРµСЂРІРёСЃР°, РЅРѕ РїСЂРёР»Р°РіР°РµС‚ РІСЃРµ СѓСЃРёР»РёСЏ РґР»СЏ СЃС‚Р°Р±РёР»СЊРЅРѕСЃС‚Рё Рё Р±РµР·РѕРїР°СЃРЅРѕСЃС‚Рё.</p>
          <p>РќР° РїРµСЂРёРѕРґ Р±РµС‚Р°-С‚РµСЃС‚РёСЂРѕРІР°РЅРёСЏ <strong>РєРѕРјРёСЃСЃРёСЏ РїР»Р°С‚С„РѕСЂРјС‹ СЃРѕСЃС‚Р°РІР»СЏРµС‚ 0%</strong> вЂ” РІСЃРµ СЃСЂРµРґСЃС‚РІР° РѕС‚ Р·Р°РєР°Р·РѕРІ РїРѕСЃС‚СѓРїР°СЋС‚ РёСЃРїРѕР»РЅРёС‚РµР»СЋ РІ РїРѕР»РЅРѕРј РѕР±СЉС‘РјРµ (Р·Р° РІС‹С‡РµС‚РѕРј С„РёРєСЃРёСЂРѕРІР°РЅРЅРѕР№ РєРѕРјРёСЃСЃРёРё РїР»Р°С‚С‘Р¶РЅС‹С… СЃРёСЃС‚РµРј, РµСЃР»Рё РїСЂРёРјРµРЅРёРјРѕ).</p>
          <div class="legal-highlight">вљЎ <strong>Р’Р°Р¶РЅРѕ:</strong> РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ РѕСЃС‚Р°РІР»СЏРµС‚ Р·Р° СЃРѕР±РѕР№ РїСЂР°РІРѕ РёР·РјРµРЅСЏС‚СЊ СЂР°Р·РјРµСЂ РєРѕРјРёСЃСЃРёРё РїРѕСЃР»Рµ Р·Р°РІРµСЂС€РµРЅРёСЏ Р±РµС‚Р°-С‚РµСЃС‚Р°, СѓРІРµРґРѕРјРёРІ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РЅРµ РјРµРЅРµРµ С‡РµРј Р·Р° 14 РґРЅРµР№ С‡РµСЂРµР· РїСѓР±Р»РёРєР°С†РёСЋ РЅР° РґР°РЅРЅРѕР№ СЃС‚СЂР°РЅРёС†Рµ.</div>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">2</span> РџСЂР°РІРёР»Р° РІР·Р°РёРјРѕРґРµР№СЃС‚РІРёСЏ СЃС‚РѕСЂРѕРЅ</h2>
          <p>Р—Р°РєР°Р·С‡РёРє Рё РСЃРїРѕР»РЅРёС‚РµР»СЊ РѕР±СЏР·СѓСЋС‚СЃСЏ:</p>
          <ul>
            <li><b>Р”РѕР±СЂРѕСЃРѕРІРµСЃС‚РЅРѕСЃС‚СЊ.</b> РџСЂРµРґРѕСЃС‚Р°РІР»СЏС‚СЊ РґРѕСЃС‚РѕРІРµСЂРЅСѓСЋ РёРЅС„РѕСЂРјР°С†РёСЋ Рѕ СЃРµР±Рµ, СЃРІРѕРёС… РЅР°РІС‹РєР°С… Рё С‚СЂРµР±РѕРІР°РЅРёСЏС… Рє РїСЂРѕРµРєС‚Сѓ.</li>
            <li><b>РЎРѕР±Р»СЋРґРµРЅРёРµ СЃСЂРѕРєРѕРІ.</b> РСЃРїРѕР»РЅРёС‚РµР»СЊ РІС‹РїРѕР»РЅСЏРµС‚ СЂР°Р±РѕС‚Сѓ РІ РѕРіРѕРІРѕСЂС‘РЅРЅС‹Р№ СЃСЂРѕРє. Р—Р°РєР°Р·С‡РёРє РїСЂРёРЅРёРјР°РµС‚ Рё РѕРїР»Р°С‡РёРІР°РµС‚ СЂР°Р±РѕС‚Сѓ РІ СЃРѕРіР»Р°СЃРѕРІР°РЅРЅС‹Рµ СЃСЂРѕРєРё.</li>
            <li><b>РљРѕРјРјСѓРЅРёРєР°С†РёСЏ.</b> Р’РµСЃС‚Рё РїРµСЂРµРїРёСЃРєСѓ РёСЃРєР»СЋС‡РёС‚РµР»СЊРЅРѕ РІ С‡Р°С‚Рµ РїР»Р°С‚С„РѕСЂРјС‹ вЂ” СЌС‚Рѕ СЃР»СѓР¶РёС‚ РґРѕРєР°Р·Р°С‚РµР»СЊСЃС‚РІРѕРј РїСЂРё СЂР°Р·СЂРµС€РµРЅРёРё СЃРїРѕСЂРѕРІ.</li>
            <li><b>Safe Deal.</b> Р”Р»СЏ С„РёРЅР°РЅСЃРѕРІС‹С… СЂР°СЃС‡С‘С‚РѕРІ РёСЃРїРѕР»СЊР·РѕРІР°С‚СЊ Р±РµР·РѕРїР°СЃРЅСѓСЋ СЃРґРµР»РєСѓ (СЌСЃРєСЂРѕСѓ). РЎСЂРµРґСЃС‚РІР° СЂРµР·РµСЂРІРёСЂСѓСЋС‚СЃСЏ РЅР° Р±Р°Р»Р°РЅСЃРµ Рё РїРµСЂРµС‡РёСЃР»СЏСЋС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ РїРѕСЃР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ Р·Р°РєР°Р·С‡РёРєРѕРј.</li>
          </ul>
          <p>Р—Р°РїСЂРµС‰РµРЅС‹: РїРѕРїС‹С‚РєРё РѕР±РѕР№С‚Рё РїР»Р°С‚С„РѕСЂРјСѓ РґР»СЏ РїСЂРѕРІРµРґРµРЅРёСЏ СЃРґРµР»РѕРє РЅР°РїСЂСЏРјСѓСЋ, РёСЃРїРѕР»СЊР·РѕРІР°РЅРёРµ РЅРµС†РµРЅР·СѓСЂРЅРѕР№ Р»РµРєСЃРёРєРё, СѓРіСЂРѕР·С‹, С€Р°РЅС‚Р°Р¶ Рё РёРЅС‹Рµ С„РѕСЂРјС‹ С‚РѕРєСЃРёС‡РЅРѕРіРѕ РїРѕРІРµРґРµРЅРёСЏ.</p>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">3</span> РџСЂР°РІРёР»Р° РїСѓР±Р»РёРєР°С†РёРё РєРѕРЅС‚РµРЅС‚Р°</h2>
          <p>РџСЂРё РїСѓР±Р»РёРєР°С†РёРё Р·Р°РґР°РЅРёР№, СѓСЃР»СѓРі, РѕС‚РєР»РёРєРѕРІ Рё СЃРѕРѕР±С‰РµРЅРёР№ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ РѕР±СЏР·СѓРµС‚СЃСЏ СЃРѕР±Р»СЋРґР°С‚СЊ СЃР»РµРґСѓСЋС‰РёРµ РїСЂР°РІРёР»Р°:</p>
          <ul>
            <li><b>Р—Р°РїСЂРµС‰С‘РЅ СЃРїР°Рј.</b> РќРµ РґРѕРїСѓСЃРєР°РµС‚СЃСЏ РјРЅРѕРіРѕРєСЂР°С‚РЅР°СЏ РїСѓР±Р»РёРєР°С†РёСЏ РѕРґРёРЅР°РєРѕРІС‹С… Р·Р°РґР°РЅРёР№ РёР»Рё СѓСЃР»СѓРі, Р° С‚Р°РєР¶Рµ СЂР°СЃСЃС‹Р»РєР° СЂРµРєР»Р°РјРЅС‹С… СЃРѕРѕР±С‰РµРЅРёР№.</li>
            <li><b>Р—Р°РїСЂРµС‰С‘РЅ РЅРµР»РµРіР°Р»СЊРЅС‹Р№ РєРѕРЅС‚РµРЅС‚.</b> РќРµР»СЊР·СЏ РїСѓР±Р»РёРєРѕРІР°С‚СЊ РјР°С‚РµСЂРёР°Р»С‹, РЅР°СЂСѓС€Р°СЋС‰РёРµ Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІРѕ Р Р¤ РёР»Рё РјРµР¶РґСѓРЅР°СЂРѕРґРЅРѕРµ РїСЂР°РІРѕ: СЌРєСЃС‚СЂРµРјРёР·Рј, РЅР°СЂРєРѕС‚РёРєРё, РѕСЂСѓР¶РёРµ, РїРѕСЂРЅРѕРіСЂР°С„РёСЏ, РїСЂРёР·С‹РІС‹ Рє РЅР°СЃРёР»РёСЋ.</li>
            <li><b>Р—Р°РїСЂРµС‰С‘РЅ РјР°С‚ Рё РѕСЃРєРѕСЂР±Р»РµРЅРёСЏ.</b> Р’СЃСЏ РєРѕРјРјСѓРЅРёРєР°С†РёСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ РґРѕР»Р¶РЅР° Р±С‹С‚СЊ РІРµР¶Р»РёРІРѕР№ Рё РїСЂРѕС„РµСЃСЃРёРѕРЅР°Р»СЊРЅРѕР№.</li>
            <li><b>РњРѕРґРµСЂР°С†РёСЏ.</b> РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ РѕСЃС‚Р°РІР»СЏРµС‚ Р·Р° СЃРѕР±РѕР№ РїСЂР°РІРѕ СѓРґР°Р»СЏС‚СЊ Р»СЋР±РѕР№ РєРѕРЅС‚РµРЅС‚ Р±РµР· РѕР±СЉСЏСЃРЅРµРЅРёСЏ РїСЂРёС‡РёРЅ, Р° С‚Р°РєР¶Рµ Р±Р»РѕРєРёСЂРѕРІР°С‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ Р·Р° РЅР°СЂСѓС€РµРЅРёРµ РїСЂР°РІРёР».</li>
          </ul>
          <div class="legal-highlight">рџ›Ў <strong>Р¤РёР»СЊС‚СЂ:</strong> Р’СЃРµ Р·Р°РґР°РЅРёСЏ Рё СѓСЃР»СѓРіРё РїСЂРѕС…РѕРґСЏС‚ РїСЂРµРґРІР°СЂРёС‚РµР»СЊРЅСѓСЋ РјРѕРґРµСЂР°С†РёСЋ РїРµСЂРµРґ РїСѓР±Р»РёРєР°С†РёРµР№. РљРѕРЅС‚РµРЅС‚, РЅР°СЂСѓС€Р°СЋС‰РёР№ РїСЂР°РІРёР»Р°, РѕС‚РєР»РѕРЅСЏРµС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё.</div>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">4</span> РћС‚РєР°Р· РѕС‚ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚Рё</h2>
          <p>ShiLOT СЏРІР»СЏРµС‚СЃСЏ <strong>РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅРѕР№ РїР»РѕС‰Р°РґРєРѕР№</strong> Рё РЅРµ СѓС‡Р°СЃС‚РІСѓРµС‚ РЅРµРїРѕСЃСЂРµРґСЃС‚РІРµРЅРЅРѕ РІ СЃРґРµР»РєР°С… РјРµР¶РґСѓ Р·Р°РєР°Р·С‡РёРєР°РјРё Рё РёСЃРїРѕР»РЅРёС‚РµР»СЏРјРё. РџР»Р°С‚С„РѕСЂРјР° РїСЂРµРґРѕСЃС‚Р°РІР»СЏРµС‚ РёРЅСЃС‚СЂСѓРјРµРЅС‚С‹ РґР»СЏ РїРѕРёСЃРєР°, РєРѕРјРјСѓРЅРёРєР°С†РёРё Рё СЂР°СЃС‡С‘С‚РѕРІ, РЅРѕ РЅРµ РЅРµСЃС‘С‚ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚Рё Р·Р°:</p>
          <ul>
            <li><b>РљР°С‡РµСЃС‚РІРѕ СЂР°Р±РѕС‚.</b> РџР»Р°С‚С„РѕСЂРјР° РЅРµ РїСЂРѕРІРµСЂСЏРµС‚ Рё РЅРµ РіР°СЂР°РЅС‚РёСЂСѓРµС‚ РєР°С‡РµСЃС‚РІРѕ РІС‹РїРѕР»РЅРµРЅРёСЏ СѓСЃР»СѓРі С„СЂРёР»Р°РЅСЃРµСЂР°РјРё.</li>
            <li><b>РЎРѕР±Р»СЋРґРµРЅРёРµ СЃСЂРѕРєРѕРІ.</b> РСЃРїРѕР»РЅРёС‚РµР»Рё СЃР°РјРѕСЃС‚РѕСЏС‚РµР»СЊРЅРѕ РѕРїСЂРµРґРµР»СЏСЋС‚ СЃСЂРѕРєРё; РїР»Р°С‚С„РѕСЂРјР° РЅРµ РѕС‚РІРµС‡Р°РµС‚ Р·Р° РёС… РЅР°СЂСѓС€РµРЅРёРµ.</li>
            <li><b>РЈР±С‹С‚РєРё.</b> РџР»Р°С‚С„РѕСЂРјР° РЅРµ РЅРµСЃС‘С‚ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚Рё Р·Р° РїСЂСЏРјС‹Рµ РёР»Рё РєРѕСЃРІРµРЅРЅС‹Рµ СѓР±С‹С‚РєРё, РІРѕР·РЅРёРєС€РёРµ РІ СЂРµР·СѓР»СЊС‚Р°С‚Рµ РёСЃРїРѕР»СЊР·РѕРІР°РЅРёСЏ СЃРµСЂРІРёСЃР°.</li>
            <li><b>Р”РµР№СЃС‚РІРёСЏ С‚СЂРµС‚СЊРёС… Р»РёС†.</b> РџР»Р°С‚С„РѕСЂРјР° РЅРµ РѕС‚РІРµС‡Р°РµС‚ Р·Р° РґРµР№СЃС‚РІРёСЏ РґСЂСѓРіРёС… РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, РІРєР»СЋС‡Р°СЏ РјРѕС€РµРЅРЅРёС‡РµСЃС‚РІРѕ.</li>
          </ul>
          <p>Р’СЃРµ СЃРїРѕСЂС‹ СЂР°Р·СЂРµС€Р°СЋС‚СЃСЏ С‡РµСЂРµР· <strong>Р°СЂР±РёС‚СЂР°Р¶ РїР»Р°С‚С„РѕСЂРјС‹</strong>: РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ РјРѕР¶РµС‚ РѕС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ РІ РєР°СЂС‚РѕС‡РєРµ Р·Р°РєР°Р·Р°. РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ СЂР°СЃСЃРјР°С‚СЂРёРІР°РµС‚ РґРѕРєР°Р·Р°С‚РµР»СЊСЃС‚РІР° (РїРµСЂРµРїРёСЃРєСѓ, С„Р°Р№Р»С‹, РёСЃС‚РѕСЂРёСЋ) Рё РІС‹РЅРѕСЃРёС‚ СЂРµС€РµРЅРёРµ Рѕ СЂР°СЃРїСЂРµРґРµР»РµРЅРёРё Р·Р°СЂРµР·РµСЂРІРёСЂРѕРІР°РЅРЅС‹С… СЃСЂРµРґСЃС‚РІ. Р РµС€РµРЅРёРµ Р°РґРјРёРЅРёСЃС‚СЂР°С†РёРё СЏРІР»СЏРµС‚СЃСЏ РѕРєРѕРЅС‡Р°С‚РµР»СЊРЅС‹Рј.</p>
        </div>
        <div class="legal-card">
          <h2><span class="legal-num">5</span> Р—Р°РєР»СЋС‡РёС‚РµР»СЊРЅС‹Рµ РїРѕР»РѕР¶РµРЅРёСЏ</h2>
          <p>РќР°СЃС‚РѕСЏС‰РµРµ СЃРѕРіР»Р°С€РµРЅРёРµ РІСЃС‚СѓРїР°РµС‚ РІ СЃРёР»Сѓ СЃ РјРѕРјРµРЅС‚Р° СЂРµРіРёСЃС‚СЂР°С†РёРё РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ ShiLOT Рё РґРµР№СЃС‚РІСѓРµС‚ Р±РµСЃСЃСЂРѕС‡РЅРѕ. РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ РёРјРµРµС‚ РїСЂР°РІРѕ РІРЅРѕСЃРёС‚СЊ РёР·РјРµРЅРµРЅРёСЏ РІ СЃРѕРіР»Р°С€РµРЅРёРµ РІ РѕРґРЅРѕСЃС‚РѕСЂРѕРЅРЅРµРј РїРѕСЂСЏРґРєРµ СЃ РѕР±СЏР·Р°С‚РµР»СЊРЅРѕР№ РїСѓР±Р»РёРєР°С†РёРµР№ Р°РєС‚СѓР°Р»СЊРЅРѕР№ РІРµСЂСЃРёРё РЅР° СЌС‚РѕР№ СЃС‚СЂР°РЅРёС†Рµ.</p>
          <p>Р•СЃР»Рё РєР°РєРѕРµ-Р»РёР±Рѕ РїРѕР»РѕР¶РµРЅРёРµ СЃРѕРіР»Р°С€РµРЅРёСЏ Р±СѓРґРµС‚ РїСЂРёР·РЅР°РЅРѕ РЅРµРґРµР№СЃС‚РІРёС‚РµР»СЊРЅС‹Рј, СЌС‚Рѕ РЅРµ Р·Р°С‚СЂР°РіРёРІР°РµС‚ РґРµР№СЃС‚РІРёС‚РµР»СЊРЅРѕСЃС‚СЊ РѕСЃС‚Р°Р»СЊРЅС‹С… РїРѕР»РѕР¶РµРЅРёР№.</p>
          <p>РџРѕ РІСЃРµРј РІРѕРїСЂРѕСЃР°Рј, СЃРІСЏР·Р°РЅРЅС‹Рј СЃ СЃРѕРіР»Р°С€РµРЅРёРµРј, РѕР±СЂР°С‰Р°Р№С‚РµСЃСЊ: <a href="mailto:support@shilot.dev">support@shilot.dev</a></p>
        </div>
      </div>
      <div class="legal-footer-note">
        РСЃРїРѕР»СЊР·СѓСЏ ShiLOT, РІС‹ РїРѕРґС‚РІРµСЂР¶РґР°РµС‚Рµ, С‡С‚Рѕ РѕР·РЅР°РєРѕРјРёР»РёСЃСЊ Рё СЃРѕРіР»Р°СЃРЅС‹ СЃ СѓСЃР»РѕРІРёСЏРјРё РџРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРіРѕ СЃРѕРіР»Р°С€РµРЅРёСЏ.
      </div>
    </div>
  `
}

export function viewPrivacyPage() {
  return `
    <style>
      .pp-hero{text-align:center;padding:64px 16px 40px;position:relative;background:radial-gradient(ellipse at 50% 0%,rgba(0,230,118,.10) 0%,transparent 70%)}
      .pp-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(0,230,118,.12);color:#00E676;border:1px solid rgba(0,230,118,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}
      .pp-pulse-dot{width:6px;height:6px;border-radius:50%;background:#00E676;display:inline-block;animation:ppPulse 1.5s ease-in-out infinite}
      @keyframes ppPulse{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(0,230,118,.4)}50%{opacity:.6;box-shadow:0 0 0 6px rgba(0,230,118,0)}}
      .pp-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,#fff 0%,#00E676 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
      .pp-hero p{font-size:15px;line-height:1.7;color:var(--t-muted,#888);max-width:620px;margin:0 auto}
      .pp-wrapper{display:grid;grid-template-columns:240px 1fr;gap:28px;max-width:1200px;margin:0 auto;padding:0 16px 60px;align-items:start}
      .pp-content{display:flex;flex-direction:column;gap:20px}
      .pp-card{background:rgba(18,18,22,.65);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.06);border-radius:20px;padding:28px 30px;transition:transform .35s ease,border-color .35s ease,box-shadow .35s ease}
      .pp-card:hover{transform:translateY(-4px);border-color:rgba(0,230,118,.25);box-shadow:0 10px 30px rgba(0,230,118,.15)}
      .pp-card h2{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:18px;font-weight:700;color:var(--t-text,#e0e0e0)}
      .pp-card p{margin:0 0 10px;font-size:14px;line-height:1.7;color:var(--t-muted,#888)}
      .pp-card p:last-child{margin-bottom:0}
      .pp-card ul{margin:8px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
      .pp-card ul li{padding:10px 14px;background:rgba(255,255,255,.03);border-radius:10px;font-size:13px;line-height:1.5;color:var(--t-muted,#888);display:flex;align-items:flex-start;gap:10px}
      .pp-card ul li::before{content:"вњ“";color:#00E676;font-weight:800;font-size:15px;flex-shrink:0;margin-top:1px}
      .pp-card ul li b{color:var(--t-text,#e0e0e0)}
      .pp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
      .pp-grid-card{background:rgba(18,18,22,.65);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.06);border-radius:20px;padding:28px 24px;text-align:center;transition:transform .35s ease,border-color .35s ease,box-shadow .35s ease}
      .pp-grid-card:hover{transform:translateY(-4px);border-color:rgba(0,230,118,.25);box-shadow:0 10px 30px rgba(0,230,118,.15)}
      .pp-grid-card .pp-gc-icon{font-size:38px;margin-bottom:14px;display:block}
      .pp-grid-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text,#e0e0e0)}
      .pp-grid-card p{font-size:13px;line-height:1.6;color:var(--t-muted,#888);margin:0}
      .pp-section-title{font-size:20px;font-weight:700;margin:12px 0 18px;color:var(--t-text,#e0e0e0);grid-column:1/-1}
      .pp-section-title:first-of-type{margin-top:0}
      .pp-guarantee{background:linear-gradient(135deg,rgba(0,230,118,.08) 0%,rgba(0,230,118,.03) 100%);border:1px solid rgba(0,230,118,.12);border-radius:16px;padding:28px 32px;text-align:center;font-size:16px;font-weight:600;color:var(--t-text,#e0e0e0);line-height:1.5}
      .pp-guarantee .pp-g-icon{font-size:34px;display:block;margin-bottom:8px}
      .pp-guarantee .pp-g-sub{font-size:13px;font-weight:400;color:var(--t-muted,#888);margin-top:10px;line-height:1.6}
      .pp-actions{display:flex;gap:14px;flex-wrap:wrap;margin-top:16px}
      .pp-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 24px;border-radius:12px;font-size:13px;font-weight:600;border:1px solid rgba(255,255,255,.08);background:rgba(18,18,22,.6);backdrop-filter:blur(8px);color:var(--t-text,#e0e0e0);cursor:pointer;transition:all .25s ease;text-decoration:none}
      .pp-btn:hover{border-color:rgba(0,230,118,.3);background:rgba(0,230,118,.08);color:#00E676;text-decoration:none}
      .pp-btn.primary{background:#00E676;border-color:#00E676;color:#0a0a0f}
      .pp-btn.primary:hover{background:#00c866;border-color:#00c866}
      .pp-footer-note{grid-column:1/-1;text-align:center;padding:24px;background:rgba(18,18,22,.35);backdrop-filter:blur(8px);border-radius:14px;border:1px solid rgba(255,255,255,.04);font-size:13px;color:var(--t-muted,#666)}
      .pp-footer-note a{color:#00E676;text-decoration:none}
      .pp-footer-note a:hover{text-decoration:underline}
      .pp-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:rgba(15,15,20,.95);backdrop-filter:blur(20px);border:1px solid rgba(0,230,118,.2);border-radius:16px;padding:16px 24px;font-size:13px;color:var(--t-text,#e0e0e0);box-shadow:0 8px 32px rgba(0,0,0,.2);z-index:9999;opacity:0;transition:opacity .3s ease;pointer-events:none}
      .pp-toast.show{opacity:1}
      .pp-shield-anim{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:16px;background:rgba(0,230,118,.1);font-size:30px;margin-bottom:14px}
      @media(max-width:860px){.pp-wrapper{grid-template-columns:1fr}.pp-grid{grid-template-columns:1fr}.pp-hero{padding:40px 16px 24px}.pp-hero h1{font-size:24px}.pp-card,.pp-grid-card{padding:20px 18px}.pp-guarantee{padding:20px 18px;font-size:14px}.pp-actions{flex-direction:column}.pp-btn{width:100%;justify-content:center}}
      @media(max-width:480px){.pp-hero{padding:32px 14px 20px}.pp-hero h1{font-size:20px}.pp-card{padding:16px 14px}}
    </style>
    <div class="pp-wrapper">
      <div class="pp-hero" style="grid-column:1/-1">
        <div class="pp-badge"><span class="pp-pulse-dot"></span> рџ›ЎпёЏ PRIVACY & SECURITY</div>
        <div class="pp-shield-anim">рџ›ЎпёЏ</div>
        <h1>Р—Р°С‰РёС‚Р° РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹С… РґР°РЅРЅС‹С…</h1>
        <p>Р’Р°С€Р° РєРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚СЊ вЂ” РЅР°С€ РїСЂРёРѕСЂРёС‚РµС‚. РњС‹ С…СЂР°РЅРёРј РґР°РЅРЅС‹Рµ РІ Р·Р°С€РёС„СЂРѕРІР°РЅРЅРѕРј РІРёРґРµ РЅР° СЃРµСЂРІРµСЂР°С… Supabase Рё РѕР±СЂР°Р±Р°С‚С‹РІР°РµРј РёС… РІ СЃРѕРѕС‚РІРµС‚СЃС‚РІРёРё СЃ Р—Р°РєРѕРЅРѕРј Р РµСЃРїСѓР±Р»РёРєРё Р‘РµР»Р°СЂСѓСЃСЊ в„– 99-Р— В«Рћ Р·Р°С‰РёС‚Рµ РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹С… РґР°РЅРЅС‹С…В» Рё РјРµР¶РґСѓРЅР°СЂРѕРґРЅС‹РјРё СЃС‚Р°РЅРґР°СЂС‚Р°РјРё РїСЂРёРІР°С‚РЅРѕСЃС‚Рё.</p>
      </div>
      ${legalSidebarHTML('privacy')}
      <div class="pp-content">
        <div class="pp-grid">
          <div class="pp-section-title">Р§С‚Рѕ РјС‹ СЃРѕР±РёСЂР°РµРј Рё Р·Р°С‡РµРј</div>
          <div class="pp-grid-card"><span class="pp-gc-icon">рџ“§</span><h3>Email Рё РђРєРєР°СѓРЅС‚</h3><p>Р’Р°С€ email Рё РёРјСЏ РёСЃРїРѕР»СЊР·СѓСЋС‚СЃСЏ РґР»СЏ Р°РІС‚РѕСЂРёР·Р°С†РёРё С‡РµСЂРµР· Supabase Auth / Google OAuth. РњС‹ РЅРёРєРѕРіРґР° РЅРµ СЂР°СЃРєСЂС‹РІР°РµРј РІР°С€ email РґСЂСѓРіРёРј РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРј.</p></div>
          <div class="pp-grid-card"><span class="pp-gc-icon">рџ’¬</span><h3>РЎРѕРѕР±С‰РµРЅРёСЏ Рё Р¤Р°Р№Р»С‹</h3><p>РўРµРєСЃС‚С‹ СЃРѕРѕР±С‰РµРЅРёР№, РёР·РѕР±СЂР°Р¶РµРЅРёСЏ, С„Р°Р№Р»С‹ Рё РіРѕР»РѕСЃРѕРІС‹Рµ СЃРѕРѕР±С‰РµРЅРёСЏ С…СЂР°РЅСЏС‚СЃСЏ РІ Supabase Realtime Рё РЅРµРѕР±С…РѕРґРёРјС‹ РґР»СЏ СЂР°Р±РѕС‚С‹ С‡Р°С‚Р°, Р·Р°РєР°Р·РѕРІ Рё СЂР°Р·СЂРµС€РµРЅРёСЏ СЃРїРѕСЂРѕРІ.</p></div>
          <div class="pp-grid-card"><span class="pp-gc-icon">рџЌЄ</span><h3>РљСЌС€ Рё РњРµС‚СЂРёРєР°</h3><p>РњС‹ РёСЃРїРѕР»СЊР·СѓРµРј Service Worker РґР»СЏ РєСЌС€РёСЂРѕРІР°РЅРёСЏ СЃС‚Р°С‚РёРєРё Рё РЇРЅРґРµРєСЃ.РњРµС‚СЂРёРєСѓ РґР»СЏ СЃР±РѕСЂР° Р°РЅРѕРЅРёРјРЅРѕР№ СЃС‚Р°С‚РёСЃС‚РёРєРё РїРѕСЃРµС‰РµРЅРёР№. Р¤Р°Р№Р»С‹ cookie РЅРµ РёСЃРїРѕР»СЊР·СѓСЋС‚СЃСЏ РґР»СЏ С‚СЂРµРєРёРЅРіР°.</p></div>
        </div>
        <div class="pp-guarantee">
          <span class="pp-g-icon">рџ¤ќ</span>
          РњС‹ РЅРёРєРѕРіРґР° РЅРµ РїСЂРѕРґР°РµРј РІР°С€Рё РґР°РЅРЅС‹Рµ С‚СЂРµС‚СЊРёРј Р»РёС†Р°Рј
          <div class="pp-g-sub">Р—Р° РёСЃРєР»СЋС‡РµРЅРёРµРј СЃР»СѓС‡Р°РµРІ, РїСЂСЏРјРѕ РїСЂРµРґСѓСЃРјРѕС‚СЂРµРЅРЅС‹С… Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІРѕРј, РёР»Рё РїСЂРё РЅРµРѕР±С…РѕРґРёРјРѕСЃС‚Рё РґР»СЏ С„СѓРЅРєС†РёРѕРЅРёСЂРѕРІР°РЅРёСЏ РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂС‹ (С…РѕСЃС‚РёРЅРі Supabase, CDN jsDelivr). Р’СЃРµ РґР°РЅРЅС‹Рµ РїРµСЂРµРґР°СЋС‚СЃСЏ РёСЃРєР»СЋС‡РёС‚РµР»СЊРЅРѕ РїРѕ Р·Р°С€РёС„СЂРѕРІР°РЅРЅС‹Рј РєР°РЅР°Р»Р°Рј (HTTPS / TLS 1.3).</div>
        </div>
        <div class="pp-card">
          <h2>рџ”ђ Р’Р°С€Рё РїСЂР°РІР°</h2>
          <p>Р’ СЃРѕРѕС‚РІРµС‚СЃС‚РІРёРё СЃ Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІРѕРј РІС‹ РёРјРµРµС‚Рµ РїСЂР°РІРѕ:</p>
          <ul>
            <li><b>Р”РѕСЃС‚СѓРї Рє РґР°РЅРЅС‹Рј.</b> Р—Р°РїСЂРѕСЃРёС‚СЊ РїРѕР»РЅСѓСЋ РёРЅС„РѕСЂРјР°С†РёСЋ Рѕ С‚РѕРј, РєР°РєРёРµ РґР°РЅРЅС‹Рµ РјС‹ С…СЂР°РЅРёРј.</li>
            <li><b>РСЃРїСЂР°РІР»РµРЅРёРµ РґР°РЅРЅС‹С….</b> РР·РјРµРЅРёС‚СЊ РёР»Рё РґРѕРїРѕР»РЅРёС‚СЊ СЃРІРѕРё РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹Рµ РґР°РЅРЅС‹Рµ РІ РЅР°СЃС‚СЂРѕР№РєР°С… РїСЂРѕС„РёР»СЏ.</li>
            <li><b>РЈРґР°Р»РµРЅРёРµ РґР°РЅРЅС‹С….</b> Р—Р°РїСЂРѕСЃРёС‚СЊ РїРѕР»РЅРѕРµ СѓРґР°Р»РµРЅРёРµ РІР°С€РµРіРѕ Р°РєРєР°СѓРЅС‚Р° Рё РІСЃРµС… СЃРІСЏР·Р°РЅРЅС‹С… РґР°РЅРЅС‹С….</li>
            <li><b>Р­РєСЃРїРѕСЂС‚ РґР°РЅРЅС‹С….</b> РџРѕР»СѓС‡РёС‚СЊ РєРѕРїРёСЋ РІСЃРµС… РІР°С€РёС… РґР°РЅРЅС‹С… РІ РјР°С€РёРЅРѕС‡РёС‚Р°РµРјРѕРј С„РѕСЂРјР°С‚Рµ.</li>
            <li><b>РћС‚Р·С‹РІ СЃРѕРіР»Р°СЃРёСЏ.</b> Р’ Р»СЋР±РѕР№ РјРѕРјРµРЅС‚ РѕС‚РѕР·РІР°С‚СЊ СЃРѕРіР»Р°СЃРёРµ РЅР° РѕР±СЂР°Р±РѕС‚РєСѓ РґР°РЅРЅС‹С…, С‡С‚Рѕ РїРѕРІР»РµС‡С‘С‚ СѓРґР°Р»РµРЅРёРµ Р°РєРєР°СѓРЅС‚Р°.</li>
          </ul>
          <div class="pp-actions">
            <button class="pp-btn primary" onclick="window.__PP_TOAST('Р—Р°РїСЂРѕСЃ РѕС‚РїСЂР°РІР»РµРЅ Р°РґРјРёРЅРёСЃС‚СЂР°С†РёРё ShiLOT. РњС‹ СЃРІСЏР¶РµРјСЃСЏ СЃ РІР°РјРё РІ Р±Р»РёР¶Р°Р№С€РµРµ РІСЂРµРјСЏ.')">рџ—‘пёЏ Р—Р°РїСЂРѕСЃРёС‚СЊ СѓРґР°Р»РµРЅРёРµ Р°РєРєР°СѓРЅС‚Р°</button>
            <button class="pp-btn" onclick="window.__PP_TOAST('Р—Р°РїСЂРѕСЃ РЅР° СЌРєСЃРїРѕСЂС‚ РґР°РЅРЅС‹С… РѕС‚РїСЂР°РІР»РµРЅ. Р’С‹ РїРѕР»СѓС‡РёС‚Рµ Р°СЂС…РёРІ РЅР° email РІ С‚РµС‡РµРЅРёРµ 48 С‡Р°СЃРѕРІ.')">рџ“Ґ Р—Р°РїСЂРѕСЃРёС‚СЊ СЌРєСЃРїРѕСЂС‚ РґР°РЅРЅС‹С…</button>
          </div>
        </div>
        <div class="pp-card">
          <h2>рџ•’ РҐСЂР°РЅРµРЅРёРµ Рё Р·Р°С‰РёС‚Р°</h2>
          <p>Р’СЃРµ РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹Рµ РґР°РЅРЅС‹Рµ С…СЂР°РЅСЏС‚СЃСЏ РЅР° СЃРµСЂРІРµСЂР°С… Supabase (AWS Frankfurt, Р“РµСЂРјР°РЅРёСЏ) Рё Р·Р°С‰РёС‰РµРЅС‹ СЃР»РµРґСѓСЋС‰РёРјРё РјРµСЂР°РјРё:</p>
          <ul>
            <li><b>РЁРёС„СЂРѕРІР°РЅРёРµ HTTPS / TLS 1.3.</b> Р’СЃРµ РґР°РЅРЅС‹Рµ РїРµСЂРµРґР°СЋС‚СЃСЏ РїРѕ Р·Р°С‰РёС‰С‘РЅРЅРѕРјСѓ РїСЂРѕС‚РѕРєРѕР»Сѓ. РџР°СЂРѕР»Рё С…РµС€РёСЂСѓСЋС‚СЃСЏ Р°Р»РіРѕСЂРёС‚РјРѕРј bcrypt РІСЃС‚СЂРѕРµРЅРЅС‹РјРё СЃСЂРµРґСЃС‚РІР°РјРё Supabase Auth.</li>
            <li><b>RLS-РїРѕР»РёС‚РёРєРё Supabase.</b> РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ РІРёРґРёС‚ С‚РѕР»СЊРєРѕ СЃРІРѕРё РґР°РЅРЅС‹Рµ. Р”Р°Р¶Рµ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ РЅРµ РёРјРµРµС‚ РїСЂСЏРјРѕРіРѕ РґРѕСЃС‚СѓРїР° Рє СЃРѕРґРµСЂР¶РёРјРѕРјСѓ РїСЂРёРІР°С‚РЅС‹С… СЃРѕРѕР±С‰РµРЅРёР№.</li>
            <li><b>Р РµР·РµСЂРІРЅРѕРµ РєРѕРїРёСЂРѕРІР°РЅРёРµ.</b> Р‘Р°Р·Р° РґР°РЅРЅС‹С… РµР¶РµРґРЅРµРІРЅРѕ СЂРµР·РµСЂРІРёСЂСѓРµС‚СЃСЏ. РЎСЂРѕРє С…СЂР°РЅРµРЅРёСЏ СЂРµР·РµСЂРІРЅС‹С… РєРѕРїРёР№ вЂ” 30 РґРЅРµР№, РїРѕСЃР»Рµ С‡РµРіРѕ РѕРЅРё Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё СѓРґР°Р»СЏСЋС‚СЃСЏ.</li>
            <li><b>РЎСЂРѕРє С…СЂР°РЅРµРЅРёСЏ.</b> РњС‹ С…СЂР°РЅРёРј РІР°С€Рё РґР°РЅРЅС‹Рµ РґРѕ РјРѕРјРµРЅС‚Р° СѓРґР°Р»РµРЅРёСЏ Р°РєРєР°СѓРЅС‚Р°. РџРѕСЃР»Рµ Р·Р°РїСЂРѕСЃР° РЅР° СѓРґР°Р»РµРЅРёРµ РІСЃРµ РґР°РЅРЅС‹Рµ Р±РµР·РІРѕР·РІСЂР°С‚РЅРѕ СѓРґР°Р»СЏСЋС‚СЃСЏ РІ С‚РµС‡РµРЅРёРµ 7 СЂР°Р±РѕС‡РёС… РґРЅРµР№.</li>
          </ul>
        </div>
      </div>
      <div class="pp-footer-note">
        РџРѕ РІРѕРїСЂРѕСЃР°Рј РѕР±СЂР°Р±РѕС‚РєРё РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹С… РґР°РЅРЅС‹С…: <a href="mailto:support@shilot.xyz">support@shilot.xyz</a>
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
    if (vVolume) vVolume.textContent = volume.toLocaleString() + ' в‚Ѕ';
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
          btnCopy.innerHTML = '<span class="btn-text">РЎРєРѕРїРёСЂРѕРІР°РЅРѕ! вњ“</span>';
          btnCopy.classList.add('copied');
          setTimeout(function() {
            btnCopy.innerHTML = '<span class="btn-text">РљРѕРїРёСЂРѕРІР°С‚СЊ</span>';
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
    '#hiw-app{--hiw-bg:radial-gradient(ellipse at 50% 0%,rgba(0,230,118,.12) 0%,transparent 70%);--hiw-card-bg:rgba(15,15,20,.75);--hiw-border:rgba(255,255,255,.06);--hiw-neon:hsla(148,100%,45%,1);--hiw-neon-soft:rgba(0,230,118,.12);min-height:100vh;padding-bottom:60px}' +
    '.hiw-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.hiw-hero{text-align:center;padding:64px 16px 40px;position:relative;background:var(--hiw-bg)}' +
    '.hiw-badge{display:inline-flex;align-items:center;gap:6px;background:var(--hiw-neon-soft);color:var(--hiw-neon);border:1px solid rgba(0,230,118,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.hiw-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 14px;background:linear-gradient(135deg,#fff 0%,var(--hiw-neon) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.hiw-hero p{font-size:16px;line-height:1.6;color:var(--t-muted,#888);max-width:580px;margin:0 auto 32px}' +
    '.hiw-toggle-group{display:inline-flex;background:rgba(18,18,22,.6);backdrop-filter:blur(12px);border-radius:60px;padding:3px;border:1px solid var(--hiw-border);margin-bottom:48px}' +
    '.hiw-toggle-btn{padding:10px 28px;border-radius:60px;font-size:14px;font-weight:600;border:none;background:transparent;color:var(--t-muted,#888);cursor:pointer;transition:all .3s ease;outline:none}' +
    '.hiw-toggle-btn.active{background:var(--hiw-neon);color:#0a0a0f;box-shadow:0 0 20px rgba(0,230,118,.25)}' +
    '.hiw-toggle-btn:hover:not(.active){color:var(--t-text,#e0e0e0)}' +
    '.hiw-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:48px}' +
    '.hiw-step{background:var(--hiw-card-bg);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid var(--hiw-border);border-radius:20px;padding:28px 22px;text-align:center;transition:all .4s cubic-bezier(.22,1,.36,1);position:relative;overflow:hidden}' +
    '.hiw-step:hover{transform:translateY(-6px);border-color:rgba(0,230,118,.4);box-shadow:inset 0 1px 0 0 rgba(255,255,255,.2),0 20px 40px rgba(0,230,118,.2)}' +
    '.hiw-step::before{content:"";position:absolute;top:-50%;left:-50%;width:200%;height:200%;background:radial-gradient(circle at center,rgba(0,230,118,.03),transparent 70%);opacity:0;transition:opacity .6s ease;pointer-events:none}' +
    '.hiw-step:hover::before{opacity:1}' +
    '.hiw-step-num{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:14px;background:var(--hiw-neon-soft);color:var(--hiw-neon);font-size:18px;font-weight:800;margin-bottom:16px;transition:all .3s ease;position:relative}' +
    '.hiw-step:hover .hiw-step-num{background:rgba(0,230,118,.18);box-shadow:0 0 24px rgba(0,230,118,.15)}' +
    '.hiw-step-num::after{content:"";position:absolute;inset:-3px;border-radius:16px;border:1px solid rgba(0,230,118,.12);opacity:0;transition:opacity .3s ease}' +
    '.hiw-step:hover .hiw-step-num::after{opacity:1}' +
    '.hiw-step-icon{font-size:32px;margin-bottom:12px;display:block}' +
    '.hiw-step h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text,#e0e0e0);line-height:1.3}' +
    '.hiw-step p{font-size:13px;line-height:1.6;color:var(--t-muted,#888);margin:0}' +
    '.hiw-compare{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}' +
    '.hiw-compare-card{background:var(--hiw-card-bg);backdrop-filter:blur(20px);border:1px solid var(--hiw-border);border-radius:20px;padding:28px 24px;transition:all .4s ease}' +
    '.hiw-compare-card:hover{border-color:rgba(0,230,118,.3);box-shadow:0 12px 32px rgba(0,230,118,.08);transform:translateY(-3px)}' +
    '.hiw-compare-card.hiw-customer{background:linear-gradient(135deg,rgba(0,230,118,.06),rgba(18,18,22,.8))}' +
    '.hiw-compare-card h3{font-size:17px;font-weight:700;margin:0 0 6px;color:var(--t-text,#e0e0e0)}' +
    '.hiw-compare-card .hiw-role-badge{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;padding:3px 10px;border-radius:6px;margin-bottom:10px}' +
    '.hiw-customer .hiw-role-badge{background:rgba(0,230,118,.12);color:var(--hiw-neon)}' +
    '.hiw-freelancer .hiw-role-badge{background:rgba(99,102,241,.12);color:#818cf8}' +
    '.hiw-compare-card.hiw-freelancer{background:linear-gradient(135deg,rgba(99,102,241,.06),rgba(18,18,22,.8))}' +
    '.hiw-compare-card ul{list-style:none;padding:0;margin:12px 0 0;display:flex;flex-direction:column;gap:8px}' +
    '.hiw-compare-card ul li{padding:10px 14px;background:rgba(255,255,255,.03);border-radius:10px;font-size:13px;line-height:1.5;color:var(--t-muted,#888);display:flex;align-items:center;gap:8px}' +
    '.hiw-compare-card ul li::before{content:"вњЁ";font-size:14px}' +
    '.hiw-compare-card ul li b{color:var(--t-text,#e0e0e0)}' +
    '.hiw-cta{text-align:center;padding:48px 16px}' +
    '.hiw-cta h2{font-size:28px;font-weight:800;margin:0 0 10px;background:linear-gradient(135deg,#fff 0%,var(--hiw-neon) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.hiw-cta p{color:var(--t-muted,#888);margin:0 0 24px;font-size:15px}' +
    '.hiw-cta .hiw-cta-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 32px;border-radius:60px;font-size:15px;font-weight:700;border:none;background:var(--hiw-neon);color:#0a0a0f;cursor:pointer;transition:all .3s ease;text-decoration:none;box-shadow:0 4px 24px rgba(0,230,118,.3)}' +
    '.hiw-cta .hiw-cta-btn:hover{transform:translateY(-2px);box-shadow:0 8px 32px rgba(0,230,118,.4)}' +
    '@media(max-width:900px){.hiw-steps{grid-template-columns:repeat(2,1fr)}.hiw-compare{grid-template-columns:1fr}}' +
    '@media(max-width:500px){.hiw-steps{grid-template-columns:1fr}.hiw-hero{padding:40px 16px 24px}.hiw-step{padding:20px 16px}.hiw-compare-card{padding:20px 16px}}' +
    '</style>' +
    '<div class="hiw-hero"><div class="hiw-badge">рџљЂ РџРћРЁРђР“РћР’РћР• Р РЈРљРћР’РћР”РЎРўР’Рћ</div><h1>РџСЂРѕСЃС‚РѕР№ РїСѓС‚СЊ РѕС‚ РёРґРµРё РґРѕ РіРѕС‚РѕРІРѕРіРѕ СЂРµР·СѓР»СЊС‚Р°С‚Р° вљЎ</h1><p>ShiLOT вЂ” С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃ СЃ РЅСѓР»РµРІРѕР№ РєРѕРјРёСЃСЃРёРµР№. Р’С‹Р±РµСЂРёС‚Рµ СЃРІРѕСЋ СЂРѕР»СЊ РЅРёР¶Рµ Рё СѓР·РЅР°Р№С‚Рµ, РєР°Рє РЅР°С‡Р°С‚СЊ Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ РёР»Рё РЅР°С…РѕРґРёС‚СЊ РёСЃРїРѕР»РЅРёС‚РµР»РµР№.</p><div class="hiw-toggle-group"><button class="hiw-toggle-btn active" data-hiw-role="customer" onclick="document.getElementById('+"'hiw-app'"+').setAttribute('+"'data-hiw-role'"+','+"'customer'"+');this.parentElement.querySelectorAll('+"'.hiw-toggle-btn'"+').forEach(function(b){b.classList.remove('+"'active'"+')});this.classList.add('+"'active'"+');document.getElementById('+"'hiw-steps-grid'"+').innerHTML=window.__HIW_CUSTOMER">рџ‘¤ РЇ Р—Р°РєР°Р·С‡РёРє</button><button class="hiw-toggle-btn" data-hiw-role="freelancer" onclick="document.getElementById('+"'hiw-app'"+').setAttribute('+"'data-hiw-role'"+','+"'freelancer'"+');this.parentElement.querySelectorAll('+"'.hiw-toggle-btn'"+').forEach(function(b){b.classList.remove('+"'active'"+')});this.classList.add('+"'active'"+');document.getElementById('+"'hiw-steps-grid'"+').innerHTML=window.__HIW_FREELANCER">рџ’ј РЇ Р¤СЂРёР»Р°РЅСЃРµСЂ</button></div></div>' +
    '<div class="hiw-container"><div id="hiw-steps-grid" class="hiw-steps"></div>' +
    '<div class="hiw-compare"><div class="hiw-compare-card hiw-customer"><div class="hiw-role-badge">рџ‘¤ Р—РђРљРђР—Р§РРљ</div><h3>Р”Р»СЏ С‚РµС…, РєС‚Рѕ РёС‰РµС‚ РёСЃРїРѕР»РЅРёС‚РµР»РµР№</h3><ul><li><b>Р Р°Р·РјРµСЃС‚РёС‚Рµ Р·Р°РєР°Р·</b> вЂ” Р±РµСЃРїР»Р°С‚РЅРѕ, Р·Р° 30 СЃРµРєСѓРЅРґ</li><li><b>Р’С‹Р±РµСЂРёС‚Рµ РёСЃРїРѕР»РЅРёС‚РµР»СЏ</b> РїРѕ РїРѕСЂС‚С„РѕР»РёРѕ РІ РўР°РІРµСЂРЅРµ</li><li><b>Р Р°Р±РѕС‚Р°Р№С‚Рµ РІ С‡Р°С‚Рµ</b> СЃ Realtime-Р±РµР·РѕРїР°СЃРЅРѕСЃС‚СЊСЋ</li><li><b>РћРїР»Р°С‚Р° РїРѕСЃР»Рµ РїСЂРёС‘РјРєРё</b> вЂ” Safe Deal СЃ СЌСЃРєСЂРѕСѓ</li></ul></div><div class="hiw-compare-card hiw-freelancer"><div class="hiw-role-badge">рџ’ј Р¤Р РР›РђРќРЎР•Р </div><h3>Р”Р»СЏ С‚РµС…, РєС‚Рѕ С…РѕС‡РµС‚ Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ</h3><ul><li><b>РЎРѕР·РґР°Р№С‚Рµ РїСЂРѕС„РёР»СЊ</b> Рё РІРёС‚СЂРёРЅСѓ СѓСЃР»СѓРі</li><li><b>РћС‚РєР»РёРєР°Р№С‚РµСЃСЊ Р±РµСЃРїР»Р°С‚РЅРѕ</b> РІ Р»РµРЅС‚Рµ РўР°РІРµСЂРЅС‹</li><li><b>Р’С‹РїРѕР»РЅСЏР№С‚Рµ Р·Р°РєР°Р·</b> РІ СѓРґРѕР±РЅРѕРј СЂР°Р±РѕС‡РµРј РїСЂРѕСЃС‚СЂР°РЅСЃС‚РІРµ</li><li><b>РџРѕР»СѓС‡Р°Р№С‚Рµ 100% РѕРїР»Р°С‚С‹</b> Р±РµР· РєРѕРјРёСЃСЃРёР№ РїР»Р°С‚С„РѕСЂРјС‹</li></ul></div></div>' +
    '<div class="hiw-cta"><h2>Р“РѕС‚РѕРІС‹ РЅР°С‡Р°С‚СЊ? рџљЂ</h2><p>РџСЂРёСЃРѕРµРґРёРЅСЏР№С‚РµСЃСЊ Рє СЃРѕРѕР±С‰РµСЃС‚РІСѓ ShiLOT РїСЂСЏРјРѕ СЃРµР№С‡Р°СЃ</p><a href="/register" data-link class="hiw-cta-btn">РќР°С‡Р°С‚СЊ Р±РµСЃРїР»Р°С‚РЅРѕ в†’</a></div></div></div>'
}

window.__HIW_CUSTOMER = [
  '<div class="hiw-step"><span class="hiw-step-icon">рџ“ќ</span><div class="hiw-step-num">1</div><h3>РџСѓР±Р»РёРєР°С†РёСЏ Р·Р°РєР°Р·Р° Р·Р° 30 СЃРµРєСѓРЅРґ</h3><p>Р Р°Р·РјРµСЃС‚РёС‚Рµ Р·Р°РґР°РЅРёРµ Р±РµСЃРїР»Р°С‚РЅРѕ вЂ” РїРѕРґСЂРѕР±РЅРѕРµ РѕРїРёСЃР°РЅРёРµ, Р±СЋРґР¶РµС‚, СЃСЂРѕРєРё. РњРіРЅРѕРІРµРЅРЅР°СЏ РјРѕРґРµСЂР°С†РёСЏ Рё РїРѕРїР°РґР°РЅРёРµ РІ Р»РµРЅС‚Сѓ РўР°РІРµСЂРЅС‹.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">рџ‘Ґ</span><div class="hiw-step-num">2</div><h3>Р’С‹Р±РѕСЂ РёСЃРїРѕР»РЅРёС‚РµР»СЏ РїРѕ РїРѕСЂС‚С„РѕР»РёРѕ</h3><p>РџСЂРѕСЃРјР°С‚СЂРёРІР°Р№С‚Рµ РѕС‚РєР»РёРєРё, РёР·СѓС‡Р°Р№С‚Рµ РїРѕСЂС‚С„РѕР»РёРѕ Рё СЂРµР№С‚РёРЅРі С„СЂРёР»Р°РЅСЃРµСЂРѕРІ. РЎРІСЏР¶РёС‚РµСЃСЊ СЃ РїРѕРґС…РѕРґСЏС‰РёРј РєР°РЅРґРёРґР°С‚РѕРј С‡РµСЂРµР· С‡Р°С‚.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">рџ¤ќ</span><div class="hiw-step-num">3</div><h3>Р‘РµР·РѕРїР°СЃРЅР°СЏ СЂР°Р±РѕС‚Р° С‡РµСЂРµР· С‡Р°С‚</h3><p>Realtime-С‡Р°С‚, РѕР±РјРµРЅ С„Р°Р№Р»Р°РјРё, РіРѕР»РѕСЃРѕРІС‹Рµ СЃРѕРѕР±С‰РµРЅРёСЏ. Р’СЃС‚СЂРѕРµРЅРЅС‹Р№ Safe Deal СЂРµР·РµСЂРІРёСЂСѓРµС‚ СЃСЂРµРґСЃС‚РІР° РЅР° РІСЂРµРјСЏ СЂР°Р±РѕС‚С‹.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">вњ…</span><div class="hiw-step-num">4</div><h3>РџСЂРёС‘Рј СЂР°Р±РѕС‚С‹ Р±РµР· РєРѕРјРёСЃСЃРёР№</h3><p>РџСЂРѕРІРµСЂСЊС‚Рµ СЂРµР·СѓР»СЊС‚Р°С‚, РїРѕРґС‚РІРµСЂРґРёС‚Рµ РІС‹РїРѕР»РЅРµРЅРёРµ. РСЃРїРѕР»РЅРёС‚РµР»СЊ РїРѕР»СѓС‡Р°РµС‚ 100% РѕРїР»Р°С‚С‹ вЂ” ShiLOT РЅРµ Р±РµСЂС‘С‚ РєРѕРјРёСЃСЃРёСЋ РЅР° СЌС‚Р°РїРµ Р±РµС‚Р°-С‚РµСЃС‚Р°.</p></div>'
].join('')

window.__HIW_FREELANCER = [
  '<div class="hiw-step"><span class="hiw-step-icon">рџЋЁ</span><div class="hiw-step-num">1</div><h3>РЎРѕР·РґР°РЅРёРµ РїСЂРѕС„РёР»СЏ Рё РІРёС‚СЂРёРЅС‹ СѓСЃР»СѓРі</h3><p>Р—Р°РїРѕР»РЅРёС‚Рµ РїРѕСЂС‚С„РѕР»РёРѕ, СѓРєР°Р¶РёС‚Рµ РЅР°РІС‹РєРё, СЃРѕР·РґР°Р№С‚Рµ РІРёС‚СЂРёРЅСѓ СѓСЃР»СѓРі СЃ РїСЂРёРјРµСЂР°РјРё СЂР°Р±РѕС‚. РџРѕР»СѓС‡Р°Р№С‚Рµ Р·Р°СЏРІРєРё РѕС‚ Р·Р°РєР°Р·С‡РёРєРѕРІ РЅР°РїСЂСЏРјСѓСЋ.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-icon">рџЋЇ</span><div class="hiw-step-num">2</div><h3>Р‘РµСЃРїР»Р°С‚РЅС‹Рµ РѕС‚РєР»РёРєРё РІ РўР°РІРµСЂРЅРµ</h3><p>РџСЂРѕСЃРјР°С‚СЂРёРІР°Р№С‚Рµ Р·Р°РґР°РЅРёСЏ РІ Р»РµРЅС‚Рµ РўР°РІРµСЂРЅС‹ Рё РѕС‚РєР»РёРєР°Р№С‚РµСЃСЊ Р±РµСЃРїР»Р°С‚РЅРѕ. РќРёРєР°РєРёС… РїР»Р°РЅРѕРІ Рё РєРѕРЅРЅРµРєС‚РѕРІ вЂ” С‚РѕР»СЊРєРѕ РІР°С€ С‚Р°Р»Р°РЅС‚.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-num">3</span><h3>Р’С‹РїРѕР»РЅРµРЅРёРµ Р·Р°РєР°Р·Р°</h3><p>Р Р°Р±РѕС‚Р°Р№С‚Рµ РІ СЃС‚СЂСѓРєС‚СѓСЂРёСЂРѕРІР°РЅРЅРѕРј СЂР°Р±РѕС‡РµРј РїСЂРѕСЃС‚СЂР°РЅСЃС‚РІРµ СЃ С‡РµРє-Р»РёСЃС‚Р°РјРё, С„Р°Р№Р»Р°РјРё Рё С‡Р°С‚РѕРј. Р—Р°РєР°Р·С‡РёРє РІРёРґРёС‚ РїСЂРѕРіСЂРµСЃСЃ РІ СЂРµР°Р»СЊРЅРѕРј РІСЂРµРјРµРЅРё.</p></div>',
  '<div class="hiw-step"><span class="hiw-step-num">4</span><h3>РџРѕР»СѓС‡РµРЅРёРµ 100% РѕРїР»Р°С‚С‹ РЅР° СЃС‡С‘С‚</h3><p>РџРѕСЃР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ Р·Р°РєР°Р·С‡РёРєРѕРј СЃСЂРµРґСЃС‚РІР° РјРіРЅРѕРІРµРЅРЅРѕ РїРѕСЃС‚СѓРїР°СЋС‚ РЅР° Р±Р°Р»Р°РЅСЃ. Р’С‹РІРѕРґ Р±РµР· Р·Р°РґРµСЂР¶РµРє РЅР° Р»СЋР±СѓСЋ РєР°СЂС‚Сѓ Р Р¤.</p></div>'
].join('')

document.addEventListener('DOMContentLoaded', function() {
  var el = document.getElementById('hiw-steps-grid')
  if (el && !el.innerHTML) el.innerHTML = window.__HIW_CUSTOMER
})

export function viewFaqPage() {
  return '<div id="faq-app">' +
    '<style>' +
    '#faq-app{min-height:100vh;padding-bottom:60px}' +
    '.faq-hero{text-align:center;padding:64px 16px 40px;position:relative;background:radial-gradient(ellipse at 50% 0%,rgba(99,102,241,.10) 0%,transparent 70%)}' +
    '.faq-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(99,102,241,.12);color:#818cf8;border:1px solid rgba(99,102,241,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.faq-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 14px;background:linear-gradient(135deg,#fff 0%,#818cf8 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.faq-hero p{font-size:16px;line-height:1.6;color:var(--t-muted,#888);max-width:560px;margin:0 auto}' +
    '.faq-container{max-width:820px;margin:0 auto;padding:0 16px}' +
    '.faq-search-wrap{position:relative;margin-bottom:24px}' +
    '.faq-search-wrap .faq-search-icon{position:absolute;left:18px;top:50%;transform:translateY(-50%);font-size:18px;opacity:.5;pointer-events:none}' +
    '.faq-search{width:100%;padding:16px 18px 16px 50px;border-radius:60px;border:1px solid rgba(255,255,255,.06);background:rgba(15,15,20,.6);backdrop-filter:blur(12px);color:var(--t-text,#e0e0e0);font-size:14px;outline:none;transition:all .3s ease;box-sizing:border-box}' +
    '.faq-search::placeholder{color:var(--t-muted,#555)}' +
    '.faq-search:focus{border-color:rgba(129,140,248,.3);box-shadow:0 0 0 3px rgba(129,140,248,.08)}' +
    '.faq-chip-group{display:flex;gap:8px;margin-bottom:32px;flex-wrap:wrap}' +
    '.faq-chip{padding:8px 18px;border-radius:60px;font-size:13px;font-weight:600;border:1px solid rgba(255,255,255,.06);background:rgba(15,15,20,.4);color:var(--t-muted,#888);cursor:pointer;transition:all .25s ease;outline:none;white-space:nowrap}' +
    '.faq-chip:hover{border-color:rgba(129,140,248,.2);color:var(--t-text,#e0e0e0)}' +
    '.faq-chip.active{background:rgba(129,140,248,.12);border-color:rgba(129,140,248,.25);color:#818cf8}' +
    '.faq-list{display:flex;flex-direction:column;gap:12px}' +
    '.faq-accordion{background:rgba(15,15,20,.65);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.06);border-radius:16px;overflow:hidden;transition:all .3s ease}' +
    '.faq-accordion:hover{border-color:rgba(129,140,248,.15);box-shadow:0 4px 16px rgba(0,0,0,.12)}' +
    '.faq-accordion.open{border-color:rgba(129,140,248,.2)}' +
    '.faq-accordion .faq-q{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;background:none;border:none;color:var(--t-text,#e0e0e0);font-size:14px;font-weight:600;cursor:pointer;text-align:left;transition:all .3s ease;outline:none;line-height:1.4}' +
    '.faq-accordion:hover .faq-q{color:#fff}' +
    '.faq-accordion .faq-arrow{flex-shrink:0;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:rgba(255,255,255,.04);font-size:14px;transition:all .3s ease;color:var(--t-muted,#666)}' +
    '.faq-accordion.open .faq-arrow{transform:rotate(180deg);background:rgba(129,140,248,.12);color:#818cf8}' +
    '.faq-accordion .faq-body{max-height:0;overflow:hidden;transition:max-height .4s cubic-bezier(.22,1,.36,1),opacity .3s ease,padding .3s ease;opacity:0;padding:0 22px}' +
    '.faq-accordion.open .faq-body{max-height:400px;opacity:1;padding:0 22px 20px}' +
    '.faq-accordion .faq-body-inner{font-size:13px;line-height:1.7;color:var(--t-muted,#888)}' +
    '.faq-accordion .faq-body-inner a{color:var(--hiw-neon,#1DBF73);text-decoration:none}' +
    '.faq-accordion .faq-body-inner a:hover{text-decoration:underline}' +
    '.faq-accordion .faq-tag{display:inline-block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding:2px 8px;border-radius:4px;margin-left:12px;opacity:.7}' +
    '.faq-tag-safety{background:rgba(0,230,118,.1);color:#00E676}' +
    '.faq-tag-payment{background:rgba(251,191,36,.1);color:#fbbf24}' +
    '.faq-tag-orders{background:rgba(99,102,241,.1);color:#818cf8}' +
    '.faq-tag-account{background:rgba(236,72,153,.1);color:#ec4899}' +
    '.faq-empty{text-align:center;padding:48px 16px;color:var(--t-muted,#666);font-size:15px}' +
    '.faq-empty .faq-empty-icon{font-size:48px;margin-bottom:12px;display:block}' +
    '@media(max-width:500px){.faq-hero{padding:40px 16px 24px}.faq-accordion .faq-q{padding:14px 16px;font-size:13px}.faq-chip{padding:6px 14px;font-size:12px}.faq-search{padding:14px 14px 14px 44px;font-size:13px}}' +
    '</style>' +
    '<div class="faq-hero"><div class="faq-badge">вќ“ HEY, LOOK HERE!</div><h1>Р’РѕРїСЂРѕСЃС‹ Рё РѕС‚РІРµС‚С‹</h1><p>Р’СЃС‘, С‡С‚Рѕ РІС‹ С…РѕС‚РµР»Рё Р·РЅР°С‚СЊ Рѕ С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃРµ ShiLOT. РќР°Р№РґРёС‚Рµ РѕС‚РІРµС‚ СЃ РїРѕРјРѕС‰СЊСЋ РїРѕРёСЃРєР° РёР»Рё РІС‹Р±РµСЂРёС‚Рµ РєР°С‚РµРіРѕСЂРёСЋ.</p></div>' +
    '<div class="faq-container"><div class="faq-search-wrap"><span class="faq-search-icon">рџ”Ќ</span><input class="faq-search" id="faqSearch" type="text" placeholder="РС‰РёС‚Рµ РѕС‚РІРµС‚ (РЅР°РїСЂРёРјРµСЂ, РєРѕРјРёСЃСЃРёСЏ, РїСЂРѕС„РёР»СЊ, С‡Р°С‚)..." oninput="window.__FAQ_FILTER&&window.__FAQ_FILTER()"></div>' +
    '<div class="faq-chip-group" id="faqChips"><button class="faq-chip active" data-faq-cat="all" onclick="window.__FAQ_SETCAT(this)">рџ”Ґ Р’СЃРµ РІРѕРїСЂРѕСЃС‹</button><button class="faq-chip" data-faq-cat="safety" onclick="window.__FAQ_SETCAT(this)">рџ›ЎпёЏ Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ</button><button class="faq-chip" data-faq-cat="payment" onclick="window.__FAQ_SETCAT(this)">рџ’і РћРїР»Р°С‚Р°</button><button class="faq-chip" data-faq-cat="orders" onclick="window.__FAQ_SETCAT(this)">рџ“¦ Р—Р°РєР°Р·С‹</button><button class="faq-chip" data-faq-cat="account" onclick="window.__FAQ_SETCAT(this)">рџ‘¤ РђРєРєР°СѓРЅС‚</button></div>' +
    '<div class="faq-list" id="faqList"></div></div></div>'
}

window.__FAQ_DATA = [
  {q:"РџРѕС‡РµРјСѓ РЅР° ShiLOT 0% РєРѕРјРёСЃСЃРёРё?",a:"РњС‹ РЅР°С…РѕРґРёРјСЃСЏ РІ СЂРµР¶РёРјРµ <b>РћС‚РєСЂС‹С‚РѕРіРѕ Р‘РµС‚Р°-С‚РµСЃС‚Р°</b> Рё СЂР°Р·РІРёРІР°РµРј СЌРєРѕСЃРёСЃС‚РµРјСѓ. Р’ СЌС‚РѕС‚ РїРµСЂРёРѕРґ РїР»Р°С‚С„РѕСЂРјР° РЅРµ РІР·РёРјР°РµС‚ РєРѕРјРёСЃСЃРёСЋ СЃ Р·Р°РєР°Р·РѕРІ вЂ” РёСЃРїРѕР»РЅРёС‚РµР»СЊ РїРѕР»СѓС‡Р°РµС‚ 100% РѕРїР»Р°С‚С‹. Р­С‚Рѕ РЅР°С€Р° РёРЅРІРµСЃС‚РёС†РёСЏ РІ СЃРѕРѕР±С‰РµСЃС‚РІРѕ: РјС‹ С…РѕС‚РёРј, С‡С‚РѕР±С‹ РєР°Рє РјРѕР¶РЅРѕ Р±РѕР»СЊС€Рµ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ РїРѕРїСЂРѕР±РѕРІР°Р»Рё ShiLOT Рё РїРѕРјРѕРіР»Рё РЅР°Рј СЃРґРµР»Р°С‚СЊ РµРіРѕ Р»СѓС‡С€Рµ. РџРѕСЃР»Рµ РІС‹С…РѕРґР° РёР· Р±РµС‚С‹ РєРѕРјРёСЃСЃРёСЏ СЃРѕСЃС‚Р°РІРёС‚ 5вЂ“10% (С‚РѕС‡РЅС‹Рµ СѓСЃР»РѕРІРёСЏ Р±СѓРґСѓС‚ РѕР±СЉСЏРІР»РµРЅС‹ Р·Р°СЂР°РЅРµРµ Р·Р° 14 РґРЅРµР№).",cat:"payment"},
  {q:"РљР°Рє Р±РµР·РѕРїР°СЃРЅРѕ РѕРїР»Р°С‚РёС‚СЊ Р·Р°РєР°Р·?",a:"ShiLOT РёСЃРїРѕР»СЊР·СѓРµС‚ РјРµС…Р°РЅРёР·Рј <b>Safe Deal</b>: РІС‹ РїРѕРїРѕР»РЅСЏРµС‚Рµ Р±Р°Р»Р°РЅСЃ, СЃСЂРµРґСЃС‚РІР° СЂРµР·РµСЂРІРёСЂСѓСЋС‚СЃСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ (СЌСЃРєСЂРѕСѓ) Рё РїРµСЂРµС‡РёСЃР»СЏСЋС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ РІР°С€РµРіРѕ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ, С‡С‚Рѕ СЂР°Р±РѕС‚Р° РІС‹РїРѕР»РЅРµРЅР°. РќРёРєР°РєРёС… РїСЂРµРґРѕРїР»Р°С‚ РЅР°РїСЂСЏРјСѓСЋ С„СЂРёР»Р°РЅСЃРµСЂСѓ вЂ” РІР°С€Рё РґРµРЅСЊРіРё Р·Р°С‰РёС‰РµРЅС‹. Р’ СЃР»СѓС‡Р°Рµ СЃРїРѕСЂР° Р°РґРјРёРЅРёСЃС‚СЂР°С†РёСЏ СЂР°СЃСЃРјР°С‚СЂРёРІР°РµС‚ РґРѕРєР°Р·Р°С‚РµР»СЊСЃС‚РІР° Рё РІС‹РЅРѕСЃРёС‚ СЂРµС€РµРЅРёРµ.",cat:"safety"},
  {q:"РљР°Рє СЃРІСЏР·Р°С‚СЊСЃСЏ СЃ РёСЃРїРѕР»РЅРёС‚РµР»РµРј РёР»Рё Р·Р°РєР°Р·С‡РёРєРѕРј?",a:"РќР° РїР»Р°С‚С„РѕСЂРјРµ РµСЃС‚СЊ РІСЃС‚СЂРѕРµРЅРЅС‹Р№ <b>Realtime-С‡Р°С‚</b>, РґРѕСЃС‚СѓРїРЅС‹Р№ РёР· РєР°СЂС‚РѕС‡РєРё Р·Р°РєР°Р·Р° РёР»Рё РїСЂРѕС„РёР»СЏ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ. Р§Р°С‚ РїРѕРґРґРµСЂР¶РёРІР°РµС‚ С‚РµРєСЃС‚РѕРІС‹Рµ СЃРѕРѕР±С‰РµРЅРёСЏ, РѕР±РјРµРЅ С„Р°Р№Р»Р°РјРё, РёР·РѕР±СЂР°Р¶РµРЅРёСЏРјРё Рё РіРѕР»РѕСЃРѕРІС‹РјРё СЃРѕРѕР±С‰РµРЅРёСЏРјРё. Р’СЃСЏ РїРµСЂРµРїРёСЃРєР° С…СЂР°РЅРёС‚СЃСЏ РЅР° СЃРµСЂРІРµСЂРµ Рё РјРѕР¶РµС‚ Р±С‹С‚СЊ РёСЃРїРѕР»СЊР·РѕРІР°РЅР° РєР°Рє РґРѕРєР°Р·Р°С‚РµР»СЊСЃС‚РІРѕ РїСЂРё СЂР°Р·СЂРµС€РµРЅРёРё СЃРїРѕСЂРѕРІ. РќР°СЃС‚РѕСЏС‚РµР»СЊРЅРѕ СЂРµРєРѕРјРµРЅРґСѓРµРј <b>РЅРµ РїРµСЂРµС…РѕРґРёС‚СЊ</b> РІ СЃС‚РѕСЂРѕРЅРЅРёРµ РјРµСЃСЃРµРЅРґР¶РµСЂС‹ вЂ” СЌС‚Рѕ Р»РёС€Р°РµС‚ РІР°СЃ Р·Р°С‰РёС‚С‹ РїР»Р°С‚С„РѕСЂРјС‹.",cat:"orders"},
  {q:"Р§С‚Рѕ РґРµР»Р°С‚СЊ, РµСЃР»Рё РІРѕР·РЅРёРє СЃРїРѕСЂ РїРѕ Р·Р°РєР°Р·Сѓ?",a:"Р•СЃР»Рё РІС‹ РЅРµ РјРѕР¶РµС‚Рµ РїСЂРёР№С‚Рё Рє СЃРѕРіР»Р°С€РµРЅРёСЋ СЃ РёСЃРїРѕР»РЅРёС‚РµР»РµРј/Р·Р°РєР°Р·С‡РёРєРѕРј, РѕС‚РєСЂРѕР№С‚Рµ <b>РґРёСЃРїСѓС‚</b> РІ РєР°СЂС‚РѕС‡РєРµ Р·Р°РєР°Р·Р°. РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ ShiLOT РёР·СѓС‡РёС‚ РїРµСЂРµРїРёСЃРєСѓ, РїСЂРёР»РѕР¶РµРЅРЅС‹Рµ С„Р°Р№Р»С‹ Рё РёСЃС‚РѕСЂРёСЋ РґРµР№СЃС‚РІРёР№, РїРѕСЃР»Рµ С‡РµРіРѕ РІС‹РЅРµСЃРµС‚ СЂРµС€РµРЅРёРµ Рѕ СЂР°СЃРїСЂРµРґРµР»РµРЅРёРё Р·Р°СЂРµР·РµСЂРІРёСЂРѕРІР°РЅРЅС‹С… СЃСЂРµРґСЃС‚РІ. РћР±С‹С‡РЅРѕ РѕС‚РІРµС‚ Р·Р°РЅРёРјР°РµС‚ РґРѕ 24 С‡Р°СЃРѕРІ. Р”Р»СЏ СЃСЂРѕС‡РЅС‹С… РІРѕРїСЂРѕСЃРѕРІ РїРёС€РёС‚Рµ РЅР° <a href='mailto:support@shilot.dev'>support@shilot.dev</a>.",cat:"orders"},
  {q:"РљР°Рє РїРѕРїРѕР»РЅРёС‚СЊ Р±Р°Р»Р°РЅСЃ Рё РІС‹РІРµСЃС‚Рё РґРµРЅСЊРіРё?",a:"РќР° РґР°РЅРЅС‹Р№ РјРѕРјРµРЅС‚ <b>РїРѕРїРѕР»РЅРµРЅРёРµ Рё РІС‹РІРѕРґ СЃСЂРµРґСЃС‚РІ РЅР°С…РѕРґСЏС‚СЃСЏ РІ СЂР°Р·СЂР°Р±РѕС‚РєРµ</b>. Р’ Р±РµС‚Р°-РІРµСЂСЃРёРё РІСЃРµ Р·Р°РєР°Р·С‹ РѕР±СЂР°Р±Р°С‚С‹РІР°СЋС‚СЃСЏ С‡РµСЂРµР· СЂРµР·РµСЂРІРёСЂРѕРІР°РЅРёРµ РІРЅСѓС‚СЂРµРЅРЅРµРіРѕ Р±Р°Р»Р°РЅСЃР°. РљРѕРіРґР° СЃС‚Р°РЅСѓС‚ РґРѕСЃС‚СѓРїРЅС‹ РёРЅС‚РµРіСЂР°С†РёРё СЃ РїР»Р°С‚С‘Р¶РЅС‹РјРё СЃРёСЃС‚РµРјР°РјРё (РЎР‘Рџ, РєР°СЂС‚С‹ Р Р¤), РјС‹ РѕР±СЉСЏРІРёРј РѕР± СЌС‚РѕРј РѕС‚РґРµР»СЊРЅРѕ. РЎР»РµРґРёС‚Рµ Р·Р° РѕР±РЅРѕРІР»РµРЅРёСЏРјРё!",cat:"payment"},
  {q:"РљР°Рє СЃС‚Р°С‚СЊ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРј РёР»Рё РњРѕРґРµСЂР°С‚РѕСЂРѕРј?",a:"ShiLOT Р°РєС‚РёРІРЅРѕ РёС‰РµС‚ Р°РєС‚РёРІРЅС‹С… СѓС‡Р°СЃС‚РЅРёРєРѕРІ СЃРѕРѕР±С‰РµСЃС‚РІР°! РџРµСЂРµР№РґРёС‚Рµ РЅР° СЃС‚СЂР°РЅРёС†Сѓ <a href='/careers' data-link>РљР°СЂСЊРµСЂР°</a> Рё Р·Р°РїРѕР»РЅРёС‚Рµ Р°РЅРєРµС‚Сѓ. РњС‹ СЂР°СЃСЃРјР°С‚СЂРёРІР°РµРј РєР°РЅРґРёРґР°С‚РѕРІ СЃ РѕРїС‹С‚РѕРј РІ РјРѕРґРµСЂР°С†РёРё, SMM, СЂР°Р·СЂР°Р±РѕС‚РєРµ РёР»Рё Р°РєС‚РёРІРЅРѕР№ РїРѕРјРѕС‰СЊСЋ РЅРѕРІРёС‡РєР°Рј. РђРјР±Р°СЃСЃР°РґРѕСЂС‹ РїРѕР»СѓС‡Р°СЋС‚ СЂР°РЅРЅРёР№ РґРѕСЃС‚СѓРї Рє РЅРѕРІС‹Рј С„СѓРЅРєС†РёСЏРј, Р±РѕРЅСѓСЃС‹ Рё СЂР°СЃС€РёСЂРµРЅРЅС‹Рµ РїСЂРёРІРёР»РµРіРёРё.",cat:"account"},
  {q:"РљР°Рє СѓРґР°Р»РёС‚СЊ Р°РєРєР°СѓРЅС‚?",a:"Р’С‹ РјРѕР¶РµС‚Рµ РІ Р»СЋР±РѕР№ РјРѕРјРµРЅС‚ Р·Р°РїСЂРѕСЃРёС‚СЊ СѓРґР°Р»РµРЅРёРµ Р°РєРєР°СѓРЅС‚Р°, РЅР°РїРёСЃР°РІ РЅР° <a href='mailto:support@shilot.dev?subject=Р—Р°РїСЂРѕСЃ%20СѓРґР°Р»РµРЅРёСЏ%20Р°РєРєР°СѓРЅС‚Р°'>support@shilot.dev</a>. Р’СЃРµ РІР°С€Рё РґР°РЅРЅС‹Рµ Р±СѓРґСѓС‚ Р±РµР·РІРѕР·РІСЂР°С‚РЅРѕ СѓРґР°Р»РµРЅС‹ РІ С‚РµС‡РµРЅРёРµ 7 СЂР°Р±РѕС‡РёС… РґРЅРµР№. РћР±СЂР°С‚РёС‚Рµ РІРЅРёРјР°РЅРёРµ: РїРѕСЃР»Рµ СѓРґР°Р»РµРЅРёСЏ РІРѕСЃСЃС‚Р°РЅРѕРІРёС‚СЊ Р°РєРєР°СѓРЅС‚ РЅРµРІРѕР·РјРѕР¶РЅРѕ. Р•СЃР»Рё РІС‹ РїСЂРѕСЃС‚Рѕ С…РѕС‚РёС‚Рµ РѕС‚РґРѕС…РЅСѓС‚СЊ, РјРѕР¶РЅРѕ РґРµР°РєС‚РёРІРёСЂРѕРІР°С‚СЊ РїСЂРѕС„РёР»СЊ РІ РЅР°СЃС‚СЂРѕР№РєР°С….",cat:"account"},
  {q:"РљР°Рє СЂР°Р±РѕС‚Р°РµС‚ РјРѕРґРµСЂР°С†РёСЏ РєРѕРЅС‚РµРЅС‚Р°?",a:"Р’СЃРµ Р·Р°РґР°РЅРёСЏ, СѓСЃР»СѓРіРё, РѕС‚РєР»РёРєРё Рё СЃРѕРѕР±С‰РµРЅРёСЏ РїСЂРѕС…РѕРґСЏС‚ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєСѓСЋ РјРѕРґРµСЂР°С†РёСЋ. РќР°СЂСѓС€РµРЅРёСЏ РїСЂР°РІРёР» (СЃРїР°Рј, РЅРµС†РµРЅР·СѓСЂРЅР°СЏ Р»РµРєСЃРёРєР°, РЅРµР»РµРіР°Р»СЊРЅС‹Р№ РєРѕРЅС‚РµРЅС‚) Р±Р»РѕРєРёСЂСѓСЋС‚СЃСЏ Р°Р»РіРѕСЂРёС‚РјР°РјРё. РџСЂРё РїРѕРІС‚РѕСЂРЅС‹С… РЅР°СЂСѓС€РµРЅРёСЏС… Р°РєРєР°СѓРЅС‚ РјРѕР¶РµС‚ Р±С‹С‚СЊ Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅ Р±РµР· РІРѕР·РјРѕР¶РЅРѕСЃС‚Рё РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёСЏ. Р’С‹ РІСЃРµРіРґР° РјРѕР¶РµС‚Рµ РѕР±Р¶Р°Р»РѕРІР°С‚СЊ Р±Р»РѕРєРёСЂРѕРІРєСѓ РІ РїРѕРґРґРµСЂР¶РєРµ.",cat:"safety"}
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
    list.innerHTML = '<div class="faq-empty"><span class="faq-empty-icon">рџ”Ќ</span>РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ. РџРѕРїСЂРѕР±СѓР№С‚Рµ РёР·РјРµРЅРёС‚СЊ Р·Р°РїСЂРѕСЃ РёР»Рё РєР°С‚РµРіРѕСЂРёСЋ.</div>'
    return
  }
  list.innerHTML = items.map(function(item, i) {
    var tagClass = 'faq-tag-' + item.cat
    var tagLabel = {safety:'Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ',payment:'РћРїР»Р°С‚Р°',orders:'Р—Р°РєР°Р·С‹',account:'РђРєРєР°СѓРЅС‚'}[item.cat] || item.cat
    return '<div class="faq-accordion" data-faq-idx="' + i + '">' +
      '<button class="faq-q" onclick="window.__FAQ_TOGGLE(this)">' +
      '<span>' + item.q + '<span class="faq-tag ' + tagClass + '">' + tagLabel + '</span></span>' +
      '<span class="faq-arrow">в–ј</span></button>' +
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
    '#fc-app{--fc-bg:radial-gradient(ellipse at 50% 0%,rgba(0,230,118,.10) 0%,transparent 70%);--fc-card:rgba(15,15,20,.75);--fc-border:rgba(255,255,255,.06);--fc-neon:#00E676;--fc-neon2:#00B0FF;min-height:100vh;padding-bottom:60px}' +
    '.fc-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.fc-hero{text-align:center;padding:64px 16px 40px;position:relative;background:var(--fc-bg)}' +
    '.fc-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(0,230,118,.12);color:var(--fc-neon);border:1px solid rgba(0,230,118,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.fc-pulse-dot{width:6px;height:6px;border-radius:50%;background:var(--fc-neon);display:inline-block;animation:fcPulse 1.5s ease-in-out infinite}' +
    '@keyframes fcPulse{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(0,230,118,.4)}50%{opacity:.6;box-shadow:0 0 0 6px rgba(0,230,118,0)}}' +
    '.fc-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,#fff 0%,var(--fc-neon) 50%,var(--fc-neon2) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.fc-hero p{font-size:16px;line-height:1.7;color:var(--t-muted,#888);max-width:620px;margin:0 auto 32px}' +
    '.fc-cta-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 34px;border-radius:60px;font-size:15px;font-weight:700;border:none;background:linear-gradient(135deg,var(--fc-neon),var(--fc-neon2));color:#0a0a0f;cursor:pointer;transition:all .3s ease;text-decoration:none;box-shadow:0 4px 28px rgba(0,230,118,.3)}' +
    '.fc-cta-btn:hover{transform:translateY(-2px);box-shadow:0 8px 36px rgba(0,230,118,.45)}' +
    '.fc-section-title{font-size:22px;font-weight:800;margin:48px 0 4px;text-align:center;letter-spacing:-.3px}' +
    '.fc-section-sub{text-align:center;color:var(--t-muted,#888);font-size:14px;margin:0 0 32px}' +
    '.fc-compare{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:32px 0}' +
    '.fc-compare-card{background:var(--fc-card);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid var(--fc-border);border-radius:20px;padding:28px 24px;transition:all .4s ease}' +
    '.fc-compare-card:hover{transform:translateY(-4px);box-shadow:0 16px 40px rgba(0,0,0,.18)}' +
    '.fc-compare-card.fc-old{border-color:rgba(255,77,77,.15)}' +
    '.fc-compare-card.fc-old:hover{border-color:rgba(255,77,77,.3)}' +
    '.fc-compare-card.fc-old .fc-compare-head{color:#ff4d4d}' +
    '.fc-compare-card.fc-shilot{border-color:rgba(0,230,118,.15);background:linear-gradient(135deg,rgba(0,230,118,.06),rgba(15,15,20,.8))}' +
    '.fc-compare-card.fc-shilot:hover{border-color:rgba(0,230,118,.35)}' +
    '.fc-compare-card.fc-shilot .fc-compare-head{color:var(--fc-neon)}' +
    '.fc-compare-head{font-size:17px;font-weight:700;margin:0 0 4px;display:flex;align-items:center;gap:8px}' +
    '.fc-compare-sub{font-size:12px;color:var(--t-muted,#666);margin:0 0 16px}' +
    '.fc-compare-card ul{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px}' +
    '.fc-compare-card ul li{padding:10px 14px;background:rgba(255,255,255,.03);border-radius:10px;font-size:13px;line-height:1.5;color:var(--t-muted,#888);display:flex;align-items:center;gap:10px}' +
    '.fc-compare-card ul li b{color:var(--t-text,#e0e0e0)}' +
    '.fc-compare-card.fc-old ul li::before{content:"вќЊ";font-size:13px}' +
    '.fc-compare-card.fc-shilot ul li::before{content:"вњ…";font-size:13px}' +
    '.fc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 48px}' +
    '.fc-card{background:var(--fc-card);backdrop-filter:blur(20px);border:1px solid var(--fc-border);border-radius:20px;padding:28px 22px;text-align:center;transition:all .4s cubic-bezier(.22,1,.36,1);position:relative;overflow:hidden}' +
    '.fc-card:hover{transform:translateY(-6px);border-color:rgba(0,230,118,.35);box-shadow:inset 0 1px 0 0 rgba(255,255,255,.15),0 20px 40px rgba(0,230,118,.15)}' +
    '.fc-card::before{content:"";position:absolute;top:-50%;left:-50%;width:200%;height:200%;background:radial-gradient(circle at center,rgba(0,230,118,.03),transparent 70%);opacity:0;transition:opacity .6s ease;pointer-events:none}' +
    '.fc-card:hover::before{opacity:1}' +
    '.fc-card-icon{font-size:36px;margin-bottom:14px;display:block}' +
    '.fc-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text,#e0e0e0)}' +
    '.fc-card p{font-size:13px;line-height:1.6;color:var(--t-muted,#888);margin:0}' +
    '.fc-cta-section{text-align:center;padding:40px 16px 48px}' +
    '.fc-cta-section h2{font-size:28px;font-weight:800;margin:0 0 10px;background:linear-gradient(135deg,#fff 0%,var(--fc-neon) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.fc-cta-section p{color:var(--t-muted,#888);margin:0 0 24px;font-size:15px}' +
    '@media(max-width:900px){.fc-compare,.fc-grid{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:500px){.fc-hero{padding:40px 16px 24px}.fc-compare,.fc-grid{grid-template-columns:1fr}.fc-card{padding:20px 16px}.fc-compare-card{padding:20px 16px}}' +
    '</style>' +
    '<div class="fc-hero"><div class="fc-badge"><span class="fc-pulse-dot"></span> Р”Р›РЇ Р—РђРљРђР—Р§РРљРћР’</div><h1>РќР°Р№РґРёС‚Рµ РёРґРµР°Р»СЊРЅРѕРіРѕ РёСЃРїРѕР»РЅРёС‚РµР»СЏ Р±РµР· РїРµСЂРµРїР»Р°С‚ рџ’Ћ</h1><p>Р­РєРѕРЅРѕРјСЊС‚Рµ РґРѕ 20% РЅР° РєР°Р¶РґРѕРј Р·Р°РєР°Р·Рµ Р·Р° СЃС‡РµС‚ РЅСѓР»РµРІРѕР№ РєРѕРјРёСЃСЃРёРё РїР»Р°С‚С„РѕСЂРјС‹. РџСЂСЏРјРѕР№ С‡Р°С‚, РїСЂРѕР·СЂР°С‡РЅС‹Рµ РїРѕСЂС‚С„РѕР»РёРѕ Рё Р±С‹СЃС‚СЂРѕРµ РІС‹РїРѕР»РЅРµРЅРёРµ вЂ” РІСЃС‘, С‡С‚РѕР±С‹ РІР°С€ РїСЂРѕРµРєС‚ СЃС‚Р°Р» СЂРµР°Р»СЊРЅРѕСЃС‚СЊСЋ.</p><a href="/tavern" data-link class="fc-cta-btn">Р Р°Р·РјРµСЃС‚РёС‚СЊ Р·Р°РґР°РЅРёРµ Р±РµСЃРїР»Р°С‚РЅРѕ в†’</a></div>' +
    '<div class="fc-container"><h2 class="fc-section-title">РЎСЂР°РІРЅРµРЅРёРµ РїР»РѕС‰Р°РґРѕРє</h2><p class="fc-section-sub">РџРѕСЃРјРѕС‚СЂРёС‚Рµ, СЃРєРѕР»СЊРєРѕ РІС‹ РїРµСЂРµРїР»Р°С‡РёРІР°РµС‚Рµ РЅР° РґСЂСѓРіРёС… Р±РёСЂР¶Р°С…</p>' +
    '<div class="fc-compare"><div class="fc-compare-card fc-old"><div class="fc-compare-head">вќЊ РћР±С‹С‡РЅС‹Рµ Р±РёСЂР¶Рё</div><div class="fc-compare-sub">РЎСЂРµРґРЅРёРµ РїРѕРєР°Р·Р°С‚РµР»Рё РїРѕ СЂС‹РЅРєСѓ</div><ul><li><b>РљРѕРјРёСЃСЃРёСЏ РґРѕ 20%</b> вЂ” СЃРєСЂС‹С‚С‹Рµ РЅР°С†РµРЅРєРё Рє РєР°Р¶РґРѕР№ СЃРґРµР»РєРµ</li><li><b>Р”РѕР»РіРёР№ РІС‹РІРѕРґ</b> вЂ” РґРѕ 5 СЂР°Р±РѕС‡РёС… РґРЅРµР№ РЅР° РІС‹РїР»Р°С‚Сѓ</li><li><b>РћРіСЂР°РЅРёС‡РµРЅРёСЏ</b> вЂ” РїР»Р°С‚РЅС‹Рµ РїРѕРґРїРёСЃРєРё Рё РєРѕРЅРЅРµРєС‚С‹</li><li><b>РЎР»РѕР¶РЅС‹Рµ РґРѕРіРѕРІРѕСЂС‹</b> вЂ” Р±СЋСЂРѕРєСЂР°С‚РёСЏ РїСЂРё РєР°Р¶РґРѕРј Р·Р°РєР°Р·Рµ</li></ul></div>' +
    '<div class="fc-compare-card fc-shilot"><div class="fc-compare-head">вњ… ShiLOT (0% РљРѕРјРёСЃСЃРёСЏ)</div><div class="fc-compare-sub">Р‘РµС‚Р°-РІРµСЂСЃРёСЏ вЂ” РЅРёРєР°РєРёС… РЅР°С†РµРЅРѕРє</div><ul><li><b>0% РЅР°С†РµРЅРѕРє</b> РЅР° СѓСЃР»СѓРіРё вЂ” РїР»Р°С‚С„РѕСЂРјР° Р±РµСЃРїР»Р°С‚РЅР°</li><li><b>РџСЂСЏРјРѕРµ РѕР±С‰РµРЅРёРµ</b> СЃ РёСЃРїРѕР»РЅРёС‚РµР»РµРј РІ Realtime-С‡Р°С‚Рµ</li><li><b>РЈРјРЅС‹Р№ РїРѕРёСЃРє</b> РїРѕ РЅР°РІС‹РєР°Рј, СЂРµР№С‚РёРЅРіСѓ Рё РїРѕСЂС‚С„РѕР»РёРѕ</li><li><b>РњРіРЅРѕРІРµРЅРЅС‹Р№ Р·Р°РїСѓСЃРє</b> вЂ” Р·Р°РєР°Р· РѕРїСѓР±Р»РёРєРѕРІР°РЅ Р·Р° 30 СЃРµРєСѓРЅРґ</li></ul></div></div>' +
    '<h2 class="fc-section-title">РџРѕС‡РµРјСѓ Р·Р°РєР°Р·С‡РёРєРё РІС‹Р±РёСЂР°СЋС‚ ShiLOT</h2><p class="fc-section-sub">Р§РµС‚С‹СЂРµ РїСЂРёС‡РёРЅС‹, РєРѕС‚РѕСЂС‹Рµ СЃСЌРєРѕРЅРѕРјСЏС‚ РІР°С€Рё РґРµРЅСЊРіРё Рё РІСЂРµРјСЏ</p>' +
    '<div class="fc-grid"><div class="fc-card"><span class="fc-card-icon">вљЎ</span><h3>РЎРєРѕСЂРѕСЃС‚СЊ</h3><p>РџРµСЂРІС‹Рµ РѕС‚РєР»РёРєРё РѕС‚ РїСЂРѕРІРµСЂРµРЅРЅС‹С… С„СЂРёР»Р°РЅСЃРµСЂРѕРІ СѓР¶Рµ С‡РµСЂРµР· 5 РјРёРЅСѓС‚ РїРѕСЃР»Рµ РїСѓР±Р»РёРєР°С†РёРё. Р—Р°РїСѓСЃРєР°Р№С‚Рµ РїСЂРѕРµРєС‚С‹ Р±РµР· РѕР¶РёРґР°РЅРёСЏ.</p></div>' +
    '<div class="fc-card"><span class="fc-card-icon">рџ›ЎпёЏ</span><h3>Р“Р°СЂР°РЅС‚РёСЏ РєР°С‡РµСЃС‚РІР°</h3><p>Р§РµСЃС‚РЅС‹Рµ РѕС‚Р·С‹РІС‹ Рё РѕС†РµРЅРєРё С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ СЂРµР°Р»СЊРЅС‹С… РІС‹РїРѕР»РЅРµРЅРЅС‹С… РїСЂРѕРµРєС‚РѕРІ. РќРёРєР°РєРёС… РЅР°РєСЂСѓС‚РѕРє вЂ” С‚РѕР»СЊРєРѕ СЂРµР°Р»СЊРЅС‹Р№ РѕРїС‹С‚.</p></div>' +
    '<div class="fc-card"><span class="fc-card-icon">рџ’¬</span><h3>РЈРґРѕР±РЅС‹Р№ Realtime-С‡Р°С‚</h3><p>РћР±РјРµРЅРёРІР°Р№С‚РµСЃСЊ С„Р°Р№Р»Р°РјРё, РўР— Рё РіРѕР»РѕСЃРѕРІС‹РјРё СЃРѕРѕР±С‰РµРЅРёСЏРјРё РЅР°РїСЂСЏРјСѓСЋ. Р‘РѕР»СЊС€Рµ РЅРµ РЅСѓР¶РЅРѕ РїСЂС‹РіР°С‚СЊ РјРµР¶РґСѓ РјРµСЃСЃРµРЅРґР¶РµСЂР°РјРё.</p></div>' +
    '<div class="fc-card"><span class="fc-card-icon">рџЋЇ</span><h3>Р‘РµР· РѕРіСЂР°РЅРёС‡РµРЅРёР№</h3><p>РЎРѕР·РґР°РІР°Р№С‚Рµ РїСЂРѕРµРєС‚С‹ Р»СЋР±РѕРіРѕ РјР°СЃС€С‚Р°Р±Р° Р±РµСЃРїР»Р°С‚РЅРѕ. РќРёРєР°РєРёС… РїР»Р°С‚РЅС‹С… С‚Р°СЂРёС„РѕРІ вЂ” С‚РѕР»СЊРєРѕ flat rate 0% РґР»СЏ РІСЃРµС….</p></div></div>' +
    '<div class="fc-cta-section"><h2>Р“РѕС‚РѕРІС‹ РїРѕРїСЂРѕР±РѕРІР°С‚СЊ? рџљЂ</h2><p>РћРїСѓР±Р»РёРєСѓР№С‚Рµ СЃРІРѕС‘ РїРµСЂРІРѕРµ Р·Р°РґР°РЅРёРµ Р±РµСЃРїР»Р°С‚РЅРѕ СѓР¶Рµ СЃРµРіРѕРґРЅСЏ</p><a href="/tavern" data-link class="fc-cta-btn">РќР°С‡Р°С‚СЊ Р±РµСЃРїР»Р°С‚РЅРѕ в†’</a></div></div></div>'
}

export function viewForFreelancersPage() {
  return '<div id="ff-app">' +
    '<style>' +
    '#ff-app{--ff-bg:radial-gradient(ellipse at 50% 0%,rgba(0,176,255,.10) 0%,transparent 70%);--ff-card:rgba(15,15,20,.75);--ff-border:rgba(255,255,255,.06);--ff-neon:#00B0FF;--ff-accent:#00E676;min-height:100vh;padding-bottom:60px}' +
    '.ff-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.ff-hero{text-align:center;padding:64px 16px 40px;position:relative;background:var(--ff-bg)}' +
    '.ff-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(0,176,255,.12);color:var(--ff-neon);border:1px solid rgba(0,176,255,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.ff-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,#fff 0%,var(--ff-neon) 50%,var(--ff-accent) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.ff-hero p{font-size:16px;line-height:1.7;color:var(--t-muted,#888);max-width:620px;margin:0 auto 32px}' +
    '.ff-cta-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 34px;border-radius:60px;font-size:15px;font-weight:700;border:none;background:linear-gradient(135deg,var(--ff-neon),var(--ff-accent));color:#0a0a0f;cursor:pointer;transition:all .3s ease;text-decoration:none;box-shadow:0 4px 28px rgba(0,176,255,.3)}' +
    '.ff-cta-btn:hover{transform:translateY(-2px);box-shadow:0 8px 36px rgba(0,176,255,.45)}' +
    '.ff-section-title{font-size:22px;font-weight:800;margin:48px 0 4px;text-align:center;letter-spacing:-.3px}' +
    '.ff-section-sub{text-align:center;color:var(--t-muted,#888);font-size:14px;margin:0 0 32px}' +
    '.ff-calc{background:var(--ff-card);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid var(--ff-border);border-radius:24px;padding:32px 28px;margin:32px 0;transition:all .4s ease}' +
    '.ff-calc:hover{border-color:rgba(0,176,255,.2);box-shadow:0 12px 40px rgba(0,0,0,.15)}' +
    '.ff-calc h3{font-size:17px;font-weight:700;margin:0 0 24px;text-align:center}' +
    '.ff-calc-row{display:flex;align-items:center;gap:20px;flex-wrap:wrap}' +
    '.ff-calc-label{font-size:14px;font-weight:600;min-width:200px;color:var(--t-text,#e0e0e0)}' +
    '.ff-calc-input{flex:1;min-width:200px}' +
    '.ff-calc-input input[type="range"]{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:3px;background:rgba(255,255,255,.1);outline:none;cursor:pointer;transition:background .3s ease}' +
    '.ff-calc-input input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:22px;height:22px;border-radius:50%;background:linear-gradient(135deg,var(--ff-neon),var(--ff-accent));cursor:pointer;box-shadow:0 0 16px rgba(0,176,255,.3);transition:box-shadow .3s ease}' +
    '.ff-calc-input input[type="range"]::-webkit-slider-thumb:hover{box-shadow:0 0 24px rgba(0,176,255,.5)}' +
    '.ff-calc-input input[type="range"]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:linear-gradient(135deg,var(--ff-neon),var(--ff-accent));cursor:pointer;border:none;box-shadow:0 0 16px rgba(0,176,255,.3)}' +
    '.ff-calc-val{font-size:28px;font-weight:800;background:linear-gradient(135deg,var(--ff-neon),var(--ff-accent));-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;min-width:130px;text-align:right}' +
    '.ff-calc-results{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:28px}' +
    '.ff-calc-result-card{border-radius:16px;padding:20px 22px;text-align:center;transition:all .3s ease}' +
    '.ff-calc-result-card.ff-loss{background:rgba(255,77,77,.08);border:1px solid rgba(255,77,77,.15)}' +
    '.ff-calc-result-card.ff-loss .ff-calc-rc-num{color:#ff4d4d}' +
    '.ff-calc-result-card.ff-gain{background:rgba(0,230,118,.08);border:1px solid rgba(0,230,118,.15)}' +
    '.ff-calc-result-card.ff-gain .ff-calc-rc-num{color:var(--ff-accent)}' +
    '.ff-calc-rc-label{font-size:12px;text-transform:uppercase;letter-spacing:.5px;font-weight:600;color:var(--t-muted,#888);margin-bottom:6px}' +
    '.ff-calc-rc-num{font-size:32px;font-weight:800}' +
    '.ff-calc-rc-sub{font-size:12px;color:var(--t-muted,#666);margin-top:6px}' +
    '.ff-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 48px}' +
    '.ff-card{background:var(--ff-card);backdrop-filter:blur(20px);border:1px solid var(--ff-border);border-radius:20px;padding:28px 22px;text-align:center;transition:all .4s cubic-bezier(.22,1,.36,1);position:relative;overflow:hidden}' +
    '.ff-card:hover{transform:translateY(-6px);border-color:rgba(0,176,255,.35);box-shadow:inset 0 1px 0 0 rgba(255,255,255,.15),0 20px 40px rgba(0,176,255,.15)}' +
    '.ff-card::before{content:"";position:absolute;top:-50%;left:-50%;width:200%;height:200%;background:radial-gradient(circle at center,rgba(0,176,255,.03),transparent 70%);opacity:0;transition:opacity .6s ease;pointer-events:none}' +
    '.ff-card:hover::before{opacity:1}' +
    '.ff-card-icon{font-size:36px;margin-bottom:14px;display:block}' +
    '.ff-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text,#e0e0e0)}' +
    '.ff-card p{font-size:13px;line-height:1.6;color:var(--t-muted,#888);margin:0}' +
    '.ff-cta-section{text-align:center;padding:40px 16px 48px}' +
    '.ff-cta-section h2{font-size:28px;font-weight:800;margin:0 0 10px;background:linear-gradient(135deg,#fff 0%,var(--ff-neon) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.ff-cta-section p{color:var(--t-muted,#888);margin:0 0 24px;font-size:15px}' +
    '@media(max-width:900px){.ff-grid{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:500px){.ff-hero{padding:40px 16px 24px}.ff-grid{grid-template-columns:1fr}.ff-card{padding:20px 16px}.ff-calc{padding:20px 16px}.ff-calc-row{flex-direction:column;align-items:stretch;gap:12px}.ff-calc-val{text-align:left;min-width:auto}.ff-calc-results{grid-template-columns:1fr}}' +
    '</style>' +
    '<div class="ff-hero"><div class="ff-badge">рџ’ј Р”Р›РЇ Р¤Р РР›РђРќРЎР•Р РћР’</div><h1>Р—Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ 100% РѕС‚ СЃСѓРјРјС‹ РІР°С€РёС… СЃРґРµР»РѕРє рџљЂ</h1><p>РҐРІР°С‚РёС‚ РѕС‚РґР°РІР°С‚СЊ 15вЂ“25% СЃРІРѕРµРіРѕ РґРѕС…РѕРґР° СЃС‚РѕСЂРѕРЅРЅРёРј СЃРµСЂРІРёСЃР°Рј. Р Р°Р±РѕС‚Р°Р№С‚Рµ РЅР° СЃРµР±СЏ РЅР° РїР»РѕС‰Р°РґРєРµ РЅРѕРІРѕРіРѕ РїРѕРєРѕР»РµРЅРёСЏ СЃ РЅСѓР»РµРІРѕР№ РєРѕРјРёСЃСЃРёРµР№ Рё Realtime-РєРѕРјРјСѓРЅРёРєР°С†РёСЏРјРё.</p><a href="/create-service" data-link class="ff-cta-btn">РЎРѕР·РґР°С‚СЊ СѓСЃР»СѓРіСѓ РІ РєР°С‚Р°Р»РѕРіРµ в†’</a></div>' +
    '<div class="ff-container"><h2 class="ff-section-title">РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ СЃСЌРєРѕРЅРѕРјР»РµРЅРЅС‹С… РґРµРЅРµРі</h2><p class="ff-section-sub">РЈРІРёРґСЊС‚Рµ СЂР°Р·РЅРёС†Сѓ СЃРІРѕРёРјРё РіР»Р°Р·Р°РјРё вЂ” СЃРєРѕР»СЊРєРѕ РІС‹ С‚РµСЂСЏРµС‚Рµ РЅР° СЃС‚Р°СЂС‹С… Р±РёСЂР¶Р°С…</p>' +
    '<div class="ff-calc"><h3>рџ’° Р’Р°С€ РґРѕС…РѕРґ РЅР° ShiLOT</h3><div class="ff-calc-row"><span class="ff-calc-label">Р’Р°С€ Р·Р°СЂР°Р±РѕС‚РѕРє РІ РјРµСЃСЏС†:</span><div class="ff-calc-input"><input type="range" id="ffCalcSlider" min="10000" max="300000" step="10000" value="100000" oninput="window.__FF_CALC(this.value)"></div><span class="ff-calc-val" id="ffCalcVal">100 000 в‚Ѕ</span></div>' +
    '<div class="ff-calc-results"><div class="ff-calc-result-card ff-loss"><div class="ff-calc-rc-label">рџ”Ґ РЎРіРѕСЂР°РµС‚ РЅР° СЃС‚Р°СЂС‹С… Р±РёСЂР¶Р°С…</div><div class="ff-calc-rc-num" id="ffCalcLoss">-20 000 в‚Ѕ</div><div class="ff-calc-rc-sub">20% РєРѕРјРёСЃСЃРёРё вЂ” РґРµРЅСЊРіРё РІ РјСѓСЃРѕСЂРєСѓ</div></div>' +
    '<div class="ff-calc-result-card ff-gain"><div class="ff-calc-rc-label">вњ… Р’С‹ Р·Р°Р±РёСЂР°РµС‚Рµ РЅР° ShiLOT</div><div class="ff-calc-rc-num" id="ffCalcGain">100 000 в‚Ѕ</div><div class="ff-calc-rc-sub">100% РІР°С€РёС… РґРµРЅРµРі вЂ” Р±РµР· РєРѕРјРёСЃСЃРёР№</div></div></div></div>' +
    '<h2 class="ff-section-title">Р’Р°С€Рё РІРѕР·РјРѕР¶РЅРѕСЃС‚Рё РЅР° ShiLOT</h2><p class="ff-section-sub">Р’СЃС‘, С‡С‚Рѕ РЅСѓР¶РЅРѕ РґР»СЏ СѓСЃРїРµС€РЅРѕР№ РєР°СЂСЊРµСЂС‹ С„СЂРёР»Р°РЅСЃРµСЂР°</p>' +
    '<div class="ff-grid"><div class="ff-card"><span class="ff-card-icon">рџ’°</span><h3>0% РљРѕРјРёСЃСЃРёСЏ</h3><p>Р’СЃСЏ РѕРїР»Р°С‚Р° РѕС‚ Р·Р°РєР°Р·С‡РёРєР° РїРµСЂРµС…РѕРґРёС‚ РІР°Рј РїРѕР»РЅРѕСЃС‚СЊСЋ. ShiLOT РЅРµ Р±РµСЂС‘С‚ РїСЂРѕС†РµРЅС‚ РЅР° СЌС‚Р°РїРµ Р±РµС‚Р°-С‚РµСЃС‚Р° вЂ” 100% РІР°С€РµРіРѕ С‚СЂСѓРґР° РѕСЃС‚Р°СЋС‚СЃСЏ СЃ РІР°РјРё.</p></div>' +
    '<div class="ff-card"><span class="ff-card-icon">рџљЂ</span><h3>Р‘РµСЃРїР»Р°С‚РЅС‹Р№ СЃС‚Р°СЂС‚</h3><p>РљРѕРЅРЅРµРєС‚С‹ РґР»СЏ РѕС‚РєР»РёРєРѕРІ РІС‹РґР°СЋС‚СЃСЏ РєР°Р¶РґРѕРјСѓ РїРѕР»СЊР·РѕРІР°С‚РµР»СЋ Р±РµСЃРїР»Р°С‚РЅРѕ. РќРёРєР°РєРёС… РїР»Р°С‚РЅС‹С… РїРѕРґРїРёСЃРѕРє вЂ” С‚РѕР»СЊРєРѕ РІР°С€ С‚Р°Р»Р°РЅС‚ Рё Р¶РµР»Р°РЅРёРµ СЂР°Р±РѕС‚Р°С‚СЊ.</p></div>' +
    '<div class="ff-card"><span class="ff-card-icon">рџ“€</span><h3>Р‘С‹СЃС‚СЂС‹Р№ СЂРѕСЃС‚ РїСЂРѕС„РёР»СЏ</h3><p>РџСЂРѕРґРІРёРіР°Р№С‚Рµ СЃРІРѕРё СѓСЃР»СѓРіРё РІ РўРѕРї РєР°С‚Р°Р»РѕРіР°, СЃРѕР±РёСЂР°Р№С‚Рµ СЂРµР°Р»СЊРЅС‹Рµ РѕС‚Р·С‹РІС‹ Рё РїРѕР»СѓС‡Р°Р№С‚Рµ РїРѕСЃС‚РѕСЏРЅРЅС‹Р№ РїРѕС‚РѕРє Р·Р°РєР°Р·РѕРІ СЃ РјРёРЅРёРјР°Р»СЊРЅС‹РјРё СѓСЃРёР»РёСЏРјРё.</p></div>' +
    '<div class="ff-card"><span class="ff-card-icon">рџ¤ќ</span><h3>РЎРѕРѕР±С‰РµСЃС‚РІРѕ</h3><p>РЎС‚Р°РЅРѕРІРёС‚РµСЃСЊ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРј РёР»Рё РњРѕРґРµСЂР°С‚РѕСЂРѕРј ShiLOT, РїРѕР»СѓС‡Р°Р№С‚Рµ РїРѕСЃС‚РѕСЏРЅРЅС‹Рµ Р±РѕРЅСѓСЃС‹, СЂР°РЅРЅРёР№ РґРѕСЃС‚СѓРї Рє С„СѓРЅРєС†РёСЏРј Рё СЂР°СЃС€РёСЂРµРЅРЅС‹Рµ РїСЂРёРІРёР»РµРіРёРё.</p></div></div>' +
    '<div class="ff-cta-section"><h2>РќР°С‡РЅРёС‚Рµ Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ РїСЂСЏРјРѕ СЃРµР№С‡Р°СЃ рџ’Ћ</h2><p>РЎРѕР·РґР°Р№С‚Рµ СЃРІРѕСЋ РїРµСЂРІСѓСЋ СѓСЃР»СѓРіСѓ РІ РєР°С‚Р°Р»РѕРіРµ Рё РїРѕР»СѓС‡Р°Р№С‚Рµ Р·Р°РєР°Р·С‹ СѓР¶Рµ СЃРµРіРѕРґРЅСЏ</p><a href="/services" data-link class="ff-cta-btn">РЎРѕР·РґР°С‚СЊ СѓСЃР»СѓРіСѓ в†’</a></div></div></div>'
}

window.__FF_CALC = function(val) {
  var v = parseInt(val) || 100000
  var elVal = document.getElementById('ffCalcVal')
  var elLoss = document.getElementById('ffCalcLoss')
  var elGain = document.getElementById('ffCalcGain')
  var loss = Math.round(v * 0.2)
  if (elVal) elVal.textContent = v.toLocaleString('ru-RU') + ' в‚Ѕ'
  if (elLoss) elLoss.textContent = '-' + loss.toLocaleString('ru-RU') + ' в‚Ѕ'
  if (elGain) elGain.textContent = v.toLocaleString('ru-RU') + ' в‚Ѕ'
}

document.addEventListener('DOMContentLoaded', function() {
  if (document.getElementById('ffCalcSlider')) { window.__FF_CALC(document.getElementById('ffCalcSlider').value) }
})

export function viewBlogPage() {
  var CATS = [
    { id:'all', label:'рџ”Ґ Р’СЃРµ СЃС‚Р°С‚СЊРё' },
    { id:'updates', label:'вљЎ РћР±РЅРѕРІР»РµРЅРёСЏ РїР»Р°С‚С„РѕСЂРјС‹' },
    { id:'guides-f', label:'рџ“ Р“Р°Р№РґС‹ С„СЂРёР»Р°РЅСЃРµСЂР°Рј' },
    { id:'guides-c', label:'рџ“‹ Р—Р°РєР°Р·С‡РёРєР°Рј' }
  ]
  var FEATURED = {
    title:'Р—Р°РїСѓСЃРє РћС‚РєСЂС‹С‚РѕРіРѕ Р‘РµС‚Р°-С‚РµСЃС‚Р° ShiLOT: 0% РєРѕРјРёСЃСЃРёСЏ РґР»СЏ РІСЃРµС… РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№',
    tags:['рџ”Ґ Р“Р»Р°РІРЅРѕРµ','3 РјРёРЅ С‡С‚РµРЅРёСЏ','2026 РіРѕРґ'],
    desc:'Р Р°СЃСЃРєР°Р·С‹РІР°РµРј, РїРѕС‡РµРјСѓ РјС‹ РѕС‚РєР°Р·Р°Р»РёСЃСЊ РѕС‚ РєРѕРјРёСЃСЃРёР№ РЅР° СЃС‚Р°СЂС‚Рµ, РєР°Рє СЂР°Р±РѕС‚Р°РµС‚ РўР°РІРµСЂРЅР° РїСЂРѕРµРєС‚РѕРІ Рё С‡С‚Рѕ Р¶РґРµС‚ РїР»Р°С‚С„РѕСЂРјСѓ РІ Р±Р»РёР¶Р°Р№С€РµРј Р±СѓРґСѓС‰РµРј.',
    date:'26 РёСЋР»СЏ 2026',
    gradient:'linear-gradient(135deg,#00E676,#00B0FF)'
  }
  var ARTICLES = [
    { cat:'guides-f', title:'РљР°Рє РїРѕР»СѓС‡Р°С‚СЊ РїРµСЂРІС‹Рµ Р·Р°РєР°Р·С‹ Р±РµР· РѕРїС‹С‚Р° Рё РѕС‚Р·С‹РІРѕРІ', date:'24 РёСЋР»СЏ 2026', read:'4 РјРёРЅ', gradient:'linear-gradient(135deg,#a78bfa,#6366f1)',
      body:'<p>РќР°С‡РёРЅР°СЋС‰РёРј С„СЂРёР»Р°РЅСЃРµСЂР°Рј РІСЃРµРіРґР° СЃР»РѕР¶РЅРѕ СЃРґРµР»Р°С‚СЊ РїРµСЂРІС‹Р№ С€Р°Рі. РљР°Р¶РµС‚СЃСЏ, С‡С‚Рѕ Р±РµР· РїРѕСЂС‚С„РѕР»РёРѕ Рё РѕС‚Р·С‹РІРѕРІ РЅРёРєС‚Рѕ РЅРµ РґРѕРІРµСЂРёС‚ Р·Р°РєР°Р·. РќР° СЃР°РјРѕРј РґРµР»Рµ, СЃС‚СЂР°С‚РµРіРёСЏ "РЅСѓР»РµРІРѕРіРѕ СЃС‚Р°СЂС‚Р°" РїСЂРѕС‰Рµ, С‡РµРј РІС‹ РґСѓРјР°РµС‚Рµ.</p><p><b>1. Р—Р°РїРѕР»РЅРёС‚Рµ РїСЂРѕС„РёР»СЊ РїРѕРґ РєР»СЋС‡.</b> РЈРєР°Р¶РёС‚Рµ РЅР°РІС‹РєРё, РґРѕР±Р°РІСЊС‚Рµ С…РѕС‚СЏ Р±С‹ 2-3 РїСЂРёРјРµСЂР° СЂР°Р±РѕС‚ (РґР°Р¶Рµ СѓС‡РµР±РЅС‹С…), РЅР°РїРёС€РёС‚Рµ РїРѕРґСЂРѕР±РЅРѕРµ РѕРїРёСЃР°РЅРёРµ. РСЃРїРѕР»СЊР·СѓР№С‚Рµ РєР»СЋС‡РµРІС‹Рµ СЃР»РѕРІР°, РїРѕ РєРѕС‚РѕСЂС‹Рј РІР°СЃ Р±СѓРґСѓС‚ РёСЃРєР°С‚СЊ.</p><p><b>2. РћС‚РєР»РёРєР°Р№С‚РµСЃСЊ РїРµСЂРІС‹РјРё.</b> Р’ РўР°РІРµСЂРЅРµ ShiLOT Р·Р°РґР°РЅРёСЏ СЃРѕСЂС‚РёСЂСѓСЋС‚СЃСЏ РїРѕ РґР°С‚Рµ. Р§РµРј СЂР°РЅСЊС€Рµ РІС‹ РѕС‚РєР»РёРєРЅРµС‚РµСЃСЊ, С‚РµРј РІС‹С€Рµ С€Р°РЅСЃ, С‡С‚Рѕ Р·Р°РєР°Р·С‡РёРє РїСЂРѕС‡РёС‚Р°РµС‚ РІР°С€Рµ РїСЂРµРґР»РѕР¶РµРЅРёРµ. РџРёС€РёС‚Рµ РёРЅРґРёРІРёРґСѓР°Р»СЊРЅРѕ вЂ” РЅРµ РєРѕРїРёСЂСѓР№С‚Рµ С€Р°Р±Р»РѕРЅС‹.</p><p><b>3. РџСЂРµРґР»РѕР¶РёС‚Рµ РјРёРЅРёРјР°Р»СЊРЅС‹Р№ РѕР±СЉС‘Рј.</b> Р’РѕР·СЊРјРёС‚Рµ РЅРµР±РѕР»СЊС€СѓСЋ С‡Р°СЃС‚СЊ СЂР°Р±РѕС‚С‹ Р±РµСЃРїР»Р°С‚РЅРѕ РёР»Рё Р·Р° СЃРёРјРІРѕР»РёС‡РµСЃРєСѓСЋ РїР»Р°С‚Сѓ вЂ” СЃРѕР·РґР°Р№С‚Рµ РїСЂРѕС‚РѕС‚РёРї, РЅР°РїРёС€РёС‚Рµ СЃС‚СЂСѓРєС‚СѓСЂСѓ, СЃРґРµР»Р°Р№С‚Рµ РЅР°Р±СЂРѕСЃРѕРє. Р­С‚Рѕ РїРѕРєР°Р¶РµС‚ РІР°С€ СѓСЂРѕРІРµРЅСЊ Рё Р·Р°РІРѕСЋРµС‚ РґРѕРІРµСЂРёРµ.</p><p><b>4. РЎРѕР±РµСЂРёС‚Рµ РїРµСЂРІС‹Рµ РѕС‚Р·С‹РІС‹.</b> РџРѕСЃР»Рµ РєР°Р¶РґРѕРіРѕ РІС‹РїРѕР»РЅРµРЅРЅРѕРіРѕ Р·Р°РєР°Р·Р° РїСЂРѕСЃРёС‚Рµ Р·Р°РєР°Р·С‡РёРєР° РѕСЃС‚Р°РІРёС‚СЊ РѕС‚Р·С‹РІ. Р”Р°Р¶Рµ 2-3 РїРѕР»РѕР¶РёС‚РµР»СЊРЅС‹С… РѕС‚Р·С‹РІР° РєР°СЂРґРёРЅР°Р»СЊРЅРѕ РјРµРЅСЏСЋС‚ РІРѕСЃРїСЂРёСЏС‚РёРµ РІР°С€РµРіРѕ РїСЂРѕС„РёР»СЏ.</p><p><b>5. РСЃРїРѕР»СЊР·СѓР№С‚Рµ РїСЂРѕРіСЂР°РјРјСѓ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ.</b> РђРєС‚РёРІРЅС‹Рµ РїРѕР»СЊР·РѕРІР°С‚РµР»Рё РїРѕР»СѓС‡Р°СЋС‚ Р±РѕРЅСѓСЃС‹ Рё РїСЂРѕРґРІРёР¶РµРЅРёРµ РїСЂРѕС„РёР»СЏ. РџРѕРґСЂРѕР±РЅРµРµ вЂ” РЅР° СЃС‚СЂР°РЅРёС†Рµ РљР°СЂСЊРµСЂР°.</p><p>РџРѕРјРЅРёС‚Рµ: РєР°Р¶РґС‹Р№ С‚РѕРї-С„СЂРёР»Р°РЅСЃРµСЂ РєРѕРіРґР°-С‚Рѕ РЅР°С‡РёРЅР°Р» СЃ РЅСѓР»СЏ. ShiLOT РґР°С‘С‚ РІР°Рј СЂР°РІРЅС‹Рµ РІРѕР·РјРѕР¶РЅРѕСЃС‚Рё вЂ” РїРѕР»СЊР·СѓР№С‚РµСЃСЊ!</p>' },
    { cat:'all', title:'Р—Р°С‰РёС‚Р° РґР°РЅРЅС‹С… Рё Р±РµР·РѕРїР°СЃРЅРѕРµ РѕР±С‰РµРЅРёРµ РІ С‡Р°С‚Рµ ShiLOT', date:'20 РёСЋР»СЏ 2026', read:'3 РјРёРЅ', gradient:'linear-gradient(135deg,#34d399,#059669)',
      body:'<p>Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ РґР°РЅРЅС‹С… вЂ” РЅР°С€ РіР»Р°РІРЅС‹Р№ РїСЂРёРѕСЂРёС‚РµС‚. РњС‹ РїРѕСЃС‚СЂРѕРёР»Рё РїР»Р°С‚С„РѕСЂРјСѓ РЅР° СЃС‚РµРєРµ Supabase СЃ RLS-РїРѕР»РёС‚РёРєР°РјРё, РєРѕС‚РѕСЂС‹Рµ РіР°СЂР°РЅС‚РёСЂСѓСЋС‚, С‡С‚Рѕ РєР°Р¶РґС‹Р№ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ РІРёРґРёС‚ С‚РѕР»СЊРєРѕ СЃРІРѕРё РґР°РЅРЅС‹Рµ.</p><p><b>РЁРёС„СЂРѕРІР°РЅРёРµ РїРµСЂРµРґР°С‡Рё.</b> Р’СЃРµ СЃРѕРµРґРёРЅРµРЅРёСЏ Р·Р°С‰РёС‰РµРЅС‹ РїСЂРѕС‚РѕРєРѕР»РѕРј TLS 1.3. Realtime-С‡Р°С‚ РёСЃРїРѕР»СЊР·СѓРµС‚ WebSocket СЃ end-to-end С€РёС„СЂРѕРІР°РЅРёРµРј.</p><p><b>RLS-РїРѕР»РёС‚РёРєРё.</b> Р”Р°Р¶Рµ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ РїР»Р°С‚С„РѕСЂРјС‹ РЅРµ РёРјРµРµС‚ РїСЂСЏРјРѕРіРѕ РґРѕСЃС‚СѓРїР° Рє СЃРѕРґРµСЂР¶РёРјРѕРјСѓ РїСЂРёРІР°С‚РЅС‹С… СЃРѕРѕР±С‰РµРЅРёР№ вЂ” С‚РѕР»СЊРєРѕ Рє РјРµС‚Р°РґР°РЅРЅС‹Рј (РєС‚Рѕ, РєРѕРіРґР°, РєРѕРјСѓ).</p><p><b>Safe Deal.</b> РЎСЂРµРґСЃС‚РІР° СЂРµР·РµСЂРІРёСЂСѓСЋС‚СЃСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ Рё РїРµСЂРµС‡РёСЃР»СЏСЋС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ Р·Р°РєР°Р·С‡РёРєРѕРј. РќРёРєР°РєРёС… РїСЂРµРґРѕРїР»Р°С‚ РЅР°РїСЂСЏРјСѓСЋ.</p><p><b>РЎРѕРІРµС‚С‹ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРј:</b> РќРµ РїРµСЂРµС…РѕРґРёС‚Рµ РІ СЃС‚РѕСЂРѕРЅРЅРёРµ РјРµСЃСЃРµРЅРґР¶РµСЂС‹ вЂ” СЌС‚Рѕ Р»РёС€Р°РµС‚ РІР°СЃ Р·Р°С‰РёС‚С‹ РїР»Р°С‚С„РѕСЂРјС‹. РќРµ РїРµСЂРµРґР°РІР°Р№С‚Рµ РїР°СЂРѕР»Рё Рё РєРѕРґС‹ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ. Р’ СЃР»СѓС‡Р°Рµ РїРѕРґРѕР·СЂРёС‚РµР»СЊРЅРѕР№ Р°РєС‚РёРІРЅРѕСЃС‚Рё вЂ” РЅРµРјРµРґР»РµРЅРЅРѕ РїРёС€РёС‚Рµ РІ РїРѕРґРґРµСЂР¶РєСѓ.</p>' },
    { cat:'all', title:'РџСЂРѕРіСЂР°РјРјР° РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ: Р—Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ РЅР° РєРѕРЅС‚РµРЅС‚Рµ', date:'15 РёСЋР»СЏ 2026', read:'5 РјРёРЅ', gradient:'linear-gradient(135deg,#fbbf24,#f59e0b)',
      body:'<p>РџСЂРѕРіСЂР°РјРјР° РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ ShiLOT вЂ” СЌС‚Рѕ РІРѕР·РјРѕР¶РЅРѕСЃС‚СЊ РґР»СЏ Р°РєС‚РёРІРЅС‹С… РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РјРѕРЅРµС‚РёР·РёСЂРѕРІР°С‚СЊ СЃРІРѕР№ РєРѕРЅС‚РµРЅС‚ Рё РІР»РёСЏС‚СЊ РЅР° СЂР°Р·РІРёС‚РёРµ РїР»Р°С‚С„РѕСЂРјС‹.</p><p><b>РљС‚Рѕ РјРѕР¶РµС‚ СЃС‚Р°С‚СЊ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРј?</b> Р›СЋР±РѕР№ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ СЃ Р°РєС‚РёРІРЅС‹Рј РїСЂРѕС„РёР»РµРј Рё Р¶РµР»Р°РЅРёРµРј РїРѕРјРѕРіР°С‚СЊ СЃРѕРѕР±С‰РµСЃС‚РІСѓ. РњС‹ РёС‰РµРј Р°РІС‚РѕСЂРѕРІ РєРѕРЅС‚РµРЅС‚Р°, РјРѕРґРµСЂР°С‚РѕСЂРѕРІ, РѕСЂРіР°РЅРёР·Р°С‚РѕСЂРѕРІ РјРµСЂРѕРїСЂРёСЏС‚РёР№ Рё РїСЂРѕСЃС‚Рѕ Р°РєС‚РёРІРЅС‹С… СѓС‡Р°СЃС‚РЅРёРєРѕРІ.</p><p><b>Р§С‚Рѕ РЅСѓР¶РЅРѕ РґРµР»Р°С‚СЊ?</b> РџСѓР±Р»РёРєРѕРІР°С‚СЊ РїРѕР»РµР·РЅС‹Р№ РєРѕРЅС‚РµРЅС‚ Рѕ С„СЂРёР»Р°РЅСЃРµ РІ СЃРѕС†СЃРµС‚СЏС…, РїРѕРјРѕРіР°С‚СЊ РЅРѕРІРёС‡РєР°Рј РІ С‡Р°С‚Р°С…, СѓС‡Р°СЃС‚РІРѕРІР°С‚СЊ РІ С‚РµСЃС‚РёСЂРѕРІР°РЅРёРё РЅРѕРІС‹С… С„СѓРЅРєС†РёР№, РґР°РІР°С‚СЊ РѕР±СЂР°С‚РЅСѓСЋ СЃРІСЏР·СЊ РєРѕРјР°РЅРґРµ ShiLOT.</p><p><b>Р§С‚Рѕ РІС‹ РїРѕР»СѓС‡Р°РµС‚Рµ?</b> Р Р°РЅРЅРёР№ РґРѕСЃС‚СѓРї Рє РЅРѕРІС‹Рј С„СѓРЅРєС†РёСЏРј, СЂР°СЃС€РёСЂРµРЅРЅС‹Рµ РїСЂРёРІРёР»РµРіРёРё РЅР° РїР»Р°С‚С„РѕСЂРјРµ, Р±РѕРЅСѓСЃС‹ Рё РїСЂРѕРјРѕРєРѕРґС‹, РґРѕСЃС‚СѓРї Рє Р·Р°РєСЂС‹С‚РѕРјСѓ С‡Р°С‚Сѓ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ СЃ РєРѕРјР°РЅРґРѕР№ ShiLOT, РјРµСЂС‡ Рё СЃСѓРІРµРЅРёСЂС‹.</p><p>РџРѕРґР°С‚СЊ Р·Р°СЏРІРєСѓ РјРѕР¶РЅРѕ РЅР° СЃС‚СЂР°РЅРёС†Рµ <a href="/careers" data-link>РљР°СЂСЊРµСЂР°</a>. РњС‹ СЂР°СЃСЃРјР°С‚СЂРёРІР°РµРј РІСЃРµ Р·Р°СЏРІРєРё РІ С‚РµС‡РµРЅРёРµ 7 РґРЅРµР№.</p>' }
  ]

  return '<div id="blog-app">' +
    '<style>' +
    '#blog-app{--blog-card:rgba(15,15,20,.7);--blog-border:rgba(255,255,255,.06);min-height:100vh;padding-bottom:60px}' +
    '.blog-container{max-width:1100px;margin:0 auto;padding:0 16px}' +
    '.blog-hero{text-align:center;padding:64px 16px 40px;position:relative;background:radial-gradient(ellipse at 50% 0%,rgba(0,230,118,.10) 0%,transparent 70%)}' +
    '.blog-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(0,230,118,.12);color:#00E676;border:1px solid rgba(0,230,118,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.blog-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,#fff 0%,#00E676 50%,#00B0FF 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.blog-hero p{font-size:16px;line-height:1.6;color:var(--t-muted,#888);max-width:560px;margin:0 auto}' +
    '.blog-chips{display:flex;gap:8px;margin:28px 0 32px;flex-wrap:wrap;justify-content:center}' +
    '.blog-chip{padding:8px 18px;border-radius:60px;font-size:13px;font-weight:600;border:1px solid var(--blog-border);background:rgba(15,15,20,.4);color:var(--t-muted,#888);cursor:pointer;transition:all .25s ease;outline:none}' +
    '.blog-chip:hover{border-color:rgba(0,230,118,.2);color:var(--t-text,#e0e0e0)}' +
    '.blog-chip.active{background:rgba(0,230,118,.12);border-color:rgba(0,230,118,.25);color:#00E676}' +
    '.blog-featured{display:block;border-radius:20px;overflow:hidden;margin-bottom:32px;text-decoration:none;transition:all .4s ease}' +
    '.blog-featured:hover{transform:translateY(-4px);box-shadow:0 20px 48px rgba(0,230,118,.15)}' +
    '.blog-featured-inner{display:grid;grid-template-columns:1fr 1fr;min-height:280px}' +
    '.blog-featured-visual{background:' + FEATURED.gradient + ';display:flex;align-items:center;justify-content:center;padding:32px;position:relative;overflow:hidden}' +
    '.blog-featured-visual::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 30% 70%,rgba(255,255,255,.1),transparent 60%)}' +
    '.blog-featured-visual span{font-size:72px;position:relative;z-index:1}' +
    '.blog-featured-body{background:var(--blog-card);backdrop-filter:blur(20px);border:1px solid var(--blog-border);border-left:none;padding:32px 28px;display:flex;flex-direction:column;justify-content:center}' +
    '.blog-featured .blog-tags{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}' +
    '.blog-featured .blog-tags span{padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;background:rgba(0,230,118,.08);color:#00E676}' +
    '.blog-featured h2{font-size:20px;font-weight:700;margin:0 0 10px;color:var(--t-text,#e0e0e0);line-height:1.3}' +
    '.blog-featured p{font-size:13px;line-height:1.6;color:var(--t-muted,#888);margin:0 0 14px}' +
    '.blog-featured .blog-date{font-size:12px;color:var(--t-muted,#555)}' +
    '.blog-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:48px}' +
    '.blog-card{background:var(--blog-card);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid var(--blog-border);border-radius:18px;overflow:hidden;transition:all .4s cubic-bezier(.22,1,.36,1);cursor:pointer}' +
    '.blog-card:hover{transform:translateY(-6px);border-color:rgba(0,230,118,.3);box-shadow:0 16px 40px rgba(0,0,0,.18)}' +
    '.blog-card-visual{height:140px;display:flex;align-items:center;justify-content:center;font-size:44px;position:relative;overflow:hidden}' +
    '.blog-card-body{padding:20px 18px}' +
    '.blog-card .blog-cat-tag{display:inline-block;padding:2px 10px;border-radius:6px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:10px}' +
    '.blog-card h3{font-size:14px;font-weight:700;margin:0 0 8px;color:var(--t-text,#e0e0e0);line-height:1.3}' +
    '.blog-card .blog-meta{font-size:11px;color:var(--t-muted,#555);margin-bottom:12px}' +
    '.blog-card .blog-read-btn{padding:8px 16px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid var(--blog-border);background:rgba(255,255,255,.03);color:var(--t-muted,#888);cursor:pointer;transition:all .25s ease}' +
    '.blog-card:hover .blog-read-btn{border-color:rgba(0,230,118,.2);color:#00E676}' +
    '#blogModal{display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);backdrop-filter:blur(8px);align-items:center;justify-content:center;padding:20px}' +
    '#blogModal.open{display:flex}' +
    '#blogModal .blog-modal-inner{background:rgba(15,15,20,.95);backdrop-filter:blur(24px);border:1px solid var(--blog-border);border-radius:24px;max-width:640px;width:100%;max-height:80vh;overflow-y:auto;padding:36px 32px;position:relative}' +
    '#blogModal .blog-modal-close{position:absolute;top:16px;right:18px;width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,.05);color:var(--t-muted,#888);font-size:18px;cursor:pointer;transition:all .25s ease;display:flex;align-items:center;justify-content:center}' +
    '#blogModal .blog-modal-close:hover{background:rgba(255,255,255,.1);color:#fff}' +
    '#blogModal .blog-modal-cat{display:inline-block;padding:2px 10px;border-radius:6px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:12px}' +
    '#blogModal h2{font-size:22px;font-weight:800;margin:0 0 12px;color:var(--t-text,#e0e0e0);line-height:1.25}' +
    '#blogModal .blog-modal-meta{font-size:12px;color:var(--t-muted,#555);margin-bottom:20px}' +
    '#blogModal .blog-modal-body{font-size:14px;line-height:1.8;color:var(--t-muted,#888)}' +
    '#blogModal .blog-modal-body p{margin:0 0 14px}' +
    '#blogModal .blog-modal-body b{color:var(--t-text,#e0e0e0)}' +
    '.blog-empty{text-align:center;padding:48px 16px;color:var(--t-muted,#666);font-size:15px;grid-column:1/-1}' +
    '@media(max-width:860px){.blog-featured-inner{grid-template-columns:1fr}.blog-featured-visual{min-height:160px}.blog-grid{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:500px){.blog-hero{padding:40px 16px 24px}.blog-grid{grid-template-columns:1fr}.blog-featured-body{padding:24px 18px}.blog-featured h2{font-size:17px}#blogModal .blog-modal-inner{padding:24px 18px}}' +
    '</style>' +
    '<div class="blog-hero"><div class="blog-badge">рџ“° РќРћР’РћРЎРўР Р Р“РђР™Р”Р«</div><h1>Р‘Р»РѕРі ShiLOT: Р­РєРѕСЃРёСЃС‚РµРјР°, РѕР±РЅРѕРІР»РµРЅРёСЏ Рё С„СЂРёР»Р°РЅСЃ рџ“°</h1><p>РЎРІРµР¶РёРµ РЅРѕРІРѕСЃС‚Рё РїР»Р°С‚С„РѕСЂРјС‹, РїСЂР°РєС‚РёС‡РµСЃРєРёРµ РіР°Р№РґС‹ РґР»СЏ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ, РёСЃС‚РѕСЂРёРё СѓСЃРїРµС…Р° Рё Р°РЅРѕРЅСЃС‹.</p></div>' +
    '<div class="blog-container">' +
    '<div class="blog-chips" id="blogChips">' + CATS.map(function(c){return '<button class="blog-chip' + (c.id==='all'?' active':'') + '" data-blog-cat="' + c.id + '" onclick="window.__BLOG_FILTER(this)">' + c.label + '</button>'}).join('') + '</div>' +
    '<a class="blog-featured blog-featured-all" href="javascript:void(0)" onclick="window.__BLOG_OPEN(' + "'" + FEATURED.title.replace(/'/g,"\\'") + "','" + FEATURED.tags[0] + "','" + FEATURED.date + "','" + FEATURED.desc.replace(/'/g,"\\'") + "'" + ')">' +
    '<div class="blog-featured-inner"><div class="blog-featured-visual"><span>рџљЂ</span></div><div class="blog-featured-body"><div class="blog-tags">' + FEATURED.tags.map(function(t){return '<span>' + t + '</span>'}).join('') + '</div><h2>' + FEATURED.title + '</h2><p>' + FEATURED.desc + '</p><span class="blog-date">' + FEATURED.date + '</span></div></div></a>' +
    '<div class="blog-grid" id="blogGrid"></div></div>' +
    '<div id="blogModal"><div class="blog-modal-inner"><button class="blog-modal-close" onclick="document.getElementById('+"'blogModal'"+').classList.remove('+"'open'"+')">вњ•</button><div class="blog-modal-cat" id="blogModalCat"></div><h2 id="blogModalTitle"></h2><div class="blog-modal-meta" id="blogModalMeta"></div><div class="blog-modal-body" id="blogModalBody"></div></div></div></div>'
}

window.__BLOG_CATS = { 'guides-f':'рџ“ Р“Р°Р№РґС‹','guides-c':'рџ“‹ РЎРѕРІРµС‚С‹','updates':'вљЎ РћР±РЅРѕРІР»РµРЅРёСЏ','all':'рџ”Ґ Р’СЃРµ' }
window.__BLOG_DATA = [
  { cat:'guides-f', title:'РљР°Рє РїРѕР»СѓС‡Р°С‚СЊ РїРµСЂРІС‹Рµ Р·Р°РєР°Р·С‹ Р±РµР· РѕРїС‹С‚Р° Рё РѕС‚Р·С‹РІРѕРІ', date:'24 РёСЋР»СЏ 2026', read:'4 РјРёРЅ', gradient:'linear-gradient(135deg,#a78bfa,#6366f1)', icon:'рџљЂ',
    body:'<p>РќР°С‡РёРЅР°СЋС‰РёРј С„СЂРёР»Р°РЅСЃРµСЂР°Рј РІСЃРµРіРґР° СЃР»РѕР¶РЅРѕ СЃРґРµР»Р°С‚СЊ РїРµСЂРІС‹Р№ С€Р°Рі. РљР°Р¶РµС‚СЃСЏ, С‡С‚Рѕ Р±РµР· РїРѕСЂС‚С„РѕР»РёРѕ Рё РѕС‚Р·С‹РІРѕРІ РЅРёРєС‚Рѕ РЅРµ РґРѕРІРµСЂРёС‚ Р·Р°РєР°Р·. РќР° СЃР°РјРѕРј РґРµР»Рµ, СЃС‚СЂР°С‚РµРіРёСЏ "РЅСѓР»РµРІРѕРіРѕ СЃС‚Р°СЂС‚Р°" РїСЂРѕС‰Рµ, С‡РµРј РІС‹ РґСѓРјР°РµС‚Рµ.</p><p><b>1. Р—Р°РїРѕР»РЅРёС‚Рµ РїСЂРѕС„РёР»СЊ РїРѕРґ РєР»СЋС‡.</b> РЈРєР°Р¶РёС‚Рµ РЅР°РІС‹РєРё, РґРѕР±Р°РІСЊС‚Рµ С…РѕС‚СЏ Р±С‹ 2-3 РїСЂРёРјРµСЂР° СЂР°Р±РѕС‚ (РґР°Р¶Рµ СѓС‡РµР±РЅС‹С…), РЅР°РїРёС€РёС‚Рµ РїРѕРґСЂРѕР±РЅРѕРµ РѕРїРёСЃР°РЅРёРµ. РСЃРїРѕР»СЊР·СѓР№С‚Рµ РєР»СЋС‡РµРІС‹Рµ СЃР»РѕРІР°, РїРѕ РєРѕС‚РѕСЂС‹Рј РІР°СЃ Р±СѓРґСѓС‚ РёСЃРєР°С‚СЊ.</p><p><b>2. РћС‚РєР»РёРєР°Р№С‚РµСЃСЊ РїРµСЂРІС‹РјРё.</b> Р’ РўР°РІРµСЂРЅРµ ShiLOT Р·Р°РґР°РЅРёСЏ СЃРѕСЂС‚РёСЂСѓСЋС‚СЃСЏ РїРѕ РґР°С‚Рµ. Р§РµРј СЂР°РЅСЊС€Рµ РІС‹ РѕС‚РєР»РёРєРЅРµС‚РµСЃСЊ, С‚РµРј РІС‹С€Рµ С€Р°РЅСЃ, С‡С‚Рѕ Р·Р°РєР°Р·С‡РёРє РїСЂРѕС‡РёС‚Р°РµС‚ РІР°С€Рµ РїСЂРµРґР»РѕР¶РµРЅРёРµ. РџРёС€РёС‚Рµ РёРЅРґРёРІРёРґСѓР°Р»СЊРЅРѕ вЂ” РЅРµ РєРѕРїРёСЂСѓР№С‚Рµ С€Р°Р±Р»РѕРЅС‹.</p><p><b>3. РџСЂРµРґР»РѕР¶РёС‚Рµ РјРёРЅРёРјР°Р»СЊРЅС‹Р№ РѕР±СЉС‘Рј.</b> Р’РѕР·СЊРјРёС‚Рµ РЅРµР±РѕР»СЊС€СѓСЋ С‡Р°СЃС‚СЊ СЂР°Р±РѕС‚С‹ Р±РµСЃРїР»Р°С‚РЅРѕ РёР»Рё Р·Р° СЃРёРјРІРѕР»РёС‡РµСЃРєСѓСЋ РїР»Р°С‚Сѓ вЂ” СЃРѕР·РґР°Р№С‚Рµ РїСЂРѕС‚РѕС‚РёРї, РЅР°РїРёС€РёС‚Рµ СЃС‚СЂСѓРєС‚СѓСЂСѓ, СЃРґРµР»Р°Р№С‚Рµ РЅР°Р±СЂРѕСЃРѕРє. Р­С‚Рѕ РїРѕРєР°Р¶РµС‚ РІР°С€ СѓСЂРѕРІРµРЅСЊ Рё Р·Р°РІРѕСЋРµС‚ РґРѕРІРµСЂРёРµ.</p><p><b>4. РЎРѕР±РµСЂРёС‚Рµ РїРµСЂРІС‹Рµ РѕС‚Р·С‹РІС‹.</b> РџРѕСЃР»Рµ РєР°Р¶РґРѕРіРѕ РІС‹РїРѕР»РЅРµРЅРЅРѕРіРѕ Р·Р°РєР°Р·Р° РїСЂРѕСЃРёС‚Рµ Р·Р°РєР°Р·С‡РёРєР° РѕСЃС‚Р°РІРёС‚СЊ РѕС‚Р·С‹РІ. Р”Р°Р¶Рµ 2-3 РїРѕР»РѕР¶РёС‚РµР»СЊРЅС‹С… РѕС‚Р·С‹РІР° РєР°СЂРґРёРЅР°Р»СЊРЅРѕ РјРµРЅСЏСЋС‚ РІРѕСЃРїСЂРёСЏС‚РёРµ РІР°С€РµРіРѕ РїСЂРѕС„РёР»СЏ.</p><p><b>5. РСЃРїРѕР»СЊР·СѓР№С‚Рµ РїСЂРѕРіСЂР°РјРјСѓ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ.</b> РђРєС‚РёРІРЅС‹Рµ РїРѕР»СЊР·РѕРІР°С‚РµР»Рё РїРѕР»СѓС‡Р°СЋС‚ Р±РѕРЅСѓСЃС‹ Рё РїСЂРѕРґРІРёР¶РµРЅРёРµ РїСЂРѕС„РёР»СЏ. РџРѕРґСЂРѕР±РЅРµРµ вЂ” РЅР° СЃС‚СЂР°РЅРёС†Рµ РљР°СЂСЊРµСЂР°.</p><p>РџРѕРјРЅРёС‚Рµ: РєР°Р¶РґС‹Р№ С‚РѕРї-С„СЂРёР»Р°РЅСЃРµСЂ РєРѕРіРґР°-С‚Рѕ РЅР°С‡РёРЅР°Р» СЃ РЅСѓР»СЏ. ShiLOT РґР°С‘С‚ РІР°Рј СЂР°РІРЅС‹Рµ РІРѕР·РјРѕР¶РЅРѕСЃС‚Рё вЂ” РїРѕР»СЊР·СѓР№С‚РµСЃСЊ!</p>' },
  { cat:'all', title:'Р—Р°С‰РёС‚Р° РґР°РЅРЅС‹С… Рё Р±РµР·РѕРїР°СЃРЅРѕРµ РѕР±С‰РµРЅРёРµ РІ С‡Р°С‚Рµ ShiLOT', date:'20 РёСЋР»СЏ 2026', read:'3 РјРёРЅ', gradient:'linear-gradient(135deg,#34d399,#059669)', icon:'рџ›ЎпёЏ',
    body:'<p>Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ РґР°РЅРЅС‹С… вЂ” РЅР°С€ РіР»Р°РІРЅС‹Р№ РїСЂРёРѕСЂРёС‚РµС‚. РњС‹ РїРѕСЃС‚СЂРѕРёР»Рё РїР»Р°С‚С„РѕСЂРјСѓ РЅР° СЃС‚РµРєРµ Supabase СЃ RLS-РїРѕР»РёС‚РёРєР°РјРё, РєРѕС‚РѕСЂС‹Рµ РіР°СЂР°РЅС‚РёСЂСѓСЋС‚, С‡С‚Рѕ РєР°Р¶РґС‹Р№ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ РІРёРґРёС‚ С‚РѕР»СЊРєРѕ СЃРІРѕРё РґР°РЅРЅС‹Рµ.</p><p><b>РЁРёС„СЂРѕРІР°РЅРёРµ РїРµСЂРµРґР°С‡Рё.</b> Р’СЃРµ СЃРѕРµРґРёРЅРµРЅРёСЏ Р·Р°С‰РёС‰РµРЅС‹ РїСЂРѕС‚РѕРєРѕР»РѕРј TLS 1.3. Realtime-С‡Р°С‚ РёСЃРїРѕР»СЊР·СѓРµС‚ WebSocket СЃ end-to-end С€РёС„СЂРѕРІР°РЅРёРµРј.</p><p><b>RLS-РїРѕР»РёС‚РёРєРё.</b> Р”Р°Р¶Рµ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ РїР»Р°С‚С„РѕСЂРјС‹ РЅРµ РёРјРµРµС‚ РїСЂСЏРјРѕРіРѕ РґРѕСЃС‚СѓРїР° Рє СЃРѕРґРµСЂР¶РёРјРѕРјСѓ РїСЂРёРІР°С‚РЅС‹С… СЃРѕРѕР±С‰РµРЅРёР№ вЂ” С‚РѕР»СЊРєРѕ Рє РјРµС‚Р°РґР°РЅРЅС‹Рј (РєС‚Рѕ, РєРѕРіРґР°, РєРѕРјСѓ).</p><p><b>Safe Deal.</b> РЎСЂРµРґСЃС‚РІР° СЂРµР·РµСЂРІРёСЂСѓСЋС‚СЃСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ Рё РїРµСЂРµС‡РёСЃР»СЏСЋС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ Р·Р°РєР°Р·С‡РёРєРѕРј. РќРёРєР°РєРёС… РїСЂРµРґРѕРїР»Р°С‚ РЅР°РїСЂСЏРјСѓСЋ.</p><p><b>РЎРѕРІРµС‚С‹ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРј:</b> РќРµ РїРµСЂРµС…РѕРґРёС‚Рµ РІ СЃС‚РѕСЂРѕРЅРЅРёРµ РјРµСЃСЃРµРЅРґР¶РµСЂС‹ вЂ” СЌС‚Рѕ Р»РёС€Р°РµС‚ РІР°СЃ Р·Р°С‰РёС‚С‹ РїР»Р°С‚С„РѕСЂРјС‹. РќРµ РїРµСЂРµРґР°РІР°Р№С‚Рµ РїР°СЂРѕР»Рё Рё РєРѕРґС‹ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ. Р’ СЃР»СѓС‡Р°Рµ РїРѕРґРѕР·СЂРёС‚РµР»СЊРЅРѕР№ Р°РєС‚РёРІРЅРѕСЃС‚Рё вЂ” РЅРµРјРµРґР»РµРЅРЅРѕ РїРёС€РёС‚Рµ РІ РїРѕРґРґРµСЂР¶РєСѓ.</p>' },
  { cat:'all', title:'РџСЂРѕРіСЂР°РјРјР° РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ: Р—Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ РЅР° РєРѕРЅС‚РµРЅС‚Рµ', date:'15 РёСЋР»СЏ 2026', read:'5 РјРёРЅ', gradient:'linear-gradient(135deg,#fbbf24,#f59e0b)', icon:'рџЊџ',
    body:'<p>РџСЂРѕРіСЂР°РјРјР° РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ ShiLOT вЂ” СЌС‚Рѕ РІРѕР·РјРѕР¶РЅРѕСЃС‚СЊ РґР»СЏ Р°РєС‚РёРІРЅС‹С… РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РјРѕРЅРµС‚РёР·РёСЂРѕРІР°С‚СЊ СЃРІРѕР№ РєРѕРЅС‚РµРЅС‚ Рё РІР»РёСЏС‚СЊ РЅР° СЂР°Р·РІРёС‚РёРµ РїР»Р°С‚С„РѕСЂРјС‹.</p><p><b>РљС‚Рѕ РјРѕР¶РµС‚ СЃС‚Р°С‚СЊ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРј?</b> Р›СЋР±РѕР№ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ СЃ Р°РєС‚РёРІРЅС‹Рј РїСЂРѕС„РёР»РµРј Рё Р¶РµР»Р°РЅРёРµРј РїРѕРјРѕРіР°С‚СЊ СЃРѕРѕР±С‰РµСЃС‚РІСѓ. РњС‹ РёС‰РµРј Р°РІС‚РѕСЂРѕРІ РєРѕРЅС‚РµРЅС‚Р°, РјРѕРґРµСЂР°С‚РѕСЂРѕРІ, РѕСЂРіР°РЅРёР·Р°С‚РѕСЂРѕРІ РјРµСЂРѕРїСЂРёСЏС‚РёР№ Рё РїСЂРѕСЃС‚Рѕ Р°РєС‚РёРІРЅС‹С… СѓС‡Р°СЃС‚РЅРёРєРѕРІ.</p><p><b>Р§С‚Рѕ РЅСѓР¶РЅРѕ РґРµР»Р°С‚СЊ?</b> РџСѓР±Р»РёРєРѕРІР°С‚СЊ РїРѕР»РµР·РЅС‹Р№ РєРѕРЅС‚РµРЅС‚ Рѕ С„СЂРёР»Р°РЅСЃРµ РІ СЃРѕС†СЃРµС‚СЏС…, РїРѕРјРѕРіР°С‚СЊ РЅРѕРІРёС‡РєР°Рј РІ С‡Р°С‚Р°С…, СѓС‡Р°СЃС‚РІРѕРІР°С‚СЊ РІ С‚РµСЃС‚РёСЂРѕРІР°РЅРёРё РЅРѕРІС‹С… С„СѓРЅРєС†РёР№, РґР°РІР°С‚СЊ РѕР±СЂР°С‚РЅСѓСЋ СЃРІСЏР·СЊ РєРѕРјР°РЅРґРµ ShiLOT.</p><p><b>Р§С‚Рѕ РІС‹ РїРѕР»СѓС‡Р°РµС‚Рµ?</b> Р Р°РЅРЅРёР№ РґРѕСЃС‚СѓРї Рє РЅРѕРІС‹Рј С„СѓРЅРєС†РёСЏРј, СЂР°СЃС€РёСЂРµРЅРЅС‹Рµ РїСЂРёРІРёР»РµРіРёРё РЅР° РїР»Р°С‚С„РѕСЂРјРµ, Р±РѕРЅСѓСЃС‹ Рё РїСЂРѕРјРѕРєРѕРґС‹, РґРѕСЃС‚СѓРї Рє Р·Р°РєСЂС‹С‚РѕРјСѓ С‡Р°С‚Сѓ РђРјР±Р°СЃСЃР°РґРѕСЂРѕРІ СЃ РєРѕРјР°РЅРґРѕР№ ShiLOT, РјРµСЂС‡ Рё СЃСѓРІРµРЅРёСЂС‹.</p><p>РџРѕРґР°С‚СЊ Р·Р°СЏРІРєСѓ РјРѕР¶РЅРѕ РЅР° СЃС‚СЂР°РЅРёС†Рµ <a href="/careers" data-link>РљР°СЂСЊРµСЂР°</a>. РњС‹ СЂР°СЃСЃРјР°С‚СЂРёРІР°РµРј РІСЃРµ Р·Р°СЏРІРєРё РІ С‚РµС‡РµРЅРёРµ 7 РґРЅРµР№.</p>' }
]

window.__BLOG_FILTER = function(btn) {
  document.querySelectorAll('.blog-chip').forEach(function(b){b.classList.remove('active')})
  btn.classList.add('active')
  var cat = btn.getAttribute('data-blog-cat')
  var grid = document.getElementById('blogGrid')
  if (!grid) return
  var items = cat === 'all' ? window.__BLOG_DATA : window.__BLOG_DATA.filter(function(a){ return a.cat === cat || a.cat === 'all' })
  if (!items.length) { grid.innerHTML = '<div class="blog-empty">рџ• РЎС‚Р°С‚РµР№ РІ СЌС‚РѕР№ РєР°С‚РµРіРѕСЂРёРё РїРѕРєР° РЅРµС‚</div>'; return }
  grid.innerHTML = items.map(function(a,i){
    var cl = window.__BLOG_CATS[a.cat] || 'РЎС‚Р°С‚СЊСЏ'
    return '<div class="blog-card" onclick="window.__BLOG_OPEN(' + "'" + a.title.replace(/'/g,"\\'") + "','" + cl + "','" + a.date + ' В· ' + a.read + "','" + a.body.replace(/'/g,"\\'").replace(/\n/g,'') + "'" + ')">' +
      '<div class="blog-card-visual" style="background:' + a.gradient + '"><span>' + a.icon + '</span></div>' +
      '<div class="blog-card-body"><span class="blog-cat-tag" style="background:' + a.gradient.replace('linear-gradient','').replace('deg','') + '1;color:' + a.gradient.split(',')[1].trim() + '">' + cl + '</span>' +
      '<h3>' + a.title + '</h3><div class="blog-meta">' + a.date + ' В· ' + a.read + '</div>' +
      '<button class="blog-read-btn">рџ“– Р§РёС‚Р°С‚СЊ СЃС‚Р°С‚СЊСЋ</button></div></div>'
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
    '#mobile-app{--mb-card:rgba(15,15,20,.7);--mb-border:rgba(255,255,255,.06);--mb-neon:#818cf8;--mb-accent:#00E676;min-height:100vh;padding-bottom:60px}' +
    '.mb-container{max-width:960px;margin:0 auto;padding:0 16px}' +
    '.mb-hero{text-align:center;padding:64px 16px 40px;position:relative;background:radial-gradient(ellipse at 50% 0%,rgba(129,140,248,.10) 0%,transparent 70%)}' +
    '.mb-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(129,140,248,.12);color:var(--mb-neon);border:1px solid rgba(129,140,248,.2);padding:4px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:16px}' +
    '.mb-pulse-dot{width:6px;height:6px;border-radius:50%;background:var(--mb-neon);display:inline-block;animation:mbPulse 1.5s ease-in-out infinite}' +
    '@keyframes mbPulse{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(129,140,248,.4)}50%{opacity:.6;box-shadow:0 0 0 6px rgba(129,140,248,0)}}' +
    '.mb-hero h1{font-size:clamp(28px,5vw,48px);font-weight:800;letter-spacing:-1px;line-height:1.15;margin:0 0 16px;background:linear-gradient(135deg,#fff 0%,var(--mb-neon) 50%,var(--mb-accent) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}' +
    '.mb-hero p{font-size:16px;line-height:1.7;color:var(--t-muted,#888);max-width:560px;margin:0 auto 32px}' +
    '.mb-install-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 34px;border-radius:60px;font-size:15px;font-weight:700;border:none;background:linear-gradient(135deg,var(--mb-neon),var(--mb-accent));color:#0a0a0f;cursor:pointer;transition:all .3s ease;text-decoration:none;box-shadow:0 4px 28px rgba(129,140,248,.3)}' +
    '.mb-install-btn:hover{transform:translateY(-2px);box-shadow:0 8px 36px rgba(129,140,248,.45)}' +
    '.mb-install-btn:disabled{opacity:.5;cursor:not-allowed;transform:none}' +
    '.mb-mockup{display:flex;justify-content:center;margin:40px 0 16px;position:relative}' +
    '.mb-mockup-frame{width:220px;height:440px;border-radius:40px;border:3px solid rgba(255,255,255,.08);background:rgba(15,15,20,.9);backdrop-filter:blur(20px);position:relative;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.3),0 0 0 1px rgba(255,255,255,.04)}' +
    '.mb-mockup-frame::before{content:"";position:absolute;top:0;left:0;right:0;height:28px;background:rgba(0,0,0,.3)}' +
    '.mb-mockup-frame::after{content:"вЂў";position:absolute;top:6px;left:50%;transform:translateX(-50%);font-size:8px;color:rgba(255,255,255,.2);letter-spacing:4px}' +
    '.mb-mockup-screen{position:absolute;inset:28px 8px 48px;border-radius:20px;background:linear-gradient(180deg,rgba(0,230,118,.04),rgba(129,140,248,.04));display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center}' +
    '.mb-mockup-screen .mb-logo-text{font-size:22px;font-weight:800;background:linear-gradient(135deg,#fff 0%,var(--mb-neon) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:6px}' +
    '.mb-mockup-screen .mb-logo-sub{font-size:10px;color:var(--t-muted,#555)}' +
    '.mb-mockup-screen .mb-notif{background:rgba(129,140,248,.08);border-radius:10px;padding:8px 12px;margin-top:12px;width:100%;font-size:10px;color:var(--t-muted,#888);border-left:2px solid var(--mb-neon)}' +
    '.mb-section-title{font-size:20px;font-weight:700;margin:48px 0 4px;text-align:center;letter-spacing:-.3px}' +
    '.mb-section-sub{text-align:center;color:var(--t-muted,#888);font-size:14px;margin:0 0 28px}' +
    '.mb-tabs{display:flex;gap:8px;margin-bottom:24px;justify-content:center}' +
    '.mb-tab{padding:10px 24px;border-radius:60px;font-size:13px;font-weight:600;border:1px solid var(--mb-border);background:rgba(15,15,20,.4);color:var(--t-muted,#888);cursor:pointer;transition:all .25s ease;outline:none;display:flex;align-items:center;gap:8px}' +
    '.mb-tab:hover{border-color:rgba(129,140,248,.2);color:var(--t-text,#e0e0e0)}' +
    '.mb-tab.active{background:rgba(129,140,248,.12);border-color:rgba(129,140,248,.25);color:var(--mb-neon)}' +
    '.mb-steps{display:flex;flex-direction:column;gap:12px;margin-bottom:40px}' +
    '.mb-step{display:flex;align-items:center;gap:16px;background:var(--mb-card);backdrop-filter:blur(16px);border:1px solid var(--mb-border);border-radius:16px;padding:18px 20px;transition:all .3s ease}' +
    '.mb-step:hover{border-color:rgba(129,140,248,.15);transform:translateX(4px)}' +
    '.mb-step-num{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:rgba(129,140,248,.1);color:var(--mb-neon);font-size:15px;font-weight:800;flex-shrink:0}' +
    '.mb-step-body{flex:1}' +
    '.mb-step-body .mb-step-title{font-size:14px;font-weight:600;color:var(--t-text,#e0e0e0);margin-bottom:2px}' +
    '.mb-step-body .mb-step-desc{font-size:12px;color:var(--t-muted,#888);line-height:1.4}' +
    '.mb-step-icon{font-size:28px;flex-shrink:0}' +
    '.mb-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:0 0 48px}' +
    '.mb-card{background:var(--mb-card);backdrop-filter:blur(20px);border:1px solid var(--mb-border);border-radius:20px;padding:28px 22px;text-align:center;transition:all .4s cubic-bezier(.22,1,.36,1);position:relative;overflow:hidden}' +
    '.mb-card:hover{transform:translateY(-6px);border-color:rgba(129,140,248,.35);box-shadow:inset 0 1px 0 0 rgba(255,255,255,.15),0 20px 40px rgba(129,140,248,.15)}' +
    '.mb-card::before{content:"";position:absolute;top:-50%;left:-50%;width:200%;height:200%;background:radial-gradient(circle at center,rgba(129,140,248,.03),transparent 70%);opacity:0;transition:opacity .6s ease;pointer-events:none}' +
    '.mb-card:hover::before{opacity:1}' +
    '.mb-card-icon{font-size:36px;margin-bottom:14px;display:block}' +
    '.mb-card h3{font-size:15px;font-weight:700;margin:0 0 8px;color:var(--t-text,#e0e0e0)}' +
    '.mb-card p{font-size:13px;line-height:1.6;color:var(--t-muted,#888);margin:0}' +
    '.mb-cta{text-align:center;padding:32px 16px 48px}' +
    '.mb-cta h2{font-size:24px;font-weight:800;margin:0 0 8px}' +
    '.mb-cta p{color:var(--t-muted,#888);margin:0 0 24px;font-size:14px}' +
    '.mb-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:rgba(15,15,20,.95);backdrop-filter:blur(20px);border:1px solid rgba(129,140,248,.2);border-radius:16px;padding:16px 24px;font-size:13px;color:var(--t-text,#e0e0e0);box-shadow:0 8px 32px rgba(0,0,0,.2);z-index:9999;opacity:0;transition:opacity .3s ease;pointer-events:none}' +
    '.mb-toast.show{opacity:1}' +
    '@media(max-width:860px){.mb-grid{grid-template-columns:repeat(2,1fr)}.mb-mockup-frame{width:180px;height:360px}}' +
    '@media(max-width:500px){.mb-hero{padding:40px 16px 24px}.mb-grid{grid-template-columns:1fr}.mb-card{padding:20px 16px}.mb-mockup-frame{width:160px;height:320px}.mb-mockup-frame{border-radius:28px}.mb-step{padding:14px 16px}}' +
    '</style>' +
    '<div class="mb-hero"><div class="mb-badge"><span class="mb-pulse-dot"></span> PWA APPLICATION</div><h1>ShiLOT РІСЃРµРіРґР° РїРѕРґ СЂСѓРєРѕР№ РЅР° С‚РІРѕРµРј С‚РµР»РµС„РѕРЅРµ рџ“±</h1><p>РЈСЃС‚Р°РЅРѕРІРёС‚Рµ РѕС„РёС†РёР°Р»СЊРЅРѕРµ PWA-РїСЂРёР»РѕР¶РµРЅРёРµ Р±РµР· App Store Рё Google Play Р·Р° 10 СЃРµРєСѓРЅРґ. Р Р°Р±РѕС‚Р°РµС‚ РЅР° iOS, Android, Windows Рё macOS.</p><div class="mb-mockup"><div class="mb-mockup-frame"><div class="mb-mockup-screen"><div class="mb-logo-text">ShiLOT</div><div class="mb-logo-sub">Р¤СЂРёР»Р°РЅСЃ 0%</div><div class="mb-notif">рџ’¬ РќРѕРІС‹Р№ РѕС‚РєР»РёРє РЅР° Р·Р°РєР°Р·</div></div></div></div>' +
    '<button class="mb-install-btn" id="mbInstallBtn" onclick="window.__MB_INSTALL()">рџ“І РЈСЃС‚Р°РЅРѕРІРёС‚СЊ РїСЂРёР»РѕР¶РµРЅРёРµ</button><div style="margin-top:10px;font-size:12px;color:var(--t-muted,#555)">РёР»Рё РѕС‚РєСЂРѕР№С‚Рµ РјРµРЅСЋ Р±СЂР°СѓР·РµСЂР° в†’ В«Р”РѕР±Р°РІРёС‚СЊ РЅР° РіР»Р°РІРЅС‹Р№ СЌРєСЂР°РЅВ»</div></div>' +
    '<div class="mb-container"><h2 class="mb-section-title">РљР°Рє СѓСЃС‚Р°РЅРѕРІРёС‚СЊ РЅР° РІР°С€ С‚РµР»РµС„РѕРЅ</h2><p class="mb-section-sub">Р’С‹Р±РµСЂРёС‚Рµ РІР°С€Сѓ РїР»Р°С‚С„РѕСЂРјСѓ вЂ” РїРѕС€Р°РіРѕРІР°СЏ РёРЅСЃС‚СЂСѓРєС†РёСЏ СЃ РїРѕРґСЃРєР°Р·РєР°РјРё</p>' +
    '<div class="mb-tabs" id="mbTabs"><button class="mb-tab active" data-mb-os="ios" onclick="window.__MB_SETOS(this)">рџЌЋ iOS (Safari)</button><button class="mb-tab" data-mb-os="android" onclick="window.__MB_SETOS(this)">рџ¤– Android (Chrome)</button></div>' +
    '<div id="mbStepsIos" class="mb-steps"><div class="mb-step"><span class="mb-step-num">1</span><span class="mb-step-icon">рџЊђ</span><div class="mb-step-body"><div class="mb-step-title">РћС‚РєСЂРѕР№С‚Рµ shilot.xyz РІ Safari</div><div class="mb-step-desc">РџРµСЂРµР№РґРёС‚Рµ РЅР° СЃР°Р№С‚ ShiLOT С‡РµСЂРµР· Р±СЂР°СѓР·РµСЂ Safari РЅР° РІР°С€РµРј iPhone РёР»Рё iPad</div></div></div><div class="mb-step"><span class="mb-step-num">2</span><span class="mb-step-icon">рџ“¤</span><div class="mb-step-body"><div class="mb-step-title">РќР°Р¶РјРёС‚Рµ РєРЅРѕРїРєСѓ В«РџРѕРґРµР»РёС‚СЊСЃСЏВ»</div><div class="mb-step-desc">Р’ РЅРёР¶РЅРµР№ РїР°РЅРµР»Рё Safari РЅР°Р¶РјРёС‚Рµ РёРєРѕРЅРєСѓ РєРІР°РґСЂР°С‚Р° СЃРѕ СЃС‚СЂРµР»РєРѕР№ РІРІРµСЂС… (Share)</div></div></div><div class="mb-step"><span class="mb-step-num">3</span><span class="mb-step-icon">вћ•</span><div class="mb-step-body"><div class="mb-step-title">Р’С‹Р±РµСЂРёС‚Рµ В«РќР° СЌРєСЂР°РЅ Р”РѕРјРѕР№В»</div><div class="mb-step-desc">РџСЂРѕРєСЂСѓС‚РёС‚Рµ РјРµРЅСЋ Рё РЅР°Р¶РјРёС‚Рµ В«Add to Home ScreenВ» (Р”РѕР±Р°РІРёС‚СЊ РЅР° РіР»Р°РІРЅС‹Р№ СЌРєСЂР°РЅ)</div></div></div></div>' +
    '<div id="mbStepsAndroid" class="mb-steps" style="display:none"><div class="mb-step"><span class="mb-step-num">1</span><span class="mb-step-icon">рџЊђ</span><div class="mb-step-body"><div class="mb-step-title">РћС‚РєСЂРѕР№С‚Рµ shilot.xyz РІ Chrome</div><div class="mb-step-desc">РџРµСЂРµР№РґРёС‚Рµ РЅР° СЃР°Р№С‚ ShiLOT С‡РµСЂРµР· Р±СЂР°СѓР·РµСЂ Chrome РЅР° РІР°С€РµРј Android-СѓСЃС‚СЂРѕР№СЃС‚РІРµ</div></div></div><div class="mb-step"><span class="mb-step-num">2</span><span class="mb-step-icon">в‹®</span><div class="mb-step-body"><div class="mb-step-title">РќР°Р¶РјРёС‚Рµ РјРµРЅСЋ (С‚СЂРё С‚РѕС‡РєРё)</div><div class="mb-step-desc">Р’ РїСЂР°РІРѕРј РІРµСЂС…РЅРµРј СѓРіР»Сѓ Chrome РЅР°Р¶РјРёС‚Рµ РЅР° РёРєРѕРЅРєСѓ РІРµСЂС‚РёРєР°Р»СЊРЅРѕРіРѕ РјРµРЅСЋ</div></div></div><div class="mb-step"><span class="mb-step-num">3</span><span class="mb-step-icon">рџ“І</span><div class="mb-step-body"><div class="mb-step-title">Р’С‹Р±РµСЂРёС‚Рµ В«РЈСЃС‚Р°РЅРѕРІРёС‚СЊ РїСЂРёР»РѕР¶РµРЅРёРµВ»</div><div class="mb-step-desc">Р’ РјРµРЅСЋ РЅР°Р¶РјРёС‚Рµ В«Install appВ» РёР»Рё В«Р”РѕР±Р°РІРёС‚СЊ РЅР° РіР»Р°РІРЅС‹Р№ СЌРєСЂР°РЅВ»</div></div></div></div>' +
    '<h2 class="mb-section-title">РџСЂРµРёРјСѓС‰РµСЃС‚РІР° PWA-РІРµСЂСЃРёРё</h2><p class="mb-section-sub">РџРѕС‡РµРјСѓ С‚С‹СЃСЏС‡Рё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РІС‹Р±РёСЂР°СЋС‚ РІРµР±-РїСЂРёР»РѕР¶РµРЅРёРµ</p>' +
    '<div class="mb-grid"><div class="mb-card"><span class="mb-card-icon">вљЎ</span><h3>РњРіРЅРѕРІРµРЅРЅС‹Р№ РґРѕСЃС‚СѓРї</h3><p>Р—Р°РїСѓСЃРє РІ 1 РєР»РёРє СЃ РёРєРѕРЅРєРё РЅР° СЂР°Р±РѕС‡РµРј СЃС‚РѕР»Рµ. РќРµ РЅСѓР¶РЅРѕ РёСЃРєР°С‚СЊ РїСЂРёР»РѕР¶РµРЅРёРµ РІ РјР°РіР°Р·РёРЅРµ вЂ” РѕРЅРѕ РІСЃРµРіРґР° РїРѕРґ СЂСѓРєРѕР№.</p></div>' +
    '<div class="mb-card"><span class="mb-card-icon">рџ””</span><h3>Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ</h3><p>РџРѕР»СѓС‡Р°Р№С‚Рµ СѓРІРµРґРѕРјР»РµРЅРёСЏ Рѕ РЅРѕРІС‹С… Р·Р°РєР°Р·Р°С…, СЃРѕРѕР±С‰РµРЅРёСЏС… РІ С‡Р°С‚Рµ Рё СЃС‚Р°С‚СѓСЃР°С… СЃРґРµР»РѕРє РґР°Р¶Рµ РїСЂРё Р·Р°РєСЂС‹С‚РѕРј Р±СЂР°СѓР·РµСЂРµ.</p></div>' +
    '<div class="mb-card"><span class="mb-card-icon">рџ’ѕ</span><h3>0 РњР‘ РїР°РјСЏС‚Рё</h3><p>PWA РЅРµ Р·Р°РЅРёРјР°РµС‚ РјРµСЃС‚Рѕ РІ РїР°РјСЏС‚Рё СѓСЃС‚СЂРѕР№СЃС‚РІР°. Р’РµСЃСЊ РєРѕРґ РєСЌС€РёСЂСѓРµС‚СЃСЏ Service Worker Рё СЂР°Р±РѕС‚Р°РµС‚ РѕС„Р»Р°Р№РЅ.</p></div>' +
    '<div class="mb-card"><span class="mb-card-icon">рџ”’</span><h3>РџРѕР»РЅР°СЏ Р±РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ</h3><p>РЁРёС„СЂРѕРІР°РЅРёРµ TLS 1.3, RLS-РїРѕР»РёС‚РёРєРё Supabase Рё РѕС‚СЃСѓС‚СЃС‚РІРёРµ СЃС‚РѕСЂРѕРЅРЅРёС… С‚СЂРµРєРµСЂРѕРІ вЂ” РІР°С€Рё РґР°РЅРЅС‹Рµ РїРѕРґ Р·Р°С‰РёС‚РѕР№.</p></div></div>' +
    '<div class="mb-cta"><h2>РЈСЃС‚Р°РЅРѕРІРёС‚Рµ ShiLOT РЅР° СЃРІРѕР№ С‚РµР»РµС„РѕРЅ рџ“±</h2><p>Р’СЃСЏ РїР»Р°С‚С„РѕСЂРјР° РІ РѕРґРЅРѕРј РїСЂРёР»РѕР¶РµРЅРёРё вЂ” Р·Р°РєР°Р·С‹, С‡Р°С‚С‹, СѓРІРµРґРѕРјР»РµРЅРёСЏ</p><button class="mb-install-btn" onclick="window.__MB_INSTALL()">рџ“І РЈСЃС‚Р°РЅРѕРІРёС‚СЊ РїСЂСЏРјРѕ СЃРµР№С‡Р°СЃ</button></div></div>' +
    '<div id="mbToast" class="mb-toast"></div></div>'
}

window.__MB_INSTALL = (function() {
  var deferredPrompt = null
  window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault()
    deferredPrompt = e
    var btn = document.getElementById('mbInstallBtn')
    if (btn) { btn.disabled = false; btn.textContent = 'рџ“І РЈСЃС‚Р°РЅРѕРІРёС‚СЊ РїСЂРёР»РѕР¶РµРЅРёРµ' }
  })
  return function() {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      deferredPrompt.userChoice.then(function(result) {
        if (result.outcome === 'accepted') {
          var t = document.getElementById('mbToast')
          if (t) { t.textContent = 'вњ… ShiLOT СѓСЃС‚Р°РЅРѕРІР»РµРЅ! РќР°Р№РґРёС‚Рµ РёРєРѕРЅРєСѓ РЅР° СЂР°Р±РѕС‡РµРј СЃС‚РѕР»Рµ.'; t.classList.add('show'); setTimeout(function(){t.classList.remove('show')},4000) }
        }
        deferredPrompt = null
      })
    } else {
      var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
      if (isIOS) {
        window.__MB_SETOS(document.querySelector('[data-mb-os="ios"]'))
        document.getElementById('mbToast').textContent = 'рџ“± РќР° iPhone: РЅР°Р¶РјРёС‚Рµ Share в†’ Add to Home Screen. РЎР»РµРґСѓР№С‚Рµ РёРЅСЃС‚СЂСѓРєС†РёРё РІС‹С€Рµ.'
      } else {
        document.getElementById('mbToast').textContent = 'рџЊђ РћС‚РєСЂРѕР№С‚Рµ РјРµРЅСЋ Р±СЂР°СѓР·РµСЂР° в†’ В«РЈСЃС‚Р°РЅРѕРІРёС‚СЊ РїСЂРёР»РѕР¶РµРЅРёРµВ» РёР»Рё В«Р”РѕР±Р°РІРёС‚СЊ РЅР° РіР»Р°РІРЅС‹Р№ СЌРєСЂР°РЅВ»'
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
  if (btn && !window.__MB_DEFERRED) btn.textContent = 'рџ“І РЈСЃС‚Р°РЅРѕРІРёС‚СЊ РїСЂРёР»РѕР¶РµРЅРёРµ'
})

export function viewSupportPage() {
  return '<div class="container" style="min-height:60vh;display:flex;align-items:center;justify-content:center;padding:60px 16px">' +
    '<div style="text-align:center;max-width:520px;background:rgba(15,15,20,.7);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.06);border-radius:24px;padding:48px 36px">' +
    '<div style="font-size:56px;margin-bottom:16px">рџЋ§</div>' +
    '<h1 style="font-size:28px;font-weight:800;margin:0 0 12px;background:linear-gradient(135deg,#fff 0%,#fbbf24 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">РЎР»СѓР¶Р±Р° РїРѕРґРґРµСЂР¶РєРё</h1>' +
    '<p style="font-size:15px;line-height:1.7;color:var(--t-muted,#888);margin:0 0 20px">РќР°РїРёС€РёС‚Рµ РЅР°Рј РЅР° РїРѕС‡С‚Сѓ, Рё РјС‹ РѕС‚РІРµС‚РёРј РІ Р±Р»РёР¶Р°Р№С€РµРµ РІСЂРµРјСЏ.</p>' +
    '<a href="mailto:support@shilot.dev" style="display:inline-flex;align-items:center;gap:8px;padding:12px 28px;border-radius:60px;font-size:14px;font-weight:600;border:none;background:rgba(251,191,36,.12);color:#fbbf24;cursor:pointer;transition:all .3s ease;text-decoration:none">вњ‰пёЏ support@shilot.dev</a>' +
    '<div style="margin-top:16px"><a href="/" data-link style="display:inline-flex;align-items:center;gap:8px;padding:10px 22px;border-radius:60px;font-size:13px;font-weight:500;color:var(--t-muted,#666);cursor:pointer;transition:all .3s ease;text-decoration:none">в†ђ РќР° РіР»Р°РІРЅСѓСЋ</a></div></div></div>'
}

export function viewCommunityPage() {
  return '<div class="container" style="min-height:60vh;display:flex;align-items:center;justify-content:center;padding:60px 16px">' +
    '<div style="text-align:center;max-width:560px;background:rgba(15,15,20,.7);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.06);border-radius:24px;padding:48px 36px">' +
    '<div style="font-size:56px;margin-bottom:16px">рџЊђ</div>' +
    '<h1 style="font-size:28px;font-weight:800;margin:0 0 12px;background:linear-gradient(135deg,#fff 0%,#a78bfa 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">РЎРѕРѕР±С‰РµСЃС‚РІРѕ ShiLOT</h1>' +
    '<p style="font-size:15px;line-height:1.7;color:var(--t-muted,#888);margin:0 0 12px">РџСЂРёСЃРѕРµРґРёРЅСЏР№С‚РµСЃСЊ Рє РЅР°С€РµРјСѓ СЃРѕРѕР±С‰РµСЃС‚РІСѓ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ. Р”РµР»РёС‚РµСЃСЊ РѕРїС‹С‚РѕРј, РЅР°С…РѕРґРёС‚Рµ РїР°СЂС‚РЅС‘СЂРѕРІ Рё СѓС‡Р°СЃС‚РІСѓР№С‚Рµ РІ Р¶РёР·РЅРё РїР»Р°С‚С„РѕСЂРјС‹.</p>' +
    '<p style="font-size:13px;line-height:1.6;color:var(--t-muted,#666);margin:0 0 28px">РЎС‚СЂР°РЅРёС†Р° СЃРѕРѕР±С‰РµСЃС‚РІР° РЅР°С…РѕРґРёС‚СЃСЏ РІ СЂР°Р·СЂР°Р±РѕС‚РєРµ. РЎР»РµРґРёС‚Рµ Р·Р° РѕР±РЅРѕРІР»РµРЅРёСЏРјРё!</p>' +
    '<a href="/" data-link style="display:inline-flex;align-items:center;gap:8px;padding:12px 28px;border-radius:60px;font-size:14px;font-weight:600;border:none;background:rgba(167,139,250,.12);color:#a78bfa;cursor:pointer;transition:all .3s ease;text-decoration:none">в†ђ РќР° РіР»Р°РІРЅСѓСЋ</a></div></div>'
}

export function viewMyTasks(){
  const me = App.me();
  if (!me){
    return `
    <div class="container">
      <div class="page-title"><h1>РњРѕРё Р·Р°РґР°РЅРёСЏ</h1></div>
      ${emptyState('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚, С‡С‚РѕР±С‹ СѓРІРёРґРµС‚СЊ СЃРІРѕРё Р·Р°РґР°РЅРёСЏ.', '<button class="btn-primary" id="ctaLoginMy">Р’РѕР№С‚Рё</button>')}
    </div>`;
  }
  const myTasks = App.state.tasks
    .filter(t => t.clientId === me.id)
    .sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
  const total = myTasks.length;
  const totalBudget = myTasks.reduce((s,t) => s + Number(t.budget||0), 0);
  return `
  <div class="container">
    <div class="page-title">
      <h1>РњРѕРё Р·Р°РґР°РЅРёСЏ</h1>
      <button class="btn-primary" id="btnNewTask">+ Р Р°Р·РјРµСЃС‚РёС‚СЊ Р·Р°РґР°РЅРёРµ</button>
    </div>
    <div class="card flat" style="margin-bottom:16px">
      <div class="row" style="gap:24px;flex-wrap:wrap">
        <div><span class="muted small">Р’СЃРµРіРѕ Р·Р°РґР°РЅРёР№:</span> <b>${total}</b></div>
        <div><span class="muted small">РћР±С‰РёР№ Р±СЋРґР¶РµС‚:</span> <b>${fmtMoney(totalBudget)}</b></div>
      </div>
    </div>
    ${total
      ? myTasks.map(t => myTaskCard(t)).join('')
      : emptyState('РЈ РІР°СЃ РїРѕРєР° РЅРµС‚ Р·Р°РґР°РЅРёР№. Р Р°Р·РјРµСЃС‚РёС‚Рµ РїРµСЂРІРѕРµ вЂ” С„СЂРёР»Р°РЅСЃРµСЂС‹ Р±С‹СЃС‚СЂРѕ РѕС‚РєР»РёРєРЅСѓС‚СЃСЏ.', '<button class="btn-primary" id="btnNewTaskEmpty">+ Р Р°Р·РјРµСЃС‚РёС‚СЊ Р·Р°РґР°РЅРёРµ</button>')}
  </div>`;
}
export function viewBookmarks(){
  const me = App.me();
  if (!me) return `<div class="container">${emptyState('Р’РѕР№РґРёС‚Рµ, С‡С‚РѕР±С‹ СѓРІРёРґРµС‚СЊ РёР·Р±СЂР°РЅРЅРѕРµ.', '<button class="btn-primary" id="ctaLogin">Р’РѕР№С‚Рё</button>')}</div>`;
  const bms = App.getBookmarks();
  const jobs = bms.filter(b => b.targetType === 'job').map(b => ({ bm: b, item: App.task(b.targetId) })).filter(x => x.item);
  const services = bms.filter(b => b.targetType === 'service').map(b => ({ bm: b, item: App.service(b.targetId) })).filter(x => x.item);
  const freelancers = bms.filter(b => b.targetType === 'freelancer').map(b => ({ bm: b, item: App.user(b.targetId) })).filter(x => x.item);
  const has = jobs.length || services.length || freelancers.length;
  return `
  <div class="container">
    <div class="page-title"><h1>РР·Р±СЂР°РЅРЅРѕРµ</h1></div>
    ${!has ? emptyState('РЈ РІР°СЃ РїРѕРєР° РЅРµС‚ РёР·Р±СЂР°РЅРЅС‹С… Р·Р°РїРёСЃРµР№. РќР°Р¶РёРјР°Р№С‚Рµ в† РЅР° Р·Р°РґР°РЅРёСЏС…, СѓСЃР»СѓРіР°С… Рё РїСЂРѕС„РёР»СЏС…, С‡С‚РѕР±С‹ РґРѕР±Р°РІРёС‚СЊ РёС… СЃСЋРґР°.') : ''}
    ${jobs.length ? `<h2 style="margin-top:20px">Р—Р°РґР°РЅРёСЏ (${jobs.length})</h2><div style="margin-top:8px">${jobs.map(x => taskCard(x.item)).join('')}</div>` : ''}
    ${services.length ? `<h2 style="margin-top:20px">РЈСЃР»СѓРіРё (${services.length})</h2><div class="svc-grid">${services.map(x => serviceCard(x.item)).join('')}</div>` : ''}
    ${freelancers.length ? `<h2 style="margin-top:20px">Р¤СЂРёР»Р°РЅСЃРµСЂС‹ (${freelancers.length})</h2>
      <div style="margin-top:8px">${freelancers.map(x => {
        const p = x.item;
        return `<div class="card flat" style="display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:8px">
          ${aviHTML(p)}<div style="flex:1"><a href="/profile/${p.id}" data-link style="font-weight:600;color:#1f2937">${esc(p.name)}</a>
          <div class="muted small">${esc(p.specialization || (p.role==='client'?'Р—Р°РєР°Р·С‡РёРє':'Р¤СЂРёР»Р°РЅСЃРµСЂ'))}</div></div>
          <button class="btn-bookmark on" data-bookmark="freelancer|${p.id}" title="РЈР±СЂР°С‚СЊ РёР· РёР·Р±СЂР°РЅРЅРѕРіРѕ">в…</button>
        </div>`;
      }).join('')}</div>` : ''}
  </div>`;
}
export function viewMessages(activeChatId){
  const me = App.me();
  if (!me){
    return `<div class="container">${emptyState('Р’РѕР№РґРёС‚Рµ, С‡С‚РѕР±С‹ РѕС‚РєСЂС‹С‚СЊ РїРµСЂРµРїРёСЃРєСѓ', '<button class="btn-primary" id="reqLogin">Р’РѕР№С‚Рё</button>')}</div>`;
  }
  const chats = App.chatsFor(me.id);
  if (!chats.length){
    return `<div class="container"><div class="page-title"><h1>РЎРѕРѕР±С‰РµРЅРёСЏ</h1></div>
      ${emptyState('РЈ РІР°СЃ РїРѕРєР° РЅРµС‚ РґРёР°Р»РѕРіРѕРІ. РћС‚РєР»РёРєРЅРёС‚РµСЃСЊ РЅР° Р·Р°РґР°РЅРёРµ РёР»Рё Р·Р°РєР°Р¶РёС‚Рµ СѓСЃР»СѓРіСѓ вЂ” Рё Р·РґРµСЃСЊ РїРѕСЏРІРёС‚СЃСЏ РїРµСЂРµРїРёСЃРєР°.', '<a class="btn-primary" href="/tavern" data-link>РџРµСЂРµР№С‚Рё Рє РўР°РІРµСЂРЅРµ</a>')}
    </div>`;
  }
  const active = chats.find(c => String(c.id) === String(activeChatId)) || chats[0];
  const other = App.otherInChat(active, me.id);
  const msgs = App.messagesIn(active.id);
  return `
  <div class="container">
    <div class="page-title"><h1>РЎРѕРѕР±С‰РµРЅРёСЏ</h1></div>
    <div class="chat-layout">
      <div class="chat-list">
        <div class="chat-list-head">Р”РёР°Р»РѕРіРё (${chats.length})</div>
        <div class="chat-items">
          ${chats.map(c => {
            const o = App.otherInChat(c, me.id);
            var last = (c.lastText || 'вЂ”');
            if (last.startsWith('[VOICE_MSG]:')) last = 'рџЋ¤ Р“РѕР»РѕСЃРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ';
            else if (last.startsWith('[IMAGE_MSG]:')) last = 'рџ“· Р¤РѕС‚РѕРіСЂР°С„РёСЏ';
            return `<div class="chat-item ${String(c.id)===String(active.id)?'active':''}" data-chat="${c.id}" onclick="ChatController._onItemClick(this)">
              ${aviHTML(o)}
              <div class="ci-body">
                <div class="ci-top">
                  <span class="ci-name">${esc(o?o.name:'вЂ”')}</span>
                  <span class="ci-date">${fmtDate(c.lastAt||c.createdAt)}</span>
                </div>
                <div class="ci-prev">${esc(last.length>50?last.slice(0,50)+'вЂ¦':last)}</div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="chat-pane">
        <div class="chat-head">
          <button class="chat-back" id="chatBackBtn" aria-label="Рљ РґРёР°Р»РѕРіР°Рј">в†ђ Рљ РґРёР°Р»РѕРіР°Рј</button>
          ${aviHTML(other)}
          <div>
            <div class="name">${esc(other?other.name:'вЂ”')}</div>
            <div class="muted small">${other ? (App.isOnline(other) ? '<span class="online-dot"></span> РћРЅР»Р°Р№РЅ' : 'Р‘С‹Р»(Р°) ' + fmtDate(other.lastSeen)) : ''}</div>
            <div class="typing-indicator" id="typingIndicator" style="display:none;font-size:12px;color:var(--green)">\uD83D\uDCDD \u043F\u0435\u0447\u0430\u0442\u0430\u0435\u0442...</div>
          </div>
          <div class="spacer"></div>
          ${other ? `<button class="btn-ghost btn-sm chat-delete-btn" id="deleteChatBtn" title="\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0447\u0430\u0442">\uD83D\uDDD1\uFE0F</button>` : ''}
          ${other ? `<a class="btn-outline btn-sm" href="/profile/${other.id}" data-link>РџСЂРѕС„РёР»СЊ</a>` : ''}
        </div>
        <div class="chat-body" id="chatBody">
          ${renderChatMessagesBody(msgs, me)}
        </div>
        <form class="chat-form" id="chatForm" action="javascript:void(0)" onsubmit="event.preventDefault();event.stopPropagation();return false;">
          <div class="chat-form-inner">
            <div class="chat-preview" id="chatPreview" style="display:none"></div>
            <div class="chat-form-row">
              <input class="input" id="chatText" placeholder="РќР°РїРёС€РёС‚Рµ СЃРѕРѕР±С‰РµРЅРёРµ..." autocomplete="off" onkeydown="ChatController._onInputKeydown(event)">
              <button type="button" class="chat-attach-btn" id="chatAttachBtn" aria-label="РџСЂРёРєСЂРµРїРёС‚СЊ С„Р°Р№Р»">рџ“Ћ</button>
              <button type="button" class="chat-action-btn" id="chatVoiceBtn" aria-label="Р“РѕР»РѕСЃРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ">
                <svg class="icon-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 19v4M8 23h8"/>
                </svg>
              </button>
              <button class="btn-primary" type="button" id="sendBtn" onclick="ChatController._onSubmit()">РћС‚РїСЂР°РІРёС‚СЊ</button>
            </div>
          </div>
          <input type="file" id="chatFileInput" accept="image/*" style="display:none">
        </form>
      </div>
    </div>
  </div>`;
}

export function renderChatMessagesBody(msgs, me){
  return msgs.map(m => {
    const isMine = m.senderId === me.id;
    const isDeleted = m.deletedAt && m.deletedForAll

    if (isDeleted) {
      return '<div class="bubble ' + (isMine ? 'out' : 'in') + ' deleted-msg" data-id="' + m.id + '"><span class="deleted-stub" style="font-style:italic;color:var(--t-muted,#9CA3AF);font-size:13px">\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0443\u0434\u0430\u043B\u0435\u043D\u043E</span></div>'
    }

    let statusHtml = '';
    if (isMine){
      if (m._pending) statusHtml = '<span class="msg-status"><span class="check">\u23F3</span></span>';
      else if (m.readAt) statusHtml = '<span class="msg-status"><span class="check read">\u2713\u2713</span></span>';
      else if (m.deliveredAt) statusHtml = '<span class="msg-status"><span class="check done">\u2713\u2713</span></span>';
      else statusHtml = '<span class="msg-status"><span class="check">\u2713</span></span>';
    }
    const editedHtml = m.editedAt ? ' <span class="edited-label" style="font-size:11px;color:var(--t-muted,#9CA3AF);font-style:italic">\u0438\u0437\u043C\u0435\u043D\u0435\u043D\u043E</span>' : '';
    const imgHtml = m.imageUrl && (!m.fileType || m.fileType.startsWith('image/')) ? '<img class="chat-img" src="' + esc(safeUrl(m.imageUrl)) + '" alt="\u0418\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435 \u0432 \u0447\u0430\u0442\u0435" loading="lazy" decoding="async">' : '';
    const fileHtml = m.fileName && (!m.imageUrl || (m.fileType && !m.fileType.startsWith('image/'))) ? '<div class="chat-file"><a href="' + esc(safeUrl(m.imageUrl)) + '" download="' + esc(m.fileName) + '" class="chat-file-link">\uD83D\uDCCE ' + esc(m.fileName) + '</a></div>' : '';
    var textHtml = '';
    if (m.text){
      if (m.text.startsWith('[VOICE_MSG]:')){
        textHtml = '<audio src="'+esc(safeUrl(m.text.replace('[VOICE_MSG]:','')))+'" controls class="chat-audio-player"></audio>';
      } else if (m.text.startsWith('[IMAGE_MSG]:')){
        textHtml = '<img src="'+esc(safeUrl(m.text.replace('[IMAGE_MSG]:','')))+'" class="chat-image-attachment" onclick="window.open(this.src)" alt="\u0412\u043B\u043E\u0436\u0435\u043D\u043D\u043E\u0435 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435" loading="lazy" decoding="async">';
      } else {
        textHtml = '<span class="msg-text">' + esc(m.text) + '</span>';
      }
    }
    const eid = esc(m.id)
    const menuBtn = isMine ? '<button class="chat-msg-menu-btn" data-id="' + eid + '" onclick="ChatController._showActionMenu(\'' + eid + '\')">\u22EE</button>' : '';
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
    <div class="page-title"><h1>Р¤СЂРёР»Р°РЅСЃРµСЂС‹</h1></div>
    <div class="card">
      <form id="flFilterForm" class="row" style="gap:12px;flex-wrap:wrap" onsubmit="event.preventDefault(); return false;">
        <input class="input" name="q" placeholder="РџРѕРёСЃРє РїРѕ РёРјРµРЅРё РёР»Рё СЃРїРµС†РёР°Р»РёР·Р°С†РёРё" value="${esc(q)}" style="flex:1;min-width:200px">
        <select class="select" name="spec" style="width:180px">
          <option value="">Р’СЃРµ СЃРїРµС†РёР°Р»РёР·Р°С†РёРё</option>
          ${CATS.map(c => `<option value="${c.id}" ${c.id===spec?'selected':''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select class="select" name="sort" style="width:160px">
          <option value="rating" ${sort==='rating'?'selected':''}>РџРѕ СЂРµР№С‚РёРЅРіСѓ</option>
          <option value="orders" ${sort==='orders'?'selected':''}>РџРѕ Р·Р°РєР°Р·Р°Рј</option>
          <option value="new" ${sort==='new'?'selected':''}>РќРѕРІС‹Рµ</option>
        </select>
        <button class="btn-primary" type="submit">РџСЂРёРјРµРЅРёС‚СЊ</button>
        <button class="btn-ghost" type="button" id="flReset">РЎР±СЂРѕСЃРёС‚СЊ</button>
      </form>
    </div>
    <div class="muted small" style="margin:6px 2px 14px">РќР°Р№РґРµРЅРѕ: <b>${freelancers.length}</b></div>
    <div class="stagger-list">${freelancers.length ? freelancers.map(freelancerCard).join('') : emptyState('Р¤СЂРёР»Р°РЅСЃРµСЂС‹ РЅРµ РЅР°Р№РґРµРЅС‹. РџРѕРїСЂРѕР±СѓР№С‚Рµ РёР·РјРµРЅРёС‚СЊ РїР°СЂР°РјРµС‚СЂС‹ РїРѕРёСЃРєР°.')}</div>
    ${App.state.hasMore.users ? `<div style="text-align:center;margin-top:16px"><button class="btn-outline" onclick="App.loadMore('users').then(()=>render())">Р—Р°РіСЂСѓР·РёС‚СЊ РµС‰С‘ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ</button></div>` : ''}
  </div>`;
}
export function freelancerCard(u){
  const m = App.metrics(u.id);
  return `
  <a class="fl-card" href="/profile/${u.id}" data-link>
    <div class="fl-avi">${u.avatar ? `<img src="${esc(u.avatar)}" alt="РђРІР°С‚Р°СЂ ${esc(u.name)}" loading="lazy" decoding="async" width="48" height="48" style="object-fit:cover">` : `<span class="avi-initial">${esc(initials(u.name))}</span>`}</div>
    <div class="fl-body">
      <div class="fl-name">${esc(u.name)}</div>
      <div class="fl-spec">${esc(u.specialization || (u.role==='freelancer'?'Р¤СЂРёР»Р°РЅСЃРµСЂ':'Р—Р°РєР°Р·С‡РёРє'))}</div>
      <div class="fl-meta">
        <span class="chip">${esc(catName(u.specialization||''))}</span>
        <span>в… ${m.ratingAvg||'вЂ”'} (${m.reviewsCount})</span>
        <span>вњ“ ${ordersWord(m.ordersTotal)}: ${m.ordersDone}/${m.ordersTotal}</span>
      </div>
    </div>
    <div class="fl-price">РѕС‚ ${fmtMoney(u.orders_done ? 500 : 300)}</div>
  </a>`;
}
/* ---------- offer / admin ---------- */
export function viewOffer(taskId){
  const t = App.task(taskId);
  if (!t) return notFound('Р—Р°РґР°РЅРёРµ РЅРµ РЅР°Р№РґРµРЅРѕ');
  const me = App.me();
  const client = App.user(t.clientId);
  const own = me && me.id === t.clientId;
  const already = me ? App.state.proposals.find(p => p.projectId === t.id && p.freelancerId === me.id) : null;
  if (!me){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <h1>РџСЂРµРґР»РѕР¶РёС‚СЊ СѓСЃР»СѓРіСѓ</h1>
        <p class="muted">Р§С‚РѕР±С‹ РїСЂРµРґР»РѕР¶РёС‚СЊ СѓСЃР»СѓРіСѓ РїРѕ СЌС‚РѕРјСѓ Р·Р°РґР°РЅРёСЋ, РІРѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚ С„СЂРёР»Р°РЅСЃРµСЂР°.</p>
        <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
          <button class="btn-primary" id="offerLogin">Р’РѕР№С‚Рё</button>
          <button class="btn-ghost"   id="offerRegister">Р РµРіРёСЃС‚СЂР°С†РёСЏ</button>
          <a class="btn-ghost" href="/task/${t.id}" data-link>в†ђ Рљ Р·Р°РґР°РЅРёСЋ</a>
        </div>
      </div>
    </div>`;
  }
  if (own){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <h1>Р­С‚Рѕ РІР°С€Рµ Р·Р°РґР°РЅРёРµ</h1>
        <p class="muted">Р—Р°РєР°Р·С‡РёРє РЅРµ РјРѕР¶РµС‚ РѕСЃС‚Р°РІР»СЏС‚СЊ РїСЂРµРґР»РѕР¶РµРЅРёСЏ РїРѕ СЃРѕР±СЃС‚РІРµРЅРЅРѕРјСѓ РїСЂРѕРµРєС‚Сѓ.</p>
        <a class="btn-ghost" href="/task/${t.id}" data-link>в†ђ Рљ Р·Р°РґР°РЅРёСЋ</a>
      </div>
    </div>`;
  }
  if (me.role !== 'freelancer'){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <h1>РўРѕР»СЊРєРѕ РґР»СЏ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ</h1>
        <p class="muted">Р§С‚РѕР±С‹ РїСЂРµРґР»Р°РіР°С‚СЊ СѓСЃР»СѓРіРё, РїРµСЂРµРєР»СЋС‡РёС‚Рµ СЂРѕР»СЊ РЅР° В«Р¤СЂРёР»Р°РЅСЃРµСЂВ» РІ РїСЂРѕС„РёР»Рµ.</p>
        <a class="btn-ghost" href="/me" data-link>в†ђ Р’ Р»РёС‡РЅС‹Р№ РєР°Р±РёРЅРµС‚</a>
      </div>
    </div>`;
  }
  if (already){
    return `<div class="offer-shell">
      <div class="offer-card offer-empty">
        <div style="font-size:38px;margin-bottom:6px">вњ…</div>
        <h1>РџСЂРµРґР»РѕР¶РµРЅРёРµ СѓР¶Рµ РѕС‚РїСЂР°РІР»РµРЅРѕ</h1>
        <p class="muted">Р’С‹ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ РЅР° СЌС‚Рѕ Р·Р°РґР°РЅРёРµ ${fmtDateTime(already.createdAt)}.</p>
        <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap;justify-content:center">
          <a class="btn-primary" href="/task/${t.id}" data-link>Рљ Р·Р°РґР°РЅРёСЋ</a>
          <a class="btn-ghost"   href="/me?tab=responses" data-link>РњРѕРё РѕС‚РєР»РёРєРё</a>
        </div>
      </div>
    </div>`;
  }
  return `
  <div class="offer-shell">
    <a class="offer-back" href="/task/${t.id}" data-link>в†ђ РќР°Р·Р°Рґ Рє Р·Р°РґР°РЅРёСЋ</a>
    <section class="offer-card offer-project">
      <div class="offer-project-head">
        <span class="chip">${esc(catName(t.category))}</span>
        <span class="muted small">РћРїСѓР±Р»РёРєРѕРІР°РЅРѕ ${fmtDateTime(t.createdAt)}</span>
      </div>
      <h1 class="offer-project-title">${esc(t.title)}</h1>
      <div class="offer-project-grid">
        <div>
          <div class="muted small">РћРїРёСЃР°РЅРёРµ РїСЂРѕРµРєС‚Р°</div>
          <div class="offer-project-desc">${esc(t.description||'вЂ”')}</div>
        </div>
        <aside class="offer-project-meta">
          <div class="offer-budget">
            <div class="muted small">Р‘СЋРґР¶РµС‚ Р·Р°РєР°Р·С‡РёРєР°</div>
            <div class="offer-price">${fmtMoney(t.budget)}</div>
          </div>
          <div class="offer-client">
            ${aviHTML(client)}
            <div>
              <div style="font-weight:600">${esc(client?client.name:'вЂ”')}</div>
              <a class="small" href="/profile/${client?.id||''}" data-link>РїСЂРѕС„РёР»СЊ Р·Р°РєР°Р·С‡РёРєР°</a>
            </div>
          </div>
        </aside>
      </div>
    </section>
    <section class="offer-card offer-form-card">
      <header class="offer-form-head">
        <h2>РџСЂРµРґР»РѕР¶РёС‚Рµ СЃРІРѕСЋ СѓСЃР»СѓРіСѓ</h2>
        <p class="muted">Р Р°СЃСЃРєР°Р¶РёС‚Рµ, РєР°Рє РёРјРµРЅРЅРѕ СЂРµС€РёС‚Рµ Р·Р°РґР°С‡Сѓ. Р§РµРј РєРѕРЅРєСЂРµС‚РЅРµРµ, С‚РµРј РІС‹С€Рµ С€Р°РЅСЃ РїРѕР»СѓС‡РёС‚СЊ Р·Р°РєР°Р·.</p>
      </header>
      <form id="offerForm" class="offer-form" novalidate onsubmit="event.preventDefault(); return false;">
        <div class="offer-grid-2">
          <div class="offer-field">
            <label for="offTitle">Р—Р°РіРѕР»РѕРІРѕРє РїСЂРµРґР»РѕР¶РµРЅРёСЏ</label>
            <input id="offTitle" name="title" class="input" type="text" maxlength="70"
                   placeholder="РќР°РїСЂРёРјРµСЂ: РЎРґРµР»Р°СЋ Р»РµРЅРґРёРЅРі РїРѕРґ РєР»СЋС‡ Р·Р° 5 РґРЅРµР№" required>
            <div class="offer-row-meta">
              <div class="offer-err" id="offTitleErr"></div>
              <div class="offer-counter"><span id="offTitleCount">0</span> / 70</div>
            </div>
          </div>
          <div class="offer-field">
            <label for="offPrice">Р’Р°С€Р° С†РµРЅР°</label>
            <div class="offer-price-input">
              <input id="offPrice" name="price" class="input" type="number" min="0" step="100"
                     inputmode="numeric" placeholder="${Math.max(1000, t.budget||10000)}" required>
              <span class="offer-currency">в‚Ѕ</span>
            </div>
            <div class="offer-row-meta">
              <div class="offer-err" id="offPriceErr"></div>
              <div class="offer-counter" id="offPriceHint"></div>
            </div>
          </div>
        </div>
        <div class="offer-field">
          <label for="offDeadline">РЎСЂРѕРє РІС‹РїРѕР»РЅРµРЅРёСЏ</label>
          <select id="offDeadline" name="deadline" class="input" required>
            <option value="">вЂ” РІС‹Р±РµСЂРёС‚Рµ СЃСЂРѕРє вЂ”</option>
            ${DEADLINE_OPTIONS.map(o => `<option value="${esc(o.val)}">${esc(o.label)}</option>`).join('')}
          </select>
          <div class="offer-err" id="offDeadlineErr"></div>
        </div>
        <div class="offer-field">
          <label for="offDescription">РћРїРёСЃР°РЅРёРµ РїСЂРµРґР»РѕР¶РµРЅРёСЏ</label>
          <div id="offDescription"
               class="offer-rte"
               contenteditable="true"
               spellcheck="true"
               data-placeholder="Р§С‚Рѕ РІС‹ СЃРґРµР»Р°РµС‚Рµ, РєР°Рє, РІ РєР°РєРёРµ СЃСЂРѕРєРё. РњРѕР¶РЅРѕ РїРµСЂРµС‡РёСЃР»РёС‚СЊ СЌС‚Р°РїС‹ СЂР°Р±РѕС‚С‹ СЃРїРёСЃРєРѕРј."
               role="textbox"
               aria-multiline="true"><div><br></div></div>
          <div class="offer-row-meta">
            <div class="offer-err" id="offDescErr"></div>
            <div class="offer-counter">
              <span id="offDescCount">0</span> РёР· 2000 СЃРёРјРІРѕР»РѕРІ <span class="muted">(РјРёРЅРёРјСѓРј 50)</span>
            </div>
          </div>
        </div>
        <div class="offer-field">
          <label>Р’РёРґРµРѕ-РІРёР·РёС‚РєР° (РЅРµРѕР±СЏР·Р°С‚РµР»СЊРЅРѕ, РґРѕ 50 РњР‘)</label>
          <div class="offer-video">
            <input id="offVideo" name="video" type="file"
                   accept="video/mp4,video/webm,video/quicktime,video/*" hidden>
            <button type="button" class="offer-video-btn" id="offVideoPick">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M4 5h12a2 2 0 0 1 2 2v3.5l4-2.5v12l-4-2.5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v10h12V7H4z"/>
              </svg>
              <span>Р—Р°РіСЂСѓР·РёС‚СЊ РІРёРґРµРѕ-РІРёР·РёС‚РєСѓ</span>
              <span class="muted small">MP4 / WebM, РґРѕ 50 РњР‘</span>
            </button>
            <div class="offer-video-preview" id="offVideoPreview" hidden>
              <video id="offVideoEl" controls preload="metadata"></video>
              <div class="offer-video-meta">
                <div>
                  <div id="offVideoName" style="font-weight:600;word-break:break-word"></div>
                  <div class="muted small" id="offVideoSize"></div>
                </div>
                <button type="button" class="btn-outline btn-sm" id="offVideoRemove">РЈР±СЂР°С‚СЊ</button>
              </div>
            </div>
            <div class="offer-err" id="offVideoErr"></div>
          </div>
        </div>
        <div class="offer-progress" id="offProgress" hidden>
          <div class="offer-progress-head">
            <span id="offProgressLabel">Р—Р°РіСЂСѓР·РєР° РІРёРґРµРѕвЂ¦</span>
            <span id="offProgressPct">0%</span>
          </div>
          <div class="offer-progress-bar"><div class="offer-progress-fill" id="offProgressFill"></div></div>
        </div>
        <div class="offer-actions">
          <a class="btn-ghost" href="/task/${t.id}" data-link>РћС‚РјРµРЅР°</a>
          <button id="offSubmit" class="btn-primary btn-lg" type="submit" disabled>
            <span class="offer-submit-label">РћС‚РїСЂР°РІРёС‚СЊ РїСЂРµРґР»РѕР¶РµРЅРёРµ</span>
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
  var responses = App.state.responses.filter(function(r){ return r.taskId === t.id; }).length;
  var bookmarked = App.me() ? App.isBookmarked('job', t.id) : false;
  return '<article class="list-card" data-task="'+t.id+'">'+
    aviHTML(u)+
    '<div class="body">'+
      '<h3 class="title" data-go="/task/'+t.id+'">'+esc(t.title)+'</h3>'+
      '<p class="desc">'+esc(t.description)+'</p>'+
      '<div class="meta">'+
        '<span class="chip">'+esc(catName(t.category))+'</span>'+
        '<span>Р—Р°РєР°Р·С‡РёРє: <b>'+esc(u?u.name:'вЂ”')+'</b></span>'+
        '<span>РћС‚РєР»РёРєРѕРІ: <b>'+responses+'</b></span>'+
        '<span>'+fmtDate(t.createdAt)+'</span>'+
      '</div>'+
    '</div>'+
    '<div class="right">'+
      '<div class="price">'+fmtMoney(t.budget)+'</div>'+
      (ownTask
        ? '<button class="btn-own-task btn-sm" disabled aria-disabled="true" title="Р­С‚Рѕ РІР°С€Рµ Р·Р°РґР°РЅРёРµ">Р’Р°С€Рµ Р·Р°РґР°РЅРёРµ</button>'
        : alreadyResponded
          ? '<button class="btn-outline btn-sm" disabled>Р’С‹ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ</button>'
          : '<button class="btn-primary btn-sm" data-respond="'+t.id+'">РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ</button>')+
      '<button class="btn-bookmark '+(bookmarked?'on':'')+'" data-bookmark="job|'+t.id+'" title="'+(bookmarked?'Р’ РёР·Р±СЂР°РЅРЅРѕРј':'Р’ РёР·Р±СЂР°РЅРЅРѕРµ')+'">'+(bookmarked?'в…':'в†')+'</button>'+
    '</div>'+
  '</article>';
}

function myTaskCard(t){
  var responses = App.state.responses.filter(function(r){ return r.taskId === t.id; }).length;
  var proposals = App.proposalsForProject ? App.proposalsForProject(t.id).length : 0;
  return '<article class="list-card" data-task="'+t.id+'">'+
    '<div class="body">'+
      '<h3 class="title" data-go="/task/'+t.id+'">'+esc(t.title)+'</h3>'+
      '<p class="desc">'+esc(t.description)+'</p>'+
      '<div class="meta">'+
        '<span class="chip">'+esc(catName(t.category))+'</span>'+
        '<span>РћС‚РєР»РёРєРѕРІ: <b>'+responses+'</b></span>'+
        (proposals ? '<span>РџСЂРµРґР»РѕР¶РµРЅРёР№ СѓСЃР»СѓРі: <b>'+proposals+'</b></span>' : '')+
        '<span>'+fmtDate(t.createdAt)+'</span>'+
      '</div>'+
    '</div>'+
    '<div class="right">'+
      '<div class="price">'+fmtMoney(t.budget)+'</div>'+
      '<div class="row" style="gap:6px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap">'+
        '<a class="btn-outline btn-sm" href="/task/'+t.id+'" data-link>РћС‚РєСЂС‹С‚СЊ</a>'+
        '<button class="btn-outline btn-sm" data-delete-task="'+t.id+'">РЈРґР°Р»РёС‚СЊ</button>'+
      '</div>'+
    '</div>'+
  '</article>';
}
function serviceCard(s){
  if (!s) return '';
  var f = App.user(s?.freelancerId);
  if (s?.freelancerId && !f && !App.state._loadedProfileIds?.[s?.freelancerId]) {
    App.ensureProfileById(s?.freelancerId);
  }
  var m = f && f?.id ? App.metrics(f?.id) : { ratingAvg: 0, reviewsCount: 0 };
  var bookmarked = App.me() ? App.isBookmarked('service', s?.id) : false;
  var titleStr = String(s?.title || 'РЈСЃР»СѓРіР° Р±РµР· РЅР°Р·РІР°РЅРёСЏ');
  return '<a class="svc-card c-'+(s?.category || 'other')+'" data-go="/service/'+(s?.id || '')+'">'+
    '<div class="svc-cover">'+esc(titleStr.length>40?titleStr.slice(0,40)+'вЂ¦':titleStr)+'</div>'+
    '<div class="svc-body">'+
      '<div class="svc-title">'+esc(titleStr)+
        '<button class="btn-bookmark-svc '+(bookmarked?'on':'')+'" data-bookmark="service|'+(s?.id || '')+'" title="'+(bookmarked?'Р’ РёР·Р±СЂР°РЅРЅРѕРј':'Р’ РёР·Р±СЂР°РЅРЅРѕРµ')+'">'+(bookmarked?'в…':'в†')+'</button>'+
      '</div>'+
      '<div class="row" style="gap:8px">'+aviHTML(f)+
        '<div style="font-size:12px">'+
          '<div style="font-weight:600;color:#1f2937">'+esc(f ? f?.name : 'Р¤СЂРёР»Р°РЅСЃРµСЂ')+'</div>'+
          '<div class="muted">в… '+(m.ratingAvg||'вЂ”')+' В· '+m.reviewsCount+' '+reviewsWord(m.reviewsCount)+'</div>'+
        '</div>'+
      '</div>'+
      '<div class="svc-meta">'+
        '<span class="chip">'+esc(catName(s?.category))+'</span>'+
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
    '<div style="flex:1"><div class="between"><a href="/profile/'+(f?.id || p?.freelancerId || '')+'" data-link><b>'+esc(f ? f?.name : 'Р¤СЂРёР»Р°РЅСЃРµСЂ')+'</b></a><span class="muted small">'+fmtDateTime(p?.createdAt)+'</span></div>'+
    '<div style="margin-top:4px">'+esc(p?.coverLetter||p?.description||'')+'</div>'+
    '<div class="row" style="gap:14px;margin-top:6px;color:#374151"><span><b>'+fmtMoney(p?.amount||p?.price)+'</b></span></div></div>'+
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
    created:'РћР¶РёРґР°РµС‚ РѕРїР»Р°С‚С‹', paid_escrow:'РћРїР»Р°С‡РµРЅРѕ (СЌСЃРєСЂРѕСѓ)',
    in_progress:'Р’ СЂР°Р±РѕС‚Рµ', under_review:'РќР° РїСЂРѕРІРµСЂРєРµ',
    completed:'Р—Р°РІРµСЂС€С‘РЅ', cancelled:'РћС‚РјРµРЅС‘РЅ', disputed:'РЎРїРѕСЂ',
  };
  var statusColor = {
    created:'#fef3c7,#92400e', paid_escrow:'#d1fae5,#065f46',
    in_progress:'#e5e7eb,#374151', under_review:'#f3e8ff,#6b21a8',
    completed:'#d1fae5,#065f46', cancelled:'#fee2e2,#991b1c',
    disputed:'#fef3c7,#b45309',
  };
  var sc = (statusColor[o.status]||'#e6e9ee,#1f2937').split(',');
  return '<div class="list-card" style="margin-bottom:10px">'+
    aviHTML(other)+
    '<div class="body"><div class="title">'+esc(o.title)+'</div>'+
    '<div class="meta"><span class="card-badge" style="background:'+sc[0]+';color:'+sc[1]+'">'+(statusLabels[o.status]||o.status)+'</span>'+
    '<span>'+(isFree?'Р—Р°РєР°Р·С‡РёРє':'РСЃРїРѕР»РЅРёС‚РµР»СЊ')+': <b>'+esc(other?other.name:'вЂ”')+'</b></span>'+
    '<span>'+fmtDateTime(o.createdAt)+'</span></div></div>'+
    '<div class="right"><div class="price">'+fmtMoney(o.amount||o.total||o.price)+'</div></div></div>';
}

function userCardSmall(user){
  if (!user) return '<div class="muted">РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ СѓРґР°Р»С‘РЅ</div>';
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
    (cover ? '<img src="'+esc(cover)+'" alt="'+esc(p.title)+'" loading="lazy" decoding="async">' : '<div style="height:180px;background:#e6e9ee;display:flex;align-items:center;justify-content:center;color:#9aa0a6">РќРµС‚ РёР·РѕР±СЂР°Р¶РµРЅРёСЏ</div>')+
    (imgs.length > 1 ? '<span class="p-count">рџ“· '+imgs.length+'</span>' : '')+
    '</div>'+
    '<div class="p-info"><div class="p-title">'+esc(p.title)+'</div>'+
    (p.projectUrl ? '<a href="'+esc(p.projectUrl)+'" target="_blank" rel="noopener" style="font-size:13px;color:var(--green);margin:4px 0;display:inline-block">рџ”— РћС‚РєСЂС‹С‚СЊ РїСЂРѕРµРєС‚</a>' : '')+
    '<div class="p-desc">'+esc(p.description||'')+'</div></div></div>';
}
function reviewCard(r){
  var c = App.user(r.reviewerId);
  return '<div class="review"><div class="top">'+aviHTML(c)+
    '<div><div class="name">'+esc(c?c.name:'вЂ”')+'</div><div class="muted small">'+fmtDateTime(r.createdAt)+'</div></div>'+
    '<div class="spacer"></div><div class="stars">'+stars(r.rating)+'</div></div>'+
    '<div class="text">'+esc(r.text)+'</div></div>';
}
export function statusLabel(s){
  return ({ new:'РќРѕРІС‹Р№', in_progress:'Р’ СЂР°Р±РѕС‚Рµ', done:'Р’С‹РїРѕР»РЅРµРЅ', cancelled:'РћС‚РјРµРЅС‘РЅ' })[s] || s;
}

/* ---------- admin ---------- */
export function viewAdmin(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  var totalUsers = App.state.users.length;
  var freelancers = App.state.users.filter(function(u){ return u.role === 'freelancer'; }).length;
  var totalOrders = App.state.orders.length;
  var completedOrders = App.state.orders.filter(function(o){ return o.status === 'completed'; }).length;
  var totalRevenue = App.state.orders.filter(function(o){ return o.status === 'completed'; }).reduce(function(s,o){ return s+(o.price||0); },0);
  var withdrawalsCount = App.state.withdrawals ? App.state.withdrawals.length : 0;
  var pendingJobs = App.state.tasks.filter(function(t){ return t.moderationStatus === 'pending'; }).length;
  var pendingServices = App.state.services.filter(function(s){ return s.moderationStatus === 'pending'; }).length;
  var pendingComplaints = App.state.complaints ? App.state.complaints.filter(function(c){ return c.status === 'pending'; }).length : 'вЂ”';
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
    '<div class="page-title"><h1>РђРґРјРёРЅ-РїР°РЅРµР»СЊ</h1></div>'+

    '<div class="admin-section-title">РЎС‚Р°С‚РёСЃС‚РёРєР° РїР»Р°С‚С„РѕСЂРјС‹</div>'+
    '<div class="admin-grid admin-grid-4">'+
      card('РџРѕР»СЊР·РѕРІР°С‚РµР»РµР№', totalUsers, 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z', '#admin-users')+
      card('Р¤СЂРёР»Р°РЅСЃРµСЂРѕРІ', freelancers, 'M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM5.25 15.75a6 6 0 0112 0M15 12a3 3 0 11-6 0 3 3 0 016 0z')+
      card('Р—Р°РєР°Р·РѕРІ РІСЃРµРіРѕ', totalOrders, 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01')+
      card('Р’С‹РїРѕР»РЅРµРЅРѕ', completedOrders, 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z')+
    '</div>'+

    '<div class="admin-section-title">Р¤РёРЅР°РЅСЃС‹</div>'+
    '<div class="admin-grid admin-grid-2">'+
      card('Р’С‹СЂСѓС‡РєР°', fmtMoney(totalRevenue), 'M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z')+
      card('Р’С‹РІРѕРґС‹ СЃСЂРµРґСЃС‚РІ', withdrawalsCount, 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2zm12 5l-4 4m0 0l-4-4m4 4V9', '#admin-withdrawals')+
    '</div>'+

    '<div class="admin-section-title">Р”РµР№СЃС‚РІРёСЏ</div>'+
    '<div style="margin-bottom:20px"><button class="btn-primary btn-sm" id="adminCreateOrderBtn">+ РЎРѕР·РґР°С‚СЊ Р·Р°РєР°Р· РѕС‚ РєР»РёРµРЅС‚Р°</button></div>'+

    '<div class="admin-section-title">РњРѕРґРµСЂР°С†РёСЏ Рё Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ</div>'+
    '<div class="admin-grid admin-grid-4">'+
      card('Р—Р°РґР°РЅРёСЏ РЅР° РјРѕРґРµСЂР°С†РёРё', pendingJobs, 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z', '#admin-jobs')+
      card('РЈСЃР»СѓРіРё РЅР° РјРѕРґРµСЂР°С†РёРё', pendingServices, 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z', '#admin-services')+
      card('Р–Р°Р»РѕР±С‹', pendingComplaints, 'M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z', '#admin-complaints')+
      card('РЎРїРѕСЂС‹', openDisputes, 'M8.25 9.75h4.5a4.5 4.5 0 010 9h-4.5m2.25-15.75v15m0-15a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z', '#admin-disputes')+
    '</div>'+

  '</div>';
}
export function viewAdminJobs(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  var items = App.state.tasks.filter(function(t){ var s = t.moderationStatus || t.moderation_status; return s === 'pending'; }).sort(function(a,b){ return (b.createdAt||0) - (a.createdAt||0); });
  console.log('[viewAdminJobs] filtered items:', items.length, items);
  return '<div class="container"><div class="page-title"><h1>РњРѕРґРµСЂР°С†РёСЏ Р·Р°РґР°РЅРёР№</h1><a class="btn-ghost" href="/admin" data-link>в†ђ РќР°Р·Р°Рґ</a></div>'+
    (items.length ? items.map(function(t){
      var u = App.user(t.clientId);
      return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
        '<div style="flex:1"><div style="font-weight:600">'+esc(t.title)+'</div>'+
        '<div class="small muted">'+esc(u?u.name:'вЂ”')+' В· '+fmtDateTime(t.createdAt)+'</div>'+
        '<div class="row" style="gap:8px;margin-top:4px"><span class="chip">'+esc(catName(t.category))+'</span>'+
        '<span class="chip" style="background:'+(t.moderationStatus==='pending'?'#fef3c7':t.moderationStatus==='approved'?'#d1fae5':'#fee2e2')+'">'+
        (t.moderationStatus==='pending'?'РќР° РїСЂРѕРІРµСЂРєРµ':t.moderationStatus==='approved'?'РћРґРѕР±СЂРµРЅРѕ':'РћС‚РєР»РѕРЅРµРЅРѕ')+'</span></div></div>'+
        '<div class="row" style="gap:6px;flex-wrap:wrap">'+
        (t.moderationStatus !== 'approved' ? '<button class="btn-primary btn-sm" data-moderate-job="'+t.id+'|approved">РћРґРѕР±СЂРёС‚СЊ</button>' : '')+
        (t.moderationStatus !== 'rejected' ? '<button class="btn-outline btn-sm" data-moderate-job="'+t.id+'|rejected">РћС‚РєР»РѕРЅРёС‚СЊ</button>' : '')+
        '<a class="btn-ghost btn-sm" href="/task/'+t.id+'" data-link>РћС‚РєСЂС‹С‚СЊ</a></div></div></div>';
    }).join('') : emptyState('РќРµС‚ Р·Р°РґР°РЅРёР№'))+'</div>';
}

function openAdminCreateOrderModal(){
  var users = (App.state.users||[]).filter(function(u){ return u.role === 'client' || u.role === 'freelancer'; });
  if (!users.length){ toast('РќРµС‚ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РґР»СЏ РІС‹Р±РѕСЂР°','error'); return; }
  openModal('<button class="close" data-close>&times;</button><h2>РЎРѕР·РґР°С‚СЊ Р·Р°РєР°Р· РѕС‚ РєР»РёРµРЅС‚Р°</h2>'+
    '<p class="sub">РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ СЃРѕР·РґР°С‘С‚ Р·Р°РґР°РЅРёРµ РѕС‚ РёРјРµРЅРё РІС‹Р±СЂР°РЅРЅРѕРіРѕ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ.</p>'+
    '<form id="adminCreateOrderForm" onsubmit="event.preventDefault(); return false;">'+
    '<div class="form-row"><label>РљР»РёРµРЅС‚</label><select class="select" name="clientId" required>'+
    users.map(function(u){ return '<option value="'+u.id+'">'+esc(u.name)+(u.email?' ('+esc(u.email)+')':'')+'</option>'; }).join('')+
    '</select></div>'+
    '<div class="form-row"><label>РќР°Р·РІР°РЅРёРµ</label><input class="input" name="title" required maxlength="120" placeholder="РќР°РїСЂРёРјРµСЂ, Р»РµРЅРґРёРЅРі РґР»СЏ РѕРЅР»Р°Р№РЅ-РєСѓСЂСЃР°"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>РћРїРёСЃР°РЅРёРµ</label><textarea class="textarea" name="description" required minlength="20" placeholder="РћРїРёС€РёС‚Рµ Р·Р°РґР°С‡Сѓ: С‡С‚Рѕ РЅСѓР¶РЅРѕ СЃРґРµР»Р°С‚СЊ, СЃСЃС‹Р»РєРё, РґРµРґР»Р°Р№РЅ..."></textarea><div class="err" data-err="description"></div></div>'+
    '<div class="row-2"><div class="form-row"><label>РљР°С‚РµРіРѕСЂРёСЏ</label><select class="select" name="category" required>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+
    '</select></div><div class="form-row"><label>Р‘СЋРґР¶РµС‚, в‚Ѕ</label><input class="input" name="budget" type="number" min="100" required placeholder="РЅР°РїСЂРёРјРµСЂ, 15000"><div class="err" data-err="budget"></div></div></div>'+
    '<label class="modal-checkbox-label"><input type="checkbox" name="autoApprove" value="1"> РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ СЃСЂР°Р·Сѓ (РјРёРЅСѓСЏ РјРѕРґРµСЂР°С†РёСЋ)</label>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">РЎРѕР·РґР°С‚СЊ Р·Р°РєР°Р·</button></form>');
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
      title: { required:true, label:'РќР°Р·РІР°РЅРёРµ', minLen:5 },
      description: { required:true, label:'РћРїРёСЃР°РЅРёРµ', minLen:20 },
      budget: { required:true, label:'Р‘СЋРґР¶РµС‚', fieldType:'money', minVal:100 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'РЎРѕР·РґР°С‘РјвЂ¦';
    try { await App.adminCreateTask(data); }
    catch(err){ btn.disabled = false; btn.textContent = oldText; toast('РћС€РёР±РєР°: '+(err.message||err),'error'); return; }
    closeModal(); toast('Р—Р°РєР°Р· СЃРѕР·РґР°РЅ','success'); navigate('/admin'); render();
  });
}

export function viewAdminServices(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  var items = App.state.services.filter(function(s){ var m = s.moderationStatus || s.moderation_status; return m === 'pending'; }).sort(function(a,b){ return (b.createdAt||0) - (a.createdAt||0); });
  console.log('[viewAdminServices] filtered items:', items.length, items);
  return '<div class="container"><div class="page-title"><h1>РњРѕРґРµСЂР°С†РёСЏ СѓСЃР»СѓРі</h1><a class="btn-ghost" href="/admin" data-link>в†ђ РќР°Р·Р°Рґ</a></div>'+
    (items.length ? items.map(function(s){
      var f = App.user(s.freelancerId);
      return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
        '<div style="flex:1"><div style="font-weight:600">'+esc(s.title)+'</div>'+
        '<div class="small muted">'+esc(f?f.name:'вЂ”')+' В· '+fmtDateTime(s.createdAt)+'</div>'+
        '<div class="row" style="gap:8px;margin-top:4px"><span class="chip">'+esc(catName(s.category))+'</span>'+
        '<span class="chip" style="background:'+(s.moderationStatus==='pending'?'#fef3c7':s.moderationStatus==='approved'?'#d1fae5':'#fee2e2')+'">'+
        (s.moderationStatus==='pending'?'РќР° РїСЂРѕРІРµСЂРєРµ':s.moderationStatus==='approved'?'РћРґРѕР±СЂРµРЅРѕ':'РћС‚РєР»РѕРЅРµРЅРѕ')+'</span></div></div>'+
        '<div class="row" style="gap:6px;flex-wrap:wrap">'+
        (s.moderationStatus !== 'approved' ? '<button class="btn-primary btn-sm" data-moderate-service="'+s.id+'|approved">РћРґРѕР±СЂРёС‚СЊ</button>' : '')+
        (s.moderationStatus !== 'rejected' ? '<button class="btn-outline btn-sm" data-moderate-service="'+s.id+'|rejected">РћС‚РєР»РѕРЅРёС‚СЊ</button>' : '')+
        '<a class="btn-ghost btn-sm" href="/service/'+s.id+'" data-link>РћС‚РєСЂС‹С‚СЊ</a></div></div></div>';
    }).join('') : emptyState('РќРµС‚ СѓСЃР»СѓРі'))+'</div>';
}
export function viewAdminUsers(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  var me = App.me();
  var html = '<div class="container"><div class="page-title"><h1>РџРѕР»СЊР·РѕРІР°С‚РµР»Рё</h1><a class="btn-ghost" href="/admin" data-link>в†ђ РќР°Р·Р°Рґ</a></div>'+
    '<div id="adminUsersWrap" class="admin-table-wrapper"><table class="admin-table">'+
    '<thead><tr><th>РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ</th><th>Р РѕР»СЊ</th><th>РЎС‚Р°С‚СѓСЃ</th><th>Р‘Р°Р»Р°РЅСЃ</th><th>Р”РµР№СЃС‚РІРёСЏ</th></tr></thead>'+
    '<tbody id="adminUsersBody"><tr><td colspan="5" style="text-align:center;padding:40px;color:#6b7280">Р—Р°РіСЂСѓР·РєР°вЂ¦</td></tr></tbody></table></div></div>';
  App.getAdminProfiles().then(function(users){
    var tbody = document.getElementById('adminUsersBody');
    if (!tbody) return;
    tbody.innerHTML = users.map(function(u){
      var roleLabel = u.role === 'freelancer' ? 'Р¤СЂРёР»Р°РЅСЃРµСЂ' : u.role === 'client' ? 'Р—Р°РєР°Р·С‡РёРє' : u.role || 'вЂ”';
      if (u.isAdmin) roleLabel += ' (Р°РґРјРёРЅ)';
      var isBlocked = !!u.banned;
      var dotColor = isBlocked ? '#ef4444' : '#22c55e';
      var statusText = isBlocked ? 'Р—Р°Р±Р»РѕРєРёСЂРѕРІР°РЅ' : 'РђРєС‚РёРІРµРЅ';
      var roleDot = u.isAdmin ? '#a855f7' : u.role === 'freelancer' ? '#60a5fa' : '#34d399';
      var isSelf = u.id === me?.id;
      return '<tr>'+
        '<td class="admin-user-cell" data-label="РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ"><a href="/profile/'+u.id+'" data-link class="admin-user-name">'+esc(u.name||'Р‘РµР· РёРјРµРЅРё')+'</a><div class="admin-user-email">'+esc(u.email||'')+'</div></td>'+
        '<td data-label="Р РѕР»СЊ"><span class="admin-dot" style="background:'+roleDot+'"></span> '+roleLabel+'</td>'+
        '<td data-label="РЎС‚Р°С‚СѓСЃ"><span class="admin-dot" style="background:'+dotColor+'"></span> '+statusText+'</td>'+
        '<td class="admin-balance-cell" data-label="Р‘Р°Р»Р°РЅСЃ">'+fmtMoney(u.balance||0)+'</td>'+
        '<td data-label="Р”РµР№СЃС‚РІРёСЏ">'+
        (isSelf ? '<span class="admin-self-label">вЂ”</span>' : '<div class="admin-actions-row">'+
          '<button class="admin-action-btn" data-'+(isBlocked?'unban':'ban')+'="'+u.id+'"><span class="button-content"><span class="title">Р‘Р»РѕРє</span><span class="subtitle">РЎС‚Р°С‚СѓСЃ</span></span><span class="icon"><span class="action-led"></span></span></button>'+
          '<button class="admin-action-btn" data-setrole="'+u.id+'|'+(u.role==='freelancer'?'client':'freelancer')+'"><span class="button-content"><span class="title">Р РѕР»СЊ</span><span class="subtitle">РЎРјРµРЅРёС‚СЊ</span></span><span class="icon">+</span></button>'+
          '<button class="admin-action-btn" data-'+(u.isAdmin?'removeadmin':'makeadmin')+'="'+u.id+'"><span class="button-content"><span class="title">РђРґРјРёРЅ</span><span class="subtitle">'+(u.isAdmin?'РЎРЅСЏС‚СЊ':'РќР°Р·РЅР°С‡РёС‚СЊ')+'</span></span><span class="icon">в…</span></button>'+
          '<button class="admin-action-btn" data-resetbalance="'+u.id+'"><span class="button-content"><span class="title">РћР±РЅСѓР»РёС‚СЊ</span><span class="subtitle">Р‘Р°Р»Р°РЅСЃ</span></span><span class="icon">в†є</span></button>'+
        '</div>')+
        '</td></tr>';
    }).join('');
  }).catch(function(e){ console.warn('getAdminProfiles error:', e); });
  return html;
}
export function viewAdminComplaints(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  return '<div class="container"><div class="page-title"><h1>Р–Р°Р»РѕР±С‹</h1><a class="btn-ghost" href="/admin" data-link>в†ђ РќР°Р·Р°Рґ</a></div>'+
    '<div id="adminComplaintsList"><div class="card" style="text-align:center;padding:30px">Р—Р°РіСЂСѓР·РєР°вЂ¦</div></div></div>';
}
export function viewAdminDisputes(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  var disputes = App.state.disputes || [];
  return '<div class="container"><div class="page-title"><h1>вљ  РђСЂР±РёС‚СЂР°Р¶ СЃРїРѕСЂРѕРІ</h1><a class="btn-ghost" href="/admin" data-link>в†ђ РќР°Р·Р°Рґ</a></div>'+
    '<div id="adminDisputesList">'+
    (disputes.length ? disputes.map(function(d){
      var o = App.order(d.orderId);
      if (!o) return '';
      var client = App.user(o.clientId);
      var freelancer = App.user(o.freelancerId);
      var opener = App.user(d.openedBy);
      var isOpen = d.status === 'open';
      return '<div class="card flat" style="margin-bottom:12px;padding:16px;border-left:4px solid '+(isOpen?'#b45309':'#1DBF73')+'">'+
        '<div class="between" style="gap:12px;flex-wrap:wrap"><div style="flex:1">'+
        '<div style="font-weight:600">'+esc(o.title)+'</div>'+
        '<div class="small muted">Р—Р°РєР°Р·С‡РёРє: '+esc(client?client.name:'вЂ”')+' В· РСЃРїРѕР»РЅРёС‚РµР»СЊ: '+esc(freelancer?freelancer.name:'вЂ”')+'</div>'+
        '<div class="small muted">РЎСѓРјРјР° Р·Р°РєР°Р·Р°: '+fmtMoney(o.price)+' В· Р­СЃРєСЂРѕСѓ: '+fmtMoney(o.escrowAmount||o.price)+'</div>'+
        '<div class="small muted">РЎРїРѕСЂ РѕС‚РєСЂС‹Р»: '+esc(opener?opener.name:'вЂ”')+' В· '+fmtDateTime(d.createdAt)+'</div>'+
        '<div style="margin:6px 0;padding:8px;background:#fef3c7;border-radius:6px;font-size:13px;color:#92400e"><strong>РџСЂРёС‡РёРЅР° СЃРїРѕСЂР°:</strong> '+esc(d.reason||'РќРµ СѓРєР°Р·Р°РЅР°')+'</div>'+
        (d.adminDecision ? '<div style="margin:4px 0;padding:6px 8px;background:#d1fae5;border-radius:6px;font-size:12px;color:#065f46"><strong>Р РµС€РµРЅРёРµ:</strong> '+esc(d.adminDecision)+'</div>' : '')+
        (isOpen ? '' : '<div style="margin-top:4px"><span class="chip" style="background:#d1fae5;color:#065f46">Р Р°Р·СЂРµС€С‘РЅ '+fmtDateTime(d.resolvedAt)+'</span></div>')+
        '</div>'+
        (isOpen ? '<div class="row" style="gap:8px;flex-wrap:wrap;flex-direction:column;min-width:200px">'+
          '<div class="small" style="font-weight:600;margin-bottom:4px">Р Р°СЃРїСЂРµРґРµР»РµРЅРёРµ СЌСЃРєСЂРѕСѓ:</div>'+
          '<div class="form-row" style="margin:0"><label class="small">Р—Р°РєР°Р·С‡РёРєСѓ</label><input class="input" type="number" id="cs_'+d.id+'" value="'+o.price+'" min="0" max="'+o.price+'" style="width:100%"></div>'+
          '<div class="form-row" style="margin:0"><label class="small">РСЃРїРѕР»РЅРёС‚РµР»СЋ</label><input class="input" type="number" id="fs_'+d.id+'" value="0" min="0" max="'+o.price+'" style="width:100%"></div>'+
          '<button class="btn-primary btn-sm" data-resolve-dispute="'+d.id+'" style="margin-top:6px;background:#b45309">вљ– Р Р°Р·СЂРµС€РёС‚СЊ СЃРїРѕСЂ</button>'+
          '</div>' : '')+
        '</div></div>';
    }).join('') : emptyState('РќРµС‚ СЃРїРѕСЂРѕРІ'))+
    '</div></div>';
}
export function viewAdminWithdrawals(){
  if (!App.isAdmin()) return notFound('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ');
  return '<div class="container"><div class="page-title"><h1>Р—Р°РїСЂРѕСЃС‹ РЅР° РІС‹РІРѕРґ СЃСЂРµРґСЃС‚РІ</h1><a class="btn-ghost" href="/admin" data-link>в†ђ РќР°Р·Р°Рґ</a></div>'+
    '<div id="adminWithdrawalsList"><div class="card" style="text-align:center;padding:30px">Р—Р°РіСЂСѓР·РєР°вЂ¦</div></div></div>';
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
    if (!tVal) tMsg = 'Р’РІРµРґРёС‚Рµ Р·Р°РіРѕР»РѕРІРѕРє';
    else if (tVal.length > 70) tMsg = 'РќРµ Р±РѕР»РµРµ 70 СЃРёРјРІРѕР»РѕРІ';
    titleErr.textContent = touched.title ? tMsg : '';
    titleEl.classList.toggle('is-invalid', touched.title && !!tMsg);
    if (tMsg) ok = false;
    var priceVal = Number(priceEl.value);
    var pMsg = '';
    if (!priceEl.value || isNaN(priceVal) || priceVal <= 0) pMsg = 'РЈРєР°Р¶РёС‚Рµ С†РµРЅСѓ';
    else if (priceVal > 10000000) pMsg = 'РЎР»РёС€РєРѕРј Р±РѕР»СЊС€Р°СЏ СЃСѓРјРјР°';
    priceErr.textContent = touched.price ? pMsg : '';
    priceEl.classList.toggle('is-invalid', touched.price && !!pMsg);
    if (pMsg) ok = false;
    priceHint.textContent = (!isNaN(priceVal) && priceVal > 0) ? priceVal.toLocaleString('ru-RU') + ' в‚Ѕ' : '';
    var dMsg = !deadlineEl.value ? 'Р’С‹Р±РµСЂРёС‚Рµ СЃСЂРѕРє' : '';
    deadlineErr.textContent = touched.deadline ? dMsg : '';
    deadlineEl.classList.toggle('is-invalid', touched.deadline && !!dMsg);
    if (dMsg) ok = false;
    var len = pureLen();
    descCount.textContent = len;
    var descMsg = '';
    if (len === 0) descMsg = 'РћРїРёС€РёС‚Рµ РІР°С€Рµ РїСЂРµРґР»РѕР¶РµРЅРёРµ';
    else if (len < 50) descMsg = 'Р•С‰С‘ '+(50-len)+' '+plural(50-len,['СЃРёРјРІРѕР»','СЃРёРјРІРѕР»Р°','СЃРёРјРІРѕР»РѕРІ'])+' РґРѕ РјРёРЅРёРјСѓРјР°';
    else if (len > 2000) descMsg = 'РџСЂРµРІС‹С€РµРЅРѕ РЅР° '+(len-2000);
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
      videoErr.textContent = 'Р­С‚Рѕ РЅРµ РІРёРґРµРѕ-С„Р°Р№Р»';
      videoInput.value = ''; chosenFile = null; videoPreview.hidden = true; return;
    }
    if (f.size > 50*1024*1024){
      videoErr.textContent = 'Р¤Р°Р№Р» СЃР»РёС€РєРѕРј Р±РѕР»СЊС€РѕР№ (РјР°РєСЃРёРјСѓРј 50 РњР‘)';
      videoInput.value = ''; chosenFile = null; videoPreview.hidden = true;
      toast('Р¤Р°Р№Р» СЃР»РёС€РєРѕРј Р±РѕР»СЊС€РѕР№','error');
      return;
    }
    chosenFile = f;
    var url = URL.createObjectURL(f);
    videoEl.src = url;
    videoName.textContent = f.name;
    videoSize.textContent = fmtBytes(f.size) + ' В· ' + (f.type || 'video');
    videoPreview.hidden = false;
    videoPick.classList.add('is-changed');
    videoPick.querySelector('span').textContent = 'Р—Р°РјРµРЅРёС‚СЊ РІРёРґРµРѕ';
  });
  videoRemove.addEventListener('click', function(){
    chosenFile = null;
    videoInput.value = '';
    try { URL.revokeObjectURL(videoEl.src); } catch(_){}
    videoEl.removeAttribute('src');
    videoPreview.hidden = true;
    videoErr.textContent = '';
    videoPick.classList.remove('is-changed');
    videoPick.querySelector('span').textContent = 'Р—Р°РіСЂСѓР·РёС‚СЊ РІРёРґРµРѕ-РІРёР·РёС‚РєСѓ';
  });
  form.addEventListener('submit', async function(e){
    e.preventDefault();
    markAllTouched();
    if (!validate()) return;
    if (submitBtn.disabled) return;
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    var wasLabel = submitBtn.querySelector('.offer-submit-label').textContent;
    submitBtn.querySelector('.offer-submit-label').textContent = chosenFile ? 'Р—Р°РіСЂСѓР¶Р°РµРј РІРёРґРµРѕвЂ¦' : 'РћС‚РїСЂР°РІР»СЏРµРјвЂ¦';
    var safeHtml = sanitiseRichText(descEl.innerHTML);
    try {
      if (chosenFile) setProgress(5, 'Р—Р°РіСЂСѓР·РєР° РІРёРґРµРѕвЂ¦');
      var res = await App.createProposal({
        projectId: taskId,
        freelancerId: me.id,
        title: titleEl.value.trim(),
        description: safeHtml,
        price: Number(priceEl.value),
        deadline: deadlineEl.value,
        file: chosenFile,
        onUploadProgress: function(pct){ setProgress(pct, pct < 100 ? (chosenFile ? 'Р—Р°РіСЂСѓР·РєР° РІРёРґРµРѕвЂ¦' : 'РЎРѕС…СЂР°РЅРµРЅРёРµвЂ¦') : 'Р“РѕС‚РѕРІРѕ'); },
      });
      if (!res.ok){
        hideProgress();
        submitBtn.querySelector('.offer-submit-label').textContent = wasLabel;
        submitBtn.classList.remove('is-loading');
        submitBtn.disabled = false;
        toast(res.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РїСЂР°РІРёС‚СЊ Р·Р°СЏРІРєСѓ', 'error');
        return;
      }
      setProgress(100, 'Р“РѕС‚РѕРІРѕ');
      toast('Р—Р°СЏРІРєР° СѓСЃРїРµС€РЅРѕ РѕС‚РїСЂР°РІР»РµРЅР°', 'success');
      setTimeout(function(){ navigate('/task/' + taskId); }, 600);
    } catch(err){
      hideProgress();
      submitBtn.querySelector('.offer-submit-label').textContent = wasLabel;
      submitBtn.classList.remove('is-loading');
      submitBtn.disabled = false;
      var msg = (err && err.message) || 'РЎРµС‚РµРІР°СЏ РѕС€РёР±РєР°. РџСЂРѕРІРµСЂСЊС‚Рµ СЃРѕРµРґРёРЅРµРЅРёРµ.';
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
      text.textContent = isOver ? 'вЏі РђРІС‚Рѕ-Р·Р°РєСЂС‹С‚РёРµ РІС‹РїРѕР»РЅСЏРµС‚СЃСЏвЂ¦' : formatCountdown(ms) + ' РґРѕ Р°РІС‚Рѕ-Р·Р°РєСЂС‹С‚РёСЏ';
    }
  });
}

/* ---------- form modals ---------- */
export function openTaskForm(){
  openModal('<button class="close" data-close>&times;</button><h2>РќРѕРІРѕРµ Р·Р°РґР°РЅРёРµ</h2>'+
    '<p class="sub">Р—Р°РїРѕР»РЅРёС‚Рµ РґРµС‚Р°Р»Рё вЂ” Р·Р°РґР°РЅРёРµ РїРѕСЏРІРёС‚СЃСЏ РІ РѕР±С‰РµРј СЃРїРёСЃРєРµ РјРіРЅРѕРІРµРЅРЅРѕ.</p>'+
    '<form id="taskForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РќР°Р·РІР°РЅРёРµ</label><input class="input" name="title" required maxlength="120" placeholder="РќР°РїСЂРёРјРµСЂ, Р»РµРЅРґРёРЅРі РґР»СЏ РѕРЅР»Р°Р№РЅ-РєСѓСЂСЃР°"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>РћРїРёСЃР°РЅРёРµ</label><textarea class="textarea" name="description" required minlength="20" placeholder="РћРїРёС€РёС‚Рµ Р·Р°РґР°С‡Сѓ: С‡С‚Рѕ РЅСѓР¶РЅРѕ СЃРґРµР»Р°С‚СЊ, СЃСЃС‹Р»РєРё, РґРµРґР»Р°Р№РЅ..."></textarea><div class="err" data-err="description"></div></div>'+
    '<div class="row-2"><div class="form-row"><label>РљР°С‚РµРіРѕСЂРёСЏ</label><select class="select" name="category" required>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+
    '</select></div><div class="form-row"><label>Р‘СЋРґР¶РµС‚, в‚Ѕ</label><input class="input" name="budget" type="number" min="100" required placeholder="РЅР°РїСЂРёРјРµСЂ, 15000"><div class="err" data-err="budget"></div></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#taskForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var data = { title: fd.get('title').toString().trim(), description: fd.get('description').toString().trim(), category: fd.get('category').toString(), budget: Number(fd.get('budget')) };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({
      title: { required:true, label:'РќР°Р·РІР°РЅРёРµ', minLen:5 },
      description: { required:true, label:'РћРїРёСЃР°РЅРёРµ', minLen:20 },
      budget: { required:true, label:'Р‘СЋРґР¶РµС‚', fieldType:'money', minVal:100 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'РџСѓР±Р»РёРєСѓРµРјвЂ¦';
    try { await App.createTask(data); incrementQuestProgress('createTask'); }
    catch(err){ btn.disabled = false; btn.textContent = oldText; toast('РћС€РёР±РєР°: ' + (err.message||err),'error'); return; }
    closeModal(); toast('Р—Р°РґР°РЅРёРµ РѕРїСѓР±Р»РёРєРѕРІР°РЅРѕ','success'); navigate('/tavern'); render();
  });
}
export function openServiceForm(){
  openModal('<button class="close" data-close>&times;</button><h2>РќРѕРІР°СЏ СѓСЃР»СѓРіР°</h2>'+
    '<p class="sub">РћРїРёС€РёС‚Рµ СЃРІРѕСЋ СѓСЃР»СѓРіСѓ вЂ” РѕРЅР° РїРѕСЏРІРёС‚СЃСЏ РЅР° РІРёС‚СЂРёРЅРµ.</p>'+
    '<form id="svcForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РќР°Р·РІР°РЅРёРµ</label><input class="input" name="title" required maxlength="120" placeholder="РќР°РїСЂРёРјРµСЂ, РґРёР·Р°Р№РЅ Р»РµРЅРґРёРЅРіР° РІ Figma"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>РћРїРёСЃР°РЅРёРµ</label><textarea class="textarea" name="description" required minlength="20" placeholder="Р§С‚Рѕ РІС…РѕРґРёС‚ РІ СѓСЃР»СѓРіСѓ, СЃСЂРѕРєРё, С„РѕСЂРјР°С‚ СЃРґР°С‡Рё..."></textarea><div class="err" data-err="description"></div></div>'+
    '<div class="row-2"><div class="form-row"><label>РљР°С‚РµРіРѕСЂРёСЏ</label><select class="select" name="category" required>'+
    CATS.map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('')+
    '</select></div><div class="form-row"><label>Р¦РµРЅР°, в‚Ѕ</label><input class="input" name="price" type="number" min="100" required placeholder="РЅР°РїСЂРёРјРµСЂ, 12000"><div class="err" data-err="price"></div></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ СѓСЃР»СѓРіСѓ</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#svcForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var fd = new FormData(e.target);
    var data = { title: fd.get('title').toString().trim(), description: fd.get('description').toString().trim(), category: fd.get('category').toString(), price: Number(fd.get('price')) };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({
      title: { required:true, label:'РќР°Р·РІР°РЅРёРµ', minLen:5 },
      description: { required:true, label:'РћРїРёСЃР°РЅРёРµ', minLen:20 },
      price: { required:true, label:'Р¦РµРЅР°', fieldType:'money', minVal:100 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'РџСѓР±Р»РёРєСѓРµРјвЂ¦';
    try { await App.createService(data); }
    catch(err){ btn.disabled = false; btn.textContent = oldText; toast('РћС€РёР±РєР°: ' + (err.message||err),'error'); return; }
    closeModal(); toast('РЈСЃР»СѓРіР° РґРѕР±Р°РІР»РµРЅР°','success'); navigate('/services'); render();
  });
}

export function openRespondForm(taskId){
  var t = App.task(taskId); if (!t) return;
  var me = App.me();
  if (me && t?.clientId === me?.id){ toast('Р’С‹ РЅРµ РјРѕР¶РµС‚Рµ РѕС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° СЃРІРѕС‘ Р·Р°РґР°РЅРёРµ','error'); return; }
  openModal('<button class="close" data-close>&times;</button><h2>РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° Р·Р°РґР°РЅРёРµ</h2>'+
    '<p class="sub">'+esc(t?.title)+' В· Р±СЋРґР¶РµС‚ '+fmtMoney(t?.budget)+'</p>'+
    '<form id="respForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РЎРѕРїСЂРѕРІРѕРґРёС‚РµР»СЊРЅРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ</label>'+
    '<textarea class="textarea" name="message" required minlength="10" placeholder="Р Р°СЃСЃРєР°Р¶РёС‚Рµ Рѕ СЃРµР±Рµ Рё РѕРїС‹С‚Рµ, РїСЂРµРґР»РѕР¶РёС‚Рµ С†РµРЅСѓ Рё СЃСЂРѕРє..."></textarea><div class="err" data-err="message"></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">РћС‚РїСЂР°РІРёС‚СЊ РѕС‚РєР»РёРє</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#respForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var data = { message: e.target.message.value.trim() };
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    var errs = validateForm({ message: { required:true, label:'РЎРѕРѕР±С‰РµРЅРёРµ', minLen:10 } }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'РћС‚РїСЂР°РІР»СЏРµРјвЂ¦';
    var r = await App.respond(taskId, data.message);
    btn.disabled = false; btn.textContent = oldText;
    if (r && r.dup){ setErr(e.target,'message','Р’С‹ СѓР¶Рµ РѕС‚РєР»РёРєР°Р»РёСЃСЊ РЅР° СЌС‚Рѕ Р·Р°РґР°РЅРёРµ'); return; }
    if (r && r.err){ toast('РћС€РёР±РєР°: ' + r.err,'error'); return; }
    closeModal(); toast('РћС‚РєР»РёРє РѕС‚РїСЂР°РІР»РµРЅ. РћС‚РєСЂС‹С‚ С‡Р°С‚ СЃ Р·Р°РєР°Р·С‡РёРєРѕРј.','success');
    if (r && r.chatId) navigate('/messages?chat=' + r.chatId);
  });
}
export function openOrderForm(serviceId){
  var s = App.service(serviceId); if (!s) return;
  var me = App.me();
  if (me && (me.id === s?.freelancerId || me.id === s?.userId)){ toast('РќРµР»СЊР·СЏ Р·Р°РєР°Р·Р°С‚СЊ СЃРѕР±СЃС‚РІРµРЅРЅСѓСЋ СѓСЃР»СѓРіСѓ','error'); return; }
  var balance = me ? (me.balance || 0) : 0;
  var enough = balance >= (s?.price || 0);
  openModal('<button class="close" data-close>&times;</button><h2>РћС„РѕСЂРјР»РµРЅРёРµ Р·Р°РєР°Р·Р°</h2>'+
    '<p class="sub">'+esc(s?.title)+' В· '+fmtMoney(s?.price)+'</p>'+
    '<div style="background:var(--bg2);padding:14px;border-radius:8px;margin:12px 0;font-size:13px">'+
    '<p><strong>рџ›ЎпёЏ Safe Deal</strong></p><p style="color:var(--gray)">РЎСЂРµРґСЃС‚РІР° Р±СѓРґСѓС‚ Р·Р°СЂРµР·РµСЂРІРёСЂРѕРІР°РЅС‹ РЅР° РїР»Р°С‚С„РѕСЂРјРµ Рё РїРµСЂРµРІРµРґСѓС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ РІР°С€РµРіРѕ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ. РџСЂРё РѕС‚РјРµРЅРµ вЂ” РїРѕР»РЅС‹Р№ РІРѕР·РІСЂР°С‚.</p>'+
    '<hr style="margin:8px 0;border:none;border-top:1px solid var(--line)"><p>Р’Р°С€ Р±Р°Р»Р°РЅСЃ: <b style="color:'+(enough?'var(--green)':'#ef4444')+'">'+fmtMoney(balance)+'</b>'+
    (!enough ? '<br><span style="color:#ef4444">РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ вЂ” РїРѕРїРѕР»РЅРёС‚Рµ Р±Р°Р»Р°РЅСЃ РЅР° '+fmtMoney((s?.price || 0) - balance)+'</span>' : '')+'</p></div>'+
    '<form id="ordForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РљРѕРјРјРµРЅС‚Р°СЂРёР№ Рє Р·Р°РєР°Р·Сѓ (РЅРµРѕР±СЏР·Р°С‚РµР»СЊРЅРѕ)</label><textarea class="textarea" name="message" placeholder="Р§С‚Рѕ РІР°Р¶РЅРѕ СѓС‡РµСЃС‚СЊ РёСЃРїРѕР»РЅРёС‚РµР»СЋ..."></textarea></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit" '+(enough?'':'disabled')+'>'+(enough?'РћРїР»Р°С‚РёС‚СЊ С‡РµСЂРµР· Safe Deal':'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ')+'</button>'+
    (!enough ? '<button type="button" class="btn-outline btn-block" id="ordDepositBtn" style="margin-top:8px">РџРѕРїРѕР»РЅРёС‚СЊ Р±Р°Р»Р°РЅСЃ</button>' : '')+'</form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var depositBtn = $('#ordDepositBtn');
  if (depositBtn) depositBtn.onclick = function(){ closeModal(); showDepositModal('deposit'); };
  $('#ordForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'РћС„РѕСЂРјР»СЏРµРјвЂ¦';
    var r = await App.orderService(serviceId, e.target.message.value.trim());
    btn.disabled = false; btn.textContent = oldText;
    if (r && r.self){ toast('РќРµР»СЊР·СЏ Р·Р°РєР°Р·Р°С‚СЊ СЃРІРѕСЋ СѓСЃР»СѓРіСѓ','error'); return; }
    if (r && r.dup){ toast('Р’С‹ СѓР¶Рµ РѕС„РѕСЂРјРёР»Рё СЌС‚РѕС‚ Р·Р°РєР°Р·','error'); return; }
    if (r && r.err){ toast('РћС€РёР±РєР°: ' + r.err,'error'); return; }
    incrementQuestProgress('makeOrder');
    closeModal(); toast('Р—Р°РєР°Р· РѕС„РѕСЂРјР»РµРЅ Рё РѕРїР»Р°С‡РµРЅ С‡РµСЂРµР· Safe Deal!','success');
    if (r && r.chatId) navigate('/messages?chat=' + r.chatId);
  });
}

export function openReviewForm(orderId, targetRole){
  var o = App.order(orderId); if (!o) return;
  targetRole = targetRole || 'freelancer';
  var label = targetRole === 'freelancer' ? 'С„СЂРёР»Р°РЅСЃРµСЂР°' : 'Р·Р°РєР°Р·С‡РёРєР°';
  var chosen = 5;
  openModal('<button class="close" data-close>&times;</button><h2>РћСЃС‚Р°РІРёС‚СЊ РѕС‚Р·С‹РІ РЅР° '+label+'</h2>'+
    '<p class="sub">Р—Р°РєР°Р·: '+esc(o?.title)+'</p>'+
    '<form id="revForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РћС†РµРЅРєР°</label>'+
    '<div class="row" id="starPick" style="font-size:28px;color:var(--yellow);user-select:none;cursor:pointer">'+
    [1,2,3,4,5].map(function(n){ return '<span data-n="'+n+'">в…</span>'; }).join('')+
    '</div><input type="hidden" name="rating" value="5"></div>'+
    '<div class="form-row"><label>РљРѕРјРјРµРЅС‚Р°СЂРёР№</label><textarea class="textarea" name="text" required minlength="10" placeholder="РџРѕРґРµР»РёС‚РµСЃСЊ РІРїРµС‡Р°С‚Р»РµРЅРёСЏРјРё..."></textarea><div class="err" data-err="text"></div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ РѕС‚Р·С‹РІ</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var pick = $('#starPick');
  var update = function(n){ $$('span', pick).forEach(function(s){ s.style.color = Number(s.dataset.n) <= n ? 'var(--yellow)' : '#e6e9ee'; }); };
  update(5);
  pick.onclick = function(e){ var s = e.target.closest('span'); if(!s) return; chosen = Number(s.dataset.n); $('input[name=rating]').value = chosen; update(chosen); };
  $('#revForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var text = e.target.text.value.trim();
    var btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (text.length < 10){ setErr(e.target,'text','РњРёРЅРёРјСѓРј 10 СЃРёРјРІРѕР»РѕРІ'); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = 'РџСѓР±Р»РёРєСѓРµРјвЂ¦';
    var r = await App.addReview({ orderId: orderId, rating: chosen, text: text, targetRole: targetRole });
    btn.disabled = false; btn.textContent = oldText;
    if (r && r.dup){ toast('Р’С‹ СѓР¶Рµ РѕСЃС‚Р°РІР»СЏР»Рё РѕС‚Р·С‹РІ','error'); return; }
    if (r && r.err){ toast('РћС€РёР±РєР°: ' + r.err,'error'); return; }
    closeModal(); toast('РЎРїР°СЃРёР±Рѕ Р·Р° РѕС‚Р·С‹РІ!','success'); render();
  });
}
export function openDisputeModal(orderId){
  var o = App.order(orderId); if (!o) return;
  var me = App.me(); if (!me) return;
  if (o.status !== 'paid_escrow' && o.status !== 'in_progress' && o.status !== 'under_review'){
    toast('РћСЃРїРѕСЂРёС‚СЊ РјРѕР¶РЅРѕ С‚РѕР»СЊРєРѕ Р°РєС‚РёРІРЅС‹Р№ Р·Р°РєР°Р·','error'); return;
  }
  openModal('<button class="close" data-close>&times;</button><h2>вљ  РћС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ</h2>'+
    '<p class="sub">Р—Р°РєР°Р· В«'+esc(o.title)+'В» РЅР° СЃСѓРјРјСѓ '+fmtMoney(o.price)+'</p>'+
    '<div style="background:#fef3c7;padding:14px;border-radius:8px;margin:12px 0;font-size:13px;color:#92400e">'+
    '<strong>Р§С‚Рѕ РїСЂРѕРёСЃС…РѕРґРёС‚ РїСЂРё РѕС‚РєСЂС‹С‚РёРё СЃРїРѕСЂР°:</strong><br>вЂў РЎСЂРµРґСЃС‚РІР° Р·Р°РјРѕСЂР°Р¶РёРІР°СЋС‚СЃСЏ РІ СЌСЃРєСЂРѕСѓ РґРѕ СЂР°Р·СЂРµС€РµРЅРёСЏ<br>вЂў Р—Р°РєР°Р· РїРµСЂРµС…РѕРґРёС‚ РІ СЃС‚Р°С‚СѓСЃ В«РЎРїРѕСЂВ»<br>вЂў РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ СЂР°СЃСЃРјРѕС‚СЂРёС‚ СЃРёС‚СѓР°С†РёСЋ Рё РїСЂРёРјРµС‚ СЂРµС€РµРЅРёРµ<br>вЂў Р Р°Р±РѕС‚Р° РїСЂРёРѕСЃС‚Р°РЅР°РІР»РёРІР°РµС‚СЃСЏ РґРѕ Р·Р°РІРµСЂС€РµРЅРёСЏ СЃРїРѕСЂР°</div>'+
    '<div class="form-row"><label>РћРїРёС€РёС‚Рµ РїСЂРёС‡РёРЅСѓ СЃРїРѕСЂР°</label><textarea class="textarea" id="disputeReason" required minlength="20" placeholder="РџРѕРґСЂРѕР±РЅРѕ РѕРїРёС€РёС‚Рµ, РІ С‡С‘Рј РїСЂРѕР±Р»РµРјР°. РњРёРЅРёРјСѓРј 20 СЃРёРјРІРѕР»РѕРІ."></textarea><div class="err" id="disputeErr"></div></div>'+
    '<button class="btn-primary btn-block btn-lg" id="submitDispute" style="background:#b45309">РћС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ</button>');
  $('#modalRoot [data-close]').onclick = closeModal;
  $('#submitDispute').onclick = async function(){
    var reason = $('#disputeReason').value.trim();
    var errEl = $('#disputeErr');
    if (!reason || reason.length < 20){ errEl.textContent = 'РћРїРёС€РёС‚Рµ РїСЂРёС‡РёРЅСѓ РїРѕРґСЂРѕР±РЅРµРµ (РјРёРЅРёРјСѓРј 20 СЃРёРјРІРѕР»РѕРІ)'; return; }
    errEl.textContent = '';
    var btn = $('#submitDispute');
    btn.disabled = true; btn.textContent = 'РћС‚РєСЂС‹РІР°РµРј СЃРїРѕСЂвЂ¦';
    var ok = await App.setOrderStatus(orderId, 'disputed', null, reason);
    if (!ok){ toast('РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ','error'); btn.disabled = false; btn.textContent = 'РћС‚РєСЂС‹С‚СЊ СЃРїРѕСЂ'; return; }
    try {
      await sb.from('disputes').insert({ order_id: orderId, opened_by: App.me().id, reason: reason });
    } catch(e){ console.warn('dispute record insert failed:', e); }
    closeModal(); toast('РЎРїРѕСЂ РѕС‚РєСЂС‹С‚. РђРґРјРёРЅРёСЃС‚СЂР°С†РёСЏ СЂР°Р·Р±РµСЂС‘С‚СЃСЏ РІ СЃРёС‚СѓР°С†РёРё.','success'); render();
  };
}

export function openEditProfile(){
  var me = App.me(); if (!me) return;
  openModal('<button class="close" data-close>&times;</button><h2>Р РµРґР°РєС‚РёСЂРѕРІР°РЅРёРµ РїСЂРѕС„РёР»СЏ</h2>'+
    '<form id="profForm" onsubmit="event.preventDefault(); return false;"><div class="row" style="gap:14px;margin-bottom:14px">'+
    '<div id="aviPreview" class="avi xl" style="'+aviStyle(me)+'">'+(me.avatar?'':esc(initials(me.name)))+'</div>'+
    '<div><label class="btn-outline" style="display:inline-block">Р—Р°РіСЂСѓР·РёС‚СЊ С„РѕС‚Рѕ<input type="file" accept="image/*" id="aviFile" style="display:none"></label>'+
    '<div class="muted small" style="margin-top:6px">JPG/PNG РґРѕ 1 РњР‘</div>'+
    (me.avatar?'<button type="button" class="btn-ghost btn-sm" id="aviClear">РЈРґР°Р»РёС‚СЊ</button>':'')+'</div></div>'+
    '<div class="form-row"><label>РРјСЏ</label><input class="input" name="name" required value="'+esc(me.name)+'"><div class="err" data-err="name"></div></div>'+
    '<div class="form-row"><label>РЎРїРµС†РёР°Р»РёР·Р°С†РёСЏ</label><input class="input" name="specialization" value="'+esc(me.specialization||'')+'" placeholder="РЅР°РїСЂРёРјРµСЂ, UI/UX-РґРёР·Р°Р№РЅРµСЂ"></div>'+
    '<div class="form-row"><label>Рћ СЃРµР±Рµ</label><textarea class="textarea" name="bio">'+esc(me.bio||'')+'</textarea></div>'+
    '<div class="form-row"><label>Р РµРєРІРёР·РёС‚С‹ РґР»СЏ РѕРїР»Р°С‚С‹ (РєР°СЂС‚Р°)</label><textarea class="textarea" name="payment_details" placeholder="РќРѕРјРµСЂ РєР°СЂС‚С‹, Р±Р°РЅРє, РёРјСЏ РїРѕР»СѓС‡Р°С‚РµР»СЏ... Р­С‚Рё РґР°РЅРЅС‹Рµ СѓРІРёРґРёС‚ Р·Р°РєР°Р·С‡РёРє РїСЂРё РѕРїР»Р°С‚Рµ.">'+esc(me.paymentDetails||'')+'</textarea>'+
    '<div class="muted small">РЈРєР°Р·С‹РІР°РµС‚СЃСЏ С‚РѕР»СЊРєРѕ С„СЂРёР»Р°РЅСЃРµСЂР°РјРё РґР»СЏ РїРѕР»СѓС‡РµРЅРёСЏ РѕРїР»Р°С‚С‹ РѕС‚ Р·Р°РєР°Р·С‡РёРєРѕРІ</div></div>'+
    '<div class="form-row"><label>Р РѕР»СЊ</label><div class="chips" data-role-picker>'+
    '<span class="chip '+(me.role==='freelancer'?'active':'')+'" data-role="freelancer">Р¤СЂРёР»Р°РЅСЃРµСЂ</span>'+
    '<span class="chip '+(me.role==='client'?'active':'')+'" data-role="client">Р—Р°РєР°Р·С‡РёРє</span></div>'+
    '<input type="hidden" name="role" value="'+esc(me.role)+'"></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">РЎРѕС…СЂР°РЅРёС‚СЊ</button></form>');
  $('#modalRoot [data-close]').onclick = closeModal;
  var avatar = me.avatar || '';
  var pendingFile = null;
  $('#aviFile').addEventListener('change', function(e){
    var file = e.target.files[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024){ toast('Р¤Р°Р№Р» Р±РѕР»СЊС€Рµ 5 РњР‘','error'); return; }
    if (!/^image\//.test(file.type)){ toast('РўРѕР»СЊРєРѕ РёР·РѕР±СЂР°Р¶РµРЅРёСЏ','error'); return; }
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
    if (name.length < 2){ setErr(e.target,'name','РњРёРЅРёРјСѓРј 2 СЃРёРјРІРѕР»Р°'); return; }
    btn.disabled = true; var oldText = btn.textContent;
    try {
      var avatar_url = me.avatar;
      if (pendingFile){ btn.textContent = 'Р—Р°РіСЂСѓР¶Р°РµРј С„РѕС‚РѕвЂ¦'; avatar_url = await App.uploadAvatar(pendingFile); }
      else if (avatar === '' && me.avatar) avatar_url = '';
      btn.textContent = 'РЎРѕС…СЂР°РЅСЏРµРјвЂ¦';
      await App.updateProfile({
        name: name, specialization: fd.get('specialization').toString().trim(),
        bio: fd.get('bio').toString().trim(), payment_details: fd.get('payment_details').toString().trim(),
        role: fd.get('role').toString(), avatar_url: avatar_url,
      });
    } catch(err){ btn.disabled = false; btn.textContent = oldText; toast('РћС€РёР±РєР°: ' + (err.message||err),'error'); return; }
    closeModal(); toast('РџСЂРѕС„РёР»СЊ РѕР±РЅРѕРІР»С‘РЅ','success');
    renderTopActions(); render();
  });
}

export async function openPaymentModal(orderId){
  var o = App.order(orderId); if (!o) return;
  var me = App.me();
  var freelancer = App.user(o.freelancerId);
  if (o.status !== 'created'){ toast('Р—Р°РєР°Р· СѓР¶Рµ РѕРїР»Р°С‡РµРЅ РёР»Рё РѕР±СЂР°Р±Р°С‚С‹РІР°РµС‚СЃСЏ','info'); return; }
  var balance = me ? (me.balance || 0) : 0;
  var enough = balance >= o.price;
  openModal('<button class="close" data-close>&times;</button><h2>рџ›ЎпёЏ РћРїР»Р°С‚Р° С‡РµСЂРµР· Safe Deal</h2>'+
    '<p class="sub">'+esc(o.title)+' вЂ” <b>'+fmtMoney(o.price)+'</b></p>'+
    '<div style="background:var(--bg2);padding:16px;border-radius:8px;margin:12px 0">'+
    '<p><strong>рџ›ЎпёЏ Р‘РµР·РѕРїР°СЃРЅР°СЏ СЃРґРµР»РєР° (СЌСЃРєСЂРѕСѓ)</strong></p>'+
    '<p style="font-size:13px;color:var(--gray)">РЎСЂРµРґСЃС‚РІР° СЂРµР·РµСЂРІРёСЂСѓСЋС‚СЃСЏ РЅР° РїР»Р°С‚С„РѕСЂРјРµ Рё РїРµСЂРµРІРѕРґСЏС‚СЃСЏ РёСЃРїРѕР»РЅРёС‚РµР»СЋ <b>С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ</b> РІР°РјРё РїРѕР»СѓС‡РµРЅРёСЏ СЂР°Р±РѕС‚С‹.</p>'+
    '<hr style="margin:12px 0;border:none;border-top:1px solid var(--line)">'+
    '<p><strong>Р’Р°С€ Р±Р°Р»Р°РЅСЃ:</strong> <span style="font-size:18px;font-weight:700;color:'+(enough?'var(--green)':'#ef4444')+'">'+fmtMoney(balance)+'</span></p>'+
    (enough ? '<p style="font-size:13px;color:var(--green)">вњ… Р”РѕСЃС‚Р°С‚РѕС‡РЅРѕ РґР»СЏ РѕРїР»Р°С‚С‹</p>' : '<p style="font-size:13px;color:#ef4444">вќЊ РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ</p>')+
    '</div>'+
    '<div class="tabs" style="margin:12px 0">'+
    '<button class="tab active" data-pay-tab="balance">Р‘Р°Р»Р°РЅСЃ</button>'+
    '<button class="tab" data-pay-tab="paygate">USDC (PayGate)</button></div>'+
    '<div data-pay-section="balance">'+
    (!enough ? '<div class="form-row"><label>РџРѕРїРѕР»РЅРёС‚СЊ Р±Р°Р»Р°РЅСЃ</label><input class="input" id="depositAmount" type="number" min="'+(o.price-balance)+'" placeholder="'+(o.price-balance)+'" value="'+(o.price-balance)+'"><div class="muted small">РњРёРЅРёРјСѓРј '+fmtMoney(o.price-balance)+' РґР»СЏ РѕРїР»Р°С‚С‹ Р·Р°РєР°Р·Р°</div></div>' : '')+
    '<button class="btn-primary btn-block btn-lg" id="confirmPayBtn" '+(enough?'':'disabled')+'>'+(enough?'РћРїР»Р°С‚РёС‚СЊ РёР· Р±Р°Р»Р°РЅСЃР°':'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ')+'</button>'+
    (!enough ? '<button class="btn-outline btn-block" id="depositPayBtn" style="margin-top:8px">РџРѕРїРѕР»РЅРёС‚СЊ Рё РѕРїР»Р°С‚РёС‚СЊ</button>' : '')+
    '</div>'+
    '<div data-pay-section="paygate" style="display:none">'+
    '<p style="font-size:13px;color:var(--gray)">РЎСѓРјРјР°: <b>'+fmtMoney(o.price)+'</b> В· РљРѕРЅРІРµСЂС‚Р°С†РёСЏ РїРѕ РєСѓСЂСЃСѓ 90 в‚Ѕ/USD В· РС‚РѕРіРѕРІР°СЏ СЃСѓРјРјР° РІ USDC Р±СѓРґРµС‚ СЂР°СЃСЃС‡РёС‚Р°РЅР° СЃРµСЂРІРµСЂРѕРј</p>'+
    '<div id="paygateInfo" style="background:#f0fdf4;padding:16px;border-radius:8px;margin:12px 0;text-align:center;display:none">'+
    '<p style="font-size:14px;font-weight:600;margin-bottom:8px">РћС‚РїСЂР°РІСЊС‚Рµ USDC РЅР° СЌС‚РѕС‚ Р°РґСЂРµСЃ:</p>'+
    '<div id="paygateWallet" style="font-size:13px;background:var(--bg);padding:10px;border-radius:6px;word-break:break-all;font-family:monospace;user-select:all;cursor:text"></div>'+
    '<div id="paygateQrWrap" style="display:none;justify-content:center;align-items:center;width:100%;margin:16px 0"><img id="paygateQr" style="margin:0 auto;display:block;border-radius:12px;background:#fff;padding:8px;width:180px;height:180px;box-shadow:0 4px 20px rgba(0,0,0,0.4)" alt="QR Code" loading="lazy" decoding="async"></div>'+
    '<div style="margin:8px 0"><button id="paygateCopyBtn" class="wallet-chip" type="button" title="РљРѕРїРёСЂРѕРІР°С‚СЊ Р°РґСЂРµСЃ">рџ“‹ РљРѕРїРёСЂРѕРІР°С‚СЊ</button></div>'+
    '<p class="muted small" id="paygateAmountLine">РЎРµС‚СЊ: <b>Polygon</b> В· РўРѕР»СЊРєРѕ USDC</p>'+
    '<p class="muted small" id="paygateExpiry" style="margin-top:4px"></p></div>'+
    '<button class="btn-primary btn-block" id="paygateStartBtn">рџ’і РћРїР»Р°С‚РёС‚СЊ USDC</button>'+
    '<button class="btn-outline btn-block" id="paygateCheckBtn" style="display:none;margin-top:8px">рџ”„ РџСЂРѕРІРµСЂРёС‚СЊ РѕРїР»Р°С‚Сѓ</button>'+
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
      if (!amount || amount < (o.price - balance)){ toast('РЈРєР°Р¶РёС‚Рµ СЃСѓРјРјСѓ РґР»СЏ РїРѕРїРѕР»РЅРµРЅРёСЏ','error'); return; }
      depositBtnEl.disabled = true; depositBtnEl.textContent = 'РџРѕРїРѕР»РЅСЏРµРјвЂ¦';
      try { await App.deposit(amount); toast('Р‘Р°Р»Р°РЅСЃ РїРѕРїРѕР»РЅРµРЅ','success'); closeModal(); setTimeout(function(){ openPaymentModal(orderId); }, 300); }
      catch(e){ toast('РћС€РёР±РєР° РїРѕРїРѕР»РЅРµРЅРёСЏ: ' + e.message, 'error'); depositBtnEl.disabled = false; depositBtnEl.textContent = 'РџРѕРїРѕР»РЅРёС‚СЊ Рё РѕРїР»Р°С‚РёС‚СЊ'; }
    };
  }
  if (enough && confirmBtn){
    confirmBtn.onclick = async function(){
      confirmBtn.disabled = true; confirmBtn.textContent = 'РћРїР»Р°С‡РёРІР°РµРјвЂ¦';
      try {
        var escrowRes = await sb.rpc('escrow_pay', { p_order_id: orderId });
        if (escrowRes.error || !escrowRes.data){ toast('РћС€РёР±РєР° РѕРїР»Р°С‚С‹: ' + (escrowRes.error?.message || 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ'), 'error'); confirmBtn.disabled = false; confirmBtn.textContent = 'РћРїР»Р°С‚РёС‚СЊ РёР· Р±Р°Р»Р°РЅСЃР°'; return; }
        var updatedOrder = await sb.from('orders').select('*').eq('id', orderId).single();
        if (updatedOrder.data) upsertById(App.state.orders, fromOrder(updatedOrder.data));
        closeModal(); toast('РћРїР»Р°С‚Р° РїСЂРѕС€Р»Р°! РЎСЂРµРґСЃС‚РІР° РІ СЌСЃРєСЂРѕСѓ. РћР¶РёРґР°Р№С‚Рµ РЅР°С‡Р°Р»Р° СЂР°Р±РѕС‚С‹.','success'); render();
        if (freelancer && freelancer.email) App.sendEmail(freelancer.email, 'Р—Р°РєР°Р· РѕРїР»Р°С‡РµРЅ вЂ” ShiLOT', '<h2>Р—Р°РєР°Р· #'+o.id+' РѕРїР»Р°С‡РµРЅ</h2><p>Р—Р°РєР°Р· В«'+esc(o.title)+'В» РѕРїР»Р°С‡РµРЅ С‡РµСЂРµР· Safe Deal. РњРѕР¶РµС‚Рµ РїСЂРёСЃС‚СѓРїР°С‚СЊ Рє СЂР°Р±РѕС‚Рµ.</p>');
        App.createNotification(o.freelancerId, 'order', 'Р—Р°РєР°Р· РѕРїР»Р°С‡РµРЅ С‡РµСЂРµР· Safe Deal', 'В«'+o.title+'В» вЂ” '+fmtMoney(o.price)+'. РњРѕР¶РµС‚Рµ РїСЂРёСЃС‚СѓРїР°С‚СЊ Рє СЂР°Р±РѕС‚Рµ.', { orderId: o.id }, '#me?tab=orders');
      } catch(e){ toast('РћС€РёР±РєР°: ' + (e.message||'РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїР»Р°С‚РёС‚СЊ'), 'error'); confirmBtn.disabled = false; confirmBtn.textContent = 'РћРїР»Р°С‚РёС‚СЊ РёР· Р±Р°Р»Р°РЅСЃР°'; }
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
    paygateStartBtn.textContent = 'вЏі Р’РѕСЃСЃС‚Р°РЅР°РІР»РёРІР°РµРј РїР»Р°С‚С‘Р¶вЂ¦';
    (async function(){
      try {
        var { data: pm } = await sb.from('paygate_payments').select('id, status, payin_address, quoted_usdc_amount, expires_at').eq('id', paygatePaymentId).single();
        if (pm && pm.status === 'pending'){
          paygatePaymentId = pm.id;
          paygateWallet.textContent = pm.payin_address || 'вЂ”';
          const pQr1 = document.getElementById('paygateQr');
          const pQrWrap1 = document.getElementById('paygateQrWrap');
          const pAddr1 = pm.payin_address || 'вЂ”';
          if (pQr1 && pQrWrap1 && pAddr1 !== 'вЂ”') {
            pQr1.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(pAddr1);
            pQrWrap1.style.display = 'flex';
          }
          if (pm.quoted_usdc_amount) paygateAmountLine.textContent = 'РЎСѓРјРјР°: <b>' + pm.quoted_usdc_amount + ' USDC</b> В· РЎРµС‚СЊ: <b>Polygon</b>';
          if (pm.expires_at) paygateExpiry.textContent = 'вЏі РСЃС‚РµРєР°РµС‚: ' + fmtDateTime(new Date(pm.expires_at).getTime());
          paygateInfo.style.display = 'block';
          paygateStartBtn.textContent = 'вњ… РџР»Р°С‚С‘Р¶ РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅ';
          paygateCheckBtn.style.display = 'block';
          return;
        }
      } catch(_){}
      paygateStartBtn.disabled = false;
      paygateStartBtn.textContent = 'рџ’і РћРїР»Р°С‚РёС‚СЊ USDC';
      localStorage.removeItem('pg_pay_order_' + orderId);
    })();
  }
  if (paygateStartBtn){
    paygateStartBtn.onclick = async function(){
      if (paygateStartBtn.disabled) return;
      paygateStartBtn.disabled = true; paygateStartBtn.textContent = 'РЎРѕР·РґР°С‘Рј РїР»Р°С‚С‘Р¶вЂ¦';
      var loadingTimeout = setTimeout(function(){
        if(paygateStartBtn.textContent === 'РЎРѕР·РґР°С‘Рј РїР»Р°С‚С‘Р¶вЂ¦') paygateStartBtn.textContent = 'вЏі РџР»Р°С‚С‘Р¶ РµС‰С‘ СЃРѕР·РґР°С‘С‚СЃСЏвЂ¦';
      }, 3000);
      try {
        var data = await App.createPayGatePayment(null, orderId);
        clearTimeout(loadingTimeout);
        paygatePaymentId = data.id;
        try { localStorage.setItem('pg_pay_order_' + orderId, data.id); } catch(_){}
        paygateWallet.textContent = data.payin_address || 'вЂ”';
        const pQr2 = document.getElementById('paygateQr');
        const pQrWrap2 = document.getElementById('paygateQrWrap');
        const pAddr2 = data.payin_address || 'вЂ”';
        if (pQr2 && pQrWrap2 && pAddr2 !== 'вЂ”') {
          pQr2.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(pAddr2);
          pQrWrap2.style.display = 'flex';
        }
        if (data.quoted_usdc_amount) paygateAmountLine.innerHTML = 'РЎСѓРјРјР°: <b>' + esc(data.quoted_usdc_amount) + ' USDC</b> В· РЎРµС‚СЊ: <b>Polygon</b>';
        if (data.expires_at) paygateExpiry.textContent = 'вЏі РСЃС‚РµРєР°РµС‚: ' + fmtDateTime(new Date(data.expires_at).getTime());
        paygateInfo.style.display = 'block';
        paygateStartBtn.textContent = 'вњ… РџР»Р°С‚С‘Р¶ СЃРѕР·РґР°РЅ';
        paygateCheckBtn.style.display = 'block';
      } catch(e){ clearTimeout(loadingTimeout); toast('РћС€РёР±РєР°: ' + (e.message||'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ РїР»Р°С‚С‘Р¶'), 'error'); paygateStartBtn.disabled = false; paygateStartBtn.textContent = 'рџ’і РћРїР»Р°С‚РёС‚СЊ USDC'; }
    };
  }
  if (paygateCopyBtn){
    paygateCopyBtn.onclick = function(){
      var addr = paygateWallet ? paygateWallet.textContent : '';
      if (addr && addr !== 'вЂ”'){ navigator.clipboard.writeText(addr).then(function(){ toast('РђРґСЂРµСЃ СЃРєРѕРїРёСЂРѕРІР°РЅ','success'); }).catch(function(){}) }
    };
  }
  if (paygateCheckBtn){
    paygateCheckBtn.onclick = async function(){
      if (!paygatePaymentId){ toast('РЎРЅР°С‡Р°Р»Р° СЃРѕР·РґР°Р№С‚Рµ РїР»Р°С‚С‘Р¶','error'); return; }
      paygateCheckBtn.disabled = true; paygateCheckBtn.textContent = 'РџСЂРѕРІРµСЂСЏРµРјвЂ¦';
      try {
        var { data: pm } = await sb.from('paygate_payments').select('id, status').eq('id', paygatePaymentId).single();
        if (pm && pm.status === 'paid'){
          try { localStorage.removeItem('pg_pay_order_' + orderId); try { localStorage.removeItem('pg_payment_' + paygatePaymentId) } catch(_){} } catch(_){}
          closeModal(); toast('РћРїР»Р°С‚Р° РїРѕР»СѓС‡РµРЅР°! Р—Р°РєР°Р· РІ СЂР°Р±РѕС‚Рµ.','success'); render();
        } else {
          toast('РћРїР»Р°С‚Р° РµС‰С‘ РЅРµ РїРѕР»СѓС‡РµРЅР°. РћС‚РїСЂР°РІСЊС‚Рµ USDC РЅР° СѓРєР°Р·Р°РЅРЅС‹Р№ Р°РґСЂРµСЃ.','info');
          paygateCheckBtn.disabled = false; paygateCheckBtn.textContent = 'рџ”„ РџСЂРѕРІРµСЂРёС‚СЊ РѕРїР»Р°С‚Сѓ';
        }
      } catch(e){ toast('РћС€РёР±РєР°: ' + (e.message||'РќРµ СѓРґР°Р»РѕСЃСЊ РїСЂРѕРІРµСЂРёС‚СЊ СЃС‚Р°С‚СѓСЃ'), 'error'); paygateCheckBtn.disabled = false; paygateCheckBtn.textContent = 'рџ”„ РџСЂРѕРІРµСЂРёС‚СЊ РѕРїР»Р°С‚Сѓ'; }
    };
  }
}

export function openPortfolioModal(){
  var me = App.me(); if (!me) return;
  openModal('<button class="close" data-close>&times;</button><h2>Р”РѕР±Р°РІРёС‚СЊ РІ РїРѕСЂС‚С„РѕР»РёРѕ</h2>'+
    '<form id="portfolioForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РќР°Р·РІР°РЅРёРµ</label><input class="input" name="title" required placeholder="РќР°РїСЂРёРјРµСЂ: Р РµРґРёР·Р°Р№РЅ РёРЅС‚РµСЂРЅРµС‚-РјР°РіР°Р·РёРЅР°"><div class="err" data-err="title"></div></div>'+
    '<div class="form-row"><label>РћРїРёСЃР°РЅРёРµ</label><textarea class="textarea" name="description" placeholder="РљСЂР°С‚РєРѕ РѕРїРёС€РёС‚Рµ РїСЂРѕРµРєС‚..."></textarea></div>'+
    '<div class="form-row"><label>РЎСЃС‹Р»РєР° РЅР° РїСЂРѕРµРєС‚ <span class="muted small">(РЅРµРѕР±СЏР·Р°С‚РµР»СЊРЅРѕ)</span></label><input class="input" name="project_url" placeholder="https://github.com/... РёР»Рё https://РјРѕР№-СЃР°Р№С‚.СЂС„"></div>'+
    '<div class="form-row"><label>РР·РѕР±СЂР°Р¶РµРЅРёСЏ <span class="muted small">(РґРѕ 8 С€С‚, JPG/PNG, РґРѕ 5 РњР‘ РєР°Р¶РґРѕРµ)</span></label>'+
    '<div id="portfolioImgPreview" style="width:100%;min-height:120px;border:2px dashed var(--line);border-radius:8px;padding:8px;margin-bottom:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-start">'+
    '<span id="portfolioImgPlaceholder" style="color:var(--gray);font-size:13px;width:100%;text-align:center;padding:14px 0">РќР°Р¶РјРёС‚Рµ В«Р’С‹Р±СЂР°С‚СЊВ» РёР»Рё РїРµСЂРµС‚Р°С‰РёС‚Рµ С„Р°Р№Р»С‹</span></div>'+
    '<label class="btn-outline" style="display:inline-block;cursor:pointer">пј‹ Р’С‹Р±СЂР°С‚СЊ РёР·РѕР±СЂР°Р¶РµРЅРёСЏ<input type="file" accept="image/*" multiple id="portfolioImgFile" style="display:none"></label>'+
    '<div class="muted small" style="margin-top:6px">РњРѕР¶РЅРѕ РІС‹Р±СЂР°С‚СЊ РЅРµСЃРєРѕР»СЊРєРѕ С„Р°Р№Р»РѕРІ СЃСЂР°Р·Сѓ. РџРµСЂРІРѕРµ СЃС‚Р°РЅРµС‚ РѕР±Р»РѕР¶РєРѕР№.</div></div>'+
    '<button class="btn-primary btn-block btn-lg" type="submit">Р”РѕР±Р°РІРёС‚СЊ</button></form>');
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
      t.style.cssText = 'position:relative;width:80px;height:80px;border-radius:6px;overflow:hidden;background:#e6e9ee;flex:0 0 auto';
      t.innerHTML = '<img src="'+url+'" style="width:100%;height:100%;object-fit:cover" loading="lazy" decoding="async">'+
        '<button type="button" data-rm="'+idx+'" aria-label="РЈРґР°Р»РёС‚СЊ" style="position:absolute;top:2px;right:2px;width:22px;height:22px;border:none;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1">Г—</button>'+
        (idx===0?'<span style="position:absolute;bottom:2px;left:2px;background:rgba(29,191,115,.95);color:#fff;font-size:9px;padding:1px 5px;border-radius:3px;font-weight:600">COVER</span>':'');
      wrap.appendChild(t);
    });
    wrap.querySelectorAll('[data-rm]').forEach(function(b){ b.onclick = function(){ pendingFiles.splice(Number(b.dataset.rm), 1); renderPreviews(); }; });
  }
  function addFiles(fileList){
    var arr = Array.from(fileList || []);
    for (var i = 0; i < arr.length; i++){
      var file = arr[i];
      if (pendingFiles.length >= MAX_FILES){ toast('РњР°РєСЃРёРјСѓРј '+MAX_FILES+' РёР·РѕР±СЂР°Р¶РµРЅРёР№','error'); break; }
      if (file.size > MAX_SIZE){ toast('В«'+file.name+'В» Р±РѕР»СЊС€Рµ 5 РњР‘','error'); continue; }
      if (!/^image\//.test(file.type)){ toast('В«'+file.name+'В» РЅРµ РёР·РѕР±СЂР°Р¶РµРЅРёРµ','error'); continue; }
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
    if (title.length < 2){ setErr(e.target,'title','РњРёРЅРёРјСѓРј 2 СЃРёРјРІРѕР»Р°'); return; }
    btn.disabled = true; var oldText = btn.textContent; btn.textContent = pendingFiles.length ? 'Р—Р°РіСЂСѓР¶Р°РµРј 0/'+pendingFiles.length+'...' : 'Р”РѕР±Р°РІР»СЏРµРј...';
    try {
      var image_url = '';
      var image_urls = [];
      if (pendingFiles.length){
        await ensureBucket('portfolio');
        for (var i = 0; i < pendingFiles.length; i++){
          var f = pendingFiles[i];
          btn.textContent = 'Р—Р°РіСЂСѓР¶Р°РµРј '+(i+1)+'/'+pendingFiles.length+'...';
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
      closeModal(); toast('Р Р°Р±РѕС‚Р° РґРѕР±Р°РІР»РµРЅР°'+(image_urls.length ? ' ('+image_urls.length+' С„РѕС‚Рѕ)' : ''),'success'); render();
    } catch(err){ btn.disabled = false; btn.textContent = oldText; toast('РћС€РёР±РєР°: ' + (err.message||err),'error'); }
  });
}
export async function openChatWith(userId){
  if (!requireAuth()) return;
  var me = App.me(); if (me.id === userId){ toast('Р­С‚Рѕ РІС‹ СЃР°РјРё рџ™‚','error'); return; }
  try {
    var c = await App.ensureChat(me.id, userId, {});
    navigate('/messages?chat=' + c.id);
  } catch(err){ toast('РћС€РёР±РєР°: ' + (err.message||err),'error'); }
}

/* ---------- bindAfterRender ---------- */
export function bindAfterRender(route, param, params){
  if (route === 'home' || route === 'register' || !document.querySelector('.landing-hero')){
    try { updateCategoryCounters();
    var join = $('#ctaJoin'); if (join) join.onclick = function(){ showRegister(); };
    if (!window._landingObs){
      window._landingObs = new IntersectionObserver(function(entries){
        entries.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add('active'); window._landingObs.unobserve(e.target); } });
      }, { threshold: 0.15 });
    }
    document.querySelectorAll('.reveal').forEach(function(el){ window._landingObs.observe(el); });
    document.querySelectorAll('.counter-val').forEach(function(el){
      var target = Number(el.dataset.target);
      if (target === 0) el.textContent = '0';
      var obs = new IntersectionObserver(function(entry){
        if (!entry[0].isIntersecting) return;
        obs.disconnect();
        var duration = 1500, steps = 40;
        var increment = target / steps;
        var current = 0, step = 0;
        var timer = setInterval(function(){
          step++; current = Math.min(target, Math.round(increment * step));
          el.textContent = current.toLocaleString();
          if (current >= target) clearInterval(timer);
        }, duration / steps);
      }, { threshold: 0.5 });
      obs.observe(el);
    });
    window._parallaxHandler = window._parallaxHandler || function(){
      var bg = document.querySelector('.parallax-bg');
      if (bg) bg.style.transform = 'translateY(' + (window.scrollY * 0.3) + 'px)';
    };
    window.addEventListener('scroll', window._parallaxHandler, { passive: true });
    document.querySelectorAll('.category-card').forEach(function(card){
      card.addEventListener('mousemove', function(e){
        var rect = card.getBoundingClientRect();
        var x = e.clientX - rect.left, y = e.clientY - rect.top;
        var cx = rect.width / 2, cy = rect.height / 2;
        var dx = (x - cx) / cx, dy = (y - cy) / cy;
        card.style.transform = 'perspective(600px) rotateX(' + (-dy * 6) + 'deg) rotateY(' + (dx * 6) + 'deg) scale(1.05)';
      });
      card.addEventListener('mouseleave', function(){ card.style.transform = 'perspective(600px) rotateX(0) rotateY(0) scale(1)'; });
    });
    } catch(_) {}
  }
  if (route === 'task'){
    $('#respondCta')?.addEventListener('click', function(){ requireAuth() && openRespondForm(param); });
    $('#deleteTask')?.addEventListener('click', async function(){
      if (!confirm('РЈРґР°Р»РёС‚СЊ Р·Р°РґР°РЅРёРµ?')) return;
      if (await App.deleteTask(param)){ toast('Р—Р°РґР°РЅРёРµ СѓРґР°Р»РµРЅРѕ','success'); navigate('/tavern'); render(); }
      else toast('РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ','error');
    });
    $$('[data-msg-user]').forEach(function(b){ b.onclick = function(){ openChatWith(b.dataset.msgUser); }; });
  }
  if (route === 'services'){
    $('#btnNewService')?.addEventListener('click', function(){
      if (!requireAuth()) return;
      if (App.me()?.role !== 'freelancer'){ toast('РЈСЃР»СѓРіРё РґРѕР±Р°РІР»СЏСЋС‚ С„СЂРёР»Р°РЅСЃРµСЂС‹. РџРµСЂРµРєР»СЋС‡РёС‚Рµ СЂРѕР»СЊ РІ РїСЂРѕС„РёР»Рµ.','error'); return; }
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
      if (!confirm('РЈРґР°Р»РёС‚СЊ СѓСЃР»СѓРіСѓ?')) return;
      if (await App.deleteService(param)){ toast('РЈСЃР»СѓРіР° СѓРґР°Р»РµРЅР°','success'); navigate('/services'); render(); }
      else toast('РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ','error');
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
        try { await App.uploadCover(file); toast('РћР±Р»РѕР¶РєР° РѕР±РЅРѕРІР»РµРЅР°', 'success'); render(); }
        catch(e){ toast('РћС€РёР±РєР° Р·Р°РіСЂСѓР·РєРё РѕР±Р»РѕР¶РєРё: ' + e.message, 'error'); }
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
      if (!confirm('РЈРґР°Р»РёС‚СЊ СЂР°Р±РѕС‚Сѓ РёР· РїРѕСЂС‚С„РѕР»РёРѕ?')) return;
      try { await App.deletePortfolio(id); toast('Р Р°Р±РѕС‚Р° СѓРґР°Р»РµРЅР°', 'success'); render(); }
      catch(e){ toast('РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ', 'error'); }
    }; });
  }
  if (route === 'me'){
    $('#editProfile')?.addEventListener('click', function(){ openEditProfile(); });
    $$('[data-tab]').forEach(function(b){ b.onclick = function(){ navigate('/me?tab=' + b.dataset.tab); }; });
    $('#btnNewService')?.addEventListener('click', function(){
      if (App.me().role !== 'freelancer'){ toast('РЈСЃР»СѓРіРё РґРѕР±Р°РІР»СЏСЋС‚ С„СЂРёР»Р°РЅСЃРµСЂС‹. РџРµСЂРµРєР»СЋС‡РёС‚Рµ СЂРѕР»СЊ РІ РїСЂРѕС„РёР»Рµ.','error'); return; }
      openServiceForm();
    });
    $('#btnNewTask')?.addEventListener('click', function(){ openTaskForm(); });
    $$('[data-status]').forEach(function(b){ b.onclick = async function(){
      var parts = b.dataset.status.split('|');
      if (await App.setOrderStatus(parts[0], parts[1])){ toast('РЎС‚Р°С‚СѓСЃ РѕР±РЅРѕРІР»С‘РЅ','success'); render(); }
    }; });
    $$('[data-accept]').forEach(function(b){ b.onclick = async function(){
      var id = b.dataset.accept; b.disabled = true;
      try { if (await App.acceptWork(id)){ toast('Р—Р°РєР°Р· РїСЂРёРЅСЏС‚! РЎСЂРµРґСЃС‚РІР° РїРµСЂРµРІРµРґРµРЅС‹ РёСЃРїРѕР»РЅРёС‚РµР»СЋ Р·Р° РІС‹С‡РµС‚РѕРј РєРѕРјРёСЃСЃРёРё ' + Math.round(PLATFORM_COMMISSION * 100) + '%.','success'); render(); } }
      catch(e){ toast('РћС€РёР±РєР°: ' + e.message, 'error'); }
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
        if (activeEntryId){ await App.stopTimer(activeEntryId); localStorage.removeItem(key); toast('РўР°Р№РјРµСЂ РѕСЃС‚Р°РЅРѕРІР»РµРЅ','success'); }
        else { var entry = await App.startTimer(orderId); localStorage.setItem(key, entry.id); toast('РўР°Р№РјРµСЂ Р·Р°РїСѓС‰РµРЅ','success'); }
        render();
      } catch(e){ toast('РћС€РёР±РєР° С‚Р°Р№РјРµСЂР°','error'); }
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
          else { console.log('Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ РІСЂРµРјРµРЅРЅРѕ РЅРµРґРѕСЃС‚СѓРїРЅС‹'); ok = false; }
          if (!ok){ cb.checked = false; if (card) card.classList.remove('active'); toast('Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ РЅРµРґРѕСЃС‚СѓРїРЅС‹ (РЅСѓР¶РµРЅ VAPID РєР»СЋС‡)','error'); }
          else toast('Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ РІРєР»СЋС‡РµРЅС‹','success');
        } else {
          if (typeof unsubscribePush === 'function'){ await unsubscribePush(); }
          else if (typeof App.unsubscribePush === 'function'){ await App.unsubscribePush(); }
          else { console.log('РћС‚РїРёСЃРєР° РѕС‚ push РІСЂРµРјРµРЅРЅРѕ РЅРµРґРѕСЃС‚СѓРїРЅР°'); }
          toast('Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ РІС‹РєР»СЋС‡РµРЅС‹','success');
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
        toast('РќР°СЃС‚СЂРѕР№РєР° СЃРѕС…СЂР°РЅРµРЅР°','success');
      } catch(e) {
        cb.checked = !val;
        if (card) card.classList.toggle('active', cb.checked);
        toast('РћС€РёР±РєР° СЃРѕС…СЂР°РЅРµРЅРёСЏ','error');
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
          el.textContent = total > 0 ? 'вЏ± Р—Р°С‚СЂР°С‡РµРЅРѕ: '+mins+' РјРёРЅ '+secs+' СЃРµРє' : '';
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
              pending:   { bg:'#fef3c7', fg:'#92400e', label:'РћР¶РёРґР°РµС‚' },
              paid:      { bg:'#d1fae5', fg:'#065f46', label:'Р—Р°С‡РёСЃР»РµРЅРѕ' },
              completed: { bg:'#d1fae5', fg:'#065f46', label:'Р’С‹РїР»Р°С‡РµРЅ' },
              rejected:  { bg:'#fee2e2', fg:'#991b1c', label:'РћС‚РєР»РѕРЅС‘РЅ' },
              failed:    { bg:'#fee2e2', fg:'#991b1c', label:'РћС€РёР±РєР°' },
              expired:   { bg:'#e5e7eb', fg:'#374151', label:'РСЃС‚С‘Рє' },
            };
            var m = map[status||'pending']||{ bg:'#e6e9ee', fg:'#1f2937', label:status };
            return '<span class="status-badge" style="background:'+m.bg+';color:'+m.fg+';padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600;white-space:nowrap">'+m.label+'</span>';
          }

          var allTx = [];
          wds.forEach(function(w){ allTx.push({ type:'withdraw', amount:-w.amount, status:w.status, createdAt:w.createdAt, walletAddress:w.walletAddress, id:w.id }); });
          dps.forEach(function(d){ allTx.push({ type:'deposit', amount:d.amount, status:d.status, createdAt:d.createdAt, id:d.id }); });
          allTx.sort(function(a,b){ return b.createdAt - a.createdAt; });

          var pendingTx = allTx.filter(function(t){ return t.status === 'pending'; });
          var html = '';

          if (pendingTx.length){
            html += '<div class="card" style="border-left:3px solid #f5b700;background:rgba(245,183,0,.04);margin-bottom:16px">'+
              '<h3 style="margin:0 0 10px;font-size:14px;font-weight:600;color:#92400e">рџ“Њ РђРєС‚РёРІРЅС‹Рµ Р·Р°СЏРІРєРё ('+pendingTx.length+')</h3>';
            pendingTx.forEach(function(t){
              var icon = t.type === 'deposit' ? 'в†“' : 'в†‘';
              var sign = t.amount > 0 ? '+'+fmtMoney(t.amount) : fmtMoney(Math.abs(t.amount));
              html += '<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--t-line,rgba(0,0,0,.06));font-size:13px">'+
                '<span>'+icon+' '+sign+'</span><span>'+fmtDateTime(t.createdAt)+'</span><span>'+txStatusBadge(t.status)+'</span></div>';
            });
            html += '</div>';
          }

          html += '<div class="row" style="margin-bottom:12px;gap:6px" id="txFilters">'+
            '<button type="button" class="chip active" data-tx-filter="all">Р’СЃРµ</button>'+
            '<button type="button" class="chip" data-tx-filter="deposit">РџРѕРїРѕР»РЅРµРЅРёСЏ</button>'+
            '<button type="button" class="chip" data-tx-filter="withdraw">Р’С‹РІРѕРґС‹</button>'+
          '</div>';

          if (!allTx.length){
            html += emptyState('Р—РґРµСЃСЊ РїРѕСЏРІРёС‚СЃСЏ РёСЃС‚РѕСЂРёСЏ РїРѕРїРѕР»РЅРµРЅРёР№ Рё РІС‹РІРѕРґРѕРІ');
          } else {
            html += '<div id="txList">'+allTx.map(function(t){
              var icon = t.type === 'deposit' ? 'в†“' : 'в†‘';
              var color = t.type === 'deposit' ? 'var(--green,#1DBF73)' : 'var(--gray,#6B7280)';
              var sign = t.amount > 0 ? '+'+fmtMoney(t.amount) : fmtMoney(Math.abs(t.amount));
              var extra = t.walletAddress ? '<span class="muted small" style="margin-left:8px">'+esc(t.walletAddress.slice(0,10))+'вЂ¦</span>' : '';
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
        } catch(e){ root.innerHTML = emptyState('РћС€РёР±РєР° Р·Р°РіСЂСѓР·РєРё: ' + esc(e.message)); }
      })();
    }
  }

  if (route === 'mytasks'){
    $('#ctaLoginMy')?.addEventListener('click', function(){ showLogin(); });
    $('#btnNewTask')?.addEventListener('click', function(){ requireAuth() && openTaskForm(); });
    $('#btnNewTaskEmpty')?.addEventListener('click', function(){ requireAuth() && openTaskForm(); });
    $$('[data-delete-task]').forEach(function(b){ b.onclick = async function(){
      var id = b.dataset.deleteTask;
      if (!confirm('РЈРґР°Р»РёС‚СЊ Р·Р°РґР°РЅРёРµ?')) return;
      if (await App.deleteTask(id)){ toast('Р—Р°РґР°РЅРёРµ СѓРґР°Р»РµРЅРѕ','success'); render(); }
      else toast('РќРµ СѓРґР°Р»РѕСЃСЊ СѓРґР°Р»РёС‚СЊ','error');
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
      try { await App.moderateJob(parts[0], parts[1]); toast('РЎС‚Р°С‚СѓСЃ Р·Р°РґР°РЅРёСЏ РѕР±РЅРѕРІР»С‘РЅ','success'); render(); }
      catch(e){ toast(e.message,'error'); }
    }; });
    $$('[data-moderate-service]').forEach(function(b){ b.onclick = async function(){
      var parts = b.dataset.moderateService.split('|');
      try { await App.moderateService(parts[0], parts[1]); toast('РЎС‚Р°С‚СѓСЃ СѓСЃР»СѓРіРё РѕР±РЅРѕРІР»С‘РЅ','success'); render(); }
      catch(e){ toast(e.message,'error'); }
    }; });
    document.getElementById('adminUsersWrap')?.addEventListener('click', async function(e){
      var btn = e.target.closest('.admin-action-btn');
      if (!btn) return;
      if (btn.dataset.ban !== undefined){
        if (!confirm('Р—Р°Р±Р»РѕРєРёСЂРѕРІР°С‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ?')) return;
        try { await App.banUser(btn.dataset.ban); toast('РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅ','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.unban !== undefined){
        if (!confirm('Р Р°Р·Р±Р»РѕРєРёСЂРѕРІР°С‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ?')) return;
        try { await App.unbanUser(btn.dataset.unban); toast('РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ СЂР°Р·Р±Р»РѕРєРёСЂРѕРІР°РЅ','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.setrole !== undefined){
        var parts = btn.dataset.setrole.split('|');
        if (!confirm('РЎРјРµРЅРёС‚СЊ СЂРѕР»СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЋ РЅР° В«'+(parts[1]==='freelancer'?'Р¤СЂРёР»Р°РЅСЃРµСЂ':'Р—Р°РєР°Р·С‡РёРє')+'В»?')) return;
        try { await App.setUserRole(parts[0], parts[1]); toast('Р РѕР»СЊ РёР·РјРµРЅРµРЅР°','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.makeadmin !== undefined){
        if (!confirm('РќР°Р·РЅР°С‡РёС‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂРѕРј?')) return;
        try { await App.setUserAdmin(btn.dataset.makeadmin, true); toast('РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ РЅР°Р·РЅР°С‡РµРЅ','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.removeadmin !== undefined){
        if (!confirm('РЎРЅСЏС‚СЊ РїСЂР°РІР° Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂР°?')) return;
        try { await App.setUserAdmin(btn.dataset.removeadmin, false); toast('РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ СЃРЅСЏС‚','success'); render(); }
        catch(e){ toast(e.message,'error'); }
      } else if (btn.dataset.resetbalance !== undefined){
        var uid = btn.dataset.resetbalance;
        var u = App.state.users.find(function(x){ return x.id === uid; });
        if (!confirm('Р’С‹ СѓРІРµСЂРµРЅС‹, С‡С‚Рѕ С…РѕС‚РёС‚Рµ РѕР±РЅСѓР»РёС‚СЊ Р±Р°Р»Р°РЅСЃ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ В«'+(u?esc(u.name):'')+'В»?')) return;
        try { await App.resetUserBalance(uid); toast('Р‘Р°Р»Р°РЅСЃ РѕР±РЅСѓР»С‘РЅ','success'); render(); }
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
          var targetLabel = c.targetType === 'job' ? 'Р—Р°РґР°РЅРёРµ' : c.targetType === 'service' ? 'РЈСЃР»СѓРіР°' : 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ';
          var targetLink = c.targetType === 'job' ? '#task/'+c.targetId : c.targetType === 'service' ? '#service/'+c.targetId : '#profile/'+c.targetId;
          return '<div class="card flat" style="margin-bottom:10px;padding:14px"><div class="between" style="gap:12px;flex-wrap:wrap">'+
            '<div style="flex:1"><div style="font-weight:600">Р–Р°Р»РѕР±Р° РЅР° '+targetLabel.toLowerCase()+'</div>'+
            '<div class="small muted">РћС‚: '+esc(u?u.name:'вЂ”')+' В· '+fmtDateTime(c.createdAt)+'</div>'+
            '<div style="margin:4px 0">'+esc(c.reason)+'</div>'+
            '<div><span class="chip">'+(c.status==='pending'?'РћС‚РєСЂС‹С‚Р°':c.status==='resolved'?'Р РµС€РµРЅР°':'РћС‚РєР»РѕРЅРµРЅР°')+'</span></div></div>'+
            '<div class="row" style="gap:6px;flex-wrap:wrap">'+
            (c.status === 'pending' ? '<button class="btn-primary btn-sm" data-resolve-complaint="'+c.id+'|resolved">Р РµС€РёС‚СЊ</button><button class="btn-outline btn-sm" data-resolve-complaint="'+c.id+'|dismissed">РћС‚РєР»РѕРЅРёС‚СЊ</button>' : '')+
            '<a class="btn-ghost btn-sm" href="'+targetLink+'" data-link>РџРµСЂРµР№С‚Рё</a></div></div></div>';
        }).join('') : emptyState('Р–Р°Р»РѕР± РЅРµС‚');
        $$('[data-resolve-complaint]').forEach(function(b){ b.onclick = async function(){
          var parts = b.dataset.resolveComplaint.split('|');
          try { await App.resolveComplaint(parts[0], parts[1]); toast('РЎС‚Р°С‚СѓСЃ РѕР±РЅРѕРІР»С‘РЅ','success'); render(); }
          catch(e){ toast(e.message,'error'); }
        }; });
        $$('[data-resolve-dispute]').forEach(function(b){ b.onclick = async function(){
          var disputeId = b.dataset.resolveDispute;
          var cs = document.getElementById('cs_'+disputeId);
          var fs = document.getElementById('fs_'+disputeId);
          var clientShare = cs ? Number(cs.value) : 0;
          var freelancerShare = fs ? Number(fs.value) : 0;
          if (clientShare + freelancerShare <= 0){ toast('РЈРєР°Р¶РёС‚Рµ СЃСѓРјРјС‹ СЂР°СЃРїСЂРµРґРµР»РµРЅРёСЏ','error'); return; }
          if (!confirm('Р Р°СЃРїСЂРµРґРµР»РёС‚СЊ СЌСЃРєСЂРѕСѓ: Р·Р°РєР°Р·С‡РёРєСѓ '+fmtMoney(clientShare)+', РёСЃРїРѕР»РЅРёС‚РµР»СЋ '+fmtMoney(freelancerShare)+'?')) return;
          b.disabled = true; b.textContent = 'Р Р°Р·СЂРµС€Р°РµРјвЂ¦';
          try {
            await App.resolveDispute(disputeId, clientShare, freelancerShare);
            toast('РЎРїРѕСЂ СЂР°Р·СЂРµС€С‘РЅ! РЎСЂРµРґСЃС‚РІР° СЂР°СЃРїСЂРµРґРµР»РµРЅС‹.','success');
            render();
          } catch(e){ toast('РћС€РёР±РєР°: '+e.message,'error'); b.disabled = false; b.textContent = 'вљ– Р Р°Р·СЂРµС€РёС‚СЊ СЃРїРѕСЂ'; }
        }; });
      } catch(e){ root.innerHTML = emptyState('РћС€РёР±РєР° Р·Р°РіСЂСѓР·РєРё: ' + esc(e.message)); }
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
            '<div class="small muted">'+esc(u?u.name:'вЂ”')+' В· '+fmtDateTime(w.createdAt)+'</div>'+
            '<div class="small">РљРѕС€РµР»С‘Рє: '+esc(w.walletAddress)+'</div>'+
            '<div><span class="chip" style="background:'+(w.status==='pending'?'#fef3c7':w.status==='completed'?'#d1fae5':'#fee2e2')+'">'+(w.status==='pending'?'РћР¶РёРґР°РµС‚':w.status==='completed'?'Р’С‹РїР»Р°С‡РµРЅ':'РћС‚РєР»РѕРЅС‘РЅ')+'</span></div></div>'+
            '<div class="row" style="gap:6px;flex-wrap:wrap">'+
            (w.status === 'pending' ? '<button class="btn-primary btn-sm" data-approve-wd="'+w.id+'">РџРѕРґС‚РІРµСЂРґРёС‚СЊ РІС‹РїР»Р°С‚Сѓ</button><button class="btn-outline btn-sm" data-reject-wd="'+w.id+'">РћС‚РєР»РѕРЅРёС‚СЊ</button>' : '')+
            '</div></div></div>';
        }).join('') : emptyState('РќРµС‚ Р·Р°РїСЂРѕСЃРѕРІ РЅР° РІС‹РІРѕРґ');
        $$('[data-approve-wd]').forEach(function(b){ b.onclick = async function(){
          if (!confirm('РџРѕРґС‚РІРµСЂРґРёС‚СЊ РІС‹РїР»Р°С‚Сѓ?')) return;
          try { await App.approveWithdrawal(b.dataset.approveWd); toast('Р’С‹РїР»Р°С‚Р° РїРѕРґС‚РІРµСЂР¶РґРµРЅР°','success'); render(); }
          catch(e){ toast(e.message,'error'); }
        }; });
        $$('[data-reject-wd]').forEach(function(b){ b.onclick = async function(){
          if (!confirm('РћС‚РєР»РѕРЅРёС‚СЊ Р·Р°РїСЂРѕСЃ? РЎСЂРµРґСЃС‚РІР° РІРµСЂРЅСѓС‚СЃСЏ РЅР° Р±Р°Р»Р°РЅСЃ.')) return;
          try { await App.rejectWithdrawal(b.dataset.rejectWd); toast('Р—Р°РїСЂРѕСЃ РѕС‚РєР»РѕРЅС‘РЅ','success'); render(); }
          catch(e){ toast(e.message,'error'); }
        }; });
      } catch(e){ root.innerHTML = emptyState('РћС€РёР±РєР° Р·Р°РіСЂСѓР·РєРё: ' + esc(e.message)); }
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
    $('#tavernResetFilter')?.addEventListener('click', function(){ navigate('/tavern'); });
    $('#tavernCreateBtn')?.addEventListener('click', function(){ openTavernCreateModal(); });
    $$('[data-respond]').forEach(function(b){ b.onclick = function(e){
      e.stopPropagation();
      if (!requireAuth()) return;
      var pid = b.dataset.respond;
      var me = App.me();
      if (me && (App._tavernProposals||[]).some(function(p){ return p.projectId === pid && p.freelancerId === me.id; })){
        toast('Р’С‹ СѓР¶Рµ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ РЅР° СЌС‚РѕС‚ РїСЂРѕРµРєС‚','error'); return;
      }
      openTavernRespondModal(pid);
    }; });
    $$('[data-close-project]').forEach(function(b){ b.onclick = async function(e){
      e.stopPropagation();
      var id = b.dataset.closeProject;
      if (!confirm('Р—Р°РєСЂС‹С‚СЊ РїСЂРѕРµРєС‚? РћС‚РєР»РёРєРё Р±РѕР»СЊС€Рµ РЅРµ РїСЂРёРЅРёРјР°СЋС‚СЃСЏ.')) return;
      if (await App.closeTavernProject(id)){ toast('РџСЂРѕРµРєС‚ Р·Р°РєСЂС‹С‚','success'); render(); }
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
        var reason = prompt('РЈРєР°Р¶РёС‚Рµ РїСЂРёС‡РёРЅСѓ Р¶Р°Р»РѕР±С‹:');
        if (!reason || !reason.trim()) return;
        try {
          await App.fileComplaint('tavern_project', pid, reason.trim());
          toast('Р–Р°Р»РѕР±Р° РѕС‚РїСЂР°РІР»РµРЅР°', 'success');
        } catch(err) {
          toast('РћС€РёР±РєР°: ' + esc(err.message), 'error');
        }
      });
    });
    var shareBtn = document.getElementById('shareProjectBtn');
    if (shareBtn){
      shareBtn.addEventListener('click', function(){
        var url = window.location.href;
        var orig = shareBtn.innerHTML;
        navigator.clipboard.writeText(url).then(function(){
          shareBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> РЎРєРѕРїРёСЂРѕРІР°РЅРѕ';
          shareBtn.classList.add('btn-share-success');
          toast('РЎСЃС‹Р»РєР° РЅР° РїСЂРѕРµРєС‚ СЃРєРѕРїРёСЂРѕРІР°РЅР°','success');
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
  openModal('<div class="tavern-respond-modal"><button class="close" data-close>&times;</button><h2>РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° РїСЂРѕРµРєС‚</h2>'+
    '<p class="sub">'+esc(p.title)+' В· Р±СЋРґР¶РµС‚ '+fmtMoney(p.budget)+'</p>'+
    '<p class="small muted">РЎРїРёС€РµС‚СЃСЏ 1 РєРѕРЅРЅРµРєС‚. РЈ РІР°СЃ РѕСЃС‚Р°Р»РѕСЃСЊ: <strong>'+connectsLeft+'</strong></p>'+
    '<form id="tavernRespForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РЎРѕРїСЂРѕРІРѕРґРёС‚РµР»СЊРЅРѕРµ РїРёСЃСЊРјРѕ</label>'+
    '<textarea name="coverLetter" required minlength="10" placeholder="Р Р°СЃСЃРєР°Р¶РёС‚Рµ, РїРѕС‡РµРјСѓ РёРјРµРЅРЅРѕ РІС‹ СЃРїСЂР°РІРёС‚РµСЃСЊ СЃ СЌС‚РёРј РїСЂРѕРµРєС‚РѕРј..."></textarea></div>'+
    '<div class="form-row"><label>Р’Р°С€Р° С†РµРЅР° (в‚Ѕ)</label><input class="input" name="price" type="number" min="0" required placeholder="РќР°РїСЂРёРјРµСЂ: 1500"></div>'+
    '<div class="form-row" style="text-align:right"><button class="btn-primary" type="submit">РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ</button></div></form></div>');
  var form = $('#tavernRespForm');
  if (form){
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      var fd = new FormData(form);
      var data = { coverLetter: (fd.get('coverLetter')||'').toString().trim(), price: Number(fd.get('price')||0) };
      var errs = validateForm({ coverLetter: { required:true, label:'РџРёСЃСЊРјРѕ', minLen:10 }, price: { required:true, label:'Р¦РµРЅР°', fieldType:'money', minVal:1 } }, data);
      if (errs){ applyFieldErrors(form, errs); return; }
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'РћС‚РїСЂР°РІРєР°...';
      var result = await App.respondTavern(projectId, data.coverLetter, data.price);
      btn.disabled = false; btn.textContent = 'РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ';
      if (result.error){ toast(result.error, 'error'); return; }
      toast('Р’С‹ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ РЅР° РїСЂРѕРµРєС‚','success'); closeModal(); render();
    });
  }
}
function openTavernCreateModal(){
  openModal('<div class="tavern-create-modal"><button class="close" data-close>&times;</button><h2>РЎРѕР·РґР°С‚СЊ РїСЂРѕРµРєС‚</h2>'+
    '<form id="tavernCreateForm" onsubmit="event.preventDefault(); return false;"><div class="form-row"><label>РќР°Р·РІР°РЅРёРµ</label><input class="input" name="title" required placeholder="РљСЂР°С‚РєРѕРµ РЅР°Р·РІР°РЅРёРµ РїСЂРѕРµРєС‚Р°"></div>'+
    '<div class="form-row"><label>РћРїРёСЃР°РЅРёРµ</label><textarea class="textarea" name="description" required minlength="20" placeholder="РџРѕРґСЂРѕР±РЅРѕ РѕРїРёС€РёС‚Рµ Р·Р°РґР°С‡Сѓ, С‚СЂРµР±РѕРІР°РЅРёСЏ Рё СѓСЃР»РѕРІРёСЏ..."></textarea></div>'+
    '<div class="form-row"><label>РљР°С‚РµРіРѕСЂРёСЏ</label><select class="select" name="category" required style="background:var(--t-surface-2,#181818);color:var(--t-text,#fff);border:1px solid var(--t-line,#2a2a2a)"><option value="" style="background:#121212;color:#fff">Р’С‹Р±РµСЂРёС‚Рµ РєР°С‚РµРіРѕСЂРёСЋ</option>'+
    CATS.map(function(c){ return '<option value="'+c.id+'" style="background:#121212;color:#fff">'+esc(c.name)+'</option>'; }).join('')+'</select></div>'+
    '<div class="form-row"><label>Р‘СЋРґР¶РµС‚ (в‚Ѕ)</label><input class="input" name="budget" type="number" min="0" placeholder="РќР°РїСЂРёРјРµСЂ: 5000"></div>'+
    '<div class="form-row" style="text-align:right"><button class="btn-primary" type="submit">РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ</button></div></form></div>');
  var form = $('#tavernCreateForm');
  if (form){
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      var fd = new FormData(form);
      var data = { title: (fd.get('title')||'').toString().trim(), description: (fd.get('description')||'').toString().trim(), category: fd.get('category')||'', budget: Number(fd.get('budget')||0) };
      var errs = validateForm({ title: { required:true, label:'РќР°Р·РІР°РЅРёРµ', minLen:5 }, description: { required:true, label:'РћРїРёСЃР°РЅРёРµ', minLen:20 }, budget: { required:true, label:'Р‘СЋРґР¶РµС‚', fieldType:'money', minVal:1 } }, data);
      if (errs){ applyFieldErrors(form, errs); return; }
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'РџСѓР±Р»РёРєР°С†РёСЏ...';
      try {
        var result = await App.createTavernProject({ title: data.title, description: data.description, category: data.category, budget: data.budget });
        btn.disabled = false; btn.textContent = 'РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ';
        toast('РџСЂРѕРµРєС‚ РѕРїСѓР±Р»РёРєРѕРІР°РЅ','success'); closeModal(); navigate('/tavern?view=project&project=' + result.id); render();
      } catch(err){ btn.disabled = false; btn.textContent = 'РћРїСѓР±Р»РёРєРѕРІР°С‚СЊ'; toast('РћС€РёР±РєР°: ' + (err.message||'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ РїСЂРѕРµРєС‚'),'error'); }
    });
  }
}
