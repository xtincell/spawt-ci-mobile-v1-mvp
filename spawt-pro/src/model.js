import { demoActivity } from "./demoActivity.js";
export const STORAGE_KEY = "spawt-pro-demo-v1";
export const DEMO_TODAY = "2026-11-04";
export const emptyProgram = {
  title: "",
  kind: "Programme",
  description: "",
  date: "2026-11-15",
  time: "11:00",
  price: 0,
  status: "Brouillon",
  image: "jardin-lieu",
};
export const seed = {
  activity: structuredClone(demoActivity),
  place: {
    name: "Le Jardin",
    category: "Cuisine de saison & terrasse",
    neighborhood: "Zone 4, Abidjan",
    address: "Rue des Jardins, Zone 4, Abidjan",
    phone: "+225 00 00 00 00 00",
    email: "contact@exemple.invalid",
    description:
      "Une cuisine généreuse, des produits de saison et une terrasse où prendre le temps. Au Jardin, chaque sortie a le goût d’un bon moment.",
    tastes: ["Brunch", "Terrasse", "Cuisine locale", "Cadre calme"],
    hours: [
      { day: "Lundi", closed: true, open: "12:00", close: "22:30" },
      { day: "Mardi", closed: false, open: "12:00", close: "22:30" },
      { day: "Mercredi", closed: false, open: "12:00", close: "22:30" },
      { day: "Jeudi", closed: false, open: "12:00", close: "22:30" },
      { day: "Vendredi", closed: false, open: "12:00", close: "23:00" },
      { day: "Samedi", closed: false, open: "12:00", close: "23:00" },
      { day: "Dimanche", closed: false, open: "11:00", close: "15:00" },
    ],
  },
  menu: [
    {
      id: "m1",
      name: "Burrata & tomates de saison",
      category: "Entrée",
      price: 6500,
      description: "Basilic frais, huile d’olive et pain grillé.",
    },
    {
      id: "m2",
      name: "Poisson du jour, attiéké & légumes",
      category: "Plat",
      price: 12000,
      description: "Poisson grillé, légumes de saison et sauce maison.",
    },
    {
      id: "m3",
      name: "Poulet braisé du Jardin",
      category: "Plat",
      price: 10000,
      description: "Marinade aux épices douces et accompagnement au choix.",
    },
    {
      id: "m4",
      name: "Douceur coco & mangue",
      category: "Dessert",
      price: 4500,
      description: "Une touche fraîche pour terminer la sortie.",
    },
  ],
  programs: [
    {
      id: "p1",
      title: "Le brunch du dimanche",
      kind: "Programme",
      description:
        "Un dimanche au vert, une table généreuse et le temps de se retrouver.",
      date: "2026-11-08",
      time: "11:00",
      price: 18000,
      status: "Publié",
      image: "restaurant",
    },
    {
      id: "p2",
      title: "Une soirée, de nouvelles saveurs",
      kind: "Programme",
      description:
        "Notre chef fait découvrir son menu de saison, en trois temps.",
      date: "2026-11-13",
      time: "19:00",
      price: 25000,
      status: "Brouillon",
      image: "cheers",
    },
    {
      id: "p3",
      title: "À deux, c’est encore meilleur",
      kind: "Promotion",
      description:
        "Un menu à partager : deux plats et un dessert pour votre prochaine sortie duo.",
      date: "2026-11-20",
      time: "19:00",
      price: 28000,
      status: "Publié",
      image: "cocktails",
    },
  ],
  replies: {},
  actions: [
    {
      id: "a1",
      title: "Fluidifier le service du brunch",
      category: "Service",
      date: "2026-11-08",
      status: "À faire",
      source: "sara",
      note: "Préparer les commandes par table et renforcer le service du dimanche.",
    },
    {
      id: "a2",
      title: "Ajouter une option plus légère",
      category: "Cuisine",
      date: "2026-11-12",
      status: "En cours",
      source: "moussa",
      note: "Tester une assiette de saison, avec une option végétale.",
    },
    {
      id: "a3",
      title: "Imaginer une formule à partager",
      category: "Programme",
      date: "2026-11-15",
      status: "À faire",
      source: "ines",
      note: "Construire une proposition pour les sorties duo.",
    },
  ],
};
export const reviews = [
  {
    id: "sara",
    name: "Sara",
    initials: "SA",
    color: "peach",
    palais: "L’Exploratrice",
    tastes: ["Brunch", "Terrasse"],
    date: "2026-11-02",
    cuisine: 5,
    cadre: 5,
    service: 3,
    theme: "Attente",
    detailed: true,
    comment:
      "Un brunch généreux et une belle terrasse. Le service gagnerait à être plus fluide le dimanche.",
    detail:
      "Nous avons attendu entre les plats alors que plusieurs tables étaient servies en même temps. Un rythme plus régulier rendrait le brunch vraiment agréable. Les portions et l’accueil étaient très bien.",
    visits: 3,
  },
  {
    id: "moussa",
    name: "Moussa",
    initials: "MO",
    color: "sage",
    palais: "Le Gardien du goût",
    tastes: ["Cuisine locale", "Cadre calme"],
    date: "2026-11-01",
    cuisine: 4,
    cadre: 4,
    service: 4,
    theme: "Menu",
    detailed: true,
    comment:
      "Le plat signature me plaît. Une option plus légère serait bienvenue.",
    detail:
      "Le poisson est très bien cuit. Pour mes déjeuners en semaine, j’aimerais pouvoir choisir davantage de légumes et une sauce à part. Le cadre calme est un vrai point fort.",
    visits: 5,
  },
  {
    id: "ines",
    name: "Inès",
    initials: "IN",
    color: "lilac",
    palais: "La Découvreuse",
    tastes: ["Sorties duo", "Découverte"],
    date: "2026-10-30",
    cuisine: 4,
    cadre: 5,
    service: 4,
    theme: "Offre duo",
    detailed: true,
    comment: "Une formule à partager nous donnerait envie de revenir.",
    detail:
      "Nous aimons goûter plusieurs plats à deux. Une formule avec deux petites entrées, un plat à partager et un dessert serait idéale pour découvrir votre cuisine.",
    visits: 1,
  },
  {
    id: "koffi",
    name: "Koffi",
    initials: "KO",
    color: "sand",
    palais: "Le Curieux",
    tastes: ["Brunch", "Cuisine locale"],
    date: "2026-10-24",
    cuisine: 5,
    cadre: 4,
    service: 4,
    theme: "Cuisine",
    detailed: false,
    comment: "Le poulet braisé et son attiéké, très bon moment. À refaire !",
    detail: "",
    visits: 2,
  },
  {
    id: "awa",
    name: "Awa",
    initials: "AW",
    color: "rose",
    palais: "L’Épicurienne",
    tastes: ["Terrasse", "Cadre calme"],
    date: "2026-10-18",
    cuisine: 3,
    cadre: 5,
    service: 2,
    theme: "Attente",
    detailed: true,
    comment:
      "J’adore la terrasse, mais l’attente a vraiment pesé sur notre déjeuner.",
    detail:
      "Quarante minutes avant de recevoir les plats, et une assiette déjà tiède. Je reviendrais pour le cadre si le service devenait plus régulier. Prévenir du temps d’attente aiderait aussi.",
    visits: 2,
  },
  {
    id: "yann",
    name: "Yann",
    initials: "YA",
    color: "blue",
    palais: "Le Nomade",
    tastes: ["Street food", "Sorties entre amis"],
    date: "2026-09-25",
    cuisine: 4,
    cadre: 4,
    service: 5,
    theme: "Accueil",
    detailed: false,
    comment:
      "Une découverte sympa, l’équipe a pris le temps de nous conseiller.",
    detail: "",
    visits: 1,
  },
];
export const money = (n) =>
  new Intl.NumberFormat("fr-FR").format(Number(n)) + " FCFA";
export function affinity(review, tastes) {
  const matching = review.tastes.filter((t) => tastes.includes(t));
  return {
    strong: matching.length >= 2,
    matching,
    label:
      matching.length >= 2
        ? "Affinité forte"
        : matching.length === 1
          ? "Affinité à découvrir"
          : "Affinité à explorer",
  };
}
export function selectReviews({
  query = "",
  filter = "all",
  sort = "recent",
  period = "30",
  tastes = seed.place.tastes,
  rows = reviews,
} = {}) {
  const cutoff = new Date(DEMO_TODAY + "T12:00:00Z");
  cutoff.setUTCDate(cutoff.getUTCDate() - Number(period));
  return rows
    .filter(
      (r) => period === "all" || new Date(r.date + "T12:00:00Z") >= cutoff,
    )
    .filter(
      (r) =>
        filter === "all" ||
        (filter === "affinity" && affinity(r, tastes).strong) ||
        (filter === "detailed" && r.detailed) ||
        (filter === "critical" && Math.min(r.cuisine, r.cadre, r.service) <= 2),
    )
    .filter((r) =>
      (r.name + " " + r.comment + " " + r.theme + " " + r.tastes.join(" "))
        .toLocaleLowerCase("fr")
        .includes(query.toLocaleLowerCase("fr")),
    )
    .sort((a, b) =>
      sort === "lowest"
        ? total(a) - total(b)
        : sort === "affinity"
          ? affinity(b, tastes).matching.length -
            affinity(a, tastes).matching.length
          : new Date(b.date) - new Date(a.date),
    );
}
export const total = (r) => (r.cuisine + r.cadre + r.service) / 3;
export const average = (rows, key) =>
  rows.length ? rows.reduce((sum, r) => sum + r[key], 0) / rows.length : null;
export function loadState(storage) {
  try {
    const value = JSON.parse(storage.getItem(STORAGE_KEY));
    if (
      value?.version === 1 &&
      value.data?.place &&
      Array.isArray(value.data.programs) &&
      Array.isArray(value.data.actions) &&
      Array.isArray(value.data.menu) &&
      value.data.replies
    )
      return value.data;
  } catch {}
  return structuredClone(seed);
}
export function validateProgram(program) {
  if (!program.title.trim()) return "Donne un nom à cette expérience.";
  if (!program.description.trim())
    return "Ajoute une description pour les spawters.";
  if (!program.date || program.date < DEMO_TODAY)
    return "Choisis une date à venir dans cette démonstration.";
  if (!Number.isFinite(Number(program.price)) || Number(program.price) < 0)
    return "Le tarif doit être un montant positif ou zéro.";
  return "";
}

const profileDetails = {
  sara: {
    stage: "Djidji",
    specialties: ["Brunchs", "Terrasses"],
    badges: ["Œil du cadre", "Brunch lover"],
    reputation: "Retours précis",
    reviewCount: 48,
    relevant: true,
  },
  moussa: {
    stage: "Guide",
    specialties: ["Cuisine ivoirienne", "Menus de saison"],
    badges: ["Tables locales", "Goût du détail"],
    reputation: "Contributeur régulier",
    reviewCount: 87,
    relevant: true,
  },
  ines: {
    stage: "Détective",
    specialties: ["Sorties duo", "Nouvelles adresses"],
    badges: ["À deux c’est mieux", "Découvreuse"],
    reputation: "Suggestions concrètes",
    reviewCount: 26,
    relevant: true,
  },
  koffi: {
    stage: "Djidji",
    specialties: ["Braises", "Cuisine locale"],
    badges: ["La braise juste", "Tables locales"],
    reputation: "Passionné de terrain",
    reviewCount: 54,
    relevant: true,
  },
  awa: {
    stage: "Guide",
    specialties: ["Qualité du service", "Cadres calmes"],
    badges: ["Attention au détail", "Regard juste"],
    reputation: "Retours détaillés",
    reviewCount: 92,
    relevant: true,
  },
  yann: {
    stage: "Explorateur",
    specialties: ["Street food", "Sorties entre amis"],
    badges: ["Premier Spawt"],
    reputation: "Nouveaux regards",
    reviewCount: 12,
    relevant: false,
  },
};
for (const person of reviews) Object.assign(person, profileDetails[person.id]);
seed.reviews = structuredClone(reviews);
seed.place.photo = "/brand/jardin-lieu.webp";
seed.place.gallery = ["jardin-lieu", "jardin-terrasse", "jardin-service"];
seed.menu.forEach(
  (item, i) =>
    (item.image = [
      "jardin-burrata",
      "jardin-poisson",
      "jardin-poulet",
      "jardin-dessert",
    ][i]),
);
seed.programs.forEach(
  (p, i) =>
    (p.image = ["jardin-terrasse", "jardin-service", "jardin-poisson"][i]),
);
