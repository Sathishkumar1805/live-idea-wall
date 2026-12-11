import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type PostScore } from './supabase'

/** Loads post_scores and refetches (debounced 300ms) on any Realtime change to posts or votes. */
export function usePostScores() {
  const [posts, setPosts] = useState<PostScore[]>([])
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const refetch = useCallback(async () => {
    const { data, error } = await supabase
      .from('post_scores')
      .select('*')
      .order('vote_count', { ascending: false })
      .order('created_at', { ascending: true })
    if (error) setError(error.message)
    else {
      setError(null)
      setPosts(data ?? [])
    }
  }, [])

  const scheduleRefetch = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(refetch, 300)
  }, [refetch])

  useEffect(() => {
    refetch()
    const channel = supabase
      .channel('wall-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, scheduleRefetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'votes' }, scheduleRefetch)
      .subscribe()
    return () => {
      if (timer.current) clearTimeout(timer.current)
      supabase.removeChannel(channel)
    }
  }, [refetch, scheduleRefetch])

  return { posts, error, refetch }
}
