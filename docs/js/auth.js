import { sb } from './config.min.js?v=32'
import { $, $$, esc, toast, emptyState, formatCountdown, colorFor, initials } from './utils.min.js?v=32'
import { App, validateForm, applyFieldErrors, showCustomNotification, showQuestsModal_impl, incrementQuestProgress } from './api.min.js?v=32'

const ONBOARDING_STEPS = [
  {icon:'рџљЂ',title:'Р”РѕР±СЂРѕ РїРѕР¶Р°Р»РѕРІР°С‚СЊ РІ ShiLOT!',body:'Р­С‚Рѕ С„СЂРёР»Р°РЅСЃ-Р±РёСЂР¶Р°, РіРґРµ Р·Р°РєР°Р·С‡РёРєРё РЅР°С…РѕРґСЏС‚ РёСЃРїРѕР»РЅРёС‚РµР»РµР№, Р° С„СЂРёР»Р°РЅСЃРµСЂС‹ вЂ” Р·Р°РєР°Р·С‹. РџСЂРѕРІРµРґС‘Рј РєРѕСЂРѕС‚РєСѓСЋ СЌРєСЃРєСѓСЂСЃРёСЋ.'},
  {icon:'рџ‘¤',title:'Р—Р°РїРѕР»РЅРёС‚Рµ РїСЂРѕС„РёР»СЊ',body:'Р”РѕР±Р°РІСЊС‚Рµ Р°РІР°С‚Р°СЂ, РѕРїРёСЃР°РЅРёРµ Рё СЃРїРµС†РёР°Р»РёР·Р°С†РёСЋ. РҐРѕСЂРѕС€РёР№ РїСЂРѕС„РёР»СЊ РїСЂРёРІР»РµРєР°РµС‚ Р±РѕР»СЊС€Рµ Р·Р°РєР°Р·С‡РёРєРѕРІ.'},
  {icon:'рџ“‹',title:'Р—Р°РґР°РЅРёСЏ Рё СѓСЃР»СѓРіРё',body:'Р—Р°РєР°Р·С‡РёРєРё СЃРѕР·РґР°СЋС‚ Р·Р°РґР°РЅРёСЏ, С„СЂРёР»Р°РЅСЃРµСЂС‹ РЅР° РЅРёС… РѕС‚РєР»РёРєР°СЋС‚СЃСЏ. РўР°РєР¶Рµ РјРѕР¶РЅРѕ РїСЂРѕРґР°РІР°С‚СЊ РіРѕС‚РѕРІС‹Рµ СѓСЃР»СѓРіРё СЃ С„РёРєСЃРёСЂРѕРІР°РЅРЅРѕР№ С†РµРЅРѕР№.'},
  {icon:'рџ’¬',title:'Р§Р°С‚ Рё Safe Deal',body:'РћР±СЃСѓР¶РґР°Р№С‚Рµ РґРµС‚Р°Р»Рё РІ С‡Р°С‚Рµ. РћРїР»Р°С‡РёРІР°Р№С‚Рµ С‡РµСЂРµР· Safe Deal вЂ” РґРµРЅСЊРіРё РІ СЌСЃРєСЂРѕСѓ РґРѕ Р·Р°РІРµСЂС€РµРЅРёСЏ Р·Р°РєР°Р·Р°.'},
  {icon:'рџЋЇ',title:'Р•Р¶РµРґРЅРµРІРЅС‹Рµ РєРІРµСЃС‚С‹',body:'Р’С‹РїРѕР»РЅСЏР№С‚Рµ РєРІРµСЃС‚С‹ (actions) РєР°Р¶РґС‹Р№ РґРµРЅСЊ Рё Р·Р°СЂР°Р±Р°С‚С‹РІР°Р№С‚Рµ Р±РѕРЅСѓСЃРЅС‹Рµ РєРѕРЅРЅРµРєС‚С‹ РґР»СЏ РѕС‚РєР»РёРєРѕРІ.'},
]
export function showLogin(){
  window._openModal(`
    <button class="close" data-close>&times;</button>
    <h2>Р’С…РѕРґ РІ ShiLOT</h2>
    <p class="sub">РСЃРїРѕР»СЊР·СѓР№С‚Рµ demo@mail.ru / 123456 РґР»СЏ РІС…РѕРґР° РІ РґРµРјРѕ-Р°РєРєР°СѓРЅС‚.</p>
    <form id="loginForm" onsubmit="event.preventDefault(); return false;">
      <div class="form-row">
        <label>Email</label>
        <input class="input" type="email" name="email" required placeholder="you@mail.ru" value="demo@mail.ru">
        <div class="err" data-err="email"></div>
      </div>
      <div class="form-row">
        <label>РџР°СЂРѕР»СЊ</label>
        <input class="input" type="password" name="password" required minlength="6" placeholder="вЂўвЂўвЂўвЂўвЂўвЂў" value="123456">
        <div class="err" data-err="password"></div>
      </div>
      <button class="btn-primary btn-block btn-lg" type="submit">Р’РѕР№С‚Рё</button>
      <div style="text-align:center;margin-top:10px">
        <a id="forgotPwdLink" style="font-size:13px;color:var(--green);cursor:pointer">Р—Р°Р±С‹Р»Рё РїР°СЂРѕР»СЊ?</a>
      </div>
    </form>
    <div class="auth-divider">РёР»Рё</div>
    <button class="btn-google" id="googleLoginBtn">
      <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20H42V20H24v8h11.3c-1.1 3.4-4 5.8-7.6 6.6l.1.1 6.2 4.8.4.2C39.2 36.4 44 30.8 44 24c0-1.4-.1-2.8-.4-4z"/><path fill="#FF3D00" d="M10.5 28.2 10.4 28.2l-6.2-4.8-.2-.2C3.1 25.3 3 26.7 3 28c0 5.2 2.1 10 5.6 13.4l.1-.1 6.2-4.8.1-.1C13.1 34.2 11.5 31.3 10.5 28.2z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.8 13.5-4.8l-6.2-4.8c-1.8 1.2-4.1 2-6.7 2-3.1 0-5.9-1.2-8-3.2l-.1.1-6.2 4.8-.1.1C11.9 40.4 17.6 44 24 44z"/><path fill="#1976D2" d="M24 12c3.1 0 5.9 1.2 8 3.2l.1-.1 5.5-5.5.1-.1C33.8 6.4 29.1 4 24 4 17.6 4 11.9 7.6 8.9 12.6l.1.1 6.2 4.8.1-.1C14.8 16.3 16.3 13.3 19 11.7 20.5 10.7 22.2 12 24 12z"/></svg>
      <span>Р’РѕР№С‚Рё С‡РµСЂРµР· Google</span>
    </button>
    <div class="switch-link">РќРµС‚ Р°РєРєР°СѓРЅС‚Р°? <a data-switch="register">Р—Р°СЂРµРіРёСЃС‚СЂРёСЂРѕРІР°С‚СЊСЃСЏ</a></div>
  `);
  bindAuthCommon();
  $('#googleLoginBtn').onclick = async () => {
    try {
      const r = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${window.location.pathname}` }
      });
      if (r && r.error) toast(r.error.message || 'РћС€РёР±РєР° РІС…РѕРґР° С‡РµСЂРµР· Google', 'error');
    } catch (err) {
      console.error('Google OAuth error:', err);
      toast('РћС€РёР±РєР° РІС…РѕРґР° С‡РµСЂРµР· Google: ' + (err.message || 'РїРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·'), 'error');
    }
  };
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = fd.get('email').toString();
    const password = fd.get('password').toString();
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (!email) return setErr(e.target,'email','Р’РІРµРґРёС‚Рµ email');
    if (password.length < 6) return setErr(e.target,'password','РњРёРЅРёРјСѓРј 6 СЃРёРјРІРѕР»РѕРІ');
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Р’С…РѕРґРёРјвЂ¦';
    try {
      const r = await App.login(email, password);
      if (!r.ok){
        setErr(e.target,'password', r.err || 'РћС€РёР±РєР° РІС…РѕРґР°');
        return;
      }
      window._closeModal();
      toast('Р”РѕР±СЂРѕ РїРѕР¶Р°Р»РѕРІР°С‚СЊ, ' + (r.user?.name || '') + '!', 'success');
      window.renderTopActions();
      window.render();
    } catch (err) {
      setErr(e.target, 'password', (err && err.message) || 'РќРµ СѓРґР°Р»РѕСЃСЊ РІРѕР№С‚Рё. РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.');
    } finally {
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = oldText; }
    }
  });
  const forgotLink = document.getElementById('forgotPwdLink');
  if (forgotLink) forgotLink.onclick = () => { window._closeModal(); setTimeout(showForgotPassword, 100); };
}

export function showForgotPassword(){
  window._openModal(`
    <button class="close" data-close>&times;</button>
    <h2>Р’РѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёРµ РїР°СЂРѕР»СЏ</h2>
    <p class="sub">РњС‹ РѕС‚РїСЂР°РІРёРј СЃСЃС‹Р»РєСѓ РґР»СЏ СЃР±СЂРѕСЃР° РїР°СЂРѕР»СЏ РЅР° РІР°С€ email.</p>
    <form id="resetPwdForm" onsubmit="event.preventDefault(); return false;">
      <div class="form-row">
        <label>Email</label>
        <input class="input" type="email" name="email" required placeholder="you@mail.ru">
        <div class="err" data-err="email"></div>
      </div>
      <button class="btn-primary btn-block btn-lg" type="submit">РћС‚РїСЂР°РІРёС‚СЊ</button>
    </form>
    <div class="switch-link"><a data-switch="login">Р’РµСЂРЅСѓС‚СЊСЃСЏ РєРѕ РІС…РѕРґСѓ</a></div>
  `);
  bindAuthCommon();
  $('#resetPwdForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = new FormData(e.target).get('email').toString();
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (!email) return setErr(e.target,'email','Р’РІРµРґРёС‚Рµ email');
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'РћС‚РїСЂР°РІР»СЏРµРјвЂ¦';
    try {
      await App.resetPassword(email);
      window._closeModal();
      toast('РЎСЃС‹Р»РєР° РґР»СЏ СЃР±СЂРѕСЃР° РѕС‚РїСЂР°РІР»РµРЅР° РЅР° РїРѕС‡С‚Сѓ','success');
    } catch(err){
      setErr(e.target,'email', (err && err.message) || 'РћС€РёР±РєР° РѕС‚РїСЂР°РІРєРё');
    } finally {
      if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = oldText; }
    }
  });
}

export function showSetNewPassword(){
  window._openModal(`
    <button class="close" data-close>&times;</button>
    <h2>РќРѕРІС‹Р№ РїР°СЂРѕР»СЊ</h2>
    <p class="sub">РџСЂРёРґСѓРјР°Р№С‚Рµ РЅРѕРІС‹Р№ РїР°СЂРѕР»СЊ РґР»СЏ РІС…РѕРґР°.</p>
    <form id="newPwdForm" onsubmit="event.preventDefault(); return false;">
      <div class="form-row">
        <label>РќРѕРІС‹Р№ РїР°СЂРѕР»СЊ</label>
        <input class="input" type="password" name="password" required minlength="6" placeholder="РЅРµ РјРµРЅРµРµ 6 СЃРёРјРІРѕР»РѕРІ" autocomplete="new-password">
        <div class="err" data-err="password"></div>
      </div>
      <button class="btn-primary btn-block btn-lg" type="submit">РЎРѕС…СЂР°РЅРёС‚СЊ</button>
    </form>
  `);
  $('#newPwdForm').addEventListener('submit', async e => {
    e.preventDefault();
    const password = new FormData(e.target).get('password').toString();
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (password.length < 6) return setErr(e.target,'password','РњРёРЅРёРјСѓРј 6 СЃРёРјРІРѕР»РѕРІ');
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'РЎРѕС…СЂР°РЅСЏРµРјвЂ¦';
    try {
      await App.updatePassword(password);
      window._closeModal();
      toast('РџР°СЂРѕР»СЊ РѕР±РЅРѕРІР»С‘РЅ. РўРµРїРµСЂСЊ РІРѕР№РґРёС‚Рµ СЃ РЅРѕРІС‹Рј РїР°СЂРѕР»РµРј.','success');
      setTimeout(showLogin, 300);
    } catch(err){
      setErr(e.target,'password', (err && err.message) || 'РћС€РёР±РєР°');
    } finally {
      if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = oldText; }
    }
  });
}

export function showRegister(){
  window._openModal(`
    <button class="close" data-close>&times;</button>
    <h2>Р РµРіРёСЃС‚СЂР°С†РёСЏ</h2>
    <p class="sub">РЎРѕР·РґР°Р№С‚Рµ Р°РєРєР°СѓРЅС‚ Р·Р° 30 СЃРµРєСѓРЅРґ. РќРёРєР°РєРѕРіРѕ SMS Рё РїРѕС‡С‚С‹.</p>
    <form id="regForm" onsubmit="event.preventDefault(); return false;">
      <div class="form-row">
        <label>РРјСЏ</label>
        <input class="input" name="name" required minlength="2" placeholder="РќР°РїСЂРёРјРµСЂ, РђР»РµРєСЃРµР№ РРІР°РЅРѕРІ">
        <div class="err" data-err="name"></div>
      </div>
      <div class="form-row">
        <label>Email</label>
        <input class="input" type="email" name="email" required placeholder="you@mail.ru">
        <div class="err" data-err="email"></div>
      </div>
      <div class="form-row">
        <label>РџР°СЂРѕР»СЊ</label>
        <input class="input" type="password" name="password" required minlength="6" placeholder="РЅРµ РјРµРЅРµРµ 6 СЃРёРјРІРѕР»РѕРІ">
        <div class="err" data-err="password"></div>
      </div>
      <div class="form-row">
        <label>РЇ С…РѕС‡Сѓ...</label>
        <div class="chips" data-role-picker>
          <span class="chip active" data-role="freelancer">Р’С‹РїРѕР»РЅСЏС‚СЊ Р·Р°РєР°Р·С‹ (Р¤СЂРёР»Р°РЅСЃРµСЂ)</span>
          <span class="chip" data-role="client">Р Р°Р·РјРµС‰Р°С‚СЊ Р·Р°РєР°Р·С‹ (Р—Р°РєР°Р·С‡РёРє)</span>
        </div>
        <input type="hidden" name="role" value="freelancer">
      </div>
      <button class="btn-primary btn-block btn-lg" type="submit">РЎРѕР·РґР°С‚СЊ Р°РєРєР°СѓРЅС‚</button>
    </form>
    <div class="auth-divider">РёР»Рё</div>
    <button class="btn-google" id="googleRegisterBtn">
      <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20H42V20H24v8h11.3c-1.1 3.4-4 5.8-7.6 6.6l.1.1 6.2 4.8.4.2C39.2 36.4 44 30.8 44 24c0-1.4-.1-2.8-.4-4z"/><path fill="#FF3D00" d="M10.5 28.2 10.4 28.2l-6.2-4.8-.2-.2C3.1 25.3 3 26.7 3 28c0 5.2 2.1 10 5.6 13.4l.1-.1 6.2-4.8.1-.1C13.1 34.2 11.5 31.3 10.5 28.2z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.8 13.5-4.8l-6.2-4.8c-1.8 1.2-4.1 2-6.7 2-3.1 0-5.9-1.2-8-3.2l-.1.1-6.2 4.8-.1.1C11.9 40.4 17.6 44 24 44z"/><path fill="#1976D2" d="M24 12c3.1 0 5.9 1.2 8 3.2l.1-.1 5.5-5.5.1-.1C33.8 6.4 29.1 4 24 4 17.6 4 11.9 7.6 8.9 12.6l.1.1 6.2 4.8.1-.1C14.8 16.3 16.3 13.3 19 11.7 20.5 10.7 22.2 12 24 12z"/></svg>
      <span>Р’РѕР№С‚Рё С‡РµСЂРµР· Google</span>
    </button>
    <div class="switch-link">РЈР¶Рµ РµСЃС‚СЊ Р°РєРєР°СѓРЅС‚? <a data-switch="login">Р’РѕР№С‚Рё</a></div>
  `);
  bindAuthCommon();
  $('#googleRegisterBtn').onclick = async () => {
    try {
      const r = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${window.location.pathname}` }
      });
      if (r && r.error) toast(r.error.message || 'РћС€РёР±РєР° РІС…РѕРґР° С‡РµСЂРµР· Google', 'error');
    } catch (err) {
      console.error('Google OAuth error:', err);
      toast('РћС€РёР±РєР° РІС…РѕРґР° С‡РµСЂРµР· Google: ' + (err.message || 'РїРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·'), 'error');
    }
  };
  const picker = $('[data-role-picker]');
  picker.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    $$('.chip', picker).forEach(x => x.classList.remove('active'));
    c.classList.add('active');
    $('input[name=role]').value = c.dataset.role;
  });
  $('#regForm').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      name: fd.get('name').toString().trim(),
      email: fd.get('email').toString().trim(),
      password: fd.get('password').toString(),
      role: fd.get('role').toString(),
    };
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    const errs = validateForm({
      name: { required:true, label:'РРјСЏ', minLen:2 },
      email: { required:true, label:'Email', fieldType:'email' },
      password: { required:true, label:'РџР°СЂРѕР»СЊ', minLen:6 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'РЎРѕР·РґР°С‘РјвЂ¦';
    let r;
    try {
      r = await App.register(data);
    } catch (err) {
      setErr(e.target, 'email', (err && err.message) || 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ Р°РєРєР°СѓРЅС‚. РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.');
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = oldText; }
      return;
    } finally {
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = oldText; }
    }
    if (!r || !r.ok){
      setErr(e.target, 'email', (r && r.err) || 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ Р°РєРєР°СѓРЅС‚.');
      return;
    }
    window._closeModal();
    toast('РђРєРєР°СѓРЅС‚ СЃРѕР·РґР°РЅ. Р”РѕР±СЂРѕ РїРѕР¶Р°Р»РѕРІР°С‚СЊ!', 'success');
    try {
      window.location.replace((location.pathname || '/') + '#cabinet');
      setTimeout(() => { try { window.location.reload(); } catch(_){} }, 60);
    } catch(_){
      window.renderTopActions(); window.render();
    }
  });
}

export function showRolePrompt(){
  const u = App.me();
  if (!u) return;
  window._openModal(`
    <button class="close" data-close>&times;</button>
    <h2>РљС‚Рѕ РІС‹?</h2>
    <p class="sub">Р’С‹Р±РµСЂРёС‚Рµ, РєР°Рє РІС‹ С…РѕС‚РёС‚Рµ РёСЃРїРѕР»СЊР·РѕРІР°С‚СЊ ShiLOT:</p>
    <div style="display:flex;flex-direction:column;gap:12px;margin:16px 0">
      <button class="role-option" data-role="freelancer" style="display:flex;align-items:center;gap:14px;padding:16px;border:2px solid var(--line);border-radius:12px;background:var(--t-surface,#fff);cursor:pointer;transition:.15s;text-align:left;width:100%;font-family:'Inter',system-ui,sans-serif">
        <span style="font-size:28px">рџ’ј</span>
        <div><div style="font-weight:700;font-size:16px;color:var(--t-text,#111)">Р¤СЂРёР»Р°РЅСЃРµСЂ</div><div style="font-size:13px;color:var(--t-muted,var(--gray));margin-top:2px">Р’С‹РїРѕР»РЅСЏС‚СЊ Р·Р°РєР°Р·С‹, РїСЂРѕРґР°РІР°С‚СЊ СѓСЃР»СѓРіРё, Р·Р°СЂР°Р±Р°С‚С‹РІР°С‚СЊ</div></div>
      </button>
      <button class="role-option" data-role="client" style="display:flex;align-items:center;gap:14px;padding:16px;border:2px solid var(--line);border-radius:12px;background:var(--t-surface,#fff);cursor:pointer;transition:.15s;text-align:left;width:100%;font-family:'Inter',system-ui,sans-serif">
        <span style="font-size:28px">рџ“‹</span>
        <div><div style="font-weight:700;font-size:16px;color:var(--t-text,#111)">Р—Р°РєР°Р·С‡РёРє</div><div style="font-size:13px;color:var(--t-muted,var(--gray));margin-top:2px">Р Р°Р·РјРµС‰Р°С‚СЊ Р·Р°РґР°РЅРёСЏ, РЅР°РЅРёРјР°С‚СЊ С„СЂРёР»Р°РЅСЃРµСЂРѕРІ</div></div>
      </button>
    </div>
  `);
  bindAuthCommon();
  const modalBody = $('#modalRoot .modal');
  if (modalBody) {
    const skip = document.createElement('div');
    skip.style.cssText = 'text-align:center;margin-top:12px';
    skip.innerHTML = '<button class="btn-ghost btn-sm" id="skipRolePrompt" style="font-size:12px">РџСЂРѕРїСѓСЃС‚РёС‚СЊ</button>';
    modalBody.appendChild(skip);
    skip.querySelector('#skipRolePrompt').addEventListener('click', () => { window._closeModal(); localStorage.setItem('role_prompt_done', '1'); setTimeout(showOnboarding, 400); });
  }
  $('#modalRoot').addEventListener('click', async e => {
    const opt = e.target.closest('.role-option');
    if (!opt) return;
    const role = opt.dataset.role;
    try {
      await sb.from('profiles').update({ role }).eq('id', u.id);
      if (role === 'freelancer'){
        await sb.from('profiles').update({ bio: 'РџСЂРёРІРµС‚! РЇ С„СЂРёР»Р°РЅСЃРµСЂ РЅР° ShiLOT.', specialization: 'Р”РёР·Р°Р№РЅ' }).eq('id', u.id);
      }
      u.role = role;
      localStorage.setItem('role_prompt_done', '1');
      if (role === 'client') u.bio = u.bio || ' ';
      window._closeModal();
      toast('Р РѕР»СЊ РІС‹Р±СЂР°РЅР°! РўРµРїРµСЂСЊ РјРѕР¶РµС‚Рµ РЅР°С‡Р°С‚СЊ СЂР°Р±РѕС‚Сѓ.','success');
      window.render();
      setTimeout(showOnboarding, 600);
    } catch(err){
      toast('РћС€РёР±РєР°: ' + (err.message || 'РЅРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ СЂРѕР»СЊ'),'error');
    }
  }, { once: true });
}

export function showOnboarding(){
  if (localStorage.getItem('onboarding_done')) return;
  let step = 0;
  function renderStep(){
    const s = ONBOARDING_STEPS[step];
    const overlay = document.createElement('div');
    overlay.className = 'onboarding-overlay';
    overlay.innerHTML = `
      <div class="onboarding-card">
        <div class="icon">${s.icon}</div>
        <h2>${s.title}</h2>
        <p>${s.body}</p>
        <div class="step-dots">${ONBOARDING_STEPS.map((_,i) => `<span class="step-dot${i===step?' active':''}"></span>`).join('')}</div>
        <div class="row" style="justify-content:center;gap:10px">
          ${step > 0 ? '<button class="btn-outline btn-sm" id="obPrev">в†ђ РќР°Р·Р°Рґ</button>' : ''}
          ${step < ONBOARDING_STEPS.length-1
            ? '<button class="btn-primary btn-sm" id="obNext">Р”Р°Р»РµРµ в†’</button>'
            : '<button class="btn-primary btn-sm" id="obDone">Р“РѕС‚РѕРІРѕ!</button>'}
        </div>
        <button class="btn-ghost btn-sm" id="obSkip" style="margin-top:8px;font-size:12px">РџСЂРѕРїСѓСЃС‚РёС‚СЊ</button>
      </div>`;
    document.body.appendChild(overlay);
    const card = overlay.querySelector('.onboarding-card');
    if (card) window._trapFocus(card);
    setTimeout(() => card?.querySelector('button')?.focus(), 50);
    overlay.querySelector('#obNext')?.addEventListener('click', () => { overlay.remove(); step++; renderStep(); });
    overlay.querySelector('#obPrev')?.addEventListener('click', () => { overlay.remove(); step--; renderStep(); });
    overlay.querySelector('#obDone')?.addEventListener('click', () => { overlay.remove(); localStorage.setItem('onboarding_done','1'); });
    overlay.querySelector('#obSkip')?.addEventListener('click', () => { overlay.remove(); localStorage.setItem('onboarding_done','1'); });
  }
  renderStep();
}

export async function subscribePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.warn('Push-СѓРІРµРґРѕРјР»РµРЅРёСЏ РЅРµ РїРѕРґРґРµСЂР¶РёРІР°СЋС‚СЃСЏ Р±СЂР°СѓР·РµСЂРѕРј');
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const existingSub = await registration.pushManager.getSubscription();
    if (existingSub) return existingSub;

    const publicVapidKey = 'BIQR9UmuEqYHI_th5IMGQhyQfCPtgznOg2OLeM5aJPvFIMHGrx5hVlcmA_zn_kDqZ_bGV8rGvFFtpQfRGDb0eCk';

    const padding = '='.repeat((4 - publicVapidKey.length % 4) % 4);
    const base64 = (publicVapidKey + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: outputArray
    });

    localStorage.setItem('push_sub', JSON.stringify(subscription));
    console.log('РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ СѓСЃРїРµС€РЅРѕ РїРѕРґРїРёСЃР°РЅ РЅР° Push:', subscription);

    if (window.App && window.App.me && window.App.me()) {
      const userId = window.App.me().id;
      await window.sb.from('profiles').update({ push_subscription: subscription }).eq('id', userId);
    }

    return true;
  } catch (error) {
    console.error('РћС€РёР±РєР° РїРѕРґРїРёСЃРєРё РЅР° Push:', error);
    return false;
  }
}

export async function unsubscribePush(){
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    localStorage.removeItem('push_sub');
  } catch(_){}
}

export function bindAuthCommon(){
  const root = $('#modalRoot');
  root.querySelector('[data-close]')?.addEventListener('click', window._closeModal);
  root.querySelectorAll('[data-switch]').forEach(a => a.addEventListener('click', () => {
    window._closeModal();
    a.dataset.switch === 'register' ? showRegister() : showLogin();
  }));
}

export function setErr(form, field, msg){
  const inp = form.querySelector(`[name="${field}"]`);
  const er  = form.querySelector(`[data-err="${field}"]`);
  if (inp) inp.classList.add('error');
  if (er) er.textContent = msg;
}

export function clearErrors(form){
  form.querySelectorAll('.input').forEach(i => i.classList.remove('error'));
  form.querySelectorAll('.err').forEach(e => e.textContent = '');
}

export function requireAuth(action='Р­С‚Рѕ РґРµР№СЃС‚РІРёРµ С‚СЂРµР±СѓРµС‚ РІС…РѕРґР° РІ Р°РєРєР°СѓРЅС‚'){
  if (!App.me()){ toast(action,'error'); showLogin(); return false; }
  return true;
}

export function loginPrompt(){
  return `<div class="container">${emptyState('Р’РѕР№РґРёС‚Рµ РІ Р°РєРєР°СѓРЅС‚','<button class="btn-primary" id="reqLogin">Р’РѕР№С‚Рё</button>')}</div>`;
}

window.subscribePush = subscribePush;
window.unsubscribePush = unsubscribePush;
