import {
  boundsOf, directionsUrl, freshnessAge, hasLandmark, hasPublishedHours, hoursLine, missingTiles,
  parseRoute, routeRequestUrl, weekDays, yangoUrls,
} from "../fiche-fraiche";
import type { DayOfWeek, OpeningSlot } from "../../types/place";

// Le Chā en base le 09/12/2026 : lundi fermé, 12 h – 22 h, 23 h le vendredi et le samedi.
const LE_CHA: Partial<Record<DayOfWeek, OpeningSlot[]>> = {
  mon: [], tue: [{ open: "12:00", close: "22:00" }], wed: [{ open: "12:00", close: "22:00" }], thu: [{ open: "12:00", close: "22:00" }],
  fri: [{ open: "12:00", close: "23:00" }], sat: [{ open: "12:00", close: "23:00" }], sun: [{ open: "12:00", close: "22:00" }],
};
// Mercredi 9 décembre 2026, heure du lieu.
const at = (h: number, m = 0, day = 9) => new Date(2026, 11, day, h, m);

describe("la ligne des horaires", () => {
  it("dit ouvert jusqu'à…, puis « ferme bientôt » dans la dernière heure", () => {
    expect(hoursLine(LE_CHA, at(19))).toEqual({ state: "open", until: "22:00" });
    expect(hoursLine(LE_CHA, at(21, 20))).toEqual({ state: "soon", until: "22:00", minutes: 40 });
    expect(hoursLine(LE_CHA, at(21, 0))).toEqual({ state: "soon", until: "22:00", minutes: 60 });
  });
  it("dit fermé et quand ça rouvre, lundi compris", () => {
    expect(hoursLine(LE_CHA, at(10))).toEqual({ state: "closed", next: { inDays: 0, day: "wed", at: "12:00" } });
    // Lundi 7 décembre : fermé toute la journée, rouvre mardi.
    expect(hoursLine(LE_CHA, at(13, 0, 7))).toEqual({ state: "closed", next: { inDays: 1, day: "tue", at: "12:00" } });
    // Dimanche soir après la fermeture : rouvre mardi, dans deux jours.
    expect(hoursLine(LE_CHA, at(23, 0, 13))).toEqual({ state: "closed", next: { inDays: 2, day: "tue", at: "12:00" } });
  });
  it("ne dit rien sans horloge du lieu ni horaires publiés", () => {
    expect(hoursLine(LE_CHA, undefined)).toEqual({ state: "unknown" });
    expect(hoursLine({}, at(19))).toEqual({ state: "unknown" });
  });
  it("gère un service de nuit qui passe minuit", () => {
    const nuit = { fri: [{ open: "20:00", close: "02:00" }], sat: [{ open: "20:00", close: "02:00" }] };
    expect(hoursLine(nuit, new Date(2026, 11, 12, 1, 30))).toEqual({ state: "soon", until: "02:00", minutes: 30 });
    expect(hoursLine(nuit, new Date(2026, 11, 11, 23, 0))).toEqual({ state: "open", until: "02:00" });
  });
  it("marque aujourd'hui et barre seulement les jours publiés sans créneau", () => {
    const days = weekDays(LE_CHA, at(19));
    expect(days.map((d) => d.day)).toEqual(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
    expect(days.filter((d) => d.today).map((d) => d.day)).toEqual(["wed"]);
    expect(days.filter((d) => d.closed).map((d) => d.day)).toEqual(["mon"]);
    expect(weekDays({ tue: [{ open: "12:00", close: "22:00" }] }, undefined).some((d) => d.closed || d.today)).toBe(false);
    expect(hasPublishedHours(LE_CHA)).toBe(true);
    expect(hasPublishedHours({})).toBe(false);
  });
});

describe("les horaires datés", () => {
  const now = new Date(2026, 11, 9, 18, 0);
  it("compte en jours de calendrier", () => {
    expect(freshnessAge(new Date(2026, 11, 9, 8).toISOString(), now)).toEqual({ kind: "today" });
    expect(freshnessAge(new Date(2026, 11, 8, 23).toISOString(), now)).toEqual({ kind: "yesterday" });
    expect(freshnessAge(new Date(2026, 11, 6, 12).toISOString(), now)).toEqual({ kind: "days", days: 3 });
    expect(freshnessAge(new Date(2026, 9, 1).toISOString(), now)).toMatchObject({ kind: "date" });
  });
  it("ne date rien sans date lisible", () => {
    expect(freshnessAge(null, now)).toBeNull();
    expect(freshnessAge("pas une date", now)).toBeNull();
  });
});

describe("« À toi de le dire » : seulement ce qui manque en base", () => {
  it("Le Chā : ni numéro, ni repère, horaires sans date", () => {
    expect(missingTiles({ phone: null, address: "Rue Paul Langevin, Zone 4", hoursDated: false, canReport: true }))
      .toEqual(["numero", "repere", "ouvert", "change"]);
  });
  it("un lieu complet ne garde que « Changé ? », et rien si le signalement n'est pas ouvert", () => {
    const complet = { phone: "+225 27 22 00 00 00", address: "En face d'Ibis Styles, Marcory", hoursDated: true };
    expect(missingTiles({ ...complet, canReport: true })).toEqual(["change"]);
    expect(missingTiles({ ...complet, canReport: false })).toEqual([]);
  });
  it("reconnaît un repère dans l'adresse, accents ou pas", () => {
    for (const a of ["derrière le pressing de Biétry", "Carrefour Bluetooth Angré", "a coté des galeries Peyrissac", "entre Notre-Dame d'Afrique et NSIA", "Immeuble Le Phare"]) {
      expect(hasLandmark(a)).toBe(true);
    }
    for (const a of ["Rue Paul Langevin, Zone 4", "", null, "Rue du Docteur Blanchard"]) expect(hasLandmark(a)).toBe(false);
  });
});

describe("les liens du trajet", () => {
  const leCha = { lat: 5.2875504, lng: -3.9800921 };
  it("« Démarrer le trajet » reprend le lien d'itinéraire de la 63 et lance le guidage", () => {
    expect(directionsUrl(leCha)).toBe("https://www.google.com/maps/dir/?api=1&destination=5.28755,-3.980092&dir_action=navigate");
  });
  it("Yango : le lien profond d'abord, puis la page de l'app", () => {
    expect(yangoUrls(leCha, { lat: 5.3, lng: -4 }, "android")).toEqual([
      "yango://route?start-lat=5.3&start-lon=-4&end-lat=5.28755&end-lon=-3.980092",
      "market://details?id=com.yandex.yango",
      "https://play.google.com/store/apps/details?id=com.yandex.yango",
    ]);
    expect(yangoUrls(leCha, null, "ios")).toEqual(["yango://route?end-lat=5.28755&end-lon=-3.980092", "https://yango.com/"]);
  });
});

describe("le tracé : un service d'itinéraire ou rien", () => {
  const from = { lat: 5.3, lng: -4 }, to = { lat: 5.2875504, lng: -3.9800921 };
  it("écrit une requête OSRM, en HTTPS seulement", () => {
    expect(routeRequestUrl("https://osrm.example.test/", from, to))
      .toBe("https://osrm.example.test/route/v1/driving/-4,5.3;-3.980092,5.28755?overview=full&geometries=geojson");
    expect(routeRequestUrl(undefined, from, to)).toBeNull();
    expect(routeRequestUrl("  ", from, to)).toBeNull();
    expect(routeRequestUrl("http://osrm.example.test", from, to)).toBeNull();
  });
  it("ne garde qu'une vraie ligne", () => {
    const ok = { code: "Ok", routes: [{ duration: 380.2, distance: 2900, geometry: { type: "LineString", coordinates: [[-4, 5.3], [-3.99, 5.29], [-3.98, 5.2875]] } }] };
    expect(parseRoute(ok)).toEqual({ coordinates: [[-4, 5.3], [-3.99, 5.29], [-3.98, 5.2875]], durationS: 380.2, distanceM: 2900 });
    expect(parseRoute({ code: "NoRoute", routes: [] })).toBeNull();
    expect(parseRoute({ code: "Ok", routes: [{ geometry: { type: "LineString", coordinates: [[-4, 5.3]] } }] })).toBeNull();
    expect(parseRoute({ code: "Ok", routes: [{ geometry: { type: "LineString", coordinates: [[-4, 5.3], ["x", 1]] } }] })).toBeNull();
    expect(parseRoute({ code: "Ok", routes: [{ geometry: { type: "LineString", coordinates: [[-4, 5.3], [200, 1]] } }] })).toBeNull();
    expect(parseRoute("<html>")).toBeNull();
  });
  it("cadre les points, avec une marge pour un point seul", () => {
    expect(boundsOf([[-4, 5.3], [-3.98, 5.2875]])).toEqual([-4, 5.2875, -3.98, 5.3]);
    const seul = boundsOf([[-4, 5.3]])!;
    expect(seul[2] - seul[0]).toBeCloseTo(0.002);
    expect(boundsOf([])).toBeNull();
  });
});
