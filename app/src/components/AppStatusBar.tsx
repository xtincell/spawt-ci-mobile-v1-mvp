import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { publishStatusIcons } from "../lib/status-bar";
import { palette } from "../theme/tokens";

/**
 * La barre d'état de l'app, posée une seule fois à la racine : pictos clairs sur un haut
 * d'écran noir, sombres ailleurs. Le style posé est publié pour les fenêtres plein écran
 * (`FullScreenModal`), qui en héritent à leur ouverture sans pouvoir le changer.
 */
export function AppStatusBar({ light }: { light: boolean }) {
  useEffect(() => { publishStatusIcons(light); }, [light]);
  return <StatusBar style={light ? "light" : "dark"} backgroundColor={light ? palette.black : palette.pureWhite} />;
}
