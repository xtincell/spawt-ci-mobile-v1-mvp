// Pictos du goût (bêta, `beta-gout`) : ceux de la maquette bêta 1 absents du jeu de l'app
// (`A_AJOUTER` de beta1.js et ecrans-palais.js), dessinés sur la même grille de 24, trait de 1,6,
// bouts ronds. Les autres viennent du jeu de l'app (Ico). Tenus à part pour ne pas toucher Ico.tsx.

import Svg, { Path } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico, type IconName } from "./Ico";
import type { PalaisAxis } from "../../types/palais";
import type { AdnAxis } from "../../types/place";

const PATHS = {
  table: "M3 9 H21 M5 9 V20 M19 9 V20 M3 9 L5 6 H19 L21 9 M8 9 V15 M16 9 V15",
  bubbles: "M3 10 A6 5 0 0 1 15 10 A6 5 0 0 1 6 14.3 L3 15 L4 12.4 A4.8 4.8 0 0 1 3 10 Z M15.5 9.6 A5 4.3 0 0 1 19.5 17.2 L20.5 20 L17.5 18.8 A5.3 5.3 0 0 1 11 16",
  "steam-bowl": "M4 12 H20 A8 6 0 0 1 4 12 Z M9 4 C9 5.5 10 5.5 10 7 M12 4 C12 5.5 13 5.5 13 7 M15 4 C15 5.5 16 5.5 16 7",
  bill: "M5 7 H19 A2 2 0 0 1 21 9 V15 A2 2 0 0 1 19 17 H5 A2 2 0 0 1 3 15 V9 A2 2 0 0 1 5 7 Z M14.2 12 A2.2 2.2 0 1 1 9.8 12 A2.2 2.2 0 1 1 14.2 12 Z",
  lamp: "M8 3 H16 L19 10 H5 Z M12 10 V18 M8 21 H16",
  arch: "M6 21 V8 A6 6 0 0 1 18 8 V21 Z M14 14 V14.1",
  parole: "M5 4.5 H19 A1.5 1.5 0 0 1 20.5 6 V15 A1.5 1.5 0 0 1 19 16.5 H11 L7 20 V16.5 H5 A1.5 1.5 0 0 1 3.5 15 V6 A1.5 1.5 0 0 1 5 4.5 Z",
} as const;

export type GoutIconName = keyof typeof PATHS;

export function IcoGout({ name, size = 24, color }: { name: GoutIconName | IconName; size?: number; color?: string }) {
  const theme = useTheme();
  if (!(name in PATHS)) return <Ico name={name as IconName} size={size} {...(color ? { color } : {})} />;
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d={PATHS[name as GoutIconName]} stroke={color ?? theme.colors.text.primary} strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>;
}

/** Les pictos des axes du Palais (maquette : fourchette, boussole, bulles, visages, table). */
export const PALAIS_AXIS_ICON: Record<PalaisAxis, GoutIconName | IconName> = {
  racines_horizons: "fork",
  taniere_nomade: "compass",
  exigeant_enthousiaste: "bubbles",
  foule_secret: "users",
  maquis_table: "table",
};

/** Les pictos des postures du lieu (maquette : bol, billet, lampe, porte, maison). */
export const ADN_AXIS_ICON: Record<AdnAxis, GoutIconName | IconName> = {
  local_international: "steam-bowl",
  budget_premium: "bill",
  decontracte_habille: "lamp",
  populaire_prive: "arch",
  informel_etabli: "home",
};
