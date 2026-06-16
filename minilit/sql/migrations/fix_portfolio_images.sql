-- ============================================================
-- fix_portfolio_images.sql (Фаза 12 — masonry + multi-image + lightbox)
-- Добавляет в portfolio колонку image_urls jsonb для хранения
-- нескольких изображений в одной работе. Старая image_url text
-- остаётся для обратной совместимости (бэкофилл ниже).
--
-- Запуск: Supabase Dashboard → SQL Editor → New query → Run.
-- Скрипт идемпотентен: можно применять повторно.
-- ============================================================

-- 1. Колонка image_urls (если её нет)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name='portfolio' AND column_name='image_urls') THEN
    ALTER TABLE portfolio ADD COLUMN image_urls jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- 2. Бэкофилл: для старых работ переносим image_url → image_urls
UPDATE portfolio
SET image_urls = CASE
  WHEN image_url IS NOT NULL AND image_url <> '' THEN jsonb_build_array(image_url)
  ELSE '[]'::jsonb
END
WHERE (image_urls IS NULL OR image_urls = '[]'::jsonb)
  AND image_url IS NOT NULL AND image_url <> '';

-- 3. CHECK: image_urls должен быть массивом строк
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'portfolio' AND c.conname = 'portfolio_image_urls_check'
  ) THEN
    ALTER TABLE portfolio ADD CONSTRAINT portfolio_image_urls_check
      CHECK (image_urls IS NULL OR jsonb_typeof(image_urls) = 'array');
  END IF;
END $$;

-- 4. Самопроверка
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'portfolio'
  AND column_name IN ('image_url','image_urls')
ORDER BY column_name;

SELECT
  count(*) AS total,
  count(*) FILTER (WHERE image_urls <> '[]'::jsonb) AS with_multiple,
  count(*) FILTER (WHERE image_urls = '[]'::jsonb) AS empty
FROM portfolio;
