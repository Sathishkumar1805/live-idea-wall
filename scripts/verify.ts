// End-to-end checks against the live project using two anonymous sessions.
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run verify
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL!
const anon = process.env.SUPABASE_ANON_KEY!
const opts = { auth: { persistSession: false } }
const a = createClient(url, anon, opts)
const b = createClient(url, anon, opts)

let failed = 0
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' - ' + detail : ''}`)
  if (!ok) failed++
}

const ua = (await a.auth.signInAnonymously()).data.user!.id
const ub = (await b.auth.signInAnonymously()).data.user!.id

// Session B listens for Realtime vote events
let seenAt = 0
const ready = new Promise<void>((res) => {
  b.channel('verify')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'votes' }, () => {
      if (!seenAt) seenAt = Date.now()
    })
    .subscribe((s) => s === 'SUBSCRIBED' && res())
})
await ready
// Realtime needs a moment after SUBSCRIBED before changes flow
await new Promise((r) => setTimeout(r, 3000))

const { data: post, error: postErr } = await a.from('posts').insert({ text: 'verify: test post', author_id: ua }).select('id').single()
check('A can insert a post', !postErr, postErr?.message)

const sentAt = Date.now()
const v1 = await a.from('votes').insert({ post_id: post!.id, voter_id: ua })
check('A can vote', !v1.error, v1.error?.message)
await new Promise((r) => setTimeout(r, 3000))
check('B sees A\'s vote via Realtime within ~1s', seenAt > 0 && seenAt - sentAt < 1500, seenAt ? `${seenAt - sentAt}ms` : 'never')

const v2 = await a.from('votes').insert({ post_id: post!.id, voter_id: ua })
check('A cannot vote twice (23505)', v2.error?.code === '23505', v2.error?.code)

const spoof = await b.from('votes').insert({ post_id: post!.id, voter_id: ua })
check('B cannot vote as A', !!spoof.error, spoof.error?.code)

const upd = await b.from('posts').update({ text: 'hacked', theme: 'hacked' }).eq('id', post!.id).select()
check('Client cannot update posts', !!upd.error || (upd.data?.length ?? 0) === 0, upd.error?.code ?? 'no rows')

const updOwn = await a.from('posts').update({ text: 'hacked' }).eq('id', post!.id).select()
check('Author cannot update own post', !!updOwn.error || (updOwn.data?.length ?? 0) === 0, updOwn.error?.code ?? 'no rows')

const del = await a.from('posts').delete().eq('id', post!.id).select()
check('Client cannot delete posts', !!del.error || (del.data?.length ?? 0) === 0, del.error?.code ?? 'no rows')

const delVote = await a.from('votes').delete().eq('post_id', post!.id).select()
check('Client cannot delete votes', !!delVote.error || (delVote.data?.length ?? 0) === 0, delVote.error?.code ?? 'no rows')

const { data: still } = await a.from('posts').select('text').eq('id', post!.id).single()
check('Post unchanged', still?.text === 'verify: test post')

const long = await a.from('posts').insert({ text: 'x'.repeat(281), author_id: ua })
check('281-char post rejected', !!long.error, long.error?.code)

console.log(`\n${failed === 0 ? 'ALL PASSED' : failed + ' FAILED'} (test post ${post!.id} left in place; user ${ub.slice(0, 8)})`)
process.exit(failed ? 1 : 0)
