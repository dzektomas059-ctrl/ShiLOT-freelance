import { App, toggleVoiceRecord, compressAndConvertImage, incrementQuestProgress } from './api.min.js?v=38'
import { fmtDate, toast, esc, safeUrl } from './utils.min.js?v=38'
import { renderChatMessages, renderChatMessagesBody } from './ui.min.js?v=38'

const ChatStore = {
  chatId: null,
  pendingSend: false,
  pendingFile: null,
  pendingFiles: [],
  hasMore: false,
  loadingMore: false,
  _cursor: null,
  _lastMsgCount: 0,
  _lastMsgId: null,
  _editingId: null,
  _typingTimeout: null,
}

const ChatController = {
  _ac: null,
  _ro: null,
  _scrollRaf: null,
  _newMsgTimer: null,

  mount(chatId) {
    if (!chatId) {
      const me = App.me()
      const chats = me ? App.chatsFor(me.id) : []
      chatId = chats[0]?.id || null
    }
    if (!chatId) { this.unmount(); return }
    this.unmount()
    ChatStore.chatId = chatId
    ChatStore.pendingFile = null
    ChatStore.pendingFiles = []
    ChatStore.pendingSend = false
    ChatStore._lastMsgCount = 0
    ChatStore._lastMsgId = null
    ChatStore._editingId = null
    ChatStore.hasMore = false
    ChatStore.loadingMore = false
    ChatStore._cursor = null

    if (window.App && window.App.rt) window.App.rt.mountChat(chatId)
    this._ac = new AbortController()
    const signal = this._ac.signal

    window.ChatController = ChatController

    App.state.unread = 0; window.updateMessageBadge()
    const unreadDots = document.querySelectorAll('.unread-badge, .notif-dot')
    unreadDots.forEach(function (n) { n.classList.add('hidden') })
    App.fetchMessages(chatId)

    this._bindForm(signal)
    this._bindDialogs(signal)
    this._bindBack(signal)
    this._bindDeleteChat(signal)
    this._bindBody(signal)
    this._bindInputFocus(signal)
    this._bindGlobalEvents(signal)

    try {
      const draft = sessionStorage.getItem('draft:' + chatId)
      if (draft) {
        const el = document.getElementById('chatText')
        if (el) { el.value = draft; el.focus() }
        sessionStorage.removeItem('draft:' + chatId)
      }
    } catch (_) {}
  },

  unmount() {
    if (window.App && window.App.rt) window.App.rt.unmountChat()
    if (this._ac) { this._ac.abort(); this._ac = null }
    if (this._scrollRaf) { cancelAnimationFrame(this._scrollRaf); this._scrollRaf = null }
    if (this._ro) { this._ro.disconnect(); this._ro = null }
    if (this._newMsgTimer) { clearTimeout(this._newMsgTimer); this._newMsgTimer = null }
    if (ChatStore._typingTimeout) { clearTimeout(ChatStore._typingTimeout); ChatStore._typingTimeout = null }
    ChatStore.chatId = null
    ChatStore.pendingSend = false
    ChatStore.pendingFile = null
    ChatStore.pendingFiles = []
    ChatStore._lastMsgCount = 0
    ChatStore._lastMsgId = null
    ChatStore._editingId = null
  },

  _bindForm(signal) {
    const form = document.getElementById('chatForm')
    if (!form) return
    form.addEventListener('submit', function (e) {
      if (e) { e.preventDefault(); e.stopPropagation() }
      try { ChatController._onSubmit(e) } catch (err) { console.error('chat submit error:', err) }
      return false
    }, { signal })

    const sendBtn = document.getElementById('sendBtn')
    if (sendBtn) {
      sendBtn.addEventListener('click', function (e) {
        if (sendBtn.type === 'submit') return
        if (e) { e.preventDefault(); e.stopPropagation() }
        try { ChatController._onSubmit(e) } catch (err) { console.error('chat send-click error:', err) }
      }, { signal })
    }

    const inputEl = document.getElementById('chatText')
    if (inputEl) {
      inputEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          e.preventDefault(); e.stopPropagation()
          try { ChatController._onSubmit(e) } catch (err) { console.error('chat enter-submit error:', err) }
        }
      }, { signal })
    }

    const attachBtn = document.getElementById('chatAttachBtn')
    if (attachBtn) {
      attachBtn.addEventListener('click', function (e) {
        e.preventDefault()
        const inp = document.getElementById('chatFileInput')
        if (inp) inp.click()
      }, { signal })
    }

    const fileInput = document.getElementById('chatFileInput')
    if (fileInput) {
      fileInput.addEventListener('change', ChatController._onFileSelect, { signal })
    }

    const clearBtn = document.getElementById('chatPreviewClear')
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        ChatController._clearPreview()
      }, { signal })
    }

    const voiceBtn = document.getElementById('chatVoiceBtn')
    if (voiceBtn) {
      voiceBtn.addEventListener('click', function (e) {
        e.preventDefault()
        toggleVoiceRecord()
      }, { signal })
    }

    this._bindDragAndDrop(form, signal)
  },

  _bindDragAndDrop(form, signal) {
    const row = form
    if (!row) return
    let dragCounter = 0
    row.addEventListener('dragenter', function (e) {
      e.preventDefault(); e.stopPropagation(); dragCounter++; row.classList.add('drag-over')
    }, { signal })
    row.addEventListener('dragover', function (e) {
      e.preventDefault(); e.stopPropagation()
    }, { signal })
    row.addEventListener('dragleave', function (e) {
      e.preventDefault(); e.stopPropagation(); dragCounter--
      if (dragCounter <= 0) { dragCounter = 0; row.classList.remove('drag-over') }
    }, { signal })
    row.addEventListener('drop', function (e) {
      e.preventDefault(); e.stopPropagation(); dragCounter = 0; row.classList.remove('drag-over')
      const files = Array.from(e.dataTransfer?.files || [])
      files.forEach(function (file) { ChatController._handleFile(file) })
    }, { signal })
  },

  _onItemClick(el) {
    if (!el || !el.dataset.chat) return
    if (String(el.dataset.chat) !== String(ChatStore.chatId)) {
      window.navigate('/messages?chat=' + el.dataset.chat)
    }
  },

  _onInputKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      ChatController._onSubmit()
    }
  },

  _bindDialogs(signal) {
    const list = document.querySelector('.chat-items')
    if (!list) return
    list.addEventListener('click', function (e) {
      const item = e.target.closest('.chat-item')
      if (!item || !item.dataset.chat) return
      const target = String(item.dataset.chat)
      if (target === String(ChatStore.chatId)) return
      e.preventDefault(); e.stopPropagation()
      if (typeof window.navigate === 'function') window.navigate('/messages?chat=' + target)
    }, { signal })
  },

  _bindBack(signal) {
    const btn = document.getElementById('chatBackBtn')
    if (btn) {
      btn.addEventListener('click', function () {
        try {
          const input = document.getElementById('chatText')
          if (ChatStore.chatId) {
            if (input && input.value.trim()) sessionStorage.setItem('draft:' + ChatStore.chatId, input.value)
            else sessionStorage.removeItem('draft:' + ChatStore.chatId)
          }
        } catch (_) {}
        window.navigate('/messages')
      }, { signal })
    }
  },

  _bindDeleteChat(signal) {
    const btn = document.getElementById('deleteChatBtn')
    if (btn) {
      btn.addEventListener('click', function () { ChatController._showDeleteChatModal() }, { signal })
    }
  },

  _bindBody(signal) {
    const body = document.getElementById('chatBody')
    if (!body) return
    ChatController._scrollToBottom('auto')
    body.addEventListener('scroll', ChatController._onBodyScroll, { signal })
    body.addEventListener('click', function (e) {
      const img = e.target.closest('.chat-image-attachment')
      if (img && img.src) {
        if (window._openLightbox) window._openLightbox([img.src], 0)
        return
      }
      const menuBtn = e.target.closest('.chat-msg-menu-btn')
      if (menuBtn && menuBtn.dataset.id) {
        e.preventDefault(); e.stopPropagation()
        ChatController._showActionMenu(menuBtn.dataset.id)
      }
    }, { signal })
    this._ro = new ResizeObserver(function () {
      if (ChatController._shouldAutoScroll()) ChatController._scrollToBottom('auto')
    })
    this._ro.observe(body)
  },

  _loadMoreMessages() {
    if (!ChatStore.chatId || ChatStore.loadingMore || !ChatStore.hasMore || !ChatStore._cursor) return
    ChatStore.loadingMore = true
    ChatController._showLoadingOlder()
    App.fetchMessages(ChatStore.chatId, { cursor: ChatStore._cursor })
      .then(function (res) {
        if (!res || res.stale) return
        ChatStore.hasMore = res.hasMore
        if (res.data && res.data.length) {
          var firstNewId = res.data[0].id
          var oldScrollHeight = 0
          var body = document.getElementById('chatBody')
          if (body) oldScrollHeight = body.scrollHeight
          for (var i = 0; i < res.data.length; i++) {
            var m = res.data[i]
            if (!App.state.messages.find(function (x) { return String(x.id) === String(m.id) })) App.state.messages.push(m)
          }
          App.state.messages.sort(function (a, b) { return a.createdAt - b.createdAt || 0 })
          var firstMsg = document.querySelector('.bubble[data-id="' + firstNewId + '"]')
          ChatController._prependMessages(res.data)
          var allMsgs = App.messagesIn(ChatStore.chatId)
          ChatStore._lastMsgCount = allMsgs.length
          ChatStore._lastMsgId = allMsgs.length ? allMsgs[allMsgs.length - 1].id : null
          if (body && firstMsg) {
            var newScrollHeight = body.scrollHeight
            body.scrollTop = newScrollHeight - oldScrollHeight
          }
          if (res.data.length > 0) {
            var last = res.data[res.data.length - 1]
            ChatStore._cursor = [last.createdAt, last.id]
          }
        }
      })
      .catch(function (e) { console.error('loadMore error:', e) })
      .finally(function () {
        ChatStore.loadingMore = false
        ChatController._hideLoadingOlder()
      })
  },

  _prependMessages(msgs) {
    var body = document.getElementById('chatBody')
    if (!body || !msgs.length) return
    var me = App.me()
    if (!me) return
    var html = renderChatMessagesBody(msgs, me)
    body.insertAdjacentHTML('afterbegin', html)
  },

  _showLoadingOlder() {
    var el = document.getElementById('chatLoadingOlder')
    if (!el) {
      el = document.createElement('div')
      el.id = 'chatLoadingOlder'
      el.className = 'chat-loading-older'
      el.textContent = '\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430...'
      var body = document.getElementById('chatBody')
      if (body) body.insertAdjacentElement('afterbegin', el)
    }
    el.classList.add('open')
  },

  _hideLoadingOlder() {
    var el = document.getElementById('chatLoadingOlder')
    if (el) el.classList.remove('open')
  },

  _showActionMenu(msgId) {
    var existing = document.getElementById('chatActionMenu')
    if (existing) existing.remove()
    if (this._menuCloser) {
      document.removeEventListener('click', this._menuCloser)
      document.removeEventListener('keydown', this._menuCloser)
      this._menuCloser = null
    }
    var bubble = document.querySelector('.bubble.out[data-id="' + msgId + '"]') || document.querySelector('.bubble[data-id="' + msgId + '"]')
    if (!bubble) return
    var anchor = bubble.querySelector('.chat-msg-menu-btn') || bubble

    var menu = document.createElement('div')
    menu.id = 'chatActionMenu'
    menu.className = 'chat-action-menu'
    menu.setAttribute('role', 'menu')
    menu.innerHTML = '<button type="button" class="chat-action-menu-item" data-action="edit" role="menuitem"><span>\u270F</span><span>\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C</span></button><button type="button" class="chat-action-menu-item" data-action="delete" role="menuitem"><span>\u2716</span><span>\u0423\u0434\u0430\u043B\u0438\u0442\u044C</span></button>'
    menu.style.visibility = 'hidden'
    document.body.appendChild(menu)

    var aRect = anchor.getBoundingClientRect()
    var bRect = bubble.getBoundingClientRect()
    var timeEl = bubble.querySelector('.time')
    var tRect = timeEl ? timeEl.getBoundingClientRect() : null
    var menuW = menu.offsetWidth || 176
    var menuH = menu.offsetHeight || 88
    var margin = 8

    var vpLeft = margin
    var vpRight = document.documentElement.clientWidth - menuW - margin
    var left = bRect.left - menuW - 6
    if (left < vpLeft) {
      left = Math.min(Math.max(vpLeft, aRect.right - menuW), Math.max(vpLeft, vpRight))
    }

    var vpTop = window.scrollY + margin
    var vpBottom = window.scrollY + window.innerHeight - menuH - margin
    var top = aRect.top + window.scrollY
    if (tRect && top + menuH > tRect.top + window.scrollY && top < tRect.bottom + window.scrollY) {
      var aboveTop = aRect.top + window.scrollY - menuH - 6
      if (aboveTop >= vpTop) top = aboveTop
    }
    if (top > vpBottom) top = Math.max(vpTop, aRect.top + window.scrollY - menuH - 6)
    top = Math.min(Math.max(vpTop, top), Math.max(vpTop, vpBottom))

    menu.style.left = Math.round(left) + 'px'
    menu.style.top = Math.round(top) + 'px'
    menu.style.visibility = ''

    menu.addEventListener('click', function (e) {
      var item = e.target.closest('.chat-action-menu-item')
      if (!item) return
      var action = item.dataset.action
      closeMenu()
      if (action === 'edit') ChatController._startEdit(msgId)
      else if (action === 'delete') ChatController._confirmDeleteMessage(msgId)
    })

    var closeMenu = function () {
      if (menu.isConnected) menu.remove()
      document.removeEventListener('click', closer)
      document.removeEventListener('keydown', closer)
      if (ChatController._menuCloser === closer) ChatController._menuCloser = null
    }
    var closer = function (e2) {
      if (e2.type === 'keydown') {
        if (e2.key === 'Escape') closeMenu()
        return
      }
      if (!menu.contains(e2.target) && e2.target !== anchor && !anchor.contains(e2.target)) {
        closeMenu()
      }
    }
    this._menuCloser = closer
    setTimeout(function () {
      if (menu.isConnected) {
        document.addEventListener('click', closer)
        document.addEventListener('keydown', closer)
      }
    }, 10)
  },

  _startEdit(msgId) {
    var bubble = document.querySelector('.bubble.out[data-id="' + msgId + '"]')
    if (!bubble) return
    var msg = App.state.messages.find(function (m) { return String(m.id) === String(msgId) })
    if (!msg) return
    ChatStore._editingId = msgId
    var textEl = bubble.querySelector('.msg-text')
    if (!textEl) return
    var origText = msg.text || textEl.textContent
    textEl.innerHTML = '<textarea class="input edit-msg-input" id="editMsgInput">' + esc(origText) + '</textarea><div class="edit-msg-actions"><button type="button" class="btn-primary btn-sm" id="editMsgSave">\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C</button><button type="button" class="btn-ghost btn-sm" id="editMsgCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button></div>'
    document.getElementById('editMsgSave')?.addEventListener('click', function () { ChatController._saveEdit(msgId) })
    document.getElementById('editMsgCancel')?.addEventListener('click', function () { ChatController._cancelEdit(msgId) })
    var inp = document.getElementById('editMsgInput')
    if (inp) {
      inp.focus()
      inp.selectionStart = inp.value.length
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); ChatController._cancelEdit(msgId) }
        else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ChatController._saveEdit(msgId) }
      })
    }
  },

  _saveEdit(msgId) {
    var inp = document.getElementById('editMsgInput')
    if (!inp) return
    var newText = inp.value.trim()
    if (!newText) return
    ChatStore._editingId = null
    App.editMessage(msgId, newText)
    ChatController.updateMessages(true)
  },

  _cancelEdit() {
    ChatStore._editingId = null
    ChatController.updateMessages(true)
  },

  _confirmDeleteMessage(msgId) {
    var msg = App.state.messages.find(function (m) { return String(m.id) === String(msgId) })
    var name = msg ? (msg.text ? (msg.text.startsWith('[VOICE_MSG]:') ? '\u0433\u043E\u043B\u043E\u0441\u043E\u0432\u043E\u0435' : msg.text.startsWith('[IMAGE_MSG]:') ? '\u0444\u043E\u0442\u043E' : '\u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435') : '\u0444\u043E\u0442\u043E') : '\u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435'
    ChatController._showConfirmModal({
      title: '\u0423\u0434\u0430\u043B\u0438\u0442\u044C ' + name + '?',
      text: '\u042D\u0442\u043E \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043D\u0435\u043B\u044C\u0437\u044F \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C. \u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0431\u0443\u0434\u0435\u0442 \u0443\u0434\u0430\u043B\u0435\u043D\u043E \u0434\u043B\u044F \u043E\u0431\u043E\u0438\u0445 \u0443\u0447\u0430\u0441\u0442\u043D\u0438\u043A\u043E\u0432.',
      confirmText: '\u0423\u0434\u0430\u043B\u0438\u0442\u044C',
      cancelText: '\u041E\u0442\u043C\u0435\u043D\u0430',
      danger: true,
      onConfirm: function () { App.deleteMessageForAll(msgId) }
    })
  },

  _showConfirmModal(opts) {
    var existing = document.getElementById('chatConfirmModal')
    if (existing) existing.remove()
    var overlay = document.createElement('div')
    overlay.id = 'chatConfirmModal'
    overlay.className = 'modal-bg open chat-confirm-modal'
    var checkboxHtml = ''
    if (opts.checkboxLabel) {
      checkboxHtml = '<label class="modal-checkbox-label"><input type="checkbox" id="modalCheckbox"> ' + esc(opts.checkboxLabel) + '</label>'
    }
    overlay.innerHTML = '<div class="modal-wrap"><div class="modal"><div class="modal-header"><span class="close" data-close aria-label="\u0417\u0430\u043A\u0440\u044B\u0442\u044C">&times;</span><h2>' + esc(opts.title || '') + '</h2></div><div class="modal-body"><p class="chat-confirm-modal-desc">' + esc(opts.text || '') + '</p>' + checkboxHtml + '<div class="chat-confirm-modal-actions"><button type="button" class="btn-ghost" data-close>' + esc(opts.cancelText || '\u041E\u0442\u043C\u0435\u043D\u0430') + '</button><button type="button" class="' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" id="chatConfirmBtn">' + esc(opts.confirmText || '') + '</button></div></div></div></div>'
    var root = document.getElementById('modalRoot')
    if (!root) { root = document.createElement('div'); root.id = 'modalRoot'; document.body.appendChild(root) }
    root.appendChild(overlay)
    var closeModal = function () {
      document.removeEventListener('keydown', onEsc)
      if (overlay.isConnected) overlay.remove()
    }
    var onEsc = function (e) { if (e.key === 'Escape') closeModal() }
    document.addEventListener('keydown', onEsc)
    overlay.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeModal) })
    overlay.addEventListener('click', function (e) { if (e.target === overlay || e.target.classList.contains('modal-wrap')) closeModal() })
    document.getElementById('chatConfirmBtn')?.addEventListener('click', function () {
      var checked = document.getElementById('modalCheckbox') ? document.getElementById('modalCheckbox').checked : false
      closeModal()
      if (opts.onConfirm) opts.onConfirm(checked)
    })
  },

  _getOther() {
    if (!ChatStore.chatId || !App.me()) return null
    var chat = App.chat(ChatStore.chatId)
    if (!chat) return null
    var meId = App.me().id
    var otherId = String(chat.clientId) === String(meId) ? chat.freelancerId : chat.clientId
    return App.user(otherId)
  },

  _showDeleteChatModal() {
    var other = ChatController._getOther()
    var otherName = other ? other.name : ''
    ChatController._showConfirmModal({
      title: '\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0447\u0430\u0442',
      text: '\u042D\u0442\u043E \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043D\u0435\u043E\u0431\u0440\u0430\u0442\u0438\u043C\u043E. \u0412\u0441\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u043A\u0438 \u0431\u0443\u0434\u0435\u0442 \u0443\u0434\u0430\u043B\u0435\u043D\u0430.',
      confirmText: '\u0423\u0434\u0430\u043B\u0438\u0442\u044C',
      cancelText: '\u041E\u0442\u043C\u0435\u043D\u0430',
      danger: true,
      checkboxLabel: otherName ? '\u0422\u0430\u043A\u0436\u0435 \u0443\u0434\u0430\u043B\u0438\u0442\u044C \u0434\u043B\u044F ' + otherName : '',
      onConfirm: function (forBoth) {
        if (forBoth) App.deleteChatForBoth(ChatStore.chatId)
        else App.deleteChatForMe(ChatStore.chatId)
        window.navigate('/messages')
      }
    })
  },

  _bindInputFocus(signal) {
    const input = document.getElementById('chatText')
    if (input) {
      input.addEventListener('focus', function () {
        setTimeout(function () { if (ChatController._shouldAutoScroll()) ChatController._scrollToBottom('auto') }, 300)
      }, { signal })
      input.addEventListener('input', function () {
        if (!ChatStore.chatId) return
        try {
          if (input.value.trim()) sessionStorage.setItem('draft:' + ChatStore.chatId, input.value)
          else sessionStorage.removeItem('draft:' + ChatStore.chatId)
        } catch (_) {}
      }, { signal })
      if (!document.activeElement?.closest('.chat-form')) input.focus()
      var _typingTimer = null
      input.addEventListener('keydown', function () {
        if (_typingTimer) return
        _typingTimer = setTimeout(function () { _typingTimer = null }, 2000)
        if (window.App && window.App.rt) window.App.rt.sendTyping()
      }, { signal })
    }
  },

  _bindGlobalEvents(signal) {
    window.addEventListener('chat:message', function (e) {
      const m = e.detail?.message
      if (!m || String(m.chatId) !== String(ChatStore.chatId)) return
      const me = App.me()
      if (String(m.senderId) === String(me?.id)) {
        ChatController._updateChatPreview(m.text)
        ChatController.updateMessages()
      } else {
        ChatController.updateMessages()
      }
    }, { signal })

    window.addEventListener('chat:update-preview', function (e) {
      if (String(e.detail?.chatId) !== String(ChatStore.chatId)) return
      const item = document.querySelector('.chat-item[data-chat="' + ChatStore.chatId + '"]') || document.querySelector('.chat-item[data-chat="' + String(ChatStore.chatId) + '"]')
      if (!item) return
      const chat = App.chat(ChatStore.chatId)
      if (!chat) return
      const prev = item.querySelector('.ci-prev')
      const date = item.querySelector('.ci-date')
      let t = chat.lastText || '\u2014'
      if (t.startsWith('[VOICE_MSG]:')) t = '\uD83C\uDFA4 \u0413\u043e\u043b\u043e\u0441\u043e\u0432\u043e\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435'
      else if (t.startsWith('[IMAGE_MSG]:')) t = '\uD83D\uDCF7 \u0424\u043e\u0442\u043e\u0433\u0440\u0430\u0444\u0438\u044f'
      if (prev) prev.textContent = t.length > 50 ? t.slice(0, 50) + '\u2026' : t
      if (date) date.textContent = fmtDate(chat.lastAt || chat.createdAt)
    }, { signal })

    window.addEventListener('chat:fetch', function (e) {
      if (String(e.detail?.chatId) === String(ChatStore.chatId)) {
        ChatStore.hasMore = e.detail?.hasMore !== false
        if (ChatStore.hasMore && e.detail?.hasMore) {
          var msgs = App.messagesIn(ChatStore.chatId)
          if (msgs.length > 0) {
            var first = msgs[0]
            ChatStore._cursor = [first.createdAt, first.id]
          }
        }
        ChatController.updateMessages(true)
      }
    }, { signal })

    window.addEventListener('chat:message-updated', function (e) {
      if (String(e.detail?.chatId) === String(ChatStore.chatId)) ChatController.updateMessages(true)
    }, { signal })

    window.addEventListener('chat:deleted', function (e) {
      if (String(e.detail?.chatId) === String(ChatStore.chatId)) {
        ChatController.unmount()
        window.navigate('/messages')
      }
    }, { signal })

    window.addEventListener('chat:typing', function (e) {
      var userId = e.detail?.userId
      if (!userId || String(userId) === String(App.me()?.id)) return
      var el = document.getElementById('typingIndicator')
      if (!el) return
      el.classList.add('active')
      clearTimeout(ChatStore._typingTimeout)
      ChatStore._typingTimeout = setTimeout(function () { if (el) el.classList.remove('active') }, 2500)
    }, { signal })
  },

  async _onSubmit() {
    if (ChatStore.pendingSend) return
    ChatStore.pendingSend = true
    const sendBtn = document.getElementById('sendBtn')
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '\u23F3' }

    const input = document.getElementById('chatText')
    const text = input ? input.value.trim() : ''
    const files = ChatStore.pendingFiles.length
      ? ChatStore.pendingFiles.slice()
      : (ChatStore.pendingFile ? [ChatStore.pendingFile] : [])
    const firstFile = files[0] || null
    const fileInput = document.getElementById('chatFileInput')

    if (!text && !firstFile) {
      ChatStore.pendingSend = false
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' }
      return
    }
    const me = App.me()
    if (!me) {
      ChatStore.pendingSend = false
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' }
      return
    }
    if (!ChatStore.chatId) {
      const chats = App.chatsFor(me.id)
      if (chats && chats.length) ChatStore.chatId = chats[0].id
      if (!ChatStore.chatId) {
        ChatStore.pendingSend = false
        if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' }
        return
      }
    }

    const sendText = text || ''
    const previewLabel = sendText || (firstFile ? firstFile.name : '')
    const tempId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)
    const tempMsg = {
      id: tempId,
      chatId: ChatStore.chatId,
      senderId: me.id,
      text: sendText,
      imageUrl: firstFile ? firstFile.dataUrl : null,
      fileName: firstFile ? firstFile.name : null,
      fileType: firstFile ? firstFile.type : null,
      createdAt: Date.now(),
      _pending: true
    }
    App.state.messages.push(tempMsg)
    ChatController.updateMessages()
    ChatController._scrollToBottom('auto')

    try {
      const msg = await App.sendMessage(
        ChatStore.chatId,
        me.id,
        sendText,
        firstFile ? firstFile.dataUrl : null,
        firstFile ? firstFile.name : null,
        firstFile ? firstFile.type : null
      )
      App.state.messages = App.state.messages.filter(function (m) { return String(m.id) !== String(tempId) })
      if (msg === false) {
        ChatController.updateMessages(true)
        return
      }
      if (!msg) {
        ChatController.updateMessages(true)
        toast('\u0421\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u043d\u0435 \u043e\u0442\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u043e (\u043e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430)', 'error')
        return
      }
      if (files.length > 1) {
        for (let i = 1; i < files.length; i++) {
          const extra = files[i]
          await App.sendMessage(ChatStore.chatId, me.id, '', extra.dataUrl, extra.name, extra.type)
        }
      }
      ChatController._clearPreview()
      if (input) input.value = ''
      if (fileInput) fileInput.value = ''
      try { sessionStorage.removeItem('draft:' + ChatStore.chatId) } catch (_) {}
      incrementQuestProgress('sendChat')
      incrementQuestProgress('writeFirstMsg')
      const wasMine = true
      ChatController.updateMessages(true)
      if (wasMine || ChatController._shouldAutoScroll()) ChatController._scrollToBottom('smooth')
      ChatController._updateChatPreview(previewLabel)
    } catch (err) {
      App.state.messages = App.state.messages.filter(function (m) { return String(m.id) !== String(tempId) })
      ChatController.updateMessages(true)
      console.error(err)
      toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F', 'error')
    } finally {
      ChatStore.pendingSend = false
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' }
      requestAnimationFrame(function () {
        var el = document.getElementById('chatText')
        if (el) { el.focus({ preventScroll: true }) }
      })
    }
  },

  _onFileSelect(e) {
    const files = Array.from(e.target?.files || [])
    files.forEach(function (file) { ChatController._handleFile(file) })
  },

  async _handleFile(file) {
    if (ChatStore.pendingSend || !file) return
    const maxSize = file.type.startsWith('image/') ? 10*1024*1024 : 15*1024*1024
    if (file.size > maxSize) { toast('\u0424\u0430\u0439\u043B \u0431\u043E\u043B\u044C\u0448\u0435 ' + (maxSize/1024/1024) + ' \u041C\u0411','error'); return }
    const allowedMime = ['image/jpeg','image/png','image/webp','audio/webm','application/pdf']
    if (!allowedMime.includes(file.type)) { toast('\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0442\u0438\u043F \u0444\u0430\u0439\u043B\u0430','error'); return }
    let dataUrl
    try {
      if (file.type.startsWith('image/') && file.size > 512000) {
        dataUrl = await compressAndConvertImage(file)
      } else {
        dataUrl = await new Promise(function (resolve, reject) {
          const r = new FileReader()
          r.onload = function () { resolve(r.result) }
          r.onerror = reject
          r.readAsDataURL(file)
        })
      }
    } catch (_) {
      toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0444\u0430\u0439\u043B\u0430', 'error')
      return
    }
    ChatStore.pendingFiles.push({ dataUrl, name: file.name, type: file.type })
    ChatStore.pendingFile = ChatStore.pendingFiles[0] || null
    ChatController._showPreview()
  },

  _showPreview(dataUrl, file) {
    if (dataUrl && file && !ChatStore.pendingFiles.some(function (f) { return f.dataUrl === dataUrl && f.name === file.name })) {
      ChatStore.pendingFiles.push({ dataUrl, name: file.name, type: file.type })
      ChatStore.pendingFile = ChatStore.pendingFiles[0] || null
    }
    const preview = document.getElementById('chatPreview')
    if (!preview) return
    preview.innerHTML = ''
    if (!ChatStore.pendingFiles.length) {
      preview.classList.remove('open')
      return
    }
    preview.classList.add('open')
    ChatStore.pendingFiles.forEach(function (item, idx) {
      var thumb = document.createElement('div')
      thumb.className = 'chat-preview-thumb'
      var isImg = (item.type || '').startsWith('image/')
      if (isImg) {
        var safeSrc = safeUrl(item.dataUrl)
        thumb.innerHTML = safeSrc ? '<img src="' + esc(safeSrc) + '" alt="\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0444\u0430\u0439\u043B\u0430">' : '<div class="chat-preview-file-icon">\uD83D\uDCCE</div>'
      } else {
        thumb.innerHTML = '<div class="chat-preview-file-icon">\uD83D\uDCCE<span class="chat-preview-name">' + esc(item.name || '') + '</span></div>'
      }
      var clearBtn = document.createElement('button')
      clearBtn.type = 'button'
      clearBtn.className = 'chat-preview-clear'
      clearBtn.setAttribute('aria-label', '\u0423\u0431\u0440\u0430\u0442\u044C \u0444\u0430\u0439\u043B')
      clearBtn.textContent = '\u00D7'
      clearBtn.addEventListener('click', function () { ChatController._removePendingFile(idx) })
      thumb.appendChild(clearBtn)
      preview.appendChild(thumb)
    })
  },

  _removePendingFile(idx) {
    ChatStore.pendingFiles.splice(idx, 1)
    ChatStore.pendingFile = ChatStore.pendingFiles[0] || null
    if (!ChatStore.pendingFiles.length) {
      this._clearPreview()
    } else {
      this._showPreview()
    }
  },

  _clearPreview() {
    const preview = document.getElementById('chatPreview')
    const fileInput = document.getElementById('chatFileInput')
    if (preview) { preview.classList.remove('open'); preview.innerHTML = '' }
    if (fileInput) fileInput.value = ''
    ChatStore.pendingFile = null
    ChatStore.pendingFiles = []
  },

  updateMessages(forceFull) {
    const body = document.getElementById('chatBody')
    if (!body || !ChatStore.chatId) return
    if (ChatStore._editingId && !forceFull) return
    const msgs = App.messagesIn(ChatStore.chatId)
    const me = App.me()
    if (!me) { body.innerHTML = renderChatMessages(ChatStore.chatId); return }
    const scrollTop = body.scrollTop
    const dist = body.scrollHeight - scrollTop - body.clientHeight
    const wasNearBottom = dist <= 80
    var prevCount = ChatStore._lastMsgCount || 0
    var prevLastId = ChatStore._lastMsgId
    var canAppend = !forceFull &&
      prevCount > 0 &&
      msgs.length > prevCount &&
      body.children.length > 0 &&
      prevLastId &&
      String(msgs[prevCount - 1]?.id) === String(prevLastId)

    if (canAppend) {
      var newMsgs = msgs.slice(prevCount)
      var html = renderChatMessagesBody(newMsgs, me)
      if (html) body.insertAdjacentHTML('beforeend', html)
    } else {
      body.innerHTML = renderChatMessages(ChatStore.chatId)
    }
    ChatStore._lastMsgCount = msgs.length
    ChatStore._lastMsgId = msgs.length ? msgs[msgs.length - 1].id : null
    if (wasNearBottom) {
      ChatController._scrollToBottom('auto')
    } else {
      body.scrollTop = scrollTop
      ChatController._showNewMsgBtn()
    }
  },

  _updateChatPreview(rawText) {
    const prev = document.querySelector('.chat-item.active .ci-prev')
    if (!prev) return
    let t = String(rawText || '')
    if (t.startsWith('[VOICE_MSG]:')) t = '\uD83C\uDFA4 \u0413\u043e\u043b\u043e\u0441\u043e\u0432\u043e\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435'
    else if (t.startsWith('[IMAGE_MSG]:')) t = '\uD83D\uDCF7 \u0424\u043e\u0442\u043e\u0433\u0440\u0430\u0444\u0438\u044f'
    prev.textContent = t.length > 50 ? t.slice(0, 50) + '\u2026' : (t || '\u2014')
  },

  _onBodyScroll() {
    const body = document.getElementById('chatBody')
    if (!body) return
    const btn = document.getElementById('chatNewMsgBtn')
    if (body.scrollHeight - body.scrollTop - body.clientHeight <= 80) {
      if (btn) btn.classList.remove('open')
    }
    if (body.scrollTop <= 60 && ChatStore.hasMore && !ChatStore.loadingMore) {
      ChatController._loadMoreMessages()
    }
  },

  _shouldAutoScroll() {
    const body = document.getElementById('chatBody')
    if (!body) return false
    return body.scrollHeight - body.scrollTop - body.clientHeight <= 80
  },

  _showNewMsgBtn() {
    let btn = document.getElementById('chatNewMsgBtn')
    if (!btn) {
      btn = document.createElement('button')
      btn.type = 'button'
      btn.id = 'chatNewMsgBtn'
      btn.className = 'chat-new-msg-btn'
      btn.textContent = '\u2193 \u041D\u043E\u0432\u044B\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F'
      btn.onclick = function () { ChatController._scrollToBottom('smooth'); btn.classList.remove('open') }
      const pane = document.querySelector('.chat-pane')
      if (pane) pane.appendChild(btn)
    }
    btn.classList.add('open')
    if (this._newMsgTimer) clearTimeout(this._newMsgTimer)
    this._newMsgTimer = setTimeout(function () { if (btn) btn.classList.remove('open') }, 5000)
  },

  _scrollToBottom(behavior) {
    if (this._scrollRaf) cancelAnimationFrame(this._scrollRaf)
    this._scrollRaf = requestAnimationFrame(function () {
      const body = document.getElementById('chatBody')
      if (body) body.scrollTo({ top: body.scrollHeight, behavior: behavior })
      ChatController._scrollRaf = null
    })
  },
}

export { ChatController, ChatStore }
