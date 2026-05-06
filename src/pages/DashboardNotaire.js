import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/supabase'
import Topbar from '../components/Topbar'
import Messagerie from '../components/Messagerie'

const MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']
const WDS = ['Lu','Ma','Me','Je','Ve','Sa','Di']

export default function DashboardNotaire() {
  const { user, profile, signOut } = useAuth()
  const { showToast } = useToast()
  const [page, setPage] = useState('dashboard')
  const [notaire, setNotaire] = useState(null)
  const [rdvs, setRdvs] = useState([])
  const [dossiers, setDossiers] = useState([])
  const [dispos, setDispos] = useState([])
  const [avis, setAvis] = useState([])
  const [loading, setLoading] = useState(true)
  const [unread, setUnread] = useState(0)
  const [calMonth, setCalMonth] = useState(new Date().getMonth())
  const [calYear, setCalYear] = useState(new Date().getFullYear())
  const [selDay, setSelDay] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [modalType, setModalType] = useState('')
  const [formData, setFormData] = useState({})
  const [saving, setSaving] = useState(false)

  const nav = [
    { id: 'dashboard', label: 'Tableau de bord' },
    { id: 'agenda', label: 'Agenda' },
    { id: 'dossiers', label: 'Dossiers' },
    { id: 'messages', label: 'Messages', badge: unread },
    { id: 'revenus', label: 'Revenus' },
    { id: 'profil', label: 'Mon profil' },
  ]

  useEffect(() => {
    loadAll()
    loadUnread()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id])

  async function loadAll() {
    try {
      const [n] = await Promise.all([ // eslint-disable-line
        db.getNotaireByUserId(user.id),
        Promise.resolve([]),
        Promise.resolve([]),
        Promise.resolve([]),
      ])
      setNotaire(n)
      if (n) {
        const [rv2, d2, av2, dp] = await Promise.all([
          db.getRdvs({ notaireId: n.id }),
          db.getDossiers({ notaireId: n.id }),
          db.getAvis(n.id),
          db.getDisponibilites(n.id, calMonth, calYear),
        ])
        setRdvs(rv2)
        setDossiers(d2)
        setAvis(av2)
        setDispos(dp)
      }
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  async function loadUnread() {
    try { setUnread(await db.getUnreadCount(user.id)) } catch {}
  }

  async function confirmRdv(rdvId) {
    try {
      await db.updateRdvStatut(rdvId, 'confirmed')
      showToast('RDV confirmé ✓', 'success')
      loadAll()
    } catch (e) { showToast('Erreur', 'error') }
  }

  async function cancelRdv(rdvId) {
    if (!window.confirm('Annuler ce rendez-vous ?')) return
    try {
      await db.updateRdvStatut(rdvId, 'cancelled')
      showToast('RDV annulé')
      loadAll()
    } catch (e) { showToast('Erreur', 'error') }
  }

  async function saveProfile() {
    setSaving(true)
    try {
      await db.updateProfile(user.id, { prenom: formData.prenom || profile?.prenom, nom: formData.nom || profile?.nom, telephone: formData.telephone || profile?.telephone })
      if (notaire) await db.updateNotaire(notaire.id, { etude: formData.etude || notaire?.etude, specialites: formData.specialites?.split(',').map(s => s.trim()) || notaire?.specialites, bio: formData.bio || notaire?.bio })
      showToast('Profil enregistré ✓', 'success')
    } catch (e) { showToast('Erreur sauvegarde', 'error') }
    finally { setSaving(false) }
  }

  async function addCreneau() {
    if (!formData.date || !formData.heure_debut || !formData.heure_fin) { showToast('Remplissez tous les champs', 'error'); return }
    setSaving(true)
    try {
      await db.addDisponibilite(notaire.id, { date: formData.date, heure_debut: formData.heure_debut, heure_fin: formData.heure_fin })
      showToast('Créneau ajouté ✓', 'success')
      setShowModal(false)
      loadAll()
    } catch (e) { showToast('Erreur', 'error') }
    finally { setSaving(false) }
  }

  function fmtDate(d) {
    if (!d) return '—'
    try { const dt = new Date(d); return dt.getDate() + ' ' + MOIS[dt.getMonth()].slice(0,3) + ' ' + dt.getFullYear() } catch { return d }
  }

  function openModal(type, data = {}) { setModalType(type); setFormData(data); setShowModal(true) }

  const initiales = `${profile?.prenom?.[0] || ''}${profile?.nom?.[0] || ''}`.toUpperCase()

  function RdvStatusTag({ statut }) {
    const map = { confirmed: ['tg-green','Confirmé'], pending: ['tg-orange','En attente'], cancelled: ['tg-red','Annulé'] }
    const [cls, lbl] = map[statut] || ['tg-gray', statut]
    return <span className={`tag ${cls}`}>{lbl}</span>
  }

  // ─── Render Calendar ─────────────────────────────────────
  function renderCal() {
    const first = new Date(calYear, calMonth, 1).getDay()
    const off = (first + 6) % 7
    const dim = new Date(calYear, calMonth + 1, 0).getDate()
    const rdvDays = {}
    rdvs.forEach(r => {
      const d = new Date(r.date)
      if (d.getMonth() === calMonth) rdvDays[d.getDate()] = true
    })
    const days = []
    for (let i = 0; i < off; i++) days.push(<div key={'e'+i} />)
    for (let d = 1; d <= dim; d++) {
      const isToday = d === new Date().getDate() && calMonth === new Date().getMonth() && calYear === new Date().getFullYear()
      const haRdv = rdvDays[d]
      const isSel = selDay === d
      days.push(
        <div key={d} onClick={() => setSelDay(d)} style={{
          textAlign: 'center', padding: '6px 2px', borderRadius: 6, fontSize: 11, cursor: 'pointer',
          border: `1px solid ${isToday ? 'var(--gold)' : 'transparent'}`,
          background: isSel ? 'var(--ink)' : 'transparent',
          color: isSel ? '#fff' : isToday ? 'var(--gold)' : haRdv ? 'var(--ink)' : 'var(--silver)',
          fontWeight: haRdv ? 600 : 400, position: 'relative',
        }}>
          {d}
          {haRdv && <div style={{ width: 4, height: 4, background: isSel ? 'var(--gold)' : 'var(--gold)', borderRadius: '50%', margin: '1px auto 0' }} />}
        </div>
      )
    }
    return days
  }

  const selDayRdvs = selDay ? rdvs.filter(r => { const d = new Date(r.date); return d.getDate() === selDay && d.getMonth() === calMonth }) : []
  const selDayDispos = selDay ? dispos.filter(d => new Date(d.date).getDate() === selDay && new Date(d.date).getMonth() === calMonth) : []

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--cream)' }}>
      <div className="spinner spinner-dark" style={{ width: 32, height: 32, borderWidth: 3 }} />
    </div>
  )

  return (
    <>
      <Topbar role="notaire" activePage={page} onNavigate={setPage} navItems={nav} unreadCount={unread} />
      <div className="layout">
        {/* Sidebar */}
        <div className="sidebar sidebar-notaire">
          <div className="sb-label sb-label-light">Accès rapide</div>
          {nav.map(item => (
            <button key={item.id} onClick={() => setPage(item.id)} className={`sb-item sb-item-light${page === item.id ? ' active' : ''}`} style={{ fontSize: 12 }}>
              <span style={{ fontSize: 14, width: 16, textAlign: 'center' }}>
                {item.id === 'dashboard' ? '◈' : item.id === 'agenda' ? '📅' : item.id === 'dossiers' ? '📁' : item.id === 'messages' ? '💬' : item.id === 'revenus' ? '💰' : '👤'}
              </span>
              {item.label}
              {item.badge > 0 && <span className="sb-badge sb-badge-red">{item.badge}</span>}
            </button>
          ))}
          <div className="sb-sep sb-sep-light" />
          <div className="sb-bottom">
            <button onClick={signOut} className="sb-item sb-item-light" style={{ fontSize: 12 }}>
              <span style={{ fontSize: 14, width: 16, textAlign: 'center' }}>←</span>Déconnexion
            </button>
          </div>
        </div>

        {/* Main */}
        <div className="main-content">

          {/* ── DASHBOARD ── */}
          {page === 'dashboard' && (
            <div className="page-enter">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                <div>
                  <div className="page-title">Bonjour, Me {profile?.nom}</div>
                  <div className="page-sub">Votre espace professionnel NotaConnect</div>
                </div>
                <button className="btn btn-gold" onClick={() => openModal('creneau')}>+ Bloquer un créneau</button>
              </div>
              <div className="grid-4" style={{ marginBottom: 18 }}>
                <div className="stat-card stat-hl"><div className="stat-val">{rdvs.filter(r=>r.statut!=='cancelled').length}</div><div className="stat-label">RDV planifiés</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{notaire?.note_moyenne || '—'}</div><div className="stat-label">Note moyenne</div><div className="stat-delta" style={{color:'var(--silver)'}}>{notaire?.nb_avis || 0} avis</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{dossiers.length}</div><div className="stat-label">Dossiers actifs</div></div>
                <div className="stat-card stat-light"><div className="stat-val">€{(rdvs.filter(r=>r.statut==='confirmed').length * 850).toLocaleString('fr')}</div><div className="stat-label">Revenus estimés</div></div>
              </div>
              <div className="grid-2">
                <div className="card">
                  <div className="card-header"><span className="card-title">Prochains rendez-vous</span><button className="btn btn-ghost btn-sm" onClick={()=>setPage('agenda')}>Agenda →</button></div>
                  <div>
                    {rdvs.filter(r=>r.statut!=='cancelled').slice(0,5).map(r => (
                      <div key={r.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 18px', borderBottom:'1px solid var(--silverxlt)' }}>
                        <div style={{ flexShrink:0, fontFamily:"'Playfair Display',serif", fontSize:13, color:'var(--silver)', minWidth:80 }}>{fmtDate(r.date)} {r.heure}</div>
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:12, fontWeight:500 }}>{r.agent?.prenom} {r.agent?.nom}</div>
                          <div style={{ fontSize:11, color:'var(--silver)', marginTop:2 }}>{r.type} · {r.format}</div>
                        </div>
                        <RdvStatusTag statut={r.statut} />
                        <div style={{ display:'flex', gap:5 }}>
                          {r.statut==='pending' && <button className="btn btn-green btn-sm" onClick={()=>confirmRdv(r.id)}>✓</button>}
                          <button className="btn btn-ghost btn-sm" onClick={()=>cancelRdv(r.id)}>✕</button>
                        </div>
                      </div>
                    ))}
                    {rdvs.length === 0 && <div className="empty-state"><div className="empty-state-icon">📅</div><div className="empty-state-text">Aucun rendez-vous</div></div>}
                  </div>
                </div>
                <div className="card">
                  <div className="card-header"><span className="card-title">Dossiers en cours</span></div>
                  <div>
                    {dossiers.slice(0,5).map(d => (
                      <div key={d.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 18px', borderBottom:'1px solid var(--silverxlt)' }}>
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:12, fontWeight:500 }}>{d.bien}</div>
                          <div style={{ fontSize:11, color:'var(--silver)', marginTop:2 }}>{d.agent?.prenom} {d.agent?.nom}</div>
                        </div>
                        <span className={`tag ${d.statut==='En cours'?'tg-blue':d.statut==='Nouveau'?'tg-gold':'tg-orange'}`}>{d.statut}</span>
                      </div>
                    ))}
                    {dossiers.length === 0 && <div className="empty-state"><div className="empty-state-icon">📁</div><div className="empty-state-text">Aucun dossier</div></div>}
                  </div>
                </div>
              </div>
              {avis.length > 0 && (
                <div className="card">
                  <div className="card-header"><span className="card-title">Derniers avis</span><span style={{fontSize:13,color:'var(--silver)'}}>★ {notaire?.note_moyenne} / 5</span></div>
                  <div className="card-body" style={{ display:'flex', flexDirection:'column', gap:10 }}>
                    {avis.slice(0,3).map(a => (
                      <div key={a.id} style={{ border:'1px solid var(--silverxlt)', borderRadius:8, padding:12 }}>
                        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                          <strong style={{ fontSize:12 }}>{a.agent?.prenom} {a.agent?.nom}</strong>
                          <span style={{ fontSize:11, color:'var(--silver)' }}>{fmtDate(a.created_at)}</span>
                        </div>
                        <div style={{ color:'var(--gold)', fontSize:12, marginBottom:5 }}>{'★'.repeat(a.note)}</div>
                        <div style={{ fontSize:12, color:'var(--ink2)' }}>{a.commentaire}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── AGENDA ── */}
          {page === 'agenda' && (
            <div className="page-enter">
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:18 }}>
                <div><div className="page-title">Agenda</div><div className="page-sub">Gérez vos créneaux et rendez-vous</div></div>
                <button className="btn btn-ink" onClick={()=>openModal('creneau')}>+ Ajouter un créneau</button>
              </div>
              <div className="card">
                <div className="card-body">
                  <div style={{ display:'grid', gridTemplateColumns:'280px 1fr', gap:20 }}>
                    {/* Mini calendar */}
                    <div>
                      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                        <button className="btn btn-ghost btn-sm" onClick={()=>{setCalMonth(m=>{if(m===0){setCalYear(y=>y-1);return 11}return m-1})}}>←</button>
                        <span style={{ fontSize:13, fontWeight:500 }}>{MOIS[calMonth]} {calYear}</span>
                        <button className="btn btn-ghost btn-sm" onClick={()=>{setCalMonth(m=>{if(m===11){setCalYear(y=>y+1);return 0}return m+1})}}>→</button>
                      </div>
                      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:3 }}>
                        {WDS.map(d=><div key={d} style={{textAlign:'center',fontSize:9,color:'var(--silver)',padding:'3px 0',textTransform:'uppercase',letterSpacing:'0.5px'}}>{d}</div>)}
                        {renderCal()}
                      </div>
                      <div style={{ marginTop:16, paddingTop:16, borderTop:'1px solid var(--silverxlt)' }}>
                        <div style={{ fontSize:11, color:'var(--silver)', marginBottom:8 }}>Ce mois</div>
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                          <div style={{ background:'var(--cream)', borderRadius:8, padding:10, textAlign:'center' }}>
                            <div style={{ fontFamily:"'Playfair Display',serif", fontSize:20 }}>{rdvs.filter(r=>{const d=new Date(r.date);return d.getMonth()===calMonth&&r.statut!=='cancelled'}).length}</div>
                            <div style={{ fontSize:10, color:'var(--silver)' }}>RDV</div>
                          </div>
                          <div style={{ background:'var(--cream)', borderRadius:8, padding:10, textAlign:'center' }}>
                            <div style={{ fontFamily:"'Playfair Display',serif", fontSize:20 }}>{dispos.filter(d=>d.statut==='libre').length}</div>
                            <div style={{ fontSize:10, color:'var(--silver)' }}>Libres</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Slots */}
                    <div>
                      <div style={{ fontSize:13, fontWeight:500, marginBottom:12 }}>
                        {selDay ? `${selDay} ${MOIS[calMonth]} ${calYear}` : 'Sélectionnez une date'}
                      </div>
                      {!selDay && <div style={{ fontSize:12, color:'var(--silver)' }}>Cliquez sur un jour pour voir les créneaux</div>}
                      {selDay && (
                        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                          {selDayRdvs.map(r => (
                            <div key={r.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:8, background:'var(--ink)', border:'1px solid var(--ink)' }}>
                              <div style={{ fontFamily:"'Playfair Display',serif", fontSize:16, color:'var(--gold2)', minWidth:46 }}>{r.heure}</div>
                              <div style={{ flex:1 }}>
                                <div style={{ fontSize:12, fontWeight:500, color:'#fff' }}>{r.agent?.prenom} {r.agent?.nom}</div>
                                <div style={{ fontSize:10, color:'rgba(255,255,255,0.4)', marginTop:1 }}>{r.type} · {r.format}</div>
                              </div>
                              <RdvStatusTag statut={r.statut} />
                            </div>
                          ))}
                          {selDayDispos.filter(d=>d.statut==='libre').map(d => (
                            <div key={d.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:8, border:'1px solid var(--silverxlt)' }}>
                              <div style={{ fontFamily:"'Playfair Display',serif", fontSize:16, color:'var(--ink)', minWidth:46 }}>{d.heure_debut}</div>
                              <div style={{ flex:1 }}>
                                <div style={{ fontSize:12, fontWeight:500 }}>Créneau libre</div>
                                <div style={{ fontSize:10, color:'var(--silver)', marginTop:1 }}>jusqu'à {d.heure_fin}</div>
                              </div>
                              <span className="tag tg-green">Libre</span>
                            </div>
                          ))}
                          {selDayRdvs.length === 0 && selDayDispos.length === 0 && (
                            <div style={{ fontSize:12, color:'var(--silver)' }}>Aucun créneau ce jour</div>
                          )}
                          <button onClick={()=>openModal('creneau',{date:`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(selDay).padStart(2,'0')}`})} style={{border:'1px dashed var(--silverlt)',color:'var(--silver)',background:'transparent',width:'100%',padding:9,borderRadius:8,fontSize:12,fontFamily:'Syne,sans-serif',cursor:'pointer',marginTop:4}}>
                            + Ajouter un créneau ce jour
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── DOSSIERS ── */}
          {page === 'dossiers' && (
            <div className="page-enter">
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:18 }}>
                <div><div className="page-title">Dossiers</div><div className="page-sub">{dossiers.length} dossiers en cours</div></div>
              </div>
              <div className="card">
                <div style={{ overflowX:'auto' }}>
                  <table className="tbl tbl-light">
                    <thead><tr><th>Bien</th><th>Type</th><th>Agent</th><th>Acheteur</th><th>Statut</th><th>Échéance</th><th>Actions</th></tr></thead>
                    <tbody>
                      {dossiers.map(d=>(
                        <tr key={d.id}>
                          <td style={{fontWeight:500}}>{d.bien}</td>
                          <td style={{fontSize:11,color:'var(--silver)'}}>{d.type}</td>
                          <td>{d.agent?.prenom} {d.agent?.nom}</td>
                          <td style={{fontSize:11,color:'var(--silver)'}}>{d.acheteur||'—'}</td>
                          <td><span className={`tag ${d.statut==='En cours'?'tg-blue':d.statut==='Nouveau'?'tg-gold':'tg-green'}`}>{d.statut}</span></td>
                          <td style={{fontSize:11}}>{fmtDate(d.echeance)}</td>
                          <td>
                            <div style={{display:'flex',gap:5}}>
                              <button className="btn btn-ghost btn-sm" onClick={()=>db.updateDossierStatut(d.id,'En cours').then(loadAll)}>Traiter</button>
                              <button className="btn btn-ghost btn-sm" onClick={()=>db.updateDossierStatut(d.id,'Signé').then(()=>{showToast('Signé ✓','success');loadAll()})}>Signé</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {dossiers.length === 0 && <div className="empty-state"><div className="empty-state-icon">📁</div><div className="empty-state-text">Aucun dossier</div></div>}
                </div>
              </div>
            </div>
          )}

          {/* ── MESSAGES ── */}
          {page === 'messages' && <Messagerie role="notaire" />}

          {/* ── REVENUS ── */}
          {page === 'revenus' && (
            <div className="page-enter">
              <div style={{ marginBottom:18 }}><div className="page-title">Revenus</div><div className="page-sub">Activité financière via NotaConnect</div></div>
              <div className="grid-4" style={{marginBottom:18}}>
                <div className="stat-card stat-hl"><div className="stat-val">€{(rdvs.filter(r=>r.statut==='confirmed').length * 850).toLocaleString('fr')}</div><div className="stat-label">Estimé 2026</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{rdvs.filter(r=>r.statut==='confirmed').length}</div><div className="stat-label">Actes confirmés</div></div>
                <div className="stat-card stat-light"><div className="stat-val">€850</div><div className="stat-label">Ticket moyen</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{notaire?.note_moyenne||'—'}★</div><div className="stat-label">Note plateforme</div></div>
              </div>
              <div className="card">
                <div className="card-header"><span className="card-title">Historique des RDV confirmés</span></div>
                <div style={{overflowX:'auto'}}>
                  <table className="tbl tbl-light">
                    <thead><tr><th>Date</th><th>Agent</th><th>Type</th><th>Bien</th><th>Honoraires estimés</th></tr></thead>
                    <tbody>
                      {rdvs.filter(r=>r.statut==='confirmed').map(r=>(
                        <tr key={r.id}>
                          <td style={{fontFamily:"'Playfair Display',serif",fontSize:11,color:'var(--silver)'}}>{fmtDate(r.date)}</td>
                          <td>{r.agent?.prenom} {r.agent?.nom}</td>
                          <td style={{fontSize:11,color:'var(--silver)'}}>{r.type}</td>
                          <td style={{fontSize:11}}>{r.bien||'—'}</td>
                          <td style={{fontWeight:500}}>€850</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rdvs.filter(r=>r.statut==='confirmed').length === 0 && <div className="empty-state"><div className="empty-state-text">Aucun RDV confirmé pour le moment</div></div>}
                </div>
              </div>
            </div>
          )}

          {/* ── PROFIL ── */}
          {page === 'profil' && (
            <div className="page-enter">
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:18 }}>
                <div><div className="page-title">Mon profil public</div><div className="page-sub">Optimisez votre visibilité sur NotaConnect</div></div>
                <button className="btn btn-gold" onClick={saveProfile} disabled={saving}>{saving ? <span className="spinner spinner-dark" /> : '💾 Enregistrer'}</button>
              </div>
              <div className="grid-2">
                <div>
                  <div className="card" style={{overflow:'hidden',marginBottom:14}}>
                    <div style={{height:80,background:'linear-gradient(135deg,var(--ink),var(--ink2))',position:'relative'}}>
                      <div style={{width:64,height:64,borderRadius:'50%',background:'linear-gradient(135deg,var(--gold),var(--gold2))',border:'4px solid #fff',position:'absolute',bottom:-28,left:18,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Playfair Display',serif",fontSize:22,color:'var(--ink)',fontWeight:600}}>{initiales}</div>
                    </div>
                    <div style={{padding:'36px 18px 18px'}}>
                      <div style={{fontFamily:"'Playfair Display',serif",fontSize:18}}>Me {profile?.prenom} {profile?.nom}</div>
                      <div style={{fontSize:11,color:'var(--silver)',marginTop:2}}>{notaire?.etude} · {profile?.ville}</div>
                      <div style={{color:'var(--gold)',fontSize:13,marginTop:6}}>{'★'.repeat(Math.round(notaire?.note_moyenne||5))} <span style={{fontSize:11,color:'var(--silver)'}}>{notaire?.note_moyenne||'—'} ({notaire?.nb_avis||0} avis)</span></div>
                    </div>
                  </div>
                  <div className="card">
                    <div className="card-header"><span className="card-title">Préférences RDV</span></div>
                    <div className="card-body">
                      {[['Accepter les visioconférences',true],['Réservation instantanée',false],['Afficher mes tarifs',true],['Notifications SMS',true]].map(([n,c])=>(
                        <div key={n} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'9px 0',borderBottom:'1px solid var(--silverxlt)'}}>
                          <div style={{fontSize:12,fontWeight:500,color:'var(--ink)'}}>{n}</div>
                          <label className="switch">
                            <input type="checkbox" defaultChecked={c} />
                            <div className="switch-track" /><div className="switch-thumb" />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="card">
                  <div className="card-header"><span className="card-title">Informations professionnelles</span></div>
                  <div className="card-body">
                    <div className="grid-2" style={{marginBottom:12}}>
                      <div className="form-group"><label>Prénom</label><input className="input-light" defaultValue={profile?.prenom} onChange={e=>setFormData(f=>({...f,prenom:e.target.value}))} /></div>
                      <div className="form-group"><label>Nom</label><input className="input-light" defaultValue={profile?.nom} onChange={e=>setFormData(f=>({...f,nom:e.target.value}))} /></div>
                    </div>
                    <div className="form-group"><label>Nom de l'étude</label><input className="input-light" defaultValue={notaire?.etude} onChange={e=>setFormData(f=>({...f,etude:e.target.value}))} /></div>
                    <div className="form-group"><label>Spécialités (séparées par virgules)</label><input className="input-light" defaultValue={notaire?.specialites?.join(', ')} onChange={e=>setFormData(f=>({...f,specialites:e.target.value}))} /></div>
                    <div className="form-group"><label>Bio / Présentation</label><textarea className="input-light" defaultValue={notaire?.bio} onChange={e=>setFormData(f=>({...f,bio:e.target.value}))} /></div>
                    <div className="form-group"><label>Téléphone</label><input className="input-light" defaultValue={profile?.telephone} onChange={e=>setFormData(f=>({...f,telephone:e.target.value}))} /></div>
                    <div className="form-group"><label>Email</label><input className="input-light" defaultValue={profile?.email} disabled style={{opacity:0.6}} /></div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ── MODAL ── */}
      {showModal && (
        <div className="overlay" onClick={e=>{if(e.target===e.currentTarget)setShowModal(false)}}>
          <div className="modal modal-light">
            <button className="modal-close modal-close-light" onClick={()=>setShowModal(false)}>✕</button>
            {modalType === 'creneau' && (
              <>
                <div className="modal-title modal-title-lt">Ajouter un créneau</div>
                <div className="modal-sub">Définissez vos disponibilités</div>
                <div className="form-group"><label>Date</label><input className="input-light" type="date" value={formData.date||''} onChange={e=>setFormData(f=>({...f,date:e.target.value}))} /></div>
                <div className="grid-2" style={{marginBottom:12}}>
                  <div className="form-group"><label>Heure début</label><input className="input-light" type="time" value={formData.heure_debut||'09:00'} onChange={e=>setFormData(f=>({...f,heure_debut:e.target.value}))} /></div>
                  <div className="form-group"><label>Heure fin</label><input className="input-light" type="time" value={formData.heure_fin||'10:00'} onChange={e=>setFormData(f=>({...f,heure_fin:e.target.value}))} /></div>
                </div>
                <button className="btn btn-gold" style={{width:'100%',justifyContent:'center'}} onClick={addCreneau} disabled={saving}>
                  {saving ? <span className="spinner spinner-dark" /> : '✓ Confirmer le créneau'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
