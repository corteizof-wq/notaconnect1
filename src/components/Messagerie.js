import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/supabase'

export default function Messagerie({ role }) {
  const { user, profile } = useAuth()
  const { showToast } = useToast()
  const [convs, setConvs] = useState([])
  const [selConv, setSelConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const bottomRef = useRef(null)
  const subRef = useRef(null)

  const isDark = role === 'admin'
  const bubbleMeCls = { notaire: 'bubble bubble-me-notaire', agent: 'bubble bubble-me-agent', admin: 'bubble bubble-me-admin' }[role] || 'bubble bubble-me-agent'

  useEffect(() => {
    loadConvs()
    // Abonnement temps réel
    subRef.current = db.subscribeToMessages(user.id, () => {
      loadConvs()
      if (selConv) loadMessages(selConv.id)
    })
    return () => { if (subRef.current) subRef.current.unsubscribe() }
  }, [user.id])

  useEffect(() => {
    if (selConv) {
      loadMessages(selConv.id)
      db.markMessagesRead(user.id, selConv.id)
    }
  }, [selConv])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function loadConvs() {
    try {
      const data = await db.getConversations(user.id)
      setConvs(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  async function loadMessages(otherId) {
    try {
      const data = await db.getMessages(user.id, otherId)
      setMessages(data)
    } catch (e) { console.error(e) }
  }

  async function handleSend() {
    if (!text.trim() || !selConv) return
    setSending(true)
    try {
      await db.sendMessage(user.id, selConv.id, text.trim())
      setText('')
      await loadMessages(selConv.id)
      await loadConvs()
    } catch (e) {
      showToast('Erreur envoi message', 'error')
    } finally {
      setSending(false)
    }
  }

  function fmtTime(ts) {
    try {
      const d = new Date(ts)
      return d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0')
    } catch { return '' }
  }

  const sectionBg = isDark ? '#13181F' : '#fff'
  const borderColor = isDark ? 'rgba(255,255,255,0.07)' : 'var(--silverxlt)'
  const textColor = isDark ? '#E8ECF0' : 'var(--ink)'
  const subColor = isDark ? 'rgba(139,149,165,0.7)' : 'var(--silver)'
  const inputBg = isDark ? 'rgba(255,255,255,0.05)' : '#fff'
  const inputBorder = isDark ? 'rgba(255,255,255,0.1)' : 'var(--silverxlt)'
  const sendBg = { notaire: 'var(--ink)', agent: 'var(--teal)', admin: 'var(--gold)' }[role] || 'var(--teal)'
  const sendColor = role === 'admin' ? 'var(--ink)' : '#fff'

  const initiales = (name = '') => name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
  const avatarBg = ['#C8973A', '#0E6B6B', '#1A4A7A', '#1A7A4A', '#B86820']

  return (
    <div className="page-enter">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
        <div>
          <div className={`page-title${isDark ? ' page-title-dark' : ''}`}>Messages</div>
          <div className={`page-sub${isDark ? ' page-sub-dark' : ''}`}>Communication directe avec vos contacts</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', borderRadius: 12, overflow: 'hidden', border: `1px solid ${borderColor}`, height: 480, background: sectionBg }}>

        {/* Liste conversations */}
        <div style={{ borderRight: `1px solid ${borderColor}`, overflowY: 'auto', background: sectionBg }}>
          {loading && (
            <div style={{ padding: 24, textAlign: 'center', color: subColor }}>
              <div className={`spinner${isDark ? '' : ' spinner-dark'}`} style={{ margin: '0 auto' }} />
            </div>
          )}
          {!loading && convs.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: subColor }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>💬</div>
              Aucune conversation
            </div>
          )}
          {convs.map((c, idx) => {
            const unread = c.lastMsg?.to_id === user.id && !c.lastMsg?.read
            return (
              <div key={c.id} onClick={() => setSelConv(c)} style={{
                padding: '12px 14px', cursor: 'pointer', display: 'flex', gap: 9, alignItems: 'center',
                background: selConv?.id === c.id ? (isDark ? 'rgba(255,255,255,0.04)' : 'var(--cream)') : 'transparent',
                borderBottom: `1px solid ${borderColor}`, transition: 'background 0.12s',
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: avatarBg[idx % avatarBg.length], color: '#fff',
                  fontSize: 13, fontWeight: 600, fontFamily: "'Playfair Display', serif",
                }}>{initiales(c.name)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: textColor }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: subColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                    {c.lastMsg?.text?.slice(0, 40) || '...'}
                  </div>
                </div>
                {unread && <span style={{ background: 'var(--red)', color: '#fff', fontSize: 10, padding: '1px 6px', borderRadius: 20, fontWeight: 700, flexShrink: 0 }}>!</span>}
              </div>
            )
          })}
        </div>

        {/* Zone chat */}
        <div style={{ display: 'flex', flexDirection: 'column', background: sectionBg }}>
          {!selConv ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: subColor, fontSize: 12 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>💬</div>
                Sélectionnez une conversation
              </div>
            </div>
          ) : <>
            {/* Header */}
            <div style={{ padding: '12px 16px', borderBottom: `1px solid ${borderColor}`, display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, fontFamily: "'Playfair Display', serif", color: 'var(--ink)' }}>
                {initiales(selConv.name)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: textColor }}>{selConv.name}</div>
                <div style={{ fontSize: 11, color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div style={{ width: 6, height: 6, background: 'var(--green)', borderRadius: '50%' }} />En ligne
                </div>
              </div>
            </div>

            {/* Messages */}
            <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {messages.length === 0 && (
                <div style={{ textAlign: 'center', padding: '30px 0', fontSize: 12, color: subColor }}>Commencez la conversation…</div>
              )}
              {messages.map(m => {
                const isMe = m.from_id === user.id
                return (
                  <div key={m.id} style={{ display: 'flex', gap: 7, alignItems: 'flex-end', flexDirection: isMe ? 'row-reverse' : 'row' }}>
                    {!isMe && (
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, fontFamily: "'Playfair Display', serif", color: 'var(--ink)', flexShrink: 0 }}>
                        {initiales(selConv.name)}
                      </div>
                    )}
                    <div>
                      <div className={isMe ? bubbleMeCls : 'bubble bubble-them'}>{m.text}</div>
                      <div className="bubble-time">{fmtTime(m.created_at)}</div>
                    </div>
                  </div>
                )
              })}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div style={{ padding: '10px 14px', borderTop: `1px solid ${borderColor}`, display: 'flex', gap: 8, flexShrink: 0 }}>
              <input
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
                placeholder="Votre message…"
                style={{
                  flex: 1, border: `1px solid ${inputBorder}`, borderRadius: 8, padding: '8px 12px',
                  fontSize: 12, fontFamily: 'Syne, sans-serif', outline: 'none',
                  background: inputBg, color: textColor, transition: 'border 0.15s',
                }}
              />
              <button onClick={handleSend} disabled={sending || !text.trim()} style={{
                background: sendBg, color: sendColor, border: 'none', borderRadius: 8,
                padding: '8px 16px', fontSize: 12, fontWeight: 500, fontFamily: 'Syne, sans-serif',
                cursor: 'pointer', opacity: (sending || !text.trim()) ? 0.5 : 1,
              }}>
                {sending ? '…' : 'Envoyer'}
              </button>
            </div>
          </>}
        </div>
      </div>
    </div>
  )
}
