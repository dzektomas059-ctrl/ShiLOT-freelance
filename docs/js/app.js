import { sb } from './config.js'
import { $, $$, esc, fmtMoney, fmtDate, fmtDateTime, initials, colorFor, uid, fmtAmount, toast, CATS, catName, notFound, emptyState, stars, skeletonCards, urlBase64ToUint8Array, debounce } from './utils.js'
import { App, fromProfile, fromJob, fromService, fromApplication, fromOrder, fromChat, fromMessage, fromReview, fromProposal, fromPortfolio, fromComplaint, fromWithdrawal, upsertById, removeById, updateCategoryCounters, applyFallbackCounters, showCustomNotification, toggleVoiceRecord, checkConnects, spendConnect, getQuests, incrementQuestProgress, claimQuestReward, changeUserStatus, showQuestsModal, showQuestsModal_impl, validateForm, applyFieldErrors } from './api.js'
import { viewHome, viewTavern, viewServices, viewTask, viewService, viewProfile, viewMe, meOrders, meServices, meTasks, meResponses, viewInfo, viewOffer, viewMyTasks, viewBookmarks, viewMessages, viewFreelancers, freelancerCard, openModal, closeModal, viewAdmin, viewAdminJobs, viewAdminServices, viewAdminUsers, viewAdminComplaints, viewAdminDisputes, viewAdminWithdrawals, bindAfterRender, openTaskForm, openServiceForm, openRespondForm, openOrderForm, openReviewForm, openDisputeModal, openEditProfile, openPortfolioModal, aviStyle, aviHTML, openLightbox, closeLightbox, trapFocus, enableSheetDragDismiss, openPortfolioLightbox, refreshAutoCloseBanners, INFO_PAGES, viewInfoPage, viewAboutPage, viewCareersPage, viewCasesPage, view404 } from './ui.js'
import { showLogin, showForgotPassword, showSetNewPassword, showRegister, showRolePrompt, showOnboarding, bindAuthCommon, setErr, clearErrors, requireAuth, loginPrompt } from './auth.js'


export function renderTavernProposalsList(projectId, proposals){ return '' }
export function taskCard(t, alreadyResponded, ownTask){ return '' }
export function serviceCard(s){ return '' }

export function autoCloseBannerHTML(o, isFree){ return '' }


export function formatCountdown(ms){ if(ms<=0)return 'менее 1 мин'; const totalMin=Math.floor(ms/60000), d=Math.floor(totalMin/(60*24)), h=Math.floor((totalMin%(60*24))/60), m=totalMin%60; if(d>0)return d+' д '+h+' ч'; if(h>0)return h+' ч '+m+' мин'; return m+' мин' }
export function openTavernRespondModal(projectId){}
export function openTavernCreateModal(){}
export function openChatWith(userId){}

function captureReferralCode() {
    const urlParams = new URLSearchParams(window.location.search);
    let ref = urlParams.get('ref');
    if (ref) {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(ref)) {
            localStorage.setItem('minilit_referred_by', ref);
        }
    }
}
captureReferralCode();
window.addEventListener('hashchange', captureReferralCode);

let _audioCtx = null
function ensureAudioReady(){
  try {
    _audioCtx = _audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    if (_audioCtx.state === 'suspended') _audioCtx.resume()
  } catch(_){}
}
;(function armAudioUnlock(){
  const handler = () => {
    ensureAudioReady()
    document.removeEventListener('click', handler, true)
    document.removeEventListener('keydown', handler, true)
    document.removeEventListener('touchstart', handler, true)
  }
  document.addEventListener('click', handler, true)
  document.addEventListener('keydown', handler, true)
  document.addEventListener('touchstart', handler, true)
})()
function playNotificationSound(){
  try {
    if (localStorage.getItem('minilit_sound_muted') === '1') return
  } catch(_){}
  try { if (navigator.vibrate) navigator.vibrate(200) } catch(_){}
  try {
    ensureAudioReady()
    const ctx = _audioCtx; if (!ctx) return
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
}

let _markAllReadTimer = null
let _markAllReadIds = null
function autoMarkNotificationsRead(){
  const me = App.me(); if (!me) return
  if (App.state.notifUnread === 0) return
  if (_markAllReadTimer) clearTimeout(_markAllReadTimer)
  _markAllReadIds = App.state.notifications.filter(n => n.userId === me.id && !n.read).map(n => n.id)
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
      if (link) navigate(link)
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
  p = p.replace(/^\/+/,'').replace(/\/$/,'') || 'home'
  const [path, query=''] = p.split('?')
  const parts = path.split('/')
  const route = parts[0] || 'home'
  const param = parts[1] || ''
  const params = Object.fromEntries(new URLSearchParams(query))
  return { route, param, params }
}

var ROUTE_META = {
  home:      { title: 'MiniLIT — фриланс-маркетплейс', desc: 'MiniLIT — современная платформа для поиска заказов, исполнителей и удаленной работы.' },
  tavern:    { title: 'Таверна проектов — MiniLIT', desc: 'Просматривайте и откликайтесь на проекты в Таверне MiniLIT. Биржа проектов с коннектами.' },
  services:  { title: 'Услуги фрилансеров — MiniLIT', desc: 'Магазин готовых услуг от фрилансеров: дизайн, разработка, маркетинг и многое другое.' },
  task:      { title: 'Задание — MiniLIT', desc: 'Просмотр задания на фриланс-бирже MiniLIT.' },
  service:   { title: 'Услуга — MiniLIT', desc: 'Просмотр услуги фрилансера на MiniLIT.' },
  freelancers: { title: 'Фрилансеры — MiniLIT', desc: 'Каталог фрилансеров на MiniLIT. Найдите исполнителя для вашего проекта.' },
  profile:   { title: 'Профиль — MiniLIT', desc: 'Профиль пользователя на фриланс-маркетплейсе MiniLIT.' },
  me:        { title: 'Личный кабинет — MiniLIT', desc: 'Управляйте профилем, заказами и услугами в личном кабинете MiniLIT.' },
  mytasks:   { title: 'Мои задания — MiniLIT', desc: 'Ваши задания на фриланс-бирже MiniLIT.' },
  messages:  { title: 'Сообщения — MiniLIT', desc: 'Чат и переписка между заказчиками и исполнителями на MiniLIT.' },
  bookmarks: { title: 'Избранное — MiniLIT', desc: 'Сохранённые задания, услуги и профили на MiniLIT.' },
  offer:     { title: 'Предложить услугу — MiniLIT', desc: 'Отправьте предложение исполнителю на MiniLIT.' },
  referral:  { title: 'Партнёрская программа — MiniLIT', desc: 'Приглашайте друзей и зарабатывайте на партнёрской программе MiniLIT.' },
  about:     { title: 'О проекте — MiniLIT', desc: 'Узнайте больше о фриланс-маркетплейсе MiniLIT.' },
  careers:   { title: 'Карьера — MiniLIT', desc: 'Вакансии и карьера в команде MiniLIT.' },
  cases:     { title: 'Кейсы — MiniLIT', desc: 'Примеры выполненных проектов на MiniLIT.' },
  admin:     { title: 'Админ-панель — MiniLIT', desc: 'Панель управления платформой MiniLIT.' },
  '404':     { title: 'Страница не найдена — MiniLIT', desc: 'Запрашиваемая страница не существует. Вернитесь на главную MiniLIT.' },
};
function setPageMeta(route){
  var m = ROUTE_META[route] || ROUTE_META.home;
  document.title = m.title;
  var el = document.querySelector('meta[name="description"]');
  if (el) el.setAttribute('content', m.desc);
}

function navigate(path){
  if (typeof path === 'number'){ history.go(path); return }
  var full = typeof _spaBase !== 'undefined' ? _spaBase + '/' + path.replace(/^\//,'') : '/' + path.replace(/^\//,'')
  full = full.replace(/\/$/,'') || (typeof _spaBase !== 'undefined' ? _spaBase : '/')
  history.pushState(null, '', full)
  render()
}

function render(){
  const { route, param, params } = parsePath()
  setPageMeta(route)
  try { if (typeof window.ym === 'function') window.ym(110543133, 'hit', window.location.href) } catch(_){}
  setActiveNav(route)
  try { renderTopActions() } catch(_){}
  document.body.classList.toggle('is-offer', route === 'offer')
  document.body.classList.toggle('in-chat', route === 'messages')
  document.body.classList.toggle('chat-open', route === 'messages' && !!params.chat)
  const app = $('#app')
  let html = ''
  try {
    switch (route){
      case 'home':     html = viewHome(); break
      case 'tavern':   html = viewTavern(); break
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
      case 'admin':    html = App.me() ? viewAdmin() : loginPrompt(); break
      case 'admin-jobs': html = App.me() ? viewAdminJobs() : loginPrompt(); break
      case 'admin-services': html = App.me() ? viewAdminServices() : loginPrompt(); break
      case 'admin-users': html = App.me() ? viewAdminUsers() : loginPrompt(); break
      case 'admin-complaints': html = App.me() ? viewAdminComplaints() : loginPrompt(); break
      case 'admin-disputes': html = App.me() ? viewAdminDisputes() : loginPrompt(); break
      case 'admin-withdrawals': html = App.me() ? viewAdminWithdrawals() : loginPrompt(); break
      case 'referral': viewInfoPage(route); return
      case 'about': html = viewAboutPage(); break
      case 'careers': html = viewCareersPage(); break
      case 'cases': html = viewCasesPage(); break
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
  app.classList.remove('app-enter')
  void app.offsetWidth
  app.classList.add('app-enter')
  try { bindAfterRender(route, param, params) } catch(_){}
  var _prevBase = App.state._lastBaseRoute
  var _currBase = parsePath().route || 'home'
  if (_prevBase !== _currBase) { window.scrollTo({ top: 0, behavior: 'instant' }) }
  App.state._lastBaseRoute = _currBase
}

function setActiveNav(route){
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.route === route))
  $$('#bottomNav a[data-bn-route]').forEach(a => a.classList.toggle('active', a.dataset.bnRoute === route))
}

function renderTopActions(){
  const me = App.me(); const root = $('#topActions')
  if (!me){
    root.innerHTML = `
      <button class="btn-ghost" id="openLogin">Войти</button>
      <button class="btn-primary btn-sm" id="openRegister">Регистрация</button>`
    $('#openLogin').onclick    = () => showLogin()
    $('#openRegister').onclick = () => showRegister()
    return
  }
  root.innerHTML = `
    <a class="nav-chat" href="/messages" data-link aria-label="Сообщения" id="msgIcon">
      <span>Чат</span>
      <span class="chat-pill" id="msgBadge" data-zero="true">0</span>
    </a>
    <div class="notif-wrap">
      <button class="notif-toggle" id="notifToggle" type="button" aria-label="Уведомления">
        🔔
        <span class="notif-badge" id="notifBadge" data-zero="true">0</span>
      </button>
      <div class="notif-dropdown" id="notifDropdown"></div>
    </div>
    ${me.role === 'freelancer' ? `<div class="connects-widget" title="Коннекты">
      <span class="connects-icon">⚡</span>
      <span class="connects-count" id="connectsCount">${me.connectsRemaining ?? 50}</span>
    </div>` : ''}
    <button class="quests-trigger" id="questsTrigger" onclick="showQuestsModal()" title="Ежедневные квесты" aria-label="Квесты">🎯</button>
    <button class="balance-widget" id="balanceTrigger" type="button">
      <span class="coin" aria-hidden="true">₽</span>
      <span class="amount" id="balanceAmount">${fmtAmount(me.balance)}<span class="cur"> ₽</span></span>
    </button>
    <div class="user-menu">
      <button class="user-trigger" id="userTrigger">
        ${aviHTML(me)}
        <span style="font-weight:500">${esc(me.name.split(' ')[0]||'я')}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="#6B7280"><path d="M7 10l5 5 5-5z"/></svg>
      </button>
      <div class="dropdown" id="userDropdown">
        <a href="/me" data-link>Личный кабинет</a>
        <a href="/mytasks" data-link>Мои задания</a>
        <a href="/bookmarks" data-link>Избранное</a>
        <a href="/profile/${me.id}" data-link>Мой профиль</a>
        <a href="/messages" data-link>Сообщения</a>
        ${me.isAdmin ? `<a href="/admin" data-link>Админ-панель</a>` : ''}
        <div class="divider"></div>
        <div class="status-selector-wrapper">
          <select id="user-status-select" onchange="changeUserStatus(this.value)">
            <option value="free">🟢 Свободен</option>
            <option value="busy">🟡 Занят</option>
            <option value="dota">🔴 В игре (Dota 2)</option>
          </select>
        </div>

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
  const USDC_RATE = 90
  const tabs = [
    { key:'crypto',  label:'Криптовалюта', icon:'₿' },
    { key:'withdraw', label:'Вывести', icon:'📤' },
  ]
  const tabHtml = tabs.map(t =>
    `<button type="button" class="wallet-tab ${t.key === activeTab ? 'active' : ''}" data-tab="${t.key}">${t.icon} ${t.label}</button>`
  ).join('')
  const titleText = activeTab === 'withdraw' ? 'Вывод средств' : 'Пополнение баланса'
  openModal(`
    <button class="close" data-close>&times;</button>
    <h2 id="walletModalTitle">${titleText}</h2>
    <p class="sub">Баланс: <b>${fmtAmount(me.balance)} ₽</b></p>
    <div class="wallet-tabs">${tabHtml}</div>
    <form id="balForm">
      <div class="wallet-section" id="walletSection">
        <div class="form-row">
          <label id="balAmountLabel">Сумма${activeTab === 'crypto' ? ', USD <span class="muted small">(мин. 2 USD)</span>' : ', ₽'}</label>
          <input class="input" type="number" name="amount" min="2" step="1" required
            placeholder="10" autocomplete="off" id="balAmount">
          <div class="err" data-err="amount"></div>
        </div>
        <div class="wallet-conversion" id="conversionHint">
          ${activeTab === 'crypto' ? '≈ 0.00 USDC к оплате' : '≈ 0.00 USDC (Polygon) после обработки'}
        </div>
        <div id="withdrawWalletRow" class="form-row" style="display:${activeTab === 'withdraw' ? 'block' : 'none'}">
          <label>Адрес кошелька USDC (Polygon)</label>
          <input class="input" name="wallet_address" placeholder="0x..." autocomplete="off">
          <div class="muted small">Укажите адрес вашего USDC-кошелька в сети Polygon</div>
          <div class="err" data-err="wallet_address"></div>
        </div>
        <div class="wallet-chips" id="balChips">
          ${activeTab === 'crypto'
            ? [10,25,50,100].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${v} USD</button>`).join('')
            : [1000,5000,10000,50000].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} ₽</button>`).join('')}
        </div>
        <button class="wallet-btn wallet-btn-secondary" type="submit" data-mode="${activeTab === 'crypto' ? 'crypto' : 'withdraw'}" id="walletSubmit">
          ${activeTab === 'crypto' ? 'Пополнить' : 'Отправить запрос'}
        </button>
        ${activeTab === 'withdraw' ? '<p style="margin:12px 0 0;font-size:12px;color:var(--gray);text-align:center;line-height:1.5">🕐 Заявки на вывод обрабатываются администратором вручную в течение 24 часов. Минимальная сумма вывода — 1000 ₽.</p>' : ''}
      </div>
    </form>
    <div class="wallet-recent" id="walletRecent" style="margin-top:16px"></div>
    <div class="wallet-status" id="cryptoStatus" style="display:none">
      <div id="pgSkeleton">
        <div class="skel skel-sq"></div>
        <div class="skel skel-addr-bar"></div>
      </div>
      <div id="pgContent" style="display:none">
        <div id="pgQrWrap" style="text-align:center;margin:16px 0">
          <img id="pgQr" src="" alt="QR" style="width:180px;height:180px;border-radius:12px;display:none">
        </div>
        <p id="pgAddressLabel" style="font-size:13px;color:var(--gray);margin-bottom:4px">Отправьте USDC на этот адрес (Polygon):</p>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px">
          <input class="input" id="pgAddress" readonly style="flex:1;font-family:monospace;font-size:13px;background:var(--bg2);cursor:text;user-select:all">
          <button class="wallet-chip" id="pgCopyBtn" type="button" title="Копировать" disabled>📋</button>
        </div>
        <p style="font-size:12px;color:var(--gray);text-align:center;line-height:1.5">💡 После отправки средства поступят на баланс автоматически в течение нескольких минут.</p>
      </div>
    </div>
  `, 'wallet-modal')
  $('#modalRoot [data-close]').onclick = closeModal;
  const form = $('#balForm')
  const section = $('#walletSection')
  const cryptoStatus = $('#cryptoStatus')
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
        conversionHint.textContent = `≈ ${(n / USDC_RATE).toFixed(2)} USDC к оплате`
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
      label.innerHTML = key === 'crypto' ? 'Сумма, USD <span class="muted small">(мин. 2 USD)</span>' : 'Сумма, ₽'
      balAmount.placeholder = key === 'crypto' ? '10' : '1000'
      balAmount.value = ''
      chips.innerHTML = key === 'crypto'
        ? [10,25,50,100].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${v} USD</button>`).join('')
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
        p.style.cssText = 'margin:12px 0 0;font-size:12px;color:var(--gray);text-align:center;line-height:1.5'
        p.textContent = '🕐 Заявки на вывод обрабатываются администратором вручную в течение 24 часов. Минимальная сумма вывода — 1000 ₽.'
        submitBtn.after(p)
      } else if (!isWd && footerHint && footerHint.matches('p:last-child')){
        footerHint.remove()
      }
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
      recentDiv.innerHTML = `<div class="wallet-recent-header" style="font-size:12px;font-weight:600;color:var(--t-muted,#6B7280);margin-bottom:8px">📋 Недавние ${title.toLowerCase()}</div>` +
        items.map(t => {
          const icon = isCrypto ? '↓' : '↑'
          const color = isCrypto ? 'var(--green,#1DBF73)' : 'var(--gray,#6B7280)'
          const sign = fmtMoney(t.amount)
          const statusMap = { pending:'⏳', paid:'✅', completed:'✅', rejected:'❌', failed:'❌', expired:'⌛' }
          return `<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--t-line,rgba(0,0,0,.06));font-size:12px">
            <span style="color:${color}">${icon} ${sign}</span>
            <span style="color:var(--t-muted,#6B7280);font-size:11px">${fmtDateTime(t.createdAt)}</span>
            <span>${statusMap[t.status]||'—'}</span>
          </div>`
        }).join('') +
        `<div style="text-align:center;margin-top:6px"><a href="/me?tab=transactions" data-link style="font-size:11px;color:var(--green,#1DBF73)">Смотреть всё →</a></div>`
    } catch(_){ recentDiv.innerHTML = '' }
  }
  loadRecentOps()

  form.addEventListener('submit', async e => {
    e.preventDefault()
    const amount = Number(new FormData(form).get('amount'))
    const m = submitBtn.dataset.mode
    clearErrors(form)
    if (!Number.isFinite(amount) || amount <= 0){ return setErr(form,'amount','Введите положительную сумму') }
    if (m === 'crypto' && (amount < 2 || amount > 100000)){ return setErr(form,'amount','Сумма от 2 до 100 000 USD') }
    if (m === 'withdraw' && amount > Number(me.balance||0)){ return setErr(form,'amount','Недостаточно средств') }
    const old = submitBtn.textContent
    submitBtn.disabled = true
      if (m === 'crypto'){ section.style.display = 'none'; cryptoStatus.style.display = 'block' }
    try {
      if (m === 'crypto'){
        const payment = await App.createPayGatePayment(amount)
        const pgSkeleton = $('#pgSkeleton')
        const pgContent = $('#pgContent')
        const qrImg = $('#pgQr')
        const addrInput = $('#pgAddress')
        const copyBtn = $('#pgCopyBtn')
        if (pgSkeleton) pgSkeleton.style.display = 'none'
        if (pgContent) pgContent.style.display = 'block'
        if (qrImg && payment.qr_code){
          qrImg.src = payment.qr_code.indexOf('data:image') === 0 ? payment.qr_code : 'data:image/png;base64,' + payment.qr_code
          qrImg.style.display = 'block'
        }
        if (addrInput) addrInput.value = payment.payin_address
        if (copyBtn) copyBtn.disabled = false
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
}

const THEME_KEYS = ['light','dark','auto']
const THEME_META = {
  light:  { color:'#1DBF73' },
  dark:   { color:'#0e1015' },
  auto:   { color:'#1DBF73' },
}

function resolveSystemTheme(){
  return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'
}

function applyTheme(theme){
  if (THEME_KEYS.indexOf(theme) < 0) theme = 'light'
  const resolved = theme === 'auto' ? resolveSystemTheme() : theme
  document.documentElement.setAttribute('data-theme', resolved)
  try { localStorage.setItem('minilit_theme', theme) } catch(_){}
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', (THEME_META[theme] && THEME_META[theme].color) || '#1DBF73')
  document.querySelectorAll('.theme-dropdown .opt').forEach(el => {
    el.classList.toggle('active', el.dataset.themeKey === theme)
  })
}

function initTheme(){
  let saved = null
  try { saved = localStorage.getItem('minilit_theme') } catch(_){}
  if (THEME_KEYS.indexOf(saved) < 0){
    saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  applyTheme(saved)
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
window.openRespondForm = openRespondForm
window.openOrderForm = openOrderForm
window.openReviewForm = openReviewForm
window.openDisputeModal = openDisputeModal
window.openEditProfile = openEditProfile
window.openPortfolioModal = openPortfolioModal
window.openTavernRespondModal = openTavernRespondModal
window.openTavernCreateModal = openTavernCreateModal
window.openChatWith = openChatWith

initTheme()
$('#footYear').textContent = new Date().getFullYear()
window.addEventListener('popstate', () => { clearUnreadIfMessages(); render() })
function clearUnreadIfMessages(){ if (parsePath().route === 'messages') clearUnread() }
const loaderHtml = '<div class="container" style="padding:60px 0;text-align:center;color:#9aa3af"><div style="display:inline-block;width:40px;height:40px;border:3px solid #e6e9ee;border-top-color:#1DBF73;border-radius:50%;animation:spin 1s linear infinite"></div><div style="margin-top:14px">Загружаем MiniLIT…</div></div><style>@keyframes spin{to{transform:rotate(360deg)}}</style>'
document.getElementById('app').innerHTML = loaderHtml
App.init()
  .then(() => {
    try { renderTopActions() } catch(_){}
    try { render() } catch(_){}
    try { applyBottomNav() } catch(_){}
    setTimeout(() => { try { updateCategoryCounters() } catch(_){} }, 500)
  })
  .catch(err => {
    console.error('App.init fatal error:', err)
    document.getElementById('app').innerHTML = '<div class="container" style="padding:60px 0;text-align:center;color:#ef4444">Ошибка загрузки: ' + esc(err.message||String(err)) + '</div>'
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
    const body = document.querySelector('.chat-body')
    if (body && kbd > 80) body.scrollTop = body.scrollHeight
  }
  window.visualViewport.addEventListener('resize', apply)
  window.visualViewport.addEventListener('scroll', apply)
  apply()
})()
document.addEventListener('click', e => {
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
})
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' });
}
