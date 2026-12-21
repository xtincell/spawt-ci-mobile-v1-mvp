// La note de la Bande ne compte que les avis réels (bêta, `beta-gout`).
// Cas tirés de la base du 09/12/2026 : Sam's (3 avis de démonstration, 0 réel, 4,7 en base),
// Madame Antika (2 réels + 3 de démonstration), Le Chā (1 avis réel, 3,7).

import { bandeNote, hasMixedReviews, realRatingFromReviews } from "../bande-note";

const adn = (weighted_rating: number, total_reviews: number, sample_size: number) => ({ weighted_rating, total_reviews, sample_size });

describe("bandeNote", () => {
  it("n'affiche aucune note sans avis réel, même si la base en a une faite d'avis de démonstration", () => {
    expect(bandeNote(adn(4.7, 0, 3))).toEqual({ rating: null, count: 0, pending: false });
  });
  it("garde la note du serveur quand il n'y a que des avis réels", () => {
    expect(bandeNote(adn(3.7, 1, 1))).toEqual({ rating: 3.7, count: 1, pending: false });
  });
  it("attend la note réelle d'un lieu aux avis mêlés, puis l'affiche", () => {
    expect(hasMixedReviews(adn(4.2, 2, 5))).toBe(true);
    expect(bandeNote(adn(4.2, 2, 5))).toEqual({ rating: null, count: 2, pending: true });
    expect(bandeNote(adn(4.2, 2, 5), 3.5)).toEqual({ rating: 3.5, count: 2, pending: false });
    expect(bandeNote(adn(4.2, 2, 5), null)).toEqual({ rating: null, count: 2, pending: false });
  });
  it("refuse une note hors de l'échelle", () => {
    expect(bandeNote(adn(0, 2, 2)).rating).toBeNull();
    expect(bandeNote(adn(Number.NaN, 2, 2)).rating).toBeNull();
  });
});

describe("realRatingFromReviews", () => {
  it("compte une voix par dégustation et ne fait aucun arrondi intermédiaire", () => {
    expect(realRatingFromReviews([
      { note_cuisine: 4, note_cadre: 4, note_service: 3, note_globale: 3.7 },
      { note_cuisine: 4, note_cadre: 4, note_service: 4, note_globale: 4 },
    ])).toBe(3.8);
    expect(realRatingFromReviews([{ note_globale: 3, stade: "touriste" }, { note_globale: 5, stade: "guide" }])).toBe(4);
    expect(realRatingFromReviews([{ note_globale: 3.66, stade: "touriste" }])).toBe(3.7);
  });
  it("retombe sur la note en étoiles, et ignore ce qui n'est pas une note", () => {
    expect(realRatingFromReviews([{ note_globale: null, note_etoiles: 4, stade: null }, { note_globale: 9 }])).toBe(4);
    expect(realRatingFromReviews([])).toBeNull();
  });
});
