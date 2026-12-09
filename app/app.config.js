// Configuration Expo : app.json reste la source ; ce fichier ne fait que dériver la variante bêta.
//
// APP_VARIANT=beta construit « SPAWT Bêta », hors Play Store :
//  - un paquet à part (com.upgraders.spawt.beta) qui s'installe à côté de l'app du Play Store ;
//  - une icône marquée « BÊTA » ;
//  - aucun lien spawt.online : ils restent à l'app du Play Store ;
//  - pas de google-services.json (il ne connaît que com.upgraders.spawt) : connexion par numéro,
//    pas de notifications au début (push-token.ts gère déjà ce cas) ;
//  - pas de mises à jour à distance : la bêta ne reçoit que ses propres APK ;
//  - version 1.2.0-beta.N, N = SPAWT_BETA_BUILD (numéro de l'APK bêta, aussi versionCode).
//
// SPAWT_PLAY_BETA=N construit la bêta du canal de test fermé « Bêta » de la Console Play :
// la même app (com.upgraders.spawt, même signature, connexion Google, notifications, liens),
// en version 1.2.0-beta.N, versionCode 100 + N. Les testeurs la reçoivent par Play à la place de
// SPAWT ; les fonctions de la bêta s'allument par EXPO_PUBLIC_FLAG_SCOPE=beta (profil EAS beta-play).
// Les versionCode 101 et plus restent à la bêta : une version publique 64 à 99 ne la remplace pas
// chez les testeurs.
// Sans APP_VARIANT ni SPAWT_PLAY_BETA, la configuration est celle d'app.json, inchangée.
module.exports = ({ config }) => {
  if (process.env.SPAWT_PLAY_BETA) {
    const n = Number.parseInt(process.env.SPAWT_PLAY_BETA, 10);
    if (!Number.isInteger(n) || n < 1 || n > 899) throw new Error("SPAWT_PLAY_BETA doit être un entier de 1 à 899");
    return {
      ...config,
      version: `1.2.0-beta.${n}`,
      android: { ...config.android, versionCode: 100 + n },
      extra: { ...config.extra, variant: "beta-play" },
    };
  }
  if (process.env.APP_VARIANT !== "beta") return config;
  const n = Number.parseInt(process.env.SPAWT_BETA_BUILD || "1", 10);
  if (!Number.isInteger(n) || n < 1) throw new Error("SPAWT_BETA_BUILD doit être un entier positif");
  const android = {
    ...config.android,
    package: "com.upgraders.spawt.beta",
    versionCode: n,
    adaptiveIcon: { ...config.android.adaptiveIcon, foregroundImage: "./assets/adaptive-icon-beta.png" },
    intentFilters: [],
  };
  delete android.googleServicesFile;
  return {
    ...config,
    name: "SPAWT Bêta",
    version: `1.2.0-beta.${n}`,
    icon: "./assets/icon-beta.png",
    android,
    updates: { ...config.updates, enabled: false },
    extra: { ...config.extra, variant: "beta" },
  };
};
