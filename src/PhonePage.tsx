import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { supabase } from './supabase'
import { usePostScores } from './usePostScores'
import { ensureSession } from './session'

const MAX = 280
const COOLDOWN_MS = 10_000

export default function PhonePage() {
  const { posts, error: loadError, refetch } = usePostScores()
  const [userId, setUserId] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [lastPostAt, setLastPostAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [status, setStatus] = useState<string | null>(null)
  const [voted, setVoted] = useState<Set<string>>(new Set())
  const [voteMsg, setVoteMsg] = useState<Record<string, string>>({})

  // Anonymous sign-in on load
  useEffect(() => {
    ;(async () => {
      let uid: string
      try {
        uid = await ensureSession()
      } catch (e) {
        setAuthError(e instanceof Error ? e.message : String(e))
        return
      }
      setUserId(uid)
      const { data: mine } = await supabase.from('votes').select('post_id').eq('voter_id', uid)
      setVoted(new Set((mine ?? []).map((v) => v.post_id as string)))
    })()
  }, [])

  // Tick for cooldown display
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])

  const cooldownLeft = Math.max(0, Math.ceil((lastPostAt + COOLDOWN_MS - now) / 1000))
  const trimmed = text.trim()
  const canSubmit = !!userId && trimmed.length > 0 && trimmed.length <= MAX && cooldownLeft === 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || !userId) return
    setLastPostAt(Date.now())
    const { error } = await supabase.from('posts').insert({ text: trimmed, author_id: userId })
    if (error) {
      setStatus('Could not post: ' + error.message)
      setLastPostAt(0)
    } else {
      setText('')
      setStatus('Posted!')
      refetch()
    }
  }

  async function vote(postId: string) {
    if (!userId || voted.has(postId)) return
    setVoted((s) => new Set(s).add(postId))
    const { error } = await supabase.from('votes').insert({ post_id: postId, voter_id: userId })
    if (error) {
      if (error.code === '23505') {
        setVoteMsg((m) => ({ ...m, [postId]: 'Already voted' }))
      } else {
        setVoted((s) => {
          const n = new Set(s)
          n.delete(postId)
          return n
        })
        setVoteMsg((m) => ({ ...m, [postId]: 'Vote failed' }))
      }
    } else {
      refetch()
    }
  }

  return (
    <main className="phone">
      <header className="phone-header">
        <h1>Live Idea Wall</h1>
        <Link to="/about" className="about-link">About this app →</Link>
      </header>
      {authError && (
        <p className="error">Sign-in failed: {authError}</p>
      )}
      <form onSubmit={submit} className="composer">
        <textarea
          value={text}
          maxLength={MAX}
          onChange={(e) => {
            setText(e.target.value)
            setStatus(null)
          }}
          placeholder="Share an idea or ask a question…"
          rows={3}
        />
        <div className="composer-row">
          <span className="count">{text.length}/{MAX}</span>
          <button type="submit" disabled={!canSubmit}>
            {cooldownLeft > 0 ? `Wait ${cooldownLeft}s` : 'Submit'}
          </button>
        </div>
        {status && <p className="status">{status}</p>}
      </form>

      {loadError && <p className="error">{loadError}</p>}
      <ul className="list">
        <AnimatePresence initial={false}>
          {posts.map((p) => (
            <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="item">
              <div className="item-body">
                <p>{p.text}</p>
                {p.theme && <span className="badge">{p.theme}</span>}
                {voteMsg[p.id] && <span className="note">{voteMsg[p.id]}</span>}
              </div>
              <button
                className="vote"
                disabled={!userId || voted.has(p.id)}
                onClick={() => vote(p.id)}
                aria-label="Upvote"
              >
                ▲ {p.vote_count}
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </main>
  )
}
