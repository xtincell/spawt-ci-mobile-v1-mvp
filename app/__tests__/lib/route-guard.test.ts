import { getRouteGuardDecision } from "../../src/lib/route-guard";
import { getStateFromPath } from "expo-router/build/fork/getStateFromPath";
import { getMockConfig } from "expo-router/build/testing-library/mock-config";

it("Dico → Carte sans compte quitte réellement les onglets pour la connexion", () => {
  // Les deux index partagent l'URL /. Expo tient compte du groupe déjà ouvert.
  const config = getMockConfig([
    "_layout", "index", "saveurs",
    "(tabs)/_layout", "(tabs)/index", "(tabs)/carte",
    "(onboarding)/_layout", "(onboarding)/bienvenue", "(onboarding)/carte",
  ]);
  const guest = { hydrating: false, hasSpawter: false };
  expect(getRouteGuardDecision({ ...guest, firstSegment: "saveurs" })).toEqual({ ready: true });
  const decision = getRouteGuardDecision({ ...guest, firstSegment: "(tabs)" });
  if (decision.ready || !decision.redirect) throw new Error("Redirection attendue");
  const state = getStateFromPath(decision.redirect, config, ["(tabs)", "carte"])?.routes[0]?.state;
  const target = state?.routes[0]?.name;
  expect(target).toBe("(onboarding)");
  expect(state?.routes[0]?.state?.routes[0]?.name).toBe("bienvenue");
  expect(getRouteGuardDecision({ ...guest, firstSegment: target })).toEqual({ ready: true });
});

it("attend la restauration avant de refuser un lien vers l'historique, puis laisse entrer le compte retrouvé", () => {
  expect(getRouteGuardDecision({ firstSegment: "spawts", hydrating: true, hasSpawter: false })).toEqual({ ready: false });
  expect(getRouteGuardDecision({ firstSegment: "spawts", hydrating: false, hasSpawter: true })).toEqual({ ready: true });
});

it("renvoie à l'accueil une session fermée sur l'historique ou un formulaire d'avis", () => {
  expect(getRouteGuardDecision({ firstSegment: "spawts", hydrating: false, hasSpawter: false })).toEqual({ ready: false, redirect: "/" });
  expect(getRouteGuardDecision({ firstSegment: "review", hydrating: false, hasSpawter: false })).toEqual({ ready: false, redirect: "/" });
});

it("garde les fiches publiques et l'inscription accessibles hors session", () => {
  expect(getRouteGuardDecision({ firstSegment: "place", hydrating: false, hasSpawter: false })).toEqual({ ready: true });
  expect(getRouteGuardDecision({ firstSegment: "(onboarding)", hydrating: false, hasSpawter: false })).toEqual({ ready: true });
});

it("masque l'accueil initial jusqu'au routage du compte connecté vers ses onglets", () => {
  expect(getRouteGuardDecision({ firstSegment: undefined, hydrating: false, hasSpawter: true })).toEqual({ ready: false, redirect: "/(tabs)" });
  expect(getRouteGuardDecision({ firstSegment: "(tabs)", hydrating: false, hasSpawter: true })).toEqual({ ready: true });
});
