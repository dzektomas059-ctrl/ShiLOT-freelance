# MiniLIT — фриланс-маркетплейс

## Архитектура деплоя

### GitHub Pages (Frontend)
- Фронтенд деплоится автоматически через GitHub Pages из папки `docs/`.
- **Зелёный GitHub Actions Pages deployment не означает обновление Supabase backend.**

### Supabase Edge Functions (Backend)
- Edge Functions деплоятся **отдельно** через `supabase functions deploy`.
- Для деплоя используется GitHub Actions workflow: `.github/workflows/deploy-functions.yml`.
- **Ручной запуск:** `workflow_dispatch` из Actions вкладки GitHub.

### Требования для деплоя функций
- `SUPABASE_ACCESS_TOKEN` — задан в Secrets репозитория.
- `PROJECT_REF` — `lxvukurfxnienvshqyvy`.

## Проверка CORS после деплоя

```bash
curl -s -D - -o /dev/null \
  --request OPTIONS \
  "https://lxvukurfxnienvshqyvy.supabase.co/functions/v1/paygate-create-payment" \
  --header "Origin: https://dzektomas059-ctrl.github.io" \
  --header "Access-Control-Request-Method: POST" \
  --header "Access-Control-Request-Headers: authorization,apikey,content-type,idempotency-key,x-client-info"
```

Ожидаемый ответ содержит:
- `access-control-allow-headers: authorization, x-client-info, apikey, content-type, idempotency-key`
- `access-control-allow-methods: POST, OPTIONS`
- `access-control-max-age: 86400`
- `Vary: Accept-Encoding, Origin`

## Порядок деплоя (безопасный)

1. **Миграции БД:** `supabase db push` (вручную или через CI с database password)
2. **Edge Functions:** `supabase functions deploy` (через CI workflow)
3. **Проверка CORS:** curl OPTIONS smoke test

## Важно
- `Idempotency-Key` обязателен для защиты от двойного списания.
- `verify_jwt = true` у `paygate-create-payment`.
- `verify_jwt = false` у `paygate-webhook` (PayGate IPN — внешний вызов).
- После деплоя новой версии SW очистите кеш браузера или дождитесь activate.
