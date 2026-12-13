// Icônes de l'app SPAWT (app/src/components/primitives/Ico.tsx) : grille de 24, trait de 1,6.
// Mêmes tracés, rendus par SvgXml pour garder une seule source lisible.
import { SvgXml } from "react-native-svg";
import { couleurs } from "../theme";

const TRACES = {
  home: '<path d="M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20 C2.5 16 5.5 14 9 14 C12.5 14 15.5 16 15.5 20"/><path d="M15.5 4.8 A3.5 3.5 0 0 1 15.5 11.2 M17.5 14.3 C20 15.2 21.5 17.2 21.5 20"/>',
  fork: '<path d="M5.5 3 V8 A2.5 2.5 0 0 0 10.5 8 V3 M8 3 V8 M8 10.5 V21"/><path d="M17 3 C15 6.5 15 10 17 13 V21 M17 3 V13"/>',
  bell: '<path d="M6 17 V11 A6 6 0 0 1 18 11 V17 L20 19 H4 Z"/><path d="M10 22 H14"/>',
  star: '<path d="M12 3 L14.5 9 L21 9.7 L16 14 L17.5 20.5 L12 17 L6.5 20.5 L8 14 L3 9.7 L9.5 9 Z"/>',
  bug: '<rect x="7.5" y="8.5" width="9" height="12" rx="4.5"/><path d="M9.5 8.5 A2.5 2.5 0 0 1 14.5 8.5 M10.2 6.4 L8.6 4 M13.8 6.4 L15.4 4 M12 12 V20.5 M7.5 12 L4.5 10.5 M7.5 15.5 H4 M7.5 18.5 L4.5 20 M16.5 12 L19.5 10.5 M16.5 15.5 H20 M16.5 18.5 L19.5 20"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7 V12 L15 14"/>',
  pencil: '<path d="M4.5 19.5 L5.5 15.5 L16 5 L19 8 L8.5 18.5 Z M14 7 L17 10"/>',
  pin: '<path d="M12 22 C12 22 4 14 4 9 A8 8 0 0 1 20 9 C20 14 12 22 12 22 Z"/><circle cx="12" cy="9" r="2.5"/>',
  crown: '<path d="M3 7 L8 12 L12 6 L16 12 L21 7 V18 H3 Z"/>',
  spark: '<path d="M11 3.5 L12.9 8.6 L18 10.5 L12.9 12.4 L11 17.5 L9.1 12.4 L4 10.5 L9.1 8.6 Z M18.5 15 L19.3 17.2 L21.5 18 L19.3 18.8 L18.5 21 L17.7 18.8 L15.5 18 L17.7 17.2 Z"/>',
  "chevron-right": '<path d="M9 6 L15 12 L9 18"/>',
  "chevron-left": '<path d="M15 6 L9 12 L15 18"/>',
  "arrow-left": '<path d="M19 12 H5 M11 6 L5 12 L11 18"/>',
  close: '<path d="M6 6 L18 18 M18 6 L6 18"/>',
  camera: '<path d="M3 8 H7 L9 6 H15 L17 8 H21 V18 H3 Z"/><circle cx="12" cy="13" r="3.5"/>',
  send: '<path d="M3 11 L21 4 L14 21 L11 13 Z"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17.5 L9.5 12.5 L13 15.5 L15.5 13.5 L20 17.5"/>',
  doc: '<path d="M7 3.5 H14 L18 7.5 V19.5 A1 1 0 0 1 17 20.5 H7 A1 1 0 0 1 6 19.5 V4.5 A1 1 0 0 1 7 3.5 Z M14 3.5 V7.5 H18 M9 12 H15 M9 15.5 H15"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21 C4 16 7 14 12 14 C17 14 20 16 20 21"/>',
  bowl: '<path d="M4 12 H20 A8 6 0 0 1 4 12 Z M9 8.5 C9 6.5 15 6.5 15 8.5"/>',
  check: '<path d="M5 12 L10 17 L19 7"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11 V8 A4 4 0 0 1 16 8 V11"/>',
  trash: '<path d="M5 7 H19 M10 7 V4.5 H14 V7 M7 7 L8 20 H16 L17 7 M10.5 11 V16 M13.5 11 V16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M16 16 L20 20"/>',
} as const;

export type NomIco = keyof typeof TRACES;

export function Ico({ nom, taille = 24, couleur = couleurs.noir, plein }: { nom: NomIco; taille?: number; couleur?: string; plein?: string }) {
  const xml =
    `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="${plein ?? "none"}" stroke="${couleur}"` +
    ` stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${TRACES[nom]}</svg>`;
  return <SvgXml xml={xml} width={taille} height={taille} />;
}
