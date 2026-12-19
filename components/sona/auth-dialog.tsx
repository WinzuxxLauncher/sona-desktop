'use client'

import { useState, type FormEvent } from 'react'
import { ArrowRight, Headphones, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type AuthDialogProps = {
  mode: 'signin' | 'signup'
  onModeChange: (mode: 'signin' | 'signup') => void
  onClose: () => void
}

export function AuthDialog({ mode, onModeChange, onClose }: AuthDialogProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setBusy(true)
    const supabase = createClient()

    if (mode === 'signup') {
      const normalizedUsername = username.trim().toLowerCase()
      if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
        setMessage('Ник: 3–24 символа, латинские буквы, цифры или _')
        setBusy(false)
        return
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo:
            ['localhost', '127.0.0.1'].includes(window.location.hostname)
              ? `${window.location.origin}/auth/callback`
              : process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ??
                `${window.location.origin}/auth/callback`,
          data: {
            username: normalizedUsername,
            display_name: displayName.trim() || normalizedUsername,
          },
        },
      })

      if (error) {
        setMessage(
          error.message.toLowerCase().includes('password')
            ? 'Пароль слишком простой. Используй не менее 8 символов.'
            : 'Не удалось создать аккаунт. Проверь введённые данные и попробуй другой ник.',
        )
      } else if (data.session) {
        onClose()
      } else {
        setMessage('Проверь почту и перейди по ссылке подтверждения, чтобы войти.')
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        setMessage(
          error.message.toLowerCase().includes('not confirmed')
            ? 'Сначала подтверди адрес по ссылке в письме.'
            : error.status === 400
              ? 'Неверный email или пароль.'
              : 'Не удалось выполнить вход. Попробуй позже.',
        )
      } else {
        onClose()
      }
    }

    setBusy(false)
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Закрыть окно">
          <X size={18} />
        </button>
        <div className="auth-mark"><Headphones size={21} /></div>
        <p className="eyebrow">СВОЯ ВОЛНА</p>
        <h2 id="auth-title">{mode === 'signup' ? 'Войти в ритм' : 'С возвращением'}</h2>
        <p className="auth-subtitle">
          {mode === 'signup' ? 'Создай аккаунт, чтобы слушать вместе.' : 'Войди, чтобы вернуться в свою комнату.'}
        </p>

        <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && (
            <>
              <label className="field-label" htmlFor="display-name">Как тебя называть</label>
              <input id="display-name" className="text-input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={48} placeholder="Например, Алекс" autoComplete="nickname" />
              <label className="field-label" htmlFor="username">Никнейм</label>
              <div className="input-with-prefix"><span>@</span><input id="username" value={username} onChange={(event) => setUsername(event.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24))} minLength={3} maxLength={24} placeholder="your_nickname" autoComplete="username" required /></div>
            </>
          )}
          <label className="field-label" htmlFor="email">Email</label>
          <input id="email" className="text-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          <label className="field-label" htmlFor="password">Пароль</label>
          <input id="password" className="text-input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required />
          {message && <p className="form-message" role="status">{message}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>
            {busy ? 'Подожди…' : mode === 'signup' ? 'Создать аккаунт' : 'Войти'}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'signup' ? 'Уже есть аккаунт?' : 'Впервые в Sona?'}{' '}
          <button type="button" onClick={() => { setMessage(''); onModeChange(mode === 'signup' ? 'signin' : 'signup') }}>
            {mode === 'signup' ? 'Войти' : 'Создать аккаунт'}
          </button>
        </p>
        <p className="auth-legal">Продолжая, ты соглашаешься с правилами сообщества Sona.</p>
      </section>
    </div>
  )
}
