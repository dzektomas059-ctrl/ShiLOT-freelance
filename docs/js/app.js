import { sb, PLATFORM_COMMISSION } from './config.min.js?v=38'
import { $, $$, esc, fmtMoney, fmtDate, fmtDateTime, initials, colorFor, uid, fmtAmount, toast, CATS, catName, notFound, emptyState, stars, skeletonCards, urlBase64ToUint8Array, debounce, formatCountdown } from './utils.min.js?v=38'
import { App, fromProfile, fromJob, fromService, fromApplication, fromOrder, fromChat, fromMessage, fromReview, fromProposal, fromPortfolio, fromComplaint, fromWithdrawal, upsertById, removeById, updateCategoryCounters, applyFallbackCounters, showCustomNotification, toggleVoiceRecord, checkConnects, spendConnect, getQuests, incrementQuestProgress, claimQuestReward, changeUserStatus, showQuestsModal, showQuestsModal_impl, validateForm, applyFieldErrors, compressAndConvertImage } from './api.min.js?v=38'
import { ChatController } from './chat-controller.min.js?v=38'
import { viewHome, viewTavern, viewServices, viewTask, viewService, viewProfile, viewMe, meOrders, meServices, meTasks, meResponses, viewInfo, viewOffer, viewMyTasks, viewBookmarks, viewMessages, viewFreelancers, freelancerCard, openModal, closeModal, viewAdmin, viewAdminJobs, viewAdminServices, viewAdminUsers, viewAdminComplaints, viewAdminDisputes, viewAdminWithdrawals, bindAfterRender, openTaskForm, openServiceForm, openTavernCreateModal, openCreateActionModal, openRespondForm, openOrderForm, openPaymentModal, openReviewForm, openDisputeModal, openEditProfile, openPortfolioModal, aviStyle, aviHTML, openLightbox, closeLightbox, trapFocus, enableSheetDragDismiss, openPortfolioLightbox, refreshAutoCloseBanners, INFO_PAGES, viewInfoPage, viewAboutPage, viewCareersPage, viewCasesPage, viewTermsPage, viewPrivacyPage, viewHowItWorksPage, viewFaqPage, viewForClientsPage, viewForFreelancersPage, viewBlogPage, viewMobilePage, viewSupportPage, viewCommunityPage, view404, renderChatMessages, openChatWith } from './ui.min.js?v=38'
import { showLogin, showForgotPassword, showSetNewPassword, showRegister, showRolePrompt, showOnboarding, bindAuthCommon, setErr, clearErrors, requireAuth, loginPrompt } from './auth.min.js?v=38'

function captureReferralCode() {
    let ref = null;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      ref = urlParams.get('ref');
      if (!ref && window.location.hash.includes('?')) {
        const hashParams = new URLSearchParams(window.location.hash.split('?')[1]);
        ref = hashParams.get('ref');
      }
      if (!ref && typeof parsePath === 'function') {
        ref = parsePath()?.params?.ref || null;
      }
    } catch(_) {}
    if (ref) {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(ref)) {
            localStorage.setItem('shilot_referred_by', ref);
            console.log('Referral code captured:', ref);
        }
    }
}
captureReferralCode();
window.addEventListener('hashchange', captureReferralCode);

let _audioCtx = null
let _audioUnlocked = false
function ensureAudioReady(){
  if (_audioCtx) {
    if (_audioCtx.state === 'suspended') _audioCtx.resume()
    return _audioCtx
  }
  try {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)()
    if (!_audioUnlocked) {
      const unlock = () => {
        if (_audioCtx && _audioCtx.state === 'suspended') _audioCtx.resume()
        _audioUnlocked = true
        document.removeEventListener('click', unlock, true)
        document.removeEventListener('keydown', unlock, true)
        document.removeEventListener('touchstart', unlock, true)
      }
      document.addEventListener('click', unlock, true)
      document.addEventListener('keydown', unlock, true)
      document.addEventListener('touchstart', unlock, true)
    }
    return _audioCtx
  } catch(_){ return null }
}
function playNotificationSound(){
  try {
    if (localStorage.getItem('shilot_sound_muted') === '1') return
  } catch(_){}
  try { if (navigator.vibrate) navigator.vibrate(200) } catch(_){}
  try {
    const ctx = ensureAudioReady(); if (!ctx) return
    const now = ctx.currentTime
    const master = ctx.createGain()
    master.gain.value = 0.18
    master.connect(ctx.destination)
    const tones = [
      { freq: 988,  delay: 0,     dur: 0.18 },
      { freq: 1318, delay: 0.10,  dur: 0.20 },
    ]
    const maxDur = Math.max(...tones.map(t => t.delay + t.dur)) + 0.05
    for (const t of tones){
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.setValueAtTime(t.freq, now + t.delay)
      g.gain.setValueAtTime(.0001, now + t.delay)
      g.gain.exponentialRampToValueAtTime(1, now + t.delay + 0.015)
      g.gain.exponentialRampToValueAtTime(.0001, now + t.delay + t.dur)
      o.connect(g); g.connect(master)
      o.start(now + t.delay)
      o.stop(now + t.delay + t.dur + 0.02)
    }
    setTimeout(() => { try { master.disconnect() } catch(_){} }, (maxDur * 1000) + 100)
  } catch(_){}
}

function scheduleRender(){
  if (App._pendingRender) return
  App._pendingRender = setTimeout(() => {
    App._pendingRender = null
    const route = parsePath().route
    try { renderTopActions() } catch(e){}
    try { render() } catch(e){}
  }, 60)
}

function updateMessageBadge(){
  const n = Number(App.state.unread||0)
  const label = n > 99 ? '99+' : String(n)
  const set = (el) => {
    if (!el) return
    el.textContent = label
    el.setAttribute('data-zero', n === 0 ? 'true' : 'false')
  }
  set(document.getElementById('msgBadge'))
  set(document.getElementById('bnMsgBadge'))
  set(document.getElementById('sideMsgBadge'))
}

let _markAllReadTimer = null
let _markAllReadIds = null
function autoMarkNotificationsRead(){
  const me = App.me(); if (!me) return
  if (App.state.notifUnread === 0) return
  if (_markAllReadTimer) clearTimeout(_markAllReadTimer)
  _markAllReadIds = App.state.notifications.filter(n => n && String(n?.userId) === String(me?.id) && !n.read).map(n => n?.id)
  if (!_markAllReadIds.length) return
  App.state.notifUnread = 0
  for (const n of App.state.notifications) n.read = true
  updateNotificationBadge()
  renderNotificationDropdown()
  _markAllReadTimer = setTimeout(async () => {
    _markAllReadTimer = null
    const ids = _markAllReadIds; _markAllReadIds = null
    if (!ids || !ids.length) return
    const { error } = await sb.from('notifications').update({ is_read: true }).in('id', ids)
    if (error){
      for (const n of App.state.notifications){ if (ids.includes(n.id)) n.read = false }
      App.state.notifUnread = ids.length
      _markAllReadIds = null
      updateNotificationBadge()
      renderNotificationDropdown()
      toast('Не удалось отметить уведомления как прочитанные','error')
    }
  }, 300)
}

function updateNotificationBadge(){
  const n = Number(App.state.notifUnread||0)
  const badge = document.getElementById('notifBadge')
  if (!badge) return
  badge.textContent = n > 99 ? '99+' : String(n)
  badge.setAttribute('data-zero', n === 0 ? 'true' : 'false')
}

function renderNotificationDropdown(){
  const dd = document.getElementById('notifDropdown')
  if (!dd) return
  const me = App.me(); if (!me) return
  const notifs = App.getNotifications(50)
  const unread = App.getUnreadNotificationsCount()
  const iconMap = { payment:'💳', message:'💬', order:'📋', proposal:'📝', review:'⭐', system:'🔔' }
  dd.innerHTML = `
    <div class="nd-head">
      <span>Уведомления${unread ? ` (${unread})` : ''}</span>
      ${unread ? '<button id="markAllNotifRead">Все прочитаны</button>' : ''}
    </div>
    ${notifs.length ? notifs.map(n => `
      <div class="notif-item ${n.read?'':'unread'}" data-nid="${n.id}"${n.link ? ' data-nlink="' + esc(n.link) + '"' : ''}>
        <div class="ni-icon ni-${n.type}">${iconMap[n.type]||'🔔'}</div>
        <div class="ni-body">
          <div class="ni-title">${esc(n.title)}</div>
          <div class="ni-text">${esc(n.body)}</div>
          <div class="ni-time">${fmtDateTime(n.createdAt)}</div>
        </div>
      </div>
    `).join('') : '<div class="notif-empty">Нет уведомлений</div>'}
  `
  const markBtn = document.getElementById('markAllNotifRead')
  if (markBtn) markBtn.onclick = () => App.markAllNotificationsRead()
  dd.querySelectorAll('.notif-item').forEach(el => {
    el.onclick = async () => {
      const nid = el.dataset.nid
      const link = el.dataset.nlink
      if (nid) await App.markNotificationRead(nid)
      dd.classList.remove('open')
      if (link) navigate(link.replace(/^#/,''))
    }
  })
}

function updateBalanceWidget(){
  const me = App.me(); if (!me) return
  const a = document.getElementById('balanceAmount')
  if (a) a.innerHTML = `${fmtAmount(me.balance)}<span class="cur"> ₽</span>`
}

function clearUnread(){ App.state.unread = 0; updateMessageBadge() }

function parsePath(){
  var p = location.pathname
  if (typeof _spaBase !== 'undefined' && p.startsWith(_spaBase)) p = p.slice(_spaBase.length)
  p = p.replace(/^\/+/,'').replace(/\/$/,'')
  const isRoot = p === ''
  const normalized = p || 'home'
  const parts = normalized.split('/')
  const route = parts[0] || 'home'
  const param = parts[1] || ''
  const params = Object.fromEntries(new URLSearchParams(location.search))
  return { route, param, params, isRoot }
}

var ROUTE_META = {
  home:      { title: 'ShiLOT — фриланс-маркетплейс', desc: 'ShiLOT — современная платформа для поиска заказов, исполнителей и удаленной работы.' },
  tavern:    { title: 'Таверна проектов — ShiLOT', desc: 'Просматривайте и откликайтесь на проекты в Таверне ShiLOT. Биржа проектов с коннектами.' },
  services:  { title: 'Услуги фрилансеров — ShiLOT', desc: 'Магазин готовых услуг от фрилансеров: дизайн, разработка, маркетинг и многое другое.' },
  task:      { title: 'Задание — ShiLOT', desc: 'Просмотр задания на фриланс-бирже ShiLOT.' },
  service:   { title: 'Услуга — ShiLOT', desc: 'Просмотр услуги фрилансера на ShiLOT.' },
  freelancers: { title: 'Фрилансеры — ShiLOT', desc: 'Каталог фрилансеров на ShiLOT. Найдите исполнителя для вашего проекта.' },
  profile:   { title: 'Профиль — ShiLOT', desc: 'Профиль пользователя на фриланс-маркетплейсе ShiLOT.' },
  me:        { title: 'Личный кабинет — ShiLOT', desc: 'Управляйте профилем, заказами и услугами в личном кабинете ShiLOT.' },
  mytasks:   { title: 'Мои задания — ShiLOT', desc: 'Ваши задания на фриланс-бирже ShiLOT.' },
  messages:  { title: 'Сообщения — ShiLOT', desc: 'Чат и переписка между заказчиками и исполнителями на ShiLOT.' },
  bookmarks: { title: 'Избранное — ShiLOT', desc: 'Сохранённые задания, услуги и профили на ShiLOT.' },
  offer:     { title: 'Предложить услугу — ShiLOT', desc: 'Отправьте предложение исполнителю на ShiLOT.' },
  referral:  { title: 'Партнёрская программа — ShiLOT', desc: 'Приглашайте друзей и зарабатывайте на партнёрской программе ShiLOT.' },
  about:     { title: 'О проекте — ShiLOT', desc: 'Узнайте больше о фриланс-маркетплейсе ShiLOT.' },
  careers:   { title: 'Карьера — ShiLOT', desc: 'Вакансии и карьера в команде ShiLOT.' },
  cases:     { title: 'Кейсы — ShiLOT', desc: 'Примеры выполненных проектов на ShiLOT.' },
  terms:          { title: 'Пользовательское соглашение — ShiLOT', desc: 'Правила использования платформы ShiLOT.' },
  privacy:        { title: 'Политика конфиденциальности — ShiLOT', desc: 'Защита персональных данных на ShiLOT.' },
  'how-it-works':  { title: 'Как это работает — ShiLOT', desc: 'Узнайте, как работает фриланс-маркетплейс ShiLOT.' },
  faq:             { title: 'Вопросы и ответы — ShiLOT', desc: 'Часто задаваемые вопросы о платформе ShiLOT.' },
  'for-clients':   { title: 'Заказчикам — ShiLOT', desc: 'Найдите идеального исполнителя без переплат на ShiLOT.' },
  'for-freelancers': { title: 'Фрилансерам — ShiLOT', desc: 'Зарабатывайте 100% от суммы сделок на ShiLOT.' },
  blog:            { title: 'Блог — ShiLOT', desc: 'Статьи о фрилансе, управлении проектами и истории успеха на ShiLOT.' },
  mobile:          { title: 'Мобильное приложение — ShiLOT', desc: 'Скачайте мобильное приложение ShiLOT для iOS и Android.' },
  support:         { title: 'Служба поддержки — ShiLOT', desc: 'Свяжитесь со службой поддержки ShiLOT.' },
  community:       { title: 'Сообщество — ShiLOT', desc: 'Сообщество фрилансеров и заказчиков ShiLOT.' },
  admin:     { title: 'Админ-панель — ShiLOT', desc: 'Панель управления платформой ShiLOT.' },
  '404':     { title: 'Страница не найдена — ShiLOT', desc: 'Запрашиваемая страница не существует. Вернитесь на главную ShiLOT.' },
};
function setPageMeta(route){
  var m = ROUTE_META[route] || ROUTE_META.home;
  document.title = m.title;
  var descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', m.desc);
  var origin = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'https://shilot.xyz' : location.origin;
  var path = location.pathname || '/';
  if (typeof _spaBase !== 'undefined' && _spaBase && path.startsWith(_spaBase)) path = path.slice(_spaBase.length) || '/';
  var canonicalUrl = origin + (path === '/' ? '/' : path.replace(/\/+$/, ''));
  var setMeta = function(sel, val){ var el = document.querySelector(sel); if (el) el.setAttribute('content', val); };
  var canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) canonicalEl.setAttribute('href', canonicalUrl);
  setMeta('meta[property="og:title"]', m.title);
  setMeta('meta[property="og:description"]', m.desc);
  setMeta('meta[property="og:url"]', canonicalUrl);
  setMeta('meta[name="twitter:title"]', m.title);
  setMeta('meta[name="twitter:description"]', m.desc);
}

function navigate(path, opts){
  if (typeof path === 'number'){ history.go(path); return }
  if (typeof opts === 'boolean') opts = { replace: opts }
  opts = opts || {}
  var full = typeof _spaBase !== 'undefined' ? _spaBase + '/' + path.replace(/^\//,'') : '/' + path.replace(/^\//,'')
  full = full.replace(/\/$/,'') || '/'
  if (full === location.href.replace(location.origin, '').split('#')[0]) return
  if (opts.replace){ history.replaceState(null, '', full) }
  else { history.pushState(null, '', full) }
  render()
}

function render(){
  const { route, param, params, isRoot } = parsePath()
  setPageMeta(route)
  try { if (typeof window.ym === 'function') window.ym(110543133, 'hit', window.location.href) } catch(_){}
  setActiveNav(route)
  try { renderTopActions() } catch(_){}
  const isGuestRoot = !App.me() && route === 'home' && isRoot
  document.body.classList.toggle('auth-landing-mode', isGuestRoot)
  document.body.classList.toggle('is-offer', route === 'offer')
  document.body.classList.toggle('in-chat', route === 'messages')
  document.body.classList.toggle('chat-open', route === 'messages' && !!params.chat)
  var _prevBase = App.state._lastBaseRoute
  if (_prevBase !== route) { window.scrollTo({ top: 0, behavior: 'instant' }) }
  App.state._lastBaseRoute = route
  if (route === 'me' && _prevBase === 'me' && App.me()) {
    switchMeTab(params.tab)
    return
  }
  const app = $('#app')
  let html = ''
  try {
    switch (route){
      case 'home':     html = viewHome({ isGuestRoot }); break
      case 'tavern':   html = viewTavern(params); break
      case 'task':     html = viewTask(param); break
      case 'services': html = viewServices(params); break
      case 'service':  html = viewService(param); break
      case 'messages': html = App.me() ? viewMessages(params.chat) : loginPrompt(); break
      case 'profile':  html = viewProfile(param); break
      case 'me':       html = App.me() ? viewMe(params.tab) : loginPrompt(); break
      case 'bookmarks': html = App.me() ? viewBookmarks() : loginPrompt(); break
      case 'freelancers': html = viewFreelancers(params); break
      case 'mytasks':  html = App.me() ? viewMyTasks() : loginPrompt(); break
      case 'offer':    html = viewOffer(param); break
      case 'recovery': html = '<div class="container"><div class="card" style="text-align:center;padding:40px">Обработка ссылки восстановления…</div></div>'; break
      case 'register': html = viewHome(); break
      case 'admin':    html = (App.me() && App.isAdmin()) ? viewAdmin() : view404(); break
      case 'admin-jobs': html = (App.me() && App.isAdmin()) ? viewAdminJobs() : view404(); break
      case 'admin-services': html = (App.me() && App.isAdmin()) ? viewAdminServices() : view404(); break
      case 'admin-users': html = (App.me() && App.isAdmin()) ? viewAdminUsers() : view404(); break
      case 'admin-complaints': html = (App.me() && App.isAdmin()) ? viewAdminComplaints() : view404(); break
      case 'admin-disputes': html = (App.me() && App.isAdmin()) ? viewAdminDisputes() : view404(); break
      case 'admin-withdrawals': html = (App.me() && App.isAdmin()) ? viewAdminWithdrawals() : view404(); break
      case 'referral': viewInfoPage(route); return
      case 'about': html = typeof viewAboutPage === 'function' ? viewAboutPage() : viewInfo(route); break
      case 'careers': html = typeof viewCareersPage === 'function' ? viewCareersPage() : viewInfo(route); break
      case 'cases': html = typeof viewCasesPage === 'function' ? viewCasesPage() : viewInfo(route); break
      case 'terms': html = typeof viewTermsPage === 'function' ? viewTermsPage() : viewInfo(route); break
      case 'privacy': html = typeof viewPrivacyPage === 'function' ? viewPrivacyPage() : viewInfo(route); break
      case 'how-it-works': html = typeof viewHowItWorksPage === 'function' ? viewHowItWorksPage() : viewInfo(route); break
      case 'faq': html = typeof viewFaqPage === 'function' ? viewFaqPage() : viewInfo(route); break
      case 'for-clients': html = typeof viewForClientsPage === 'function' ? viewForClientsPage() : viewInfo(route); break
      case 'for-freelancers': html = typeof viewForFreelancersPage === 'function' ? viewForFreelancersPage() : viewInfo(route); break
      case 'blog': html = typeof viewBlogPage === 'function' ? viewBlogPage() : viewInfo(route); break
      case 'mobile': html = typeof viewMobilePage === 'function' ? viewMobilePage() : viewInfo(route); break
      case 'support': html = typeof viewSupportPage === 'function' ? viewSupportPage() : viewInfo(route); break
      case 'community': html = typeof viewCommunityPage === 'function' ? viewCommunityPage() : viewInfo(route); break
      case '404': html = view404(); break
      default:
        if (INFO_PAGES[route]){ html = viewInfo(route); if (html === '') return }
        else if (window.INFO_PAGES_DATA && window.INFO_PAGES_DATA[route]) { window.viewInfoPage(route); return }
        else { history.replaceState(null, '', typeof _spaBase !== 'undefined' ? _spaBase + '/404' : '/404'); html = view404() }
    }
  } catch(e){
    html = `<div class="container"><div class="card">Ошибка: ${esc(e.message)}</div></div>`
  }
  app.innerHTML = html
  if (window._appRendered) {
    app.classList.remove('app-enter')
    void app.offsetWidth
    app.classList.add('app-enter')
  }
  try { bindAfterRender(route, param, params) } catch(_){}

  if (!window._chatClickDelegated) {
    window._chatClickDelegated = true
    document.addEventListener('click', function (e) {
      var item = e.target.closest('.chat-item')
      if (!item || !item.dataset.chat) return
      var desiredSearch = '?chat=' + item.dataset.chat
      if (location.search !== desiredSearch) {
        try { navigate('/messages?chat=' + item.dataset.chat) } catch(_){}
      }
    })
  }
}

function switchMeTab(tab){
  var valid = ['orders','services','tasks','responses','transactions']
  var me = App.me()
  if (!tab || !valid.includes(tab)) tab = (me && me.role === 'freelancer') ? 'services' : 'orders'
  $$('.tab').forEach(function(t){ t.classList.toggle('active', t.dataset.tab === tab) })
  var ct = $('#tabContent')
  if (!ct) return
  var myOrders = App.state.orders.filter(function(o){ return o && (String(o?.clientId) === String(me?.id) || String(o?.freelancerId) === String(me?.id)) })
  var myServices = App.state.services.filter(function(s){ return s && String(s?.freelancerId) === String(me?.id) })
  var myTasks = App.state.tasks.filter(function(t){ return t && String(t?.clientId) === String(me?.id) })
  var myResponses = App.state.responses.filter(function(r){ return r && String(r?.freelancerId) === String(me?.id) })
  var html = ''
  if (tab === 'orders')       html = meOrders(myOrders, me)
  else if (tab === 'services')  html = meServices(myServices, me)
  else if (tab === 'tasks')     html = meTasks(myTasks, me)
  else if (tab === 'responses') html = meResponses(myResponses, me)
  else if (tab === 'transactions') html = '<div id="myTransactions"><div class="muted" style="text-align:center;padding:20px">Загрузка...</div></div>'
  ct.innerHTML = html
  if (tab === 'transactions') App.renderTransactions?.()
  if (!ct._meDelegated){
    ct._meDelegated = true
    ;['click','change'].forEach(function(ev){
      ct.addEventListener(ev, function(e){
        var b = e.target.closest('[data-status]'); if (b){ e.preventDefault(); (async function(){
          var parts = b.dataset.status.split('|');
          if (await App.setOrderStatus(parts[0], parts[1])){ toast('Статус обновлён','success'); render(); }
        })(); return }
        b = e.target.closest('[data-accept]'); if (b){ e.preventDefault(); b.disabled = true; (async function(){
          try { if (await App.acceptWork(b.dataset.accept)){ toast('Заказ принят! Средства переведены исполнителю за вычетом комиссии ' + Math.round(PLATFORM_COMMISSION * 100) + '%.','success'); render(); } }
          catch(e2){ toast('Ошибка: ' + e2.message, 'error'); }
          finally { b.disabled = false; }
        })(); return }
        b = e.target.closest('[data-deliver]'); if (b){ e.preventDefault(); b.disabled = true; (async function(){
          try { if (await App.markOrderDone(b.dataset.deliver)) render(); }
          finally { b.disabled = false; }
        })(); return }
        b = e.target.closest('[data-review]'); if (b){ e.preventDefault(); var parts = b.dataset.review.split('|'); openReviewForm(parts[0], parts[1] || 'freelancer'); return }
        b = e.target.closest('[data-msg-user]'); if (b){ e.preventDefault(); openChatWith(b.dataset.msgUser); return }
        b = e.target.closest('[data-pay]'); if (b){ e.preventDefault(); openPaymentModal(b.dataset.pay); return }
        b = e.target.closest('[data-dispute]'); if (b){ e.preventDefault(); openDisputeModal(b.dataset.dispute); return }
        b = e.target.closest('[data-timer]'); if (b){ e.preventDefault(); (async function(){
          var orderId = b.dataset.timer;
          var key = 'timer_' + orderId;
          var activeEntryId = localStorage.getItem(key);
          try {
            if (activeEntryId){ await App.stopTimer(activeEntryId); localStorage.removeItem(key); toast('Таймер остановлен','success'); }
            else { var entry = await App.startTimer(orderId); localStorage.setItem(key, entry.id); toast('Таймер запущен','success'); }
            render();
          } catch(e2){ toast('Ошибка таймера','error'); }
        })(); return }
      })
    })
  }
}

function setActiveNav(route){
  const params = parsePath().params || {}
  const isGaming = route === 'services' && params.cat === 'gaming'
  $$('.sidebar-nav a, .nav a').forEach(a => a.classList.toggle('active', a.dataset.route === route && !(route === 'services' && isGaming)))
  $$('.sidebar-subnav a').forEach(a => {
    const href = a.getAttribute('href') || ''
    if (href.includes('cat=gaming')) a.classList.toggle('active', isGaming)
    else a.classList.toggle('active', a.dataset.route === route)
  })
  $$('#bottomNav a[data-bn-route]').forEach(a => a.classList.toggle('active', a.dataset.bnRoute === route))
}

function updateSidebarCta(me){
  const sideBtn = document.getElementById('sidebarCreateBtn')
  if (sideBtn) {
    sideBtn.onclick = () => {
      if (!App.me()) { showRegister(); return }
      openCreateActionModal()
    }
  }
  const balBtn = document.getElementById('sideBalanceBtn')
  const balVal = document.getElementById('sideBalanceValue')
  const connBtn = document.getElementById('sideConnectsBtn')
  const connVal = document.getElementById('sideConnectsValue')
  const questsBtn = document.getElementById('sideQuestsBtn')
  const adminLink = document.getElementById('sideAdminLink')

  if (balVal) balVal.textContent = me ? `${fmtAmount(me.balance)} ₽` : '0 ₽'
  if (connVal) connVal.textContent = me ? String(me.connectsRemaining ?? 50) : '50'
  if (adminLink) adminLink.classList.toggle('hidden', !(me && me.isAdmin))
  if (balBtn) balBtn.onclick = () => { if (!App.me()) return showLogin(); showDepositModal('crypto') }
  if (connBtn) connBtn.onclick = () => { if (!App.me()) return showLogin(); showQuestsModal() }
  if (questsBtn) questsBtn.onclick = () => { if (!App.me()) return showLogin(); showQuestsModal() }
}

function renderTopActions(){
  const me = App.me(); const root = $('#topActions')
  updateSidebarCta(me)
  if (!me){
    root.innerHTML = `
      <button class="btn-ghost" id="openLogin">Войти</button>
      <button class="btn-primary btn-sm" id="openRegister">Регистрация</button>`
    $('#openLogin').onclick    = () => showLogin()
    $('#openRegister').onclick = () => showRegister()
    return
  }
  const curStatus = me.activity_status || localStorage.getItem('user_activity_status') || 'free'
  const statusLabel = curStatus === 'free' ? 'Свободен' : curStatus === 'busy' ? 'Занят' : 'В игре (Dota 2)'
  const statusDotClass = curStatus === 'free' ? 'free' : curStatus === 'busy' ? 'busy' : 'dota'
  root.innerHTML = `
    <a class="nav-chat" href="/messages" data-link aria-label="Сообщения" id="msgIcon">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      <span>Чат</span>
      <span class="chat-pill" id="msgBadge" data-zero="true">0</span>
    </a>
    <div class="notif-wrap">
      <button class="notif-toggle" id="notifToggle" type="button" aria-label="Уведомления">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span class="notif-badge" id="notifBadge" data-zero="true">0</span>
      </button>
      <div class="notif-dropdown" id="notifDropdown"></div>
    </div>
    ${me.role === 'freelancer' ? `<div class="connects-widget" title="Коннекты">
      <svg class="connects-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
      <span class="connects-count" id="connectsCount">${me.connectsRemaining ?? 50}</span>
    </div>` : ''}
    <button class="quests-trigger" id="questsTrigger" type="button" title="Ежедневные квесты" aria-label="Квесты">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
    </button>
    <button class="balance-widget" id="balanceTrigger" type="button">
      <span class="coin" aria-hidden="true">₽</span>
      <span class="amount" id="balanceAmount">${fmtAmount(me.balance)}<span class="cur"> ₽</span></span>
    </button>
    <div class="user-menu">
      <button class="user-trigger" id="userTrigger">
        ${aviHTML(me)}
        <span style="font-weight:500">${esc(me.name.split(' ')[0]||'я')}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>
      </button>
      <div class="dropdown" id="userDropdown">
        <a href="/mytasks" data-link>Мои задания</a>
        <a href="/bookmarks" data-link>Избранное</a>
        <a href="/profile/${me.id}" data-link>Мой профиль</a>
        <a href="/messages" data-link>Сообщения</a>
        ${me.isAdmin ? `<a href="/admin" data-link>Админ-панель</a>` : ''}
        <div class="divider"></div>
        ${me.role === 'freelancer' ? `
        <div class="custom-status-select-container" id="statusSelectContainer">
          <button class="status-select-trigger" type="button">
            <span class="status-dot-indicator ${statusDotClass}"></span>
            <span class="status-trigger-text">${statusLabel}</span>
            <svg class="status-select-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <div class="status-select-options">
            <div class="status-select-option" data-status="free">
              <span class="status-dot free"></span>
              <span>Свободен</span>
            </div>
            <div class="status-select-option" data-status="busy">
              <span class="status-dot busy"></span>
              <span>Занят</span>
            </div>
            <div class="status-select-option" data-status="dota">
              <span class="status-dot dota"></span>
              <span>В игре (Dota 2)</span>
            </div>
          </div>
        </div>` : ''}

        <button id="doLogout">Выйти</button>
      </div>
    </div>`
  updateMessageBadge()
  updateBalanceWidget()
  updateNotificationBadge()
  renderNotificationDropdown()
  const nToggle = document.getElementById('notifToggle')
  const nDropdown = document.getElementById('notifDropdown')
  if (nToggle && nDropdown){
    nToggle.onclick = e => {
      e.stopPropagation()
      const open = nDropdown.classList.toggle('open')
      nToggle.setAttribute('aria-expanded', open ? 'true' : 'false')
      if (open){ renderNotificationDropdown(); autoMarkNotificationsRead() }
      const closeNotif = () => {
        nDropdown.classList.remove('open')
        nToggle.setAttribute('aria-expanded','false')
        document.removeEventListener('click', closeNotif)
      }
      document.addEventListener('click', closeNotif, { once: true })
    }
  }
  const qTrig = document.getElementById('questsTrigger')
  if (qTrig) qTrig.onclick = () => showQuestsModal()
  const trig = $('#userTrigger'), dd = $('#userDropdown')
  const balTrig = $('#balanceTrigger')
  function armClose(triggerEl, dropdownEl){
    if (!dropdownEl) return
    setTimeout(() => {
      const onOutside = (e) => {
        if (!dropdownEl.contains(e.target) && e.target !== triggerEl){
          dropdownEl.classList.remove('open')
          if (triggerEl && triggerEl.setAttribute) triggerEl.setAttribute('aria-expanded','false')
          document.removeEventListener('click', onOutside)
        }
      }
      document.addEventListener('click', onOutside)
    }, 0)
  }
  trig.onclick = e => {
    e.stopPropagation()
    const open = dd.classList.toggle('open')
    if (open) armClose(trig, dd)
  }
  if (balTrig) balTrig.onclick = e => { e.stopPropagation(); showDepositModal('crypto') }
  $('#doLogout').onclick = (e) => {
    e.preventDefault(); e.stopPropagation()
    e.currentTarget.disabled = true
    e.currentTarget.textContent = 'Выходим…'
    try { App.logout() } catch(_){}
    window.location.replace('/')
    setTimeout(() => { try { window.location.reload() } catch(_){} }, 50)
  }
}

function showDepositModal(tab){
  const me = App.me(); if (!me){ toast('Войдите в аккаунт','error'); showLogin(); return }
  const activeTab = tab || 'crypto'
  const USDC_RATE = window._paygateRate || 90
  const tabs = [
    { key:'crypto',  label:'Криптовалюта', icon:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-4v3h4.5a1.5 1.5 0 0 1 0 3H9.5"/><path d="M12 6v2m0 8v2"/></svg>' },
    { key:'withdraw', label:'Вывести', icon:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>' },
  ]
  const tabHtml = tabs.map(t =>
    `<button type="button" class="wallet-tab ${t.key === activeTab ? 'active' : ''}" data-tab="${t.key}">${t.icon}<span>${t.label}</span></button>`
  ).join('')
  const titleText = activeTab === 'withdraw' ? 'Вывод средств' : 'Пополнение баланса'
  openModal(`
    <button class="close" data-close aria-label="Закрыть">&times;</button>
    <h2 id="walletModalTitle">${titleText}</h2>
    <p class="sub">Баланс: <b>${fmtAmount(me.balance)} ₽</b></p>
    <div id="walletResumeContainer"></div>
    <div class="wallet-tabs">${tabHtml}</div>
    <form id="balForm">
      <div class="wallet-section" id="walletSection">
        <div class="form-row">
          <label id="balAmountLabel">Сумма${activeTab === 'crypto' ? ', ₽ <span class="muted small">(мин. 180 ₽)</span>' : ', ₽'}</label>
          <input class="input" type="number" name="amount" min="2" step="1" required
            placeholder="180" autocomplete="off" id="balAmount">
          <div class="err" data-err="amount"></div>
        </div>
        <div class="wallet-conversion" id="conversionHint">
          ${activeTab === 'crypto' ? '≈ 0.00 USDC к оплате (курс 90 ₽/USD)' : '≈ 0.00 USDC (Polygon) после обработки'}
        </div>
        <div id="withdrawWalletRow" class="form-row" style="display:${activeTab === 'withdraw' ? 'block' : 'none'}">
          <label>Адрес кошелька USDC (Polygon)</label>
          <input class="input" name="wallet_address" placeholder="0x..." autocomplete="off">
          <div class="muted small">Укажите адрес вашего USDC-кошелька в сети Polygon</div>
          <div class="err" data-err="wallet_address"></div>
        </div>
        <div class="wallet-chips" id="balChips">
          ${activeTab === 'crypto'
            ? [180,450,900,1800].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} ₽</button>`).join('')
            : [1000,5000,10000,50000].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} ₽</button>`).join('')}
        </div>
        <button class="wallet-btn wallet-btn-secondary" type="submit" data-mode="${activeTab === 'crypto' ? 'crypto' : 'withdraw'}" id="walletSubmit">
          ${activeTab === 'crypto' ? 'Пополнить' : 'Отправить запрос'}
        </button>
        ${activeTab === 'withdraw' ? '<p style="margin:12px 0 0;font-size:12px;color:var(--t-muted);text-align:center;line-height:1.5">Заявки на вывод обрабатываются администратором вручную в течение 24 часов. Минимальная сумма вывода — 1000 ₽.</p>' : ''}
      </div>
    </form>
    <div class="wallet-recent" id="walletRecent" style="margin-top:16px"></div>
    <div class="wallet-status" id="cryptoStatus" style="display:none">
      <div id="pgSkeleton">
        <div class="skel skel-sq"></div>
        <div class="skel skel-addr-bar"></div>
      </div>
      <div id="pgContent" style="display:none">
        <div id="pgQrWrap" style="display:none;justify-content:center;align-items:center;width:100%;margin:16px 0"><img id="pgQr" style="margin:0 auto;display:block;border-radius:14px;background:#fff;padding:10px;width:180px;height:180px;border:1px solid var(--t-line);box-shadow:var(--shadow-md)" alt="QR Code"></div>
        <p id="pgAddressLabel" style="font-size:13px;color:var(--t-muted);margin-bottom:6px">Отправьте USDC на этот адрес (Polygon):</p>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px">
          <input class="input" id="pgAddress" readonly style="flex:1;font-family:monospace;font-size:13px;background:var(--t-surface-2);cursor:text;user-select:all">
          <button class="wallet-chip" id="pgCopyBtn" type="button" title="Копировать" disabled>Копировать</button>
        </div>
        <p style="font-size:12px;color:var(--t-muted);line-height:1.5" id="pgAmountLine">Сумма: — USDC · Сеть: Polygon</p>
        <p style="font-size:12px;color:var(--t-muted);line-height:1.5" id="pgExpiryLine"></p>
        <p style="font-size:12px;color:var(--t-muted);text-align:center;line-height:1.5;margin-top:8px">После отправки средства поступят на баланс автоматически в течение нескольких минут.</p>
      </div>
    </div>
  `, 'wallet-modal')
  $('#modalRoot [data-close]').onclick = closeModal;
  const form = $('#balForm')
  const section = $('#walletSection')
  const cryptoStatus = $('#cryptoStatus')
  const pgSkeleton = $('#pgSkeleton')
  const pgContent = $('#pgContent')
  const pgAddress = $('#pgAddress')
  const pgCopyBtn = $('#pgCopyBtn')
  const pgAmountLine = $('#pgAmountLine')
  const pgExpiryLine = $('#pgExpiryLine')
  const balAmount = $('#balAmount')
  const conversionHint = $('#conversionHint')
  const chips = $('#balChips')
  const submitBtn = $('#walletSubmit')

  function updateConversion(val){
    const n = Number(val) || 0
    if (conversionHint){
      const isCrypto = Array.from(document.querySelectorAll('.wallet-tab.active')).some(b => b.dataset.tab === 'crypto')
      const isWd = Array.from(document.querySelectorAll('.wallet-tab.active')).some(b => b.dataset.tab === 'withdraw')
      if (isCrypto){
        conversionHint.textContent = `≈ ${(n / USDC_RATE).toFixed(2)} USDC к оплате (курс 90 ₽/USD)`
        conversionHint.style.display = 'block'
      } else if (isWd){
        conversionHint.textContent = `≈ ${(n / USDC_RATE).toFixed(2)} USDC (Polygon) после обработки`
        conversionHint.style.display = 'block'
      } else {
        conversionHint.style.display = 'none'
      }
    }
  }

  function switchTab(key){
    section.style.opacity = '0'
    section.style.transform = 'translateY(8px)'
    setTimeout(() => {
      const isWd = key === 'withdraw'
      const title = document.getElementById('walletModalTitle')
      if (title) title.textContent = isWd ? 'Вывод средств' : 'Пополнение баланса'
      const walletRow = $('#withdrawWalletRow')
      if (walletRow) walletRow.style.display = isWd ? 'block' : 'none'
      if (form.wallet_address){
        form.wallet_address.value = ''
        const errDiv = form.querySelector('[data-err="wallet_address"]')
        if (errDiv) errDiv.textContent = ''
        submitBtn.disabled = false
      }
      const label = document.getElementById('balAmountLabel')
      label.innerHTML = key === 'crypto' ? 'Сумма, ₽ <span class="muted small">(мин. 180 ₽)</span>' : 'Сумма, ₽'
      balAmount.placeholder = key === 'crypto' ? '180' : '1000'
      balAmount.value = ''
      chips.innerHTML = key === 'crypto'
        ? [180,450,900,1800].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} ₽</button>`).join('')
        : [1000,5000,10000,50000].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} ₽</button>`).join('')
      submitBtn.dataset.mode = key === 'crypto' ? 'crypto' : 'withdraw'
      submitBtn.textContent = key === 'crypto' ? 'Пополнить' : 'Отправить запрос'
      submitBtn.className = 'wallet-btn wallet-btn-secondary'
      conversionHint.style.display = 'none'
      chips.querySelectorAll('[data-quick]').forEach(b => {
        b.onclick = () => { balAmount.value = b.dataset.quick; balAmount.focus(); updateConversion(b.dataset.quick) }
      })
      bindChipQuickClicks()
      const footerHint = section.querySelector('p:last-child')
      if (isWd && !footerHint){
        const p = document.createElement('p')
        p.style.cssText = 'margin:12px 0 0;font-size:12px;color:var(--t-muted);text-align:center;line-height:1.5'
        p.textContent = 'Заявки на вывод обрабатываются администратором вручную в течение 24 часов. Минимальная сумма вывода — 1000 ₽.'
        submitBtn.after(p)
      } else if (!isWd && footerHint && footerHint.matches('p:last-child')){
        footerHint.remove()
      }
      if (!isWd) checkPendingResume()
      section.style.opacity = '1'
      section.style.transform = 'translateY(0)'
      loadRecentOps()
    }, 150)
  }

  function bindChipQuickClicks(){
    chips.querySelectorAll('[data-quick]').forEach(b => {
      b.onclick = () => { balAmount.value = b.dataset.quick; balAmount.focus(); updateConversion(b.dataset.quick) }
    })
  }

  $$('.wallet-tab').forEach(btn => {
    btn.onclick = () => {
      $$('.wallet-tab').forEach(b => b.classList.remove('active'))
      btn.classList.add('active')
      cryptoStatus.style.display = 'none'
      section.style.display = 'block'
      switchTab(btn.dataset.tab)
    }
  })

  balAmount.addEventListener('input', function(){ updateConversion(this.value) })

  const WALLET_RE = /^0x[a-fA-F0-9]{40}$/
  function validateWalletAddress(){
    const errDiv = form.querySelector('[data-err="wallet_address"]')
    const wa = form.wallet_address ? form.wallet_address.value.trim() : ''
    if (!wa || !submitBtn.dataset.mode || submitBtn.dataset.mode !== 'withdraw'){
      form.wallet_address?.classList.remove('error')
      return
    }
    if (!WALLET_RE.test(wa)){
      errDiv.textContent = 'Пожалуйста, введите корректный адрес кошелька в сети Polygon (формат: 0x...)'
      form.wallet_address?.classList.add('error')
      submitBtn.disabled = true
    } else {
      errDiv.textContent = ''
      form.wallet_address?.classList.remove('error')
      submitBtn.disabled = false
    }
  }
  if (form.wallet_address){
    form.wallet_address.addEventListener('input', validateWalletAddress)
  }

  bindChipQuickClicks()

  async function loadRecentOps(){
    const recentDiv = $('#walletRecent')
    if (!recentDiv) return
    try {
      const [wds, dps] = await Promise.all([
        App.getMyWithdrawals(),
        App.getMyDeposits(),
      ])
      const isCrypto = Array.from(document.querySelectorAll('.wallet-tab.active')).some(b => b.dataset.tab === 'crypto')
      const items = isCrypto ? dps.slice(0, 5) : wds.slice(0, 5)
      if (!items.length){ recentDiv.innerHTML = ''; return }
      const title = isCrypto ? 'Пополнения' : 'Выводы'
      recentDiv.innerHTML = `<div class="wallet-recent-header" style="font-size:12px;font-weight:700;color:var(--t-muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:.04em">Недавние ${title.toLowerCase()}</div>` +
        items.map(t => {
          const icon = isCrypto ? '↓' : '↑'
          const color = isCrypto ? 'var(--green)' : 'var(--t-muted)'
          const sign = fmtMoney(t.amount)
          const statusMap = { pending:'Ожидает', paid:'Зачислено', completed:'Выплачен', rejected:'Отклонён', failed:'Ошибка', expired:'Истёк' }
          return `<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--t-line);font-size:12px">
            <span style="color:${color};font-weight:600">${icon} ${sign}</span>
            <span style="color:var(--t-muted);font-size:11px">${fmtDateTime(t.createdAt)}</span>
            <span style="color:var(--t-text);font-weight:500">${statusMap[t.status]||'—'}</span>
          </div>`
        }).join('') +
        `<div style="text-align:center;margin-top:8px"><a href="/me?tab=transactions" data-link style="font-size:12px;font-weight:600;color:var(--green)">Смотреть всё →</a></div>`
    } catch(_){ recentDiv.innerHTML = '' }
  }
  loadRecentOps()
  setTimeout(() => checkPendingResume(), 0)

  form.addEventListener('submit', async e => {
    e.preventDefault()
    const amount = Number(new FormData(form).get('amount'))
    const m = submitBtn.dataset.mode
    clearErrors(form)
    if (!Number.isFinite(amount) || amount <= 0){ return setErr(form,'amount','Введите положительную сумму') }
    if (m === 'crypto' && (amount < 180 || amount > 9000000)){ return setErr(form,'amount','Сумма от 180 до 9 000 000 ₽') }
    if (m === 'withdraw' && amount > Number(me.balance||0)){ return setErr(form,'amount','Недостаточно средств') }
    const old = submitBtn.textContent
    submitBtn.disabled = true
      if (m === 'crypto'){ section.style.display = 'none'; cryptoStatus.style.display = 'block' }
    try {
      if (m === 'crypto'){
        const payment = await App.createPayGatePayment(amount)
        try { localStorage.setItem('pg_deposit_pending', payment.id) } catch(_){}
        if (pgSkeleton) pgSkeleton.style.display = 'none'
        if (pgContent) pgContent.style.display = 'block'
        if (pgAddress) pgAddress.value = payment.payin_address
        const qrImg1 = document.getElementById('pgQr');
        const qrWrap1 = document.getElementById('pgQrWrap');
        if (qrImg1 && qrWrap1 && payment.payin_address) {
          qrImg1.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(payment.payin_address);
          qrWrap1.style.display = 'flex';
        }
        if (pgCopyBtn) pgCopyBtn.disabled = false
        if (pgAmountLine) pgAmountLine.innerHTML = 'Сумма: <b>' + (payment.quoted_usdc_amount || '—') + ' USDC</b> · Сеть: <b>Polygon</b>'
        if (pgExpiryLine && payment.expires_at) pgExpiryLine.textContent = '⏳ Истекает: ' + fmtDateTime(new Date(payment.expires_at).getTime())
        return
      } else {
        const wa = form.wallet_address ? form.wallet_address.value.trim() : ''
        if (!wa){ submitBtn.disabled = false; submitBtn.textContent = old; return setErr(form,'wallet_address','Укажите адрес кошелька USDC (Polygon)') }
        if (!WALLET_RE.test(wa)){ submitBtn.disabled = false; submitBtn.textContent = old; return setErr(form,'wallet_address','Введите корректный адрес кошелька Polygon (начинается с 0x и содержит 42 символа)') }
        const result = await App.requestWithdrawal(amount, wa)
        closeModal()
        updateBalanceWidget()
        toast(`Запрос на вывод ${fmtAmount(amount)} ₽ отправлен. Статус: ожидает подтверждения.`,'success')
      }
    } catch(err){
      section.style.display = 'block'; cryptoStatus.style.display = 'none'
      setErr(form,'amount', (err && err.message) || 'Ошибка операции')
      submitBtn.disabled = false; submitBtn.textContent = old
    }
  })

  let _resumeTimer = null
  let _resumePayment = null

  async function checkPendingResume(){
    const container = $('#walletResumeContainer')
    if (!container) return
    const pendingId = localStorage.getItem('pg_deposit_pending')
    if (!pendingId) { container.innerHTML = ''; return }
    try {
      const { data: pm } = await sb.from('paygate_payments')
        .select('id, status, payin_address, quoted_usdc_amount, source_amount, source_currency, exchange_rate, coin, network, expires_at, created_at')
        .eq('id', pendingId).single()
      if (pm && pm.status === 'pending' && (!pm.expires_at || new Date(pm.expires_at) > new Date())) {
        _resumePayment = pm
        buildResumeCard(container, pm)
      } else {
        try { localStorage.removeItem('pg_deposit_pending'); try { localStorage.removeItem('pg_payment_' + pendingId) } catch(_){} } catch(_){}
        container.innerHTML = ''
      }
    } catch(_){ container.innerHTML = '' }
  }

  function buildResumeCard(container, pm){
    const expiresMs = pm.expires_at ? new Date(pm.expires_at).getTime() : 0
    const nowMs = Date.now()
    const remaining = Math.max(0, expiresMs - nowMs)
    container.innerHTML = resumeCardHTML(pm, remaining)
    const continueBtn = document.getElementById('continuePendingPayment')
    const cancelBtn = document.getElementById('cancelPendingPayment')
    if (continueBtn) continueBtn.onclick = () => openExistingPayment(pm)
    if (cancelBtn) cancelBtn.onclick = () => showCancelConfirm(pm, container)
    if (_resumeTimer) clearInterval(_resumeTimer)
    _resumeTimer = setInterval(() => {
      const timerEl = document.getElementById('pendingPaymentTimer')
      if (!timerEl) { clearInterval(_resumeTimer); _resumeTimer = null; return }
      const left = Math.max(0, expiresMs - Date.now())
      const mins = Math.floor(left / 60000)
      const secs = Math.floor((left % 60000) / 1000)
      if (left <= 0) {
        timerEl.textContent = 'Истёк'
        timerEl.className = 'wallet-payment-resume__timer-value is-expired'
        clearInterval(_resumeTimer)
        _resumeTimer = null
        return
      }
      timerEl.textContent = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0')
      timerEl.className = 'wallet-payment-resume__timer-value' + (mins < 1 ? ' is-warning' : '')
    }, 1000)
  }

  function resumeCardHTML(pm, remaining){
    const mins = Math.floor(remaining / 60000)
    const secs = Math.floor((remaining % 60000) / 1000)
    const timerText = remaining > 0 ? String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0') : 'Истёк'
    const timerCls = remaining <= 0 ? ' is-expired' : (mins < 1 ? ' is-warning' : '')
    return '<div class="wallet-payment-resume" id="walletPaymentResume">' +
      '<div class="wallet-payment-resume__icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' +
        '</svg>' +
      '</div>' +
      '<div class="wallet-payment-resume__body">' +
        '<div class="wallet-payment-resume__top">' +
          '<strong class="wallet-payment-resume__title">Платёж ожидает оплаты</strong>' +
          '<span class="wallet-payment-resume__status">Ожидает</span>' +
        '</div>' +
        '<p class="wallet-payment-resume__description">Переведите точную сумму USDC на созданный адрес.</p>' +
        '<div class="wallet-payment-resume__details">' +
          '<div class="wallet-payment-resume__detail-item">' +
            '<span class="wallet-payment-resume__detail-label">К оплате</span>' +
            '<b class="wallet-payment-resume__detail-value wallet-payment-resume__amount-value" id="pendingPaymentAmount">' + (pm.quoted_usdc_amount || '—') + ' USDC</b>' +
          '</div>' +
          '<div class="wallet-payment-resume__detail-item">' +
            '<span class="wallet-payment-resume__detail-label">Осталось</span>' +
            '<b class="wallet-payment-resume__detail-value' + timerCls + '" id="pendingPaymentTimer">' + timerText + '</b>' +
          '</div>' +
        '</div>' +
        '<div class="wallet-payment-resume__actions" id="resumeActions">' +
          '<button type="button" class="wallet-payment-resume__continue" id="continuePendingPayment">Продолжить оплату</button>' +
          '<button type="button" class="wallet-payment-resume__cancel" id="cancelPendingPayment">Отменить заявку</button>' +
        '</div>' +
        '<p class="wallet-payment-resume__warning">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>' +
          'Если вы уже отправили USDC, дождитесь подтверждения сети.' +
        '</p>' +
      '</div>' +
    '</div>'
  }

  function openExistingPayment(pm){
    section.style.display = 'none'
    cryptoStatus.style.display = 'block'
    pgSkeleton.style.display = 'none'
    pgContent.style.display = 'block'
    if (pgAddress) pgAddress.value = pm.payin_address || ''
    const qrImg2 = document.getElementById('pgQr');
    const qrWrap2 = document.getElementById('pgQrWrap');
    if (qrImg2 && qrWrap2 && pm.payin_address) {
      qrImg2.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(pm.payin_address);
      qrWrap2.style.display = 'flex';
    }
    if (pgCopyBtn) pgCopyBtn.disabled = false
    if (pgAmountLine) pgAmountLine.innerHTML = 'Сумма: <b>' + (pm.quoted_usdc_amount || '—') + ' USDC</b> · Сеть: <b>Polygon</b>'
    if (pgExpiryLine && pm.expires_at) pgExpiryLine.textContent = '⏳ Истекает: ' + fmtDateTime(new Date(pm.expires_at).getTime())
  }

  function showCancelConfirm(pm, container){
    container.innerHTML =
      '<div class="wallet-payment-resume" id="walletPaymentResume">' +
        '<div class="wallet-payment-resume__body">' +
          '<div class="wallet-payment-resume-confirm-title">Отменить заявку?</div>' +
          '<p class="wallet-payment-resume-confirm-text">Если перевод уже отправлен, лучше дождаться подтверждения сети.</p>' +
          '<div class="wallet-payment-resume-confirm-actions">' +
            '<button type="button" class="wallet-payment-resume-confirm-back" id="cancelConfirmBack">Назад</button>' +
            '<button type="button" class="wallet-payment-resume-confirm-yes" id="cancelConfirmYes">Да, отменить</button>' +
          '</div>' +
          '<div class="wallet-payment-resume-error" id="cancelError"></div>' +
        '</div>' +
      '</div>'
    document.getElementById('cancelConfirmBack').onclick = () => buildResumeCard(container, pm)
    document.getElementById('cancelConfirmYes').onclick = async () => {
      const yesBtn = document.getElementById('cancelConfirmYes')
      const backBtn = document.getElementById('cancelConfirmBack')
      yesBtn.disabled = true
      backBtn.disabled = true
      yesBtn.textContent = 'Отменяем…'
      try {
        const { error } = await sb.from('paygate_payments').update({ status: 'cancelled' }).eq('id', pm.id)
        if (error) throw error
        try { localStorage.removeItem('pg_deposit_pending'); try { localStorage.removeItem('pg_payment_' + pm.id) } catch(_){} } catch(_){}
        if (_resumeTimer) { clearInterval(_resumeTimer); _resumeTimer = null }
        container.innerHTML = ''
        section.style.display = 'block'
        toast('Заявка на пополнение отменена', 'success')
      } catch(err) {
        const errEl = document.getElementById('cancelError')
        if (errEl) errEl.textContent = err?.message || 'Ошибка отмены'
        yesBtn.disabled = false
        backBtn.disabled = false
        yesBtn.textContent = 'Да, отменить'
      }
    }
  }
}

const THEME_KEYS = ['light','dark','auto']
const THEME_META = {
  light:  { color:'#F4F7FB' },
  dark:   { color:'#090F1A' },
  auto:   { color:'#0D9488' },
}

function resolveSystemTheme(){
  return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'
}

function applyTheme(theme){
  if (THEME_KEYS.indexOf(theme) < 0) theme = 'light'
  const resolved = theme === 'auto' ? resolveSystemTheme() : theme
  document.documentElement.setAttribute('data-theme', resolved)
  try { localStorage.setItem('shilot_theme', theme) } catch(_){}
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', (THEME_META[resolved] && THEME_META[resolved].color) || '#0D9488')
  document.querySelectorAll('.theme-dropdown .opt').forEach(el => {
    el.classList.toggle('active', el.dataset.themeKey === theme)
  })
  document.querySelectorAll('[data-guest-theme]').forEach(el => {
    el.classList.toggle('active', el.dataset.guestTheme === theme)
  })
  const sideThemeBtn = document.getElementById('sideThemeBtn')
  if (sideThemeBtn){
    const isDark = resolved === 'dark'
    sideThemeBtn.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему')
    sideThemeBtn.setAttribute('title', isDark ? 'Включить светлую тему' : 'Включить тёмную тему')
    sideThemeBtn.innerHTML = isDark
      ? '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>'
      : '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
  }
}
window._applyTheme = applyTheme
window._getTheme = () => {
  try {
    const t = localStorage.getItem('shilot_theme')
    return THEME_KEYS.indexOf(t) >= 0 ? t : 'light'
  } catch(_) { return 'light' }
}

function initTheme(){
  let saved = null
  try { saved = localStorage.getItem('shilot_theme') } catch(_){}
  if (THEME_KEYS.indexOf(saved) < 0){
    saved = 'light'
  }
  applyTheme(saved)
  const sideThemeBtn = document.getElementById('sideThemeBtn')
  if (sideThemeBtn){
    sideThemeBtn.addEventListener('click', () => {
      const curResolved = document.documentElement.getAttribute('data-theme') || 'light'
      applyTheme(curResolved === 'dark' ? 'light' : 'dark')
    })
  }
  const btn = document.getElementById('themeToggle')
  const dd  = document.getElementById('themeDropdown')
  if (!btn || !dd) return
  btn.addEventListener('click', e => {
    e.stopPropagation()
    const open = dd.classList.toggle('open')
    btn.setAttribute('aria-expanded', open ? 'true' : 'false')
  })
  dd.addEventListener('click', e => {
    const opt = e.target.closest('.opt')
    if (!opt) return
    e.stopPropagation()
    applyTheme(opt.dataset.themeKey)
    dd.classList.remove('open')
    btn.setAttribute('aria-expanded','false')
  })
  document.addEventListener('click', e => {
    if (!dd.contains(e.target) && e.target !== btn){
      dd.classList.remove('open')
      btn.setAttribute('aria-expanded','false')
    }
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape'){ dd.classList.remove('open'); btn.setAttribute('aria-expanded','false') }
  })
}

function applyBottomNav(){
  const isMobile = window.matchMedia('(max-width: 900px)').matches
  const loggedIn = !!App.me()
  const bn = document.getElementById('bottomNav')
  if (!bn) return
  const show = isMobile && loggedIn
  bn.hidden = !show
  document.body.classList.toggle('has-bn', show)
}

const debouncedRender = debounce(render, 300)

function handleBookmarkClick(el){
  const val = el.dataset.bookmark
  if (!val) return
  const idx = val.indexOf('|')
  if (idx < 0) return
  const type = val.slice(0, idx)
  const id = val.slice(idx + 1)
  if (!requireAuth()) return
  ;(async () => {
    const wasOn = el.classList.contains('on')
    el.classList.toggle('on')
    el.textContent = wasOn ? '☆' : '★'
    el.title = wasOn ? 'В избранное' : 'В избранном'
    try {
      const nowOn = await App.toggleBookmark(type, id)
      if (nowOn === wasOn){
        el.classList.toggle('on')
        el.textContent = nowOn ? '☆' : '★'
        el.title = nowOn ? 'В избранное' : 'В избранном'
      }
      toast(nowOn ? 'Добавлено в избранное' : 'Удалено из избранного', 'success')
      if ($('#app')?.querySelector('.page-title h1')?.textContent === 'Избранное' && !nowOn){
        const listCard = el.closest('[data-task], [data-service], .card.flat')
        if (listCard) listCard.remove()
        const remaining = $('#app')?.querySelectorAll('[data-task], [data-service], .card.flat')?.length
        if (!remaining && $('#app')){
          const cont = $('#app')?.querySelector('.container')
          if (cont) cont.innerHTML = `<div class="page-title"><h1>Избранное</h1></div>${emptyState('У вас пока нет избранных записей. Нажимайте ☆ на заданиях, услугах и профилях, чтобы добавить их сюда.')}`
        }
      }
    } catch(err){
      el.classList.toggle('on')
      el.textContent = wasOn ? '★' : '☆'
      el.title = wasOn ? 'В избранном' : 'В избранное'
      toast(err.message || 'Ошибка', 'error')
    }
  })()
}

window.handleBookmarkClick = handleBookmarkClick

// ChatView replaced by ChatController in chat-controller.js
window.App = App; window.sb = sb
window.playNotificationSound = playNotificationSound
window.claimQuestReward = claimQuestReward
window.showQuestsModal = showQuestsModal
window.toggleVoiceRecord = toggleVoiceRecord
window.changeUserStatus = changeUserStatus
window.render = render
window.debouncedRender = debouncedRender
window.navigate = navigate
window.renderTopActions = renderTopActions
window.scheduleRender = scheduleRender
window.parsePath = parsePath
window.updateCategoryCounters = updateCategoryCounters
window.updateMessageBadge = updateMessageBadge
window.updateNotificationBadge = updateNotificationBadge
window.clearUnread = clearUnread
window.updateBalanceWidget = updateBalanceWidget
window.refreshAutoCloseBanners = refreshAutoCloseBanners
window._openModal = openModal
window._closeModal = closeModal
window._trapFocus = trapFocus
window._formatCountdown = formatCountdown
window.showLogin = showLogin
window.showRegister = showRegister
window.showForgotPassword = showForgotPassword
window.showSetNewPassword = showSetNewPassword
window.showRolePrompt = showRolePrompt
window.showOnboarding = showOnboarding
window.requireAuth = requireAuth
window.loginPrompt = loginPrompt
window.openTaskForm = openTaskForm
window.openServiceForm = openServiceForm
window.openTavernCreateModal = openTavernCreateModal
window.openCreateActionModal = openCreateActionModal
window.openRespondForm = openRespondForm
window.openOrderForm = openOrderForm
window.openPaymentModal = openPaymentModal
window.showDepositModal = showDepositModal
window.openReviewForm = openReviewForm
window.openDisputeModal = openDisputeModal
window.openEditProfile = openEditProfile
window.openPortfolioModal = openPortfolioModal
window.openChatWith = openChatWith

function initBurger(){
  const btn = document.getElementById('burgerToggleBtn')
  const overlay = document.getElementById('burgerOverlay')
  const closeBtn = document.getElementById('burgerCloseBtn')
  const backdrop = document.getElementById('burgerBackdrop')
  if (!btn || !overlay) return
  const setOpen = (open) => {
    btn.classList.toggle('is-open', open)
    overlay.classList.toggle('is-open', open)
    btn.setAttribute('aria-expanded', open ? 'true' : 'false')
    overlay.setAttribute('aria-hidden', open ? 'false' : 'true')
  }
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    setOpen(!overlay.classList.contains('is-open'))
  })
  closeBtn?.addEventListener('click', () => setOpen(false))
  backdrop?.addEventListener('click', () => setOpen(false))
  overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)))
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('is-open')) {
      setOpen(false)
      btn.focus()
    }
  })
}

initTheme()
initBurger()
$('#footYear').textContent = new Date().getFullYear()
window.addEventListener('popstate', () => { clearUnreadIfMessages(); render() })
function clearUnreadIfMessages(){ if (parsePath().route === 'messages') clearUnread() }
document.addEventListener('submit', e => {
  if (e.target && e.target.id === 'chatForm') {
    e.preventDefault()
  }
}, true)
App.init()
  .then(() => {
    try { renderTopActions() } catch(_){}
    try { render() } catch(_){}
    try { applyBottomNav() } catch(_){}
    window._appRendered = true
    const loader = document.getElementById('init-loader')
    if (loader) { loader.style.display = 'none' }
    const app = document.getElementById('app')
    if (app) { app.classList.add('app-rendered') }
    setTimeout(() => { try { updateCategoryCounters() } catch(_){} }, 500)
  })
  .catch(err => {
    console.error('App.init fatal error:', err)
    const app = document.getElementById('app')
    if (app) { app.innerHTML = '<div class="container" style="padding:60px 0;text-align:center;color:#ef4444">Ошибка загрузки: ' + esc(err.message||String(err)) + '</div>' }
    window._appRendered = true
    const _loader = document.getElementById('init-loader')
    if (_loader) { _loader.style.display = 'none' }
    if (app) { app.classList.add('app-rendered') }
  })
window.addEventListener('resize', applyBottomNav)
const _origRenderTopActions = renderTopActions
renderTopActions = function(){ const r = _origRenderTopActions.apply(this, arguments); applyBottomNav(); return r }
;(function() {
  if (!window.visualViewport) return
  const apply = () => {
    const vv = window.visualViewport
    const kbd = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop))
    document.documentElement.style.setProperty('--kbd', kbd + 'px')
  }
  window.visualViewport.addEventListener('resize', apply)
  window.visualViewport.addEventListener('scroll', apply)
  apply()
})()
document.addEventListener('click', e => {
  // Страховка: клик по элементу списка диалогов должен переключать чат
  // даже если ChatController не смонтировался (например, при первом рендере).
  const chatItem = e.target.closest('.chat-item')
  if (chatItem && chatItem.dataset && chatItem.dataset.chat){
    const curr = new URLSearchParams(location.search).get('chat') || ''
    if (String(chatItem.dataset.chat) !== String(curr)){
      e.preventDefault(); e.stopPropagation()
      navigate('/messages?chat=' + chatItem.dataset.chat)
      return
    }
  }
  const link = e.target.closest('[data-link]')
  if (link){
    e.preventDefault()
    const href = link.getAttribute('href')
    if (href){ navigate(href.replace(/^#/,'')) }
    return
  }
  const go = e.target.closest('[data-go]')
  if (go){ e.preventDefault(); navigate(go.dataset.go.replace(/^#/,'')); return }
  const respond = e.target.closest('[data-respond]')
  if (respond && !respond.disabled){ e.preventDefault(); e.stopPropagation(); if (!requireAuth()) return; openRespondForm(respond.dataset.respond); return }
  const bookmark = e.target.closest('[data-bookmark]')
  if (bookmark){ e.preventDefault(); e.stopPropagation(); handleBookmarkClick(bookmark); return }
  /* custom status selector */
  var ssTrigger = e.target.closest('.status-select-trigger');
  if (ssTrigger){
    e.preventDefault(); e.stopPropagation();
    var ssContainer = ssTrigger.closest('.custom-status-select-container');
    if (ssContainer) ssContainer.classList.toggle('open');
    return;
  }
  var ssOption = e.target.closest('.status-select-option');
  if (ssOption){
    e.preventDefault(); e.stopPropagation();
    var ssContainer = ssOption.closest('.custom-status-select-container');
    var ssStatus = ssOption.getAttribute('data-status');
    if (ssContainer){
      var ssIndicator = ssContainer.querySelector('.status-dot-indicator');
      var ssText = ssContainer.querySelector('.status-trigger-text');
      if (ssIndicator && ssText){
        ssIndicator.className = 'status-dot-indicator ' + ssStatus;
        ssText.textContent = ssOption.querySelector('span:not(.status-dot)').textContent;
      }
      ssContainer.classList.remove('open');
      ssContainer.querySelectorAll('.status-select-option').forEach(function(o){ o.classList.remove('selected') });
      ssOption.classList.add('selected');
    }
    if (typeof changeUserStatus === 'function') changeUserStatus(ssStatus);
    return;
  }
  /* close status selectors on outside click */
  document.querySelectorAll('.custom-status-select-container.open').forEach(function(c){ c.classList.remove('open') });
  /* custom select dropdown */
  var csTrigger = e.target.closest('.custom-select-trigger');
  if (csTrigger){
    e.preventDefault(); e.stopPropagation();
    var wrapper = csTrigger.closest('.custom-select-wrapper');
    var panel = wrapper.querySelector('.custom-select-options');
    var isOpen = panel.classList.contains('open');
    document.querySelectorAll('.custom-select-options.open').forEach(function(p){ p.classList.remove('open') });
    document.querySelectorAll('.custom-select-trigger.active').forEach(function(t){ t.classList.remove('active') });
    if (!isOpen){ panel.classList.add('open'); csTrigger.classList.add('active') }
    return;
  }
  var csOption = e.target.closest('.custom-select-option');
  if (csOption){
    e.preventDefault(); e.stopPropagation();
    var wrapper = csOption.closest('.custom-select-wrapper');
    var panel = wrapper.querySelector('.custom-select-options');
    var hidden = wrapper.querySelector('input[type="hidden"]');
    var trigger = wrapper.querySelector('.custom-select-trigger');
    var value = csOption.dataset.value;
    var label = csOption.textContent;
    wrapper.querySelectorAll('.custom-select-option').forEach(function(o){ o.classList.remove('selected') });
    csOption.classList.add('selected');
    trigger.querySelector('.cs-value').textContent = label;
    hidden.value = value;
    panel.classList.remove('open');
    trigger.classList.remove('active');
    return;
  }
  /* close custom selects on outside click */
  document.querySelectorAll('.custom-select-options.open').forEach(function(p){ p.classList.remove('open') });
  document.querySelectorAll('.custom-select-trigger.active').forEach(function(t){ t.classList.remove('active') });
  /* copy wallet address */
  const copyBtn = e.target.closest('#pgCopyBtn')
  if (copyBtn){
    const addrInput = document.querySelector('#pgAddress')
    if (addrInput && addrInput.value){
      const clean = addrInput.value.replace(/\s+/g,'').replace(/[\(\)]/g,'').trim()
      navigator.clipboard.writeText(clean).then(function(){
        const orig = copyBtn.textContent
        copyBtn.textContent = '✅'
        setTimeout(function(){ copyBtn.textContent = orig }, 1500)
      }).catch(function(err){ console.error('Copy failed:', err) })
    }
  }
  /* global SPA fallback: intercept any <a href="/..."> without data-link */
  var spaFallback = e.target.closest('a')
  if (spaFallback && !e.defaultPrevented) {
    var h = spaFallback.getAttribute('href')
    if (h && h.startsWith('/') && !h.startsWith('//') && !spaFallback.getAttribute('data-link') && !spaFallback.getAttribute('data-go') && !spaFallback.getAttribute('target')) {
      e.preventDefault()
      navigate(h)
    }
  }
})
window.addEventListener('pagehide', function(){ if (window.App && window.App.rt) window.App.rt.destroy() })
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then(function(reg){
    // Форсируем активацию нового SW, чтобы пользователи не сидели на старом кэше
    if (reg.waiting) { try { reg.waiting.postMessage('SKIP_WAITING') } catch(_){} }
    reg.addEventListener('updatefound', function(){
      var nw = reg.installing
      if (!nw) return
      nw.addEventListener('statechange', function(){
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          try { nw.postMessage('SKIP_WAITING') } catch(_){}
        }
      })
    })
  }).catch(function(){})
  // Больше НЕТ auto-reload при controllerchange — убрано, чтобы F5 не перезагружал страницу
}
