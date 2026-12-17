// Story 3.3c — FeuilletonRow : liste verticale numérotée du fil (sous le carrousel).
// Compose ListeCard. Variant léger avec numéro à gauche.
//
// Build 57 — la liste est FINIE (consigne d'Alexandre du 29/11/2026) : l'écran principal
// n'est pas un défilement sans fin. Elle montre au plus `limit` adresses, sans bouton
// « voir plus » ni chargement en bas de page ; pour aller plus loin, la page renvoie
// vers la recherche et vers la carte.

import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { ListeCard } from "./ListeCard";
import type { PlaceWithScore } from "../lib/matching";
import type { PlaceActivityMap } from "../lib/place-activity";

/** « Les adresses à explorer » : dix adresses, pas plus. */
export const FEED_LIMIT = 10;

interface Props {
  /** Le classement complet, dans l'ordre : la liste y prélève sa tranche. */
  buttonOnly?: boolean;
  places: readonly PlaceWithScore[];
  onPlacePress: (place: PlaceWithScore) => void;
  /** Décalage de numérotation ; l’Accueil complet passe explicitement 1. */
  startIndex?: number;
  /** Pastilles événements/promos par lieu (0049/0050), chargées par LOT en
   *  amont. Absente/vide → rendu strictement identique (flag off). */
  activity?: PlaceActivityMap | undefined;
  /** Nombre d'adresses déjà montrées plus haut (les suggestions du jour) : la liste commence après. */
  offset?: number;
  /** Nombre maximal d'adresses affichées. */
  limit?: number;
}

/** La tranche du classement que la liste affiche ; si le catalogue est trop court pour sauter les suggestions, elle repart du début. */
export function feedSlice<T>(places: readonly T[], offset = 0, limit = FEED_LIMIT): T[] {
  const start = places.length > offset ? offset : 0;
  return places.slice(start, start + Math.max(0, limit));
}

export function FeuilletonRow({ places, onPlacePress, startIndex = 4, activity, offset = 0, limit = FEED_LIMIT, buttonOnly = false }: Props) {
  const theme = useTheme();
  const rows = feedSlice(places, offset, limit);
  if (rows.length === 0) return null;
  return (
    <View testID="home-feed-list">
      {rows.map((p, i) => {
        const num = (startIndex + i).toString().padStart(2, "0");
        return (
          <View
            key={p.place.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: theme.spacing.sm,
            }}
          >
            <Text
              style={{
                ...theme.typography.preset.h2,
                color: theme.colors.brand.primary,
                width: 36,
                textAlign: "right",
              }}
            >
              {num}
            </Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <ListeCard
                place={{
                  ...p.place,
                  adn: p.adn,
                  // `rating_display` est dénormalisé Sprint 2 (Story 4.x). En
                  // attendant on dérive depuis le rating pondéré ADN — info la
                  // plus proche déjà disponible côté client.
                  rating_display: p.adn.total_reviews > 0 ? p.adn.weighted_rating : 0,
                  // Préserve `total_spawts` du place source plutôt que de
                  // hardcoder 0. `PlaceWithScore.place` est typé `Place` (qui
                  // n'a pas total_spawts) mais le feed l'alimente toujours
                  // depuis un `PlaceWithAdn` upstream — narrow runtime safe.
                  total_spawts:
                    (p.place as { total_spawts?: number }).total_spawts ?? 0,
                }}
                buttonOnly={buttonOnly}
                onPress={() => onPlacePress(p)}
                activity={activity?.[p.place.id]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
