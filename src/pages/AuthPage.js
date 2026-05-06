import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

export default function AuthPage() {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [role, setRole] = useState(null)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    email: '', password: '', prenom: '', nom: '',
    etude: '', ville: '', telephone: '', carte_t: '', specialites: '',
  })
  const { signIn, signUp } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  function set(k, v) { setForm(prev => ({ ...prev, [k]: v })) }

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    try {
      await signIn({ email: form.email, password: form.password })
      showToast('Connexion réussie ✓', 'success')
      navigate('/app')
    } catch (err) {
      showToast(err.message || 'Erreur de connexion', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister(e) {
    e.preventDefault()
    if (!role) { showToast('Choisissez un rôle', 'error'); return }
    if (!form.prenom || !form.nom || !form.email || !form.password) {
      showToast('Remplissez tous les champs obligatoires', 'error'); return
    }
    setLoading(true)
    try {
      const extras = {}
      if (role === 'notaire') {
        extras.etude = form.etude
        extras.ville = form.ville
        extras.telephone = form.telephone
        extras.specialites = form.specialites.split(',').map(s => s.trim()).filter(Boolean)
      }
      if (role === 'agent') {
        extras.ville = form.ville
        extras.carte_t = form.carte_t
        extras.telephone = form.telephone
      }
      await signUp({ email: form.email, password: form.password, prenom: form.prenom, nom: form.nom, role, ...extras })
      showToast('Compte créé ! Vérifiez votre email.', 'success')
      setMode('login')
    } catch (err) {
      showToast(err.message || 'Erreur lors de l\'inscription', 'error')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle = {
    width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#fff', outline: 'none',
    fontFamily: 'Syne, sans-serif', marginTop: 4, transition: 'border 0.15s',
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: 420, background: 'var(--ink2)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 40 }}>

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32, justifyContent: 'center' }}>
          <div style={{ width: 44, height: 44, background: 'var(--gold)', borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Playfair Display', serif", fontSize: 22, color: 'var(--ink)', fontWeight: 600 }}>N</div>
          <span style={{ fontSize: 22, color: '#fff', fontWeight: 500, fontFamily: 'Syne, sans-serif' }}>
            Nota<em style={{ fontStyle: 'normal', color: 'var(--gold)', fontFamily: "'Playfair Display', serif" }}>Connect</em>
          </span>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 4, marginBottom: 28 }}>
          {[['login', 'Connexion'], ['register', 'S\'inscrire']].map(([m, lbl]) => (
            <button key={m} onClick={() => setMode(m)} style={{
              flex: 1, padding: '8px 0', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: mode === m ? 'rgba(200,151,58,0.2)' : 'transparent',
              color: mode === m ? 'var(--gold)' : 'rgba(255,255,255,0.4)',
              fontFamily: 'Syne, sans-serif', fontSize: 13, fontWeight: 500, transition: 'all 0.15s',
            }}>{lbl}</button>
          ))}
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Email</label>
              <input style={inputStyle} type="email" placeholder="vous@exemple.fr" value={form.email} onChange={e => set('email', e.target.value)} required />
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Mot de passe</label>
              <input style={inputStyle} type="password" placeholder="••••••••" value={form.password} onChange={e => set('password', e.target.value)} required />
            </div>
            <button type="submit" disabled={loading} style={{
              width: '100%', background: 'var(--gold)', color: 'var(--ink)', border: 'none',
              borderRadius: 8, padding: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer',
              fontFamily: 'Syne, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              {loading ? <span className="spinner spinner-dark" /> : 'Se connecter →'}
            </button>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginTop: 16 }}>
              Pas encore de compte ?{' '}
              <span onClick={() => setMode('register')} style={{ color: 'var(--gold)', cursor: 'pointer' }}>S'inscrire</span>
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegister} style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: 4 }}>

            {/* Choix de rôle */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 10 }}>Je suis un(e) *</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                {[
                  { id: 'notaire', ico: '⚖️', lbl: 'Notaire' },
                  { id: 'agent', ico: '🏠', lbl: 'Agent Immo' },
                  { id: 'admin', ico: '🛡', lbl: 'Admin' },
                ].map(r => (
                  <div key={r.id} onClick={() => setRole(r.id)} style={{
                    padding: '10px 6px', borderRadius: 8, textAlign: 'center',
                    border: `1.5px solid ${role === r.id ? 'var(--gold)' : 'rgba(255,255,255,0.1)'}`,
                    background: role === r.id ? 'rgba(200,151,58,0.12)' : 'rgba(255,255,255,0.04)',
                    color: role === r.id ? 'var(--gold)' : 'rgba(255,255,255,0.5)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}>
                    <div style={{ fontSize: 18, marginBottom: 4 }}>{r.ico}</div>
                    <div style={{ fontSize: 11, fontWeight: 500 }}>{r.lbl}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Champs communs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
              <div>
                <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Prénom *</label>
                <input style={inputStyle} placeholder="Sophie" value={form.prenom} onChange={e => set('prenom', e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Nom *</label>
                <input style={inputStyle} placeholder="Dupont" value={form.nom} onChange={e => set('nom', e.target.value)} required />
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Email *</label>
              <input style={inputStyle} type="email" placeholder="vous@exemple.fr" value={form.email} onChange={e => set('email', e.target.value)} required />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Mot de passe *</label>
              <input style={inputStyle} type="password" placeholder="8 caractères minimum" value={form.password} onChange={e => set('password', e.target.value)} required minLength={8} />
            </div>

            {/* Champs notaire */}
            {role === 'notaire' && <>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Nom de l'étude *</label>
                <input style={inputStyle} placeholder="Étude Dupont-Bernard" value={form.etude} onChange={e => set('etude', e.target.value)} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Ville</label>
                  <input style={inputStyle} placeholder="Bordeaux" value={form.ville} onChange={e => set('ville', e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Téléphone</label>
                  <input style={inputStyle} placeholder="05 56 xx xx xx" value={form.telephone} onChange={e => set('telephone', e.target.value)} />
                </div>
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Spécialités (séparées par virgules)</label>
                <input style={inputStyle} placeholder="Vente immobilière, Bail commercial, SCI" value={form.specialites} onChange={e => set('specialites', e.target.value)} />
              </div>
            </>}

            {/* Champs agent */}
            {role === 'agent' && <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>Ville</label>
                  <input style={inputStyle} placeholder="Bordeaux" value={form.ville} onChange={e => set('ville', e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1 }}>N° Carte T</label>
                  <input style={inputStyle} placeholder="12345678" value={form.carte_t} onChange={e => set('carte_t', e.target.value)} />
                </div>
              </div>
            </>}

            <button type="submit" disabled={loading} style={{
              width: '100%', background: 'var(--gold)', color: 'var(--ink)', border: 'none',
              borderRadius: 8, padding: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer',
              fontFamily: 'Syne, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4,
            }}>
              {loading ? <span className="spinner spinner-dark" /> : 'Créer mon compte →'}
            </button>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginTop: 14 }}>
              Déjà un compte ?{' '}
              <span onClick={() => setMode('login')} style={{ color: 'var(--gold)', cursor: 'pointer' }}>Se connecter</span>
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
