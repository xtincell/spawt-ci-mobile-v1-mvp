// Projet Expo de SPAWT Admin et clé de notifications (FCM v1), une seule fois, avec l'accord
// d'Alexandre (13/12/2026). Idempotent : relancé, il ne recrée rien.
//  1. crée le projet @xtincell/spawt-admin s'il n'existe pas ;
//  2. rattache à com.upgraders.spawt.admin la clé FCM déjà téléversée pour SPAWT (compte dédié
//     spawt-expo-fcm@spawt-ci) : aucune nouvelle clé n'est créée, rien ne change pour SPAWT ;
//  3. écrit l'identifiant du projet (public) dans expo-admin.json, pour app.json.
// Ne lit ni n'affiche aucune clé privée.
import fs from "node:fs";

const PROPRIETAIRE = "xtincell";
const NOM = "spawt-admin";
const PAQUET = "com.upgraders.spawt.admin";
const APP_SPAWT = "15ac2301-e901-4caa-a8c8-864c6621bcd0";
const PAQUET_SPAWT = "com.upgraders.spawt";
const COMPTE_FCM = "spawt-expo-fcm@spawt-ci.iam.gserviceaccount.com";

if (!process.env.EXPO_TOKEN) throw new Error("EXPO_TOKEN absent");
async function gql(query, variables) {
  const r = await fetch("https://api.expo.dev/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.EXPO_TOKEN}` },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`Expo HTTP ${r.status}`);
  const b = await r.json();
  if (b.errors?.length) throw new Error("Expo a refusé : " + b.errors.map((e) => e.message).join("; ").slice(0, 300));
  return b.data;
}

// La clé FCM de SPAWT et le compte propriétaire.
const spawt = (await gql(
  `query($id:String!,$p:String!){app{byId(appId:$id){ownerAccount{id name} androidAppCredentials(filter:{applicationIdentifier:$p}){isLegacy googleServiceAccountKeyForFcmV1{id projectIdentifier clientEmail}}}}}`,
  { id: APP_SPAWT, p: PAQUET_SPAWT },
)).app.byId;
if (spawt.ownerAccount.name !== PROPRIETAIRE) throw new Error("Propriétaire Expo inattendu");
const cle = spawt.androidAppCredentials.find((c) => !c.isLegacy)?.googleServiceAccountKeyForFcmV1;
if (!cle || cle.projectIdentifier !== "spawt-ci" || cle.clientEmail !== COMPTE_FCM) throw new Error("Clé FCM de SPAWT introuvable ou inattendue");

// Le projet de SPAWT Admin.
let appId = null;
try {
  appId = (await gql(`query($n:String!){app{byFullName(fullName:$n){id}}}`, { n: `@${PROPRIETAIRE}/${NOM}` })).app.byFullName?.id ?? null;
} catch { appId = null; }
if (!appId) {
  appId = (await gql(`mutation($i:AppInput!){app{createApp(appInput:$i){id}}}`, { i: { accountId: spawt.ownerAccount.id, projectName: NOM } })).app.createApp.id;
  console.log("Projet Expo créé");
}

// Les identifiants Android de SPAWT Admin, avec la clé FCM de SPAWT.
const lire = async () => (await gql(
  `query($id:String!,$p:String!){app{byId(appId:$id){androidAppCredentials(filter:{applicationIdentifier:$p}){id isLegacy googleServiceAccountKeyForFcmV1{id}}}}}`,
  { id: appId, p: PAQUET },
)).app.byId.androidAppCredentials.filter((c) => !c.isLegacy);
let fiches = await lire();
if (fiches.length === 0) {
  await gql(
    `mutation($i:AndroidAppCredentialsInput!,$a:ID!,$p:String!){androidAppCredentials{createAndroidAppCredentials(androidAppCredentialsInput:$i,appId:$a,applicationIdentifier:$p){id}}}`,
    { i: { googleServiceAccountKeyForFcmV1Id: cle.id }, a: appId, p: PAQUET },
  );
} else if (fiches[0].googleServiceAccountKeyForFcmV1?.id !== cle.id) {
  if (fiches[0].googleServiceAccountKeyForFcmV1) throw new Error("Une autre clé FCM est déjà rattachée : rien n'est remplacé");
  await gql(`mutation($id:ID!,$k:ID!){androidAppCredentials{setGoogleServiceAccountKeyForFcmV1(id:$id,googleServiceAccountKeyId:$k){id}}}`, { id: fiches[0].id, k: cle.id });
}
fiches = await lire();
if (fiches.length !== 1 || fiches[0].googleServiceAccountKeyForFcmV1?.id !== cle.id) throw new Error("Vérification du rattachement échouée");

const preuve = { verifieLe: new Date().toISOString(), projet: `@${PROPRIETAIRE}/${NOM}`, projectId: appId, paquet: PAQUET, cleFcmV1Rattachee: true, compteFcm: COMPTE_FCM, nouvelleCleCreee: false };
fs.writeFileSync("expo-admin.json", JSON.stringify(preuve, null, 2) + "\n");
console.log(JSON.stringify(preuve));
