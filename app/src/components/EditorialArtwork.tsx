import { Image, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";

/** Visuel de marque posé quand un lieu n'a pas de photo : sert aussi de bannière de secours sur la fiche. */
export function EditorialArtwork({ alternate }: { alternate: boolean }) {
  const { colors } = useTheme();
  const mark = alternate
    ? require("../../assets/brand/logo-icon.png")
    : require("../../assets/brand/logo-map-icon.png");
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        flex: 1, alignItems: "center", justifyContent: "center",
        backgroundColor: alternate ? colors.chat.djidji : colors.brand.accent,
      }}
    >
      <Svg
        viewBox="0 0 330 200" preserveAspectRatio="xMidYMid slice"
        width="100%" height="100%" style={{ position: "absolute" }} accessible={false}
      >
        <Path
          d="M-24 48C37 53 41 10 75-12 M-24 64C48 65 48 22 93-12 M-24 81C65 78 59 37 113-12 M-24 100C77 91 74 47 134-12 M209 213C247 180 229 143 278 130S334 110 365 65 M228 213C265 183 248 156 288 144S347 123 365 94 M249 213C280 186 268 166 300 159S352 139 365 123 M274 213C300 192 289 179 315 174S351 162 365 149"
          fill="none" stroke={colors.text.inverseSecondary} strokeWidth={1.2} opacity={0.45}
        />
        <Path
          d="M-12 159Q51 143 73 114T108 64 M234-14Q199 22 211 47T268 80Q305 84 348 34"
          fill="none" stroke={colors.text.inverseSecondary} strokeWidth={1}
          strokeDasharray="3 6" opacity={0.32}
        />
      </Svg>
      <Image source={mark} resizeMode="contain" accessible={false} style={{ width: "63%", height: "76%" }} />
    </View>
  );
}
