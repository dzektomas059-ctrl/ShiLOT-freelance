import { sb, SUPABASE_URL, PAYGATE_WALLET, PLATFORM_COMMISSION } from './config.min.js?v=32'
import { RealtimeManager } from './realtime.min.js?v=32'
import { $, $$, esc, fmtMoney, fmtDate, fmtDateTime, initials, colorFor, uid, safeUrl, rateLimit, plural, reviewsWord, ordersWord, debounce, shuffle, formatCountdown, getPluralForm, fmtAmount, toast, CATS, catName, CATEGORY_MAPPER, fallbackCounts } from './utils.min.js?v=32'

/* cross-module helpers accessed via window to avoid circular imports */

/* ----- mappers ----- */
export const fromProfile = p => p && ({
  id:p?.id, email:p?.email||'', name:p?.name||'', role:p?.role||'client',
  bio:p?.bio||'', specialization:p?.specialization||'',
  avatar:p?.avatar_url||'', cover_url:p?.cover_url||'',
  paymentDetails:p?.payment_details||'',
  rating:Number(p?.rating||0), reviews_count:p?.reviews_count||0,
  orders_done:p?.orders_done||0, orders_total:p?.orders_total||0,
  balance: Number(p?.balance||0),
  connectsRemaining: p?.connects_remaining != null ? Number(p?.connects_remaining) : 50,
  isAdmin: !!p?.is_admin,
  banned: !!p?.banned,
  lastSeen: p?.last_seen ? Date.parse(p.last_seen) : 0,
  notifPrefs: p?.notif_prefs || {order:true,proposal:true,message:true,review:true,system:true},
  referredBy: p?.referred_by || null,
  hasPremium: !!p?.has_premium,
  createdAt: p?.created_at ? Date.parse(p.created_at) : 0,
})
export const fromJob = j => j && ({
  id:j?.id, title:j?.title||'', description:j?.description||'',
  category:j?.category||'', budget:Number(j?.budget||0),
  clientId:j?.client_id, status:j?.status||'open',
  moderationStatus: j?.moderation_status || 'approved',
  createdAt: j?.created_at ? Date.parse(j.created_at) : 0,
})
export const fromService = s => s && ({
  id:s?.id, title:s?.title||'', description:s?.description||'',
  category:s?.category||'', price:Number(s?.price||0),
  freelancerId:s?.freelancer_id,
  moderationStatus: s?.moderation_status || 'approved',
  createdAt: s?.created_at ? Date.parse(s.created_at) : 0,
})
export const fromApplication = a => a && ({
  id:a?.id, taskId:a?.job_id, freelancerId:a?.freelancer_id,
  message:a?.message||'', status:a?.status||'pending',
  createdAt: a?.created_at ? Date.parse(a.created_at) : 0,
})
export const fromPortfolio = p => p && {
  id: p?.id, userId: p?.user_id, title: p?.title || '',
  description: p.description || '',
  imageUrl: p.image_url || '',
  imageUrls: Array.isArray(p.image_urls) ? p.image_urls.filter(Boolean)
    : (p.image_url ? [p.image_url] : []),
  projectUrl: p.project_url || '',
  createdAt: p.created_at ? Date.parse(p.created_at) : 0,
}
export const fromOrder = o => o && ({
  id:o?.id, serviceId:o?.service_id, clientId:o?.client_id, freelancerId:o?.freelancer_id,
  status:o?.status||'created', price:Number(o?.price||0), title:o?.title||'',
  paymentProof:o?.payment_proof||'',
  escrowAmount:Number(o?.escrow_amount||0),
  disputeReason:o?.dispute_reason||'',
  deliveredAt: o?.delivered_at ? Date.parse(o.delivered_at) : 0,
  autoCloseDays: o?.auto_close_days != null ? Number(o?.auto_close_days) : 3,
  autoCloseAt: o?.auto_close_at ? Date.parse(o.auto_close_at) : 0,
  closedAt: o?.closed_at ? Date.parse(o.closed_at) : 0,
  disputeOpenedAt: o?.dispute_opened_at ? Date.parse(o.dispute_opened_at) : 0,
  createdAt: o?.created_at ? Date.parse(o.created_at) : 0,
  updatedAt: o?.updated_at ? Date.parse(o.updated_at) : 0,
})
export const fromChat = c => c && ({
  id:c?.id,
  participants:[c?.client_id, c?.freelancer_id],
  clientId:c?.client_id, freelancerId:c?.freelancer_id,
  taskId:c?.job_id, orderId:c?.order_id,
  lastText:c?.last_text||'',
  lastAt: c?.last_at ? Date.parse(c.last_at) : (c?.created_at ? Date.parse(c.created_at) : 0),
  createdAt: c?.created_at ? Date.parse(c.created_at) : 0,
})
export const fromMessage = m => m && ({
  id:m?.id, chatId:m?.chat_id, senderId:m?.sender_id, text:m?.text||'',
  imageUrl:m?.image_url||'', fileName:m?.file_name||'', fileType:m?.file_type||'',
  clientId:m?.client_id||'',
  read: !!m?.read,
  deliveredAt: m?.delivered_at ? Date.parse(m.delivered_at) : null,
  readAt: m?.read_at ? Date.parse(m.read_at) : null,
  createdAt: m?.created_at ? Date.parse(m.created_at) : Date.now(),
  editedAt: m?.edited_at ? Date.parse(m.edited_at) : null,
  deletedAt: m?.deleted_at ? Date.parse(m.deleted_at) : null,
  deletedForAll: !!m?.deleted_for_all,
})
export function dataUrlToBlob(dataUrl){
  var parts = dataUrl.split(',')
  var mime = (parts[0].match(/:(.*?);/)||[])[1] || 'application/octet-stream'
  var bytes = atob(parts[1])
  var arr = new Uint8Array(bytes.length)
  for (var i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i)
  return new Blob([arr], { type: mime })
}
export const fromReview = r => r && ({
  id:r?.id, orderId:r?.order_id, serviceId:r?.service_id,
  reviewerId:r?.reviewer_id, targetId:r?.freelancer_id,
  targetRole:r?.target_role || 'freelancer',
  rating:Number(r?.stars||0), text:r?.text||'',
  createdAt: r?.created_at ? Date.parse(r.created_at) : 0,
})
export const fromProposal = p => p && ({
  id:p?.id, projectId:p?.task_id, freelancerId:p?.freelancer_id,
  title:p?.title||'', description:p?.description||'',
  price:Number(p?.price||0), deadline:p?.deadline||'',
  videoUrl:p?.video_url||'', status:p?.status||'pending',
  createdAt: p?.created_at ? Date.parse(p.created_at) : 0,
})
export const fromNotification = n => n && ({
  id:n?.id, userId:n?.user_id, type:n?.type||'system', title:n?.title||'',
  body:n?.body||'', data:(()=>{try{return typeof n?.data==='string'?JSON.parse(n.data):n?.data}catch{return n?.data}})()||null, link:n?.link||'',
  read: !!n?.is_read,
  createdAt: n?.created_at ? Date.parse(n.created_at) : Date.now(),
})
export const fromBookmark = b => b && ({
  id: b?.id,
  userId: b?.user_id,
  targetType: b?.target_type,
  targetId: b?.target_id,
  createdAt: b?.created_at ? Date.parse(b.created_at) : 0,
})
export const fromTavernProject = p => p && ({
  id:p?.id, title:p?.title||'', description:p?.description||'',
  budget:Number(p?.budget||0), category:p?.category||'',
  clientId:p?.client_id, status:p?.status||'open',
  proposalCount:Number(p?.proposal_count||0),
  createdAt: p?.created_at ? Date.parse(p.created_at) : 0,
  closedAt: p?.closed_at ? Date.parse(p.closed_at) : 0,
})
export const fromTavernProposal = p => p && ({
  id:p?.id, projectId:p?.project_id, freelancerId:p?.freelancer_id,
  coverLetter:p?.cover_letter||'', price:Number(p?.price||0),
  status:p?.status||'pending',
  createdAt: p?.created_at ? Date.parse(p.created_at) : 0,
})
export const fromWithdrawal = w => w && ({
  id:w?.id, userId:w?.user_id, amount:w?.amount,
  walletAddress:w?.wallet_address||'', status:w?.status||'pending',
  createdAt: w?.created_at ? Date.parse(w.created_at) : 0,
})
export const fromComplaint = c => c && ({
  id:c?.id, complainantId:c?.complainant_id, targetType:c?.target_type,
  targetId:c?.target_id, reason:c?.reason, status:c?.status||'pending',
  createdAt: c?.created_at ? Date.parse(c.created_at) : 0,
})
export const fromDeposit = d => d && ({
  id:d?.id, userId:d?.user_id, amount:Number(d?.amount||0),
  status:d?.status||'pending', txId:d?.tx_id||'',
  createdAt: d?.created_at ? Date.parse(d.created_at) : 0,
  updatedAt: d?.updated_at ? Date.parse(d.updated_at) : 0,
})
export const fromDispute = d => d && ({
  id:d?.id, orderId:d?.order_id, openedBy:d?.opened_by,
  reason:d?.reason||'', adminDecision:d?.admin_decision||'',
  clientShare:Number(d?.client_share||0),
  freelancerShare:Number(d?.freelancer_share||0),
  status:d?.status||'open',
  createdAt: d?.created_at ? Date.parse(d.created_at) : 0,
  resolvedAt: d?.resolved_at ? Date.parse(d.resolved_at) : 0,
})
export function upsertById(arr, item){
  if (!Array.isArray(arr) || !item || !item.id) return
  const i = arr.findIndex(x => x && x?.id === item?.id)
  if (i >= 0) arr[i] = item; else arr.unshift(item)
}
export const removeById = (arr, id) => Array.isArray(arr) ? arr.filter(x => x && x?.id !== id) : []

export async function ensureBucket(name){
  // Р‘Р°РєРµС‚С‹ (avatars/covers/portfolio/portfolio_videos) СЃРѕР·РґР°СЋС‚СЃСЏ РѕРґРёРЅ СЂР°Р· С‡РµСЂРµР·
  // docs/sql/setup_supabase.sql. РЈ anon/authenticated РєР»СЋС‡Р° РЅРµС‚ РїСЂР°РІ РЅР° СЃРѕР·РґР°РЅРёРµ
  // Р±Р°РєРµС‚РѕРІ (createBucket РІСЃРµРіРґР° РІРѕР·РІСЂР°С‰Р°РµС‚ 400) вЂ” СЂР°РЅСЊС€Рµ РєРѕРґ РІСЃС‘ СЂР°РІРЅРѕ РїС‹С‚Р°Р»СЃСЏ
  // РµРіРѕ РІС‹Р·РІР°С‚СЊ РїСЂРё РєР°Р¶РґРѕР№ Р·Р°РіСЂСѓР·РєРµ С„Р°Р№Р»Р°, С‡С‚Рѕ Рё РґР°РІР°Р»Рѕ Р»РёС€РЅСЋСЋ 400-РѕС€РёР±РєСѓ РІ РєРѕРЅСЃРѕР»Рё.
  // РўРµРїРµСЂСЊ С‚РѕР»СЊРєРѕ РјСЏРіРєР°СЏ РїСЂРѕРІРµСЂРєР°, Р±РµР· РїРѕРїС‹С‚РєРё СЃРѕР·РґР°С‚СЊ Р±Р°РєРµС‚.
  try {
    const { data: buckets } = await sb.storage.listBuckets()
    if (buckets && !buckets.some(b => b.id === name)){
      console.warn(`Р‘Р°РєРµС‚ "${name}" РЅРµ РЅР°Р№РґРµРЅ РІ Supabase Storage. Р’С‹РїРѕР»РЅРёС‚Рµ docs/sql/setup_supabase.sql, С‡С‚РѕР±С‹ РµРіРѕ СЃРѕР·РґР°С‚СЊ.`)
    }
  } catch(_){ /* listBuckets РјРѕР¶РµС‚ Р±С‹С‚СЊ РЅРµРґРѕСЃС‚СѓРїРµРЅ РґР»СЏ С‚РµРєСѓС‰РµР№ СЂРѕР»Рё вЂ” РЅРµ РєСЂРёС‚РёС‡РЅРѕ */ }
}
export function compressAndConvertImage(file, maxWidth, maxHeight, quality){
  maxWidth = maxWidth || 1000; maxHeight = maxHeight || 1000; quality = quality || 0.7
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (event) => {
      const img = new Image()
      img.src = event.target.result
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let width = img.width, height = img.height
        if (width > height){
          if (width > maxWidth){ height = Math.round((height * maxWidth) / width); width = maxWidth }
        } else {
          if (height > maxHeight){ width = Math.round((width * maxHeight) / height); height = maxHeight }
        }
        canvas.width = width; canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.onerror = (err) => reject(err)
    }
    reader.onerror = (err) => reject(err)
  })
}
export function showCustomNotification(title, body, type){
  type = type || 'info'
  const icons = { success:'вњ…', error:'вќЊ', info:'в„№пёЏ' }
  const existing = document.querySelector('.custom-notif-overlay')
  if (existing) existing.remove()
  const overlay = document.createElement('div')
  overlay.className = 'custom-notif-overlay'
  overlay.innerHTML = '<div class="custom-notif ' + type + '"><div class="cn-icon">' + (icons[type]||'?') + '</div><div class="cn-body"><div class="cn-title">' + esc(title) + '</div><div class="cn-text">' + esc(body) + '</div></div><button class="cn-close">&times;</button></div>'
  document.body.appendChild(overlay)
  overlay.querySelector('.cn-close').onclick = () => overlay.remove()
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove() }
  setTimeout(() => overlay.remove(), 4000)
}
export function validateForm(rules, formData){
  const errors = {}
  for (const field of Object.keys(rules)){
    const val = (formData[field]||'').toString().trim()
    const rule = rules[field]
    if (rule.required && !val){ errors[field] = rule.label + ' РѕР±СЏР·Р°С‚РµР»СЊРЅРѕ'; continue }
    if (rule.fieldType === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)){
      errors[field] = 'РќРµРєРѕСЂСЂРµРєС‚РЅС‹Р№ email'; continue
    }
    if (rule.minLen && val.length < rule.minLen){ errors[field] = 'РњРёРЅРёРјСѓРј ' + rule.minLen + ' СЃРёРјРІРѕР»РѕРІ'; continue }
    if (rule.fieldType === 'number' || rule.fieldType === 'money'){
      const num = Number(val)
      if (val && (isNaN(num) || num < (rule.minVal||0))){ errors[field] = 'РњРёРЅРёРјР°Р»СЊРЅРѕРµ Р·РЅР°С‡РµРЅРёРµ ' + (rule.minVal||0); continue }
      if (val && rule.maxVal && num > rule.maxVal){ errors[field] = 'РњР°РєСЃРёРјСѓРј ' + rule.maxVal; continue }
    }
  }
  return Object.keys(errors).length ? errors : null
}
export function applyFieldErrors(formEl, errors){
  formEl.querySelectorAll('.input, .textarea').forEach(el => { el.classList.remove('error'); const e = el.parentElement.querySelector('.field-err'); if (e) e.remove() })
  if (!errors) return
  for (const field of Object.keys(errors)){
    const inp = formEl.querySelector('[name="' + field + '"]')
    if (!inp) continue
    inp.classList.add('error')
    const existing = inp.parentElement.querySelector('.field-err')
    if (existing) existing.remove()
    const errEl = document.createElement('div')
    errEl.className = 'field-err'
    errEl.textContent = errors[field]
    inp.parentElement.appendChild(errEl)
    setTimeout(() => errEl.classList.add('show'), 10)
  }
}

/* ----- connects ----- */
export async function checkConnects(userId){
  const me = App.me()
  if (!me || me.id !== userId) {
    const { data: profile, error } = await sb.from('profiles').select('connects_remaining').eq('id', userId).single()
    if (error || !profile) return { ok: false, err: 'РћС€РёР±РєР° РїСЂРѕРІРµСЂРєРё РєРѕРЅРЅРµРєС‚РѕРІ' }
    const connects = profile.connects_remaining ?? 50
    if (connects < 1){
      showCustomNotification('РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РєРѕРЅРЅРµРєС‚РѕРІ', 'РЈ РІР°СЃ Р·Р°РєРѕРЅС‡РёР»РёСЃСЊ РєРѕРЅРЅРµРєС‚С‹. РџРѕРїРѕР»РЅРµРЅРёРµ РїСЂРѕРёСЃС…РѕРґРёС‚ РµР¶РµРјРµСЃСЏС‡РЅРѕ.', 'error')
      return { ok: false, err: 'no_connects' }
    }
    return { ok: true, connects }
  }
  const connects = me.connectsRemaining ?? 50
  if (connects < 1){
    showCustomNotification('РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РєРѕРЅРЅРµРєС‚РѕРІ', 'РЈ РІР°СЃ Р·Р°РєРѕРЅС‡РёР»РёСЃСЊ РєРѕРЅРЅРµРєС‚С‹. РџРѕРїРѕР»РЅРµРЅРёРµ РїСЂРѕРёСЃС…РѕРґРёС‚ РµР¶РµРјРµСЃСЏС‡РЅРѕ.', 'error')
    return { ok: false, err: 'no_connects' }
  }
  return { ok: true, connects }
}
export async function spendConnect(userId, currentConnects){
  const newConnects = Math.max(0, (currentConnects||50) - 1)
  await sb.from('profiles').update({ connects_remaining: newConnects }).eq('id', userId)
  const me = App.me()
  if (me && me.id === userId) me.connectsRemaining = newConnects
  const widget = document.querySelector('#connectsCount, .connects-count')
  if (widget) widget.textContent = newConnects
  return newConnects
}

/* ----- live category counters ----- */
export function renderCountersUI(countsObj){
  document.querySelectorAll('.category-card').forEach(card=>{
    const cn=card.getAttribute('data-category'), el=card.querySelector('.category-count')
    if(el&&cn&&countsObj[cn]!==undefined){ const t=countsObj[cn]; el.textContent=t+' '+getPluralForm(t,'РїСЂРµРґР»РѕР¶РµРЅРёРµ','РїСЂРµРґР»РѕР¶РµРЅРёСЏ','РїСЂРµРґР»РѕР¶РµРЅРёР№') }
  })
}
export function applyFallbackCounters(){ renderCountersUI(fallbackCounts); }
export function updateCategoryCounters(){
  try {
    var counts={"РљРѕРґ Рё РЎРєСЂРёРїС‚С‹":0,"Р”РёР·Р°Р№РЅ Рё РђСЂС‚":0,"РўРµРєСЃС‚С‹ Рё Р›РѕРєР°Р»РёР·Р°С†РёСЏ":0,"РџСЂРѕРґРІРёР¶РµРЅРёРµ Рё РўСЂР°С„РёРє":0,"РЎР°СѓРЅРґ Рё Р’РёРґРµРѕРјРѕРЅС‚Р°Р¶":0,"РР Рё РќРµР№СЂРѕСЃРµС‚Рё":0,"Р‘СѓСЃС‚ Рё РЈСЃР»СѓРіРё":0,"Р“РµР№РјРёРЅРі Рё Dota 2":0}
    var toName=function(cat){ var c=CATS.find(function(c){return c.id===cat;}); return c?c.name: (CATEGORY_MAPPER[cat]||cat); }
    App.state.tasks.forEach(function(t){ if(t.status!=='closed'&&t.status!=='completed'){ var n=toName(t.category); if(counts[n]!==undefined)counts[n]++; } })
    App.state.services.forEach(function(s){ var n=toName(s.category); if(counts[n]!==undefined)counts[n]++; })
    renderCountersUI(counts)
  } catch(e){ console.error('category counters error:',e); }
}

/* ----- voice messages ----- */
let mediaRecorder, audioChunks = [], isRecording = false
export async function toggleVoiceRecord(){
  const btn = document.getElementById('chatVoiceBtn')
  if(!btn) return
  if(!isRecording){
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaRecorder = new MediaRecorder(stream)
      audioChunks = []
      mediaRecorder.ondataavailable = e => audioChunks.push(e.data)
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/ogg' })
        const reader = new FileReader()
        reader.readAsDataURL(audioBlob)
        reader.onloadend = () => {
          const input = document.querySelector('.chat-form .input')
          if(input && reader.result) input.value = '[VOICE_MSG]:' + reader.result
        }
      }
      mediaRecorder.start()
      isRecording = true
      btn.classList.add('recording-active')
    } catch(e){ toast('РњРёРєСЂРѕС„РѕРЅ РЅРµРґРѕСЃС‚СѓРїРµРЅ','error') }
  } else {
    mediaRecorder.stop()
    isRecording = false
    btn.classList.remove('recording-active')
  }
}

/* ----- daily quests ----- */
const QUEST_POOLS = {
  freelancer: [
    { id:'respondTavern', label:'РћС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° 1 РїСЂРѕРµРєС‚ РІ РўР°РІРµСЂРЅРµ', target:1, reward:5, icon:'вљ”пёЏ' },
    { id:'sendChat', label:'РћС‚РїСЂР°РІРёС‚СЊ 5 СЃРѕРѕР±С‰РµРЅРёР№ РІ С‡Р°С‚Рµ', target:5, reward:3, icon:'рџ’¬' },
    { id:'addPortfolio', label:'Р”РѕР±Р°РІРёС‚СЊ 1 СЂР°Р±РѕС‚Сѓ РІ РїРѕСЂС‚С„РѕР»РёРѕ', target:1, reward:5, icon:'рџ–јпёЏ' },
    { id:'changeStatus', label:'РР·РјРµРЅРёС‚СЊ СЃС‚Р°С‚СѓСЃ РІ РїСЂРѕС„РёР»Рµ', target:1, reward:2, icon:'рџ”„' },
  ],
  client: [
    { id:'createTask', label:'РЎРѕР·РґР°С‚СЊ 1 РЅРѕРІРѕРµ Р·Р°РґР°РЅРёРµ РЅР° Р±РёСЂР¶Рµ', target:1, reward:5, icon:'рџ“‹' },
    { id:'viewProfiles', label:'РџСЂРѕСЃРјРѕС‚СЂРµС‚СЊ 3 РїСЂРѕС„РёР»СЏ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ', target:3, reward:2, icon:'рџ‘¤' },
    { id:'writeFirstMsg', label:'РќР°РїРёСЃР°С‚СЊ РїРµСЂРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ РёСЃРїРѕР»РЅРёС‚РµР»СЋ', target:1, reward:3, icon:'вњ‰пёЏ' },
    { id:'makeOrder', label:'РћС„РѕСЂРјРёС‚СЊ 1 СЃРґРµР»РєСѓ/Р·Р°РєР°Р·', target:1, reward:10, icon:'рџ¤ќ' },
  ]
}
function getQuestKey(){ const u=App.me(); return 'quests_'+((u&&u.id)||'anon') }
function getDateKey(){ return 'quests_date_'+((App.me()&&App.me().id)||'anon') }
function generateDailyQuests(){
  const me=App.me(); const pool=QUEST_POOLS[me&&me.role]||QUEST_POOLS.freelancer
  const picked=shuffle([...pool]).slice(0,3)
  return picked.map(q=>({...q,progress:0,claimed:false}))
}
export function getQuests(){
  const today=new Date().toDateString()
  if(localStorage.getItem(getDateKey())!==today){
    localStorage.setItem(getDateKey(),today)
    const qs=generateDailyQuests(); localStorage.setItem(getQuestKey(),JSON.stringify(qs)); return qs
  }
  try{ return JSON.parse(localStorage.getItem(getQuestKey())) }catch(e){ return generateDailyQuests() }
}
function saveQuests(qs){ localStorage.setItem(getQuestKey(),JSON.stringify(qs)) }
export function incrementQuestProgress(questId,amount){
  amount=amount||1; const qs=getQuests(); let changed=false
  qs.forEach(q=>{ if(q.id===questId && !q.claimed && q.progress<q.target){ q.progress=Math.min(q.target,q.progress+amount); changed=true } })
  if(changed){ saveQuests(qs); if(typeof window.playNotificationSound==='function')window.playNotificationSound() }
}
export async function claimQuestReward(questId){
  const qs=getQuests(); const q=qs.find(x=>x.id===questId); if(!q||q.claimed||q.progress<q.target) return
  q.claimed=true; saveQuests(qs)
  const uid=App.me()?.id; if(!uid) return
  const {data}=await sb.from('profiles').select('connects_remaining').eq('id',uid).single()
  if(data){
    const nc=(data.connects_remaining||50)+q.reward
    await sb.from('profiles').update({connects_remaining:nc}).eq('id',uid)
    if(App.me())App.me().connectsRemaining=nc
    const w=document.querySelector('#connectsCount, .connects-count'); if(w)w.textContent=nc
  }
  showQuestsModal()
  showCustomNotification('РќР°РіСЂР°РґР° РїРѕР»СѓС‡РµРЅР°!','Р’С‹ РїРѕР»СѓС‡РёР»Рё +'+q.reward+' РєРѕРЅРЅРµРєС‚РѕРІ Р·Р° В«'+q.label+'В»','success')
}
function timeToMidnight(){
  const n=new Date(); return new Date(n.getFullYear(),n.getMonth(),n.getDate()+1,0,0,0)-n
}
export function showQuestsModal(){
  showQuestsModal_impl()
}
/* quests modal rendered inline to avoid circular dep вЂ” called from window binding */
export function showQuestsModal_impl(){
  const qs=getQuests(); const totalDone=qs.filter(q=>q.claimed).length
  const totalAll=qs.length; const me=App.me()
  const { openModal, closeModal } = await_ui()
  openModal('<button class="close" data-close>&times;</button><div class="quests-modal"><h2>рџЋЇ Р•Р¶РµРґРЅРµРІРЅС‹Рµ РєРІРµСЃС‚С‹</h2><p class="sub">'+(me?'Р’С‹РїРѕР»РЅСЏР№ Р·Р°РґР°РЅРёСЏ Рё Р·Р°СЂР°Р±Р°С‚С‹РІР°Р№ РєРѕРЅРЅРµРєС‚С‹':'Р’РѕР№РґРё, С‡С‚РѕР±С‹ РїРѕР»СѓС‡Р°С‚СЊ РєРІРµСЃС‚С‹')+'</p><div class="quests-list">'+
    qs.map(q=>{
      const pct=Math.round((q.progress/q.target)*100)
      const statusHtml=q.claimed?'<span class="q-badge q-done">вњ… Р’С‹РїРѕР»РЅРµРЅРѕ</span>':(q.progress>=q.target?'<button class="btn-primary btn-sm q-claim-btn" onclick="window.claimQuestReward(\''+q.id+'\')">рџЋЃ Р—Р°Р±СЂР°С‚СЊ РЅР°РіСЂР°РґСѓ</button>':'<span class="q-badge q-progress">Р’ РїСЂРѕС†РµСЃСЃРµ</span>')
      return '<div class="quest-item"><div class="q-icon">'+q.icon+'</div><div class="q-body"><div class="q-label">'+q.label+'</div><div class="q-bar-wrap"><div class="q-bar"><div class="q-bar-fill" style="width:'+pct+'%"></div></div><span class="q-counter">'+q.progress+'/'+q.target+'</span></div><div class="q-reward">+'+(q.reward)+' РєРѕРЅРЅРµРєС‚'+(q.reward>1?'РѕРІ':'')+'</div></div><div class="q-status">'+statusHtml+'</div></div>'
    }).join('')+
    '</div><div class="quests-footer">Р’С‹РїРѕР»РЅРµРЅРѕ: '+totalDone+'/'+totalAll+' В· Р”Рѕ РѕР±РЅРѕРІР»РµРЅРёСЏ: <span id="questsTimer">'+formatCountdown(timeToMidnight())+'</span></div></div>')
  $('[data-close]').onclick = closeModal
  if(document.getElementById('questsTimer')){
    const iv=setInterval(()=>{
      const t=document.getElementById('questsTimer')
      if(!t){ clearInterval(iv); return }
      const left=timeToMidnight(); t.textContent=formatCountdown(left)
      if(left<=0){ clearInterval(iv); location.reload() }
    },1000)
  }
}
function await_ui(){
  return { openModal: window._openModal, closeModal: window._closeModal }
}

export async function changeUserStatus(status){
  const dot = document.querySelector('.status-indicator-dot')
  const label = document.querySelector('.status-text-label')
  if(dot){ dot.className='status-indicator-dot'
    if(status==='free'){ dot.classList.add('status-free'); if(label) label.textContent='РЎРІРѕР±РѕРґРµРЅ РґР»СЏ Р·Р°РєР°Р·РѕРІ' }
    else if(status==='busy'){ dot.classList.add('status-busy'); if(label) label.textContent='Р—Р°РЅСЏС‚ СЂР°Р±РѕС‚РѕР№' }
    else if(status==='dota'){ dot.classList.add('status-dota'); if(label) label.textContent='Р’ РёРіСЂРµ (Dota 2)' }
  }
  localStorage.setItem('user_activity_status', status)
  const me = App.me()
  if(!me) return
  me.activity_status = status
  incrementQuestProgress('changeStatus')
  const { error } = await sb.from('profiles').update({ activity_status: status }).eq('id', me.id)
  if (error){
    console.error('changeUserStatus failed:', error.message, error)
    toast('РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ СЃС‚Р°С‚СѓСЃ: ' + error.message, 'error')
    return
  }
  window.render()
}

/* =================================================================
   App вЂ” main state machine
   ================================================================= */
export const App = {
  state: {
    users: [], tasks: [], responses: [], services: [], orders: [],
    chats: [], messages: [], reviews: [], proposals: [], portfolio: [], session: null,
    ready: false, unread: 0, notifUnread: 0, notifications: [], bookmarks: [],
    complaints: [], withdrawals: [], disputes: [], deposits: [],
    pages: { jobs: 0, proposals: 0, users: 0 },
    hasMore: { jobs: true, proposals: true, users: true },
  },
  _pendingRender: null,
  _gen: 0,
  rt: null,
  _tavernProjects: [],
  _tavernProposals: [],

  async init(){
    const loader = document.getElementById('app-loader') || document.querySelector('.loader-overlay')
    try {
      console.log('Р—Р°РїСѓСЃРє РёРЅРёС†РёР°Р»РёР·Р°С†РёРё ShiLOT...')
      const hash = location.hash
      if (hash && (hash.includes('access_token=') || hash.includes('type=signup') || hash.includes('type=recovery') || hash.includes('error=access_denied'))){
        if (hash.includes('error=access_denied')){
          toast('Р’С…РѕРґ С‡РµСЂРµР· Google РѕС‚РјРµРЅС‘РЅ', 'error')
          history.replaceState(null,'',location.pathname)
        }
        const params = new URLSearchParams(hash.replace(/^#/,''))
        const access_token = params.get('access_token')
        const refresh_token = params.get('refresh_token')
        if (access_token){
          try { await sb.auth.setSession({ access_token, refresh_token }) } catch(e) { console.warn('OAuth setSession error:', e) }
        }
        try { history.replaceState(null, '', location.pathname + location.search) } catch(_){}
      }
      let session
      try {
        const { data } = await sb.auth.getSession()
        session = data?.session
      } catch(e) {
        console.error('РћС€РёР±РєР° РїСЂРѕРІРµСЂРєРё СЃРµСЃСЃРёРё Supabase:', e)
        session = null
      }
      this.state.session = session?.user?.id || null
      await this.fetchAll()
      if (this.state.session){
        try { await this.ensureProfile() } catch(e) { console.warn('ensureProfile error:', e) }
        try { this._cacheProfile() } catch(_){}
      }
      try {
        this.rt = new RealtimeManager({
          notification: p => this._onNotification(p),
          order: p => this._onOrder(p),
          profile: p => this._onProfile(p),
          job: p => this._onJob(p),
          service: p => this._onService(p),
          review: p => this._onReview(p),
          application: p => this._onApplication(p),
          proposal: p => this._onProposal(p),
          tavern_project: p => this._onTavernProject(p),
          tavern_proposal: p => this._onTavernProposal(p),
          chat: p => this._onChat(p),
          message: p => this._onMessage(p),
          complaint: p => { if (this.isAdmin()) { if (p.eventType === 'INSERT' && p.new) { upsertById(this.state.complaints, fromComplaint(p.new)); window.scheduleRender() } else if (p.eventType === 'UPDATE' && p.new) { upsertById(this.state.complaints, fromComplaint(p.new)); window.scheduleRender() } } },
          withdrawal: p => { if (this.isAdmin()) { if (p.eventType === 'INSERT' && p.new) { upsertById(this.state.withdrawals, fromWithdrawal(p.new)); window.scheduleRender() } else if (p.eventType === 'UPDATE' && p.new) { upsertById(this.state.withdrawals, fromWithdrawal(p.new)); window.scheduleRender() } } },
          dispute: p => { if (this.isAdmin()) { if (p.eventType === 'INSERT' && p.new) { upsertById(this.state.disputes, fromDispute(p.new)); window.scheduleRender() } else if (p.eventType === 'UPDATE' && p.new) { upsertById(this.state.disputes, fromDispute(p.new)); window.scheduleRender() } } },
        })
        this.rt.init(this.state.session, this.isAdmin())
      } catch(e) { console.warn('rt.init error:', e) }
      try {
        sb.auth.onAuthStateChange(async (event, sess) => {
          if (event === 'PASSWORD_RECOVERY'){
            window._closeModal()
            try { window.navigate('/home') } catch(_){}
            setTimeout(() => window.showSetNewPassword(), 100)
            return
          }
          const newId = sess?.user?.id || null
          if (newId !== this.state.session){
            this.state.session = newId
            if (!newId){ try { localStorage.removeItem('shilot_profile_cache') } catch(_){} }
            await this.fetchAll()
            this.lazyFetchAll()
            if (newId){
              await this.ensureProfile()
              this._cacheProfile()
            }
            this._gen++
            if (this.rt) this.rt.destroy()
            this.rt = new RealtimeManager({
              notification: p => this._onNotification(p),
              order: p => this._onOrder(p),
              profile: p => this._onProfile(p),
              job: p => this._onJob(p),
              service: p => this._onService(p),
              review: p => this._onReview(p),
              application: p => this._onApplication(p),
              proposal: p => this._onProposal(p),
              tavern_project: p => this._onTavernProject(p),
              tavern_proposal: p => this._onTavernProposal(p),
              chat: p => this._onChat(p),
              message: p => this._onMessage(p),
              complaint: p => { if (this.isAdmin()) { if (p.eventType === 'INSERT' && p.new) { upsertById(this.state.complaints, fromComplaint(p.new)); window.scheduleRender() } else if (p.eventType === 'UPDATE' && p.new) { upsertById(this.state.complaints, fromComplaint(p.new)); window.scheduleRender() } } },
              withdrawal: p => { if (this.isAdmin()) { if (p.eventType === 'INSERT' && p.new) { upsertById(this.state.withdrawals, fromWithdrawal(p.new)); window.scheduleRender() } else if (p.eventType === 'UPDATE' && p.new) { upsertById(this.state.withdrawals, fromWithdrawal(p.new)); window.scheduleRender() } } },
              dispute: p => { if (this.isAdmin()) { if (p.eventType === 'INSERT' && p.new) { upsertById(this.state.disputes, fromDispute(p.new)); window.scheduleRender() } else if (p.eventType === 'UPDATE' && p.new) { upsertById(this.state.disputes, fromDispute(p.new)); window.scheduleRender() } } },
            })
            this.rt.init(newId, this.isAdmin())
            window.renderTopActions()
            window.render()
            if (newId){
              this.touchOnline()
              if (event === 'SIGNED_IN' && !localStorage.getItem('role_prompt_done')){
                const u = this.me()
                if (u && (u.bio === null || u.bio === undefined || u.bio === '') && u.role === 'client'){
                  setTimeout(() => window.showRolePrompt(), 600)
                } else {
                  localStorage.setItem('role_prompt_done', '1')
                }
              }
            }
          }
        })
      } catch(e) { console.warn('onAuthStateChange setup error:', e) }
      if (this.state.session) {
        try { this.touchOnline() } catch(_){}
        const u = this.me()
        if (u && (u.bio === null || u.bio === undefined || u.bio === '') && u.role === 'client' && !localStorage.getItem('role_prompt_done')){
          setTimeout(() => window.showRolePrompt(), 600)
        }
      }
      setInterval(() => { if (this.state.session) try { this.touchOnline() } catch(_){} }, 60_000)
      const runAutoClose = () => { if (this.state.session) try { this.processExpiredOrders() } catch(_){} }
      if (this.state.session) setTimeout(runAutoClose, 3000)
      setInterval(runAutoClose, 5 * 60_000)
      setInterval(() => { try { window.refreshAutoCloseBanners() } catch(_){} }, 60_000)
      this.state.ready = true
    } catch(e){
      console.warn('Backend unavailable, showing demo:', e.message)
      this.state.ready = true
      this.state.demo = true
    } finally {
      if (loader) {
        loader.style.display = 'none'
        console.log('Р­РєСЂР°РЅ Р·Р°РіСЂСѓР·РєРё СЃРєСЂС‹С‚.')
      }
      this.state.isLoaded = true
      this.lazyFetchAll()
    }
  },
  async ensureProfile(){
    try {
      const uid = this.state.session
      if (!uid) return null
      const existing = this.state.users.find(u => u && u?.id === uid)
      const { data, error } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle()
      if (!error && data) {
        const p = fromProfile(data)
        if (existing) Object.assign(existing, p)
        else this.state.users.push(p)
        return p
      }
      if (existing) return existing
      const authResp = await sb.auth.getUser()
      const user = authResp.data?.user
      if (!user) return null
      const meta = user.user_metadata || {}
      const email = user.email || ''
      const name = meta.name || meta.full_name || email.split('@')[0] || 'User'
      const { data: d2, error: e2 } = await sb.from('profiles').upsert({
        id: uid, email, name, role: 'client'
      }).select().single()
      if (!e2 && d2) {
        const p = fromProfile(d2)
        this.state.users.push(p)
        return p
      }
      return null
    } catch(e) {
      console.warn('ensureProfile error:', e)
      return null
    }
  },
  async fetchAll(){
    this._gen++
    const gen = this._gen
    const safeQuery = async (label, promise) => {
      try {
        const res = await promise
        if (res && res.error) {
          console.warn(`fetchAll: "${label}" query returned error:`, res.error.message || res.error)
          if (typeof toast === 'function' && (label === 'services' || label === 'profiles')) {
            toast(`РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ ${label === 'services' ? 'СѓСЃР»СѓРіРё' : 'РїСЂРѕС„РёР»Рё'}: ` + (res.error.message || 'РѕС€РёР±РєР° СЃРµСЂРІРµСЂР°'), 'error')
          }
          return { data: [], error: res.error }
        }
        return res || { data: [] }
      }
      catch(e) {
        console.warn(`fetchAll: "${label}" query failed:`, e)
        if (typeof toast === 'function' && (label === 'services' || label === 'profiles')) {
          toast(`РћС€РёР±РєР° РїСЂРё Р·Р°РїСЂРѕСЃРµ ${label === 'services' ? 'СѓСЃР»СѓРі' : 'РїСЂРѕС„РёР»РµР№'}: ` + (e?.message || String(e)), 'error')
        }
        return { data: [], error: e }
      }
    }
    const [p, j, s] = await Promise.all([
      safeQuery('profiles', sb.from('public_profiles').select('*').range(0, 49)),
      safeQuery('jobs', sb.from('jobs').select('id,title,description,category,budget,client_id,status,moderation_status,created_at').order('created_at', { ascending: false }).range(0, 49)),
      safeQuery('services', sb.from('services').select('id,title,description,category,price,freelancer_id,moderation_status,created_at').order('created_at', { ascending: false }).limit(100)),
    ])
    if (gen !== this._gen) return
    this.state.users    = (p.data||[]).map(fromProfile)
    this.state.tasks    = (j.data||[]).map(fromJob)
    this.state.services = (s.data||[]).map(fromService)
    setTimeout(function(){ try { updateCategoryCounters() } catch(_){} }, 100)
  },
  async lazyFetchAll(){
    const sessionId = this.state.session
    const meId = sessionId
    const gen = this._gen
    const safeQuery = async (label, promise, cb) => {
      try {
        const res = await promise
        if (res && res.error) {
          console.warn(`lazyFetchAll: "${label}" query returned error:`, res.error.message || res.error)
          return
        }
        if (res && (res.data||[]).length > 0) {
          if (cb) cb(res.data)
          if (gen === this._gen && typeof window.scheduleRender === 'function') window.scheduleRender()
        }
      }
      catch(e) { console.warn(`lazyFetchAll: "${label}" query failed:`, e) }
    }
    const isAdm = this.isAdmin()
    safeQuery('applications', sb.from('applications').select('id,job_id,freelancer_id,message,status,created_at').order('created_at', { ascending: false }).limit(100), (d) => { this.state.responses = d.map(fromApplication) })
    safeQuery('orders', sb.from('orders').select('id,service_id,client_id,freelancer_id,status,price,title,payment_proof,escrow_amount,dispute_reason,delivered_at,auto_close_days,auto_close_at,closed_at,dispute_opened_at,created_at,updated_at').order('created_at', { ascending: false }).limit(100), (d) => { this.state.orders = d.map(fromOrder) })
    safeQuery('chats', sb.from('chats').select('id,client_id,freelancer_id,job_id,order_id,last_text,last_at,created_at').order('last_at', { ascending: false }).limit(100), (d) => { this.state.chats = d.map(fromChat) })
    safeQuery('reviews', sb.from('reviews').select('id,order_id,service_id,reviewer_id,freelancer_id,target_role,stars,text,created_at').order('created_at', { ascending: false }).limit(100), (d) => { this.state.reviews = d.map(fromReview) })
    safeQuery('proposals', sb.from('proposals').select('id,task_id,freelancer_id,title,description,price,deadline,video_url,status,created_at').order('created_at', { ascending: false }).range(0, 49), (d) => { this.state.proposals = d.map(fromProposal) })
    safeQuery('portfolio', sb.from('portfolio').select('id,user_id,title,description,image_url,image_urls,project_url,created_at').order('created_at', { ascending: false }).limit(100), (d) => { this.state.portfolio = d.map(fromPortfolio) })
    if (meId) {
      safeQuery('notifications', sb.from('notifications').select('id,user_id,type,title,body,data,link,is_read,created_at').eq('user_id', meId).order('created_at', { ascending: false }).limit(50), (d) => { this.state.notifications = d.map(fromNotification); this.state.notifUnread = this.state.notifications.filter(nt => !nt.read).length })
    }
    safeQuery('bookmarks', sb.from('bookmarks').select('id,user_id,target_type,target_id,created_at').limit(100), (d) => { this.state.bookmarks = d.map(fromBookmark) })
    safeQuery('tavern_projects', sb.from('tavern_projects').select('id,title,description,budget,category,client_id,status,proposal_count,created_at,closed_at').eq('status','open').order('created_at', { ascending: false }).limit(100), (d) => { this._tavernProjects = d.map(fromTavernProject) })
    if (meId) {
      safeQuery('tavern_proposals', sb.from('tavern_proposals').select('id,project_id,freelancer_id,cover_letter,price,status,created_at').eq('freelancer_id', meId).limit(100), (d) => { this._tavernProposals = d.map(fromTavernProposal) })
    }
    if (isAdm) {
      safeQuery('complaints', sb.from('complaints').select('id,complainant_id,target_type,target_id,reason,status,created_at'), (d) => { this.state.complaints = d.map(fromComplaint) })
      safeQuery('withdrawals', sb.from('withdrawals').select('id,user_id,amount,wallet_address,status,created_at').order('created_at', { ascending: false }).limit(100), (d) => { this.state.withdrawals = d.map(fromWithdrawal) })
      safeQuery('disputes', sb.from('disputes').select('id,order_id,opened_by,reason,admin_decision,client_share,freelancer_share,status,created_at,resolved_at').order('created_at', { ascending: false }), (d) => { this.state.disputes = d.map(fromDispute) })
    }
  },
  async loadMore(table){
    const cfg = {
      jobs:      { sb: 'jobs',            state: 'tasks',     mapper: fromJob,      order: ['created_at', false] },
      proposals: { sb: 'proposals',       state: 'proposals', mapper: fromProposal, order: ['created_at', false] },
      users:     { sb: 'public_profiles', state: 'users',     mapper: fromProfile,  order: null },
    }[table]
    if (!cfg){ toast('Unknown table: ' + table, 'error'); return }
    const page = (this.state.pages[table] || 0) + 1
    const from = page * 50
    const to = from + 49
    let q = sb.from(cfg.sb).select('*').range(from, to)
    if (cfg.order) q = q.order(cfg.order[0], { ascending: cfg.order[1] })
    const { data, error } = await q
    if (error){ toast('РћС€РёР±РєР° Р·Р°РіСЂСѓР·РєРё: ' + error.message, 'error'); return }
    if (!data || data.length === 0){
      this.state.hasMore[table] = false
      return
    }
    this.state[cfg.state].push(...data.map(cfg.mapper))
    this.state.pages[table] = page
    if (data.length < 50) this.state.hasMore[table] = false
  },

  /* ----- auth ----- */
  me(){
    if (!this.state.session) return null
    var u = this.state.users.find(u => u.id === this.state.session) || null
    if (!u){
      var cached = this._restoreProfile()
      if (cached){
        u = { id: this.state.session, name: cached.name, avatar: cached.avatar, cover_url: cached.cover_url, role: 'freelancer', bio: '', specialization: '', rating: 0, reviews_count: 0, orders_done: 0, orders_total: 0, balance: 0, lastSeen: 0, activity_status: 'free', isAdmin: false, notifPrefs: {} }
        this.state.users.push(u)
      }
    }
    if (u && u.banned) return null
    return u
  },
  _cacheProfile(){
    try {
      var u = this.me()
      if (!u) return
      var cache = { name: u.name, avatar: u.avatar, cover_url: u.cover_url, _ts: Date.now() }
      localStorage.setItem('shilot_profile_cache', JSON.stringify(cache))
    } catch(_){}
  },
  _restoreProfile(){
    try {
      var raw = localStorage.getItem('shilot_profile_cache')
      if (!raw) return null
      var cache = JSON.parse(raw)
      if (!cache || !cache._ts) return null
      return cache
    } catch(_){ return null }
  },
  async login(email, password){
    email = email.toLowerCase().trim()
    const loginPromise = sb.auth.signInWithPassword({ email, password })
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('РџСЂРµРІС‹С€РµРЅРѕ РІСЂРµРјСЏ РѕР¶РёРґР°РЅРёСЏ. РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.')), 12000)
    )
    let data, error
    try {
      ({ data, error } = await Promise.race([loginPromise, timeout]))
    } catch (e) {
      return { ok:false, err: e?.message || 'РЎРµС‚РµРІР°СЏ РѕС€РёР±РєР°. РџСЂРѕРІРµСЂСЊС‚Рµ РїРѕРґРєР»СЋС‡РµРЅРёРµ.' }
    }
    if (error){
      const m = /Invalid login|invalid_grant|invalid|email/i.test(error.message)
        ? 'РќРµРІРµСЂРЅС‹Р№ email РёР»Рё РїР°СЂРѕР»СЊ' : error.message
      return { ok:false, err: m }
    }
    this.state.session = data.user.id
    try { await this.fetchAll() } catch(_){}
    this.lazyFetchAll()
    try { await this.touchOnline() } catch(_){}
    this._cacheProfile()
    const user = this.me()
    return { ok:true, user }
  },
  async resetPassword(email){
    if (!email) throw new Error('Р’РІРµРґРёС‚Рµ email')
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    })
    if (error) throw error
  },
  async updatePassword(newPassword){
    if (!newPassword || newPassword.length < 6) throw new Error('РњРёРЅРёРјСѓРј 6 СЃРёРјРІРѕР»РѕРІ')
    const { error } = await sb.auth.updateUser({ password: newPassword })
    if (error) throw error
  },
  async register({ name, email, password, role }){
    email = email.toLowerCase().trim()
    const signUpPromise = sb.auth.signUp({
      email, password,
      options: { data: { name: name.trim(), role } },
    })
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('РџСЂРµРІС‹С€РµРЅРѕ РІСЂРµРјСЏ РѕР¶РёРґР°РЅРёСЏ. РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.')), 12000)
    )
    let data, error
    try {
      ({ data, error } = await Promise.race([signUpPromise, timeout]))
    } catch (e) {
      return { ok:false, err: e?.message || 'РЎРµС‚РµРІР°СЏ РѕС€РёР±РєР°. РџСЂРѕРІРµСЂСЊС‚Рµ РїРѕРґРєР»СЋС‡РµРЅРёРµ.' }
    }
    if (error){
      const m = error.message || ''
      let msg = m
      if (/already registered|exists|duplicate|registered/i.test(m)) msg = 'РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ СЃ С‚Р°РєРёРј email СѓР¶Рµ Р·Р°СЂРµРіРёСЃС‚СЂРёСЂРѕРІР°РЅ'
      else if (/password/i.test(m) && /short|6|weak/i.test(m)) msg = 'РџР°СЂРѕР»СЊ СЃР»РёС€РєРѕРј РєРѕСЂРѕС‚РєРёР№ (РјРёРЅРёРјСѓРј 6 СЃРёРјРІРѕР»РѕРІ)'
      else if (/email/i.test(m) && /invalid|valid/i.test(m)) msg = 'РќРµРєРѕСЂСЂРµРєС‚РЅС‹Р№ email'
      else if (/rate.?limit|too many/i.test(m)) msg = 'РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ РїРѕРїС‹С‚РѕРє. РџРѕРґРѕР¶РґРёС‚Рµ РјРёРЅСѓС‚Сѓ.'
      return { ok:false, err: msg }
    }
    if (!data?.session && !data?.user?.email_confirmed_at){
      return { ok:false, err: 'РџРѕРґС‚РІРµСЂР¶РґРµРЅРёРµ email РѕР±СЏР·Р°С‚РµР»СЊРЅРѕ. РћС‚РєСЂРѕР№С‚Рµ РїРёСЃСЊРјРѕ Рё РїРѕРґС‚РІРµСЂРґРёС‚Рµ СЂРµРіРёСЃС‚СЂР°С†РёСЋ.' }
    }
    this.state.session = data.user?.id || null
    if (this.state.session){
      const referredBy = localStorage.getItem('shilot_referred_by')
      try {
        const profileData = {
          id: this.state.session,
          email,
          name: name.trim(),
          role,
          bio: role === 'freelancer' ? 'РџСЂРёРІРµС‚! РЇ С„СЂРёР»Р°РЅСЃРµСЂ РЅР° ShiLOT.' : 'Р—Р°РєР°Р·С‡РёРє РЅР° ShiLOT.',
        }
        if (referredBy) {
          profileData.referred_by = referredBy
          localStorage.removeItem('shilot_referred_by')
        }
        await sb.from('profiles').upsert(profileData, { onConflict: 'id' })
      } catch(_) {}
    }
    return { ok:true, user: this.me(), session: data.session }
  },
  async logout(){
    this._gen++
    if (this.rt) this.rt.destroy()
    try { sb.auth.signOut({ scope: 'local' }) } catch(_){}
    try {
      for (const k of Object.keys(localStorage)){
        if (/^sb-.*-auth-token/.test(k) || k.startsWith('supabase.auth.')) localStorage.removeItem(k)
      }
      localStorage.removeItem('shilot_profile_cache')
    } catch(_){}
    this.state.session = null
    this.state.proposals = []
    this.state.messages = []
    this.state.chats = []
    this.state.chatUserStates = {}
  },

  /* ----- accessors ----- */
  user(id){ return this.state.users.find(u => u && String(u?.id) === String(id)) || null },
  task(id){ return this.state.tasks.find(t => t && String(t?.id) === String(id)) || null },
  service(id){ return this.state.services.find(s => s && String(s?.id) === String(id)) || null },
  order(id){ return this.state.orders.find(o => o && String(o?.id) === String(id)) || null },
  chat(id){ return this.state.chats.find(c => c && String(c?.id) === String(id)) || null },

  async ensureProfileById(userId){
    if (!userId || typeof userId !== 'string') return null
    if (this.user(userId)) return this.user(userId)
    this.state._loadedProfileIds = this.state._loadedProfileIds || {}
    if (this.state._loadedProfileIds[userId] === 'loading' || this.state._loadedProfileIds[userId] === 'not_found') return null
    this.state._loadedProfileIds[userId] = 'loading'
    try {
      if (typeof sb === 'undefined' || !sb?.from) return null
      const { data, error } = await sb.from('public_profiles').select('*').eq('id', userId).single()
      if (error || !data) {
        console.warn(`ensureProfileById(${userId}): profile not found or error:`, error?.message || error)
        this.state._loadedProfileIds[userId] = 'not_found'
        if (typeof window.scheduleRender === 'function') window.scheduleRender()
        else if (typeof window.render === 'function') window.render()
        return null
      }
      const prof = fromProfile(data)
      upsertById(this.state.users, prof)
      this.state._loadedProfileIds[userId] = true
      if (typeof window.scheduleRender === 'function') window.scheduleRender()
      else if (typeof window.render === 'function') window.render()
      return prof
    } catch(e) {
      console.error(`ensureProfileById(${userId}) error:`, e)
      this.state._loadedProfileIds[userId] = 'error'
      return null
    }
  },

  async ensureServiceAndProfile(id){
    if (!id || typeof id !== 'string') return null
    if (this.state._serviceNotFound?.[id]) return null
    if (this.state.loadingService === id) return null
    this.state.loadingService = id
    this.state._serviceNotFound = this.state._serviceNotFound || {}
    this.state._loadedServiceIds = this.state._loadedServiceIds || {}
    try {
      if (typeof sb === 'undefined' || !sb?.from) throw new Error('Supabase client not initialized')
      const { data, error } = await sb.from('services').select('*').eq('id', id).single()
      if (error || !data) {
        console.warn(`ensureServiceAndProfile(${id}): service not found or error:`, error?.message || error)
        this.state._serviceNotFound[id] = true
        this.state.loadingService = null
        if (typeof window.scheduleRender === 'function') window.scheduleRender()
        else if (typeof window.render === 'function') window.render()
        return null
      }
      const svc = fromService(data)
      upsertById(this.state.services, svc)
      this.state._loadedServiceIds[id] = true
      if (svc?.freelancerId) {
        await this.ensureProfileById(svc.freelancerId)
      }
    } catch(e) {
      console.error(`ensureServiceAndProfile(${id}) error:`, e)
      this.state._serviceNotFound[id] = true
    } finally {
      if (this.state.loadingService === id) {
        this.state.loadingService = null
      }
      if (typeof window.scheduleRender === 'function') window.scheduleRender()
      else if (typeof window.render === 'function') window.render()
    }
  },

  async ensureTaskAndClient(id){
    if (!id || typeof id !== 'string') return null
    if (this.state._taskNotFound?.[id]) return null
    if (this.state.loadingTask === id) return null
    this.state.loadingTask = id
    this.state._taskNotFound = this.state._taskNotFound || {}
    this.state._loadedTaskIds = this.state._loadedTaskIds || {}
    try {
      if (typeof sb === 'undefined' || !sb?.from) throw new Error('Supabase client not initialized')
      const { data, error } = await sb.from('jobs').select('*').eq('id', id).single()
      if (error || !data) {
        console.warn(`ensureTaskAndClient(${id}): task not found or error:`, error?.message || error)
        this.state._taskNotFound[id] = true
        this.state.loadingTask = null
        if (typeof window.scheduleRender === 'function') window.scheduleRender()
        else if (typeof window.render === 'function') window.render()
        return null
      }
      const t = fromJob(data)
      upsertById(this.state.tasks, t)
      this.state._loadedTaskIds[id] = true
      if (t?.clientId) {
        await this.ensureProfileById(t.clientId)
      }
    } catch(e) {
      console.error(`ensureTaskAndClient(${id}) error:`, e)
      this.state._taskNotFound[id] = true
    } finally {
      if (this.state.loadingTask === id) {
        this.state.loadingTask = null
      }
      if (typeof window.scheduleRender === 'function') window.scheduleRender()
      else if (typeof window.render === 'function') window.render()
    }
  },

  /* ----- mutations ----- */
  async createTask({ title, description, category, budget }){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    if (!rateLimit('task:'+me.id, 5, 60000)) throw new Error('РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ Р·Р°РґР°РЅРёР№. РџРѕРґРѕР¶РґРёС‚Рµ РјРёРЅСѓС‚Сѓ.')
    const { data, error } = await sb.from('jobs').insert([{
      title, description, category, budget: Number(budget)||0, client_id: me.id, status: 'open',
    }]).select().single()
    if (error) throw error
    const t = fromJob(data)
    upsertById(this.state.tasks, t)
    const freelancers = this.state.users.filter(u => u.role === 'freelancer')
    for (const f of freelancers){
      this.createNotification(f.id, 'order',
        `РќРѕРІРѕРµ Р·Р°РґР°РЅРёРµ: ${t.title}`,
        `${me.name} РёС‰РµС‚ РёСЃРїРѕР»РЅРёС‚РµР»СЏ, Р±СЋРґР¶РµС‚ ${t.budget}в‚Ѕ`, { taskId: t.id },
        '#task/' + t.id)
    }
    return t
  },
  async adminCreateTask({ title, description, category, budget, clientId, autoApprove }){
    const me = this.me()
    if (!me || !this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    if (!clientId) throw new Error('РќРµ РІС‹Р±СЂР°РЅ РєР»РёРµРЅС‚')
    const payload = {
      title, description, category, budget: Number(budget)||0,
      client_id: clientId, status: 'open',
      moderation_status: autoApprove ? 'approved' : 'pending',
    }
    const { data, error } = await sb.from('jobs').insert([payload]).select().single()
    if (error) throw error
    const t = fromJob(data)
    upsertById(this.state.tasks, t)
    return t
  },
  async deleteTask(id){
    const me = this.me(); const t = this.task(id)
    if (!t || !me || t.clientId !== me.id) return false
    const { error } = await sb.from('jobs').delete().eq('id', id)
    if (error) return false
    this.state.tasks = removeById(this.state.tasks, id)
    this.state.responses = this.state.responses.filter(r => r.taskId !== id)
    return true
  },
  async respond(taskId, message){
    const me = this.me(); const t = this.task(taskId)
    if (!me || !t) return null
    if (t.clientId === me.id) return { err: 'Р’С‹ РЅРµ РјРѕР¶РµС‚Рµ РѕС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° СЃРІРѕС‘ Р·Р°РґР°РЅРёРµ' }
    if (!rateLimit('respond:'+me.id, 3, 10000)) return { err: 'РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ РѕС‚РєР»РёРєРѕРІ. РџРѕРґРѕР¶РґРёС‚Рµ 10 СЃРµРєСѓРЅРґ.' }
    if (this.state.responses.some(r => r.taskId === taskId && r.freelancerId === me.id)) {
      return { dup:true }
    }
    const cc = await checkConnects(me.id)
    if (!cc.ok) return { err: cc.err }
    const { data: appl, error } = await sb.from('applications').insert([{
      job_id: taskId, freelancer_id: me.id, message,
    }]).select().single()
    if (error){
      if (/duplicate|unique/i.test(error.message)) return { dup:true }
      return { err: error.message }
    }
    await spendConnect(me.id, cc.connects)
    upsertById(this.state.responses, fromApplication(appl))
    const chat = await this.ensureChat(me.id, t.clientId, { taskId })
    await this.sendMessage(chat.id, me.id, `РћС‚РєР»РёРє РЅР° В«${t.title}В»: ${message}`)
    this.createNotification(t.clientId, 'proposal',
      `РќРѕРІС‹Р№ РѕС‚РєР»РёРє РЅР° В«${t.title}В»`,
      `${me.name} РѕС‚РєР»РёРєРЅСѓР»СЃСЏ РЅР° РІР°С€Рµ Р·Р°РґР°РЅРёРµ`, { taskId: t.id, freelancerId: me.id },
      '#task/' + t.id)
    return { ok:true, response: fromApplication(appl), chatId: chat.id }
  },
  async createService({ title, description, price, category }){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    if (!rateLimit('svc:'+me.id, 5, 60000)) throw new Error('РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ СѓСЃР»СѓРі. РџРѕРґРѕР¶РґРёС‚Рµ РјРёРЅСѓС‚Сѓ.')
    const { data, error } = await sb.from('services').insert([{
      title, description, price: Number(price)||0, category, freelancer_id: me.id,
    }]).select().single()
    if (error) throw error
    const s = fromService(data)
    upsertById(this.state.services, s)
    return s
  },
  async deleteService(id){
    const me = this.me(); const s = this.service(id)
    if (!s || !me || s.freelancerId !== me.id) return false
    const { error } = await sb.from('services').delete().eq('id', id)
    if (error) return false
    this.state.services = removeById(this.state.services, id)
    return true
  },
  async orderService(serviceId, message){
    const me = this.me(); const s = this.service(serviceId)
    if (!me) return { err: 'Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚' }
    if (!s) return { err: 'РЈСЃР»СѓРіР° РЅРµ РЅР°Р№РґРµРЅР°' }
    if (s.freelancerId === me.id) return { self:true }
    if (!s.price || s.price < 1) return { err: 'РќРµРєРѕСЂСЂРµРєС‚РЅР°СЏ С†РµРЅР° СѓСЃР»СѓРіРё' }
    if (!rateLimit('order:'+me.id, 3, 10000)) return { err: 'РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ Р·Р°РєР°Р·РѕРІ. РџРѕРґРѕР¶РґРёС‚Рµ 10 СЃРµРєСѓРЅРґ.' }
    const existing = this.state.orders.find(o => o.serviceId === serviceId && o.clientId === me.id && (o.status === 'created' || o.status === 'paid_escrow' || o.status === 'in_progress'))
    if (existing) return { dup:true }
    const { data: ord, error } = await sb.from('orders').insert([{
      service_id: s.id, client_id: me.id, freelancer_id: s.freelancerId,
      title: s.title, price: s.price, status: 'created',
      escrow_amount: 0,
    }]).select().single()
    if (error) return { err: error.message }
    const order = fromOrder(ord)
    upsertById(this.state.orders, order)
    this.createNotification(s.freelancerId, 'order',
      'РќРѕРІС‹Р№ Р·Р°РєР°Р· РЅР° РІР°С€Сѓ СѓСЃР»СѓРіСѓ',
      `В«${s.title}В» РѕС‚ ${me.name}`, { orderId: order.id },
      '#me?tab=orders')
    const chat = await this.ensureChat(me.id, s.freelancerId, { orderId: order.id })
    await this.sendMessage(chat.id, me.id,
      `РћС„РѕСЂРјРёР» Р·Р°РєР°Р· РЅР° СѓСЃР»СѓРіСѓ В«${s.title}В».${message ? ' РљРѕРјРјРµРЅС‚Р°СЂРёР№: ' + message : ''}`)
    return { ok:true, order, chatId: chat.id }
  },
  async setOrderStatus(id, status, paymentProof, disputeReason){
    const me = this.me(); if (!me) return false
    const oldOrder = this.order(id)
    if (!oldOrder) return false
    if (oldOrder.clientId !== me.id && oldOrder.freelancerId !== me.id && !this.isAdmin()) return false
    const validStatuses = ['created','paid_escrow','in_progress','under_review','completed','cancelled','disputed']
    if (!validStatuses.includes(status)) return false
    if (oldOrder.status === 'completed' || oldOrder.status === 'cancelled') return false
    const transitions = {
      created: ['paid_escrow','cancelled'],
      paid_escrow: ['in_progress','cancelled','disputed'],
      in_progress: ['under_review','cancelled','disputed'],
      under_review: ['completed','in_progress','cancelled','disputed'],
      disputed: ['completed','cancelled'],
      completed: [],
      cancelled: [],
    }
    const allowed = transitions[oldOrder.status] || []
    if (!allowed.includes(status) && !this.isAdmin()) return false
    const who = {
      'created-paid_escrow': 'client',
      'paid_escrow-in_progress': 'freelancer',
      'in_progress-under_review': 'freelancer',
      'under_review-completed': 'client',
      'under_review-in_progress': 'client',
      'paid_escrow-disputed': 'both',
      'in_progress-disputed': 'both',
      'under_review-disputed': 'both',
      'disputed-completed': 'admin',
      'disputed-cancelled': 'admin',
    }
    const role = who[oldOrder.status + '-' + status] || 'both'
    if (role === 'client' && oldOrder.clientId !== me.id && !this.isAdmin()) return false
    if (role === 'freelancer' && oldOrder.freelancerId !== me.id && !this.isAdmin()) return false
    const updateData = { status, updated_at: new Date().toISOString() }
    if (status === 'paid_escrow' && paymentProof) updateData.payment_proof = paymentProof
    if (status === 'disputed' && disputeReason) updateData.dispute_reason = disputeReason
    if (oldOrder.status === 'under_review' && status !== 'under_review') {
      updateData.auto_close_at = null
      if (status === 'completed' || status === 'cancelled') updateData.closed_at = new Date().toISOString()
      if (status === 'disputed') updateData.dispute_opened_at = new Date().toISOString()
    }
    try {
      const { data, error } = await sb.from('orders')
        .update(updateData).eq('id', id).select().single()
      if (error) return false
      const order = fromOrder(data)
      upsertById(this.state.orders, order)
      const otherId = order.clientId === me.id ? order.freelancerId : order.clientId
      const statusLabels = {
        created:'РћР¶РёРґР°РµС‚ РѕРїР»Р°С‚С‹', paid_escrow:'РћРїР»Р°С‡РµРЅРѕ (СЌСЃРєСЂРѕСѓ)',
        in_progress:'Р’ СЂР°Р±РѕС‚Рµ', under_review:'РќР° РїСЂРѕРІРµСЂРєРµ',
        completed:'Р—Р°РІРµСЂС€С‘РЅ', cancelled:'РћС‚РјРµРЅС‘РЅ', disputed:'РЎРїРѕСЂ',
      }
      this.createNotification(otherId, 'order',
        `РЎС‚Р°С‚СѓСЃ Р·Р°РєР°Р·Р° РёР·РјРµРЅС‘РЅ: ${statusLabels[status]||status}`,
        `Р—Р°РєР°Р· В«${order.title}В» С‚РµРїРµСЂСЊ В«${statusLabels[status]||status}В»`, { orderId: order.id },
        '#me?tab=orders')
      const other = this.user(otherId)
      if (other && other.email){
        this.sendEmail(other.email,
          `РЎС‚Р°С‚СѓСЃ Р·Р°РєР°Р·Р° РёР·РјРµРЅС‘РЅ вЂ” ShiLOT`,
          `<h2>РЎС‚Р°С‚СѓСЃ Р·Р°РєР°Р·Р°: ${statusLabels[status]||status}</h2>
           <p>Р—Р°РєР°Р· <strong>${esc(order.title)}</strong> #${order.id} С‚РµРїРµСЂСЊ В«${statusLabels[status]||status}В».</p>
           <p><a href="${location.origin}${location.pathname}#me?tab=orders">РћС‚РєСЂС‹С‚СЊ Р·Р°РєР°Р·С‹</a></p>`)
      }
      return true
    } catch(e){
      console.error('setOrderStatus error:', e)
      return false
    }
  },
  async markOrderDone(orderId){
    const me = this.me(); if (!me) return false
    const o = this.order(orderId); if (!o) return false
    if (o.freelancerId !== me.id){ toast('РўРѕР»СЊРєРѕ РёСЃРїРѕР»РЅРёС‚РµР»СЊ РјРѕР¶РµС‚ СЃРґР°С‚СЊ СЂР°Р±РѕС‚Сѓ','error'); return false }
    if (o.status !== 'in_progress' && o.status !== 'under_review'){
      toast('РЎРґР°С‚СЊ СЂР°Р±РѕС‚Сѓ РјРѕР¶РЅРѕ С‚РѕР»СЊРєРѕ РґР»СЏ Р°РєС‚РёРІРЅРѕРіРѕ Р·Р°РєР°Р·Р°','error'); return false
    }
    const days = Math.max(1, Math.min(30, Number(o.autoCloseDays || 3)))
    const now = new Date()
    const autoCloseAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)
    const patch = {
      status: 'under_review',
      delivered_at: now.toISOString(),
      auto_close_at: autoCloseAt.toISOString(),
      auto_close_days: days,
      updated_at: now.toISOString(),
    }
    try {
      const { data, error } = await sb.from('orders').update(patch).eq('id', orderId).select().single()
      if (error){
        console.error('markOrderDone error:', error)
        toast('РќРµ СѓРґР°Р»РѕСЃСЊ СЃРґР°С‚СЊ СЂР°Р±РѕС‚Сѓ: ' + (error.message||'РѕС€РёР±РєР° Р‘Р”'), 'error')
        return false
      }
      const order = fromOrder(data)
      upsertById(this.state.orders, order)
      this.createNotification(order.clientId, 'order',
        'РСЃРїРѕР»РЅРёС‚РµР»СЊ СЃРґР°Р» СЂР°Р±РѕС‚Сѓ',
        `Р—Р°РєР°Р· В«${order.title}В» РѕР¶РёРґР°РµС‚ РІР°С€РµР№ РїСЂРѕРІРµСЂРєРё. РђРІС‚Рѕ-Р·Р°РєСЂС‹С‚РёРµ С‡РµСЂРµР· ${days} РґРЅ.`,
        { orderId: order.id },
        '#me?tab=orders')
      const client = this.user(order.clientId)
      if (client && client.email){
        this.sendEmail(client.email,
          `РСЃРїРѕР»РЅРёС‚РµР»СЊ СЃРґР°Р» СЂР°Р±РѕС‚Сѓ вЂ” ShiLOT`,
          `<h2>Р Р°Р±РѕС‚Р° РїРѕ Р·Р°РєР°Р·Сѓ СЃРґР°РЅР°</h2>
           <p>Р—Р°РєР°Р· <strong>${esc(order.title)}</strong> РѕР¶РёРґР°РµС‚ РІР°С€РµР№ РїСЂРѕРІРµСЂРєРё.</p>
           <p>РђРІС‚Рѕ-Р·Р°РєСЂС‹С‚РёРµ С‡РµСЂРµР· <strong>${days} РґРЅ.</strong> вЂ” РїСЂРёРјРёС‚Рµ СЂР°Р±РѕС‚Сѓ РёР»Рё РѕС‚РєСЂРѕР№С‚Рµ СЃРїРѕСЂ.</p>
           <p><a href="${location.origin}${location.pathname}#me?tab=orders">РџСЂРѕРІРµСЂРёС‚СЊ Р·Р°РєР°Р·</a></p>`)
      }
      toast(`Р Р°Р±РѕС‚Р° СЃРґР°РЅР°. РђРІС‚Рѕ-Р·Р°РєСЂС‹С‚РёРµ С‡РµСЂРµР· ${days} РґРЅ.`, 'success')
      return true
    } catch(e){
      console.error('markOrderDone exception:', e)
      toast('РќРµ СѓРґР°Р»РѕСЃСЊ СЃРґР°С‚СЊ СЂР°Р±РѕС‚Сѓ','error')
      return false
    }
  },
  async processExpiredOrders(){
    if (!this.state.session) return 0
    const me = this.me()
    const candidateIds = this.state.orders
      .filter(o => o.status === 'under_review' && o.autoCloseAt && o.autoCloseAt < Date.now())
      .map(o => o.id)
    if (!candidateIds.length) return 0
    try {
      const now = new Date().toISOString()
      const { data, error } = await sb.from('orders')
        .update({
          status: 'completed',
          closed_at: now,
          auto_close_at: null,
          updated_at: now,
        })
        .in('id', candidateIds)
        .eq('status', 'under_review')
        .select()
      if (error){
        console.warn('processExpiredOrders error:', error)
        return 0
      }
      const closed = (data || []).map(fromOrder)
      if (!closed.length) return 0
      closed.forEach(o => upsertById(this.state.orders, o))
      for (const o of closed){
        const otherId = me && me.id === o.clientId ? o.freelancerId : o.clientId
        this.createNotification(otherId, 'order',
          'вљЎ Р—Р°РєР°Р· Р°РІС‚Рѕ-Р·Р°РєСЂС‹С‚',
          `Р—Р°РєР°Р· В«${o.title}В» Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё Р·Р°РІРµСЂС€С‘РЅ: РєР»РёРµРЅС‚ РЅРµ РїРѕРґС‚РІРµСЂРґРёР» РІ С‚РµС‡РµРЅРёРµ ${o.autoCloseDays || 3} РґРЅ.`,
          { orderId: o.id },
          '#me?tab=orders')
      }
      if (closed.length === 1){
        toast('вљЎ 1 Р·Р°РєР°Р· Р°РІС‚Рѕ-Р·Р°РєСЂС‹С‚','info')
      } else {
        toast(`вљЎ ${closed.length} Р·Р°РєР°Р·РѕРІ Р°РІС‚Рѕ-Р·Р°РєСЂС‹С‚Рѕ`,'info')
      }
      return closed.length
    } catch(e){
      console.warn('processExpiredOrders exception:', e)
      return 0
    }
  },
  async ensureChat(a, b, ctx={}){
    const me = this.me()
    if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const [clientId, freelancerId] = a < b ? [a, b] : [b, a]
    let existing = this.state.chats.find(c =>
      c.clientId === clientId && c.freelancerId === freelancerId
    )
    if (existing) return existing
    const payload = {
      client_id: clientId, freelancer_id: freelancerId,
      job_id: ctx.taskId || null, order_id: ctx.orderId || null,
    }
    let { data, error } = await sb.from('chats').insert([payload]).select().single()
    if (error && /duplicate|unique/i.test(error.message)){
      const r = await sb.from('chats').select('*')
        .eq('client_id', clientId).eq('freelancer_id', freelancerId).single()
      if (!r.error) data = r.data
    } else if (error) throw error
    const chat = fromChat(data)
    upsertById(this.state.chats, chat)
    return chat
  },
  async sendMessage(chatId, senderId, text, imageUrl, fileName, fileType){
    const raw = (text||'').trim()
    const isMediaMsg = raw.startsWith('[IMAGE_MSG]:') || raw.startsWith('[VOICE_MSG]:')
    const t = isMediaMsg ? raw.replace(/^\[(IMAGE_MSG|VOICE_MSG)\]:/,'').trim() : raw
    if (!t && !imageUrl && !fileName) { toast('РџСѓСЃС‚РѕРµ СЃРѕРѕР±С‰РµРЅРёРµ','error'); return false }
    if (!isMediaMsg && t.length > 3000) { toast('РњР°РєСЃРёРјСѓРј 3000 СЃРёРјРІРѕР»РѕРІ','error'); return false }
    if (!rateLimit('msg:'+senderId, 10, 2000)) { toast('РЎР»РёС€РєРѕРј С‡Р°СЃС‚Рѕ','error'); return false }
    if (!rateLimit('msg:'+senderId, 10, 2000)) { toast('РЎР»РёС€РєРѕРј С‡Р°СЃС‚Рѕ','error'); return false }
    const _sendTimestamps = this._sendTimestamps || (this._sendTimestamps = [])
    const now = Date.now()
    _sendTimestamps.push(now)
    while (_sendTimestamps[0] < now - 10000) _sendTimestamps.shift()
    if (_sendTimestamps.length > 5) { toast('Р‘РѕР»РµРµ 5 СЃРѕРѕР±С‰РµРЅРёР№ Р·Р° 10 СЃРµРєСѓРЅРґ','error'); return false }
    if (!isMediaMsg) {
      const _lastText = this._lastText || (this._lastText = {})
      const dupKey = senderId + ':' + chatId
      if (t && _lastText[dupKey] === t) { toast('РџРѕРІС‚РѕСЂСЏСЋС‰РµРµСЃСЏ СЃРѕРѕР±С‰РµРЅРёРµ','error'); return false }
      if (t) _lastText[dupKey] = t
    }

    // Upload attachment to storage for backup, but keep data URL for display
    // (bucket is private, so getPublicUrl URL won't load in <img> without auth)
    var storageUrl = imageUrl
    var hasOldFormat = false
    if (imageUrl && (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) && fileName && fileType) {
      try {
        var ext = (fileName.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'') || 'jpg'
        var path = chatId + '/' + Date.now() + '_' + senderId + '.' + ext
        var blob = dataUrlToBlob(imageUrl)
        await sb.storage.from('chat_attachments').upload(path, blob, { upsert: true, cacheControl: '31536000', contentType: fileType })
      } catch(_){}
    }

    // For new messages, store text without media prefix; keep old format for backward compat
    var sendText = raw
    if (!hasOldFormat && imageUrl && fileName && fileType) {
      if (fileType.startsWith('image/') && !raw.startsWith('[IMAGE_MSG]:')) sendText = raw
      else if (fileType.startsWith('audio/') && !raw.startsWith('[VOICE_MSG]:')) sendText = raw || ''
    }

    const payload = { chat_id: chatId, sender_id: senderId, text: sendText || '' }
    if (storageUrl) payload.image_url = storageUrl
    if (fileName) payload.file_name = fileName
    if (fileType) payload.file_type = fileType
    let { data, error } = await sb.from('messages').insert([payload]).select('*').single()
    if (error && (error.code === '42703' || (error.message && (error.message.includes('file_name') || error.message.includes('file_type'))))) {
      const fallbackPayload = { chat_id: chatId, sender_id: senderId, text: sendText || '' }
      if (storageUrl) fallbackPayload.image_url = storageUrl
      const res = await sb.from('messages').insert([fallbackPayload]).select('*').single()
      data = res.data; error = res.error
    }
    if (error) { console.error('sendMessage error:', error); return null }
    const m = fromMessage(data)
    upsertById(this.state.messages, m)
    const c = this.chat(chatId)
    const displayText = m.text && !hasOldFormat ? m.text.slice(0,60) : ((raw||'').startsWith('[VOICE_MSG]:') ? 'рџЋ¤ Р“РѕР»РѕСЃРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ' : (raw||'').startsWith('[IMAGE_MSG]:') ? 'рџ“· Р¤РѕС‚РѕРіСЂР°С„РёСЏ' : t || (imageUrl&&(!fileType||fileType.startsWith('image/'))?'[Р¤РѕС‚Рѕ]':(fileName?'[Р¤Р°Р№Р»: '+fileName+']':'[Р¤Р°Р№Р»]')))
    if (c){ c.lastText = displayText; c.lastAt = m.createdAt }
    const me = this.me()
    if (me){
      const chat = c || this.chat(chatId)
      if (chat){
        const recipientId = chat.clientId === me.id ? chat.freelancerId : chat.clientId
        this.createNotification(recipientId, 'message',
          `РќРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ РѕС‚ ${me.name}`,
          displayText.slice(0, 120), { chatId, senderId: me.id },
          '#messages?chat=' + chatId)
        const recipient = this.user(recipientId)
        if (recipient && recipient.email){
          this.sendEmail(recipient.email,
            `РќРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ РѕС‚ ${me.name} вЂ” ShiLOT`,
            `<h2>РќРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ</h2><p><strong>${esc(me.name)}</strong>:</p>
             <blockquote>${esc(displayText.slice(0, 200))}</blockquote>
             <p><a href="${location.origin}${location.pathname}#messages?chat=${chatId}">РџРµСЂРµР№С‚Рё Рє С‡Р°С‚Сѓ</a></p>`)
        }
      }
    }
    return m
  },

  /* ----- edit / delete message ----- */
  async editMessage(messageId, newText){
    const me = this.me(); if (!me) return false
    const { data, error } = await sb.rpc('edit_message', { p_message_id: messageId, p_new_text: newText.trim() })
    if (error || !data || data.error) { console.error('editMessage error:', error || data.error); toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F', 'error'); return false }
    const msg = this.state.messages.find(m => m.id === messageId)
    if (msg) { msg.text = newText.trim(); msg.editedAt = data.edited_at || Date.now() }
    const c = this.chat(msg?.chatId)
    if (c && msg) { const dt = newText.trim().slice(0,60); c.lastText = dt; c.lastAt = Date.now() }
    try { window.dispatchEvent(new CustomEvent('chat:message-updated', { detail: { messageId, chatId: msg?.chatId } })) } catch(_){}
    return true
  },
  async deleteMessageForAll(messageId){
    const me = this.me(); if (!me) return false
    const { data, error } = await sb.rpc('delete_message_for_all', { p_message_id: messageId })
    if (error || !data || data.error) { console.error('deleteMessageForAll error:', error || data.error); toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F', 'error'); return false }
    const msg = this.state.messages.find(m => m.id === messageId)
    if (msg) { msg.deletedAt = Date.now(); msg.deletedForAll = true }
    try { window.dispatchEvent(new CustomEvent('chat:message-updated', { detail: { messageId, chatId: msg?.chatId } })) } catch(_){}
    return true
  },

  /* ----- delete chat ----- */
  async deleteChatForMe(chatId){
    const me = this.me(); if (!me) return false
    const { data, error } = await sb.rpc('delete_chat_for_me', { p_chat_id: chatId })
    if (error || !data || data.error) { console.error('deleteChatForMe error:', error || data.error); toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0447\u0430\u0442\u0430', 'error'); return false }
    if (!this.state.chatUserStates) this.state.chatUserStates = {}
    this.state.chatUserStates[chatId + ':' + me.id] = { deletedAt: Date.now() }
    this.state.chats = this.state.chats.filter(c => c.id !== chatId)
    try { window.dispatchEvent(new CustomEvent('chat:deleted', { detail: { chatId } })) } catch(_){}
    return true
  },
  async deleteChatForBoth(chatId){
    const me = this.me(); if (!me) return false
    const { data, error } = await sb.rpc('delete_chat_for_both', { p_chat_id: chatId })
    if (error || !data || data.error) { console.error('deleteChatForBoth error:', error || data.error); toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0447\u0430\u0442\u0430', 'error'); return false }
    this.state.chats = this.state.chats.filter(c => c.id !== chatId)
    this.state.messages = this.state.messages.filter(m => String(m.chatId) !== String(chatId))
    try { window.dispatchEvent(new CustomEvent('chat:deleted', { detail: { chatId } })) } catch(_){}
    return true
  },

  chatsFor(userId){
    return this.state.chats
      .filter(c => (c.clientId === userId || c.freelancerId === userId) && !this._chatUserDeleted(c.id, userId))
      .sort((a,b) => (b.lastAt||0) - (a.lastAt||0))
  },
  _chatUserDeleted(chatId, userId){
    const st = this.state.chatUserStates && this.state.chatUserStates[chatId + ':' + userId]
    return st && st.deletedAt
  },
  messagesIn(chatId){
    return this.state.messages
      .filter(m => String(m.chatId) === String(chatId))
      .sort((a,b) => a.createdAt - b.createdAt)
  },
  otherInChat(c, meId){
    const otherId = c.clientId === meId ? c.freelancerId : c.clientId
    return this.user(otherId)
  },

  /* ----- reviews ----- */
  async addReview({ orderId, rating, text, targetRole }){
    const me = this.me(); const o = this.order(orderId)
    if (!o || !me) return { err: 'РќРµ Р°РІС‚РѕСЂРёР·РѕРІР°РЅ' }
    if (!rateLimit('review:'+me.id, 5, 30000)) return { err: 'РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ РѕС‚Р·С‹РІРѕРІ. РџРѕРґРѕР¶РґРёС‚Рµ 30 СЃРµРєСѓРЅРґ.' }
    targetRole = targetRole || 'freelancer'
    if (!['freelancer','client'].includes(targetRole)) return { err: 'РќРµРґРѕРїСѓСЃС‚РёРјР°СЏ СЂРѕР»СЊ РѕС‚Р·С‹РІР°' }
    if (targetRole === 'freelancer' && o.clientId !== me.id) return { err: 'РўРѕР»СЊРєРѕ Р·Р°РєР°Р·С‡РёРє РјРѕР¶РµС‚ РѕС†РµРЅРёС‚СЊ С„СЂРёР»Р°РЅСЃРµСЂР°' }
    if (targetRole === 'client' && o.freelancerId !== me.id) return { err: 'РўРѕР»СЊРєРѕ С„СЂРёР»Р°РЅСЃРµСЂ РјРѕР¶РµС‚ РѕС†РµРЅРёС‚СЊ Р·Р°РєР°Р·С‡РёРєР°' }
    if (this.state.reviews.some(r => r.orderId === orderId && r.reviewerId === me.id)) return { dup:true }
    const starsVal = Math.round(Math.max(1, Math.min(5, Number(rating)||5)))
    const t = (text||'').trim()
    if (!t) return { err: 'РўРµРєСЃС‚ РѕС‚Р·С‹РІР° РѕР±СЏР·Р°С‚РµР»РµРЅ' }
    if (t.length < 10) return { err: 'РњРёРЅРёРјСѓРј 10 СЃРёРјРІРѕР»РѕРІ' }
    const { data, error } = await sb.from('reviews').insert([{
      order_id: orderId, service_id: o.serviceId,
      reviewer_id: me.id, freelancer_id: targetRole === 'freelancer' ? o.freelancerId : o.clientId,
      target_role: targetRole, stars: starsVal, text: t,
    }]).select().single()
    if (error){
      if (/duplicate|unique/i.test(error.message)) return { dup:true }
      return { err: error.message }
    }
    upsertById(this.state.reviews, fromReview(data))
    const targetId = targetRole === 'freelancer' ? o.freelancerId : o.clientId
    await this.refreshUser(targetId)
    this.createNotification(targetId, 'review',
      `${targetRole === 'freelancer' ? 'РќРѕРІС‹Р№ РѕС‚Р·С‹РІ РѕС‚ Р·Р°РєР°Р·С‡РёРєР°' : 'РќРѕРІС‹Р№ РѕС‚Р·С‹РІ РѕС‚ С„СЂРёР»Р°РЅСЃРµСЂР°'}`,
      `РћС†РµРЅРєР°: ${starsVal}в… В«${esc(t.slice(0,100))}В»`, { orderId, stars: starsVal, text: t },
      targetRole === 'freelancer' ? `#profile/${o.freelancerId}` : `#profile/${o.clientId}`)
    return { ok:true, review: fromReview(data) }
  },
  reviewsFor(userId){ return this.state.reviews.filter(r => r.targetId === userId) },
  metrics(userId){
    const u = this.user(userId)
    if (u){
      return {
        ordersTotal: u.orders_total,
        ordersDone:  u.orders_done,
        completionRate: u.orders_total ? Math.round(u.orders_done * 100 / u.orders_total) : 0,
        reviewsCount: u.reviews_count,
        ratingAvg: Math.round(u.rating * 10) / 10,
      }
    }
    const orders = this.state.orders.filter(o => o.freelancerId === userId)
    const total = orders.length
    const done = orders.filter(o => o.status === 'completed').length
    const reviews = this.state.reviews.filter(r => r.targetId === userId && r.targetRole === 'freelancer')
    const avg = reviews.length ? (reviews.reduce((s,r)=>s+r.rating,0)/reviews.length) : 0
    return {
      ordersTotal: total, ordersDone: done,
      completionRate: total ? Math.round(done*100/total) : 0,
      reviewsCount: reviews.length, ratingAvg: Math.round(avg*10)/10,
    }
  },

  /* ----- profile ----- */
  async refreshUser(uid){
    const { data } = await sb.from('profiles').select('*').eq('id', uid).single()
    if (data){
      upsertById(this.state.users, fromProfile(data))
      return fromProfile(data)
    }
  },
  async updateProfile(fields){
    const me = this.me(); if (!me) return null
    const payload = {}
    if (fields.name !== undefined)           payload.name = fields.name
    if (fields.bio !== undefined)            payload.bio = fields.bio
    if (fields.specialization !== undefined) payload.specialization = fields.specialization
    if (fields.role !== undefined)           payload.role = fields.role
    if (fields.avatar_url !== undefined)     payload.avatar_url = fields.avatar_url
    if (fields.cover_url !== undefined)      payload.cover_url = fields.cover_url
    if (fields.payment_details !== undefined) payload.payment_details = fields.payment_details
    const { data, error } = await sb.from('profiles')
      .update(payload).eq('id', me.id).select().single()
    if (error) throw error
    upsertById(this.state.users, fromProfile(data))
    return fromProfile(data)
  },
  async deposit(amount){
    return this.createPayGatePayment(Number(amount))
  },
  async createPayGatePayment(amount, orderId){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const token = (await sb.auth.getSession())?.data?.session?.access_token
    if (!token) throw new Error('РЎРµСЃСЃРёСЏ РЅРµ РЅР°Р№РґРµРЅР°')
    const n = Math.round(Number(amount))
    if (!Number.isFinite(n) || n <= 0) throw new Error('Р’РІРµРґРёС‚Рµ РїРѕР»РѕР¶РёС‚РµР»СЊРЅСѓСЋ СЃСѓРјРјСѓ')
    const pendingKey = 'pg_deposit_pending'
    const existingPendingId = (() => { try { return localStorage.getItem(pendingKey) } catch(_){ return null } })()
    if (existingPendingId) {
      try {
        const { data: existing } = await sb.from('paygate_payments')
          .select('id, status, expires_at, payin_address, quoted_usdc_amount, source_amount, source_currency, exchange_rate, coin, network, created_at')
          .eq('id', existingPendingId).single()
        if (existing && existing.status === 'pending' && (!existing.expires_at || new Date(existing.expires_at) > new Date())) {
          return { ...existing, existing: true, payin_address: existing.payin_address }
        }
      } catch(_){}
    }
    const idempotencyKey = crypto.randomUUID ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2))
    const body = { amount: n }
    if (orderId) body.order_id = orderId
    const { data, error } = await sb.functions.invoke('paygate-create-payment', {
      body,
      headers: { 'Idempotency-Key': idempotencyKey },
    })
    if (error) {
      let detail = error.message || 'РћС€РёР±РєР° СЃРѕР·РґР°РЅРёСЏ РїР»Р°С‚РµР¶Р°'
      try {
        if (error.context instanceof Response) {
          const body = await error.context.clone().json()
          detail = body.message || body.error || detail
        }
      } catch(_){}
      throw new Error(detail)
    }
    if (!data || !data.payin_address) throw new Error('РџСѓСЃС‚РѕР№ РѕС‚РІРµС‚ РѕС‚ PayGate')
    try { localStorage.setItem('pg_payment_' + data.id, JSON.stringify({ id: data.id, key: idempotencyKey, expires_at: data.expires_at, ts: Date.now() })) } catch(_){}
    return data
  },
  async withdraw(amount){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const n = Math.round(Number(amount))
    if (!Number.isFinite(n) || n <= 0) throw new Error('Р’РІРµРґРёС‚Рµ РїРѕР»РѕР¶РёС‚РµР»СЊРЅСѓСЋ СЃСѓРјРјСѓ')
    if (n > Number(me.balance||0)) throw new Error('РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ РЅР° Р±Р°Р»Р°РЅСЃРµ')
    const { data, error } = await sb.rpc('request_withdrawal', {
      p_amount: n, p_wallet_address: '',
    })
    if (error) throw error
    const newBal = Number((me.balance||0)) - n
    me.balance = newBal
    upsertById(this.state.users, me)
    return data
  },
  async confirmOrderPayment(orderId){
    const me = this.me(); if (!me) return false
    const o = this.order(orderId); if (!o) return false
    if (o.clientId !== me.id && !this.isAdmin()) return false
    if (o.status !== 'created') return false
    const { data, error } = await sb.rpc('escrow_pay', { p_order_id: orderId })
    if (error || !data) return false
    const { data: updated } = await sb.from('orders').select('*').eq('id', orderId).single()
    if (updated) upsertById(this.state.orders, fromOrder(updated))
    const freelancer = this.user(o.freelancerId)
    this.createNotification(o.freelancerId, 'order', 'Р—Р°РєР°Р· РѕРїР»Р°С‡РµРЅ С‡РµСЂРµР· Safe Deal',
      `В«${o.title}В» вЂ” ${fmtMoney(o.price)}. РњРѕР¶РµС‚Рµ РїСЂРёСЃС‚СѓРїР°С‚СЊ Рє СЂР°Р±РѕС‚Рµ.`,
      { orderId: o.id }, '#me?tab=orders')
    if (freelancer?.email) this.sendEmail(freelancer.email, 'Р—Р°РєР°Р· РѕРїР»Р°С‡РµРЅ вЂ” ShiLOT',
      `<h2>Р—Р°РєР°Р· #${o.id} РѕРїР»Р°С‡РµРЅ</h2><p>Р—Р°РєР°Р· В«${esc(o.title)}В» РѕРїР»Р°С‡РµРЅ С‡РµСЂРµР· Safe Deal.</p>`)
    return true
  },
  async submitWork(orderId){
    return this.markOrderDone(orderId)
  },
  async acceptWork(orderId){
    const me = this.me(); if (!me) return false
    const o = this.order(orderId); if (!o) return false
    if (o.clientId !== me.id && !this.isAdmin()) return false
    if (o.status !== 'under_review') return false
    const { data, error } = await sb.rpc('complete_order_with_escrow', { p_order_id: orderId })
    if (error || !data) return false
    const { data: updated } = await sb.from('orders').select('*').eq('id', orderId).single()
    if (updated) upsertById(this.state.orders, fromOrder(updated))
    this.createNotification(o.freelancerId, 'order', 'Р—Р°РєР°Р· РїСЂРёРЅСЏС‚ Рё Р·Р°РІРµСЂС€С‘РЅ',
      `В«${o.title}В» вЂ” ${fmtMoney(o.price)}. РЎСЂРµРґСЃС‚РІР° Р·Р°С‡РёСЃР»РµРЅС‹ РЅР° Р±Р°Р»Р°РЅСЃ Р·Р° РІС‹С‡РµС‚РѕРј РєРѕРјРёСЃСЃРёРё ${Math.round(PLATFORM_COMMISSION * 100)}%.`,
      { orderId: o.id }, '#me?tab=orders')
    const freelancer = this.user(o.freelancerId)
    if (freelancer?.email) this.sendEmail(freelancer.email, 'Р—Р°РєР°Р· РїСЂРёРЅСЏС‚ вЂ” ShiLOT',
      `<h2>Р—Р°РєР°Р· #${o.id} РїСЂРёРЅСЏС‚</h2><p>Р—Р°РєР°Р· В«${esc(o.title)}В» РїСЂРёРЅСЏС‚ Р·Р°РєР°Р·С‡РёРєРѕРј. РЎСЂРµРґСЃС‚РІР° Р·Р°С‡РёСЃР»РµРЅС‹ РЅР° Р±Р°Р»Р°РЅСЃ.</p>`)
    return true
  },
  async requestWithdrawal(amount, walletAddress){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const n = Math.round(Number(amount))
    if (!Number.isFinite(n) || n <= 0) throw new Error('Р’РІРµРґРёС‚Рµ РїРѕР»РѕР¶РёС‚РµР»СЊРЅСѓСЋ СЃСѓРјРјСѓ')
    if (n > Number(me.balance||0)) throw new Error('РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ СЃСЂРµРґСЃС‚РІ РЅР° Р±Р°Р»Р°РЅСЃРµ')
    if (!walletAddress || !walletAddress.trim()) throw new Error('РЈРєР°Р¶РёС‚Рµ Р°РґСЂРµСЃ РєРѕС€РµР»СЊРєР° USDC (Polygon)')
    if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress.trim())) throw new Error('Р’РІРµРґРёС‚Рµ РєРѕСЂСЂРµРєС‚РЅС‹Р№ Р°РґСЂРµСЃ РєРѕС€РµР»СЊРєР° Polygon (РЅР°С‡РёРЅР°РµС‚СЃСЏ СЃ 0x Рё СЃРѕРґРµСЂР¶РёС‚ 42 СЃРёРјРІРѕР»Р°)')
    const { data, error } = await sb.rpc('request_withdrawal', {
      p_amount: n, p_wallet_address: walletAddress.trim(),
    })
    if (error) throw error
    return data
  },
  async uploadFile(bucket, profileField, file){
    await ensureBucket(bucket)
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const ext = (file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'') || 'jpg'
    const path = `${me.id}/${Date.now()}.${ext}`
    const { error: upErr } = await sb.storage.from(bucket).upload(path, file, {
      upsert: true, cacheControl: '31536000', contentType: file.type || undefined,
    })
    if (upErr) throw upErr
    const { data: { publicUrl } } = sb.storage.from(bucket).getPublicUrl(path)
    const url = publicUrl + '?v=' + Date.now()
    await this.updateProfile({ [profileField]: url })
    return url
  },
  async uploadAvatar(file){ return this.uploadFile('avatars', 'avatar_url', file) },
  async uploadCover(file){ return this.uploadFile('covers', 'cover_url', file) },
  async addPortfolio({ title, description, image_url, image_urls, project_url }){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    if (!rateLimit('portfolio:'+me.id, 3, 30000)) throw new Error('РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ СЂР°Р±РѕС‚ РІ РїРѕСЂС‚С„РѕР»РёРѕ. РџРѕРґРѕР¶РґРёС‚Рµ 30 СЃРµРєСѓРЅРґ.')
    const imgs = Array.isArray(image_urls) ? image_urls.filter(Boolean)
      : (image_url ? [image_url] : [])
    const cover = imgs[0] || image_url || ''
    const basePayload = { user_id: me.id, title, description, project_url }
    let attempt = await sb.from('portfolio')
      .insert({ ...basePayload, image_url: cover, image_urls: imgs })
      .select()
      .single()
    if (attempt.error && /image_urls.*schema cache|column.*image_urls/i.test(attempt.error.message || '')){
      console.warn('addPortfolio: image_urls column missing, falling back to image_url.')
      attempt = await sb.from('portfolio')
        .insert({ ...basePayload, image_url: cover })
        .select()
        .single()
      if (!attempt.error){
        try { localStorage.setItem('portfolio_migration_pending', '1') } catch(_){}
      }
    }
    const { data, error } = attempt
    if (error) throw error
    const mapped = fromPortfolio(data)
    this.state.portfolio.unshift(mapped)
    return mapped
  },
  async deletePortfolio(portfolioId){
    const { error } = await sb.from('portfolio').delete().eq('id', portfolioId)
    if (error) throw error
  },
  async updatePortfolio(portfolioId, fields){
    const { data, error } = await sb.from('portfolio')
      .update(fields)
      .eq('id', portfolioId)
      .select()
      .single()
    if (error) throw error
    return data
  },
  portfolioFor(userId){
    return this.state.portfolio.filter(p => p.userId === userId)
  },
  async touchOnline(){
    const me = this.me(); if (!me) return
    const iso = new Date().toISOString()
    await sb.from('profiles').update({ last_seen: iso }).eq('id', me.id)
    me.lastSeen = Date.parse(iso)
  },
  isOnline(profile){
    if (!profile?.lastSeen) return false
    return (Date.now() - profile.lastSeen) < 5 * 60_000
  },

  /* ----- notifications ----- */
  async createNotification(userId, type, title, body, data, link){
    try {
      const user = this.state.users.find(u => u.id === userId)
      if (user && user.notifPrefs && user.notifPrefs[type] === false) return
      const { data: { session } } = await sb.auth.getSession()
      if (!session?.access_token) return
      const { error } = await sb.rpc('create_system_notification', {
        p_user_id: userId, p_type: type, p_title: title,
        p_body: body, p_data: data || null, p_link: link || null,
      })
      if (error) console.warn('notify err:', error.message)
    } catch(e){ console.warn('notify exception:', e) }
  },
  async sendEmail(to, subject, html){
    try {
      const { data: { session } } = await sb.auth.getSession()
      const token = session?.access_token
      if (!token) return
      const funcUrl = SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/send-email'
      await fetch(funcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ to, subject, html }),
      })
    } catch(e){ console.warn('sendEmail err:', e) }
  },
  getNotifications(limit){
    const me = this.me(); if (!me) return []
    return this.state.notifications.filter(n => n.userId === me.id).slice(0, limit || 50)
  },
  getUnreadNotificationsCount(){
    return this.state.notifUnread || 0
  },
  async markNotificationRead(id){
    const { error } = await sb.from('notifications').update({ is_read: true }).eq('id', id)
    if (error) { console.warn('markNotificationRead error:', error); return }
    const n = this.state.notifications.find(x => x.id === id)
    if (n && !n.read){ n.read = true; this.state.notifUnread = Math.max(0, this.state.notifUnread - 1) }
    window.updateNotificationBadge()
  },
  async markAllNotificationsRead(){
    const me = this.me(); if (!me) return true
    const ids = this.state.notifications.filter(n => n.userId === me.id && !n.read).map(n => n.id)
    if (!ids.length) return true
    const { error } = await sb.from('notifications').update({ is_read: true }).in('id', ids)
    if (error) return false
    for (const n of this.state.notifications){ if (ids.includes(n.id)) n.read = true }
    this.state.notifUnread = 0
    window.updateNotificationBadge()
    window.scheduleRender()
    return true
  },

  /* ----- message status ----- */
  async markMessageDelivered(messageId){
    await sb.from('messages').update({ delivered_at: new Date().toISOString() }).eq('id', messageId)
    const m = this.state.messages.find(x => x.id === messageId)
    if (m) m.deliveredAt = Date.now()
  },
  async markMessagesRead(chatId){
    const me = this.me(); if (!me) return
    const ids = this.state.messages
      .filter(m => String(m.chatId) === String(chatId) && String(m.senderId) !== String(me.id) && !m.readAt)
      .map(m => m.id)
    if (!ids.length) return
    await sb.from('messages').update({ read_at: new Date().toISOString() }).in('id', ids)
    for (const m of this.state.messages){ if (ids.includes(m.id)) m.readAt = Date.now() }
  },

  /* ----- admin ----- */
  isAdmin(){
    const me = this.me()
    return me && me.isAdmin === true
  },
  async moderateJob(id, moderationStatus){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.from('jobs')
      .update({ moderation_status: moderationStatus })
      .eq('id', id).select().single()
    if (error) throw error
    upsertById(this.state.tasks, fromJob(data))
    const job = this.task(id)
    if (job){
      this.createNotification(job.clientId, 'system',
        moderationStatus === 'approved' ? 'Р—Р°РґР°РЅРёРµ РѕРґРѕР±СЂРµРЅРѕ' : 'Р—Р°РґР°РЅРёРµ РѕС‚РєР»РѕРЅРµРЅРѕ',
        `Р’Р°С€Рµ Р·Р°РґР°РЅРёРµ В«${job.title}В» ${moderationStatus === 'approved' ? 'РѕРґРѕР±СЂРµРЅРѕ' : 'РѕС‚РєР»РѕРЅРµРЅРѕ'} РјРѕРґРµСЂР°С†РёРµР№`, { jobId: id },
        '#task/' + id)
    }
    return true
  },
  async moderateService(id, moderationStatus){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.from('services')
      .update({ moderation_status: moderationStatus })
      .eq('id', id).select().single()
    if (error) throw error
    upsertById(this.state.services, fromService(data))
    const svc = this.service(id)
    if (svc){
      this.createNotification(svc.freelancerId, 'system',
        moderationStatus === 'approved' ? 'РЈСЃР»СѓРіР° РѕРґРѕР±СЂРµРЅР°' : 'РЈСЃР»СѓРіР° РѕС‚РєР»РѕРЅРµРЅР°',
        `Р’Р°С€Р° СѓСЃР»СѓРіР° В«${svc.title}В» ${moderationStatus === 'approved' ? 'РѕРґРѕР±СЂРµРЅР°' : 'РѕС‚РєР»РѕРЅРµРЅР°'} РјРѕРґРµСЂР°С†РёРµР№`, { serviceId: id },
        '#service/' + id)
    }
    return true
  },
  async banUser(id){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.from('profiles')
      .update({ banned: true })
      .eq('id', id).select().single()
    if (error) throw error
    upsertById(this.state.users, fromProfile(data))
    this.createNotification(id, 'system', 'РђРєРєР°СѓРЅС‚ Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅ',
      'Р’Р°С€ Р°РєРєР°СѓРЅС‚ Р±С‹Р» Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂРѕРј. РћР±СЂР°С‚РёС‚РµСЃСЊ РІ РїРѕРґРґРµСЂР¶РєСѓ.')
    return true
  },
  async unbanUser(id){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.from('profiles')
      .update({ banned: false })
      .eq('id', id).select().single()
    if (error) throw error
    upsertById(this.state.users, fromProfile(data))
    this.createNotification(id, 'system', 'РђРєРєР°СѓРЅС‚ СЂР°Р·Р±Р»РѕРєРёСЂРѕРІР°РЅ',
      'Р’Р°С€ Р°РєРєР°СѓРЅС‚ Р±С‹Р» СЂР°Р·Р±Р»РѕРєРёСЂРѕРІР°РЅ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂРѕРј.')
    return true
  },
  async setUserRole(id, role){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    if (!['client','freelancer'].includes(role)) throw new Error('РќРµРґРѕРїСѓСЃС‚РёРјР°СЏ СЂРѕР»СЊ')
    const { data, error } = await sb.from('profiles')
      .update({ role }).eq('id', id).select().single()
    if (error) throw error
    upsertById(this.state.users, fromProfile(data))
    return true
  },
  async setUserAdmin(id, isAdmin){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.from('profiles')
      .update({ is_admin: !!isAdmin }).eq('id', id).select().single()
    if (error) throw error
    upsertById(this.state.users, fromProfile(data))
    return true
  },
  async getAdminProfiles(){
    const { data, error } = await sb.rpc('admin_get_profiles')
    if (error) throw error
    if (!data) return []
    return data.map(fromProfile)
  },
  async resetUserBalance(id){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { error } = await sb.rpc('admin_reset_balance', { target_user_id: id })
    if (error) throw error
    const u = this.state.users.find(x => x.id === id)
    if (u) u.balance = 0
    return true
  },
  async fileComplaint(targetType, targetId, reason){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    if (!rateLimit('complaint:'+me.id, 3, 60000)) throw new Error('РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ Р¶Р°Р»РѕР±. РџРѕРґРѕР¶РґРёС‚Рµ 60 СЃРµРєСѓРЅРґ.')
    const { data, error } = await sb.from('complaints').insert([{
      complainant_id: me.id, target_type: targetType, target_id: targetId, reason,
    }]).select().single()
    if (error) throw error
    return data
  },
  async getComplaints(){
    if (!this.isAdmin()) return []
    const { data } = await sb.from('complaints').select('*').order('created_at', { ascending: false })
    return (data||[]).map(c => ({
      id:c.id, complainantId:c.complainant_id, targetType:c.target_type,
      targetId:c.target_id, reason:c.reason, status:c.status||'pending',
      createdAt: c.created_at ? Date.parse(c.created_at) : 0,
    }))
  },
  async resolveComplaint(id, status){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { error } = await sb.from('complaints').update({ status }).eq('id', id)
    if (error) throw error
    return true
  },
  async getMyWithdrawals(){
    const me = this.me(); if (!me) return []
    const { data } = await sb.from('withdrawals').select('*')
      .eq('user_id', me.id).order('created_at', { ascending: false })
    return (data||[]).map(w => ({
      id:w.id, userId:w.user_id, amount:w.amount,
      walletAddress:w.wallet_address||'', status:w.status||'pending',
      createdAt: w.created_at ? Date.parse(w.created_at) : 0,
    }))
  },
  async getMyDeposits(){
    const me = this.me(); if (!me) return []
    const { data } = await sb.from('paygate_payments').select('*')
      .eq('user_id', me.id).eq('type', 'deposit').order('created_at', { ascending: false })
    return (data||[]).map(d => ({
      id:d.id, userId:d.user_id, amount:d.amount,
      status:d.status||'pending',
      createdAt: d.created_at ? Date.parse(d.created_at) : 0,
      paidAt: d.paid_at ? Date.parse(d.paid_at) : 0,
    }))
  },
  async getWithdrawals(){
    if (!this.isAdmin()) return []
    const { data } = await sb.from('withdrawals').select('*').order('created_at', { ascending: false })
    return (data||[]).map(w => ({
      id:w.id, userId:w.user_id, amount:w.amount,
      walletAddress:w.wallet_address||'', status:w.status||'pending',
      createdAt: w.created_at ? Date.parse(w.created_at) : 0,
    }))
  },
  async approveWithdrawal(id){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.rpc('approve_withdrawal', { p_withdrawal_id: id })
    if (error) throw error
    const w = this.state.withdrawals.find(x => x.id === id)
    if (w) w.status = 'completed'
    const me = this.me()
    if (w && w.userId !== me.id){
      this.createNotification(w.userId, 'system', 'Р’С‹РІРѕРґ СЃСЂРµРґСЃС‚РІ РїРѕРґС‚РІРµСЂР¶РґС‘РЅ',
        `Р’Р°С€ Р·Р°РїСЂРѕСЃ РЅР° РІС‹РІРѕРґ ${w.amount}в‚Ѕ РїРѕРґС‚РІРµСЂР¶РґС‘РЅ Рё РѕР±СЂР°Р±РѕС‚Р°РЅ.`)
    }
    return true
  },
  async rejectWithdrawal(id){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { data, error } = await sb.rpc('reject_withdrawal', { p_withdrawal_id: id })
    if (error) throw error
    const w = this.state.withdrawals.find(x => x.id === id)
    if (w) w.status = 'rejected'
    if (w){
      this.createNotification(w.userId, 'system', 'Р’С‹РІРѕРґ РѕС‚РєР»РѕРЅС‘РЅ',
        `Р—Р°РїСЂРѕСЃ РЅР° РІС‹РІРѕРґ ${w.amount}в‚Ѕ РѕС‚РєР»РѕРЅС‘РЅ.`)
    }
    return true
  },
  async getDisputes(){
    if (!this.isAdmin()) return []
    const { data } = await sb.from('disputes').select('*').order('created_at', { ascending: false })
    return (data||[]).map(fromDispute)
  },
  async resolveDispute(disputeId, clientShare, freelancerShare){
    if (!this.isAdmin()) throw new Error('Р”РѕСЃС‚СѓРї С‚РѕР»СЊРєРѕ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂСѓ')
    const { error } = await sb.rpc('resolve_dispute', {
      dispute_id_arg: disputeId,
      client_share_arg: clientShare,
      freelancer_share_arg: freelancerShare,
    })
    if (error) throw new Error(error.message)
    var d = this.state.disputes.find(function(x){ return x.id === disputeId })
    if (d){ d.status = 'resolved'; d.resolvedAt = Date.now(); d.clientShare = clientShare; d.freelancerShare = freelancerShare }
    return true
  },

  async fetchMessages(chatId, options = {}){
    const gen = this._gen
    const pageSize = options.limit || 50
    let query = sb.from('messages').select('*')
      .eq('chat_id', chatId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(pageSize + 1)
    if (options.cursor) {
      query = query.or(`created_at.lt.${options.cursor[0]},and(created_at.eq.${options.cursor[0]},id.lt.${options.cursor[1]})`)
    }
    const { data, error } = await query
    if (error) return { data: [], error, hasMore: false }
    if (gen !== this._gen) return { data: [], stale: true, hasMore: false }
    const hasMore = data.length > pageSize
    if (hasMore) data.pop()
    const msgs = (data || []).map(fromMessage).reverse()
    const existingIds = new Set(this.state.messages.map(m => m.id))
    for (const m of msgs) {
      if (!existingIds.has(m.id)) { this.state.messages.push(m); existingIds.add(m.id) }
    }
    try { window.dispatchEvent(new CustomEvent('chat:fetch', { detail: { chatId, hasMore } })) } catch(_){}
    return { data: msgs, error: null, hasMore }
  },
  _onMessage(p){
    window._rtMsg = (window._rtMsg||0) + 1; window._rtLast = p

    // Handle UPDATE events (edit, delete)
    if (p.eventType === "UPDATE" && p.new) {
      const m = fromMessage(p.new)
      const existing = this.state.messages.find(x => x.id === m.id)
      if (existing) {
        existing.deletedAt = m.deletedAt
        existing.deletedForAll = m.deletedForAll
        if (m.editedAt) { existing.text = m.text; existing.editedAt = m.editedAt }
      }
      const chat = this.chat(m.chatId)
      if (chat && m.deletedForAll) {
        // Message deleted вЂ” recompute preview
        const lastMsg = this.state.messages.filter(x => String(x.chatId) === String(m.chatId) && !x.deletedForAll).sort((a,b) => (b.createdAt||0) - (a.createdAt||0))[0]
        if (lastMsg) {
          const dt = lastMsg.text ? (lastMsg.text.startsWith('[IMAGE_MSG]:') ? 'рџ“· Р¤РѕС‚РѕРіСЂР°С„РёСЏ' : lastMsg.text.startsWith('[VOICE_MSG]:') ? 'рџЋ¤ Р“РѕР»РѕСЃРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ' : lastMsg.text.slice(0,60)) : (lastMsg.imageUrl ? '[Р¤РѕС‚Рѕ]' : (lastMsg.fileName ? '[Р¤Р°Р№Р»: '+lastMsg.fileName+']' : '[Р¤Р°Р№Р»]'))
          chat.lastText = dt; chat.lastAt = lastMsg.createdAt
        } else { chat.lastText = ''; chat.lastAt = null }
      }
      try { window.dispatchEvent(new CustomEvent('chat:message-updated', { detail: { messageId: m.id, chatId: m.chatId } })) } catch(_){}
      return
    }

    if (p.eventType === "INSERT" && p.new){
      const m = fromMessage(p.new)
      if (!this.state.messages.find(x => x.id === m.id)) {
        this.state.messages.push(m)
      }
      const chat = this.chat(m.chatId)
      if (chat) {
        const displayText = m.text ? (m.text.startsWith('[IMAGE_MSG]:') ? 'рџ“· Р¤РѕС‚РѕРіСЂР°С„РёСЏ' : m.text.startsWith('[VOICE_MSG]:') ? 'рџЋ¤ Р“РѕР»РѕСЃРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ' : m.text.slice(0,60)) : (m.imageUrl ? '[Р¤РѕС‚Рѕ]' : (m.fileName ? '[Р¤Р°Р№Р»: '+m.fileName+']' : '[Р¤Р°Р№Р»]'))
        chat.lastText = displayText
        chat.lastAt = m.createdAt
      }
      const me = this.me()
      const isFromOther = me && String(m.senderId) !== String(me.id)
      if (isFromOther){
        if (chat && (String(chat.clientId) === String(me.id) || String(chat.freelancerId) === String(me.id))){
          if (!m.deliveredAt) this.markMessageDelivered(m.id)
          const route = typeof parsePath === 'function' ? parsePath().route : ''
          const activeChat = typeof parsePath === 'function' ? parsePath().params.chat : ''
          const isActiveChat = route === "messages" && String(activeChat) === String(m.chatId)
          const tabHidden = document.hidden || !document.hasFocus()
          if (tabHidden || !isActiveChat){
            this.state.unread++
            window.updateMessageBadge()
            window.playNotificationSound()
            const other = this.user(m.senderId)
            const preview = m.text ? (m.text.startsWith('[IMAGE_MSG]:') ? 'рџ“· Р¤РѕС‚РѕРіСЂР°С„РёСЏ' : m.text.startsWith('[VOICE_MSG]:') ? 'рџЋ¤ Р“РѕР»РѕСЃРѕРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ' : m.text.slice(0,60)) : '[Р¤РѕС‚Рѕ]'
            if (other) toast(`рџ’¬ ${other.name}: ${preview}`,"success")
          } else {
            this.markMessagesRead(m.chatId)
          }
        }
      }
      const route = typeof parsePath === 'function' ? parsePath().route : ''
      const activeChat = typeof parsePath === 'function' ? parsePath().params.chat : ''
      const isActiveChat = route === "messages" && String(activeChat) === String(m.chatId) && me
      if (isActiveChat && !document.hidden) {
        try { window.dispatchEvent(new CustomEvent('chat:message', { detail: { message: m, chatId: m.chatId } })) } catch(_){}
        return
      }
      if (isFromOther) {
        try { window.dispatchEvent(new CustomEvent('chat:update-preview', { detail: { chatId: m.chatId } })) } catch(_){}
      }
    }
  },
  _onChat(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.chats, fromChat(p.new)); window.scheduleRender() }
    else if (p.eventType === 'UPDATE' && p.new){ upsertById(this.state.chats, fromChat(p.new)); window.scheduleRender() }
    else if (p.eventType === 'DELETE' && p.old){ this.state.chats = removeById(this.state.chats, p.old.id); window.scheduleRender() }
  },
  _onJob(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.tasks, fromJob(p.new)); window.scheduleRender() }
    else if (p.eventType === 'UPDATE' && p.new){ upsertById(this.state.tasks, fromJob(p.new)); window.scheduleRender() }
    else if (p.eventType === 'DELETE' && p.old){ this.state.tasks = removeById(this.state.tasks, p.old.id); window.scheduleRender() }
  },
  _onService(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.services, fromService(p.new)); window.scheduleRender() }
    else if (p.eventType === 'UPDATE' && p.new){ upsertById(this.state.services, fromService(p.new)); window.scheduleRender() }
    else if (p.eventType === 'DELETE' && p.old){ this.state.services = removeById(this.state.services, p.old.id); window.scheduleRender() }
  },
  _onApplication(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.responses, fromApplication(p.new)); window.scheduleRender() }
    else if (p.eventType === 'DELETE' && p.old){ this.state.responses = removeById(this.state.responses, p.old.id); window.scheduleRender() }
  },
  _onOrder(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.orders, fromOrder(p.new)); window.scheduleRender() }
    else if (p.eventType === 'UPDATE' && p.new){ upsertById(this.state.orders, fromOrder(p.new)); window.scheduleRender() }
    else if (p.eventType === 'DELETE' && p.old){ this.state.orders = removeById(this.state.orders, p.old.id); window.scheduleRender() }
  },
  _onProfile(p){
    if (p.eventType === 'INSERT' && p.new){
      upsertById(this.state.users, fromProfile(p.new))
      window.scheduleRender()
    }
    else if (p.eventType === 'UPDATE' && p.new){
      upsertById(this.state.users, fromProfile(p.new))
      try { window.updateBalanceWidget() } catch(_){}
      /* Skip full re-render if only notif_prefs changed вЂ” UI already updated locally */
      if (p.old) {
        var _onlyNotif = true
        for (var _k in p.new) {
          if (_k === 'notif_prefs') continue
          if (JSON.stringify(p.old[_k]) !== JSON.stringify(p.new[_k])) { _onlyNotif = false; break }
        }
        if (_onlyNotif) return
      }
      window.scheduleRender()
    }
  },
  _onReview(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.reviews, fromReview(p.new)); window.scheduleRender() }
  },
  _onProposal(p){
    if (p.eventType === 'INSERT' && p.new){ upsertById(this.state.proposals, fromProposal(p.new)); window.scheduleRender() }
    else if (p.eventType === 'UPDATE' && p.new){ upsertById(this.state.proposals, fromProposal(p.new)); window.scheduleRender() }
    else if (p.eventType === 'DELETE' && p.old){ this.state.proposals = removeById(this.state.proposals, p.old.id); window.scheduleRender() }
  },
  _onTavernProject(p){
    if (p.eventType === 'INSERT' && p.new){ this._tavernProjects.unshift(fromTavernProject(p.new)); window.scheduleRender() }
    else if (p.eventType === 'UPDATE' && p.new){
      const tp = fromTavernProject(p.new)
      const idx = this._tavernProjects.findIndex(x => x.id === tp.id)
      if (idx >= 0) this._tavernProjects[idx] = tp; else this._tavernProjects.unshift(tp)
      window.scheduleRender()
    }
    else if (p.eventType === 'DELETE' && p.old){ this._tavernProjects = removeById(this._tavernProjects, p.old.id); window.scheduleRender() }
  },
  _onTavernProposal(p){
    if (p.eventType === 'INSERT' && p.new){
      const meId = this.me()?.id
      if (meId && p.new.freelancer_id === meId) {
        const prop = fromTavernProposal(p.new)
        if (!this._tavernProposals) this._tavernProposals = []
        if (!this._tavernProposals.find(x => x.id === prop.id)) this._tavernProposals.push(prop)
      }
      const proj = this.tavernProject(p.new.project_id)
      if (proj) proj.proposalCount = (proj.proposalCount||0) + 1
      window.scheduleRender()
    }
  },
  _onNotification(p){
    const me = this.me()
    if (!me) return
    console.log("NOTIF realtime:", p.eventType, p.new?.type)
    if (p.eventType === "INSERT" && p.new && p.new.user_id === me.id){
      const n = fromNotification(p.new)
      if (n.type === "message"){
        const chatId = n.data?.chatId
        if (typeof parsePath === 'function'){
          const route = parsePath().route
          const activeChat = parsePath().params.chat
          if (route === "messages" && activeChat && String(activeChat) === String(chatId)){
            console.log("NOTIF skip (active chat matches)")
            this.markMessagesRead(chatId)
            return
          }
        }
      }
      if (!this.state.notifications.find(x => x.id === n.id)){
        this.state.notifications.unshift(n)
        if (!n.read) this.state.notifUnread++
        window.updateNotificationBadge()
        if (n.type !== "message"){
          console.log("SOUND for notif type:", n.type)
          window.playNotificationSound()
        }
        window.scheduleRender()
      }
    } else if (p.eventType === "UPDATE" && p.new && p.new.user_id === me.id){
      const existing = this.state.notifications.find(x => x.id === p.new.id)
      if (existing){
        const wasUnread = !existing.read
        Object.assign(existing, fromNotification(p.new))
        if (existing.read && wasUnread){
          this.state.notifUnread = Math.max(0, (this.state.notifUnread||0) - 1)
          window.updateNotificationBadge()
        }
      } else {
        this.state.notifications.unshift(fromNotification(p.new))
      }
      window.scheduleRender()
    }
  },

  /* ----- proposals ----- */
  proposalsForProject(projectId){
    return this.state.proposals.filter(p => p.projectId === projectId)
  },
  async createProposal(payload){
    const { projectId, freelancerId, title, description, price, deadline, file, onUploadProgress } = payload
    if (!projectId || !freelancerId) return { ok:false, error:'РќРµ РІС‹Р±СЂР°РЅ РїСЂРѕРµРєС‚ РёР»Рё РїРѕР»СЊР·РѕРІР°С‚РµР»СЊ' }
    if (!rateLimit('proposal:'+freelancerId, 3, 15000)) return { ok:false, error:'РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ РѕС‚РєР»РёРєРѕРІ. РџРѕРґРѕР¶РґРёС‚Рµ 15 СЃРµРєСѓРЅРґ.' }
    if (!title || !description) return { ok:false, error:'Р—Р°РїРѕР»РЅРёС‚Рµ РІСЃРµ РїРѕР»СЏ' }
    if (this.state.proposals.find(p => p.projectId === projectId && p.freelancerId === freelancerId && (p.status === 'pending' || p.status === 'accepted'))){
      return { ok:false, error: 'Р’С‹ СѓР¶Рµ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ РЅР° СЌС‚Рѕ Р·Р°РґР°РЅРёРµ' }
    }
    let videoUrl = ''
    if (file){
      if (file.size > 50*1024*1024) return { ok:false, error:'Р¤Р°Р№Р» СЃР»РёС€РєРѕРј Р±РѕР»СЊС€РѕР№ (РјР°РєСЃРёРјСѓРј 50 РњР‘)' }
      const safeName = String(file.name||'video').replace(/[^a-zA-Z0-9.\-_]/g,'_').slice(-60)
      const path = `${freelancerId}/${Date.now()}_${safeName}`
      if (typeof onUploadProgress === 'function') onUploadProgress(10)
      await ensureBucket('portfolio_videos')
      const { error: upErr } = await sb.storage.from('portfolio_videos')
        .upload(path, file, { cacheControl:'31536000', upsert:false, contentType: file.type || 'video/mp4' })
      if (upErr) return { ok:false, error:'РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ РІРёРґРµРѕ: ' + upErr.message }
      if (typeof onUploadProgress === 'function') onUploadProgress(85)
      const { data: pub } = sb.storage.from('portfolio_videos').getPublicUrl(path)
      videoUrl = pub?.publicUrl || ''
    }
    if (typeof onUploadProgress === 'function') onUploadProgress(95)
    const { data, error } = await sb.from('proposals').insert([{
      task_id: projectId, freelancer_id: freelancerId,
      title: title.trim(), description, price: Math.max(0, Number(price)||0),
      deadline: deadline.trim(), video_url: videoUrl || null,
    }]).select().single()
    if (typeof onUploadProgress === 'function') onUploadProgress(100)
    if (error) return { ok:false, error: error.message || 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ Р·Р°СЏРІРєСѓ' }
    const proposal = fromProposal(data)
    upsertById(this.state.proposals, proposal)
    const job = this.job(projectId)
    const me = this.me()
    if (job && me){
      this.createNotification(job.clientId, 'proposal',
        `РќРѕРІС‹Р№ РѕС‚РєР»РёРє РѕС‚ ${me.name}`,
        proposal.title, { proposalId: proposal.id },
        '#project/' + projectId)
      const client = this.user(job.clientId)
      if (client && client.email){
        this.sendEmail(client.email,
          `РќРѕРІС‹Р№ РѕС‚РєР»РёРє РЅР° Р·Р°РґР°РЅРёРµ вЂ” ShiLOT`,
          `<h2>РќРѕРІС‹Р№ РѕС‚РєР»РёРє</h2>
           <p><strong>${esc(me.name)}</strong> РѕС‚РєР»РёРєРЅСѓР»СЃСЏ РЅР° Р·Р°РґР°РЅРёРµ <strong>${esc(job.title)}</strong>.</p>
           <p>Р‘СЋРґР¶РµС‚: ${proposal.price} в‚Ѕ В· РЎСЂРѕРє: ${esc(proposal.deadline)}</p>
           <p><a href="${location.origin}${location.pathname}#project/${projectId}">РџРѕСЃРјРѕС‚СЂРµС‚СЊ РѕС‚РєР»РёРє</a></p>`)
      }
    }
    return { ok:true, proposal }
  },

  /* ----- tavern ----- */
  tavernProjects(params = {}){
    let list = this._tavernProjects || []
    if (params.category) list = list.filter(p => p.category === params.category)
    if (params.q) { const q = params.q.toLowerCase(); list = list.filter(p => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) }
    if (params.budgetMin) list = list.filter(p => p.budget >= Number(params.budgetMin))
    if (params.budgetMax) list = list.filter(p => p.budget <= Number(params.budgetMax))
    return list.sort((a, b) => b.createdAt - a.createdAt)
  },
  async loadTavernProjects(){
    const { data, error } = await sb.from('tavern_projects').select('*').eq('status','open').order('created_at', { ascending: false })
    if (error) return
    this._tavernProjects = (data||[]).map(fromTavernProject)
  },
  tavernProject(id){ return (this._tavernProjects||[]).find(p => p.id === id) },
  async fetchTavernProject(id){
    try {
      const { data, error } = await sb.from('tavern_projects')
        .select('id,title,description,budget,category,client_id,status,proposal_count,created_at,closed_at')
        .eq('id', id).maybeSingle()
      if (error || !data) return null
      const p = fromTavernProject(data)
      if (!this._tavernProjects) this._tavernProjects = []
      upsertById(this._tavernProjects, p)
      return p
    } catch(_){ return null }
  },
  async createTavernProject(data){
    const me = this.me(); if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    if (!rateLimit('tavern:'+me.id, 3, 30000)) throw new Error('РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ РїСЂРѕРµРєС‚РѕРІ. РџРѕРґРѕР¶РґРёС‚Рµ 30 СЃРµРєСѓРЅРґ.')
    const { data: project, error } = await sb.from('tavern_projects').insert([{
      title: data.title.trim(), description: data.description.trim(),
      budget: Number(data.budget)||0, category: data.category,
      client_id: me.id,
    }]).select().single()
    if (error) throw error
    const p = fromTavernProject(project)
    if (!this._tavernProjects) this._tavernProjects = []
    this._tavernProjects.unshift(p)
    return p
  },
  async closeTavernProject(id){
    const { error } = await sb.from('tavern_projects').update({ status:'closed', closed_at: new Date().toISOString() }).eq('id', id)
    if (error) return false
    const p = this.tavernProject(id)
    if (p) p.status = 'closed'
    return true
  },
  tavernProposalsForProject(projectId){
    return (this._tavernProposals||[]).filter(p => p.projectId === projectId)
  },
  async loadTavernProposals(projectId){
    const { data, error } = await sb.from('tavern_proposals').select('*').eq('project_id', projectId)
    if (error) return
    if (!this._tavernProposals) this._tavernProposals = []
    for (const row of data||[]){
      const p = fromTavernProposal(row)
      if (!this._tavernProposals.find(x => x.id === p.id)) this._tavernProposals.push(p)
    }
  },
  async respondTavern(projectId, coverLetter, price){
    const me = this.me(); if (!me) return { error:'РђРІС‚РѕСЂРёР·СѓР№С‚РµСЃСЊ' }
    if (me.role !== 'freelancer') return { error:'РўРѕР»СЊРєРѕ С„СЂРёР»Р°РЅСЃРµСЂС‹ РјРѕРіСѓС‚ РѕС‚РєР»РёРєР°С‚СЊСЃСЏ' }
    if (!rateLimit('respondTavern:'+me.id, 5, 15000)) return { error:'РЎР»РёС€РєРѕРј РјРЅРѕРіРѕ РѕС‚РєР»РёРєРѕРІ. РџРѕРґРѕР¶РґРёС‚Рµ 15 СЃРµРєСѓРЅРґ.' }
    const project = this.tavernProject(projectId)
    if (!project || project.clientId === me.id) return { error:'РќРµР»СЊР·СЏ РѕС‚РєР»РёРєРЅСѓС‚СЊСЃСЏ РЅР° СЃРІРѕР№ РїСЂРѕРµРєС‚' }
    if (project.status !== 'open') return { error:'РџСЂРѕРµРєС‚ Р·Р°РєСЂС‹С‚' }
    if ((this._tavernProposals||[]).some(p => p.projectId === projectId && p.freelancerId === me.id)){
      return { error:'Р’С‹ СѓР¶Рµ РѕС‚РєР»РёРєРЅСѓР»РёСЃСЊ РЅР° СЌС‚РѕС‚ РїСЂРѕРµРєС‚' }
    }
    if ((me.connectsRemaining ?? 50) < 1) return { error:'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РєРѕРЅРЅРµРєС‚РѕРІ. РћСЃС‚Р°Р»РѕСЃСЊ: ' + (me.connectsRemaining ?? 50) }
    const { data, error } = await sb.from('tavern_proposals').insert([{
      project_id: projectId, freelancer_id: me.id,
      cover_letter: coverLetter.trim(), price: Math.max(0, Number(price)||0),
    }]).select().single()
    if (error) return { error: error.message }
    const proposal = fromTavernProposal(data)
    if (!this._tavernProposals) this._tavernProposals = []
    this._tavernProposals.push(proposal)
    const { data: curProf } = await sb.from('profiles').select('connects_remaining').eq('id', me.id).single()
    const newConnects = Math.max(0, ((curProf?.connects_remaining) ?? 50) - 1)
    await sb.from('profiles').update({ connects_remaining: newConnects }).eq('id', me.id)
    me.connectsRemaining = newConnects
    const { data: curProj } = await sb.from('tavern_projects').select('proposal_count').eq('id', projectId).single()
    const newCount = ((curProj?.proposal_count) ?? 0) + 1
    await sb.from('tavern_projects').update({ proposal_count: newCount }).eq('id', projectId)
    project.proposalCount = newCount
    this.createNotification(project.clientId, 'proposal',
      `РќРѕРІС‹Р№ РѕС‚РєР»РёРє РЅР° В«${project.title}В»`,
      `${me.name} РїСЂРµРґР»Р°РіР°РµС‚ ${price} в‚Ѕ`, { projectId },
      '#tavern?project=' + projectId)
    const client = this.user(project.clientId)
    if (client && client.email){
      this.sendEmail(client.email,
        `РќРѕРІС‹Р№ РѕС‚РєР»РёРє РЅР° РїСЂРѕРµРєС‚ вЂ” ShiLOT`,
        `<h2>РќРѕРІС‹Р№ РѕС‚РєР»РёРє</h2><p><strong>${esc(me.name)}</strong> РѕС‚РєР»РёРєРЅСѓР»СЃСЏ РЅР° РїСЂРѕРµРєС‚ <strong>${esc(project.title)}</strong>.</p>
         <p>Р¦РµРЅР°: ${price} в‚Ѕ</p>
         <p><a href="${location.origin}${location.pathname}#tavern?project=${projectId}">РџРѕСЃРјРѕС‚СЂРµС‚СЊ</a></p>`)
    }
    return { ok:true, proposal }
  },

  /* ----- bookmarks ----- */
  isBookmarked(targetType, targetId){
    return this.state.bookmarks.some(b => b.targetType === targetType && b.targetId === targetId)
  },
  getBookmarks(targetType){
    const me = this.me()
    if (!me) return []
    let items = this.state.bookmarks.filter(b => b.userId === me.id)
    if (targetType) items = items.filter(b => b.targetType === targetType)
    return items
  },
  async addBookmark(targetType, targetId){
    const me = this.me()
    if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const { data, error } = await sb.from('bookmarks').insert([{
      user_id: me.id, target_type: targetType, target_id: targetId,
    }]).select().single()
    if (error) throw new Error(error.message)
    const b = fromBookmark(data)
    this.state.bookmarks.unshift(b)
    return b
  },
  async removeBookmark(targetType, targetId){
    const me = this.me()
    if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const existing = this.state.bookmarks.find(b => b.userId === me.id && b.targetType === targetType && b.targetId === targetId)
    if (!existing) return
    const { error } = await sb.from('bookmarks').delete()
      .eq('user_id', me.id).eq('target_type', targetType).eq('target_id', targetId)
    if (error) throw new Error(error.message)
    this.state.bookmarks = this.state.bookmarks.filter(b => b.id !== existing.id)
  },
  async toggleBookmark(targetType, targetId){
    if (this.isBookmarked(targetType, targetId)){
      await this.removeBookmark(targetType, targetId)
      return false
    } else {
      await this.addBookmark(targetType, targetId)
      return true
    }
  },
  seed(){},

  /* ----- time tracking ----- */
  async startTimer(orderId){
    const me = this.me()
    if (!me) throw new Error('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚')
    const { data, error } = await sb.from('time_entries').insert([
      { order_id: orderId, user_id: me.id, start_time: new Date().toISOString() }
    ]).select().single()
    if (error) throw new Error(error.message)
    return data
  },
  async stopTimer(entryId){
    const end = new Date().toISOString()
    const { data: entry, error: fetchErr } = await sb.from('time_entries').select('*').eq('id', entryId).single()
    if (fetchErr || !entry) throw new Error('Р—Р°РїРёСЃСЊ РЅРµ РЅР°Р№РґРµРЅР°')
    const start = Date.parse(entry.start_time)
    const duration = Math.round((Date.now() - start) / 1000)
    const { data, error } = await sb.from('time_entries').update({
      end_time: end, duration
    }).eq('id', entryId).select().single()
    if (error) throw new Error(error.message)
    return data
  },
  async getTimeEntries(orderId){
    const { data, error } = await sb.from('time_entries').select('*')
      .eq('order_id', orderId).order('start_time', { ascending: false })
    if (error) return []
    return data
  },
  async getTotalTime(orderId){
    const entries = await this.getTimeEntries(orderId)
    return entries.reduce((sum, e) => sum + (e.duration || 0), 0)
  },

  /* ----- referral ----- */
  async getReferralEarnings() {
    const me = this.me()
    if (!me) return []
    const { data } = await sb.from('referral_earnings').select('*')
      .eq('referrer_id', me.id).order('created_at', { ascending: false })
    return (data || []).map(e => ({
      id: e.id,
      referrerId: e.referrer_id,
      refereeId: e.referee_id,
      orderId: e.order_id,
      amount: Number(e.amount || 0),
      percentage: Number(e.percentage || 0),
      createdAt: e.created_at ? Date.parse(e.created_at) : 0,
    }))
  },
}
