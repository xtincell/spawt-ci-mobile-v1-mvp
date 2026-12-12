// Pictos de la Bande (bêta 2) qui manquent au jeu de l'app : même grille de 24, même trait de 1,6,
// mêmes tracés que la maquette validée (ecrans-bande.js, « A_AJOUTER »). Gardés à part de
// primitives/Ico.tsx, comme ceux de la fiche fraîche, pour ne pas croiser les autres blocs à la fusion.

import Svg, { Path, Rect } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";

export type BandeIconName = "ampoule" | "sans-app" | "lien" | "agenda" | "book";

export function BandeIco({ name, size = 24, color, filled = false }: { name: BandeIconName; size?: number; color?: string; filled?: boolean }) {
  const { colors } = useTheme();
  const stroke = color ?? colors.text.primary;
  const common = { stroke, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const draw = () => {
    switch (name) {
      case "ampoule":
        return <>
          <Path {...common} fill={filled ? stroke : "none"} d="M12 3 A6 6 0 0 1 15.8 13.6 C15.1 14.3 15 15 15 15.8 V16 H9 V15.8 C9 15 8.9 14.3 8.2 13.6 A6 6 0 0 1 12 3 Z" />
          <Path {...common} d="M9.5 19 H14.5 M10.5 21.5 H13.5" />
        </>;
      case "sans-app":
        return <><Rect x={6.5} y={3} width={11} height={18} rx={2} {...common} /><Path {...common} d="M10.5 18 H13.5 M4 4 L20 20" /></>;
      case "lien":
        return <Path {...common} d="M10 14 L14 10 M9 7.5 L11 5.5 A3.5 3.5 0 0 1 16 5.5 L18.5 8 A3.5 3.5 0 0 1 18.5 13 L16.5 15 M15 16.5 L13 18.5 A3.5 3.5 0 0 1 8 18.5 L5.5 16 A3.5 3.5 0 0 1 5.5 11 L7.5 9" />;
      case "agenda":
        return <><Rect x={4} y={5.5} width={16} height={14.5} rx={2} {...common} /><Path {...common} d="M4 10 H20 M8.5 3.5 V7 M15.5 3.5 V7" /></>;
      case "book":
        return <Path {...common} d="M12 6.5 C10 5 7 4.5 4 5 V18.5 C7 18 10 18.5 12 20 C14 18.5 17 18 20 18.5 V5 C17 4.5 14 5 12 6.5 Z M12 6.5 V20" />;
    }
  };
  return <Svg width={size} height={size} viewBox="0 0 24 24">{draw()}</Svg>;
}
