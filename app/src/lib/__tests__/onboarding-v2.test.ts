// Onboarding v2 : numéros, masques, dates, avancée, Palais en tuiles, et le classement des refus
// de liaison Google. Fonctions pures, sans réseau.
jest.mock("../supabase", () => ({ supabase: {} }));
jest.mock("../google-auth", () => ({ googleWebClientId: () => null, obtenirJetonGoogle: jest.fn() }));
jest.mock("../backend-identity", () => ({ backendUrl: { valeur: "" }, backendAnonKey: { valeur: "" } }));

import {
  avancee,
  formaterSaisie,
  lireDate,
  masquerEmail,
  masquerNumero,
  normaliserNumero,
  PALAIS_V2,
  prenomGoogle,
  TOTAL_ETAPES,
  valeurPalais,
} from "../onboarding-v2";
import { classerLiaison } from "../connexion-v2";
import { getRouteGuardDecision } from "../route-guard";

describe("normaliserNumero", () => {
  it("Côte d'Ivoire : 10 chiffres commençant par 0 → +225 sans retirer le 0", () => {
    expect(normaliserNumero("CI", "07 00 00 00 42")).toBe("+2250700000042");
    expect(normaliserNumero("CI", "0102030405")).toBe("+2250102030405");
  });
  it("Côte d'Ivoire : refuse un numéro sans 0 de tête ou trop court", () => {
    expect(normaliserNumero("CI", "7000000042")).toBeNull();
    expect(normaliserNumero("CI", "07 00 00")).toBeNull();
    expect(normaliserNumero("CI", "0000000000")).toBeNull();
  });
  it("Côte d'Ivoire : accepte l'indicatif retapé", () => {
    expect(normaliserNumero("CI", "225 07 00 00 00 42")).toBe("+2250700000042");
  });
  it("ailleurs : retire le 0 de tête et préfixe l'indicatif", () => {
    expect(normaliserNumero("CM", "0677123456")).toBe("+237677123456");
    expect(normaliserNumero("SN", "77 123 45 67")).toBe("+221771234567");
  });
  it("ailleurs : refuse trop court ou trop long", () => {
    expect(normaliserNumero("SN", "12345")).toBeNull();
    expect(normaliserNumero("SN", "1234567890123")).toBeNull();
  });
});

describe("formaterSaisie", () => {
  it("groupe les chiffres par deux et ignore le reste", () => {
    expect(formaterSaisie("0700000042")).toBe("07 00 00 00 42");
    expect(formaterSaisie("07-00 a00")).toBe("07 00 00");
    expect(formaterSaisie("")).toBe("");
  });
});

describe("masques", () => {
  it("masquerNumero garde les deux premiers et deux derniers chiffres", () => {
    expect(masquerNumero("+2250700000042")).toBe("07 •• •• •• 42");
    expect(masquerNumero(null)).toBe("");
  });
  it("masquerEmail garde l'initiale et le domaine", () => {
    expect(masquerEmail("alexandre@gmail.com")).toBe("a••••••@gmail.com");
    expect(masquerEmail("pas-une-adresse")).toBe("");
  });
});

describe("prenomGoogle", () => {
  it("prend le prénom donné, sinon le premier mot du nom", () => {
    expect(prenomGoogle({ given_name: "Awa", full_name: "Awa Koné" })).toBe("Awa");
    expect(prenomGoogle({ full_name: "Kidam Traoré" })).toBe("Kidam");
    expect(prenomGoogle(null)).toBe("");
  });
});

describe("lireDate", () => {
  const aujourdhui = new Date(2026, 11, 14, 12);
  it("masque au fil de la frappe", () => {
    expect(lireDate("12", aujourdhui).masque).toBe("12");
    expect(lireDate("1204", aujourdhui).masque).toBe("12/04");
    expect(lireDate("12041995", aujourdhui)).toEqual({ masque: "12/04/1995", iso: "1995-04-12" });
  });
  it("refuse une date qui n'existe pas, trop ancienne ou future", () => {
    expect(lireDate("31022000", aujourdhui).iso).toBeNull();
    expect(lireDate("01011900", aujourdhui).iso).toBeNull();
    expect(lireDate("01012030", aujourdhui).iso).toBeNull();
  });
});

describe("avancee", () => {
  it("monte d'un quart par étape et se remplit dans les sous-étapes", () => {
    expect(TOTAL_ETAPES).toBe(4);
    expect(avancee(1)).toBeCloseTo(0.25);
    expect(avancee(2)).toBeCloseTo(0.5);
    expect(avancee(3, 0, 5)).toBeCloseTo(0.55);
    expect(avancee(4, 4, 5)).toBeCloseTo(1);
  });
});

describe("Palais en tuiles", () => {
  it("cinq axes, chacun avec deux pictos", () => {
    expect(PALAIS_V2).toHaveLength(5);
    for (const tuile of PALAIS_V2) {
      expect(tuile.neg).toBeTruthy();
      expect(tuile.pos).toBeTruthy();
    }
  });
  it("la valeur suit l'échelle du calibrage, « Pas d'avis » n'écrit rien", () => {
    expect(valeurPalais("neg")).toBe(-0.4);
    expect(valeurPalais("pos")).toBe(0.4);
    expect(valeurPalais(null)).toBeNull();
  });
});

describe("classerLiaison", () => {
  it("compte Google déjà pris par un autre compte", () => {
    expect(classerLiaison("identity_already_exists", "Identity is already linked to another user")).toBe("deja_pris");
  });
  it("liaison pas encore ouverte côté serveur", () => {
    expect(classerLiaison("manual_linking_disabled", "Manual linking is disabled")).toBe("ferme");
  });
  it("tout le reste : échec à réessayer", () => {
    expect(classerLiaison("", "network request failed")).toBe("echec");
  });
});

describe("garde des routes", () => {
  it("Connexion demande un compte", () => {
    expect(getRouteGuardDecision({ firstSegment: "connexion", hydrating: false, hasSpawter: false })).toEqual({ ready: false, redirect: "/" });
    expect(getRouteGuardDecision({ firstSegment: "connexion", hydrating: false, hasSpawter: true })).toEqual({ ready: true });
  });
});
