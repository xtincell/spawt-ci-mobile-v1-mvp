# SPAWT Admin

L'app Android de l'équipe pour piloter SPAWT au téléphone : tableau de bord, files de la communauté (avis et photos, signalements, bugs et retours, « Quelque chose a changé ? », propositions de fiche, lieux proposés, Spawters, ADN en série) et des restaurateurs (lieux, photos, logos, revendications, comptes et espaces Pro, paiements Gold), notifications de l'équipe.

- Expo SDK 55, React Native 0.83, expo-router : les mêmes versions que l'app SPAWT (`app/`).
- Paquet `com.upgraders.spawt.admin`, nom « SPAWT Admin » : s'installe à côté de SPAWT sans la toucher.
- Serveur : le même Supabase (`api.spawt.online`), avec la clé publique anon seulement. Le rôle d'équipe est vérifié côté serveur (RLS, `current_staff()`, fonctions SECURITY DEFINER). L'app ne fait que cacher ce qui n'est pas permis.
- Connexion : Google, ou e-mail et mot de passe. Jamais par numéro (en production, le code 123456 ouvre n'importe quel numéro).
- Ce qui attend la migration `0108_admin_mobile` (dans `supabase/migrations/`) : jetons et réglages de notifications de l'équipe, notifications envoyées par la base, revendications de fiche, logo d'un lieu, photos posées depuis l'app. Sans elle, chaque écran concerné le dit et le reste marche.

## Commandes

```sh
npm install          # ou une jonction vers les paquets de l'app SPAWT (mêmes versions)
npx tsc --noEmit
npx jest
npx expo start       # Metro, pour l'APK de mise au point
```

Les APK d'essai sont compilés par `.github/workflows/spawt-admin-mobile.yml` (Gradle seul, sans EAS ni Play) à chaque envoi sur la branche `claude/admin-mobile`.
