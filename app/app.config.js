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
// Sans APP_VARIANT, la configuration est celle d'app.json, inchangée.
module.exports = ({ config }) => {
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
