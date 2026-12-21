import { bindProducts, prepareReview } from "../review-products";
import { globalReviewRating, readReviewRatings } from "../review-ratings";
import type { ReviewDraft } from "../review-drafts";

const corn = { name: "Cheese Corn Dog", id: null, price: 3000, offMenu: false };
const tea = { name: "Bubble Milk Tea", id: null, price: 2000, offMenu: false };
const meal = [corn, tea];
const draft: ReviewDraft = { note_cuisine: 1, note_cadre: 4, note_service: 3, tags: [], photoUris: [], text: "" };
const products = bindProducts(meal, draft).map((p, i) => ({ ...p, rating: i ? 4 as const : 5 as const }));

test("ni un ancien agrégat, ni un produit absent de la visite ne remplacent le goût d'un produit consommé", () => {
  expect(prepareReview(meal, draft, false).complete).toBe(false);
  expect(prepareReview([], { ...draft, products }, false).complete).toBe(false);
  const changed = prepareReview([tea, tea], { ...draft, products }, false);
  expect(changed.reviewProducts).toEqual([{ name: tea.name, id: null, rating: 4 }]);
  expect(changed.cuisine).toBe(4);
  expect(prepareReview([{ ...tea, id: "invalide" }], { ...draft, products }, false).complete).toBe(false);
});

test("les trois critères ont le même poids et seule la note finale est arrondie", () => {
  const result = prepareReview(meal, { ...draft, products }, false);
  expect(result.cuisine).toBe(4.5);
  expect(globalReviewRating(readReviewRatings(result.ratings!)!)).toBe(3.8);
  const three = [...meal, { ...corn, name: "Bao" }];
  const thirds = bindProducts(three, draft).map((p, i) => ({ ...p, rating: i ? 4 as const : 5 as const }));
  expect(prepareReview(three, { ...draft, products: thirds }, false).cuisine).toBe(13 / 3);
  expect(readReviewRatings({ note_cuisine: 5.1, note_cadre: 4, note_service: 4 })).toBeNull();
  expect(readReviewRatings({ note_cuisine: 4.5, note_cadre: 4.5, note_service: 4 })).toBeNull();
});

test("décocher une ligne masque son commentaire, son prix et ses photos sans décaler les indices publics", () => {
  const secret = { ...products[0]!, shared: false, comment: "Invisible", pricePaid: "3000" };
  const publicTea = { ...products[1]!, comment: " Peu sucré ", pricePaid: "2000" };
  const result = prepareReview(meal, {
    ...draft, products: [secret, publicTea], photoUris: ["private", "room", "tea"],
    photoTargets: { private: secret.key, room: null, tea: publicTea.key },
  }, false);
  expect(result.photos).toEqual(["room", "tea"]);
  expect(result.reviewProducts).toEqual([{ name: tea.name, id: null, rating: 4, comment: "Peu sucré", price_paid_xof: 2000, photo_indexes: [1] }]);
  expect(result.cuisine).toBe(4);
});

test("la durée ne part que pour une visite éligible", () => {
  const bad = { ...draft, products, serviceMinutes: "181" };
  expect(prepareReview(meal, bad, true).complete).toBe(false);
  expect(prepareReview(meal, bad, false)).toMatchObject({ complete: true, minutes: null });
  expect(prepareReview(meal, { ...bad, serviceMinutes: "180" }, true)).toMatchObject({ complete: true, minutes: 180 });
});
