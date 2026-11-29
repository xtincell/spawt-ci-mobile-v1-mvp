// Trajet des cartes et de la fiche : « À 12 min / à pied », sinon « À 18 min / en voiture ».
// Mêmes hypothèses que la maquette validée et que PlaceTravel : distance à vol d'oiseau
// majorée de 25 %, 4,5 km/h à pied, 25 km/h en voiture, rien au-delà de 50 km.

const WALK_KMH = 4.5;
const DRIVE_KMH = 25;
/** Au-delà d'un quart d'heure de marche, la durée est donnée en voiture. */
const WALK_LIMIT_MIN = 15;
const DIRECT_LIMIT_KM = 50;

export type TravelEstimate =
  | { mode: "walk" | "drive"; minutes: number }
  | { mode: "direct"; km: number };

export function travelMinutes(km: number, kmh: number): number {
  return Math.max(1, Math.round((km * 1.25 * 60) / kmh));
}

export function travelEstimate(km: number): TravelEstimate | null {
  if (!Number.isFinite(km) || km < 0) return null;
  if (km > DIRECT_LIMIT_KM) return { mode: "direct", km: Math.round(km) };
  const walk = travelMinutes(km, WALK_KMH);
  return walk <= WALK_LIMIT_MIN
    ? { mode: "walk", minutes: walk }
    : { mode: "drive", minutes: travelMinutes(km, DRIVE_KMH) };
}
