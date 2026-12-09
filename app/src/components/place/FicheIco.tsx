// Icônes de la fiche fraîche (bêta 1) qui manquent au jeu de l'app : même grille de 24, même trait de 1,6,
// mêmes tracés que la maquette validée (beta1.js, « A_AJOUTER »). Gardées à part de primitives/Ico.tsx
// pour ne pas croiser les autres blocs de la bêta à la fusion ; à verser dans Ico.tsx ensuite.

import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";

export type FicheIconName = "phone" | "bubbles" | "flag" | "pencil" | "door" | "bill" | "viseur";

export function FicheIco({ name, size = 24, color }: { name: FicheIconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  const common = {
    stroke: color ?? colors.text.primary,
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  const draw = () => {
    switch (name) {
      case "phone":
        return <Path {...common} d="M6.5 3.5 H9.5 L11 8 L8.8 9.6 A11.5 11.5 0 0 0 14.4 15.2 L16 13 L20.5 14.5 V17.5 A2 2 0 0 1 18.5 19.5 A15 15 0 0 1 4.5 5.5 A2 2 0 0 1 6.5 3.5 Z" />;
      case "bubbles":
        return <Path {...common} d="M3 10 A6 5 0 0 1 15 10 A6 5 0 0 1 6 14.3 L3 15 L4 12.4 A4.8 4.8 0 0 1 3 10 Z M15.5 9.6 A5 4.3 0 0 1 19.5 17.2 L20.5 20 L17.5 18.8 A5.3 5.3 0 0 1 11 16" />;
      case "flag":
        return <Path {...common} d="M6 21 V4 M6 4 H17 L15 8 L17 12 H6" />;
      case "pencil":
        return <Path {...common} d="M4.5 19.5 L5.5 15.5 L16 5 L19 8 L8.5 18.5 Z M14 7 L17 10" />;
      case "door":
        return <Path {...common} d="M4 21 H20 M7 21 V4 H17 V21 M14 12.5 V12.6" />;
      case "bill":
        return <><Rect x={3} y={7} width={18} height={10} rx={2} {...common} /><Circle cx={12} cy={12} r={2.2} {...common} /></>;
      case "viseur":
        return <><Circle cx={12} cy={12} r={7} {...common} /><Circle cx={12} cy={12} r={1.5} {...common} /><Path {...common} d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5" /></>;
    }
  };
  return <Svg width={size} height={size} viewBox="0 0 24 24">{draw()}</Svg>;
}
