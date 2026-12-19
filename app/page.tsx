import { SonaApp } from '@/components/sona-app'
import { createClient } from '@/lib/supabase/server'

type Profile = { id: string; username: string; display_name: string }

export default async function Page() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let profile: Profile | null = null

  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, display_name')
      .eq('id', user.id)
      .maybeSingle()
    profile = (data as Profile | null) ?? null
  }

  return <SonaApp initialUser={user ? { id: user.id, email: user.email ?? null } : null} initialProfile={profile} />
}

