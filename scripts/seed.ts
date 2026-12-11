// Seed ~15 demo posts and some votes. Needs the service role key (never ship it to the browser):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}
const db = createClient(url, key, { auth: { persistSession: false } })

const texts = [
  'Can we get async standups instead of daily calls?',
  'How will AI tools change our code review process?',
  'Make the onboarding docs searchable in one place',
  'Hybrid days: can teams pick their own office days?',
  'What is the plan for reducing on-call fatigue?',
  'Run a monthly internal demo day for side projects',
  'Can we pilot a 4-day work week for one quarter?',
  'Share the product roadmap with the whole company each quarter',
  'Add a learning budget for courses and conferences',
  'How do we measure developer productivity without gaming metrics?',
  'More quiet focus rooms in the office please',
  'Will we adopt an internal AI assistant for support tickets?',
  'Rotate engineers into customer support for a week each year',
  'Publish salary bands for transparency',
  'Mentorship program pairing seniors with new hires',
]

const fake = Array.from({ length: 12 }, () => randomUUID())

const { data: posts, error } = await db.from('posts').insert(texts.map((text) => ({ text }))).select('id')
if (error) throw error

const votes: { post_id: string; voter_id: string }[] = []
posts!.forEach((p, i) => {
  const n = Math.max(0, 10 - Math.floor(i * 0.7) - Math.floor(Math.random() * 3))
  for (const voter_id of fake.slice(0, n)) votes.push({ post_id: p.id, voter_id })
})
const { error: vErr } = await db.from('votes').insert(votes)
if (vErr) throw vErr
console.log(`Seeded ${posts!.length} posts and ${votes.length} votes`)
