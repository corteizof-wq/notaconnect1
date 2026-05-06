-- ============================================================
-- NotaConnect — Schéma Supabase complet
-- À exécuter dans : dashboard.supabase.com → SQL Editor → New query
-- ============================================================

-- 1. TABLE PROFILES (tous les utilisateurs)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  prenom TEXT NOT NULL,
  nom TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('agent', 'notaire', 'admin')),
  ville TEXT,
  telephone TEXT,
  carte_t TEXT,           -- agents uniquement
  suspended BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. TABLE NOTAIRES (profil professionnel notaire)
CREATE TABLE notaires (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  etude TEXT NOT NULL,
  adresse TEXT,
  specialites TEXT[] DEFAULT '{}',
  bio TEXT,
  note_moyenne DECIMAL(3,2) DEFAULT 4.5,
  nb_avis INTEGER DEFAULT 0,
  premium BOOLEAN DEFAULT FALSE,
  valide BOOLEAN DEFAULT FALSE,   -- validation admin requise
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TABLE DISPONIBILITES
CREATE TABLE disponibilites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notaire_id UUID NOT NULL REFERENCES notaires(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  heure_debut TIME NOT NULL,
  heure_fin TIME NOT NULL,
  statut TEXT DEFAULT 'libre' CHECK (statut IN ('libre', 'reserve', 'bloque')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABLE RENDEZ_VOUS
CREATE TABLE rendez_vous (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES profiles(id),
  notaire_id UUID NOT NULL REFERENCES notaires(id),
  disponibilite_id UUID REFERENCES disponibilites(id),
  date DATE,
  heure TEXT,
  type TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'En étude',
  bien TEXT,
  notes TEXT,
  statut TEXT DEFAULT 'pending' CHECK (statut IN ('pending', 'confirmed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TABLE DOSSIERS
CREATE TABLE dossiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT UNIQUE,
  agent_id UUID NOT NULL REFERENCES profiles(id),
  notaire_id UUID NOT NULL REFERENCES notaires(id),
  bien TEXT NOT NULL,
  type TEXT NOT NULL,
  acheteur TEXT,
  echeance DATE,
  statut TEXT DEFAULT 'Nouveau',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABLE MESSAGES
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id UUID NOT NULL REFERENCES profiles(id),
  to_id UUID NOT NULL REFERENCES profiles(id),
  text TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. TABLE AVIS
CREATE TABLE avis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES profiles(id),
  notaire_id UUID NOT NULL REFERENCES notaires(id),
  note INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
  commentaire TEXT,
  signale BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(agent_id, notaire_id)
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) — Sécurité des données
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE notaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE disponibilites ENABLE ROW LEVEL SECURITY;
ALTER TABLE rendez_vous ENABLE ROW LEVEL SECURITY;
ALTER TABLE dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE avis ENABLE ROW LEVEL SECURITY;

-- Profiles : chacun voit tous les profils, modifie le sien
CREATE POLICY "Profiles visibles par tous" ON profiles FOR SELECT USING (true);
CREATE POLICY "Profil modifiable par son propriétaire" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Profil créable à l'inscription" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Notaires : visibles par tous, modifiables par le notaire lui-même
CREATE POLICY "Notaires visibles" ON notaires FOR SELECT USING (true);
CREATE POLICY "Notaire modifiable par lui-même" ON notaires FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Notaire créable par l'utilisateur" ON notaires FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Disponibilités : visibles par tous, gérées par le notaire
CREATE POLICY "Dispos visibles" ON disponibilites FOR SELECT USING (true);
CREATE POLICY "Dispos gérées par le notaire" ON disponibilites FOR ALL USING (
  EXISTS (SELECT 1 FROM notaires WHERE id = notaire_id AND user_id = auth.uid())
);

-- RDV : visibles par agent ou notaire concerné
CREATE POLICY "RDV visible par les participants" ON rendez_vous FOR SELECT USING (
  agent_id = auth.uid() OR
  EXISTS (SELECT 1 FROM notaires WHERE id = notaire_id AND user_id = auth.uid())
);
CREATE POLICY "RDV créable par agent" ON rendez_vous FOR INSERT WITH CHECK (agent_id = auth.uid());
CREATE POLICY "RDV modifiable par les participants" ON rendez_vous FOR UPDATE USING (
  agent_id = auth.uid() OR
  EXISTS (SELECT 1 FROM notaires WHERE id = notaire_id AND user_id = auth.uid())
);

-- Dossiers : visibles par les deux parties
CREATE POLICY "Dossiers visibles" ON dossiers FOR SELECT USING (
  agent_id = auth.uid() OR
  EXISTS (SELECT 1 FROM notaires WHERE id = notaire_id AND user_id = auth.uid())
);
CREATE POLICY "Dossier créable par agent" ON dossiers FOR INSERT WITH CHECK (agent_id = auth.uid());
CREATE POLICY "Dossier modifiable" ON dossiers FOR UPDATE USING (
  agent_id = auth.uid() OR
  EXISTS (SELECT 1 FROM notaires WHERE id = notaire_id AND user_id = auth.uid())
);

-- Messages : visibles par expéditeur ou destinataire
CREATE POLICY "Messages visibles" ON messages FOR SELECT USING (
  from_id = auth.uid() OR to_id = auth.uid()
);
CREATE POLICY "Message envoyable" ON messages FOR INSERT WITH CHECK (from_id = auth.uid());
CREATE POLICY "Message marquable comme lu" ON messages FOR UPDATE USING (to_id = auth.uid());

-- Avis : visibles par tous, postés par l'agent
CREATE POLICY "Avis visibles" ON avis FOR SELECT USING (true);
CREATE POLICY "Avis postable par agent" ON avis FOR INSERT WITH CHECK (agent_id = auth.uid());

-- ============================================================
-- REAL-TIME — Activer pour messagerie temps réel
-- ============================================================
-- Dashboard Supabase → Database → Replication → 
-- Activer : messages, rendez_vous, disponibilites

-- ============================================================
-- TRIGGER — Créer le profil notaire automatiquement
-- ============================================================
CREATE OR REPLACE FUNCTION create_notaire_profile()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'notaire' THEN
    INSERT INTO notaires (user_id, etude, valide)
    VALUES (NEW.id, COALESCE(NEW.etude, 'Mon Étude'), FALSE)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_profile_created
  AFTER INSERT ON profiles
  FOR EACH ROW EXECUTE FUNCTION create_notaire_profile();

-- ============================================================
-- DATA DE DÉMONSTRATION (optionnel)
-- ============================================================
-- Crée un admin de démo (à faire via l'interface d'inscription)
-- puis dans SQL Editor :
-- UPDATE profiles SET role = 'admin' WHERE email = 'ton@email.fr';
