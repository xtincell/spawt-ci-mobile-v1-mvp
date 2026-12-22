const mockFrom = jest.fn();
jest.mock("../supabase", () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));
jest.mock("../data-source", () => ({ isSupabaseConfigured: true }));

import { listDirectoryLinks, linkIndex, type DirectoryLink } from "../directory-links";
import { normalize, withSpawts, type DirectoryEntry } from "../../components/announcement-directory";

function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "limit"]) c[k] = jest.fn(() => c);
  c.abortSignal = jest.fn(() => Promise.resolve(result));
  return c;
}
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const link = (name: string, area: string, id: string, place = name): DirectoryLink =>
  ({ name, area, place_id: id, place_name: place });
const entry = (name: string, area: string): DirectoryEntry =>
  ({ title: area ? name + " — " + area : name, articleId: "a", name, area, key: normalize(name + " " + area) });

describe("liens du répertoire vers les spawts", () => {
  it("relie une ligne à son spawt malgré les accents et la ponctuation", () => {
    const find = linkIndex([link("Chez Hélène", "Cocody", A)], normalize);
    expect(find("Chez Helene — Cocody", "Chez Helene")).toEqual([{ id: A, name: "Chez Hélène" }]);
  });
  it("garde chaque spawt d'une ligne groupée une seule fois", () => {
    const rows = withSpawts([entry("Allocodrome, Under the Tree", "Cocody")], [
      link("Allocodrome, Under the Tree", "Cocody", A, "Allocodrome"),
      link("Allocodrome, Under the Tree", "Cocody", B, "Under the Tree"),
      link("Allocodrome, Under the Tree", "Cocody", A, "Allocodrome"),
    ]);
    expect(rows[0]?.spawts?.map(s => s.id)).toEqual([A, B]);
  });
  it("n'ouvre pas un lieu au hasard quand le nom seul est ambigu", () => {
    const links = [link("Cour Royale", "Cocody", A), link("Cour Royale", "Yopougon", C)];
    expect(withSpawts([entry("Cour Royale", "Marcory")], links)[0]?.spawts).toEqual([]);
    expect(withSpawts([entry("Cour Royale", "Yopougon")], links)[0]?.spawts?.[0]?.id).toBe(C);
    expect(withSpawts([entry("Maquis Seul", "Zone 4")], [link("Maquis Seul", "", B)])[0]?.spawts?.[0]?.id).toBe(B);
  });
  it("respecte la commune même quand une seule des deux lignes est liée", () => {
    const entries = [entry("Cour Royale", "Cocody"), entry("Cour Royale", "Yopougon")];
    const rows = withSpawts(entries, [link("Cour Royale", "Cocody", A)]);
    expect(rows.map(row => row.spawts?.map(s => s.id))).toEqual([[A], []]);
    expect(withSpawts(entries, [link("Cour Royale", "", B)]).map(row => row.spawts)).toEqual([[], []]);
    expect(withSpawts([entry("Cour Royale", "")], [link("Cour Royale", "Cocody", A)])[0]?.spawts?.[0]?.id).toBe(A);
  });
  it("écarte seulement le lien dont l'identifiant est invalide", async () => {
    const valid = [link("A", "Cocody", A), link("B", "Yopougon", B)];
    mockFrom.mockReturnValue(chain({ data: [valid[0], link("C", "Marcory", "invalide"), valid[1]], error: null }));
    await expect(listDirectoryLinks()).resolves.toEqual(valid);
  });
  it("distingue une coupure du réseau d'une absence de fiche", async () => {
    mockFrom.mockReturnValue(chain({ data: null, error: { code: "503" } }));
    await expect(listDirectoryLinks()).rejects.toThrow("DATA_READ_UNAVAILABLE:directory_links");
  });
  it("laisse le répertoire sans lien si la vue est absente", async () => {
    mockFrom.mockReturnValue(chain({ data: null, error: { code: "PGRST205", message: "missing" } }));
    await expect(listDirectoryLinks()).resolves.toEqual([]);
    mockFrom.mockReturnValue(chain({ data: [link("Chez Jo", "Cocody", A)], error: null }));
    await expect(listDirectoryLinks()).resolves.toEqual([link("Chez Jo", "Cocody", A)]);
    expect(mockFrom).toHaveBeenCalledWith("directory_place_links");
  });
});
