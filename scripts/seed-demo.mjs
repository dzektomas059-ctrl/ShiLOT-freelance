import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://lxvukurfxnienvshqyvy.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4dnVrdXJmeG5pZW52c2hxeXZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyODU3NTcsImV4cCI6MjA5Mzg2MTc1N30.AMKzN-9CzKe1TATXsK73NQLbIGKDUfMmcYMAX5lTuvM'

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
})

async function main() {
  console.log('=== ShiLOT Demo Data Seeder ===\n')

  // 1. Find existing profiles to use as demo users
  const { data: profiles, error: profErr } = await sb
    .from('profiles')
    .select('id, name, role')
    .limit(5)

  if (profErr) {
    console.error('Failed to fetch profiles:', profErr.message)
    process.exit(1)
  }

  if (!profiles || profiles.length === 0) {
    console.error('No profiles found in the database. Please register a user first.')
    process.exit(1)
  }

  const freelancer = profiles.find(p => p.role === 'freelancer') || profiles[0]
  const client = profiles.find(p => p.role === 'client') || profiles[0]

  console.log(`Using freelancer: ${freelancer.name} (${freelancer.id})`)
  console.log(`Using client:     ${client.name} (${client.id})\n`)

  // 2. Clean existing data (keep profiles, orders, chats, messages)
  const tables = ['services', 'jobs', 'tavern_projects', 'applications', 'reviews']
  for (const table of tables) {
    const { error } = await sb.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000')
    if (error) {
      console.warn(`Warning clearing ${table}: ${error.message}`)
    } else {
      console.log(`Cleared: ${table}`)
    }
  }

  // 3. Insert demo services
  console.log('\n--- Creating Services ---')

  const svc1 = await sb.from('services').insert([{
    title: 'Современный дизайн лендинга в Figma',
    description: 'Разработаю уникальный, конверсионный дизайн сайта для вашего бизнеса. Входит: мобильная адаптивность, кликабельный прототип, подготовка к верстке.',
    price: 15000,
    category: 'design',
    freelancer_id: freelancer.id,
    moderation_status: 'approved',
  }]).select().single()

  if (svc1.error) {
    console.error('Failed to create service 1:', svc1.error.message)
  } else {
    console.log(`Created service: "${svc1.data.title}" (${svc1.data.id})`)
  }

  const svc2 = await sb.from('services').insert([{
    title: 'Адаптивная верстка сайта на HTML/CSS/JS',
    description: 'Качественная верстка вашего макета. Высокая скорость загрузки по PageSpeed, чистый валидный код, полная адаптивность под все мобильные устройства.',
    price: 20000,
    category: 'dev',
    freelancer_id: freelancer.id,
    moderation_status: 'approved',
  }]).select().single()

  if (svc2.error) {
    console.error('Failed to create service 2:', svc2.error.message)
  } else {
    console.log(`Created service: "${svc2.data.title}" (${svc2.data.id})`)
  }

  // 4. Insert demo jobs
  console.log('\n--- Creating Jobs ---')

  const job1 = await sb.from('jobs').insert([{
    title: 'Разработка Telegram-бота для приема заявок',
    description: 'Требуется опытный разработчик для создания Telegram-бота под ключ. Бот должен принимать заявки от клиентов, отправлять уведомления в рабочий чат и выгружать данные в Google Таблицы.',
    budget: 12000,
    category: 'dev',
    client_id: client.id,
    status: 'open',
    moderation_status: 'approved',
  }]).select().single()

  if (job1.error) {
    console.error('Failed to create job 1:', job1.error.message)
  } else {
    console.log(`Created job: "${job1.data.title}" (${job1.data.id})`)
  }

  const job2 = await sb.from('jobs').insert([{
    title: 'Редизайн и логотип для онлайн-магазина одежды',
    description: 'Ищем талантливого графического дизайнера для создания минималистичного логотипа и визуального стиля брендового магазина одежды. Ждем портфолио в откликах.',
    budget: 25000,
    category: 'design',
    client_id: client.id,
    status: 'open',
    moderation_status: 'approved',
  }]).select().single()

  if (job2.error) {
    console.error('Failed to create job 2:', job2.error.message)
  } else {
    console.log(`Created job: "${job2.data.title}" (${job2.data.id})`)
  }

  // 5. Insert demo tavern_projects
  console.log('\n--- Creating Tavern Projects ---')

  for (const projectData of [
    {
      title: 'Разработка Telegram-бота для приема заявок',
      description: 'Требуется опытный разработчик для создания Telegram-бота под ключ. Бот должен принимать заявки от клиентов, отправлять уведомления в рабочий чат и выгружать данные в Google Таблицы.',
      budget: 12000,
      category: 'dev',
      client_id: client.id,
      status: 'open',
    },
    {
      title: 'Редизайн и логотип для онлайн-магазина одежды',
      description: 'Ищем талантливого графического дизайнера для создания минималистичного логотипа и визуального стиля брендового магазина одежды. Ждем портфолио в откликах.',
      budget: 25000,
      category: 'design',
      client_id: client.id,
      status: 'open',
    },
  ]) {
    const { error } = await sb.from('tavern_projects').insert([projectData]).select().single()
    if (error) {
      console.warn(`Warning creating tavern project "${projectData.title}": ${error.message}`)
    } else {
      console.log(`Created tavern project: "${projectData.title}"`)
    }
  }

  console.log('\n=== Done! Demo data has been seeded. ===')
}

main().catch(err => {
  console.error('Script failed:', err)
  process.exit(1)
})
