import { editorialColors } from "./tokens";
import { Platform, type ViewStyle } from "react-native";

// Appliquer sur le contour extérieur. Seule la photo intérieure est découpée.
function surface(size: "card" | "mini"): ViewStyle {
  const full = size === "card";
  if (Platform.OS === "web") {
    return {boxShadow: full
      ? "0 2px 4px rgba(27,39,30,0.07), 0 7px 16px -5px rgba(24,40,30,0.19)"
      : "0 1px 3px rgba(27,39,30,0.07), 0 4px 10px -3px rgba(24,40,30,0.15)"};
  }
  return {
    shadowColor: editorialColors.shadow,
    shadowOffset: {width:0,height:full?4:2},
    shadowOpacity: full ? 0.15 : 0.12,
    shadowRadius: full ? 6 : 4,
    elevation: full ? 5 : 3,
  };
}

export const cardShadow = surface("card");
export const miniShadow = surface("mini");
