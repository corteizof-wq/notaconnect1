import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useNavigate } from 'react-router-dom'

export default function Topbar({ role, activePage, onNavigate, navItems = [], unreadCount = 0 }) {
  const { profile, signOut } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showNotifs, setShowNotifs] = useState(false)
  const [statusOn, setStatusOn] = useState(true)

  const initiales = profile ? `${profile.prenom?.[0] || ''}${profile.nom?.[0] || ''}`.toUpperCase() : '?'

  async function handleSignOut() {
    await signOut()
    navigate('/login')
    showToast('Déconnecté')
  }

  const topbarClass = {
    notaire: 'topbar topbar-notaire',
    agent: 'topbar topbar-agent',
    admin: 'topbar topbar-admin',
  }[role] || 'topbar topbar-public'

  const navBtnClass = {
    notaire: 'tb-nav-btn tb-nav-btn-light',
    agent: 'tb-nav-btn tb-nav-btn-teal',
    admin: 'tb-nav-btn tb-nav-btn-dark',
  }[role] || 'tb-nav-btn'

  const avatarClass = {
    notaire: 'tb-avatar tb-avatar-gold',
    agent: 'tb-avatar tb-avatar-white',
    admin: 'tb-avatar tb-avatar-admin',
  }[role] || 'tb-avatar tb-avatar-gold'

  const logoMark = role === 'agent' ? 'tb-logo-mark tb-logo-mark-white' : 'tb-logo-mark tb-logo-mark-gold'
  const logoText = role === 'agent' || role === 'notaire' || role === 'admin' ? 'tb-logo-text tb-logo-text-light' : 'tb-logo-text tb-logo-text-dark'

  const badgeStyle = {
    notaire: { background: 'rgba(200,151,58,0.15)', border: '1px solid rgba(200,151,58,0.3)', color: 'var(--gold2)' },
    agent: { background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.9)' },
    admin: { background: 'rgba(192,56,56,0.15)', border: '1px solid rgba(192,56,56,0.3)', color: '#E05050' },
  }[role] || {}

  const badgeLabel = { notaire: 'Espace Notaire', agent: 'Espace Agent', admin: 'ADMIN' }[role] || ''

  return (
    <div className={topbarClass}>
      {/* Logo */}
      <div className="tb-logo">
        <div className={logoMark} style={{ fontFamily: "'Playfair Display', serif" }}>N</div>
        <span className={logoText} style={{ fontFamily: 'Syne, sans-serif' }}>
          Nota<em style={{ fontStyle: 'normal', color: role === 'agent' ? 'rgba(255,255,255,0.7)' : 'var(--gold)', fontFamily: "'Playfair Display', serif" }}>Connect</em>
        </span>
        <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, fontWeight: 600, letterSpacing: 0.4, ...badgeStyle }}>{badgeLabel}</span>
      </div>

      {/* Nav centrale */}
      <div className="tb-nav">
        {navItems.map(item => (
          <button
            key={item.id}
            className={`${navBtnClass}${activePage === item.id ? ' active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
            {item.badge > 0 && <span style={{ background: 'var(--red)', color: '#fff', fontSize: 9, padding: '1px 5px', borderRadius: 20, fontWeight: 700 }}>{item.badge}</span>}
          </button>
        ))}
      </div>

      {/* Right */}
      <div className="tb-right">
        {/* Status (notaire only) */}
        {role === 'notaire' && (
          <button
            onClick={() => setStatusOn(!statusOn)}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 500,
              padding: '3px 10px', borderRadius: 20, border: 'none', cursor: 'pointer', fontFamily: 'Syne, sans-serif',
              background: statusOn ? 'rgba(26,122,74,0.2)' : 'rgba(230,126,34,0.18)',
              border: `1px solid ${statusOn ? 'rgba(26,122,74,0.3)' : 'rgba(230,126,34,0.3)'}`,
              color: statusOn ? '#2ECC71' : '#E67E22',
            }}
          >
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: statusOn ? '#2ECC71' : '#E67E22' }} />
            {statusOn ? 'Disponible' : 'Occupé'}
          </button>
        )}

        {/* Notif */}
        <div style={{ position: 'relative' }}>
          <button className="tb-notif-btn" onClick={() => setShowNotifs(!showNotifs)}>
            🔔
            {unreadCount > 0 && <div className="tb-notif-dot" />}
          </button>
          {showNotifs && (
            <div style={{
              position: 'absolute', top: 44, right: 0, width: 300,
              background: role === 'admin' ? '#1A2130' : '#fff',
              border: `1px solid ${role === 'admin' ? 'rgba(255,255,255,0.1)' : 'var(--silverxlt)'}`,
              borderRadius: 12, boxShadow: 'var(--sh-lg)', zIndex: 300, overflow: 'hidden',
            }}>
              <div style={{ padding: '12px 16px', borderBottom: `1px solid ${role === 'admin' ? 'rgba(255,255,255,0.07)' : 'var(--silverxlt)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: role === 'admin' ? '#E8ECF0' : 'var(--ink)' }}>Notifications</span>
                <button onClick={() => setShowNotifs(false)} style={{ background: 'none', border: 'none', fontSize: 14, cursor: 'pointer', color: 'var(--silver)' }}>✕</button>
              </div>
              {unreadCount === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: 12, color: 'var(--silver)' }}>Aucune nouvelle notification</div>
              ) : (
                <div style={{ padding: '10px 16px', fontSize: 12, color: role === 'admin' ? '#E8ECF0' : 'var(--ink)' }}>
                  {unreadCount} message{unreadCount > 1 ? 's' : ''} non lu{unreadCount > 1 ? 's' : ''}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Avatar / menu */}
        <div style={{ position: 'relative' }}>
          <button className={avatarClass} onClick={() => setShowUserMenu(!showUserMenu)}>
            {initiales}
          </button>
          {showUserMenu && (
            <div style={{
              position: 'absolute', top: 44, right: 0, width: 220,
              background: role === 'admin' ? '#1A2130' : '#fff',
              border: `1px solid ${role === 'admin' ? 'rgba(255,255,255,0.1)' : 'var(--silverxlt)'}`,
              borderRadius: 12, boxShadow: 'var(--sh-lg)', zIndex: 300, overflow: 'hidden',
            }}>
              <div style={{ padding: '14px 16px', borderBottom: `1px solid ${role === 'admin' ? 'rgba(255,255,255,0.07)' : 'var(--silverxlt)'}` }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: role === 'admin' ? '#E8ECF0' : 'var(--ink)' }}>{profile?.prenom} {profile?.nom}</div>
                <div style={{ fontSize: 11, color: 'var(--silver)', marginTop: 2 }}>{profile?.email}</div>
              </div>
              {[
                { icon: '👤', label: 'Mon profil', page: role === 'notaire' ? 'profil' : role === 'agent' ? 'profil' : null },
                { icon: '⚙️', label: 'Paramètres', page: role === 'admin' ? 'settings' : null },
              ].filter(i => i.page).map(item => (
                <div key={item.page} onClick={() => { onNavigate(item.page); setShowUserMenu(false) }} style={{
                  padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10,
                  cursor: 'pointer', fontSize: 12, color: role === 'admin' ? '#E8ECF0' : 'var(--ink)',
                  transition: 'background 0.12s',
                }}
                  onMouseEnter={e => e.currentTarget.style.background = role === 'admin' ? 'rgba(255,255,255,0.04)' : 'var(--cream)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <span>{item.icon}</span>{item.label}
                </div>
              ))}
              <div style={{ borderTop: `1px solid ${role === 'admin' ? 'rgba(255,255,255,0.07)' : 'var(--silverxlt)'}` }}>
                <div onClick={handleSignOut} style={{
                  padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10,
                  cursor: 'pointer', fontSize: 12, color: 'var(--red)', transition: 'background 0.12s',
                }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--redlt)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <span>←</span> Déconnexion
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
