// Fenêtre plein écran opaque : fiche d'un plat, sélection, photo agrandie, éditeur de liste.
//
// Sous Android, une fenêtre superposée se dessine sous la barre d'état et recopie le style
// des pictos (clairs ou sombres) de l'écran du dessous au moment où elle s'ouvre. Une fenêtre
// blanche ouverte sur la fiche ou l'accueil — haut noir, pictos clairs — rendait donc l'heure,
// le réseau et la batterie invisibles, et son premier bouton passait sous la barre d'état.
//
// Règle unique : dans la fenêtre, la bande de la barre d'état garde la couleur qu'elle a sur
// l'écran du dessous (noire sous des pictos clairs, claire sous des pictos sombres), et le
// contenu commence dessous. Toute fenêtre plein écran passe par ce composant ; un test
// refuse un `Modal` opaque posé ailleurs.

import { MotionModal } from "../../motion";
import { useRef, type ReactNode } from "react";
import { View, type ModalProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLightStatusIcons } from "../../lib/status-bar";
import { useTheme } from "../../theme/ThemeProvider";

type Props = Omit<ModalProps, "transparent" | "children" | "statusBarTranslucent"> & {
  children: ReactNode;
  /** Fond de la fenêtre sous la bande ; par défaut le fond clair de l'app. */
  background?: string;
};

export function FullScreenModal({ children, background, visible = true, ...modal }: Props) {
  const { colors } = useTheme();
  // Le style reçu à l'ouverture ne bouge plus tant que la fenêtre reste ouverte.
  const live = useLightStatusIcons();
  const received = useRef(live);
  if (!visible) received.current = live;
  const lightIcons = received.current;
  return (
    <MotionModal {...modal} visible={visible}>
      {/* Comme l'accueil et la fiche : le cadre peint la zone de la barre d'état, le contenu vient dessous. */}
      <SafeAreaView
        testID="modal-status-band"
        edges={["top"]}
        style={{ flex: 1, backgroundColor: lightIcons ? colors.surface.inverse : colors.surface.base }}
      >
        <View style={{ flex: 1, backgroundColor: background ?? colors.surface.base }}>{children}</View>
      </SafeAreaView>
    </MotionModal>
  );
}
