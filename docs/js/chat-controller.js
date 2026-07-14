import { App, toggleVoiceRecord, compressAndConvertImage, incrementQuestProgress } from './api.js'
import { fmtDate, toast, esc } from './utils.js'
import { renderChatMessages, renderChatMessagesBody } from './ui.js'

const ChatStore = {
  chatId: null,
  pendingSend: false,
  pendingFile: null,
  hasMore: false,
  loadingMore: false,
  _cursor: null,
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
    ChatStore.pendingSend = false
    ChatStore._lastMsgCount = 0
    ChatStore.hasMore = false
    ChatStore.loadingMore = false
    ChatStore._cursor = null

    if (window.App && window.App.rt) window.App.rt.mountChat(chatId)
    this._ac = new AbortController()
    const signal = this._ac.signal

    window.ChatController = ChatController

    App.state.unread = 0; window.updateMessageBadge()
    const unreadDots = document.querySelectorAll('.unread-badge, .notif-dot')
    unreadDots.forEach(function (n) { n.style.display = 'none' })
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
  },

  _bindForm(signal) {
    const form = document.getElementById('chatForm')
    if (!form) return
    form.addEventListener('submit', function (e) {
      if (e) { e.preventDefault(); e.stopPropagation() }
      try { ChatController._onSubmit(e) } catch (err) { console.error('chat submit error:', err) }
      return false
    }, { signal })

    // Дублирующий click на #sendBtn — на случай, если браузер по какой-то
    // причине не сгенерирует submit (например, если ID кнопки сменился на
    // type="button" в результате очередной регрессии).
    const sendBtn = document.getElementById('sendBtn')
    if (sendBtn) {
      sendBtn.addEventListener('click', function (e) {
        // Если кнопка type=submit — submit-event уже отработает; ничего не делаем,
        // чтобы не отправить дважды.
        if (sendBtn.type === 'submit') return
        if (e) { e.preventDefault(); e.stopPropagation() }
        try { ChatController._onSubmit(e) } catch (err) { console.error('chat send-click error:', err) }
      }, { signal })
    }

    // Enter в поле ввода — принудительно триггерим submit (страховка от
    // случаев, когда браузер не отправляет форму сам).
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
    const row = form.querySelector('.chat-form')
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
      if (dragCounter <= 0) row.classList.remove('drag-over')
    }, { signal })
    row.addEventListener('drop', function (e) {
      e.preventDefault(); e.stopPropagation(); row.classList.remove('drag-over')
      const file = e.dataTransfer?.files?.[0]
      if (file) ChatController._handleFile(file)
    }, { signal })
  },

  _onDocChatClick(e) {
    const item = e.target.closest('.chat-item')
    if (!item || !item.dataset.chat) return
    const desiredSearch = '?chat=' + item.dataset.chat
    if (location.search !== desiredSearch) {
      window.navigate('/messages?chat=' + item.dataset.chat)
    }
  },
  _onItemClick(el) {
    if (!el || !el.dataset.chat) return
    const desiredSearch = '?chat=' + el.dataset.chat
    if (location.search !== desiredSearch) {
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
    // Делегируем клик на уровень document — так обработчик не потеряется,
    // если .chat-items пересоздастся при перерендере (полный re-render в app.js).
    // При unmount() AbortController.abort() автоматически снимет listener.
    document.addEventListener('click', function (e) {
      const item = e.target.closest('.chat-item')
      if (!item || !item.dataset.chat) return
      const target = String(item.dataset.chat)
      if (target === String(ChatStore.chatId)) return
      e.preventDefault(); e.stopPropagation()
      if (typeof window.navigate === 'function') window.navigate('/messages?chat=' + target)
    }, { signal, capture: true })
  },

  _bindBack(signal) {
    const btn = document.getElementById('chatBackBtn')
    if (btn) {
      btn.addEventListener('click', function () {
        try {
          const input = document.getElementById('chatText')
          if (input && input.value) sessionStorage.setItem('draft:' + ChatStore.chatId, input.value)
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
            if (!App.state.messages.find(function (x) { return x.id === m.id })) App.state.messages.push(m)
          }
          App.state.messages.sort(function (a, b) { return a.createdAt - b.createdAt || 0 })
          var firstMsg = document.querySelector('.msg-wrapper[data-id="' + firstNewId + '"]')
          ChatController._prependMessages(res.data)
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
      el.style.cssText = 'text-align:center;padding:12px;color:var(--t-muted,#6B7280);font-size:13px'
      el.textContent = '\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430...'
      var body = document.getElementById('chatBody')
      if (body) body.insertAdjacentElement('afterbegin', el)
    }
    el.style.display = 'block'
  },

  _hideLoadingOlder() {
    var el = document.getElementById('chatLoadingOlder')
    if (el) el.style.display = 'none'
  },

  _showActionMenu(msgId) {
    var menu = document.getElementById('chatActionMenu')
    if (menu) menu.remove()
    menu = document.createElement('div')
    menu.id = 'chatActionMenu'
    menu.className = 'chat-action-menu'
    menu.innerHTML = '<div class="chat-action-menu-item" data-action="edit"><span>\u270F</span> \u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C</div><div class="chat-action-menu-item" data-action="delete"><span>\u2716</span> \u0423\u0434\u0430\u043B\u0438\u0442\u044C</div>'
    var bubble = document.querySelector('.bubble.out[data-id="' + msgId + '"]') || document.querySelector('.msg-wrapper[data-id="' + msgId + '"]')
    if (!bubble) return
    var rect = bubble.getBoundingClientRect()
    var top = rect.top + window.scrollY
    var right = document.body.clientWidth - rect.right + 40
    if (top + menu.offsetHeight + 8 > window.innerHeight + window.scrollY) {
      top = rect.bottom + window.scrollY - menu.offsetHeight - 8
    }
    menu.style.top = Math.max(4, top) + 'px'
    menu.style.right = Math.max(4, right) + 'px'
    menu.addEventListener('click', function (e) {
      var item = e.target.closest('.chat-action-menu-item')
      if (!item) return
      var action = item.dataset.action
      menu.remove()
      if (action === 'edit') ChatController._startEdit(msgId)
      else if (action === 'delete') ChatController._confirmDeleteMessage(msgId)
    })
    document.body.appendChild(menu)
    var closer = function (e2) {
      if (e2.type === 'keydown' && e2.key !== 'Escape') return
      if (!menu.contains(e2.target)) { menu.remove(); document.removeEventListener('keydown', closer); document.removeEventListener('click', closer) }
    }
    setTimeout(function () { document.addEventListener('click', closer); document.addEventListener('keydown', closer) }, 10)
  },

  _startEdit(msgId) {
    var bubble = document.querySelector('.bubble.out[data-id="' + msgId + '"]')
    if (!bubble) return
    var msg = App.state.messages.find(function (m) { return m.id === msgId })
    if (!msg) return
    ChatStore._editingId = msgId
    var textEl = bubble.querySelector('.msg-text')
    if (!textEl) return
    var origText = textEl.textContent
    textEl.innerHTML = '<textarea class="input edit-msg-input" id="editMsgInput" style="width:100%;min-height:40px;resize:none">' + esc(origText) + '</textarea><div style="display:flex;gap:8px;margin-top:6px"><button class="btn-primary btn-sm" id="editMsgSave">\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C</button><button class="btn-ghost btn-sm" id="editMsgCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button></div>'
    document.getElementById('editMsgSave').addEventListener('click', function () { ChatController._saveEdit(msgId) })
    document.getElementById('editMsgCancel').addEventListener('click', function () { ChatController._cancelEdit(msgId) })
    var inp = document.getElementById('editMsgInput')
    if (inp) { inp.focus(); inp.selectionStart = inp.value.length }
  },

  _saveEdit(msgId) {
    var inp = document.getElementById('editMsgInput')
    if (!inp) return
    var newText = inp.value.trim()
    if (!newText) return
    App.editMessage(msgId, newText)
    ChatController._cancelEdit(msgId)
  },

  _cancelEdit(msgId) {
    ChatStore._editingId = null
    ChatController.updateMessages()
  },

  _confirmDeleteMessage(msgId) {
    var msg = App.state.messages.find(function (m) { return m.id === msgId })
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
    var overlay = document.getElementById('chatConfirmModal')
    if (overlay) overlay.remove()
    overlay = document.createElement('div')
    overlay.id = 'chatConfirmModal'
    overlay.className = 'modal-bg open'
    overlay.innerHTML = '<div class="modal-wrap"><div class="modal" style="max-width:380px"><div class="modal-header"><span class="close" data-close>&times;</span><h2>' + esc(opts.title || '\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435') + '</h2></div><div class="modal-body"><p style="color:var(--t-muted,#6B7280);font-size:14px;margin-bottom:20px">' + esc(opts.text || '') + '</p><div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn-ghost" data-close>' + esc(opts.cancelText || '\u041E\u0442\u043C\u0435\u043D\u0430') + '</button><button class="' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" id="chatConfirmBtn">' + esc(opts.confirmText || '\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C') + '</button></div></div></div></div>'
    var root = document.getElementById('modalRoot')
    if (!root) { root = document.createElement('div'); root.id = 'modalRoot'; document.body.appendChild(root) }
    root.appendChild(overlay)
    overlay.querySelector('[data-close]').addEventListener('click', function () { overlay.remove() })
    overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.remove() })
    document.getElementById('chatConfirmBtn').addEventListener('click', function () { overlay.remove(); if (opts.onConfirm) opts.onConfirm() })
  },

  _showDeleteChatModal() {
    var other = ChatController._getOther()
    var otherName = other ? other.name : '\u0441\u043E\u0431\u0435\u0441\u0435\u0434\u043D\u0438\u043A\u0430'
    var overlay = document.createElement('div')
    overlay.className = 'modal-bg open'
    overlay.innerHTML = '<div class="modal-wrap"><div class="modal" style="max-width:400px"><div class="modal-header"><span class="close" data-close>&times;</span><h2>\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0447\u0430\u0442</h2></div><div class="modal-body"><p style="color:var(--t-muted,#6B7280);font-size:14px;margin-bottom:16px">\u042D\u0442\u043E \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043D\u0435\u043E\u0431\u0440\u0430\u0442\u0438\u043C\u043E. \u0412\u0441\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u043A\u0438 \u0431\u0443\u0434\u0435\u0442 \u0443\u0434\u0430\u043B\u0435\u043D\u0430.</p><label style="display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer;margin-bottom:16px"><input type="checkbox" id="deleteChatForBoth"> \u0422\u0430\u043A\u0436\u0435 \u0443\u0434\u0430\u043C\u0438\u0442\u044C \u0434\u043B\u044F ' + esc(otherName) + '</label><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn-ghost" data-close>\u041E\u0442\u043C\u0435\u043D\u0430</button><button class="btn-danger" id="deleteChatConfirmBtn">\u0423\u0434\u0430\u043B\u0438\u0442\u044C</button></div></div></div></div>'
    document.getElementById('modalRoot').appendChild(overlay)
    overlay.querySelector('[data-close]').addEventListener('click', function () { overlay.remove() })
    overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.remove() })
    document.getElementById('deleteChatConfirmBtn').addEventListener('click', function () {
      var forBoth = document.getElementById('deleteChatForBoth').checked
      overlay.remove()
      if (forBoth) App.deleteChatForBoth(ChatStore.chatId)
      else App.deleteChatForMe(ChatStore.chatId)
      window.navigate('/messages')
    })
  },

  _getOther() {
    var me = App.me()
    var chat = App.chat(ChatStore.chatId)
    if (!me || !chat) return null
    var otherId = chat.clientId === me.id ? chat.freelancerId : chat.clientId
    return App.user(otherId)
  },

  _bindInputFocus(signal) {
    const input = document.getElementById('chatText')
    if (input) {
      input.addEventListener('focus', function () {
        setTimeout(function () { if (ChatController._shouldAutoScroll()) ChatController._scrollToBottom('auto') }, 300)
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
      if (m.senderId === me?.id) {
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
        ChatController.updateMessages()
      }
    }, { signal })

    window.addEventListener('chat:message-updated', function (e) {
      if (String(e.detail?.chatId) === String(ChatStore.chatId)) ChatController.updateMessages()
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
      el.style.display = 'block'
      clearTimeout(ChatStore._typingTimeout)
      ChatStore._typingTimeout = setTimeout(function () { if (el) el.style.display = 'none' }, 2500)
    }, { signal })
  },

  _onSubmit() {
    if (ChatStore.pendingSend) return
    ChatStore.pendingSend = true

    const sendBtn = document.getElementById('sendBtn')
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '\u23F3' }

    const input = document.getElementById('chatText')
    const text = input ? input.value.trim() : ''
    const file = ChatStore.pendingFile
    const fileInput = document.getElementById('chatFileInput')

    if (!text && !file) { ChatStore.pendingSend = false; if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' } return }
    const me = App.me()
    if (!me) { ChatStore.pendingSend = false; if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' } return }
    if (!ChatStore.chatId) {
      const chats = App.chatsFor(me.id)
      if (chats && chats.length) ChatStore.chatId = chats[0].id
      if (!ChatStore.chatId) { ChatStore.pendingSend = false; if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' } return }
    }

    let sendText = text || ''
    if (file) {
      sendText = text || ''
    }

    var tempId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)
    var tempMsg = { id: tempId, chatId: ChatStore.chatId, senderId: me.id, text: sendText, imageUrl: file ? file.dataUrl : null, fileName: file ? file.name : null, fileType: file ? file.type : null, createdAt: Date.now(), _pending: true }
    App.state.messages.push(tempMsg)
    ChatController.updateMessages()
    ChatController._scrollToBottom('auto')

    App.sendMessage(ChatStore.chatId, me.id, sendText, file ? file.dataUrl : null, file ? file.name : null, file ? file.type : null)
      .then(function (msg) {
        App.state.messages = App.state.messages.filter(function (m) { return m.id !== tempId })
        if (msg === false) return
        if (!msg) {
          toast('\u0421\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u043d\u0435 \u043e\u0442\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u043e (\u043e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430)', 'error')
          return
        }
        ChatController._clearPreview()
        if (input) input.value = ''
        if (fileInput) { fileInput.value = '' }
        ChatStore.pendingFile = null
        incrementQuestProgress('sendChat')
        incrementQuestProgress('writeFirstMsg')
        ChatController.updateMessages()
        if (ChatController._shouldAutoScroll()) ChatController._scrollToBottom('smooth')
        ChatController._updateChatPreview(text || file.name || '')
      })
      .catch(function (err) {
        App.state.messages = App.state.messages.filter(function (m) { return m.id !== tempId })
        ChatController.updateMessages()
        console.error(err)
        toast('\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F', 'error')
      })
      .finally(function () {
        ChatStore.pendingSend = false
        if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '\u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C' }
        requestAnimationFrame(function () {
          var el = document.getElementById('chatText')
          if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(0, 0) }
        })
      })
  },

  _onFileSelect(e) {
    const file = e.target?.files?.[0]
    if (!file) return
    ChatController._handleFile(file)
  },

  async _handleFile(file) {
    if (ChatStore.pendingSend) return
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
    ChatStore.pendingFile = { dataUrl, name: file.name, type: file.type }
    ChatController._showPreview(dataUrl, file)
  },

  _showPreview(dataUrl, file) {
    const preview = document.getElementById('chatPreview')
    if (!preview) return
    preview.style.display = 'flex'
    preview.innerHTML = ''
    var thumb = document.createElement('div')
    thumb.className = 'chat-preview-thumb'
    var isImg = file.type.startsWith('image/')
    if (isImg) {
      thumb.innerHTML = '<img src="' + esc(dataUrl) + '" alt="">'
    } else {
      thumb.innerHTML = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:24px;color:var(--t-muted,#9CA3AF)">\uD83D\uDCCE</div>'
    }
    var clearBtn = document.createElement('button')
    clearBtn.className = 'chat-preview-clear'
    clearBtn.textContent = '\u00D7'
    clearBtn.addEventListener('click', function () { ChatController._clearPreview() })
    thumb.appendChild(clearBtn)
    preview.appendChild(thumb)
    if (!isImg) {
      var nameEl = document.createElement('div')
      nameEl.className = 'chat-preview-name'
      nameEl.textContent = file.name
      preview.appendChild(nameEl)
    }
  },

  _clearPreview() {
    const preview = document.getElementById('chatPreview')
    const fileInput = document.getElementById('chatFileInput')
    if (preview) { preview.style.display = 'none'; preview.innerHTML = '' }
    if (fileInput) fileInput.value = ''
    ChatStore.pendingFile = null
  },

  updateMessages() {
    const body = document.getElementById('chatBody')
    if (!body || !ChatStore.chatId) return
    const msgs = App.messagesIn(ChatStore.chatId)
    const me = App.me()
    if (!me) { body.innerHTML = renderChatMessages(ChatStore.chatId); return }
    const scrollTop = body.scrollTop
    const dist = body.scrollHeight - scrollTop - body.clientHeight
    const wasNearBottom = dist <= 80
    var prevCount = ChatStore._lastMsgCount || 0
    ChatStore._lastMsgCount = msgs.length
    if (prevCount > 0 && msgs.length > prevCount && body.children.length > 0) {
      var newMsgs = msgs.slice(prevCount)
      var html = renderChatMessagesBody(newMsgs, me)
      if (html) body.insertAdjacentHTML('beforeend', html)
    } else {
      body.innerHTML = renderChatMessages(ChatStore.chatId)
    }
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
    let t = rawText
    if (t.startsWith('[VOICE_MSG]:')) t = '\uD83C\uDFA4 \u0413\u043e\u043b\u043e\u0441\u043e\u0432\u043e\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435'
    else if (t.startsWith('[IMAGE_MSG]:')) t = '\uD83D\uDCF7 \u0424\u043e\u0442\u043e\u0433\u0440\u0430\u0444\u0438\u044f'
    prev.textContent = t.length > 50 ? t.slice(0, 50) + '\u2026' : t
  },

  _onBodyScroll() {
    const body = document.getElementById('chatBody')
    if (!body) return
    const btn = document.getElementById('chatNewMsgBtn')
    if (body.scrollHeight - body.scrollTop - body.clientHeight <= 80) {
      if (btn) btn.style.display = 'none'
    }
    // Scroll to top -> load more old messages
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
      btn.id = 'chatNewMsgBtn'
      btn.className = 'chat-new-msg-btn'
      btn.textContent = '\u2193 \u041D\u043E\u0432\u044B\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F'
      btn.onclick = function () { ChatController._scrollToBottom('smooth'); btn.style.display = 'none' }
      const pane = document.querySelector('.chat-pane')
      if (pane) pane.appendChild(btn)
    }
    btn.style.display = 'block'
    if (this._newMsgTimer) clearTimeout(this._newMsgTimer)
    this._newMsgTimer = setTimeout(function () { if (btn) btn.style.display = 'none' }, 5000)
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
