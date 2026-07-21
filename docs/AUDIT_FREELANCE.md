# Аудит фриланс-сайта ShiLOT

## 1. Архитектура

| Компонент | Технология |
|-----------|-----------|
| Фронтенд | Чистый JS (SPA), модули ES6 |
| Сборка | Vite (dev), build.js (production) |
| Бэкенд | Supabase (PostgreSQL, Auth, Storage, Realtime) |
| Хостинг | Vercel |
| Аутентификация | Supabase Auth (email/пароль, Google OAuth) |
| Платежи | PayGate (криптовалюта USDC Polygon) |
| Аналитика | Yandex Metrica |
| PWA | Service Worker (кеширование, push-уведомления) |
| Домен | shilot.xyz |

## 2. Структура файлов

```
docs/
├── index.html              # SPA-вход, критический CSS, тема, метаданные
├── manifest.json           # PWA-манифест
├── vercel.json             # CSP-заголовки, SPA-rewrites
├── sw.js                   # Service Worker (кеширование)
├── sitemap.xml             # Карта сайта
├── robots.txt              # Правила для поисковиков
├── js/
│   ├── app.js              # Роутер, инициализация, интеграция модулей
│   ├── api.js              # Класс App — вся бизнес-логика + Supabase
│   ├── ui.js               # Все view-функции и UI-компоненты
│   ├── auth.js             # Логин, регистрация, восстановление пароля
│   ├── chat-controller.js  # Контроллер чата
│   ├── config.js           # Supabase URL, ключи, константы
│   ├── utils.js            # Утилиты (форматирование, esc, toast, и т.д.)
│   └── *.min.js            # Минифицированные версии (сборка)
├── css/
│   ├── bundle.css          # Собранный CSS
│   └── styles.css          # Дополнительные стили
└── supabase/functions/     # Edge Functions (send-email, paygate-webhook)
```

## 3. Страницы и роуты

| Роут | View-функция | Описание |
|------|-------------|----------|
| `/home` | `viewHome()` | Главная лендинг + свежие задания + услуги |
| `/tavern` | `viewTavern()` | Таверна — лента проектов с фильтрами и пагинацией |
| `/tavern?view=project&project=X` | `viewTavern()` | Детальный просмотр проекта таверны |
| `/services` | `viewServices()` | Каталог услуг с фильтрацией |
| `/service/X` | `viewService()` | Детальный просмотр услуги |
| `/task/X` | `viewTask()` | Детальный просмотр задания |
| `/freelancers` | `viewFreelancers()` | Каталог фрилансеров |
| `/profile/X` | `viewProfile()` | Профиль пользователя |
| `/me` | `viewMe()` | Личный кабинет (вкладки: заказы, услуги, задания, отклики, транзакции) |
| `/messages` | `viewMessages()` | Чат-центр со списком диалогов |
| `/messages?chat=X` | `viewMessages(X)` | Открытый чат |
| `/mytasks` | `viewMyTasks()` | Мои задания |
| `/bookmarks` | `viewBookmarks()` | Закладки (задания, услуги, фрилансеры) |
| `/offer/X` | `viewOffer()` | Форма оффера/предложения |
| `/referral` | `viewInfo('referral')` | Партнёрская программа |
| `/about` | `viewAboutPage()` | О проекте |
| `/careers` | `viewCareersPage()` | Карьера |
| `/cases` | `viewCasesPage()` | Кейсы |
| `/terms` | `viewInfo('terms')` | Пользовательское соглашение |
| `/privacy` | `viewInfo('privacy')` | Политика конфиденциальности |
| `/admin` | `viewAdmin()` | Админ-панель (дашборд) |
| `/admin-jobs` | `viewAdminJobs()` | Модерация заданий |
| `/admin-services` | `viewAdminServices()` | Модерация услуг |
| `/admin-users` | `viewAdminUsers()` | Управление пользователями |
| `/admin-complaints` | `viewAdminComplaints()` | Жалобы |
| `/admin-disputes` | `viewAdminDisputes()` | Диспуты |
| `/admin-withdrawals` | `viewAdminWithdrawals()` | Выводы средств |
| `/404` | `view404()` | 404 — страница не найдена |

## 4. Модели данных (Supabase таблицы)

| Таблица | Мэппер | Назначение |
|---------|--------|------------|
| `profiles` | `fromProfile()` | Пользователи (роль, баланс, рейтинг, коннекты) |
| `jobs` | `fromJob()` | Задания (заказчики) |
| `services` | `fromService()` | Услуги (фрилансеры) |
| `applications` | `fromApplication()` | Отклики на задания |
| `orders` | `fromOrder()` | Заказы (Safe Deal) |
| `chats` | `fromChat()` | Чаты между пользователями |
| `messages` | `fromMessage()` | Сообщения в чатах |
| `reviews` | `fromReview()` | Отзывы после заказов |
| `proposals` | `fromProposal()` | Предложения (кастомная цена на услуги) |
| `portfolio` | `fromPortfolio()` | Портфолио фрилансеров |
| `complaints` | `fromComplaint()` | Жалобы на пользователей |
| `disputes` | — | Диспуты по заказам |
| `withdrawals` | `fromWithdrawal()` | Заявки на вывод средств |
| `paygate_payments` | — | Платежи через PayGate |
| `notifications` | — | Уведомления |
| `bookmarks` | — | Закладки |
| `tavern_projects` | `fromTavernProject()` | Проекты в таверне |
| `tavern_proposals` | `fromTavernProposal()` | Отклики на проекты таверны |
| `time_entries` | — | Таймеры учёта времени |
| `referral_earnings` | — | Заработок по рефералам |
| `quests` | — | Квесты пользователей |
| `user_quests` | — | Прогресс по квестам |

## 5. Поля профиля пользователя

| Поле | Тип | Описание |
|------|-----|----------|
| id | UUID | Идентификатор |
| email | string | Email |
| name | string | Имя |
| role | 'client' / 'freelancer' | Роль |
| bio | string | О себе |
| specialization | string | Специализация |
| avatar_url | string | Аватар (Supabase Storage) |
| cover_url | string | Обложка профиля |
| rating | number | Рейтинг (0-5) |
| reviews_count | number | Кол-во отзывов |
| orders_done | number | Выполнено заказов |
| orders_total | number | Всего заказов |
| balance | number | Баланс в валюте сайта |
| connects_remaining | number | Остаток коннектов (для откликов) |
| is_admin | boolean | Администратор |
| banned | boolean | Забанен |
| push_subscription | object | Подписка на push |
| referred_by | UUID | Реферальный код |
| has_premium | boolean | Премиум-статус |
| created_at | timestamp | Дата регистрации |

## 6. Статусы заказов (Safe Deal)

```
pending → approved → in_progress → under_review → completed
  ↓          ↓            ↓              ↓
cancelled  cancelled   cancelled      disputed → resolved
```

## 7. Функциональность

### 7.1 Аутентификация
- Вход по email/пароль
- Регистрация (выбор роли: заказчик/фрилансер)
- Восстановление пароля
- Google OAuth
- Сессия через Supabase Auth

### 7.2 Для заказчиков
- Создание заданий (категория, бюджет, описание)
- Просмотр откликов на задания
- Создание заказа на услугу
- Safe Deal — безопасная сделка (эскроу)
- Принятие/отклонение работы
- Открытие диспута
- Отзывы после заказа
- Таверна — создание проектов

### 7.3 Для фрилансеров
- Отклик на задания
- Создание услуг (фикс. цена)
- Портфолио (изображения, проект)
- Отклик на проекты таверны
- Сдача работы по заказу
- Таймер учёта времени
- Коннекты (лимит откликов)

### 7.4 Финансы
- Баланс в валюте сайта
- Пополнение через PayGate (USDC Polygon — крипта)
- Вывод средств (USDC на кошелёк)
- Комиссия платформы
- Реферальная программа (% от пополнений)
- История транзакций

### 7.5 Чат
- Список диалогов
- Отправка сообщений + изображения
- Редактирование/удаление сообщений
- Удаление чата
- Realtime через Supabase Realtime
- Статус онлайн/печатает
- Push-уведомления о новых сообщениях
- Уведомления о прочтении

### 7.6 Уведомления
- Внутренние (колокольчик)
- Push через Service Worker
- Email-уведомления
- Категории: order, message, proposal, review, payment, system

### 7.7 Таверна
- Проекты с фильтрацией (категория, бюджет, поиск)
- Пагинация
- Отклики на проекты (с ценой и сопроводительным письмом)
- Закрытие проектов
- Создание проектов

### 7.8 Поиск и фильтры
- Глобальный поиск (шапка)
- Фильтры по категориям
- Фильтры по бюджету/цене
- Фильтры по ключевым словам

### 7.9 Админ-панель
- Дашборд (статистика: пользователи, заказы, услуги)
- Модерация заданий (одобрить/отклонить)
- Модерация услуг
- Управление пользователями (роль, бан, баланс)
- Жалобы
- Диспуты (распределение средств)
- Заявки на вывод средств

### 7.10 Прочее
- Тёмная/светлая тема (localStorage + matchMedia)
- Онбординг при регистрации
- Ежедневные квесты (бонусные коннекты)
- Закладки (избранное)
- PWA (можно установить на телефон)
- Service Worker (кеширование, push)
- Yandex Metrica (аналитика)
- SEO (sitemap, meta-теги, Open Graph)

## 8. Supabase Edge Functions

| Функция | Назначение |
|---------|-----------|
| `send-email` | Отправка email-уведомлений (через SMTP) |
| `paygate-webhook` | Webhook от PayGate для обработки платежей |

## 9. Сторонние интеграции

| Сервис | Назначение |
|--------|-----------|
| Supabase | База данных, аутентификация, storage, realtime |
| PayGate | Крипто-платежи USDC (Polygon) |
| Google OAuth | Вход через Google |
| Yandex Metrica | Веб-аналитика |
| jsdelivr CDN | Supabase JS SDK |
| Google Fonts | Inter — основной шрифт |
| QR Server | Генерация QR-кода для адреса пополнения |

## 10. UI-компоненты

- Модальные окна (с фокус-ловушкой, свайп-драг-дисмисс)
- Лайтбокс для изображений (слайдер, навигация)
- Тосты (всплывающие уведомления)
- Дропдауны (пользовательское меню, уведомления)
- Кастомный селект (фильтры таверны)
- Скелетоны (загрузка)
- Empty state (пустой список)
- Pagination (таверна)
- Карточки (фрилансеров, услуг, заданий, проектов)
- Звёздный рейтинг
- Аватар (с инициалами/онлайн-статусом)
- Confirm modal (подтверждение действий)
- Нижняя навигация (мобильная)
