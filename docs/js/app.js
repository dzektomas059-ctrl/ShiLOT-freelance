import { sb } from './config.min.js?v=32'
import { $, $$, esc, fmtMoney, fmtDate, fmtDateTime, initials, colorFor, uid, fmtAmount, toast, CATS, catName, notFound, emptyState, stars, skeletonCards, urlBase64ToUint8Array, debounce, formatCountdown } from './utils.min.js?v=32'
import { App, fromProfile, fromJob, fromService, fromApplication, fromOrder, fromChat, fromMessage, fromReview, fromProposal, fromPortfolio, fromComplaint, fromWithdrawal, upsertById, removeById, updateCategoryCounters, applyFallbackCounters, showCustomNotification, toggleVoiceRecord, checkConnects, spendConnect, getQuests, incrementQuestProgress, claimQuestReward, changeUserStatus, showQuestsModal, showQuestsModal_impl, validateForm, applyFieldErrors, compressAndConvertImage } from './api.min.js?v=32'
import { ChatController } from './chat-controller.min.js?v=32'
import { viewHome, viewTavern, viewServices, viewTask, viewService, viewProfile, viewMe, meOrders, meServices, meTasks, meResponses, viewInfo, viewOffer, viewMyTasks, viewBookmarks, viewMessages, viewFreelancers, freelancerCard, openModal, closeModal, viewAdmin, viewAdminJobs, viewAdminServices, viewAdminUsers, viewAdminComplaints, viewAdminDisputes, viewAdminWithdrawals, bindAfterRender, openTaskForm, openServiceForm, openRespondForm, openOrderForm, openReviewForm, openDisputeModal, openEditProfile, openPortfolioModal, aviStyle, aviHTML, openLightbox, closeLightbox, trapFocus, enableSheetDragDismiss, openPortfolioLightbox, refreshAutoCloseBanners, INFO_PAGES, viewInfoPage, viewAboutPage, viewCareersPage, viewCasesPage, viewTermsPage, viewPrivacyPage, viewHowItWorksPage, viewFaqPage, viewForClientsPage, viewForFreelancersPage, viewBlogPage, viewMobilePage, viewSupportPage, viewCommunityPage, view404, renderChatMessages, openChatWith } from './ui.min.js?v=32'
import { showLogin, showForgotPassword, showSetNewPassword, showRegister, showRolePrompt, showOnboarding, bindAuthCommon, setErr, clearErrors, requireAuth, loginPrompt } from './auth.min.js?v=32'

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
}

let _markAllReadTimer = null
let _markAllReadIds = null
function autoMarkNotificationsRead(){
  const me = App.me(); if (!me) return
  if (App.state.notifUnread === 0) return
  if (_markAllReadTimer) clearTimeout(_markAllReadTimer)
  _markAllReadIds = App.state.notifications.filter(n => n && n?.userId === me?.id && !n.read).map(n => n?.id)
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
      toast('РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РјРµС‚РёС‚СЊ СѓРІРµРґРѕРјР»РµРЅРёСЏ РєР°Рє РїСЂРѕС‡РёС‚Р°РЅРЅС‹Рµ','error')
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
  const iconMap = { payment:'рџ’і', message:'рџ’¬', order:'рџ“‹', proposal:'рџ“ќ', review:'в­ђ', system:'рџ””' }
  dd.innerHTML = `
    <div class="nd-head">
      <span>РЈРІРµРґРѕРјР»РµРЅРёСЏ${unread ? ` (${unread})` : ''}</span>
      ${unread ? '<button id="markAllNotifRead">Р’СЃРµ РїСЂРѕС‡РёС‚Р°РЅС‹</button>' : ''}
    </div>
    ${notifs.length ? notifs.map(n => `
      <div class="notif-item ${n.read?'':'unread'}" data-nid="${n.id}"${n.link ? ' data-nlink="' + esc(n.link) + '"' : ''}>
        <div class="ni-icon ni-${n.type}">${iconMap[n.type]||'рџ””'}</div>
        <div class="ni-body">
          <div class="ni-title">${esc(n.title)}</div>
          <div class="ni-text">${esc(n.body)}</div>
          <div class="ni-time">${fmtDateTime(n.createdAt)}</div>
        </div>
      </div>
    `).join('') : '<div class="notif-empty">РќРµС‚ СѓРІРµРґРѕРјР»РµРЅРёР№</div>'}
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
  if (a) a.innerHTML = `${fmtAmount(me.balance)}<span class="cur"> в‚Ѕ</span>`
}

function clearUnread(){ App.state.unread = 0; updateMessageBadge() }

function parsePath(){
  var p = location.pathname
  if (typeof _spaBase !== 'undefined' && p.startsWith(_spaBase)) p = p.slice(_spaBase.length)
  p = p.replace(/^\/+/,'').replace(/\/$/,'') || 'home'
  const parts = p.split('/')
  const route = parts[0] || 'home'
  const param = parts[1] || ''
  const params = Object.fromEntries(new URLSearchParams(location.search))
  return { route, param, params }
}

var ROUTE_META = {
  home:      { title: 'ShiLOT вЂ” С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃ', desc: 'ShiLOT вЂ” СЃРѕРІСЂРµРјРµРЅРЅР°СЏ РїР»Р°С‚С„РѕСЂРјР° РґР»СЏ РїРѕРёСЃРєР° Р·Р°РєР°Р·РѕРІ, РёСЃРїРѕР»РЅРёС‚РµР»РµР№ Рё СѓРґР°Р»РµРЅРЅРѕР№ СЂР°Р±РѕС‚С‹.' },
  tavern:    { title: 'РўР°РІРµСЂРЅР° РїСЂРѕРµРєС‚РѕРІ вЂ” ShiLOT', desc: 'РџСЂРѕСЃРјР°С‚СЂРёРІР°Р№С‚Рµ Рё РѕС‚РєР»РёРєР°Р№С‚РµСЃСЊ РЅР° РїСЂРѕРµРєС‚С‹ РІ РўР°РІРµСЂРЅРµ ShiLOT. Р‘РёСЂР¶Р° РїСЂРѕРµРєС‚РѕРІ СЃ РєРѕРЅРЅРµРєС‚Р°РјРё.' },
  services:  { title: 'РЈСЃР»СѓРіРё С„СЂРёР»Р°РЅСЃРµСЂРѕРІ вЂ” ShiLOT', desc: 'РњР°РіР°Р·РёРЅ РіРѕС‚РѕРІС‹С… СѓСЃР»СѓРі РѕС‚ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ: РґРёР·Р°Р№РЅ, СЂР°Р·СЂР°Р±РѕС‚РєР°, РјР°СЂРєРµС‚РёРЅРі Рё РјРЅРѕРіРѕРµ РґСЂСѓРіРѕРµ.' },
  task:      { title: 'Р—Р°РґР°РЅРёРµ вЂ” ShiLOT', desc: 'РџСЂРѕСЃРјРѕС‚СЂ Р·Р°РґР°РЅРёСЏ РЅР° С„СЂРёР»Р°РЅСЃ-Р±РёСЂР¶Рµ ShiLOT.' },
  service:   { title: 'РЈСЃР»СѓРіР° вЂ” ShiLOT', desc: 'РџСЂРѕСЃРјРѕС‚СЂ СѓСЃР»СѓРіРё С„СЂРёР»Р°РЅСЃРµСЂР° РЅР° ShiLOT.' },
  freelancers: { title: 'Р¤СЂРёР»Р°РЅСЃРµСЂС‹ вЂ” ShiLOT', desc: 'РљР°С‚Р°Р»РѕРі С„СЂРёР»Р°РЅСЃРµСЂРѕРІ РЅР° ShiLOT. РќР°Р№РґРёС‚Рµ РёСЃРїРѕР»РЅРёС‚РµР»СЏ РґР»СЏ РІР°С€РµРіРѕ РїСЂРѕРµРєС‚Р°.' },
  profile:   { title: 'РџСЂРѕС„РёР»СЊ вЂ” ShiLOT', desc: 'РџСЂРѕС„РёР»СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ РЅР° С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃРµ ShiLOT.' },
  me:        { title: 'Р›РёС‡РЅС‹Р№ РєР°Р±РёРЅРµС‚ вЂ” ShiLOT', desc: 'РЈРїСЂР°РІР»СЏР№С‚Рµ РїСЂРѕС„РёР»РµРј, Р·Р°РєР°Р·Р°РјРё Рё СѓСЃР»СѓРіР°РјРё РІ Р»РёС‡РЅРѕРј РєР°Р±РёРЅРµС‚Рµ ShiLOT.' },
  mytasks:   { title: 'РњРѕРё Р·Р°РґР°РЅРёСЏ вЂ” ShiLOT', desc: 'Р’Р°С€Рё Р·Р°РґР°РЅРёСЏ РЅР° С„СЂРёР»Р°РЅСЃ-Р±РёСЂР¶Рµ ShiLOT.' },
  messages:  { title: 'РЎРѕРѕР±С‰РµРЅРёСЏ вЂ” ShiLOT', desc: 'Р§Р°С‚ Рё РїРµСЂРµРїРёСЃРєР° РјРµР¶РґСѓ Р·Р°РєР°Р·С‡РёРєР°РјРё Рё РёСЃРїРѕР»РЅРёС‚РµР»СЏРјРё РЅР° ShiLOT.' },
  bookmarks: { title: 'РР·Р±СЂР°РЅРЅРѕРµ вЂ” ShiLOT', desc: 'РЎРѕС…СЂР°РЅС‘РЅРЅС‹Рµ Р·Р°РґР°РЅРёСЏ, СѓСЃР»СѓРіРё Рё РїСЂРѕС„РёР»Рё РЅР° ShiLOT.' },
  offer:     { title: 'РџСЂРµРґР»РѕР¶РёС‚СЊ СѓСЃР»СѓРіСѓ вЂ” ShiLOT', desc: 'РћС‚РїСЂР°РІСЊС‚Рµ РїСЂРµРґР»РѕР¶РµРЅРёРµ РёСЃРїРѕР»РЅРёС‚РµР»СЋ РЅР° ShiLOT.' },
  referral:  { title: 'РџР°СЂС‚РЅС‘СЂСЃРєР°СЏ РїСЂРѕРіСЂР°РјРјР° вЂ” ShiLOT', desc: 'РџСЂРёРіР»Р°С€Р°Р№С‚Рµ РґСЂСѓР·РµР№ Рё Р·Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ РЅР° РїР°СЂС‚РЅС‘СЂСЃРєРѕР№ РїСЂРѕРіСЂР°РјРјРµ ShiLOT.' },
  about:     { title: 'Рћ РїСЂРѕРµРєС‚Рµ вЂ” ShiLOT', desc: 'РЈР·РЅР°Р№С‚Рµ Р±РѕР»СЊС€Рµ Рѕ С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃРµ ShiLOT.' },
  careers:   { title: 'РљР°СЂСЊРµСЂР° вЂ” ShiLOT', desc: 'Р’Р°РєР°РЅСЃРёРё Рё РєР°СЂСЊРµСЂР° РІ РєРѕРјР°РЅРґРµ ShiLOT.' },
  cases:     { title: 'РљРµР№СЃС‹ вЂ” ShiLOT', desc: 'РџСЂРёРјРµСЂС‹ РІС‹РїРѕР»РЅРµРЅРЅС‹С… РїСЂРѕРµРєС‚РѕРІ РЅР° ShiLOT.' },
  terms:          { title: 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРµ СЃРѕРіР»Р°С€РµРЅРёРµ вЂ” ShiLOT', desc: 'РџСЂР°РІРёР»Р° РёСЃРїРѕР»СЊР·РѕРІР°РЅРёСЏ РїР»Р°С‚С„РѕСЂРјС‹ ShiLOT.' },
  privacy:        { title: 'РџРѕР»РёС‚РёРєР° РєРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚Рё вЂ” ShiLOT', desc: 'Р—Р°С‰РёС‚Р° РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹С… РґР°РЅРЅС‹С… РЅР° ShiLOT.' },
  'how-it-works':  { title: 'РљР°Рє СЌС‚Рѕ СЂР°Р±РѕС‚Р°РµС‚ вЂ” ShiLOT', desc: 'РЈР·РЅР°Р№С‚Рµ, РєР°Рє СЂР°Р±РѕС‚Р°РµС‚ С„СЂРёР»Р°РЅСЃ-РјР°СЂРєРµС‚РїР»РµР№СЃ ShiLOT.' },
  faq:             { title: 'Р’РѕРїСЂРѕСЃС‹ Рё РѕС‚РІРµС‚С‹ вЂ” ShiLOT', desc: 'Р§Р°СЃС‚Рѕ Р·Р°РґР°РІР°РµРјС‹Рµ РІРѕРїСЂРѕСЃС‹ Рѕ РїР»Р°С‚С„РѕСЂРјРµ ShiLOT.' },
  'for-clients':   { title: 'Р—Р°РєР°Р·С‡РёРєР°Рј вЂ” ShiLOT', desc: 'РќР°Р№РґРёС‚Рµ РёРґРµР°Р»СЊРЅРѕРіРѕ РёСЃРїРѕР»РЅРёС‚РµР»СЏ Р±РµР· РїРµСЂРµРїР»Р°С‚ РЅР° ShiLOT.' },
  'for-freelancers': { title: 'Р¤СЂРёР»Р°РЅСЃРµСЂР°Рј вЂ” ShiLOT', desc: 'Р—Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ 100% РѕС‚ СЃСѓРјРјС‹ СЃРґРµР»РѕРє РЅР° ShiLOT.' },
  blog:            { title: 'Р‘Р»РѕРі вЂ” ShiLOT', desc: 'РЎС‚Р°С‚СЊРё Рѕ С„СЂРёР»Р°РЅСЃРµ, СѓРїСЂР°РІР»РµРЅРёРё РїСЂРѕРµРєС‚Р°РјРё Рё РёСЃС‚РѕСЂРёРё СѓСЃРїРµС…Р° РЅР° ShiLOT.' },
  mobile:          { title: 'РњРѕР±РёР»СЊРЅРѕРµ РїСЂРёР»РѕР¶РµРЅРёРµ вЂ” ShiLOT', desc: 'РЎРєР°С‡Р°Р№С‚Рµ РјРѕР±РёР»СЊРЅРѕРµ РїСЂРёР»РѕР¶РµРЅРёРµ ShiLOT РґР»СЏ iOS Рё Android.' },
  support:         { title: 'РЎР»СѓР¶Р±Р° РїРѕРґРґРµСЂР¶РєРё вЂ” ShiLOT', desc: 'РЎРІСЏР¶РёС‚РµСЃСЊ СЃРѕ СЃР»СѓР¶Р±РѕР№ РїРѕРґРґРµСЂР¶РєРё ShiLOT.' },
  community:       { title: 'РЎРѕРѕР±С‰РµСЃС‚РІРѕ вЂ” ShiLOT', desc: 'РЎРѕРѕР±С‰РµСЃС‚РІРѕ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ Рё Р·Р°РєР°Р·С‡РёРєРѕРІ ShiLOT.' },
  admin:     { title: 'РђРґРјРёРЅ-РїР°РЅРµР»СЊ вЂ” ShiLOT', desc: 'РџР°РЅРµР»СЊ СѓРїСЂР°РІР»РµРЅРёСЏ РїР»Р°С‚С„РѕСЂРјРѕР№ ShiLOT.' },
  '404':     { title: 'РЎС‚СЂР°РЅРёС†Р° РЅРµ РЅР°Р№РґРµРЅР° вЂ” ShiLOT', desc: 'Р—Р°РїСЂР°С€РёРІР°РµРјР°СЏ СЃС‚СЂР°РЅРёС†Р° РЅРµ СЃСѓС‰РµСЃС‚РІСѓРµС‚. Р’РµСЂРЅРёС‚РµСЃСЊ РЅР° РіР»Р°РІРЅСѓСЋ ShiLOT.' },
};
function setPageMeta(route){
  var m = ROUTE_META[route] || ROUTE_META.home;
  document.title = m.title;
  var el = document.querySelector('meta[name="description"]');
  if (el) el.setAttribute('content', m.desc);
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
  const { route, param, params } = parsePath()
  setPageMeta(route)
  try { if (typeof window.ym === 'function') window.ym(110543133, 'hit', window.location.href) } catch(_){}
  setActiveNav(route)
  try { renderTopActions() } catch(_){}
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
      case 'home':     html = viewHome(); break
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
      case 'recovery': html = '<div class="container"><div class="card" style="text-align:center;padding:40px">РћР±СЂР°Р±РѕС‚РєР° СЃСЃС‹Р»РєРё РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёСЏвЂ¦</div></div>'; break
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
    html = `<div class="container"><div class="card">РћС€РёР±РєР°: ${esc(e.message)}</div></div>`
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
  var myOrders = App.state.orders.filter(function(o){ return o && (o?.clientId === me?.id || o?.freelancerId === me?.id) })
  var myServices = App.state.services.filter(function(s){ return s && s?.freelancerId === me?.id })
  var myTasks = App.state.tasks.filter(function(t){ return t && t?.clientId === me?.id })
  var myResponses = App.state.responses.filter(function(r){ return r && r?.freelancerId === me?.id })
  var html = ''
  if (tab === 'orders')       html = meOrders(myOrders, me)
  else if (tab === 'services')  html = meServices(myServices, me)
  else if (tab === 'tasks')     html = meTasks(myTasks, me)
  else if (tab === 'responses') html = meResponses(myResponses, me)
  else if (tab === 'transactions') html = '<div id="myTransactions"><div class="muted" style="text-align:center;padding:20px">Р—Р°РіСЂСѓР·РєР°...</div></div>'
  ct.innerHTML = html
  if (tab === 'transactions') App.renderTransactions?.()
  if (!ct._meDelegated){
    ct._meDelegated = true
    ;['click','change'].forEach(function(ev){
      ct.addEventListener(ev, function(e){
        var b = e.target.closest('[data-status]'); if (b){ e.preventDefault(); (async function(){
          var parts = b.dataset.status.split('|');
          if (await App.setOrderStatus(parts[0], parts[1])){ toast('РЎС‚Р°С‚СѓСЃ РѕР±РЅРѕРІР»С‘РЅ','success'); render(); }
        })(); return }
        b = e.target.closest('[data-accept]'); if (b){ e.preventDefault(); b.disabled = true; (async function(){
          try { if (await App.acceptWork(b.dataset.accept)){ toast('Р—Р°РєР°Р· РїСЂРёРЅСЏС‚! РЎСЂРµРґСЃС‚РІР° РїРµСЂРµРІРµРґРµРЅС‹ РёСЃРїРѕР»РЅРёС‚РµР»СЋ Р·Р° РІС‹С‡РµС‚РѕРј РєРѕРјРёСЃСЃРёРё ' + Math.round(PLATFORM_COMMISSION * 100) + '%.','success'); render(); } }
          catch(e2){ toast('РћС€РёР±РєР°: ' + e2.message, 'error'); }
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
            if (activeEntryId){ await App.stopTimer(activeEntryId); localStorage.removeItem(key); toast('РўР°Р№РјРµСЂ РѕСЃС‚Р°РЅРѕРІР»РµРЅ','success'); }
            else { var entry = await App.startTimer(orderId); localStorage.setItem(key, entry.id); toast('РўР°Р№РјРµСЂ Р·Р°РїСѓС‰РµРЅ','success'); }
            render();
          } catch(e2){ toast('РћС€РёР±РєР° С‚Р°Р№РјРµСЂР°','error'); }
        })(); return }
      })
    })
  }
}

function setActiveNav(route){
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.route === route))
  $$('#bottomNav a[data-bn-route]').forEach(a => a.classList.toggle('active', a.dataset.bnRoute === route))
}

function renderTopActions(){
  const me = App.me(); const root = $('#topActions')
  if (!me){
    root.innerHTML = `
      <button class="btn-ghost" id="openLogin">Р’РѕР№С‚Рё</button>
      <button class="btn-primary btn-sm" id="openRegister">Р РµРіРёСЃС‚СЂР°С†РёСЏ</button>`
    $('#openLogin').onclick    = () => showLogin()
    $('#openRegister').onclick = () => showRegister()
    return
  }
  const curStatus = me.activity_status || localStorage.getItem('user_activity_status') || 'free'
  const statusLabel = curStatus === 'free' ? 'РЎРІРѕР±РѕРґРµРЅ' : curStatus === 'busy' ? 'Р—Р°РЅСЏС‚' : 'Р’ РёРіСЂРµ (Dota 2)'
  const statusDotClass = curStatus === 'free' ? 'free' : curStatus === 'busy' ? 'busy' : 'dota'
  root.innerHTML = `
    <a class="nav-chat" href="/messages" data-link aria-label="РЎРѕРѕР±С‰РµРЅРёСЏ" id="msgIcon">
      <span>Р§Р°С‚</span>
      <span class="chat-pill" id="msgBadge" data-zero="true">0</span>
    </a>
    <div class="notif-wrap">
      <button class="notif-toggle" id="notifToggle" type="button" aria-label="РЈРІРµРґРѕРјР»РµРЅРёСЏ">
        рџ””
        <span class="notif-badge" id="notifBadge" data-zero="true">0</span>
      </button>
      <div class="notif-dropdown" id="notifDropdown"></div>
    </div>
    ${me.role === 'freelancer' ? `<div class="connects-widget" title="РљРѕРЅРЅРµРєС‚С‹">
      <span class="connects-icon">вљЎ</span>
      <span class="connects-count" id="connectsCount">${me.connectsRemaining ?? 50}</span>
    </div>` : ''}
    <button class="quests-trigger" id="questsTrigger" onclick="showQuestsModal()" title="Р•Р¶РµРґРЅРµРІРЅС‹Рµ РєРІРµСЃС‚С‹" aria-label="РљРІРµСЃС‚С‹">рџЋЇ</button>
    <button class="balance-widget" id="balanceTrigger" type="button">
      <span class="coin" aria-hidden="true">в‚Ѕ</span>
      <span class="amount" id="balanceAmount">${fmtAmount(me.balance)}<span class="cur"> в‚Ѕ</span></span>
    </button>
    <div class="user-menu">
      <button class="user-trigger" id="userTrigger">
        ${aviHTML(me)}
        <span style="font-weight:500">${esc(me.name.split(' ')[0]||'СЏ')}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="#6B7280"><path d="M7 10l5 5 5-5z"/></svg>
      </button>
      <div class="dropdown" id="userDropdown">
        <a href="/mytasks" data-link>РњРѕРё Р·Р°РґР°РЅРёСЏ</a>
        <a href="/bookmarks" data-link>РР·Р±СЂР°РЅРЅРѕРµ</a>
        <a href="/profile/${me.id}" data-link>РњРѕР№ РїСЂРѕС„РёР»СЊ</a>
        <a href="/messages" data-link>РЎРѕРѕР±С‰РµРЅРёСЏ</a>
        ${me.isAdmin ? `<a href="/admin" data-link>РђРґРјРёРЅ-РїР°РЅРµР»СЊ</a>` : ''}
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
              <span>РЎРІРѕР±РѕРґРµРЅ</span>
            </div>
            <div class="status-select-option" data-status="busy">
              <span class="status-dot busy"></span>
              <span>Р—Р°РЅСЏС‚</span>
            </div>
            <div class="status-select-option" data-status="dota">
              <span class="status-dot dota"></span>
              <span>Р’ РёРіСЂРµ (Dota 2)</span>
            </div>
          </div>
        </div>` : ''}

        <button id="doLogout">Р’С‹Р№С‚Рё</button>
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
    e.currentTarget.textContent = 'Р’С‹С…РѕРґРёРјвЂ¦'
    try { App.logout() } catch(_){}
    window.location.replace('/')
    setTimeout(() => { try { window.location.reload() } catch(_){} }, 50)
  }
}

function showDepositModal(tab){
  const me = App.me(); if (!me){ toast('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚','error'); showLogin(); return }
  const activeTab = tab || 'crypto'
  const USDC_RATE = window._paygateRate || 90
  const tabs = [
    { key:'crypto',  label:'РљСЂРёРїС‚РѕРІР°Р»СЋС‚Р°', icon:'в‚ї' },
    { key:'withdraw', label:'Р’С‹РІРµСЃС‚Рё', icon:'рџ“¤' },
  ]
  const tabHtml = tabs.map(t =>
    `<button type="button" class="wallet-tab ${t.key === activeTab ? 'active' : ''}" data-tab="${t.key}">${t.icon} ${t.label}</button>`
  ).join('')
  const titleText = activeTab === 'withdraw' ? 'Р’С‹РІРѕРґ СЃСЂРµРґСЃС‚РІ' : 'РџРѕРїРѕР»РЅРµРЅРёРµ Р±Р°Р»Р°РЅСЃР°'
  openModal(`
    <button class="close" data-close>&times;</button>
    <h2 id="walletModalTitle">${titleText}</h2>
    <p class="sub">Р‘Р°Р»Р°РЅСЃ: <b>${fmtAmount(me.balance)} в‚Ѕ</b></p>
    <div id="walletResumeContainer"></div>
    <div class="wallet-tabs">${tabHtml}</div>
    <form id="balForm">
      <div class="wallet-section" id="walletSection">
        <div class="form-row">
          <label id="balAmountLabel">РЎСѓРјРјР°${activeTab === 'crypto' ? ', в‚Ѕ <span class="muted small">(РјРёРЅ. 180 в‚Ѕ)</span>' : ', в‚Ѕ'}</label>
          <input class="input" type="number" name="amount" min="2" step="1" required
            placeholder="180" autocomplete="off" id="balAmount">
          <div class="err" data-err="amount"></div>
        </div>
        <div class="wallet-conversion" id="conversionHint">
          ${activeTab === 'crypto' ? 'в‰€ 0.00 USDC Рє РѕРїР»Р°С‚Рµ (РєСѓСЂСЃ 90 в‚Ѕ/USD)' : 'в‰€ 0.00 USDC (Polygon) РїРѕСЃР»Рµ РѕР±СЂР°Р±РѕС‚РєРё'}
        </div>
        <div id="withdrawWalletRow" class="form-row" style="display:${activeTab === 'withdraw' ? 'block' : 'none'}">
          <label>РђРґСЂРµСЃ РєРѕС€РµР»СЊРєР° USDC (Polygon)</label>
          <input class="input" name="wallet_address" placeholder="0x..." autocomplete="off">
          <div class="muted small">РЈРєР°Р¶РёС‚Рµ Р°РґСЂРµСЃ РІР°С€РµРіРѕ USDC-РєРѕС€РµР»СЊРєР° РІ СЃРµС‚Рё Polygon</div>
          <div class="err" data-err="wallet_address"></div>
        </div>
        <div class="wallet-chips" id="balChips">
          ${activeTab === 'crypto'
            ? [180,450,900,1800].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} в‚Ѕ</button>`).join('')
            : [1000,5000,10000,50000].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} в‚Ѕ</button>`).join('')}
        </div>
        <button class="wallet-btn wallet-btn-secondary" type="submit" data-mode="${activeTab === 'crypto' ? 'crypto' : 'withdraw'}" id="walletSubmit">
          ${activeTab === 'crypto' ? 'РџРѕРїРѕР»РЅРёС‚СЊ' : 'РћС‚РїСЂР°РІРёС‚СЊ Р·Р°РїСЂРѕСЃ'}
        </button>
        ${activeTab === 'withdraw' ? '<p style="margin:12px 0 0;font-size:12px;color:var(--gray);text-align:center;line-height:1.5">рџ•ђ Р—Р°СЏРІРєРё РЅР° РІС‹РІРѕРґ РѕР±СЂР°Р±Р°С‚С‹РІР°СЋС‚СЃСЏ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂРѕРј РІСЂСѓС‡РЅСѓСЋ РІ С‚РµС‡РµРЅРёРµ 24 С‡Р°СЃРѕРІ. РњРёРЅРёРјР°Р»СЊРЅР°СЏ СЃСѓРјРјР° РІС‹РІРѕРґР° вЂ” 1000 в‚Ѕ.</p>' : ''}
      </div>
    </form>
    <div class="wallet-recent" id="walletRecent" style="margin-top:16px"></div>
    <div class="wallet-status" id="cryptoStatus" style="display:none">
      <div id="pgSkeleton">
        <div class="skel skel-sq"></div>
        <div class="skel skel-addr-bar"></div>
      </div>
      <div id="pgContent" style="display:none">
        <div id="pgQrWrap" style="display:none;justify-content:center;align-items:center;width:100%;margin:16px 0"><img id="pgQr" style="margin:0 auto;display:block;border-radius:12px;background:#fff;padding:8px;width:180px;height:180px;box-shadow:0 4px 20px rgba(0,0,0,0.4)" alt="QR Code"></div>
        <p id="pgAddressLabel" style="font-size:13px;color:var(--gray);margin-bottom:4px">РћС‚РїСЂР°РІСЊС‚Рµ USDC РЅР° СЌС‚РѕС‚ Р°РґСЂРµСЃ (Polygon):</p>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px">
          <input class="input" id="pgAddress" readonly style="flex:1;font-family:monospace;font-size:13px;background:var(--bg2);cursor:text;user-select:all">
          <button class="wallet-chip" id="pgCopyBtn" type="button" title="РљРѕРїРёСЂРѕРІР°С‚СЊ" disabled>рџ“‹</button>
        </div>
        <p style="font-size:12px;color:var(--gray);line-height:1.5" id="pgAmountLine">РЎСѓРјРјР°: вЂ” USDC В· РЎРµС‚СЊ: Polygon</p>
        <p style="font-size:12px;color:var(--gray);line-height:1.5" id="pgExpiryLine"></p>
        <p style="font-size:12px;color:var(--gray);text-align:center;line-height:1.5;margin-top:8px">рџ’Ў РџРѕСЃР»Рµ РѕС‚РїСЂР°РІРєРё СЃСЂРµРґСЃС‚РІР° РїРѕСЃС‚СѓРїСЏС‚ РЅР° Р±Р°Р»Р°РЅСЃ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё РІ С‚РµС‡РµРЅРёРµ РЅРµСЃРєРѕР»СЊРєРёС… РјРёРЅСѓС‚.</p>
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
        conversionHint.textContent = `в‰€ ${(n / USDC_RATE).toFixed(2)} USDC Рє РѕРїР»Р°С‚Рµ (РєСѓСЂСЃ 90 в‚Ѕ/USD)`
        conversionHint.style.display = 'block'
      } else if (isWd){
        conversionHint.textContent = `в‰€ ${(n / USDC_RATE).toFixed(2)} USDC (Polygon) РїРѕСЃР»Рµ РѕР±СЂР°Р±РѕС‚РєРё`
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
      if (title) title.textContent = isWd ? 'Р’С‹РІРѕРґ СЃСЂРµРґСЃС‚РІ' : 'РџРѕРїРѕР»РЅРµРЅРёРµ Р±Р°Р»Р°РЅСЃР°'
      const walletRow = $('#withdrawWalletRow')
      if (walletRow) walletRow.style.display = isWd ? 'block' : 'none'
      if (form.wallet_address){
        form.wallet_address.value = ''
        const errDiv = form.querySelector('[data-err="wallet_address"]')
        if (errDiv) errDiv.textContent = ''
        submitBtn.disabled = false
      }
      const label = document.getElementById('balAmountLabel')
      label.innerHTML = key === 'crypto' ? 'РЎСѓРјРјР°, в‚Ѕ <span class="muted small">(РјРёРЅ. 180 в‚Ѕ)</span>' : 'РЎСѓРјРјР°, в‚Ѕ'
      balAmount.placeholder = key === 'crypto' ? '180' : '1000'
      balAmount.value = ''
      chips.innerHTML = key === 'crypto'
        ? [180,450,900,1800].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} в‚Ѕ</button>`).join('')
        : [1000,5000,10000,50000].map(v => `<button type="button" class="wallet-chip" data-quick="${v}">+${fmtAmount(v)} в‚Ѕ</button>`).join('')
      submitBtn.dataset.mode = key === 'crypto' ? 'crypto' : 'withdraw'
      submitBtn.textContent = key === 'crypto' ? 'РџРѕРїРѕР»РЅРёС‚СЊ' : 'РћС‚РїСЂР°РІРёС‚СЊ Р·Р°РїСЂРѕСЃ'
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
        p.textContent = 'рџ•ђ Р—Р°СЏРІРєРё РЅР° РІС‹РІРѕРґ РѕР±СЂР°Р±Р°С‚С‹РІР°СЋС‚СЃСЏ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂРѕРј РІСЂСѓС‡РЅСѓСЋ РІ С‚РµС‡РµРЅРёРµ 24 С‡Р°СЃРѕРІ. РњРёРЅРёРјР°Р»СЊРЅР°СЏ СЃСѓРјРјР° РІС‹РІРѕРґР° вЂ” 1000 в‚Ѕ.'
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
      errDiv.textContent = 'РџРѕР¶Р°Р»СѓР№СЃС‚Р°, РІРІРµРґРёС‚Рµ РєРѕСЂСЂРµРєС‚РЅС‹Р№ Р°РґСЂРµСЃ РєРѕС€РµР»СЊРєР° РІ СЃРµС‚Рё Polygon (С„РѕСЂРјР°С‚: 0x...)'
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
      const title = isCrypto ? 'РџРѕРїРѕР»РЅРµРЅРёСЏ' : 'Р’С‹РІРѕРґС‹'
      recentDiv.innerHTML = `<div class="wallet-recent-header" style="font-size:12px;font-weight:600;color:var(--t-muted,#6B7280);margin-bottom:8px">рџ“‹ РќРµРґР°РІРЅРёРµ ${title.toLowerCase()}</div>` +
        items.map(t => {
          const icon = isCrypto ? 'в†“' : 'в†‘'
          const color = isCrypto ? 'var(--green,#1DBF73)' : 'var(--gray,#6B7280)'
          const sign = fmtMoney(t.amount)
          const statusMap = { pending:'вЏі', paid:'вњ…', completed:'вњ…', rejected:'вќЊ', failed:'вќЊ', expired:'вЊ›' }
          return `<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--t-line,rgba(0,0,0,.06));font-size:12px">
            <span style="color:${color}">${icon} ${sign}</span>
            <span style="color:var(--t-muted,#6B7280);font-size:11px">${fmtDateTime(t.createdAt)}</span>
            <span>${statusMap[t.status]||'вЂ”'}</span>
          </div>`
        }).join('') +
        `<div style="text-align:center;margin-top:6px"><a href="/me?tab=transactions" data-link style="font-size:11px;color:var(--green,#1DBF73)">РЎРјРѕС‚СЂРµС‚СЊ РІСЃС‘ в†’</a></div>`
    } catch(_){ recentDiv.innerHTML = '' }
  }
  loadRecentOps()
  setTimeout(() => checkPendingResume(), 0)

  form.addEventListener('submit', async e => {
    e.preventDefault()
    const amount = Number(new FormData(form).get('amount'))
    const m = submitBtn.dataset.mode
    clearErrors(form)
    if (!Number.isFinite(amount) || amount <= 0){ return setErr(form,'amount','Р’РІРµРґРёС‚Рµ РїРѕР»РѕР¶РёС‚РµР»СЊРЅСѓСЋ СЃСѓРјРјСѓ') }
    if (m === 'crypto' && (amount < 180 || amount > 9000000)){ return setErr(form,'amount','РЎСѓРјРјР° РѕС‚ 180 РґРѕ 9 000 000 в‚Ѕ') }
    if (m === 'withdraw' && amount > Number(me.balance||0)){ return setErr(form,'amount','РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ') }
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
        if (pgAmountLine) pgAmountLine.innerHTML = 'РЎСѓРјРјР°: <b>' + (payment.quoted_usdc_amount || 'вЂ”') + ' USDC</b> В· РЎРµС‚СЊ: <b>Polygon</b>'
        if (pgExpiryLine && payment.expires_at) pgExpiryLine.textContent = 'вЏі РСЃС‚РµРєР°РµС‚: ' + fmtDateTime(new Date(payment.expires_at).getTime())
        return
      } else {
        const wa = form.wallet_address ? form.wallet_address.value.trim() : ''
        if (!wa){ submitBtn.disabled = false; submitBtn.textContent = old; return setErr(form,'wallet_address','РЈРєР°Р¶РёС‚Рµ Р°РґСЂРµСЃ РєРѕС€РµР»СЊРєР° USDC (Polygon)') }
        if (!WALLET_RE.test(wa)){ submitBtn.disabled = false; submitBtn.textContent = old; return setErr(form,'wallet_address','Р’РІРµРґРёС‚Рµ РєРѕСЂСЂРµРєС‚РЅС‹Р№ Р°РґСЂРµСЃ РєРѕС€РµР»СЊРєР° Polygon (РЅР°С‡РёРЅР°РµС‚СЃСЏ СЃ 0x Рё СЃРѕРґРµСЂР¶РёС‚ 42 СЃРёРјРІРѕР»Р°)') }
        const result = await App.requestWithdrawal(amount, wa)
        closeModal()
        updateBalanceWidget()
        toast(`Р—Р°РїСЂРѕСЃ РЅР° РІС‹РІРѕРґ ${fmtAmount(amount)} в‚Ѕ РѕС‚РїСЂР°РІР»РµРЅ. РЎС‚Р°С‚СѓСЃ: РѕР¶РёРґР°РµС‚ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ.`,'success')
      }
    } catch(err){
      section.style.display = 'block'; cryptoStatus.style.display = 'none'
      setErr(form,'amount', (err && err.message) || 'РћС€РёР±РєР° РѕРїРµСЂР°С†РёРё')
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
        timerEl.textContent = 'РСЃС‚С‘Рє'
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
    const timerText = remaining > 0 ? String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0') : 'РСЃС‚С‘Рє'
    const timerCls = remaining <= 0 ? ' is-expired' : (mins < 1 ? ' is-warning' : '')
    return '<div class="wallet-payment-resume" id="walletPaymentResume">' +
      '<div class="wallet-payment-resume__icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' +
        '</svg>' +
      '</div>' +
      '<div class="wallet-payment-resume__body">' +
        '<div class="wallet-payment-resume__top">' +
          '<strong class="wallet-payment-resume__title">РџР»Р°С‚С‘Р¶ РѕР¶РёРґР°РµС‚ РѕРїР»Р°С‚С‹</strong>' +
          '<span class="wallet-payment-resume__status">РћР¶РёРґР°РµС‚</span>' +
        '</div>' +
        '<p class="wallet-payment-resume__description">РџРµСЂРµРІРµРґРёС‚Рµ С‚РѕС‡РЅСѓСЋ СЃСѓРјРјСѓ USDC РЅР° СЃРѕР·РґР°РЅРЅС‹Р№ Р°РґСЂРµСЃ.</p>' +
        '<div class="wallet-payment-resume__details">' +
          '<div class="wallet-payment-resume__detail-item">' +
            '<span class="wallet-payment-resume__detail-label">Рљ РѕРїР»Р°С‚Рµ</span>' +
            '<b class="wallet-payment-resume__detail-value wallet-payment-resume__amount-value" id="pendingPaymentAmount">' + (pm.quoted_usdc_amount || 'вЂ”') + ' USDC</b>' +
          '</div>' +
          '<div class="wallet-payment-resume__detail-item">' +
            '<span class="wallet-payment-resume__detail-label">РћСЃС‚Р°Р»РѕСЃСЊ</span>' +
            '<b class="wallet-payment-resume__detail-value' + timerCls + '" id="pendingPaymentTimer">' + timerText + '</b>' +
          '</div>' +
        '</div>' +
        '<div class="wallet-payment-resume__actions" id="resumeActions">' +
          '<button type="button" class="wallet-payment-resume__continue" id="continuePendingPayment">РџСЂРѕРґРѕР»Р¶РёС‚СЊ РѕРїР»Р°С‚Сѓ</button>' +
          '<button type="button" class="wallet-payment-resume__cancel" id="cancelPendingPayment">РћС‚РјРµРЅРёС‚СЊ Р·Р°СЏРІРєСѓ</button>' +
        '</div>' +
        '<p class="wallet-payment-resume__warning">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>' +
          'Р•СЃР»Рё РІС‹ СѓР¶Рµ РѕС‚РїСЂР°РІРёР»Рё USDC, РґРѕР¶РґРёС‚РµСЃСЊ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ СЃРµС‚Рё.' +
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
    if (pgAmountLine) pgAmountLine.innerHTML = 'РЎСѓРјРјР°: <b>' + (pm.quoted_usdc_amount || 'вЂ”') + ' USDC</b> В· РЎРµС‚СЊ: <b>Polygon</b>'
    if (pgExpiryLine && pm.expires_at) pgExpiryLine.textContent = 'вЏі РСЃС‚РµРєР°РµС‚: ' + fmtDateTime(new Date(pm.expires_at).getTime())
  }

  function showCancelConfirm(pm, container){
    container.innerHTML =
      '<div class="wallet-payment-resume" id="walletPaymentResume">' +
        '<div class="wallet-payment-resume__body">' +
          '<div class="wallet-payment-resume-confirm-title">РћС‚РјРµРЅРёС‚СЊ Р·Р°СЏРІРєСѓ?</div>' +
          '<p class="wallet-payment-resume-confirm-text">Р•СЃР»Рё РїРµСЂРµРІРѕРґ СѓР¶Рµ РѕС‚РїСЂР°РІР»РµРЅ, Р»СѓС‡С€Рµ РґРѕР¶РґР°С‚СЊСЃСЏ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ СЃРµС‚Рё.</p>' +
          '<div class="wallet-payment-resume-confirm-actions">' +
            '<button type="button" class="wallet-payment-resume-confirm-back" id="cancelConfirmBack">РќР°Р·Р°Рґ</button>' +
            '<button type="button" class="wallet-payment-resume-confirm-yes" id="cancelConfirmYes">Р”Р°, РѕС‚РјРµРЅРёС‚СЊ</button>' +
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
      yesBtn.textContent = 'РћС‚РјРµРЅСЏРµРјвЂ¦'
      try {
        const { error } = await sb.from('paygate_payments').update({ status: 'cancelled' }).eq('id', pm.id)
        if (error) throw error
        try { localStorage.removeItem('pg_deposit_pending'); try { localStorage.removeItem('pg_payment_' + pm.id) } catch(_){} } catch(_){}
        if (_resumeTimer) { clearInterval(_resumeTimer); _resumeTimer = null }
        container.innerHTML = ''
        section.style.display = 'block'
        toast('Р—Р°СЏРІРєР° РЅР° РїРѕРїРѕР»РЅРµРЅРёРµ РѕС‚РјРµРЅРµРЅР°', 'success')
      } catch(err) {
        const errEl = document.getElementById('cancelError')
        if (errEl) errEl.textContent = err?.message || 'РћС€РёР±РєР° РѕС‚РјРµРЅС‹'
        yesBtn.disabled = false
        backBtn.disabled = false
        yesBtn.textContent = 'Р”Р°, РѕС‚РјРµРЅРёС‚СЊ'
      }
    }
  }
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
  try { localStorage.setItem('shilot_theme', theme) } catch(_){}
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', (THEME_META[theme] && THEME_META[theme].color) || '#1DBF73')
  document.querySelectorAll('.theme-dropdown .opt').forEach(el => {
    el.classList.toggle('active', el.dataset.themeKey === theme)
  })
}

function initTheme(){
  let saved = null
  try { saved = localStorage.getItem('shilot_theme') } catch(_){}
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
    el.textContent = wasOn ? 'в†' : 'в…'
    el.title = wasOn ? 'Р’ РёР·Р±СЂР°РЅРЅРѕРµ' : 'Р’ РёР·Р±СЂР°РЅРЅРѕРј'
    try {
      const nowOn = await App.toggleBookmark(type, id)
      if (nowOn === wasOn){
        el.classList.toggle('on')
        el.textContent = nowOn ? 'в†' : 'в…'
        el.title = nowOn ? 'Р’ РёР·Р±СЂР°РЅРЅРѕРµ' : 'Р’ РёР·Р±СЂР°РЅРЅРѕРј'
      }
      toast(nowOn ? 'Р”РѕР±Р°РІР»РµРЅРѕ РІ РёР·Р±СЂР°РЅРЅРѕРµ' : 'РЈРґР°Р»РµРЅРѕ РёР· РёР·Р±СЂР°РЅРЅРѕРіРѕ', 'success')
      if ($('#app')?.querySelector('.page-title h1')?.textContent === 'РР·Р±СЂР°РЅРЅРѕРµ' && !nowOn){
        const listCard = el.closest('[data-task], [data-service], .card.flat')
        if (listCard) listCard.remove()
        const remaining = $('#app')?.querySelectorAll('[data-task], [data-service], .card.flat')?.length
        if (!remaining && $('#app')){
          const cont = $('#app')?.querySelector('.container')
          if (cont) cont.innerHTML = `<div class="page-title"><h1>РР·Р±СЂР°РЅРЅРѕРµ</h1></div>${emptyState('РЈ РІР°СЃ РїРѕРєР° РЅРµС‚ РёР·Р±СЂР°РЅРЅС‹С… Р·Р°РїРёСЃРµР№. РќР°Р¶РёРјР°Р№С‚Рµ в† РЅР° Р·Р°РґР°РЅРёСЏС…, СѓСЃР»СѓРіР°С… Рё РїСЂРѕС„РёР»СЏС…, С‡С‚РѕР±С‹ РґРѕР±Р°РІРёС‚СЊ РёС… СЃСЋРґР°.')}`
        }
      }
    } catch(err){
      el.classList.toggle('on')
      el.textContent = wasOn ? 'в…' : 'в†'
      el.title = wasOn ? 'Р’ РёР·Р±СЂР°РЅРЅРѕРј' : 'Р’ РёР·Р±СЂР°РЅРЅРѕРµ'
      toast(err.message || 'РћС€РёР±РєР°', 'error')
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
window.openRespondForm = openRespondForm
window.openOrderForm = openOrderForm
window.openReviewForm = openReviewForm
window.openDisputeModal = openDisputeModal
window.openEditProfile = openEditProfile
window.openPortfolioModal = openPortfolioModal
window.openChatWith = openChatWith

initTheme()
$('#footYear').textContent = new Date().getFullYear()
window.addEventListener('popstate', () => { clearUnreadIfMessages(); render() })
function clearUnreadIfMessages(){ if (parsePath().route === 'messages') clearUnread() }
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
    if (app) { app.innerHTML = '<div class="container" style="padding:60px 0;text-align:center;color:#ef4444">РћС€РёР±РєР° Р·Р°РіСЂСѓР·РєРё: ' + esc(err.message||String(err)) + '</div>' }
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
  // РЎС‚СЂР°С…РѕРІРєР°: РєР»РёРє РїРѕ СЌР»РµРјРµРЅС‚Сѓ СЃРїРёСЃРєР° РґРёР°Р»РѕРіРѕРІ РґРѕР»Р¶РµРЅ РїРµСЂРµРєР»СЋС‡Р°С‚СЊ С‡Р°С‚
  // РґР°Р¶Рµ РµСЃР»Рё ChatController РЅРµ СЃРјРѕРЅС‚РёСЂРѕРІР°Р»СЃСЏ (РЅР°РїСЂРёРјРµСЂ, РїСЂРё РїРµСЂРІРѕРј СЂРµРЅРґРµСЂРµ).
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
        copyBtn.textContent = 'вњ…'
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
    // Р¤РѕСЂСЃРёСЂСѓРµРј Р°РєС‚РёРІР°С†РёСЋ РЅРѕРІРѕРіРѕ SW, С‡С‚РѕР±С‹ РїРѕР»СЊР·РѕРІР°С‚РµР»Рё РЅРµ СЃРёРґРµР»Рё РЅР° СЃС‚Р°СЂРѕРј РєСЌС€Рµ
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
  // Р‘РѕР»СЊС€Рµ РќР•Рў auto-reload РїСЂРё controllerchange вЂ” СѓР±СЂР°РЅРѕ, С‡С‚РѕР±С‹ F5 РЅРµ РїРµСЂРµР·Р°РіСЂСѓР¶Р°Р» СЃС‚СЂР°РЅРёС†Сѓ
}
