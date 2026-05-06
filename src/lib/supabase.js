import { createClient } from '@supabase/supabase-js'

// ⚠️ Remplace ces deux valeurs par celles de ton projet Supabase
// dashboard.supabase.com → ton projet → Settings → API
const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL || 'https://TON_PROJET.supabase.co'
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY || 'ta_cle_anon'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// ─── Auth helpers ───────────────────────────────────────────
export const authHelpers = {
  async signUp({ email, password, prenom, nom, role, extras = {} }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { prenom, nom, role, ...extras },
      },
    })
    if (error) throw error

    // Créer le profil dans la table profiles
    if (data.user) {
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        email,
        prenom,
        nom,
        role,
        ...extras,
      })
      if (profileError) console.error('Profile insert error:', profileError)
    }
    return data
  },

  async signIn({ email, password }) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  },

  async signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  async getSession() {
    const { data } = await supabase.auth.getSession()
    return data.session
  },
}

// ─── Database helpers ────────────────────────────────────────
export const db = {
  // Profils
  async getProfile(userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    if (error) throw error
    return data
  },

  async updateProfile(userId, updates) {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single()
    if (error) throw error
    return data
  },

  // Notaires
  async getNotaires({ specialite, ville, search } = {}) {
    let query = supabase
      .from('notaires')
      .select(`
        *,
        profiles (id, prenom, nom, email, ville, telephone),
        disponibilites (id, date, heure_debut, heure_fin, statut)
      `)
      .eq('valide', true)

    if (ville) query = query.ilike('profiles.ville', `%${ville}%`)
    const { data, error } = await query.order('note_moyenne', { ascending: false })
    if (error) throw error

    let results = data || []
    if (search) {
      const s = search.toLowerCase()
      results = results.filter(n =>
        `${n.profiles?.prenom} ${n.profiles?.nom} ${n.etude} ${n.specialites?.join(' ')}`.toLowerCase().includes(s)
      )
    }
    if (specialite) {
      results = results.filter(n => n.specialites?.some(s => s.toLowerCase().includes(specialite.toLowerCase())))
    }
    return results
  },

  async getNotaireByUserId(userId) {
    const { data, error } = await supabase
      .from('notaires')
      .select('*, profiles(*)')
      .eq('user_id', userId)
      .single()
    if (error && error.code !== 'PGRST116') throw error
    return data
  },

  async updateNotaire(notaireId, updates) {
    const { data, error } = await supabase
      .from('notaires')
      .update(updates)
      .eq('id', notaireId)
      .select()
      .single()
    if (error) throw error
    return data
  },

  // Disponibilités
  async getDisponibilites(notaireId, month, year) {
    const start = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const end = `${year}-${String(month + 1).padStart(2, '0')}-31`
    const { data, error } = await supabase
      .from('disponibilites')
      .select('*')
      .eq('notaire_id', notaireId)
      .gte('date', start)
      .lte('date', end)
      .order('date')
    if (error) throw error
    return data || []
  },

  async addDisponibilite(notaireId, { date, heure_debut, heure_fin, statut = 'libre' }) {
    const { data, error } = await supabase
      .from('disponibilites')
      .insert({ notaire_id: notaireId, date, heure_debut, heure_fin, statut })
      .select()
      .single()
    if (error) throw error
    return data
  },

  // Rendez-vous
  async getRdvs({ agentId, notaireId } = {}) {
    let query = supabase
      .from('rendez_vous')
      .select(`
        *,
        agent:profiles!rendez_vous_agent_id_fkey (id, prenom, nom, email),
        notaire:notaires!rendez_vous_notaire_id_fkey (
          id, etude,
          profile:profiles!notaires_user_id_fkey (prenom, nom)
        )
      `)
      .order('date', { ascending: true })

    if (agentId) query = query.eq('agent_id', agentId)
    if (notaireId) query = query.eq('notaire_id', notaireId)

    const { data, error } = await query
    if (error) throw error
    return data || []
  },

  async createRdv({ agentId, notaireId, disponibiliteId, type, format, bien, notes }) {
    const { data: dispo } = await supabase
      .from('disponibilites')
      .select('date, heure_debut')
      .eq('id', disponibiliteId)
      .single()

    const { data, error } = await supabase
      .from('rendez_vous')
      .insert({
        agent_id: agentId,
        notaire_id: notaireId,
        disponibilite_id: disponibiliteId,
        date: dispo?.date,
        heure: dispo?.heure_debut,
        type,
        format,
        bien,
        notes,
        statut: 'pending',
      })
      .select()
      .single()
    if (error) throw error

    // Marquer le créneau comme réservé
    await supabase.from('disponibilites').update({ statut: 'reserve' }).eq('id', disponibiliteId)

    return data
  },

  async updateRdvStatut(rdvId, statut) {
    const { data, error } = await supabase
      .from('rendez_vous')
      .update({ statut })
      .eq('id', rdvId)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async deleteRdv(rdvId) {
    const { error } = await supabase.from('rendez_vous').delete().eq('id', rdvId)
    if (error) throw error
  },

  // Dossiers
  async getDossiers({ agentId, notaireId } = {}) {
    let query = supabase
      .from('dossiers')
      .select(`
        *,
        agent:profiles!dossiers_agent_id_fkey (prenom, nom),
        notaire:notaires!dossiers_notaire_id_fkey (etude, profiles(prenom, nom))
      `)
      .order('created_at', { ascending: false })

    if (agentId) query = query.eq('agent_id', agentId)
    if (notaireId) query = query.eq('notaire_id', notaireId)

    const { data, error } = await query
    if (error) throw error
    return data || []
  },

  async createDossier({ agentId, notaireId, bien, type, acheteur, echeance }) {
    const ref = 'DOS-' + new Date().getFullYear() + '-' + String(Date.now()).slice(-3)
    const { data, error } = await supabase
      .from('dossiers')
      .insert({ agent_id: agentId, notaire_id: notaireId, bien, type, acheteur, echeance, statut: 'Nouveau', reference: ref })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async updateDossierStatut(dossierId, statut) {
    const { data, error } = await supabase
      .from('dossiers')
      .update({ statut })
      .eq('id', dossierId)
      .select()
      .single()
    if (error) throw error
    return data
  },

  // Messages
  async getMessages(userId, otherId) {
    const { data, error } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_from_id_fkey(prenom, nom, role)')
      .or(`and(from_id.eq.${userId},to_id.eq.${otherId}),and(from_id.eq.${otherId},to_id.eq.${userId})`)
      .order('created_at', { ascending: true })
    if (error) throw error
    return data || []
  },

  async getConversations(userId) {
    const { data, error } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_from_id_fkey(prenom, nom, role), receiver:profiles!messages_to_id_fkey(prenom, nom, role)')
      .or(`from_id.eq.${userId},to_id.eq.${userId}`)
      .order('created_at', { ascending: false })
    if (error) throw error

    // Dédupliquer par interlocuteur
    const seen = new Set()
    const convs = []
    for (const m of (data || [])) {
      const otherId = m.from_id === userId ? m.to_id : m.from_id
      if (!seen.has(otherId)) {
        seen.add(otherId)
        const other = m.from_id === userId ? m.receiver : m.sender
        convs.push({ id: otherId, name: `${other?.prenom || ''} ${other?.nom || ''}`, role: other?.role, lastMsg: m })
      }
    }
    return convs
  },

  async sendMessage(fromId, toId, text) {
    const { data, error } = await supabase
      .from('messages')
      .insert({ from_id: fromId, to_id: toId, text, read: false })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async markMessagesRead(userId, fromId) {
    await supabase
      .from('messages')
      .update({ read: true })
      .eq('to_id', userId)
      .eq('from_id', fromId)
  },

  async getUnreadCount(userId) {
    const { count } = await supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('to_id', userId)
      .eq('read', false)
    return count || 0
  },

  // Avis
  async getAvis(notaireId) {
    const { data, error } = await supabase
      .from('avis')
      .select('*, agent:profiles!avis_agent_id_fkey(prenom, nom)')
      .eq('notaire_id', notaireId)
      .eq('signale', false)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  },

  async createAvis({ agentId, notaireId, note, commentaire }) {
    const { data, error } = await supabase
      .from('avis')
      .insert({ agent_id: agentId, notaire_id: notaireId, note, commentaire })
      .select()
      .single()
    if (error) throw error
    // Recalculer la note moyenne
    const { data: allAvis } = await supabase.from('avis').select('note').eq('notaire_id', notaireId)
    if (allAvis?.length) {
      const avg = allAvis.reduce((s, a) => s + a.note, 0) / allAvis.length
      await supabase.from('notaires').update({ note_moyenne: avg.toFixed(1), nb_avis: allAvis.length }).eq('id', notaireId)
    }
    return data
  },

  // Admin
  async getAllUsers() {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  },

  async getAllNotaires() {
    const { data, error } = await supabase
      .from('notaires')
      .select('*, profiles(*)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  },

  async getAllRdvs() {
    const { data, error } = await supabase
      .from('rendez_vous')
      .select('*, agent:profiles!rendez_vous_agent_id_fkey(prenom, nom), notaire:notaires!rendez_vous_notaire_id_fkey(etude, profiles(prenom, nom))')
      .order('date', { ascending: false })
    if (error) throw error
    return data || []
  },

  async validateNotaire(notaireId, valide) {
    const { error } = await supabase.from('notaires').update({ valide }).eq('id', notaireId)
    if (error) throw error
  },

  async suspendUser(userId, suspended) {
    const { error } = await supabase.from('profiles').update({ suspended }).eq('id', userId)
    if (error) throw error
  },

  // Real-time subscriptions
  subscribeToMessages(userId, callback) {
    return supabase
      .channel('messages-' + userId)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `to_id=eq.${userId}`,
      }, callback)
      .subscribe()
  },

  subscribeToRdvs(notaireId, callback) {
    return supabase
      .channel('rdvs-' + notaireId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'rendez_vous',
        filter: `notaire_id=eq.${notaireId}`,
      }, callback)
      .subscribe()
  },
}
