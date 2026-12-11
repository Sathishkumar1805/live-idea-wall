// cluster-themes: groups all posts into 3-5 themes with Claude and writes posts.theme.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
    const model = Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5'
    // Only needed for keys not scoped to a workspace
    const workspaceId = Deno.env.get('ANTHROPIC_WORKSPACE_ID')

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } })

    // Require a signed-in (anonymous is fine) caller so random traffic cannot burn API credits.
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: userData, error: userErr } = await admin.auth.getUser(token)
    if (userErr || !userData.user) return json({ error: 'Unauthorized' }, 401)
    if (!apiKey) return json({ error: 'ANTHROPIC_API_KEY not set' }, 500)

    const { data: posts, error: postsErr } = await admin
      .from('posts')
      .select('id, text')
      .order('created_at', { ascending: true })
      .limit(500)
    if (postsErr) throw postsErr
    if (!posts || posts.length === 0) return json({ themes: [], updated: 0 })

    const prompt = `You are grouping audience posts from a live event into themes.
Group the posts below into 3 to 5 themes (fewer only if there are fewer than 3 posts).
Each theme name must be short: 1 to 3 words, Title Case.
Every post id must be assigned to exactly one theme.

Return ONLY strict JSON, no prose, no code fences, in this exact shape:
{"assignments": {"<post id>": "<theme name>", ...}}

Posts (JSON):
${JSON.stringify(posts)}`

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        ...(workspaceId ? { 'anthropic-workspace-id': workspaceId } : {}),
      },
      body: JSON.stringify({
        model,
        max_tokens: 8000,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    if (!res.ok) {
      const detail = await res.text()
      console.error('Anthropic error', res.status, detail)
      let reason = ''
      try {
        reason = JSON.parse(detail)?.error?.message ?? ''
      } catch { /* not JSON */ }
      return json({ error: `Anthropic API error ${res.status}${reason ? ': ' + reason : ''}` }, 502)
    }
    const msg = await res.json()
    const raw: string = (msg.content ?? [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('')

    // Validate JSON
    const start = raw.indexOf('{')
    const end = raw.lastIndexOf('}')
    if (start < 0 || end < start) return json({ error: 'Model returned no JSON' }, 502)
    let parsed: unknown
    try {
      parsed = JSON.parse(raw.slice(start, end + 1))
    } catch {
      return json({ error: 'Model returned invalid JSON' }, 502)
    }
    const assignments = (parsed as { assignments?: unknown })?.assignments
    if (!assignments || typeof assignments !== 'object' || Array.isArray(assignments)) {
      return json({ error: 'JSON missing "assignments" object' }, 502)
    }

    const validIds = new Set(posts.map((p) => p.id))
    const byTheme = new Map<string, string[]>()
    for (const [id, theme] of Object.entries(assignments as Record<string, unknown>)) {
      if (!validIds.has(id) || typeof theme !== 'string') continue
      const name = theme.trim().slice(0, 40)
      if (!name) continue
      byTheme.set(name, [...(byTheme.get(name) ?? []), id])
    }
    if (byTheme.size === 0) return json({ error: 'No valid assignments' }, 502)
    if (byTheme.size > 8) return json({ error: `Too many themes (${byTheme.size})` }, 502)

    // One update per theme
    let updated = 0
    for (const [theme, ids] of byTheme) {
      const { error } = await admin.from('posts').update({ theme }).in('id', ids)
      if (error) throw error
      updated += ids.length
    }

    return json({ themes: [...byTheme.keys()], updated, total: posts.length })
  } catch (e) {
    console.error(e)
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
