#!/usr/bin/env python3
"""Seed Supabase with demo users, jobs, services, an order, a review and a chat."""
import os, json, urllib.request, urllib.error, time

URL = os.environ.get('SUPABASE_URL')
SERVICE = os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
ANON = os.environ.get('SUPABASE_ANON_KEY')
PASSWORD = os.environ.get('DEMO_PASSWORD', 'changeme')
SUPABASE_PAT = os.environ.get('SUPABASE_PAT')

required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
            'SUPABASE_ANON_KEY', 'SUPABASE_PAT']
missing = [v for v in required if not os.environ.get(v)]
if missing:
    raise EnvironmentError(
        f"Missing env vars: {', '.join(missing)}\n"
        f"Copy scripts/.env.example -> scripts/.env and fill it"
    )

UA = 'Mozilla/5.0 minilit-seed'

def admin_post(path, body=None, method='POST'):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        f"{URL}{path}",
        data=data,
        headers={
            'apikey': SERVICE,
            'Authorization': f'Bearer {SERVICE}',
            'Content-Type': 'application/json',
            'User-Agent': UA,
            'Prefer': 'return=representation,resolution=merge-duplicates',
        },
        method=method,
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read().decode() or '"null"')
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

def create_or_get_user(email, password, name, role):
    """Create a new user via admin API, or return existing user ID by email."""
    code, body = admin_post('/auth/v1/admin/users', {
        'email': email,
        'password': password,
        'email_confirm': True,
        'user_metadata': {'name': name, 'role': role},
    })
    if code in (200, 201):
        return body['id']
    code2, body2 = admin_post(f'/auth/v1/admin/users?email={email}', method='GET')
    if code2 == 200 and isinstance(body2, dict) and body2.get('users'):
        return body2['users'][0]['id']
    raise RuntimeError(f"Failed to create/get user {email}: HTTP {code} – {body}")

def upsert_profile(uid, **fields):
    fields['id'] = uid
    code, body = admin_post('/rest/v1/profiles?on_conflict=id', [fields])
    if code not in (200, 201):
        print(f"upsert profile -> {code}: {body}")

def insert(table, rows):
    """Insert rows into a table via the Supabase REST API."""
    code, body = admin_post(f'/rest/v1/{table}', rows)
    if code not in (200, 201):
        raise RuntimeError(f"Failed to insert into {table}: HTTP {code} – {body}")
    return body

def truncate_demo():
    # via Management API would need PAT — skip; assume fresh DB or duplicate-safe
    pass

def main():
    """Seed Supabase with demo users, jobs, services, an order, a review and a chat."""
    print("== creating users ==")
    anna   = create_or_get_user('demo@mail.ru',   PASSWORD, 'Анна Петрова',     'freelancer')
    ivan   = create_or_get_user('client@mail.ru', PASSWORD, 'Иван Соколов',     'client')
    dmitry = create_or_get_user('dev@mail.ru',    PASSWORD, 'Дмитрий Ковалёв', 'freelancer')
    maria  = create_or_get_user('copy@mail.ru',   PASSWORD, 'Мария Орлова',     'freelancer')
    print({'anna':anna,'ivan':ivan,'dmitry':dmitry,'maria':maria})

    # Wait briefly for trigger to insert profile
    time.sleep(1)

    print("== updating profiles ==")
    upsert_profile(anna,   email='demo@mail.ru',   name='Анна Петрова',    role='freelancer',
                   bio='UI/UX-дизайнер с 5-летним опытом. Делаю интерфейсы, лендинги, фирменный стиль. Работаю в Figma.',
                   specialization='Веб-дизайн и брендинг')
    upsert_profile(ivan,   email='client@mail.ru', name='Иван Соколов',    role='client',
                   bio='Запускаю новые продукты, ищу проверенных подрядчиков по дизайну, разработке и маркетингу.',
                   specialization='Заказчик')
    upsert_profile(dmitry, email='dev@mail.ru',    name='Дмитрий Ковалёв', role='freelancer',
                   bio='Frontend-разработчик: React, Next.js, TypeScript. Беру в работу лендинги и SPA под ключ.',
                   specialization='Frontend-разработка')
    upsert_profile(maria,  email='copy@mail.ru',   name='Мария Орлова',    role='freelancer',
                   bio='Копирайтер и редактор. Пишу для блогов, лендингов и email-рассылок. SEO-тексты с экспертизой.',
                   specialization='Тексты и редактура')

    print("== seeding jobs ==")
    jobs_rows = [
        {'title':'Лендинг для онлайн-курса по йоге',
         'description':'Нужен одностраничник на 5–6 экранов: оффер, программа, преподаватели, тарифы, отзывы, форма. Готовый прототип в Figma есть.',
         'budget':25000,'category':'design','client_id':ivan},
        {'title':'Доработать React-приложение: фильтры и поиск',
         'description':'Есть готовый каталог на React, нужно прикрутить серверную пагинацию, фильтры по 4 параметрам и debounce-поиск.',
         'budget':18000,'category':'dev','client_id':ivan},
        {'title':'Серия статей про крафтовый кофе (10 шт., по 4000 знаков)',
         'description':'Нужны экспертные тексты для блога сети кофеен. Брифы и фактура от заказчика.',
         'budget':30000,'category':'text','client_id':ivan},
        {'title':'SEO-аудит интернет-магазина и план работ на 3 месяца',
         'description':'Магазин на Битриксе, около 1500 товаров. Нужен полный технический и контентный аудит, дорожная карта.',
         'budget':22000,'category':'seo','client_id':ivan},
        {'title':'Запуск таргета ВК для локальной кофейни',
         'description':'Цель — заявки на кофе с собой и подписки. Бюджет на рекламу обсуждается отдельно.',
         'budget':15000,'category':'smm','client_id':ivan},
    ]
    insert('jobs', jobs_rows)

    print("== seeding services ==")
    svc_rows = [
        {'title':'Дизайн лендинга в Figma — от идеи до макета',
         'description':'Соберу понятный, конверсионный лендинг под ваш продукт: исследование, прототип, финальный макет, гайд для разработчиков.',
         'price':18000,'category':'design','freelancer_id':anna},
        {'title':'Логотип и базовый фирменный стиль',
         'description':'Логотип в 3 вариантах + цветовая палитра, типографика, правила использования. PDF-гайдбук в подарок.',
         'price':12000,'category':'design','freelancer_id':anna},
        {'title':'Лендинг на React под ключ',
         'description':'Свёрстаю и подключу формы. Адаптивно, с анимациями, оптимизацией под мобильные. Вёрстка по вашему макету.',
         'price':35000,'category':'dev','freelancer_id':dmitry},
        {'title':'Тексты для сайта или блога — 5 материалов',
         'description':'Глубокая проработка темы, экспертный тон, понятная структура. Сдаю в Google Docs с пояснениями к решениям.',
         'price':14000,'category':'text','freelancer_id':maria},
    ]
    insert('services', svc_rows)

    # Find the first Anna service and seed a completed order + review + chat
    print("== seeding chat/order/review ==")
    # fetch services where freelancer_id=anna
    code, body = admin_post(f'/rest/v1/services?freelancer_id=eq.{anna}&select=id,title,price&order=created_at.asc&limit=1', method='GET')
    if code != 200 or not body:
        raise RuntimeError(f'cannot fetch services for anna: HTTP {code} – {body}')
    svc = body[0]
    # create order
    code, body = admin_post('/rest/v1/orders', [{
        'service_id': svc['id'], 'client_id': ivan, 'freelancer_id': anna,
        'status': 'done', 'price': svc['price'], 'title': svc['title'],
    }])
    order = body[0] if isinstance(body, list) else body
    # create chat (client_id=ivan, freelancer_id=anna)
    code, body = admin_post('/rest/v1/chats', [{
        'client_id': ivan, 'freelancer_id': anna, 'order_id': order['id'],
        'last_text':'Принято, приступаю.',
    }])
    chat = body[0] if isinstance(body, list) else body
    # messages
    msgs = [
        {'chat_id': chat['id'], 'sender_id': ivan, 'text':'Здравствуйте, Анна! Готовы взяться за лендинг?'},
        {'chat_id': chat['id'], 'sender_id': anna, 'text':'Здравствуйте! Да, сегодня свободна, могу начать с прототипа.'},
        {'chat_id': chat['id'], 'sender_id': ivan, 'text':'Отлично, оформляю заказ.'},
        {'chat_id': chat['id'], 'sender_id': anna, 'text':'Принято, приступаю.'},
    ]
    insert('messages', msgs)
    # review
    insert('reviews', [{
        'service_id': svc['id'], 'order_id': order['id'],
        'reviewer_id': ivan, 'freelancer_id': anna,
        'stars': 5, 'text':'Очень довольны результатом. Анна предложила интересную концепцию, всё сделала в срок и аккуратно. Рекомендую!',
    }])

    # recompute stats
    admin_post('/rest/v1/rpc/recompute_profile_stats', {'uid': anna})
    print("done.")

if __name__ == '__main__':
    main()
