# Live Idea Wall

A realtime audience wall for ideas and questions. People scan a QR code, post from their phone and upvote other posts. A big screen shows posts ranked by votes, updating live. Claude groups the posts into 3–5 themes.

- **Phone page:** https://live-idea-wall-mocha.vercel.app/
- **Big screen:** https://live-idea-wall-mocha.vercel.app/screen

## Demo script (about 5 minutes)

1. **Before the session:** open `/screen` full-screen on the projector (press F11 or Ctrl+Cmd+F). Check that the QR code is in the top-right corner.
2. **Show the QR code.** "Scan this with your phone camera. No app and no login needed."
3. **Ask the room to post.** "Post one idea or question, up to 280 characters." New posts appear on the big screen within a second, and the post counter goes up.
4. **Ask the room to vote.** "Tap ▲ on the posts you agree with. One vote per post." Watch the list reorder live.
5. **Press "Group into themes".** Claude reads every post and adds a theme badge to each one. After that it runs again by itself every 30 seconds, but only when new posts have arrived.
6. **Close:** read out the top 3 posts and the themes.

## Stack

- Vite, React and TypeScript, with framer-motion for the reordering animation and `qrcode` for the QR code. Plain CSS.
- Supabase: Postgres, anonymous auth, RLS, Realtime and one Edge Function (`cluster-themes`).
- Hosted on Vercel.

## How it works

- `posts` and `votes` tables. The primary key `(post_id, voter_id)` enforces one vote per person per post.
- The `post_scores` view returns posts with their vote counts, sorted by votes.
- RLS: anyone can read. Signed-in users (anonymous sign-in counts) can insert posts and votes only as themselves. No client can update or delete: there are no policies for it and the grants are revoked.
- Both pages subscribe to Realtime changes on `posts` and `votes`, and refetch `post_scores` 300 ms after the last change.
- `cluster-themes` reads all posts using the service role key and asks Claude for strict JSON (`{"assignments": {"<post id>": "<theme>"}}`). It checks the JSON, then writes `posts.theme`. The function rejects callers who aren't signed in. The Anthropic key exists only as a Supabase secret and is never sent to the browser.

## Setup from scratch

```bash
npm install
cp .env.example .env.local          # fill in the URL and anon key from the Supabase dashboard
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --remote
npx supabase functions deploy cluster-themes
npx supabase secrets set ANTHROPIC_API_KEY=<key>
# Optional: ANTHROPIC_MODEL (default claude-sonnet-5-5)
# Optional: ANTHROPIC_WORKSPACE_ID (only for keys not scoped to a workspace)
npm run dev                         # http://localhost:5173 and /screen
```

In the Supabase dashboard:
- Turn on **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
- Raise **Authentication → Rate Limits → anonymous sign-ins** to about 1000 per hour, because a whole room shares one Wi-Fi IP address.

## Scripts

These need the service role key or anon key in your shell. Never put the service role key in `.env.local`.

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed    # 15 demo posts and votes
SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run verify          # live end-to-end checks
npm run typecheck && npm run build
```

`verify` checks the following:
- A vote in one session reaches a second session via Realtime within about 1 s.
- A second vote on the same post is rejected with `23505`.
- A user can't vote as someone else.
- No client can update or delete posts or votes (`42501`).
- Posts over 280 characters are rejected.

## Resetting before a live session

Clear the demo posts in the Supabase SQL editor: `delete from posts;` (votes are deleted with them).
