export const $  = (q, r=document) => r.querySelector(q)
export const $$ = (q, r=document) => Array.from(r.querySelectorAll(q))
export const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4)
export const now = () => Date.now()
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const fmtMoney = n => (Number(n)||0).toLocaleString('ru-RU') + ' ₽'
export const safeUrl = u => { try { const url = new URL(u); if (!['http:','https:','data:'].includes(url.protocol)) return ''; return u; } catch(e){ return ''; } }
const _rateMap = {}
export function rateLimit(key, max=5, windowMs=60000){
  const now = Date.now()
  if (!_rateMap[key]) _rateMap[key] = []
  _rateMap[key] = _rateMap[key].filter(t => now - t < windowMs)
  if (_rateMap[key].length >= max) return false
  _rateMap[key].push(now)
  return true
}
export const fmtDate = ts => {
  if (!ts) return ''
  try {
    const d = new Date(ts), today = new Date()
    const sameDay = d.toDateString() === today.toDateString()
    if (sameDay) return d.toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'})
    return d.toLocaleDateString('ru-RU', {day:'numeric',month:'long'})
  } catch(_) { return '' }
}
export const fmtDateTime = ts => {
  if (!ts) return ''
  try { return new Date(ts).toLocaleString('ru-RU', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) }
  catch(_) { return '' }
}
export const initials = name => String(name||'?').trim().split(/\s+/).map(p => (p && p[0]) ? p[0] : '').slice(0,2).join('').toUpperCase() || '?'
export const plural = (n, forms) => {
  n = Math.abs(n) % 100; const n1 = n % 10
  if (n > 10 && n < 20) return forms[2]
  if (n1 > 1 && n1 < 5) return forms[1]
  if (n1 === 1) return forms[0]
  return forms[2]
}
export const reviewsWord = n => plural(n, ['отзыв','отзыва','отзывов'])
export const ordersWord  = n => plural(n, ['заказ','заказа','заказов'])
export const colorFor = seed => {
  const palette = ['#1DBF73','#ef4444','#f59e0b','#a855f7','#ec4899','#14b8a6','#84cc16','#eab308','#374151','#6b7280']
  let h = 0; for (const c of String(seed||'')) h = (h*31 + c.charCodeAt(0))>>>0
  return palette[h % palette.length]
}
export const debounce = (fn, ms=200) => { let t; return (...a) => { clearTimeout(t); t=setTimeout(()=>fn(...a),ms); } }
export function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
export function fmtBytes(n){
  if (n < 1024) return n + ' Б'
  if (n < 1024*1024) return (n/1024).toFixed(1) + ' КБ'
  return (n/1024/1024).toFixed(1) + ' МБ'
}
export function formatRelativeTime(ts){
  if (!ts) return '';
  const diff = Date.now() - ts;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  if (seconds < 60) return 'только что';
  if (minutes < 60) return `${minutes} ${getPluralForm(minutes, 'минуту', 'минуты', 'минут')} назад`;
  if (hours < 24) return `${hours} ${getPluralForm(hours, 'час', 'часа', 'часов')} назад`;
  if (days < 7) return `${days} ${getPluralForm(days, 'день', 'дня', 'дней')} назад`;
  if (weeks < 5) return `${weeks} ${getPluralForm(weeks, 'неделю', 'недели', 'недель')} назад`;
  return `${months} ${getPluralForm(months, 'месяц', 'месяца', 'месяцев')} назад`;
}
export function formatCountdown(ms){
  if (ms <= 0) return 'менее 1 мин'
  const totalMin = Math.floor(ms / 60000)
  const d = Math.floor(totalMin / (60 * 24))
  const h = Math.floor((totalMin % (60 * 24)) / 60)
  const m = totalMin % 60
  if (d > 0) return `${d} д ${h} ч`
  if (h > 0) return `${h} ч ${m} мин`
  return `${m} мин`
}
export function getPluralForm(n,a,b,c){ n=Math.abs(n)%100; if(n>=5&&n<=20)return c; n%=10; if(n===1)return a; if(n>=2&&n<=4)return b; return c; }
export function fmtAmount(n){
  n = Number(n||0)
  return new Intl.NumberFormat('ru-RU').format(Math.round(n))
}
export function stripTagsToText(html){
  const tmp = document.createElement('div')
  tmp.innerHTML = String(html||'')
  const out = []
  function walk(n){
    n.childNodes.forEach(c => {
      if (c.nodeType === 3){ out.push(c.nodeValue); return; }
      if (c.nodeType === 1){
        const tag = c.tagName.toLowerCase()
        if (tag === 'br'){ out.push('\n'); return; }
        walk(c)
        if (/^(div|p|li|ul|ol|h[1-6]|blockquote)$/.test(tag)) out.push('\n')
      }
    })
  }
  walk(tmp)
  return out.join('').replace(/\u00a0/g,' ').replace(/[ \t]+\n/g,'\n').trim()
}
export function sanitiseRichText(html){
  const ALLOW_TAGS = new Set(['DIV','P','BR','B','STRONG','I','EM','U','UL','OL','LI','SPAN'])
  const tmp = document.createElement('div')
  tmp.innerHTML = String(html||'')
  function clean(node){
    const kids = Array.from(node.childNodes)
    for (const n of kids){
      if (n.nodeType === 3) continue
      if (n.nodeType !== 1){ n.remove(); continue }
      if (!ALLOW_TAGS.has(n.tagName)){
        const parent = n.parentNode
        while (n.firstChild) parent.insertBefore(n.firstChild, n)
        parent.removeChild(n)
        continue
      }
      Array.from(n.attributes).forEach(a => n.removeAttribute(a.name))
      clean(n)
    }
  }
  clean(tmp)
  return tmp.innerHTML
}
export function urlBase64ToUint8Array(base64){
  const padding = '='.repeat((4 - base64.length % 4) % 4)
  const b64 = (base64 + padding).replace(/-/g,'+').replace(/_/g,'/')
  const raw = atob(b64)
  return Uint8Array.from(raw, c => c.charCodeAt(0))
}
export function skeletonCards(count=3){
  return Array.from({length:count}, () => `
    <div class="skel-card skel">
      <div style="display:flex;gap:12px;align-items:center">
        <div class="skel skel-circle"></div>
        <div style="flex:1">
          <div class="skel skel-title"></div>
          <div class="skel skel-block" style="width:80%"></div>
        </div>
      </div>
      <div class="skel skel-block" style="width:95%;margin-top:12px"></div>
      <div class="skel skel-block" style="width:60%"></div>
    </div>`).join('')
}
export function notFound(text){
  return `<div class="container" style="padding:80px 0;text-align:center">
    <div style="max-width:400px;margin:0 auto">
      <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="var(--green)" stroke-width="1" style="opacity:.4"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14v-2m0-6h.01"/></svg>
      <h2 style="margin:16px 0 8px;color:var(--t-text,#1f2937)">Страница не найдена</h2>
      <p class="muted">${esc(text)}</p>
      <a class="btn-primary" href="/home" data-link style="margin-top:16px">На главную</a>
    </div>
  </div>`
}
export function emptyState(text, cta=''){
  const icons = {
    orders: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9aa3af" stroke-width="1.5"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>',
    tasks: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9aa3af" stroke-width="1.5"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>',
    chat: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9aa3af" stroke-width="1.5"><path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>',
    search: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9aa3af" stroke-width="1.5"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>',
    default: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9aa3af" stroke-width="1.5"><path d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"/></svg>',
  }
  const key = /заказ|order/i.test(text) ? 'orders' : /задан|task/i.test(text) ? 'tasks' : /сообщен|чат|chat|message/i.test(text) ? 'chat' : /не нашл|не найден|search|фильтр/i.test(text) ? 'search' : 'default'
  return `<div class="card" style="text-align:center;padding:36px 20px">
    <div style="margin-bottom:12px;opacity:.5">${icons[key]}</div>
    <div class="muted" style="margin-bottom:12px">${esc(text)}</div>
    ${cta}
  </div>`
}
export function stars(rating){
  const r = Math.round(Number(rating)||0)
  return '★★★★★'.slice(0,r) + '☆☆☆☆☆'.slice(0,5-r)
}
export function toast(msg, kind=''){
  const el = document.createElement('div')
  el.className = 'toast ' + kind
  el.textContent = msg
  document.getElementById('toastWrap').appendChild(el)
  setTimeout(()=>{ el.style.opacity='0'; el.style.transform='translateX(20px)'; el.style.transition='.3s'; }, 2400)
  setTimeout(()=>el.remove(), 2800)
}
export const CATS = [
  { id: 'design',   name: 'Дизайн и Арт' },{ id: 'dev',      name: 'Код и Скрипты' },{ id: 'gaming',  name: 'Гейминг и Dota 2' },{ id: 'text',     name: 'Тексты и Локализация' },{ id: 'traffic', name: 'Продвижение и Трафик' },{ id: 'av',       name: 'Саунд и Видеомонтаж' },{ id: 'ai',       name: 'ИИ и Нейросети' },{ id: 'boost',  name: 'Буст и Услуги' },
]
export const catName = id => (CATS.find(c => c && c?.id === id) || {}).name || 'Другое'
export const CATEGORY_MAPPER = {
  "Разработка":"Код и Скрипты","Разработка и IT":"Код и Скрипты","Дизайн":"Дизайн и Арт","Тексты и переводы":"Тексты и Локализация","SEO и трафик":"Продвижение и Трафик","Соцсети и маркетинг":"Продвижение и Трафик","Аудио, видео, съёмка":"Саунд и Видеомонтаж","Бизнес и жизнь":"Буст и Услуги","Гейминг и Dota 2":"Гейминг и Dota 2"
}
export const fallbackCounts = {
  "Код и Скрипты":12,"Дизайн и Арт":18,"Тексты и Локализация":8,"Продвижение и Трафик":15,"Саунд и Видеомонтаж":9,"ИИ и Нейросети":6,"Буст и Услуги":4,"Гейминг и Dota 2":21
}
export const DEADLINE_OPTIONS = [
  { val:'1 день',   label:'1 день' },{ val:'2 дня',    label:'2 дня' },{ val:'3 дня',    label:'3 дня' },{ val:'5 дней',   label:'5 дней' },{ val:'7 дней',   label:'7 дней' },{ val:'10 дней',  label:'10 дней' },{ val:'14 дней',  label:'14 дней' },{ val:'1 месяц',  label:'1 месяц' },
]
