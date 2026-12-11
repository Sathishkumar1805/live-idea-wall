import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import QRCode from 'qrcode'
import { supabase } from './supabase'
import { usePostScores } from './usePostScores'
import { ensureSession } from './session'

const AUTO_MS = 30_000

export default function ScreenPage() {
  const { posts, error } = usePostScores()
  const [qr, setQr] = useState('')
  const [grouping, setGrouping] = useState(false)
  const [groupMsg, setGroupMsg] = useState<string | null>(null)
  const lastRunCount = useRef(0)
  const postCount = useRef(0)
  postCount.current = posts.length

  const phoneUrl = window.location.origin + '/'

  useEffect(() => {
    QRCode.toDataURL(phoneUrl, { width: 320, margin: 1 }).then(setQr).catch(() => setQr(''))
  }, [phoneUrl])

  const group = useCallback(async () => {
    if (grouping) return
    setGrouping(true)
    setGroupMsg('Grouping…')
    const countAtStart = postCount.current
    try {
      await ensureSession()
      const { data, error } = await supabase.functions.invoke('cluster-themes', { body: {} })
      if (error) throw error
      lastRunCount.current = countAtStart
      setGroupMsg(`Grouped into ${data?.themes?.length ?? '?'} themes`)
    } catch (e) {
      // A failed run must not break the screen
      setGroupMsg('Grouping failed, will retry')
      console.error(e)
    } finally {
      setGrouping(false)
    }
  }, [grouping])

  // Auto-run every 30s, only when there are new posts since last run
  useEffect(() => {
    const t = setInterval(() => {
      if (postCount.current > lastRunCount.current) group()
    }, AUTO_MS)
    return () => clearInterval(t)
  }, [group])

  return (
    <main className="screen">
      <header className="screen-header">
        <div>
          <h1>Live Idea Wall</h1>
          <p className="counter">{posts.length} posts</p>
        </div>
        <div className="screen-actions">
          <button onClick={group} disabled={grouping || posts.length === 0}>
            Group into themes
          </button>
          {groupMsg && <span className="group-msg">{groupMsg}</span>}
        </div>
      </header>
      {error && <p className="error">{error}</p>}
      <ol className="screen-list">
        <AnimatePresence initial={false}>
          {posts.map((p, i) => (
            <motion.li
              key={p.id}
              layout
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="screen-item"
            >
              <span className="rank">{i + 1}</span>
              <div className="screen-body">
                <p>{p.text}</p>
                {p.theme && <span className="badge big">{p.theme}</span>}
              </div>
              <span className="votes">▲ {p.vote_count}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {qr && (
        <aside className="qr">
          <img src={qr} alt="QR code for phone page" />
          <span>Scan to post</span>
        </aside>
      )}
    </main>
  )
}
