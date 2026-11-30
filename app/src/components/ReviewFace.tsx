import { useEffect, useState } from "react";
import { Image, View, type ImageSourcePropType } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

/** Visages de Moka du site (126 px), pour les auteurs sans photo de profil. */
const POSES: Record<string, ImageSourcePropType> = {
  salut: require("../../assets/avatars/moka-salut.webp"),
  curieux: require("../../assets/avatars/moka-curieux.webp"),
  ambiance: require("../../assets/avatars/moka-ambiance.webp"),
  recommande: require("../../assets/avatars/moka-recommande.webp"),
  regale: require("../../assets/avatars/moka-regale.webp"),
  vadrouille: require("../../assets/avatars/moka-vadrouille.webp"),
};
const ROTATION = ["curieux", "ambiance", "recommande", "regale", "vadrouille"] as const;

/** Même règle que le site : Alexandre salue, les autres auteurs prennent les poses à tour de rôle. */
export function mokaPose(name: string, index: number): string {
  return name.trim() === "Alexandre" ? "salut" : ROTATION[index % ROTATION.length] ?? "curieux";
}

/** Le visage d'un auteur d'avis : sa photo de profil, sinon une pose de Moka. */
export function ReviewFace({ url, pose, size, ring, testID }: {
  url: string | null | undefined;
  pose: string;
  size: number;
  /** Liseré autour du visage, de la couleur du fond sur lequel il est posé. */
  ring?: string | undefined;
  testID?: string | undefined;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const photo = url?.trim() && !failed ? url.trim() : null;
  return (
    <View
      testID={testID}
      accessible={false}
      style={{
        width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: colors.surface.subtle,
        ...(ring ? { borderWidth: 2, borderColor: ring } : {}),
      }}
    >
      <Image
        accessible={false}
        source={photo ? { uri: photo } : POSES[pose] ?? POSES.curieux!}
        onError={photo ? () => setFailed(true) : undefined}
        resizeMode="cover"
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}
