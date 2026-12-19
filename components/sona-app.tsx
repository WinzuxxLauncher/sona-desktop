'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { ArrowDownLeft, ArrowRight, AudioLines, Check, ChevronRight, CircleHelp, Headphones, LogOut, Plus, Radio, Search, Sparkles, Users, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { AuthDialog } from '@/components/sona/auth-dialog'
import { RoomPlayer } from '@/components/sona/room-player'

type SessionUser = { id: string; email: string | null }
type Profile = { id: string; username: string; display_name: string }
type RoomMembership = {
  room_id: string
  role: string
  listen_rooms: { id: string; title: string; host_id: string; invite_code: string } | null
}
type FriendRequest = { id: string; sender_id: string; receiver_id: string; status: string; created_at: string }
type SearchProfile = { id: string; username: string; display_name: string }
type Member = { user_id: string; role: string; profiles: { username: string; display_name: string } | null }
type Playback = { room_id: string; track_title: string | null; artist_name: string | null; track_url: string | null; position_seconds: number; is_playing: boolean }

type SonaAppProps = { initialUser: SessionUser | null; initialProfile: Profile | null }

export function SonaApp({ initialUser, initialProfile }: SonaAppProps) {
  const supabase = useMemo(() => createClient(), [])
  const [user, setUser] = useState(initialUser)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup')
  const [activeTab, setActiveTab] = useState<'listen' | 'friends'>('listen')
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null)
  const [roomTitle, setRoomTitle] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [nicknameQuery, setNicknameQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchProfile[]>([])
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user ? { id: session.user.id, email: session.user.email ?? null } : null)
    })
    return () => data.subscription.unsubscribe()
  }, [supabase])

  const { data: profile, mutate: refreshProfile } = useSWR<Profile | null>(
    user ? `profile:${user.id}` : null,
    async () => {
      const { data, error } = await supabase.from('profiles').select('id, username, display_name').eq('id', user!.id).maybeSingle()
      if (error) throw error
      return (data as Profile | null) ?? initialProfile
    },
    { fallbackData: initialProfile?.id === user?.id ? initialProfile : undefined },
  )

  const { data: rooms = [], mutate: refreshRooms } = useSWR<RoomMembership[]>(
    user ? `rooms:${user.id}` : null,
    async () => {
      const { data, error } = await supabase.from('room_members').select('room_id, role, listen_rooms(id, title, host_id, invite_code)').eq('user_id', user!.id).order('joined_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as RoomMembership[]
    },
  )

  const { data: requests = [], mutate: refreshRequests } = useSWR<FriendRequest[]>(
    user ? `requests:${user.id}` : null,
    async () => {
      const { data, error } = await supabase.from('friend_requests').select('id, sender_id, receiver_id, status, created_at').or(`sender_id.eq.${user!.id},receiver_id.eq.${user!.id}`).order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as FriendRequest[]
    },
  )

  const activeRoom = rooms.find((membership) => membership.room_id === activeRoomId)?.listen_rooms ?? rooms[0]?.listen_rooms ?? null
  const { data: playback, mutate: refreshPlayback } = useSWR<Playback | null>(
    activeRoom ? `playback:${activeRoom.id}` : null,
    async () => {
      const { data, error } = await supabase.from('playback_states').select('room_id, track_title, artist_name, track_url, position_seconds, is_playing').eq('room_id', activeRoom!.id).maybeSingle()
      if (error) throw error
      return (data as Playback | null) ?? null
    },
  )
  const { data: members = [], mutate: refreshMembers } = useSWR<Member[]>(
    activeRoom ? `members:${activeRoom.id}` : null,
    async () => {
      const { data, error } = await supabase.from('room_members').select('user_id, role, profiles(username, display_name)').eq('room_id', activeRoom!.id).order('joined_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as unknown as Member[]
    },
  )

  useEffect(() => {
    if (!activeRoom) return
    const channel = supabase
      .channel(`sona-room-${activeRoom.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playback_states', filter: `room_id=eq.${activeRoom.id}` }, () => void refreshPlayback())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${activeRoom.id}` }, () => void refreshMembers())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [activeRoom?.id, refreshMembers, refreshPlayback, supabase])

  const acceptedRequests = requests.filter((request) => request.status === 'accepted')
  const incomingRequests = requests.filter((request) => request.status === 'pending' && request.receiver_id === user?.id)
  const outgoingRequests = requests.filter((request) => request.status === 'pending' && request.sender_id === user?.id)
  const relatedProfileIds = useMemo(
    () => [...new Set(requests.flatMap((request) => [request.sender_id, request.receiver_id]).filter((id) => id !== user?.id))].sort(),
    [requests, user?.id],
  )
  const { data: relatedProfiles = [] } = useSWR<Profile[]>(
    relatedProfileIds.length ? `related-profiles:${relatedProfileIds.join(',')}` : null,
    async () => {
      const { data, error } = await supabase.from('profiles').select('id, username, display_name').in('id', relatedProfileIds)
      if (error) throw error
      return (data ?? []) as Profile[]
    },
  )

  async function openAuth(mode: 'signin' | 'signup') {
    setAuthMode(mode)
    setAuthOpen(true)
  }

  async function signOut() {
    await supabase.auth.signOut()
    setActiveRoomId(null)
    setSearchResults([])
  }

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setWorking(true)
    setNotice('')
    const { data, error } = await supabase.rpc('create_listen_room', { room_title: roomTitle.trim() })
    if (error) setNotice('Не получилось создать комнату. Попробуй другое название.')
    else {
      const roomId = data as string
      setRoomTitle('')
      setActiveRoomId(roomId)
      await refreshRooms()
      setNotice('Комната создана. Поделись кодом с друзьями.')
    }
    setWorking(false)
  }

  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorking(true)
    setNotice('')
    const { data, error } = await supabase.rpc('join_listen_room', { room_invite_code: inviteCode.trim().toUpperCase() })
    if (error) setNotice('Код не найден. Проверь его и попробуй ещё раз.')
    else {
      setActiveRoomId(data as string)
      setInviteCode('')
      await refreshRooms()
      setNotice('Ты присоединился к комнате.')
    }
    setWorking(false)
  }

  async function searchPeople(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorking(true)
    const query = nicknameQuery.trim().replace(/[^a-zA-Z0-9_]/g, '')
    if (query.length < 3) {
      setSearchResults([])
      setNotice('Введи минимум 3 символа никнейма.')
      setWorking(false)
      return
    }
    const { data, error } = await supabase.from('profiles').select('id, username, display_name').ilike('username', `%${query}%`).neq('id', user!.id).limit(8)
    if (error) setNotice('Не удалось найти пользователей. Попробуй позже.')
    else {
      setSearchResults((data ?? []) as SearchProfile[])
      setNotice(data?.length ? '' : 'Совпадений пока нет.')
    }
    setWorking(false)
  }

  async function addFriend(profileId: string) {
    setWorking(true)
    const { error } = await supabase.from('friend_requests').insert({ sender_id: user!.id, receiver_id: profileId })
    if (error) setNotice('Запрос уже отправлен или не получилось его отправить.')
    else {
      setNotice('Запрос в друзья отправлен.')
      await refreshRequests()
    }
    setWorking(false)
  }

  async function respondToFriend(requestId: string, status: 'accepted' | 'rejected') {
    const { error } = await supabase.from('friend_requests').update({ status }).eq('id', requestId)
    if (error) setNotice('Не получилось обновить запрос.')
    else await refreshRequests()
  }

  async function togglePlayback() {
    if (!activeRoom || !playback) return
    const { error } = await supabase.from('playback_states').update({ is_playing: !playback.is_playing, updated_at: new Date().toISOString() }).eq('room_id', activeRoom.id)
    if (error) setNotice('Не удалось обновить состояние комнаты.')
    else await refreshPlayback()
  }

  async function setTrack(title: string, artist: string, url: string) {
    if (!activeRoom) return
    const { error } = await supabase.from('playback_states').update({ track_title: title, artist_name: artist, track_url: url || null, updated_at: new Date().toISOString() }).eq('room_id', activeRoom.id)
    if (error) setNotice('Не удалось обновить трек. Проверь, что ты ведущий комнаты.')
    else await refreshPlayback()
  }

  const memberIds = useMemo(() => new Set(members.map((member) => member.user_id)), [members])
  const selectedIsHost = Boolean(user && activeRoom && activeRoom.host_id === user.id)

  if (!user) {
    return (
      <main className="landing-shell">
        <header className="landing-nav">
          <a className="brand" href="#top" aria-label="Sona, главная"><span className="brand-glyph"><AudioLines size={21} /></span><span>sona</span></a>
          <div className="landing-nav-actions"><span className="nav-note"><span className="live-dot" /> ТВОИ ЛЮДИ. ТВОЯ ВОЛНА.</span><button className="ghost-button" type="button" onClick={() => void openAuth('signin')}>Войти</button></div>
        </header>
        <section className="landing-hero" id="top">
          <div className="hero-copy">
            <div className="eyebrow hero-eyebrow"><span className="live-dot" /> СЛУШАЙТЕ ВМЕСТЕ, ГДЕ БЫ ВЫ НИ БЫЛИ</div>
            <h1>Музыка ближе,<br /><span>когда вы вместе.</span></h1>
            <p className="hero-description">Создай комнату, позови друзей и оставайтесь на одной волне. Один выбирает трек — остальные подключаются.</p>
            <div className="hero-actions"><button className="primary-button" type="button" onClick={() => void openAuth('signup')}>Создать аккаунт <ArrowRight size={17} /></button><button className="quiet-link" type="button" onClick={() => void openAuth('signin')}>У меня уже есть аккаунт</button></div>
            <div className="hero-proof"><div className="proof-avatars"><span>А</span><span>М</span><span>К</span><span>+</span></div><p>Твоя компания — твоя частота</p></div>
          </div>
          <div className="hero-art" aria-label="Предпросмотр комнаты прослушивания">
            <div className="art-topline"><span><span className="live-dot" /> ПРИМЕР КОМНАТЫ</span><span>04 СЛУШАЮТ</span></div>
            <div className="hero-record"><img src="/sona-cover.png" alt="Иллюстрация музыкальной волны Sona" /><div className="record-center"><AudioLines size={28} /></div></div>
            <div className="art-track"><div><strong>Твоя волна</strong><span>Автор · Sona Sessions</span></div><span className="equalizer" aria-hidden="true"><i /><i /><i /><i /><i /></span></div>
            <div className="art-people"><div className="person-pill"><span className="mini-avatar avatar-blue">А</span> alex слушает</div><div className="person-pill"><span className="mini-avatar avatar-lilac">М</span> mila рядом</div><div className="person-pill person-status">Синхронная комната <Check size={13} /></div></div>
            <div className="art-glow" aria-hidden="true" />
          </div>
        </section>
        <section className="landing-features" aria-label="Возможности Sona">
          <div className="feature-item"><span className="feature-icon"><Users size={18} /></span><div><h2>Найди своих</h2><p>Добавляй друзей по никнейму</p></div><ChevronRight size={16} /></div>
          <div className="feature-item"><span className="feature-icon"><Radio size={18} /></span><div><h2>Одна комната</h2><p>Ведущий делится музыкой и управляет</p></div><ChevronRight size={16} /></div>
          <div className="feature-item"><span className="feature-icon"><Headphones size={18} /></span><div><h2>Твоя громкость</h2><p>Настраивай звук только для себя</p></div><ChevronRight size={16} /></div>
        </section>
        <footer className="landing-footer"><span>SONA · СЛУШАЙТЕ РЯДОМ</span><span>Музыка воспроизводится через выбранный сервис</span></footer>
        {authOpen && <AuthDialog mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthOpen(false)} />}
      </main>
    )
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand sidebar-brand" href="#home"><span className="brand-glyph"><AudioLines size={21} /></span><span>sona</span></a>
        <div className="side-section-label">ПРОСТРАНСТВО</div>
        <nav className="side-nav" aria-label="Основная навигация">
          <button className={`side-link ${activeTab === 'listen' ? 'side-link-active' : ''}`} type="button" onClick={() => setActiveTab('listen')}><Radio size={18} /> Комнаты <span className="nav-count">{rooms.length}</span></button>
          <button className={`side-link ${activeTab === 'friends' ? 'side-link-active' : ''}`} type="button" onClick={() => setActiveTab('friends')}><Users size={18} /> Друзья <span className="nav-count">{acceptedRequests.length}</span></button>
        </nav>
        <div className="side-section-label side-rooms-label">ТВОИ КОМНАТЫ <button type="button" aria-label="Создать комнату" onClick={() => setActiveTab('listen')}><Plus size={15} /></button></div>
        <div className="side-room-list">
          {rooms.slice(0, 5).map((membership) => membership.listen_rooms && <button className={`side-room ${activeRoom?.id === membership.room_id ? 'side-room-active' : ''}`} key={membership.room_id} onClick={() => { setActiveRoomId(membership.room_id); setActiveTab('listen') }} type="button"><span className="room-dot"><Radio size={14} /></span><span>{membership.listen_rooms.title}</span></button>)}
          {rooms.length === 0 && <p className="side-empty">Комнаты появятся здесь</p>}
        </div>
        <div className="sidebar-bottom"><div className="sidebar-help"><CircleHelp size={16} /><span>Команды синхронизируются, музыку каждый открывает у себя</span></div><div className="user-card"><span className="profile-avatar">{(profile?.display_name ?? 'S').slice(0, 1).toUpperCase()}</span><div className="user-card-copy"><strong>{profile?.display_name ?? 'Участник Sona'}</strong><span>@{profile?.username ?? 'profile'}</span></div><button className="icon-button signout-button" type="button" onClick={() => void signOut()} aria-label="Выйти"><LogOut size={16} /></button></div></div>
      </aside>

      <section className="main-area">
        <header className="app-header"><div className="breadcrumb"><span>SONA</span><ChevronRight size={14} /><strong>{activeTab === 'listen' ? 'Комнаты' : 'Друзья'}</strong></div><div className="header-right"><span className="online-indicator"><span className="live-dot" /> СЕЙЧАС НА СВЯЗИ</span><button className="header-avatar" type="button" onClick={() => setActiveTab('friends')} aria-label="Открыть друзей">{(profile?.display_name ?? 'S').slice(0, 1).toUpperCase()}</button></div></header>
        <div className="content-area">
          {notice && <div className="notice" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Закрыть уведомление"><X size={15} /></button></div>}
          {activeTab === 'listen' ? (
            <>
              <div className="page-heading"><div><p className="eyebrow">СРЕДА, ГДЕ МУЗЫКА ОБЪЕДИНЯЕТ</p><h1>Твоя комната<span className="heading-period">.</span></h1><p className="page-subtitle">Привет, {profile?.display_name ?? 'друг'}. Кто сегодня на твоей волне?</p></div><div className="heading-status"><span className="status-ring"><Radio size={17} /></span><span><strong>{rooms.length ? `${rooms.length} комнаты` : 'Тихий эфир'}</strong><small>{rooms.length ? 'доступны тебе' : 'создай первую'}</small></span></div></div>
              <div className="room-layout">
                <div className="player-column">
                  {activeRoom ? <RoomPlayer room={activeRoom} playback={playback ?? null} members={members} userId={user.id} isHost={selectedIsHost} onToggle={() => void togglePlayback()} onSetTrack={setTrack} /> : <section className="empty-room"><span className="empty-room-icon"><Radio size={24} /></span><p className="eyebrow">ЭФИР ПОКА НЕ НАЧАЛСЯ</p><h2>Тишина — тоже начало.</h2><p>Создай комнату или присоединись по коду приглашения. Когда появится ведущий, вы сможете управлять одной волной вместе.</p><button className="text-action" type="button" onClick={() => setActiveTab('friends')}>Позвать друзей <ArrowRight size={15} /></button></section>}
                  <div className="provider-note"><Sparkles size={16} /><p><strong>Про Яндекс Музыку</strong><span>Sona синхронизирует состояние и ссылку на трек. Сам звук открывается в Яндекс Музыке у каждого участника отдельно — общий аудиопоток стороннее приложение не передаёт.</span></p><a href="https://music.yandex.ru" target="_blank" rel="noreferrer">Открыть сервис <ArrowRight size={14} /></a></div>
                </div>
                <aside className="room-tools">
                  <section className="tool-card create-card"><div className="tool-card-head"><span className="tool-icon"><Plus size={17} /></span><span className="eyebrow">НОВАЯ ВОЛНА</span></div><h2>Создать комнату</h2><p>Ты станешь ведущим и сможешь менять трек.</p><form onSubmit={createRoom}><label className="sr-only" htmlFor="room-title">Название комнаты</label><input id="room-title" className="text-input" value={roomTitle} onChange={(event) => setRoomTitle(event.target.value)} maxLength={64} placeholder="Например, вечерний чилл" required /><button className="secondary-button" type="submit" disabled={working}>Создать комнату <ArrowRight size={15} /></button></form></section>
                  <section className="tool-card join-card"><div className="tool-card-head"><span className="tool-icon"><ArrowDownLeft size={17} /></span><span className="eyebrow">УЖЕ ЕСТЬ КОД?</span></div><h2>Зайти к друзьям</h2><p>Введи код, который прислал ведущий.</p><form className="join-form" onSubmit={joinRoom}><label className="sr-only" htmlFor="invite-code">Код комнаты</label><input id="invite-code" className="text-input code-input" value={inviteCode} onChange={(event) => setInviteCode(event.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10))} maxLength={10} placeholder="КОД-КОМНАТЫ" required /><button className="icon-submit" type="submit" disabled={working} aria-label="Присоединиться"><ArrowRight size={17} /></button></form></section>
                  <section className="mini-friends"><div className="mini-friends-title"><h2>Друзья</h2><button type="button" onClick={() => setActiveTab('friends')}>Все <ChevronRight size={14} /></button></div><p>{acceptedRequests.length ? `${acceptedRequests.length} человека на твоей волне` : 'Добавь друзей по никнейму — и зови их слушать вместе.'}</p><button className="add-friend-link" type="button" onClick={() => setActiveTab('friends')}><span><Plus size={14} /></span> Найти друга</button></section>
                </aside>
              </div>
              <div className="recent-section"><div className="section-heading"><div><p className="eyebrow">БЫСТРЫЙ ДОСТУП</p><h2>Твои комнаты</h2></div><span className="subtle">{rooms.length} сохранено</span></div>
                {rooms.length ? <div className="room-list">{rooms.map((membership) => membership.listen_rooms && <button className={`room-row ${activeRoom?.id === membership.room_id ? 'room-row-active' : ''}`} key={membership.room_id} type="button" onClick={() => setActiveRoomId(membership.room_id)}><span className="room-row-art"><AudioLines size={18} /></span><span className="room-row-copy"><strong>{membership.listen_rooms.title}</strong><small>{membership.role === 'host' ? 'Твоя комната · ведущий' : 'Комната друзей'}</small></span><span className="room-row-live"><span className="live-dot" /> В эфире</span><ChevronRight size={16} /></button>)}</div> : <p className="empty-list">Когда ты создашь или откроешь комнату, она появится здесь.</p>}
              </div>
            </>
          ) : (
            <section className="friends-page"><div className="page-heading"><div><p className="eyebrow">ТВОИ ЛЮДИ, ТВОЯ ВОЛНА</p><h1>Друзья<span className="heading-period">.</span></h1><p className="page-subtitle">Находи друзей по никнейму и приглашай их в комнаты.</p></div><div className="heading-status"><span className="status-ring"><Users size={17} /></span><span><strong>{acceptedRequests.length} друзей</strong><small>на твоей волне</small></span></div></div>
              <section className="friend-search-card"><p className="eyebrow">ПОИСК ПО НИКНЕЙМУ</p><h2>Кого позовём?</h2><p className="tool-description">Ищи по уникальному нику, например <span>@mila_wave</span>.</p><form className="friend-search-form" onSubmit={searchPeople}><Search size={18} /><label className="sr-only" htmlFor="nickname-search">Найти человека по никнейму</label><input id="nickname-search" value={nicknameQuery} onChange={(event) => setNicknameQuery(event.target.value)} minLength={3} maxLength={24} placeholder="Введи никнейм" /><button className="primary-button" type="submit" disabled={working}>Найти <ArrowRight size={16} /></button></form>
                {searchResults.length > 0 && <div className="search-results">{searchResults.map((result) => { const isFriend = acceptedRequests.some((request) => request.sender_id === result.id || request.receiver_id === result.id); const pending = requests.some((request) => request.status === 'pending' && (request.sender_id === result.id || request.receiver_id === result.id)); return <div className="person-result" key={result.id}><span className="profile-avatar">{result.display_name.slice(0, 1).toUpperCase()}</span><div><strong>{result.display_name}</strong><small>@{result.username}</small></div>{isFriend ? <span className="friend-badge"><Check size={14} /> В друзьях</span> : pending ? <span className="subtle">Запрос отправлен</span> : <button className="secondary-button compact-button" type="button" onClick={() => void addFriend(result.id)}><Plus size={15} /> Добавить</button>}</div>})}</div>}
              </section>
              <div className="friends-grid"><section className="friend-list-card"><div className="section-heading"><div><p className="eyebrow">ТВОЯ КОМПАНИЯ</p><h2>Друзья</h2></div><span className="count-pill">{acceptedRequests.length}</span></div>{acceptedRequests.length ? <div className="people-list">{acceptedRequests.map((request) => { const friendId = request.sender_id === user.id ? request.receiver_id : request.sender_id; const friend = relatedProfiles.find((person) => person.id === friendId); return <div className="person-result" key={request.id}><span className="profile-avatar">{(friend?.display_name ?? 'S').slice(0, 1).toUpperCase()}</span><div><strong>{friend?.display_name ?? 'Друг Sona'}</strong><small>{friend ? `@${friend.username}` : 'На связи в Sona'}</small></div><span className={memberIds.has(friendId) ? 'presence-online' : 'presence-offline'}>{memberIds.has(friendId) ? 'В комнате' : 'Не в сети'}</span></div>})}</div> : <div className="friends-empty"><Users size={21} /><p>Пока нет друзей в Sona.</p><span>Найди человека по нику — и отправь запрос.</span></div>}</section>
                <section className="friend-list-card"><div className="section-heading"><div><p className="eyebrow">ОЖИДАЮТ ОТВЕТА</p><h2>Запросы</h2></div><span className="count-pill">{incomingRequests.length + outgoingRequests.length}</span></div>{incomingRequests.length || outgoingRequests.length ? <div className="people-list">{incomingRequests.map((request) => { const sender = relatedProfiles.find((person) => person.id === request.sender_id); return <div className="person-result" key={request.id}><span className="profile-avatar">{(sender?.display_name ?? 'S').slice(0, 1).toUpperCase()}</span><div><strong>{sender?.display_name ?? 'Новый слушатель'}</strong><small>{sender ? `@${sender.username}` : 'Хочет добавить тебя'}</small></div><button className="icon-button accept-button" type="button" aria-label="Принять запрос" onClick={() => void respondToFriend(request.id, 'accepted')}><Check size={17} /></button><button className="icon-button reject-button" type="button" aria-label="Отклонить запрос" onClick={() => void respondToFriend(request.id, 'rejected')}><X size={17} /></button></div>})}{outgoingRequests.map((request) => { const recipient = relatedProfiles.find((person) => person.id === request.receiver_id); return <div className="person-result" key={request.id}><span className="profile-avatar">{(recipient?.display_name ?? 'S').slice(0, 1).toUpperCase()}</span><div><strong>{recipient?.display_name ?? 'Запрос отправлен'}</strong><small>{recipient ? `@${recipient.username}` : 'Ждём подтверждения'}</small></div><span className="subtle">В ожидании</span></div>})}</div> : <div className="friends-empty"><Check size={21} /><p>Нет ожидающих запросов</p><span>Новые приглашения появятся здесь.</span></div>}</section></div>
            </section>
          )}
          <footer className="app-footer"><span>SONA · СЛУШАЙТЕ РЯДОМ</span><span>Каждый слушает музыку через свой аккаунт сервиса</span></footer>
        </div>
      </section>
      {authOpen && <AuthDialog mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthOpen(false)} />}
    </main>
  )
}
