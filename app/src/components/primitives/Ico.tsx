// Set d'icônes canoniques SPAWT — 24x24, stroke 1.6, currentColor.
// Cf. midfi-kit.jsx ligne 83. 29 icônes nommées + default cercle.
// `color` par défaut = theme.colors.text.primary (équivalent currentColor).

import type { ReactNode } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";

export type IconName =
  | "cookbook"
  | "holiday"
  | "trace"
  | "serving"
  | "home"
  | "compass"
  | "map"
  | "user"
  | "plus"
  | "search"
  | "filter"
  | "star"
  | "heart"
  | "bookmark"
  | "arrow-right"
  | "arrow-left"
  | "arrow-up"
  | "arrow-down"
  | "close"
  | "chevron-right"
  | "chevron-left"
  | "chevron-down"
  | "chevron-up"
  | "lock"
  | "lock-open"
  | "pin"
  | "crown"
  | "gold-circle"
  | "camera"
  | "send"
  | "share"
  | "clock"
  | "walk"
  | "sliders"
  | "bell"
  | "check"
  | "fork"
  | "users"
  | "paw"
  | "doc"
  | "car"
  | "ribbon"
  | "spark"
  // Bêta 1, avis structuré : dessins de la maquette validée (A_AJOUTER de beta1.js).
  | "bowl"
  | "bill"
  | "pencil"
  | "trash"
  | "lamp"
  | "cloche"
  // Bêta 2, « Signaler un bug » : le signe du bug et l'image jointe (même grille de 24, trait de 1,6).
  | "bug"
  | "image";

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
}

export function Ico({ name, size = 20, color, filled = false }: Props) {
  const theme = useTheme();
  const stroke = color ?? theme.colors.text.primary;
  const fill = filled ? stroke : "none";
  // Props communs à tous les <Path> (sauf cas spéciaux comme `pin` ou `sliders`).
  const common = {
    stroke,
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };

  const svg = (children: ReactNode) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {children}
    </Svg>
  );

  switch (name) {
    case "cookbook":
      return svg(<><Path {...common} d="M12 6c-3-2-6-2.5-10-1v14c4-1.5 7-1 10 1 3-2 6-2.5 10-1V5c-4-1.5-7-1-10 1Zm0 0v14M5 8v2q1.5 2 3 0V8m-1.5 3v4m9-6 3-.5m-3 4 3-.5" /></>);
    case "holiday":
      return svg(<><Rect {...common} x={2} y={7} width={20} height={13} rx={3}/><Path {...common} d="M8 7V5q0-2 2-2h4q2 0 2 2v2M6 7v13m12-13v13M9 16l3-5 3 5Z"/></>);
    case "trace":
      return svg(<><Path {...common} d="M5 3c0 10 14 8 14 18M19 3c0 10-14 8-14 18M7 6h10M7 18h10M10 9h4m-4 6h4"/></>);
    case "serving":
      return svg(<><Path {...common} d="M2 17h20M4 16a8 8 0 1 1 16 0M7 20h10m-7-16h4m-2 0v4M8 13l1-1"/></>);
    case "home":
      return svg(<Path {...common} d="M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z" fill={fill} />);
    case "compass":
      return svg(
        <>
          <Circle cx={12} cy={12} r={9} {...common} />
          <Path {...common} d="M16 8 L13 13 L8 16 L11 11 Z" fill={fill} />
        </>,
      );
    case "map":
      return svg(
        <>
          <Path {...common} d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z" />
          <Path {...common} d="M9 4 V18 M15 6 V20" />
        </>,
      );
    case "user":
      return svg(
        <>
          <Circle cx={12} cy={8} r={4} {...common} fill={fill} />
          <Path {...common} d="M4 21 C4 16 7 14 12 14 C17 14 20 16 20 21" fill={fill} />
        </>,
      );
    case "plus":
      return svg(<Path {...common} d="M12 5 V19 M5 12 H19" />);
    case "search":
      return svg(
        <>
          <Circle cx={11} cy={11} r={7} {...common} />
          <Path {...common} d="M16 16 L20 20" />
        </>,
      );
    case "filter":
      return svg(<Path {...common} d="M3 5 H21 L14 13 V20 L10 18 V13 Z" />);
    case "star":
      return svg(
        <Path
          {...common}
          d="M12 3 L14.5 9 L21 9.7 L16 14 L17.5 20.5 L12 17 L6.5 20.5 L8 14 L3 9.7 L9.5 9 Z"
          fill={fill}
        />,
      );
    case "bookmark":
      return svg(<Path {...common} d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z" fill={fill} />);
    case "heart":
      return svg(
        <Path
          {...common}
          d="M12 20 C5 15 3 10.5 3 7.5 A4.5 4.5 0 0 1 12 5 A4.5 4.5 0 0 1 21 7.5 C21 10.5 19 15 12 20 Z"
          fill={fill}
        />,
      );
    case "arrow-right":
      return svg(<Path {...common} d="M5 12 H19 M13 6 L19 12 L13 18" />);
    case "arrow-left":
      return svg(<Path {...common} d="M19 12 H5 M11 6 L5 12 L11 18" />);
    case "arrow-up":
      return svg(<Path {...common} d="M12 19 V5 M6 11 L12 5 L18 11" />);
    case "arrow-down":
      return svg(<Path {...common} d="M12 5 V19 M6 13 L12 19 L18 13" />);
    case "close":
      return svg(<Path {...common} d="M6 6 L18 18 M18 6 L6 18" />);
    case "chevron-right":
      return svg(<Path {...common} d="M9 6 L15 12 L9 18" />);
    case "chevron-left":
      return svg(<Path {...common} d="M15 6 L9 12 L15 18" />);
    case "chevron-down":
      return svg(<Path {...common} d="M6 9 L12 15 L18 9" />);
    case "chevron-up":
      return svg(<Path {...common} d="M6 15 L12 9 L18 15" />);
    case "lock":
      return svg(
        <>
          <Rect x={5} y={11} width={14} height={9} rx={2} {...common} />
          <Path {...common} d="M8 11 V8 A4 4 0 0 1 16 8 V11" />
        </>,
      );
    case "lock-open":
      return svg(
        <>
          <Rect x={5} y={11} width={14} height={9} rx={2} {...common} />
          <Path {...common} d="M8 11 V8 A4 4 0 0 1 14 5" />
        </>,
      );
    case "pin":
      return svg(
        <>
          <Path
            {...common}
            d="M12 22 C12 22 4 14 4 9 A8 8 0 0 1 20 9 C20 14 12 22 12 22 Z"
            fill={fill}
          />
          <Circle
            cx={12}
            cy={9}
            r={2.5}
            stroke={filled ? theme.colors.surface.raised : stroke}
            strokeWidth={1.6}
            fill={filled ? theme.colors.surface.raised : "none"}
          />
        </>,
      );
    case "crown":
      return svg(
        <Path {...common} d="M3 7 L8 12 L12 6 L16 12 L21 7 V18 H3 Z" fill={fill} />,
      );
    case "gold-circle":
      return svg(
        <>
          <Circle cx={12} cy={12} r={9} {...common} fill={fill} />
          <Path
            {...common}
            d="M9 12 L11 14 L15 9"
            stroke={filled ? theme.colors.surface.inverse : stroke}
          />
        </>,
      );
    case "camera":
      return svg(
        <>
          <Path {...common} d="M3 8 H7 L9 6 H15 L17 8 H21 V18 H3 Z" />
          <Circle cx={12} cy={13} r={3.5} {...common} />
        </>,
      );
    case "send":
      return svg(<Path {...common} d="M3 11 L21 4 L14 21 L11 13 Z" />);
    case "share":
      return svg(
        <>
          <Circle cx={6} cy={12} r={2.5} {...common} />
          <Circle cx={18} cy={6} r={2.5} {...common} />
          <Circle cx={18} cy={18} r={2.5} {...common} />
          <Path {...common} d="M8 11 L16 7 M8 13 L16 17" />
        </>,
      );
    case "clock":
      return svg(
        <>
          <Circle cx={12} cy={12} r={9} {...common} />
          <Path {...common} d="M12 7 V12 L15 14" />
        </>,
      );
    case "walk":
      return svg(
        <>
          <Circle cx={13} cy={4} r={2} {...common} />
          <Path {...common} d="M9 22 L11 14 L8 11 V8 L13 7 L17 11 L20 12 M11 14 L15 16 L17 22" />
        </>,
      );
    case "sliders":
      return svg(
        <>
          <Path {...common} d="M4 7 H20 M4 12 H20 M4 17 H20" />
          <Circle cx={9} cy={7} r={2} stroke={stroke} strokeWidth={1.6} fill={theme.colors.surface.raised} />
          <Circle cx={15} cy={12} r={2} stroke={stroke} strokeWidth={1.6} fill={theme.colors.surface.raised} />
          <Circle cx={11} cy={17} r={2} stroke={stroke} strokeWidth={1.6} fill={theme.colors.surface.raised} />
        </>,
      );
    case "bell":
      return svg(
        <>
          <Path {...common} d="M6 17 V11 A6 6 0 0 1 18 11 V17 L20 19 H4 Z" />
          <Path {...common} d="M10 22 H14" />
        </>,
      );
    case "check":
      return svg(<Path {...common} d="M5 12 L10 17 L19 7" />);
    case "fork":
      // R6 — mode « Manger » : fourchette + couteau.
      return svg(
        <>
          <Path {...common} d="M5.5 3 V8 A2.5 2.5 0 0 0 10.5 8 V3 M8 3 V8 M8 10.5 V21" />
          <Path {...common} d="M17 3 C15 6.5 15 10 17 13 V21 M17 3 V13" />
        </>,
      );
    case "users":
      // R6 — mode « En groupe » : deux silhouettes.
      return svg(
        <>
          <Circle cx={9} cy={8} r={3.5} {...common} fill={fill} />
          <Path {...common} d="M2.5 20 C2.5 16 5.5 14 9 14 C12.5 14 15.5 16 15.5 20" fill={fill} />
          <Path {...common} d="M15.5 4.8 A3.5 3.5 0 0 1 15.5 11.2 M17.5 14.3 C20 15.2 21.5 17.2 21.5 20" />
        </>,
      );
    case "paw":
      // Progression — patte du Chat (solde paws). Coussinet + 4 doigts.
      return svg(
        <>
          <Circle cx={5.5} cy={10.5} r={1.7} {...common} fill={fill} />
          <Circle cx={9.5} cy={6.5} r={1.9} {...common} fill={fill} />
          <Circle cx={14.5} cy={6.5} r={1.9} {...common} fill={fill} />
          <Circle cx={18.5} cy={10.5} r={1.7} {...common} fill={fill} />
          <Path
            {...common}
            d="M12 11 C15 11 17.5 13.5 17.5 16.2 C17.5 18.6 15.6 20 12 20 C8.4 20 6.5 18.6 6.5 16.2 C6.5 13.5 9 11 12 11 Z"
            fill={fill}
          />
        </>,
      );
    case "doc":
      // Carte de lieu — « Voir la fiche ».
      return svg(<Path {...common} d="M7 3.5 H14 L18 7.5 V19.5 A1 1 0 0 1 17 20.5 H7 A1 1 0 0 1 6 19.5 V4.5 A1 1 0 0 1 7 3.5 Z M14 3.5 V7.5 H18 M9 12 H15 M9 15.5 H15" />);
    case "car":
      // Trajet trop long à pied : la durée est donnée en voiture.
      return svg(
        <>
          <Path {...common} d="M4.5 15.8 V12.5 L6.2 8.1 A1.5 1.5 0 0 1 7.6 7.1 H16.4 A1.5 1.5 0 0 1 17.8 8.1 L19.5 12.5 V15.8 A0.9 0.9 0 0 1 18.6 16.7 H5.4 A0.9 0.9 0 0 1 4.5 15.8 Z M4.8 12.5 H19.2 M7 16.7 V18.5 M17 16.7 V18.5" />
          <Circle cx={8} cy={14.5} r={0.8} {...common} />
          <Circle cx={16} cy={14.5} r={0.8} {...common} />
        </>,
      );
    case "ribbon":
      // Badge à décrocher (médaille et son ruban).
      return svg(
        <>
          <Circle cx={12} cy={9.6} r={5.6} {...common} fill={fill} />
          <Path {...common} d="M8.6 14.2 L7.4 20.2 L12 17.8 L16.6 20.2 L15.4 14.2" />
        </>,
      );
    case "spark":
      // Fil de l'accueil — ce qui est choisi pour toi.
      return svg(<Path {...common} fill={fill} d="M11 3.5 L12.9 8.6 L18 10.5 L12.9 12.4 L11 17.5 L9.1 12.4 L4 10.5 L9.1 8.6 Z M18.5 15 L19.3 17.2 L21.5 18 L19.3 18.8 L18.5 21 L17.7 18.8 L15.5 18 L17.7 17.2 Z" />);
    case "bowl":
      // Avis — « Ton plat ».
      return svg(<Path {...common} d="M4 12 H20 A8 6 0 0 1 4 12 Z M9 8.5 C9 6.5 15 6.5 15 8.5" />);
    case "bill":
      // Avis — « Prix payé ».
      return svg(
        <>
          <Rect x={3} y={7} width={18} height={10} rx={2} {...common} />
          <Circle cx={12} cy={12} r={2.2} {...common} />
        </>,
      );
    case "pencil":
      // Avis — « Une phrase ».
      return svg(<Path {...common} d="M4.5 19.5 L5.5 15.5 L16 5 L19 8 L8.5 18.5 Z M14 7 L17 10" />);
    case "trash":
      // Retirer un élément choisi (le plat de l'avis).
      return svg(<Path {...common} d="M5 7 H19 M10 7 V4.5 H14 V7 M7 7 L8 20 H16 L17 7 M10.5 11 V16 M13.5 11 V16" />);
    case "lamp":
      // Critère « Cadre ».
      return svg(<Path {...common} d="M8 3 H16 L19 10 H5 Z M12 10 V18 M8 21 H16" />);
    case "cloche":
      // Critère « Service ».
      return svg(<Path {...common} d="M4 17 H20 M6 17 A6 6 0 0 1 18 17 M12 11 V8.5 M10 8.5 H14" />);
    case "bug":
      // « Signaler un bug » : corps, tête, pattes et antennes.
      return svg(
        <>
          <Rect x={7.5} y={8.5} width={9} height={12} rx={4.5} {...common} fill={fill} />
          <Path {...common} d="M9.5 8.5 A2.5 2.5 0 0 1 14.5 8.5 M10.2 6.4 L8.6 4 M13.8 6.4 L15.4 4 M12 12 V20.5 M7.5 12 L4.5 10.5 M7.5 15.5 H4 M7.5 18.5 L4.5 20 M16.5 12 L19.5 10.5 M16.5 15.5 H20 M16.5 18.5 L19.5 20" />
        </>,
      );
    case "image":
      // Une image jointe (galerie du téléphone).
      return svg(
        <>
          <Rect x={3.5} y={5} width={17} height={14} rx={2} {...common} />
          <Circle cx={9} cy={10} r={1.6} {...common} />
          <Path {...common} d="M4 17.5 L9.5 12.5 L13 15.5 L15.5 13.5 L20 17.5" />
        </>,
      );
    default:
      // Le default du kit JSX rend un cercle simple. Garde-fou si on étend
      // IconName mais oublie une case (TS attrape la plupart des oublis).
      return svg(<Circle cx={12} cy={12} r={9} {...common} />);
  }
}
