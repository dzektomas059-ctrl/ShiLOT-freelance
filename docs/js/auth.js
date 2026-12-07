import { sb } from './config.min.js?v=38'
import { $, $$, esc, toast, emptyState, formatCountdown, colorFor, initials } from './utils.min.js?v=38'
import { App, validateForm, applyFieldErrors, showCustomNotification, showQuestsModal_impl, incrementQuestProgress } from './api.min.js?v=38'

const ONBOARDING_STEPS = [
  {icon:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',title:'Добро пожаловать в ShiLOT!',body:'Фриланс-экосистема нового поколения: проекты в Таверне, готовые услуги, Safe Deal и чат в реальном времени.'},
  {icon:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',title:'Заполните профиль',body:'Добавьте аватар, описание, специализацию и работы в портфолио — это заметно повышает доверие заказчиков.'},
  {icon:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',title:'Таверна и услуги',body:'Заказчики публикуют задачи в Таверне, фрилансеры откликаются или выставляют готовые услуги по фиксированной цене.'},
  {icon:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',title:'Чат и Safe Deal',body:'Обсуждайте детали в чате. Средства по заказам хранятся на эскроу и переводятся только после приёмки работы.'},
  {icon:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',title:'Ежедневные квесты',body:'Выполняйте ежедневные задания и получайте бонусные коннекты для откликов на лучшие проекты Таверны.'},
]

function authAsideHTML(badgeText, titleText, descText){
  return `
    <div class="auth-aside">
      <div class="auth-brand">
        <img src="./icons/logo.png?v=2" alt="ShiLOT" width="28" height="28">
        <span>ShiLOT</span>
      </div>
      <div class="auth-aside-copy">
        <span class="auth-kicker">${badgeText}</span>
        <h3>${titleText}</h3>
        <p>${descText}</p>
      </div>
      <ul class="auth-perks">
        <li><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg><span>0% комиссии при сделках в Таверне</span></li>
        <li><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg><span>Safe Deal эскроу и защита от споров</span></li>
        <li><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg><span>50 бесплатных коннектов каждый месяц</span></li>
      </ul>
    </div>`;
}

export function showLogin(){
  window._openModal(`
    <button class="close" data-close aria-label="Закрыть">&times;</button>
    <div class="auth-split">
      ${authAsideHTML('Рабочее пространство', 'Возвращайтесь к проектам и сделкам', 'Управляйте заказами, общайтесь в реалтайм-чате и отслеживайте отклики в одном окне.')}
      <div class="auth-main">
        <h2>Вход в ShiLOT</h2>
        <p class="sub">Используйте demo@mail.ru / 123456 для входа в демо-аккаунт.</p>
        <form id="loginForm" onsubmit="event.preventDefault(); return false;">
          <div class="form-row">
            <label>Email</label>
            <input class="input" type="email" name="email" required placeholder="you@mail.ru" value="demo@mail.ru">
            <div class="err" data-err="email"></div>
          </div>
          <div class="form-row">
            <label>Пароль</label>
            <input class="input" type="password" name="password" required minlength="6" placeholder="••••••" value="123456">
            <div class="err" data-err="password"></div>
          </div>
          <button class="btn-primary btn-block btn-lg" type="submit">Войти</button>
          <div style="text-align:center;margin-top:10px">
            <a id="forgotPwdLink" style="font-size:13px;color:var(--green);cursor:pointer">Забыли пароль?</a>
          </div>
        </form>
        <div class="auth-divider">или</div>
        <button class="btn-google" id="googleLoginBtn" type="button">
          <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20H42V20H24v8h11.3c-1.1 3.4-4 5.8-7.6 6.6l.1.1 6.2 4.8.4.2C39.2 36.4 44 30.8 44 24c0-1.4-.1-2.8-.4-4z"/><path fill="#FF3D00" d="M10.5 28.2 10.4 28.2l-6.2-4.8-.2-.2C3.1 25.3 3 26.7 3 28c0 5.2 2.1 10 5.6 13.4l.1-.1 6.2-4.8.1-.1C13.1 34.2 11.5 31.3 10.5 28.2z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.8 13.5-4.8l-6.2-4.8c-1.8 1.2-4.1 2-6.7 2-3.1 0-5.9-1.2-8-3.2l-.1.1-6.2 4.8-.1.1C11.9 40.4 17.6 44 24 44z"/><path fill="#1976D2" d="M24 12c3.1 0 5.9 1.2 8 3.2l.1-.1 5.5-5.5.1-.1C33.8 6.4 29.1 4 24 4 17.6 4 11.9 7.6 8.9 12.6l.1.1 6.2 4.8.1-.1C14.8 16.3 16.3 13.3 19 11.7 20.5 10.7 22.2 12 24 12z"/></svg>
          <span>Войти через Google</span>
        </button>
        <div class="switch-link">Нет аккаунта? <a data-switch="register">Зарегистрироваться</a></div>
      </div>
    </div>
  `, 'auth-modal');
  bindAuthCommon();
  $('#googleLoginBtn').onclick = async () => {
    try {
      const r = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${window.location.pathname}` }
      });
      if (r && r.error) toast(r.error.message || 'Ошибка входа через Google', 'error');
    } catch (err) {
      console.error('Google OAuth error:', err);
      toast('Ошибка входа через Google: ' + (err.message || 'попробуйте ещё раз'), 'error');
    }
  };
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = fd.get('email').toString();
    const password = fd.get('password').toString();
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (!email) return setErr(e.target,'email','Введите email');
    if (password.length < 6) return setErr(e.target,'password','Минимум 6 символов');
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Входим…';
    try {
      const r = await App.login(email, password);
      if (!r.ok){
        setErr(e.target,'password', r.err || 'Ошибка входа');
        return;
      }
      window._closeModal();
      toast('Добро пожаловать, ' + (r.user?.name || '') + '!', 'success');
      window.renderTopActions();
      window.render();
    } catch (err) {
      setErr(e.target, 'password', (err && err.message) || 'Не удалось войти. Попробуйте ещё раз.');
    } finally {
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = oldText; }
    }
  });
  const forgotLink = document.getElementById('forgotPwdLink');
  if (forgotLink) forgotLink.onclick = () => { window._closeModal(); setTimeout(showForgotPassword, 100); };
}

export function showForgotPassword(){
  window._openModal(`
    <button class="close" data-close aria-label="Закрыть">&times;</button>
    <div class="auth-split">
      ${authAsideHTML('Восстановление доступа', 'Вернём доступ за пару минут', 'Укажите email, привязанный к аккаунту — мы отправим безопасную ссылку для сброса.')}
      <div class="auth-main">
        <h2>Восстановление пароля</h2>
        <p class="sub">Мы отправим ссылку для сброса пароля на ваш email.</p>
        <form id="resetPwdForm" onsubmit="event.preventDefault(); return false;">
          <div class="form-row">
            <label>Email</label>
            <input class="input" type="email" name="email" required placeholder="you@mail.ru">
            <div class="err" data-err="email"></div>
          </div>
          <button class="btn-primary btn-block btn-lg" type="submit">Отправить</button>
        </form>
        <div class="switch-link"><a data-switch="login">Вернуться ко входу</a></div>
      </div>
    </div>
  `, 'auth-modal');
  bindAuthCommon();
  $('#resetPwdForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = new FormData(e.target).get('email').toString();
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (!email) return setErr(e.target,'email','Введите email');
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Отправляем…';
    try {
      await App.resetPassword(email);
      window._closeModal();
      toast('Ссылка для сброса отправлена на почту','success');
    } catch(err){
      setErr(e.target,'email', (err && err.message) || 'Ошибка отправки');
    } finally {
      if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = oldText; }
    }
  });
}

export function showSetNewPassword(){
  window._openModal(`
    <button class="close" data-close aria-label="Закрыть">&times;</button>
    <h2>Новый пароль</h2>
    <p class="sub">Придумайте новый пароль для входа.</p>
    <form id="newPwdForm" onsubmit="event.preventDefault(); return false;">
      <div class="form-row">
        <label>Новый пароль</label>
        <input class="input" type="password" name="password" required minlength="6" placeholder="не менее 6 символов" autocomplete="new-password">
        <div class="err" data-err="password"></div>
      </div>
      <button class="btn-primary btn-block btn-lg" type="submit">Сохранить</button>
    </form>
  `);
  $('#newPwdForm').addEventListener('submit', async e => {
    e.preventDefault();
    const password = new FormData(e.target).get('password').toString();
    const btn = e.target.querySelector('button[type=submit]');
    clearErrors(e.target);
    if (password.length < 6) return setErr(e.target,'password','Минимум 6 символов');
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Сохраняем…';
    try {
      await App.updatePassword(password);
      window._closeModal();
      toast('Пароль обновлён. Теперь войдите с новым паролем.','success');
      setTimeout(showLogin, 300);
    } catch(err){
      setErr(e.target,'password', (err && err.message) || 'Ошибка');
    } finally {
      if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = oldText; }
    }
  });
}

export function showRegister(){
  window._openModal(`
    <button class="close" data-close aria-label="Закрыть">&times;</button>
    <div class="auth-split">
      ${authAsideHTML('Быстрый старт', 'Создайте профиль на ShiLOT', 'Публикуйте услуги, откликайтесь на проекты Таверны или находите надёжных исполнителей.')}
      <div class="auth-main">
        <h2>Регистрация</h2>
        <p class="sub">Создайте аккаунт за 30 секунд. Без лишних подтверждений.</p>
        <form id="regForm" onsubmit="event.preventDefault(); return false;">
          <div class="form-row">
            <label>Имя</label>
            <input class="input" name="name" required minlength="2" placeholder="Например, Алексей Иванов">
            <div class="err" data-err="name"></div>
          </div>
          <div class="form-row">
            <label>Email</label>
            <input class="input" type="email" name="email" required placeholder="you@mail.ru">
            <div class="err" data-err="email"></div>
          </div>
          <div class="form-row">
            <label>Пароль</label>
            <input class="input" type="password" name="password" required minlength="6" placeholder="не менее 6 символов">
            <div class="err" data-err="password"></div>
          </div>
          <div class="form-row">
            <label>Я хочу...</label>
            <div class="chips" data-role-picker>
              <span class="chip active" data-role="freelancer">Выполнять заказы (Фрилансер)</span>
              <span class="chip" data-role="client">Размещать заказы (Заказчик)</span>
            </div>
            <input type="hidden" name="role" value="freelancer">
          </div>
          <button class="btn-primary btn-block btn-lg" type="submit">Создать аккаунт</button>
        </form>
        <div class="auth-divider">или</div>
        <button class="btn-google" id="googleRegisterBtn" type="button">
          <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20H42V20H24v8h11.3c-1.1 3.4-4 5.8-7.6 6.6l.1.1 6.2 4.8.4.2C39.2 36.4 44 30.8 44 24c0-1.4-.1-2.8-.4-4z"/><path fill="#FF3D00" d="M10.5 28.2 10.4 28.2l-6.2-4.8-.2-.2C3.1 25.3 3 26.7 3 28c0 5.2 2.1 10 5.6 13.4l.1-.1 6.2-4.8.1-.1C13.1 34.2 11.5 31.3 10.5 28.2z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.8 13.5-4.8l-6.2-4.8c-1.8 1.2-4.1 2-6.7 2-3.1 0-5.9-1.2-8-3.2l-.1.1-6.2 4.8-.1.1C11.9 40.4 17.6 44 24 44z"/><path fill="#1976D2" d="M24 12c3.1 0 5.9 1.2 8 3.2l.1-.1 5.5-5.5.1-.1C33.8 6.4 29.1 4 24 4 17.6 4 11.9 7.6 8.9 12.6l.1.1 6.2 4.8.1-.1C14.8 16.3 16.3 13.3 19 11.7 20.5 10.7 22.2 12 24 12z"/></svg>
          <span>Войти через Google</span>
        </button>
        <div class="switch-link">Уже есть аккаунт? <a data-switch="login">Войти</a></div>
      </div>
    </div>
  `, 'auth-modal');
  bindAuthCommon();
  $('#googleRegisterBtn').onclick = async () => {
    try {
      const r = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${window.location.pathname}` }
      });
      if (r && r.error) toast(r.error.message || 'Ошибка входа через Google', 'error');
    } catch (err) {
      console.error('Google OAuth error:', err);
      toast('Ошибка входа через Google: ' + (err.message || 'попробуйте ещё раз'), 'error');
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
      name: { required:true, label:'Имя', minLen:2 },
      email: { required:true, label:'Email', fieldType:'email' },
      password: { required:true, label:'Пароль', minLen:6 },
    }, data);
    if (errs){ applyFieldErrors(e.target, errs); return; }
    const oldText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Создаём…';
    let r;
    try {
      r = await App.register(data);
    } catch (err) {
      setErr(e.target, 'email', (err && err.message) || 'Не удалось создать аккаунт. Попробуйте ещё раз.');
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = oldText; }
      return;
    } finally {
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = oldText; }
    }
    if (!r || !r.ok){
      setErr(e.target, 'email', (r && r.err) || 'Не удалось создать аккаунт.');
      return;
    }
    window._closeModal();
    toast('Аккаунт создан. Добро пожаловать!', 'success');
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
    <button class="close" data-close aria-label="Закрыть">&times;</button>
    <h2>Выберите роль</h2>
    <p class="sub">Как вы планируете использовать ShiLOT? Роль можно поменять в профиле в любой момент.</p>
    <div class="role-options-list">
      <button class="role-option" data-role="freelancer" type="button">
        <span class="role-opt-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></span>
        <span>
          <strong class="role-opt-title">Фрилансер</strong>
          <span class="role-opt-desc">Откликаться на проекты, продавать услуги и зарабатывать</span>
        </span>
      </button>
      <button class="role-option" data-role="client" type="button">
        <span class="role-opt-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></span>
        <span>
          <strong class="role-opt-title">Заказчик</strong>
          <span class="role-opt-desc">Публиковать задания в Таверне и нанимать исполнителей</span>
        </span>
      </button>
    </div>
  `);
  bindAuthCommon();
  const modalBody = $('#modalRoot .modal');
  if (modalBody) {
    const skip = document.createElement('div');
    skip.style.cssText = 'text-align:center;margin-top:12px';
    skip.innerHTML = '<button class="btn-ghost btn-sm" id="skipRolePrompt" style="font-size:12px">Пропустить</button>';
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
        await sb.from('profiles').update({ bio: 'Привет! Я фрилансер на ShiLOT.', specialization: 'Дизайн' }).eq('id', u.id);
      }
      u.role = role;
      localStorage.setItem('role_prompt_done', '1');
      if (role === 'client') u.bio = u.bio || ' ';
      window._closeModal();
      toast('Роль выбрана! Теперь можете начать работу.','success');
      window.render();
      setTimeout(showOnboarding, 600);
    } catch(err){
      toast('Ошибка: ' + (err.message || 'не удалось сохранить роль'),'error');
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
        <div class="onboarding-icon-badge">${s.icon}</div>
        <h2>${s.title}</h2>
        <p>${s.body}</p>
        <div class="step-dots">${ONBOARDING_STEPS.map((_,i) => `<span class="step-dot${i===step?' active':''}"></span>`).join('')}</div>
        <div class="row" style="justify-content:center;gap:10px">
          ${step > 0 ? '<button class="btn-outline btn-sm" id="obPrev">← Назад</button>' : ''}
          ${step < ONBOARDING_STEPS.length-1
            ? '<button class="btn-primary btn-sm" id="obNext">Далее →</button>'
            : '<button class="btn-primary btn-sm" id="obDone">Готово!</button>'}
        </div>
        <button class="btn-ghost btn-sm" id="obSkip" style="margin-top:10px;font-size:12px">Пропустить</button>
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
    console.warn('Push-уведомления не поддерживаются браузером');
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
    console.log('Пользователь успешно подписан на Push:', subscription);

    if (window.App && window.App.me && window.App.me()) {
      const userId = window.App.me().id;
      await window.sb.from('profiles').update({ push_subscription: subscription }).eq('id', userId);
    }

    return true;
  } catch (error) {
    console.error('Ошибка подписки на Push:', error);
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

export function requireAuth(action='Это действие требует входа в аккаунт'){
  if (!App.me()){ toast(action,'error'); showLogin(); return false; }
  return true;
}

export function loginPrompt(){
  return `<div class="container">${emptyState('Войдите в аккаунт','<button class="btn-primary" id="reqLogin">Войти</button>')}</div>`;
}

window.subscribePush = subscribePush;
window.unsubscribePush = unsubscribePush;
