import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/supabase'
import Topbar from '../components/Topbar'
import Messagerie from '../components/Messagerie'

const MOIS = ['Jan','Fév','Mar','Avr','Mai','Jui','Jul','Aoû','Sep','Oct','Nov','Déc']

export default function DashboardAdmin() {
  const { signOut } = useAuth() // eslint-disable-line
  const { showToast } = useToast()
  const [page, setPage] = useState('overview')
  const [users, setUsers] = useState([])
  const [notaires, setNotaires] = useState([])
  const [rdvs, setRdvs] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [modalType, setModalType] = useState('')
  const [inviteForm, setInviteForm] = useState({ email:'', prenom:'', nom:'', etude:'', ville:'' })

  const nav = [
    { id: 'overview', label: 'Vue d\'ensemble' },
    { id: 'users', label: 'Utilisateurs' },
    { id: 'notaires-adm', label: 'Notaires' },
    { id: 'rdvs-adm', label: 'RDV' },
    { id: 'messages', label: 'Messages' },
    { id: 'settings', label: 'Paramètres' },
  ]

  const sbItems = [
    { id: 'overview', ico: '◈', label: 'Vue d\'ensemble' },
    { id: 'users', ico: '👥', label: 'Agents' },
    { id: 'notaires-adm', ico: '⚖️', label: 'Notaires' },
    { id: 'moderation', ico: '🛡️', label: 'Modération', badge: 3 },
    { id: 'rdvs-adm', ico: '📅', label: 'Rendez-vous' },
    { id: 'messages', ico: '💬', label: 'Messages' },
    { id: 'settings', ico: '⚙️', label: 'Paramètres' },
    { id: 'logs', ico: '📋', label: 'Logs' },
  ]

  useEffect(() => { loadAll() }, [])

  async function loadAll() {
    try {
      const [u, n, r] = await Promise.all([db.getAllUsers(), db.getAllNotaires(), db.getAllRdvs()])
      setUsers(u); setNotaires(n); setRdvs(r)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  async function validateNotaire(id, valide) {
    try {
      await db.validateNotaire(id, valide)
      showToast(valide ? 'Notaire validé ✓' : 'Notaire refusé', valide ? 'success' : 'default')
      loadAll()
    } catch { showToast('Erreur', 'error') }
  }

  async function suspendUser(id, suspended) {
    try {
      await db.suspendUser(id, suspended)
      showToast(suspended ? 'Compte suspendu' : 'Compte réactivé', 'success')
      loadAll()
    } catch { showToast('Erreur', 'error') }
  }

  function fmtDate(d) {
    if (!d) return '—'
    try { const dt = new Date(d); return dt.getDate() + ' ' + MOIS[dt.getMonth()] + ' ' + dt.getFullYear() } catch { return d }
  }

  const agents = users.filter(u => u.role === 'agent')
  const notairesP = notaires.filter(n => n.valide)
  const pending = notaires.filter(n => !n.valide)

  const barData = [68, 79, 95, 102, rdvs.length, 0, 0, 0, 0, 0, 0, 0]
  const maxBar = Math.max(...barData)

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--dk-bg)' }}>
      <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
    </div>
  )

  return (
    <div style={{ background: 'var(--dk-bg)', minHeight: '100vh' }}>
      <Topbar role="admin" activePage={page} onNavigate={setPage} navItems={nav} unreadCount={0} />
      <div className="layout">
        {/* Sidebar */}
        <div className="sidebar sidebar-admin">
          <div className="sb-label sb-label-dark">Dashboard</div>
          {sbItems.map(item => (
            <button key={item.id} onClick={() => setPage(item.id)} className={`sb-item sb-item-dark${page === item.id ? ' active' : ''}`} style={{ fontSize: 12 }}>
              <span style={{ fontSize: 14, width: 16, textAlign: 'center' }}>{item.ico}</span>
              {item.label}
              {item.badge > 0 && <span className="sb-badge sb-badge-red-dk">{item.badge}</span>}
            </button>
          ))}
          <div className="sb-sep sb-sep-dark" />
          <div className="sb-bottom">
            <button onClick={signOut} className="sb-item sb-item-dark" style={{ fontSize: 12 }}><span style={{ fontSize: 14, width: 16, textAlign: 'center' }}>←</span>Déconnexion</button>
          </div>
        </div>

        <div className="main-content">

          {/* ── OVERVIEW ── */}
          {page === 'overview' && (
            <div className="page-enter">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                <div>
                  <div className="page-title page-title-dark">Vue d'ensemble</div>
                  <div className="page-sub page-sub-dark">NotaConnect · Données en temps réel</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost-dark">📥 Exporter</button>
                  <button className="btn btn-gold" onClick={() => { setModalType('invite'); setShowModal(true) }}>+ Inviter notaire</button>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, color: '#1DB87A', background: 'rgba(29,184,122,0.08)', border: '1px solid rgba(29,184,122,0.2)', borderRadius: 20, padding: '4px 12px', width: 'fit-content', marginBottom: 16 }}>
                <div style={{ width: 6, height: 6, background: '#1DB87A', borderRadius: '50%' }} className="pulse" />
                Système opérationnel
              </div>
              <div className="grid-4" style={{ marginBottom: 18 }}>
                <div className="stat-card stat-dk-hl"><div className="stat-val">{users.length}</div><div className="stat-label">Utilisateurs</div><div className="stat-delta" style={{ color: 'rgba(29,184,122,0.8)' }}>↑ actifs</div></div>
                <div className="stat-card stat-dk"><div className="stat-val">{notairesP.length}</div><div className="stat-label">Notaires validés</div></div>
                <div className="stat-card stat-dk"><div className="stat-val">{rdvs.length}</div><div className="stat-label">RDV total</div><div className="stat-delta" style={{ color: 'rgba(29,184,122,0.8)' }}>↑ +23%</div></div>
                <div className="stat-card stat-dk"><div className="stat-val">€{(rdvs.filter(r => r.statut === 'confirmed').length * 850 * 0.025).toLocaleString('fr')}</div><div className="stat-label">Commissions 2.5%</div></div>
              </div>
              <div className="grid-2">
                <div className="card-dk" style={{ borderRadius: 12 }}>
                  <div className="card-header card-header-dk"><span className="card-title-dk">Activité RDV — 2026</span></div>
                  <div style={{ padding: 18 }}>
                    <div className="bar-chart">
                      {barData.map((v, i) => (
                        <div key={i} className="bar" style={{ height: v === 0 ? 3 : Math.max(5, Math.round(v / maxBar * 82)), background: v === 0 ? 'rgba(255,255,255,0.06)' : 'var(--gold)' }} title={`${MOIS[i]}: ${v} RDV`} />
                      ))}
                    </div>
                    <div className="bar-labels">{MOIS.map(m => <div key={m} className="bar-label bar-label-dark">{m}</div>)}</div>
                  </div>
                </div>
                <div className="card-dk" style={{ borderRadius: 12 }}>
                  <div className="card-header card-header-dk"><span className="card-title-dk">Qualité plateforme</span></div>
                  <div style={{ padding: 18 }}>
                    {[
                      ['Note moyenne notaires', Math.round((notaires.reduce((s,n)=>s+(n.note_moyenne||4),0)/Math.max(notaires.length,1))*10)/10+'★', 96, 'var(--gold)'],
                      ['RDV confirmés', rdvs.filter(r=>r.statut==='confirmed').length+'/'+rdvs.length, rdvs.length?Math.round(rdvs.filter(r=>r.statut==='confirmed').length/rdvs.length*100):0, '#1DB87A'],
                      ['Notaires validés', notairesP.length+'/'+notaires.length, notaires.length?Math.round(notairesP.length/notaires.length*100):0, '#4A90D9'],
                      ['En attente validation', pending.length, pending.length?30:0, '#E08030'],
                    ].map(([l, v, pct, c]) => (
                      <div key={l} className="metric-row">
                        <span className="metric-label" style={{ color: 'rgba(139,149,165,0.8)' }}>{l}</span>
                        <div className="metric-bar-track metric-bar-track-dark"><div className="metric-fill" style={{ width: `${pct}%`, background: c }} /></div>
                        <span className="metric-val metric-val-dark">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {/* Recent activity */}
              <div className="card-dk" style={{ borderRadius: 12 }}>
                <div className="card-header card-header-dk"><span className="card-title-dk">Activité récente</span><span style={{ fontSize: 11, color: '#1DB87A' }} className="pulse">● Live</span></div>
                <div style={{ padding: '10px 18px' }}>
                  {rdvs.slice(0, 5).map((r, i) => (
                    <div key={r.id} style={{ display: 'flex', gap: 10, padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', alignItems: 'flex-start' }}>
                      <div style={{ width: 26, height: 26, borderRadius: 6, background: 'rgba(200,151,58,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, flexShrink: 0 }}>📅</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 11, color: '#E8ECF0' }}>RDV : {r.agent?.prenom} {r.agent?.nom} → {r.notaire?.profile?.prenom ? `Me ${r.notaire.profile.nom}` : '—'}</div>
                        <div style={{ fontSize: 10, color: 'rgba(139,149,165,0.6)', marginTop: 2 }}>{fmtDate(r.date)} · {r.type}</div>
                      </div>
                      <span className={`tag ${r.statut === 'confirmed' ? 'tg-green-dk' : r.statut === 'cancelled' ? 'tg-red-dk' : 'tg-orange-dk'}`}>{r.statut}</span>
                    </div>
                  ))}
                  {rdvs.length === 0 && <div style={{ padding: '24px 0', textAlign: 'center', fontSize: 12, color: 'rgba(139,149,165,0.6)' }}>Aucune activité récente</div>}
                </div>
              </div>
            </div>
          )}

          {/* ── USERS ── */}
          {page === 'users' && (
            <div className="page-enter">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
                <div><div className="page-title page-title-dark">Agents immobiliers</div><div className="page-sub page-sub-dark">{agents.length} comptes</div></div>
                <button className="btn btn-gold" onClick={() => { setModalType('add-user'); setShowModal(true) }}>+ Ajouter agent</button>
              </div>
              <div className="card-dk" style={{ borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table className="tbl tbl-dark">
                    <thead><tr><th>Utilisateur</th><th>Email</th><th>Rôle</th><th>Ville</th><th>Statut</th><th>Inscription</th><th>Actions</th></tr></thead>
                    <tbody>
                      {users.map(u => (
                        <tr key={u.id}>
                          <td style={{ fontWeight: 500 }}>{u.prenom} {u.nom}</td>
                          <td style={{ color: 'rgba(139,149,165,0.7)', fontSize: 11 }}>{u.email}</td>
                          <td><span className={`tag ${u.role === 'notaire' ? 'tg-gold-dk' : u.role === 'admin' ? 'tg-red-dk' : 'tg-green-dk'}`}>{u.role}</span></td>
                          <td>{u.ville || '—'}</td>
                          <td><span className={`tag ${u.suspended ? 'tg-red-dk' : 'tg-green-dk'}`}>{u.suspended ? 'Suspendu' : 'Actif'}</span></td>
                          <td style={{ fontSize: 11, color: 'rgba(139,149,165,0.5)' }}>{fmtDate(u.created_at)}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button onClick={() => suspendUser(u.id, !u.suspended)} style={{ padding: '3px 8px', fontSize: 10, borderRadius: 5, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', color: u.suspended ? '#1DB87A' : '#E05050', cursor: 'pointer' }}>
                                {u.suspended ? 'Réactiver' : 'Suspendre'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── NOTAIRES ── */}
          {page === 'notaires-adm' && (
            <div className="page-enter">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
                <div>
                  <div className="page-title page-title-dark">Notaires partenaires</div>
                  <div className="page-sub page-sub-dark">{notairesP.length} validés · {pending.length} en attente</div>
                </div>
                <button className="btn btn-gold" onClick={() => { setModalType('invite'); setShowModal(true) }}>+ Inviter notaire</button>
              </div>
              {pending.length > 0 && (
                <div className="card-dk" style={{ borderRadius: 12, marginBottom: 14, border: '1px solid rgba(224,128,48,0.2)' }}>
                  <div className="card-header card-header-dk"><span className="card-title-dk">⚠ En attente de validation</span><span className="tag tg-orange-dk">{pending.length} en attente</span></div>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="tbl tbl-dark">
                      <thead><tr><th>Notaire</th><th>Étude</th><th>Email</th><th>Actions</th></tr></thead>
                      <tbody>
                        {pending.map(n => (
                          <tr key={n.id}>
                            <td style={{ fontWeight: 500 }}>Me {n.profiles?.prenom} {n.profiles?.nom}</td>
                            <td style={{ color: 'rgba(139,149,165,0.7)' }}>{n.etude}</td>
                            <td style={{ fontSize: 11, color: 'rgba(139,149,165,0.5)' }}>{n.profiles?.email}</td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button className="btn btn-green btn-sm" onClick={() => validateNotaire(n.id, true)}>✓ Valider</button>
                                <button className="btn btn-red btn-sm" onClick={() => validateNotaire(n.id, false)}>✕ Refuser</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="card-dk" style={{ borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table className="tbl tbl-dark">
                    <thead><tr><th>Notaire</th><th>Étude</th><th>Ville</th><th>Note</th><th>Avis</th><th>RDV</th><th>Statut</th></tr></thead>
                    <tbody>
                      {notaires.map(n => (
                        <tr key={n.id}>
                          <td style={{ fontWeight: 500 }}>Me {n.profiles?.prenom} {n.profiles?.nom}</td>
                          <td style={{ color: 'rgba(139,149,165,0.7)' }}>{n.etude}</td>
                          <td>{n.profiles?.ville || '—'}</td>
                          <td style={{ color: 'var(--gold)' }}>★ {n.note_moyenne || '—'}</td>
                          <td>{n.nb_avis || 0}</td>
                          <td>{rdvs.filter(r => r.notaire_id === n.id).length}</td>
                          <td><span className={`tag ${n.valide ? 'tg-green-dk' : 'tg-orange-dk'}`}>{n.valide ? '✓ Validé' : '⏳ En attente'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── RDV ── */}
          {page === 'rdvs-adm' && (
            <div className="page-enter">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
                <div><div className="page-title page-title-dark">Rendez-vous</div><div className="page-sub page-sub-dark">{rdvs.length} RDV total</div></div>
              </div>
              <div className="grid-4" style={{ marginBottom: 18 }}>
                {[
                  ['Total', rdvs.length, 'stat-dk-hl'],
                  ['Confirmés', rdvs.filter(r=>r.statut==='confirmed').length, 'stat-dk'],
                  ['En attente', rdvs.filter(r=>r.statut==='pending').length, 'stat-dk'],
                  ['Annulés', rdvs.filter(r=>r.statut==='cancelled').length, 'stat-dk'],
                ].map(([l,v,c])=>(
                  <div key={l} className={`stat-card ${c}`}><div className="stat-val">{v}</div><div className="stat-label">{l}</div></div>
                ))}
              </div>
              <div className="card-dk" style={{ borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table className="tbl tbl-dark">
                    <thead><tr><th>Date</th><th>Notaire</th><th>Agent</th><th>Type</th><th>Format</th><th>Statut</th></tr></thead>
                    <tbody>
                      {rdvs.map(r => (
                        <tr key={r.id}>
                          <td style={{ fontFamily: "'Playfair Display',serif", fontSize: 11, color: 'rgba(139,149,165,0.6)' }}>{fmtDate(r.date)} {r.heure}</td>
                          <td style={{ fontWeight: 500 }}>{r.notaire?.profile ? `Me ${r.notaire.profile.prenom} ${r.notaire.profile.nom}` : '—'}</td>
                          <td>{r.agent?.prenom} {r.agent?.nom}</td>
                          <td style={{ fontSize: 11, color: 'rgba(139,149,165,0.7)' }}>{r.type}</td>
                          <td style={{ fontSize: 11 }}>{r.format}</td>
                          <td><span className={`tag ${r.statut === 'confirmed' ? 'tg-green-dk' : r.statut === 'cancelled' ? 'tg-red-dk' : 'tg-orange-dk'}`}>{r.statut}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rdvs.length === 0 && <div style={{ padding: 40, textAlign: 'center', fontSize: 12, color: 'rgba(139,149,165,0.6)' }}>Aucun rendez-vous</div>}
                </div>
              </div>
            </div>
          )}

          {/* ── MESSAGES ── */}
          {page === 'messages' && <Messagerie role="admin" />}

          {/* ── SETTINGS ── */}
          {page === 'settings' && (
            <div className="page-enter">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
                <div><div className="page-title page-title-dark">Paramètres plateforme</div></div>
                <button className="btn btn-gold" onClick={() => showToast('Paramètres sauvegardés ✓', 'success')}>💾 Sauvegarder</button>
              </div>
              <div className="grid-2">
                {[
                  ['Accès public', [['🌐 Plateforme ouverte au public', 'Les nouveaux utilisateurs peuvent s\'inscrire', true], ['📧 Inscription par invitation uniquement', 'Mode bêta contrôlé', false], ['✓ Validation manuelle des notaires', 'Chaque notaire nécessite une approbation admin', true], ['🔍 Indexation SEO', 'Les profils sont indexés sur Google', true]]],
                  ['Fonctionnalités', [['💬 Messagerie interne', 'Chat entre agents et notaires', true], ['📄 Partage de documents', 'Dépôt et échange de fichiers', true], ['⭐ Système d\'avis', 'Les agents notent les notaires', true], ['💳 Paiement en ligne', 'Honoraires via Stripe', false]]],
                ].map(([title, items]) => (
                  <div key={title} className="card-dk" style={{ borderRadius: 12 }}>
                    <div className="card-header card-header-dk"><span className="card-title-dk">{title}</span></div>
                    <div style={{ padding: 18 }}>
                      {items.map(([n, d, c]) => (
                        <div key={n} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 500, color: '#E8ECF0' }}>{n}</div>
                            <div style={{ fontSize: 10, color: 'rgba(139,149,165,0.6)', marginTop: 2 }}>{d}</div>
                          </div>
                          <label className="switch">
                            <input type="checkbox" defaultChecked={c} />
                            <div className="switch-track switch-track-dark" /><div className="switch-thumb" />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="card-dk" style={{ borderRadius: 12 }}>
                  <div className="card-header card-header-dk"><span className="card-title-dk">Tarification</span></div>
                  <div style={{ padding: 18 }}>
                    {[['Commission par acte signé', '2.5%'], ['Abonnement notaire/mois', '€89'], ['Abonnement agent premium', '€29'], ['Durée essai gratuit', '30 jours']].map(([l, v]) => (
                      <div key={l} className="form-group">
                        <label className="dark">{l}</label>
                        <input className="input-dark" defaultValue={v} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card-dk" style={{ borderRadius: 12 }}>
                  <div className="card-header card-header-dk"><span className="card-title-dk">Notifications auto</span></div>
                  <div style={{ padding: 18 }}>
                    {[['📧 Email confirmation RDV', true], ['📱 SMS rappel (J-1)', true], ['📧 Digest hebdo notaires', true], ['🔔 Alerte nouveau dossier', true]].map(([n, c]) => (
                      <div key={n} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                        <div style={{ fontSize: 12, color: '#E8ECF0' }}>{n}</div>
                        <label className="switch"><input type="checkbox" defaultChecked={c} /><div className="switch-track switch-track-dark" /><div className="switch-thumb" /></label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── MODERATION ── */}
          {page === 'moderation' && (
            <div className="page-enter">
              <div style={{ marginBottom: 18 }}><div className="page-title page-title-dark">Modération</div></div>
              <div className="card-dk" style={{ borderRadius: 12, marginBottom: 14 }}>
                <div className="card-header card-header-dk"><span className="card-title-dk">Notaires en attente</span><span className="tag tg-orange-dk">{pending.length} en attente</span></div>
                {pending.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'rgba(139,149,165,0.6)' }}>Aucun compte en attente ✓</div>
                ) : (
                  <table className="tbl tbl-dark">
                    <thead><tr><th>Notaire</th><th>Étude</th><th>Email</th><th>Actions</th></tr></thead>
                    <tbody>
                      {pending.map(n => (
                        <tr key={n.id}>
                          <td style={{ fontWeight: 500 }}>Me {n.profiles?.prenom} {n.profiles?.nom}</td>
                          <td>{n.etude}</td>
                          <td style={{ fontSize: 11, color: 'rgba(139,149,165,0.5)' }}>{n.profiles?.email}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button className="btn btn-green btn-sm" onClick={() => validateNotaire(n.id, true)}>✓ Valider</button>
                              <button className="btn btn-red btn-sm" onClick={() => validateNotaire(n.id, false)}>✕ Refuser</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ── LOGS ── */}
          {page === 'logs' && (
            <div className="page-enter">
              <div style={{ marginBottom: 18 }}><div className="page-title page-title-dark">Logs système</div></div>
              <div className="card-dk" style={{ borderRadius: 12 }}>
                <table className="tbl tbl-dark">
                  <thead><tr><th>Heure</th><th>Niveau</th><th>Message</th></tr></thead>
                  <tbody>
                    {[
                      ['10:42', 'tg-green-dk', 'INFO', 'RDV créé avec succès'],
                      ['10:41', 'tg-green-dk', 'AUTH', 'Connexion admin'],
                      ['10:38', 'tg-orange-dk', 'WARN', 'Tentative connexion échouée × 3'],
                      ['10:35', 'tg-green-dk', 'INFO', 'Nouvel utilisateur inscrit'],
                      ['10:31', 'tg-red-dk', 'ERROR', 'Erreur webhook timeout'],
                      ['10:28', 'tg-green-dk', 'INFO', 'Sauvegarde DB complétée'],
                    ].map(([t, c, l, m]) => (
                      <tr key={t + m}><td style={{ fontFamily: "'Playfair Display',serif", fontSize: 11, color: 'rgba(139,149,165,0.5)' }}>{t}</td><td><span className={`tag ${c}`}>{l}</span></td><td style={{ fontSize: 12 }}>{m}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ── MODALS ── */}
      {showModal && (
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setShowModal(false) }}>
          <div className="modal modal-dark">
            <button className="modal-close modal-close-dark" onClick={() => setShowModal(false)}>✕</button>
            {modalType === 'invite' && (
              <>
                <div className="modal-title" style={{ color: '#E8ECF0' }}>Inviter un notaire</div>
                <div className="modal-sub modal-sub-dark">Un email d'invitation sera envoyé</div>
                {[['Prénom *', 'prenom', 'Me Jean'], ['Nom *', 'nom', 'Dupont'], ['Email *', 'email', 'jean.dupont@notaire.fr'], ['Étude', 'etude', 'Étude Dupont'], ['Ville', 'ville', 'Bordeaux']].map(([l, k, ph]) => (
                  <div key={k} className="form-group"><label className="dark">{l}</label><input className="input-dark" placeholder={ph} value={inviteForm[k]} onChange={e => setInviteForm(f => ({ ...f, [k]: e.target.value }))} /></div>
                ))}
                <button className="btn btn-gold" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { showToast(`📧 Invitation envoyée à ${inviteForm.email}`, 'success'); setShowModal(false) }}>📧 Envoyer l'invitation</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
