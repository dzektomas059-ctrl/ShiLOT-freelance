import { sb } from './config.min.js?v=38'

export class RealtimeManager {
  constructor(handlers = {}) {
    this._gen = 0
    this._channels = []
    this._pollTimer = null
    this._chatChannel = null
    this._handlers = handlers
    this._marketplaceTimer = null
    this._recovering = false
  }

  currentGen() { return this._gen }

  async init(userId, isAdmin = false) {
    this._gen++
    const gen = this._gen
    this._destroyAll(true)

    try {
      const { data: { session } } = await sb.auth.getSession()
      if (session?.access_token) sb.realtime.setAuth(session.access_token)
    } catch(_) {}

    if (userId) {
      try {
        const uc = sb.channel('user:' + userId)
        uc.on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, p => this._call('notification', p, gen))
        uc.on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, p => this._call('order', p, gen))
        uc.on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, p => this._call('profile', p, gen))
        uc.subscribe(() => { this._recovering = false; if (this._pollTimer) { clearInterval(this._pollTimer); this._pollTimer = null } })
        this._channels.push(uc)
      } catch(_) {}
    }

    try {
      const mc = sb.channel('marketplace')
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, p => this._debounceMarketplace('job', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, p => this._debounceMarketplace('service', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, p => this._debounceMarketplace('review', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'applications' }, p => this._call('application', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'proposals' }, p => this._debounceMarketplace('proposal', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'tavern_projects' }, p => this._debounceMarketplace('tavern_project', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'tavern_proposals' }, p => this._call('tavern_proposal', p, gen))
      mc.on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, p => this._call('chat', p, gen))
      mc.subscribe((status) => {
        if (status === 'SUBSCRIBED') { this._recovering = false; if (this._pollTimer) { clearInterval(this._pollTimer); this._pollTimer = null } }
        else if (['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status) && !this._pollTimer) {
          this._recovering = true; this._startPollFallback()
        }
      })
      this._channels.push(mc)
    } catch(_) {}

    if (isAdmin && userId) {
      try {
        const ac = sb.channel('admin:' + userId)
        ac.on('postgres_changes', { event: '*', schema: 'public', table: 'complaints' }, p => this._call('complaint', p, gen))
        ac.on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawals' }, p => this._call('withdrawal', p, gen))
        ac.on('postgres_changes', { event: '*', schema: 'public', table: 'disputes' }, p => this._call('dispute', p, gen))
        ac.subscribe()
        this._channels.push(ac)
      } catch(_) {}
    }
  }

  mountChat(chatId) {
    if (!chatId) { this.unmountChat(); return }
    if (this._chatChannel) {
      if (this._chatChannel._topic === 'chat:' + chatId) { this._chatTypingSub(chatId); return }
      try { sb.removeChannel(this._chatChannel) } catch(_) {}
    }
    const gen = this._gen
    try {
      const ch = sb.channel('chat:' + chatId)
      ch.on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, p => this._callChat('message', p, gen, chatId))
      ch.on('broadcast', { event: 'typing' }, function (msg) {
        try { window.dispatchEvent(new CustomEvent('chat:typing', { detail: msg?.payload || msg })) } catch(_){}
      })
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') { this._recovering = false; if (this._pollTimer) { clearInterval(this._pollTimer); this._pollTimer = null } }
        else if (['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status) && !this._pollTimer) {
          this._recovering = true; this._startPollFallback()
        }
      })
      this._chatChannel = ch
      this._chatTypingSub(chatId)
    } catch(_) {}
  }

  _chatTypingSub(chatId) {
    this._chatTypingTimer && clearTimeout(this._chatTypingTimer)
    this._chatTypingTimer = null
  }

  sendTyping() {
    if (!this._chatChannel) return
    try { this._chatChannel.send({ type: 'broadcast', event: 'typing', payload: { userId: (window.App && window.App.me && window.App.me())?.id, ts: Date.now() } }) } catch(_){}
  }

  unmountChat() {
    if (this._chatTypingTimer) { clearTimeout(this._chatTypingTimer); this._chatTypingTimer = null }
    if (this._chatChannel) {
      try { sb.removeChannel(this._chatChannel) } catch(_) {}
      this._chatChannel = null
    }
  }

  destroy() {
    this._gen++
    this._destroyAll(false)
    this._chatChannel = null
    this._recovering = false
  }

  _destroyAll(skipReset) {
    if (this._pollTimer) { clearInterval(this._pollTimer); this._pollTimer = null }
    if (!skipReset) this._recovering = false
    const chs = [...this._channels]
    if (this._chatChannel) chs.push(this._chatChannel)
    this._channels = []
    for (const c of chs) { if (c) { try { sb.removeChannel(c) } catch(_) {} } }
    if (this._marketplaceTimer) { clearTimeout(this._marketplaceTimer); this._marketplaceTimer = null }
  }

  _call(type, payload, gen) {
    if (gen !== this._gen) return
    const fn = this._handlers[type]
    if (fn) fn(payload)
  }

  _callChat(type, payload, gen, chatId) {
    if (gen !== this._gen) return
    if (!payload || !payload.new || String(payload.new.chat_id) !== String(chatId)) return
    if (this._chatChannel && this._chatChannel._topic === 'chat:' + chatId) {
      const fn = this._handlers[type]
      if (fn) fn(payload)
    }
  }

  _debounceMarketplace(type, payload, gen) {
    if (gen !== this._gen) return;
    if (!this._pendingEvents) this._pendingEvents = [];
    this._pendingEvents.push({ type, payload });
    if (!this._marketplaceTimer) {
      this._marketplaceTimer = setTimeout(() => {
        this._marketplaceTimer = null;
        const events = this._pendingEvents || [];
        this._pendingEvents = [];
        events.forEach(ev => {
          const fn = this._handlers[ev.type];
          if (fn) fn(ev.payload);
        });
      }, 200);
    }
  }

  _startPollFallback() {
    if (this._pollTimer) clearInterval(this._pollTimer)
    this._pollTimer = setInterval(() => {
      if (!this._recovering || this._gen === 0) { clearInterval(this._pollTimer); this._pollTimer = null; return }
      const route = typeof window.parsePath === 'function' ? window.parsePath().route : ''
      let cid = (route === 'messages') ? window.parsePath().params.chat : null
      if (!cid) { const me = window.App && window.App.me && window.App.me(); if (me) { const chats = window.App.chatsFor && window.App.chatsFor(me.id); if (chats && chats.length) cid = chats[0].id } }
      if (!cid) return
      sb.from('messages').select('id,created_at').eq('chat_id', cid).order('created_at', { ascending: false }).limit(1)
        .then(({ data }) => {
          if (data && data.length) {
            const msgs = (window.App && window.App.state && window.App.state.messages) || []
            if (!msgs.find(m => String(m.id) === String(data[0].id))) {
              if (window.App && window.App.fetchMessages) window.App.fetchMessages(cid)
            }
          }
        }).catch(() => {})
    }, 5000)
  }
}
