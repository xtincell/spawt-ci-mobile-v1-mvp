import { Image, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";
import type { PlaceLocation } from "../types/place";
import { CatMark } from "./brand/CatMark";
import { Ico } from "./primitives/Ico";

interface Scene {
  index: number;
  width: number;
  height: number;
  insetTop: number;
  location: Pick<PlaceLocation, "neighborhood" | "city">;
}

/** Carte postale de quartier. Le bandeau et le macaron gardent leurs propres espaces. */
function MokaPostcard({ index, width, height, insetTop, location }: Scene) {
  const { colors, typography: { preset } } = useTheme();
  const city = location.city?.trim();
  const area = location.neighborhood?.trim();
  const title = area || city;
  const night = index === 1;
  const sky = night ? colors.brand.deep : index === 2 ? colors.surface.recommendation : colors.surface.paper;
  const ink = night ? colors.surface.paper : colors.brand.deep;
  const sun = index === 2 ? colors.surface.paper : colors.brand.honey;
  const room = Math.max(0, height - insetTop);
  const compact = room < 106;
  const size = Math.round(Math.min(width * 0.45, room - 26));
  const margin = width < 276 ? 12 : 18;
  const labelWidth = width - size - margin * 1.4;
  const twoLines = !compact && title && title.length > 11;
  const longest = twoLines ? Math.max(...title.split(/\s+/).map(word => word.length)) : title?.length || 1;
  const fontSize = Math.max(14, Math.floor(Math.min(compact ? 24 : width * 0.117, labelWidth / (longest * 0.63))));
  const showCity = !compact && city && city !== title && (!twoLines || room >= 145);
  const horizon = Math.min(width * 0.21, room * 0.36);
  const figure = { right: title ? margin / 2 : (width - size) / 2, top: insetTop + (room - size) / 2 - 8 };
  return (
    <View testID="home-moka-postcard" pointerEvents="none" accessible={false}
      importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={{ flex: 1, overflow: "hidden", backgroundColor: sky }}>
      {/* Le soleil et Moka s'effacent quand le carrousel ne laisse que la place du bandeau. */}
      {room >= 64 ? (
        <View style={{ position: "absolute", ...figure, width: size, height: size }}>
          <Svg width={size} height={size} viewBox="0 0 140 140" accessible={false}>
            <Circle cx="72" cy="73" r="61" fill={sun} />
            <Path fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round"
              d="M12 16l7 6 M23 10l3 7 M7 29l8 1 M120 16v10 M115 21h10" />
          </Svg>
        </View>
      ) : null}
      {/* La lagune, la silhouette de la ville et les reflets du pont. */}
      <Svg viewBox="0 0 330 70" preserveAspectRatio="none" width="100%" height={horizon}
        style={{ position: "absolute", bottom: 0 }} accessible={false}>
        <Path fill={colors.brand.accent} opacity={night ? 1 : 0.42}
          d="M0 28h12V11h7v15h17v-6h11V3h8v18h5v-6h10v17h16V13h8v18h17v9h135V29h12V15h14v15h12V5h10v21h7V16h17v16h12v38H0Z" />
        <Path fill={night ? colors.text.secondary : colors.brand.deep}
          d="M0 37h10V22h14V8l9-3v22h6v9h16V25h18v6h8v9h175V33h28V23h5v8h12V7l9 4v26h20v33H0Z" />
        <Path stroke={ink} strokeWidth={2} fill="none"
          d="M94 35h155 M104 35Q139 -16 174 35Q209 -16 244 35 M174 35v8 M122 16v19 M139 10v25 M156 16v19 M192 16v19 M209 10v25 M226 16v19" />
        <Path stroke={colors.surface.recommendation} strokeWidth={1.4} opacity={0.63}
          d="M26 12h5m-5 4h5m-5 4h5m-5 4h5 M14 26h4m-4 5h4 M58 29h3m3 0h3m-9 4h3m3 0h3 M303 16h5m-5 4h5m-5 4h5" />
        <Path stroke={colors.brand.honey} strokeWidth={1.6} strokeLinecap="round" opacity={0.82}
          d="M8 48h18m40 5h21m5 0h7m28-4h24m10 0h6m-63 9h29m18 4h28m53-9h12m35-6h8m8 0h24" />
      </Svg>
      {room >= 64 ? (
        <>
          {title ? (
            <View style={{ position: "absolute", top: insetTop, bottom: compact ? 27 : horizon * 0.95,
              left: margin, width: labelWidth, justifyContent: "center", gap: 4 }}>
              {showCity ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <Ico name="pin" size={15} color={ink} />
                  <Text allowFontScaling={false} numberOfLines={1} style={{ ...preset.overline, color: ink,
                    flexShrink: 1, fontSize: 11, letterSpacing: 1.8 }}>{city}</Text>
                </View>
              ) : null}
              <Text allowFontScaling={false} numberOfLines={twoLines ? 2 : 1} adjustsFontSizeToFit
                style={{ ...preset.display, color: ink, fontSize, lineHeight: fontSize + 3, letterSpacing: -0.6 }}>
                {title}
              </Text>
            </View>
          ) : null}
          <CatMark pose={index === 0 ? "carte" : night ? "cherche" : "vadrouille"} size={size}
            style={{ position: "absolute", ...figure }} />
        </>
      ) : null}
    </View>
  );
}

/** Visuel de marque posé quand un lieu n'a pas de photo : sert aussi de bannière de secours sur la fiche. */
export function EditorialArtwork(props: { alternate: boolean } | { scene: Scene }) {
  const { colors } = useTheme();
  if ("scene" in props) return <MokaPostcard {...props.scene} />;
  const { alternate } = props;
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
