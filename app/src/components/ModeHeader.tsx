import { editorialColors } from "../theme/tokens";
import type { ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";
import { CatMark, type MokaPose } from "./brand/CatMark";
import type { ModeKey } from "./ModeStories";

/** La pose de Moka dit le mode : une par en-tête, comme dans la maquette validée. */
export const MODE_POSES: Record<ModeKey, MokaPose> = {
  suggestions: "recommande",
  rapide: "curieux",
  selections: "menu",
  duo: "ambiance",
  spots: "carte",
  spawters: "ambiance",
};

/**
 * En-tête d'un mode de l'accueil : titre vert à point doré, phrase d'accompagnement,
 * Moka à droite. Un titre qui est déjà une question garde son point d'interrogation seul.
 */
export function ModeHeader({ mode, title, subtitle, tight = false, city, trailing }: {
  trailing?: ReactNode;
  city?: string | undefined;
  mode: ModeKey;
  title: string;
  subtitle?: string | undefined;
  /** Le contenu qui suit porte sa propre ligne d'introduction : l'en-tête se resserre dessus. */
  tight?: boolean;
}) {
  const { colors, spacing, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const dotted = !/[?!.…]$/.test(title.trim());
  const {t}=useTranslation();
  if (mode==="suggestions" && city) {
    const size=trailing?40:narrow?58:68;
    return <View testID="home-mode-header-suggestions" style={{backgroundColor:editorialColors.paper,paddingHorizontal:16,
      flexDirection:"row",gap:6,alignItems:"center",minHeight:44,paddingTop:trailing?0:6,paddingBottom:trailing?0:2}}>
      <View style={{flex:1,alignItems:"flex-start",minWidth:0}}>
        <Text accessibilityRole="header" accessibilityLabel={title} style={{fontFamily:"KlinsmanTypefaceBold",fontSize:trailing?17:26,lineHeight:trailing?18:28,color:editorialColors.ink,letterSpacing:-.8}}>
          {t("home.where")}{"\n"}<Text style={{fontFamily:"Fraunces-BoldItalic",fontSize:trailing?19:30,lineHeight:trailing?21:33,color:editorialColors.forest,letterSpacing:-1.1}}>{t("home.in_city",{city})}</Text>
        </Text>
        <Svg width={trailing?84:130} height={trailing?5:9} viewBox="0 0 156 9" style={{marginLeft:8,marginTop:trailing?-2:-4}} accessible={false}>
          <Path d="M1 6Q77 -4 154 4Q158 6 153 7Q90 3 3 9Z" fill={editorialColors.mokaSun}/>
        </Svg>
      </View>
      <View style={{width:size+9,height:size,alignItems:"center",justifyContent:"center"}} pointerEvents="none">
        <View style={{backgroundColor:editorialColors.mokaLight,width:size*.83,height:size*.83,borderRadius:size,position:"absolute",bottom:3}}/>
        <View style={{position:"absolute",top:0,left:0}}>
          <Svg width={size+9} height={size} viewBox="0 0 105 96" accessible={false}>
            <Path d="M17 22L9 19 M22 15L17 7 M14 29L6 30 M86 71L96 74 M85 77L90 84" stroke={editorialColors.forest} strokeWidth={2.5} strokeLinecap="round"/>
            <Path d="M92 15Q93 23 100 24Q93 25 92 33Q91 25 84 24Q91 23 92 15Z" fill={editorialColors.mokaAccent}/>
          </Svg>
        </View>
        <CatMark pose="regale" size={size+2} testID="home-mode-moka-suggestions"/>
      </View>
      {trailing}
    </View>;
  }
  return (
    <View
      testID={`home-mode-header-${mode}`}
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        gap: spacing.md,
        paddingHorizontal: spacing.base,
        paddingTop: spacing.base,
        paddingBottom: tight ? spacing.xs : spacing.md,
        backgroundColor: colors.surface.subtle,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
        <Text
          accessibilityRole="header"
          style={{
            ...preset.display,
            fontSize: narrow ? 28 : 34,
            lineHeight: narrow ? 32 : 38,
            letterSpacing: -0.7,
            color: colors.brand.deep,
          }}
        >
          {title}
          {dotted ? <Text testID="home-mode-dot" accessible={false} style={{ color: colors.brand.primary }}>.</Text> : null}
        </Text>
        {subtitle ? (
          <Text style={{ ...preset.body, fontSize: 15, lineHeight: 22, color: colors.text.secondary }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <CatMark pose={MODE_POSES[mode]} size={narrow ? 52 : 64} testID={`home-mode-moka-${mode}`} />
    </View>
  );
}
