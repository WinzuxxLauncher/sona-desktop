'use client'

import { useState, type FormEvent } from 'react'
import { Check, Copy, ExternalLink, Headphones, Pause, Play, Radio, Volume2 } from 'lucide-react'

type PlaybackState = {
  room_id: string
  track_title: string | null
  artist_name: string | null
  track_url: string | null
  position_seconds: number
  is_playing: boolean
}

type Member = {
  user_id: string
  role: string
  profiles: { username: string; display_name: string } | null
}

type RoomPlayerProps = {
  room: { id: string; title: string; invite_code: string }
  playback: PlaybackState | null
  members: Member[]
  userId: string
  isHost: boolean
  onToggle: () => void
  onSetTrack: (title: string, artist: string, url: string) => Promise<void>
}

export function RoomPlayer({ room, playback, members, userId, isHost, onToggle, onSetTrack }: RoomPlayerProps) {
  const [volume, setVolume] = useState(72)
  const [copied, setCopied] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [title, setTitle] = useState(playback?.track_title ?? '')
  const [artist, setArtist] = useState(playback?.artist_name ?? '')
  const [trackUrl, setTrackUrl] = useState(playback?.track_url ?? '')
  const [trackError, setTrackError] = useState('')
  const activeTitle = playback?.track_title || 'Выбери трек для комнаты'
  const activeArtist = playback?.artist_name || 'Пока здесь тихо — самое время включить музыку'

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(room.invite_code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  async function saveTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTrackError('')
    if (trackUrl.trim()) {
      try {
        const parsedUrl = new URL(trackUrl)
        if (parsedUrl.protocol !== 'https:') throw new Error('Invalid URL')
      } catch {
        setTrackError('Ссылка должна начинаться с https://')
        return
      }
    }
    await onSetTrack(title.trim(), artist.trim(), trackUrl.trim())
    setEditOpen(false)
  }

  return (
    <section className="room-stage" aria-label={`Комната ${room.title}`}>
      <div className="room-stage-top">
        <div>
          <p className="eyebrow">КОМНАТА СЛУШАНИЯ</p>
          <h2>{room.title}</h2>
        </div>
        <button className="invite-chip" onClick={copyInvite} type="button" aria-label="Скопировать код приглашения">
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? 'Скопировано' : room.invite_code}</span>
        </button>
      </div>

      <div className="now-playing">
        <div className="cover-frame">
          <img src="/sona-cover.png" alt="Обложка музыкальной комнаты Sona" />
          <div className={`sound-orbit ${playback?.is_playing ? 'is-playing' : ''}`} aria-hidden="true">
            <span /><span /><span />
          </div>
        </div>
        <div className="track-info">
          <div className="live-label"><span className="live-dot" /> ОБЩАЯ ВОЛНА <span className="divider-dot">·</span> {members.length} СЛУШАЮТ</div>
          <h3>{activeTitle}</h3>
          <p>{activeArtist}</p>
          <div className={`waveform ${playback?.is_playing ? 'waveform-active' : ''}`} aria-label={playback?.is_playing ? 'Музыка играет' : 'Воспроизведение на паузе'}>
            {Array.from({ length: 36 }, (_, index) => <span key={index} style={{ '--bar': `${10 + ((index * 17 + 11) % 29)}px`, '--delay': `${(index % 8) * -0.12}s` } as React.CSSProperties} />)}
          </div>
          <div className="track-controls">
            {isHost ? (
              <button className="play-button" type="button" onClick={onToggle} aria-label={playback?.is_playing ? 'Пауза для комнаты' : 'Воспроизвести для комнаты'}>
                {playback?.is_playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
              </button>
            ) : (
              <div className="listener-status"><Headphones size={17} /> Ведущий управляет музыкой</div>
            )}
            <div className="volume-control">
              <Volume2 size={17} />
              <input aria-label="Личная громкость" type="range" min="0" max="100" value={volume} onChange={(event) => setVolume(Number(event.target.value))} style={{ '--range-value': `${volume}%` } as React.CSSProperties} />
              <span>{volume}</span>
            </div>
          </div>
          <p className="sync-caption"><Radio size={14} /> Команды комнаты синхронизируются · громкость только у тебя</p>
          {playback?.track_url && <a className="provider-link" href={playback.track_url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Открыть источник музыки</a>}
          {isHost && <button className="text-action" type="button" onClick={() => setEditOpen((value) => !value)}>{editOpen ? 'Скрыть настройки трека' : 'Указать трек для комнаты'}</button>}
        </div>
      </div>

      {editOpen && isHost && (
        <form className="track-editor" onSubmit={saveTrack}>
          <div className="editor-heading"><span>Сейчас играет</span><span className="subtle">Ссылка откроется у каждого отдельно</span></div>
          <input className="text-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Название трека" required />
          <input className="text-input" value={artist} onChange={(event) => setArtist(event.target.value)} maxLength={80} placeholder="Исполнитель" />
          <input className="text-input" type="url" value={trackUrl} onChange={(event) => setTrackUrl(event.target.value)} placeholder="Ссылка на Яндекс Музыку или другой источник" />
          {trackError && <p className="form-message" role="alert">{trackError}</p>}
          <button className="secondary-button" type="submit">Обновить комнату</button>
        </form>
      )}

      <div className="room-footer">
        <div className="member-stack" aria-label={`${members.length} участников в комнате`}>
          {members.slice(0, 5).map((member) => <span className={`member-avatar ${member.user_id === userId ? 'member-you' : ''}`} key={member.user_id} title={member.profiles?.display_name ?? 'Участник'}>{(member.profiles?.display_name ?? 'S').slice(0, 1).toUpperCase()}</span>)}
          {members.length > 5 && <span className="member-more">+{members.length - 5}</span>}
        </div>
        <div className="room-footnote">{isHost ? 'Ты ведущий — выбирай музыку и управляй комнатой' : 'Ты слушаешь вместе с ведущим'}</div>
      </div>
    </section>
  )
}
