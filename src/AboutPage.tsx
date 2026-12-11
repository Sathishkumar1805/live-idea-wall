import { Link } from 'react-router-dom'

const steps = [
  { n: '1', title: 'Scan', body: 'The audience scans the QR code on the big screen. The phone page opens with no app and no sign-up.' },
  { n: '2', title: 'Post & vote', body: 'Anyone can post an idea or question (up to 280 characters) and upvote others, one vote per person per post.' },
  { n: '3', title: 'Watch it rank', body: 'The big screen ranks posts by votes and reorders itself live, within about a second of each vote.' },
  { n: '4', title: 'Find the themes', body: 'Press "Group into themes" and Claude sorts every post into 3–5 themes, shown as a badge on each post.' },
]

const uses = ['Conference talks and Q&A', 'Team all-hands', 'Workshops and retros', 'Meetups and hackathons', 'Classrooms']

const stack = [
  { name: 'Supabase Postgres', body: 'posts and votes tables, plus a post_scores view that ranks posts by vote count.' },
  { name: 'Row-level security', body: 'Anyone can read. Users can only post and vote as themselves. Nobody can edit or delete from the browser.' },
  { name: 'Anonymous auth', body: 'Every phone gets a private anonymous identity automatically, which enforces one vote per post.' },
  { name: 'Realtime', body: 'Both screens subscribe to changes on posts and votes, so the wall updates without refreshing.' },
  { name: 'Edge Function + Claude', body: 'cluster-themes asks Claude for strict JSON themes, checks it and saves each theme. The API key never reaches the browser.' },
  { name: 'React + Vite on Vercel', body: 'A mobile-first phone page and a large-text big-screen page with animated reordering.' },
]

export default function AboutPage() {
  return (
    <main className="about">
      <section className="about-hero">
        <p className="eyebrow">Built at Supabase Builder Day Austin</p>
        <h1>Live Idea Wall</h1>
        <p className="lede">
          A live idea and question wall for any room. The audience posts from their phones, votes for the best ideas,
          and watches the ranking change on the big screen in real time. Then Claude groups everything into themes.
        </p>
        <div className="cta">
          <Link to="/" className="btn">Post an idea</Link>
          <Link to="/screen" className="btn ghost">Open the big screen</Link>
          <a href="https://github.com/Sathishkumar1805/live-idea-wall" className="btn ghost" target="_blank" rel="noreferrer">
            View the code
          </a>
        </div>
      </section>

      <section>
        <h2>How it works</h2>
        <div className="steps">
          {steps.map((s) => (
            <div key={s.n} className="card">
              <span className="step-n">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Why it helps</h2>
        <p>
          The loudest people usually ask the questions in the room. A live wall lets everyone take part, including
          quiet people, and the votes show what most of the room cares about. Grouping by theme turns a long list of
          posts into a short summary the speaker can act on straight away.
        </p>
        <ul className="chips">
          {uses.map((u) => <li key={u}>{u}</li>)}
        </ul>
      </section>

      <section>
        <h2>How it's built</h2>
        <div className="stack">
          {stack.map((s) => (
            <div key={s.name} className="card">
              <h3>{s.name}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="about-footer">
        Built by Sathishkumar Krishnan with Claude Code ·{' '}
        <a href="https://github.com/Sathishkumar1805/live-idea-wall" target="_blank" rel="noreferrer">GitHub</a>
      </footer>
    </main>
  )
}
