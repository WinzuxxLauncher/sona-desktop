import { createClient } from '@/lib/supabase/server'
import { NextResponse, type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const next = request.nextUrl.searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && next.startsWith('/') && !next.startsWith('//')) {
      return NextResponse.redirect(new URL(next, request.nextUrl.origin))
    }
  }

  return NextResponse.redirect(new URL('/?auth=callback-error', request.nextUrl.origin))
}
