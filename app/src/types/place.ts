// PRD §6 — ADN du Lieu (5 axes) + §13.2 — table place_adn

export const ADN_AXES = [
  "local_international",
  "informel_etabli",
  "budget_premium",
  "populaire_prive",
  "decontracte_habille",
] as const;

export type AdnAxis = (typeof ADN_AXES)[number];

export interface AdnAxisLabels {
  axis: AdnAxis;
  negativePole: string;
  positivePole: string;
  measures: string;
}

export const ADN_AXIS_LABELS: Record<AdnAxis, AdnAxisLabels> = {
  local_international: {
    axis: "local_international",
    negativePole: "Local",
    positivePole: "International",
    measures: "Cuisine d'ici vs cuisine du monde",
  },
  informel_etabli: {
    axis: "informel_etabli",
    negativePole: "Informel",
    positivePole: "Établi",
    measures: "Maquis de rue vs établissement structuré",
  },
  budget_premium: {
    axis: "budget_premium",
    negativePole: "Budget",
    positivePole: "Premium",
    measures: "Accessibilité financière",
  },
  populaire_prive: {
    axis: "populaire_prive",
    negativePole: "Populaire",
    positivePole: "Privé",
    measures: "Notoriété large vs adresse cachée",
  },
  decontracte_habille: {
    axis: "decontracte_habille",
    negativePole: "Décontracté",
    positivePole: "Habillé",
    measures: "Ambiance relax vs setting soigné",
  },
};

export type CuisineCategory =
  | "ivoirienne"
  | "ouest_africaine"
  | "francaise"
  | "italienne"
  | "asiatique"
  | "libanaise"
  | "fusion"
  | "burger_pizza"
  | "patisserie"
  | "cafe"
  | "autre";

export type PlaceSignal =
  | "coup_de_coeur"
  | "pepite_verifiee"
  | "institution"
  | "fidelite"
  | "decouverte"
  | "table_diverse"
  | "noctambule_verifie";

export interface PlaceLocation {
  lat: number | null;
  lng: number | null;
  /** Description ouest-africaine ("en face de la pharmacie X") — PRD §14.2 */
  descriptive_address: string;
  neighborhood: string;
  city: string;
}

export interface PriceRange {
  /** Tranche déclarée — PRD §3.1 Feature 10 */
  tier: 1 | 2 | 3 | null; // 1=économique, 2=moyen, 3=premium
  /** Optionnel : panier moyen indicatif en FCFA */
  avg_ticket_xof?: number;
  /** Estimation locale du repas, dérivée de la carte. */
  menu_estimate_xof?: number;
}

export interface Place {
  editorial_profile?: import("zod").infer<typeof import("./place.schema").EditorialProfileSchema> | null;
  id: string;
  name: string;
  cuisine: CuisineCategory[];
  location: PlaceLocation;
  price: PriceRange;
  /** Heures d'ouverture — format simple tableau de slots par jour */
  hours: Record<DayOfWeek, OpeningSlot[]>;
  phone: string | null;
  whatsapp: string | null;
  cover_photo_url: string | null;
  logo_url?: string | null | undefined;
  signage_url?: string | null | undefined;
  gallery_urls: string[];
  /** Photos du menu (onglet Menu de la fiche — R17/R19, migration 0030) */
  menu_urls: string[];
  /** Signaux spéciaux affichés sur la fiche (PRD §6.3) */
  signals: PlaceSignal[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
  /** Dernier spawt vérifié réel, agrégé côté serveur. Une fiche seule ne donne aucune date. */
  last_spawt_at?: string | null;
}

export type DayOfWeek = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface OpeningSlot {
  open: string; // "HH:mm"
  close: string;
}

/** ADN du lieu (PRD §13.2) */
export interface PlaceAdn {
  place_id: string;
  axe_local_international: number; // [-1, 1]
  axe_informel_etabli: number;
  axe_budget_premium: number;
  axe_populaire_prive: number;
  axe_decontracte_habille: number;
  /** [0, 1] — fiabilité, calculée sur `sample_size`. */
  confidence_score: number;
  /**
   * Compteur PUBLIC : avis de la communauté uniquement. C'est le seul nombre
   * qu'on montre au spawter (FR-032 : les avis fondateurs ne le gonflent pas).
   */
  total_reviews: number;
  /**
   * Échantillon RÉEL du calcul — avis fondateurs inclus. Sert à décider si le
   * radar est affichable (FR-026 : « < 5 avis, seed inclus » → ADN en
   * construction). Ne jamais l'afficher : ce n'est pas le chiffre public.
   */
  sample_size: number;
  /**
   * Le radar est-il révélé ? Décidé UNE FOIS côté serveur (migration 0059),
   * avec cliquet : le seuil monte avec la base (3 avis jusqu'à 3 000 Spawters,
   * puis 1/1000e, plafonné à 10) mais ne reprend jamais un radar acquis.
   * L'app ne recalcule rien : elle n'a pas à connaître la taille de la base
   * pour afficher une fiche.
   */
  adn_revealed: boolean;
  /** Note communautaire pondérée par stade (PRD §3.1 Feature 6) */
  weighted_rating: number;
  updated_at: string;
  /** Saisie de l'équipe (ADN éditorial) ; 0 = rien saisi. Absente des anciennes lectures. */
  base_axe_local_international?: number | undefined;
  base_axe_informel_etabli?: number | undefined;
  base_axe_budget_premium?: number | undefined;
  base_axe_populaire_prive?: number | undefined;
  base_axe_decontracte_habille?: number | undefined;
}
