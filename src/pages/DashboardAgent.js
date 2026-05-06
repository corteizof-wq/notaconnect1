import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/supabase'
import Topbar from '../components/Topbar'
import Messagerie from '../components/Messagerie'

const MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']

export default function DashboardAgent() {
  const { user, profile, signOut } = useAuth()
  const { showToast } = useToast()
  const [page, setPage] = useState('dashboard')
  const [notaires, setNotaires] = useState([])
  const [rdvs, setRdvs] = useState([])
  const [dossiers, setDossiers] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [modalType, setModalType] = useState('')
  const [bookingNotaire, setBookingNotaire] = useState(null)
  const [bookingStep, setBookingStep] = useState(1)
  const [bookingForm, setBookingForm] = useState({ type: 'Vente immobilière', format: 'En étude', bien: '', notes: '', dispo_id: null })
  const [dispos, setDispos] = useState([])
  const [dossierForm, setDossierForm] = useState({ bien:'', type:'Vente résidentielle', notaire_id:'', acheteur:'', echeance:'' })
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [filterSpec, setFilterSpec] = useState('')
  const [avisForm, setAvisForm] = useState({ note: 5, commentaire: '', notaire_id: '' })

  const nav = [
    { id: 'dashboard', label: 'Tableau de bord' },
    { id: 'notaires', label: 'Trouver un notaire' },
    { id: 'rdvs', label: 'Mes RDV' },
    { id: 'dossiers', label: 'Dossiers' },
    { id: 'messages', label: 'Messages', badge: unread },
  ]

  const sbItems = [
    { id: 'dashboard', ico: '◈', label: 'Tableau de bord' },
    { id: 'notaires', ico: '⚖️', label: 'Trouver un notaire' },
    { id: 'rdvs', ico: '📅', label: 'Mes RDV' },
    { id: 'dossiers', ico: '📁', label: 'Mes dossiers' },
    { id: 'messages', ico: '💬', label: 'Messages', badge: unread },
    { id: 'profil', ico: '👤', label: 'Mon profil' },
  ]

  useEffect(() => { loadAll(); loadUnread() }, [user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadAll() {
    try {
      const [n, rv, d] = await Promise.all([
        db.getNotaires(),
        db.getRdvs({ agentId: user.id }),
        db.getDossiers({ agentId: user.id }),
      ])
      setNotaires(n)
      setRdvs(rv)
      setDossiers(d)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  async function loadUnread() {
    try { setUnread(await db.getUnreadCount(user.id)) } catch {}
  }

  async function openBooking(n) {
    setBookingNotaire(n)
    setBookingStep(1)
    setBookingForm({ type:'Vente immobilière', format:'En étude', bien:'', notes:'', dispo_id:null })
    try {
      const now = new Date()
      const dp = await db.getDisponibilites(n.id, now.getMonth(), now.getFullYear())
      setDispos(dp.filter(d => d.statut === 'libre'))
    } catch { setDispos([]) }
    setModalType('booking')
    setShowModal(true)
  }

  async function confirmBooking() {
    if (!bookingForm.dispo_id) { showToast('Choisissez un créneau', 'error'); return }
    setSaving(true)
    try {
      await db.createRdv({
        agentId: user.id,
        notaireId: bookingNotaire.id,
        disponibiliteId: bookingForm.dispo_id,
        type: bookingForm.type,
        format: bookingForm.format,
        bien: bookingForm.bien,
        notes: bookingForm.notes,
      })
      showToast('RDV demandé ! Le notaire va confirmer.', 'success')
      setShowModal(false)
      loadAll()
    } catch (e) {
      showToast(e.message || 'Erreur réservation', 'error')
    } finally { setSaving(false) }
  }

  async function cancelRdv(rdvId) {
    if (!window.confirm('Annuler ce rendez-vous ?')) return
    try {
      await db.updateRdvStatut(rdvId, 'cancelled')
      showToast('RDV annulé')
      loadAll()
    } catch { showToast('Erreur', 'error') }
  }

  async function createDossier() {
    if (!dossierForm.bien || !dossierForm.notaire_id) { showToast('Remplissez les champs obligatoires', 'error'); return }
    setSaving(true)
    try {
      await db.createDossier({ agentId: user.id, ...dossierForm })
      showToast('Dossier créé ✓', 'success')
      setShowModal(false)
      loadAll()
    } catch (e) { showToast(e.message || 'Erreur', 'error') }
    finally { setSaving(false) }
  }

  async function submitAvis() {
    if (!avisForm.notaire_id) return
    setSaving(true)
    try {
      await db.createAvis({ agentId: user.id, notaireId: avisForm.notaire_id, note: avisForm.note, commentaire: avisForm.commentaire })
      showToast('Avis publié ✓', 'success')
      setShowModal(false)
    } catch (e) { showToast('Erreur', 'error') }
    finally { setSaving(false) }
  }

  function fmtDate(d) {
    if (!d) return '—'
    try { const dt = new Date(d); return dt.getDate() + ' ' + MOIS[dt.getMonth()].slice(0,3) } catch { return d }
  }

  const filteredNotaires = notaires.filter(n => {
    const p = n.profiles
    const name = `${p?.prenom||''} ${p?.nom||''} ${n.etude||''}`.toLowerCase()
    const specs = (n.specialites||[]).join(' ').toLowerCase()
    const matchSearch = !search || name.includes(search.toLowerCase()) || specs.includes(search.toLowerCase())
    const matchSpec = !filterSpec || (n.specialites||[]).some(s => s.toLowerCase().includes(filterSpec.toLowerCase()))
    return matchSearch && matchSpec
  })

  const initiales = `${profile?.prenom?.[0]||''}${profile?.nom?.[0]||''}`.toUpperCase()

  function NotaireCard({ n }) {
    const p = n.profiles
    const ini = `${p?.prenom?.[0]||''}${p?.nom?.[0]||''}`.toUpperCase()
    const dispoNext = n.disponibilites?.find(d=>d.statut==='libre')
    return (
      <div className={`n-card${n.premium?'  premium':''}`}>
        {n.premium && <div style={{position:'absolute',top:10,right:10,background:'var(--gold)',color:'var(--ink)',fontSize:9,fontWeight:600,padding:'2px 7px',borderRadius:20}}>⭐ Partenaire</div>}
        <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:10}}>
          <div style={{width:44,height:44,borderRadius:'50%',background:'var(--gold)',color:'var(--ink)',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Playfair Display',serif",fontSize:16,flexShrink:0}}>{ini}</div>
          <div>
            <div style={{fontSize:13,fontWeight:500}}>Me {p?.prenom} {p?.nom}</div>
            <div style={{fontSize:10,color:'var(--silver)',marginTop:2}}>{n.etude} · {p?.ville}</div>
            <div style={{color:'var(--gold)',fontSize:11,marginTop:2}}>{'★'.repeat(Math.floor(n.note_moyenne||4))} <span style={{fontSize:10,color:'var(--silver)'}}>{n.note_moyenne} ({n.nb_avis})</span></div>
          </div>
        </div>
        <div style={{display:'flex',gap:4,flexWrap:'wrap',marginBottom:9}}>
          {(n.specialites||[]).slice(0,3).map(s=><span key={s} style={{background:'var(--cream)',color:'var(--silver)',fontSize:9,padding:'2px 7px',borderRadius:20,border:'1px solid var(--silverxlt)'}}>{s}</span>)}
        </div>
        {dispoNext && <div style={{fontSize:10,fontWeight:500,color:'var(--ink)',marginBottom:5}}>⚡ Prochain créneau : {fmtDate(dispoNext.date)} à {dispoNext.heure_debut}</div>}
        <div style={{display:'flex',gap:6}}>
          <button onClick={()=>openBooking(n)} style={{flex:1,background:'var(--teal)',color:'#fff',border:'none',borderRadius:8,padding:8,fontSize:12,fontWeight:500,fontFamily:'Syne,sans-serif',cursor:'pointer'}}>Prendre RDV</button>
          <button onClick={()=>{setAvisForm(f=>({...f,notaire_id:n.id}));setModalType('avis');setShowModal(true)}} style={{width:34,height:34,borderRadius:8,border:'1px solid var(--silverxlt)',background:'#fff',cursor:'pointer',fontSize:14}}>★</button>
        </div>
      </div>
    )
  }

  if (loading) return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'var(--cream)'}}>
      <div className="spinner spinner-dark" style={{width:32,height:32,borderWidth:3}} />
    </div>
  )

  return (
    <>
      <Topbar role="agent" activePage={page} onNavigate={setPage} navItems={nav} unreadCount={unread} />
      <div className="layout">
        <div className="sidebar sidebar-agent">
          <div className="sb-label sb-label-light">Navigation</div>
          {sbItems.map(item => (
            <button key={item.id} onClick={()=>setPage(item.id)} className={`sb-item sb-item-light sb-item-light-teal${page===item.id?' active':''}`} style={{fontSize:12}}>
              <span style={{fontSize:14,width:16,textAlign:'center'}}>{item.ico}</span>
              {item.label}
              {item.badge>0 && <span className="sb-badge sb-badge-red">{item.badge}</span>}
            </button>
          ))}
          <div className="sb-sep sb-sep-light" />
          <div className="sb-bottom">
            <button onClick={signOut} className="sb-item sb-item-light" style={{fontSize:12}}><span style={{fontSize:14,width:16,textAlign:'center'}}>←</span>Déconnexion</button>
          </div>
        </div>

        <div className="main-content">

          {/* ── DASHBOARD ── */}
          {page === 'dashboard' && (
            <div className="page-enter">
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:18}}>
                <div><div className="page-title">Bonjour, {profile?.prenom} {profile?.nom}</div><div className="page-sub">Agent immobilier · {profile?.ville}</div></div>
                <button className="btn btn-teal" onClick={()=>setPage('notaires')}>🔍 Trouver un notaire</button>
              </div>
              <div className="grid-4" style={{marginBottom:18}}>
                <div className="stat-card stat-hl-teal"><div className="stat-val">{rdvs.filter(r=>r.statut!=='cancelled').length}</div><div className="stat-label">RDV planifiés</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{dossiers.length}</div><div className="stat-label">Dossiers actifs</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{notaires.length}</div><div className="stat-label">Notaires disponibles</div></div>
                <div className="stat-card stat-light"><div className="stat-val">{rdvs.filter(r=>r.statut==='confirmed').length}</div><div className="stat-label">Actes confirmés</div></div>
              </div>
              <div className="grid-2">
                <div className="card">
                  <div className="card-header"><span className="card-title">Prochains RDV</span><button className="btn btn-ghost btn-sm" onClick={()=>setPage('rdvs')}>Tous →</button></div>
                  <div style={{padding:'14px 18px',display:'flex',flexDirection:'column',gap:8}}>
                    {rdvs.filter(r=>r.statut!=='cancelled').slice(0,3).map(r=>(
                      <div key={r.id} className="rdv-item">
                        <div className="rdv-date-box" style={{background:'var(--teal)',color:'#fff'}}>
                          <div className="rdv-day">{fmtDate(r.date).split(' ')[0]}</div>
                          <div className="rdv-month">{fmtDate(r.date).split(' ')[1]||'mai'}</div>
                        </div>
                        <div style={{flex:1}}>
                          <div style={{fontSize:13,fontWeight:500}}>{r.notaire?.profile?.prenom ? `Me ${r.notaire.profile.prenom} ${r.notaire.profile.nom}` : '—'}</div>
                          <div style={{fontSize:11,color:'var(--silver)',marginTop:2}}>{r.type} · {r.heure} · {r.format}</div>
                        </div>
                        <span className={`tag ${r.statut==='confirmed'?'tg-green':'tg-orange'}`}>{r.statut==='confirmed'?'Confirmé':'En attente'}</span>
                      </div>
                    ))}
                    {rdvs.length===0 && <div className="empty-state"><div className="empty-state-icon">📅</div><div className="empty-state-text">Aucun RDV</div><button className="btn btn-teal" onClick={()=>setPage('notaires')}>Prendre un RDV →</button></div>}
                  </div>
                </div>
                <div className="card">
                  <div className="card-header"><span className="card-title">Dossiers actifs</span><button className="btn btn-ghost btn-sm" onClick={()=>setPage('dossiers')}>Tous →</button></div>
                  <div>
                    {dossiers.slice(0,4).map(d=>(
                      <div key={d.id} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 18px',borderBottom:'1px solid var(--silverxlt)'}}>
                        <div style={{flex:1}}>
                          <div style={{fontSize:12,fontWeight:500}}>{d.bien}</div>
                          <div style={{fontSize:11,color:'var(--silver)',marginTop:2}}>{d.notaire?.etude||'—'}</div>
                        </div>
                        <span className={`tag ${d.statut==='En cours'?'tg-blue':d.statut==='Nouveau'?'tg-teal':d.statut==='Signé'?'tg-green':'tg-orange'}`}>{d.statut}</span>
                      </div>
                    ))}
                    {dossiers.length===0 && <div className="empty-state" style={{padding:24}}><div className="empty-state-icon">📁</div><div className="empty-state-text">Aucun dossier</div></div>}
                  </div>
                </div>
              </div>
              <div className="card">
                <div className="card-header"><span className="card-title">Notaires recommandés pour vous</span></div>
                <div className="card-body">
                  <div className="n-grid">{notaires.slice(0,3).map(n=><NotaireCard key={n.id} n={n} />)}</div>
                </div>
              </div>
            </div>
          )}

          {/* ── NOTAIRES ── */}
          {page === 'notaires' && (
            <div className="page-enter">
              <div style={{marginBottom:18}}><div className="page-title">Trouver un notaire</div><div className="page-sub">{notaires.length} notaires disponibles</div></div>
              <div style={{display:'flex',gap:10,marginBottom:14,alignItems:'center'}}>
                <div style={{flex:1,background:'#fff',border:'1px solid var(--silverxlt)',borderRadius:12,padding:'0 16px',height:44,display:'flex',alignItems:'center',gap:8}}>
                  <span style={{color:'var(--silver)'}}>🔍</span>
                  <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Notaire, étude, spécialité..." style={{flex:1,border:'none',outline:'none',fontSize:13,fontFamily:'Syne,sans-serif'}} />
                </div>
                <select value={filterSpec} onChange={e=>setFilterSpec(e.target.value)} className="input-light" style={{width:200}}>
                  <option value="">Toutes spécialités</option>
                  <option value="Vente">Vente immobilière</option>
                  <option value="Bail">Baux commerciaux</option>
                  <option value="SCI">Création SCI</option>
                  <option value="Succession">Succession</option>
                  <option value="Viager">Viager</option>
                </select>
              </div>
              {filteredNotaires.length === 0 ? (
                <div className="empty-state"><div className="empty-state-icon">🔍</div><div className="empty-state-text">Aucun notaire trouvé</div><div className="empty-state-sub">Modifiez vos filtres</div></div>
              ) : (
                <div className="n-grid">{filteredNotaires.map(n=><NotaireCard key={n.id} n={n} />)}</div>
              )}
            </div>
          )}

          {/* ── RDV ── */}
          {page === 'rdvs' && (
            <div className="page-enter">
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:18}}>
                <div><div className="page-title">Mes rendez-vous</div><div className="page-sub">{rdvs.filter(r=>r.statut!=='cancelled').length} RDV actifs</div></div>
                <button className="btn btn-teal" onClick={()=>setPage('notaires')}>+ Nouveau RDV</button>
              </div>
              <div className="card">
                <div style={{padding:'14px 18px',display:'flex',flexDirection:'column',gap:8}}>
                  {rdvs.map(r=>(
                    <div key={r.id} className="rdv-item">
                      <div className="rdv-date-box" style={{background:'var(--teal)',color:'#fff'}}>
                        <div className="rdv-day">{fmtDate(r.date).split(' ')[0]}</div>
                        <div className="rdv-month">{fmtDate(r.date).split(' ')[1]||'mai'}</div>
                      </div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:13,fontWeight:500}}>{r.notaire?.profile?.prenom?`Me ${r.notaire.profile.prenom} ${r.notaire.profile.nom}`:'—'} — {r.notaire?.etude}</div>
                        <div style={{fontSize:11,color:'var(--silver)',marginTop:2}}>{r.type} · {r.heure} · {r.format} · {r.bien||'—'}</div>
                      </div>
                      <span className={`tag ${r.statut==='confirmed'?'tg-green':r.statut==='cancelled'?'tg-red':'tg-orange'}`}>
                        {r.statut==='confirmed'?'Confirmé':r.statut==='cancelled'?'Annulé':'En attente'}
                      </span>
                      {r.statut!=='cancelled' && <button className="btn btn-ghost btn-sm" onClick={()=>cancelRdv(r.id)}>Annuler</button>}
                    </div>
                  ))}
                  {rdvs.length===0 && <div className="empty-state"><div className="empty-state-icon">📅</div><div className="empty-state-text">Aucun rendez-vous</div><button className="btn btn-teal" style={{marginTop:8}} onClick={()=>setPage('notaires')}>Prendre un RDV →</button></div>}
                </div>
              </div>
            </div>
          )}

          {/* ── DOSSIERS ── */}
          {page === 'dossiers' && (
            <div className="page-enter">
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:18}}>
                <div><div className="page-title">Mes dossiers</div><div className="page-sub">{dossiers.length} dossiers actifs</div></div>
                <button className="btn btn-teal" onClick={()=>{setModalType('dossier');setShowModal(true)}}>+ Nouveau dossier</button>
              </div>
              <div className="card">
                <div style={{overflowX:'auto'}}>
                  <table className="tbl tbl-light">
                    <thead><tr><th>Bien</th><th>Type</th><th>Notaire</th><th>Acheteur</th><th>Statut</th><th>Échéance</th></tr></thead>
                    <tbody>
                      {dossiers.map(d=>(
                        <tr key={d.id}>
                          <td style={{fontWeight:500}}>{d.bien}</td>
                          <td style={{fontSize:11,color:'var(--silver)'}}>{d.type}</td>
                          <td>{d.notaire?.etude||'—'}</td>
                          <td style={{fontSize:11,color:'var(--silver)'}}>{d.acheteur||'—'}</td>
                          <td><span className={`tag ${d.statut==='En cours'?'tg-blue':d.statut==='Nouveau'?'tg-teal':d.statut==='Signé'?'tg-green':'tg-orange'}`}>{d.statut}</span></td>
                          <td style={{fontSize:11}}>{fmtDate(d.echeance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {dossiers.length===0 && <div className="empty-state"><div className="empty-state-icon">📁</div><div className="empty-state-text">Aucun dossier</div></div>}
                </div>
              </div>
            </div>
          )}

          {/* ── MESSAGES ── */}
          {page === 'messages' && <Messagerie role="agent" />}

          {/* ── PROFIL ── */}
          {page === 'profil' && (
            <div className="page-enter">
              <div style={{marginBottom:18}}><div className="page-title">Mon profil</div></div>
              <div className="grid-2">
                <div className="card" style={{overflow:'hidden'}}>
                  <div style={{height:80,background:'linear-gradient(135deg,var(--teal),var(--teal2))',position:'relative'}}>
                    <div style={{width:64,height:64,borderRadius:'50%',background:'rgba(255,255,255,0.2)',border:'4px solid #fff',position:'absolute',bottom:-28,left:18,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Playfair Display',serif",fontSize:22,color:'#fff'}}>{initiales}</div>
                  </div>
                  <div style={{padding:'36px 18px 18px'}}>
                    <div style={{fontFamily:"'Playfair Display',serif",fontSize:18}}>{profile?.prenom} {profile?.nom}</div>
                    <div style={{fontSize:11,color:'var(--silver)',marginTop:2}}>Agent immobilier · {profile?.ville}</div>
                    {profile?.carte_t && <div style={{fontSize:11,color:'var(--silver)',marginTop:4}}>N° Carte T : {profile.carte_t}</div>}
                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,marginTop:14,paddingTop:14,borderTop:'1px solid var(--silverxlt)'}}>
                      <div style={{textAlign:'center'}}><div style={{fontFamily:"'Playfair Display',serif",fontSize:18}}>{dossiers.length}</div><div style={{fontSize:9,color:'var(--silver)',textTransform:'uppercase',letterSpacing:'0.5px',marginTop:2}}>Dossiers</div></div>
                      <div style={{textAlign:'center'}}><div style={{fontFamily:"'Playfair Display',serif",fontSize:18}}>{rdvs.filter(r=>r.statut==='confirmed').length}</div><div style={{fontSize:9,color:'var(--silver)',textTransform:'uppercase',letterSpacing:'0.5px',marginTop:2}}>Actes</div></div>
                      <div style={{textAlign:'center'}}><div style={{fontFamily:"'Playfair Display',serif",fontSize:18}}>{notaires.length}</div><div style={{fontSize:9,color:'var(--silver)',textTransform:'uppercase',letterSpacing:'0.5px',marginTop:2}}>Notaires</div></div>
                    </div>
                  </div>
                </div>
                <div className="card">
                  <div className="card-header"><span className="card-title">Mes informations</span></div>
                  <div className="card-body">
                    <div className="grid-2" style={{marginBottom:12}}>
                      <div className="form-group"><label>Prénom</label><input className="input-light" defaultValue={profile?.prenom} /></div>
                      <div className="form-group"><label>Nom</label><input className="input-light" defaultValue={profile?.nom} /></div>
                    </div>
                    <div className="form-group"><label>Email</label><input className="input-light" defaultValue={profile?.email} disabled style={{opacity:0.6}} /></div>
                    <div className="form-group"><label>Téléphone</label><input className="input-light" defaultValue={profile?.telephone} /></div>
                    <div className="form-group"><label>Ville</label><input className="input-light" defaultValue={profile?.ville} /></div>
                    <div className="form-group"><label>N° Carte T</label><input className="input-light" defaultValue={profile?.carte_t} /></div>
                    <button className="btn btn-teal" style={{width:'100%',justifyContent:'center'}} onClick={()=>showToast('Profil enregistré ✓','success')}>💾 Enregistrer</button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ── MODALS ── */}
      {showModal && (
        <div className="overlay" onClick={e=>{if(e.target===e.currentTarget)setShowModal(false)}}>
          <div className="modal modal-light">
            <button className="modal-close modal-close-light" onClick={()=>setShowModal(false)}>✕</button>

            {/* BOOKING */}
            {modalType === 'booking' && bookingNotaire && (
              <>
                <div className="modal-title">Prendre RDV</div>
                <div className="modal-sub">Me {bookingNotaire.profiles?.prenom} {bookingNotaire.profiles?.nom} — {bookingNotaire.etude}</div>
                {bookingStep === 1 && (
                  <>
                    <div className="form-group">
                      <label>Type de dossier</label>
                      <select className="input-light" value={bookingForm.type} onChange={e=>setBookingForm(f=>({...f,type:e.target.value}))}>
                        {['Vente immobilière','Bail commercial','Création SCI','Succession','Consultation'].map(t=><option key={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Format</label>
                      <select className="input-light" value={bookingForm.format} onChange={e=>setBookingForm(f=>({...f,format:e.target.value}))}>
                        {['En étude','Visioconférence','Téléphone'].map(t=><option key={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label>Référence bien (optionnel)</label><input className="input-light" placeholder="15 rue du Palais..." value={bookingForm.bien} onChange={e=>setBookingForm(f=>({...f,bien:e.target.value}))} /></div>
                    <div className="form-group"><label>Message pour le notaire</label><textarea className="input-light" placeholder="Précisez votre situation…" value={bookingForm.notes} onChange={e=>setBookingForm(f=>({...f,notes:e.target.value}))} /></div>
                    <button className="btn btn-teal" style={{width:'100%',justifyContent:'center'}} onClick={()=>setBookingStep(2)}>Choisir un créneau →</button>
                  </>
                )}
                {bookingStep === 2 && (
                  <>
                    <div style={{fontSize:11,fontWeight:600,color:'var(--silver)',textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:10}}>Créneaux disponibles</div>
                    {dispos.length === 0 ? (
                      <div className="empty-state" style={{padding:'24px 0'}}>
                        <div className="empty-state-icon">📅</div>
                        <div className="empty-state-text">Aucun créneau disponible</div>
                        <div className="empty-state-sub">Ce notaire n'a pas encore défini ses disponibilités</div>
                      </div>
                    ) : (
                      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6,marginBottom:16}}>
                        {dispos.map(d=>(
                          <div key={d.id} onClick={()=>setBookingForm(f=>({...f,dispo_id:d.id}))} style={{
                            padding:9, textAlign:'center', borderRadius:8, fontSize:12, cursor:'pointer',
                            border:`1px solid ${bookingForm.dispo_id===d.id?'var(--teal)':'var(--silverxlt)'}`,
                            background: bookingForm.dispo_id===d.id?'var(--teal)':'#fff',
                            color: bookingForm.dispo_id===d.id?'#fff':'var(--silver)',
                            transition:'all 0.15s',
                          }}>
                            <div style={{fontWeight:500}}>{d.heure_debut}</div>
                            <div style={{fontSize:10,marginTop:2}}>{new Date(d.date).getDate()} {MOIS[new Date(d.date).getMonth()].slice(0,3)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {bookingForm.dispo_id && (
                      <div style={{background:'linear-gradient(135deg,var(--teal),var(--teal2))',borderRadius:8,padding:14,marginBottom:14}}>
                        <div style={{fontFamily:"'Playfair Display',serif",fontSize:15,color:'#fff',marginBottom:8}}>Récapitulatif</div>
                        {[['Notaire',`Me ${bookingNotaire.profiles?.prenom} ${bookingNotaire.profiles?.nom}`],['Type',bookingForm.type],['Format',bookingForm.format]].map(([l,v])=>(
                          <div key={l} style={{display:'flex',justifyContent:'space-between',fontSize:11,marginBottom:3}}><span style={{color:'rgba(255,255,255,0.5)'}}>{l}</span><span style={{fontWeight:500,color:'#fff'}}>{v}</span></div>
                        ))}
                      </div>
                    )}
                    <div style={{display:'flex',gap:8}}>
                      <button className="btn btn-ghost" onClick={()=>setBookingStep(1)}>← Retour</button>
                      <button className="btn btn-teal" style={{flex:1,justifyContent:'center'}} onClick={confirmBooking} disabled={saving||!bookingForm.dispo_id}>
                        {saving ? <span className="spinner" /> : 'Confirmer le rendez-vous'}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* DOSSIER */}
            {modalType === 'dossier' && (
              <>
                <div className="modal-title">Nouveau dossier</div>
                <div className="modal-sub">Créer un dossier de transaction</div>
                <div className="form-group"><label>Adresse du bien *</label><input className="input-light" placeholder="15 rue du Palais, Bordeaux" value={dossierForm.bien} onChange={e=>setDossierForm(f=>({...f,bien:e.target.value}))} /></div>
                <div className="form-group">
                  <label>Type *</label>
                  <select className="input-light" value={dossierForm.type} onChange={e=>setDossierForm(f=>({...f,type:e.target.value}))}>
                    {['Vente résidentielle','Bail commercial','Création SCI','Viager','Succession'].map(t=><option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Notaire *</label>
                  <select className="input-light" value={dossierForm.notaire_id} onChange={e=>setDossierForm(f=>({...f,notaire_id:e.target.value}))}>
                    <option value="">-- Choisissez --</option>
                    {notaires.map(n=><option key={n.id} value={n.id}>Me {n.profiles?.prenom} {n.profiles?.nom} — {n.etude}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Acheteur / Partie</label><input className="input-light" placeholder="Famille Dupont" value={dossierForm.acheteur} onChange={e=>setDossierForm(f=>({...f,acheteur:e.target.value}))} /></div>
                <div className="form-group"><label>Échéance</label><input className="input-light" type="date" value={dossierForm.echeance} onChange={e=>setDossierForm(f=>({...f,echeance:e.target.value}))} /></div>
                <button className="btn btn-teal" style={{width:'100%',justifyContent:'center'}} onClick={createDossier} disabled={saving}>
                  {saving ? <span className="spinner" /> : 'Créer le dossier'}
                </button>
              </>
            )}

            {/* AVIS */}
            {modalType === 'avis' && (
              <>
                <div className="modal-title">Laisser un avis</div>
                <div className="modal-sub">Partagez votre expérience avec ce notaire</div>
                <div className="form-group">
                  <label>Note</label>
                  <div style={{display:'flex',gap:6}}>
                    {[1,2,3,4,5].map(n=>(
                      <div key={n} onClick={()=>setAvisForm(f=>({...f,note:n}))} style={{fontSize:24,cursor:'pointer',color:n<=avisForm.note?'var(--gold)':'var(--silverxlt)',transition:'color 0.15s'}}>★</div>
                    ))}
                  </div>
                </div>
                <div className="form-group"><label>Commentaire</label><textarea className="input-light" placeholder="Partagez votre expérience…" value={avisForm.commentaire} onChange={e=>setAvisForm(f=>({...f,commentaire:e.target.value}))} /></div>
                <button className="btn btn-gold" style={{width:'100%',justifyContent:'center'}} onClick={submitAvis} disabled={saving}>
                  {saving ? <span className="spinner spinner-dark" /> : 'Publier l\'avis'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
