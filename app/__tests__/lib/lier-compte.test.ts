// Le parcours Réglages → Connexion garde le même compte SPAWT lors de la liaison.
const mockAuth = { getSession: jest.fn(), linkIdentity: jest.fn(), getUser: jest.fn() };
const mockToken = jest.fn();
jest.mock("../../src/lib/supabase", () => ({ supabase: { get auth() { return mockAuth; } } }));
jest.mock("../../src/lib/google-auth", () => ({
  googleWebClientId: () => "web-fixture", obtenirJetonGoogle: () => mockToken(),
}));
import { lierCompteGoogle } from "../../src/lib/connexion-v2";

const user = { id: "compte", identities: [{ provider: "google", identity_data: { email: "compte@example.invalid" } }] };
beforeEach(() => {
  jest.clearAllMocks();
  mockToken.mockResolvedValue({ kind: "jeton", idToken: "fixture" });
  mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: user.id } } } });
  mockAuth.linkIdentity.mockResolvedValue({ data: { user: { id: user.id } } });
  mockAuth.getUser.mockResolvedValue({ data: { user } });
});
it("confirme la nouvelle identité par une relecture du même compte", async () => {
  await expect(lierCompteGoogle(user.id)).resolves.toEqual({ kind: "lie", email: "compte@example.invalid" });
  expect(mockAuth.getUser).toHaveBeenCalledTimes(1);
});
it("ne lie rien si le compte change pendant le choix Google", async () => {
  mockAuth.getSession.mockResolvedValueOnce({ data: { session: { user: { id: "autre" } } } });
  await expect(lierCompteGoogle(user.id)).resolves.toMatchObject({ kind: "erreur" });
  expect(mockAuth.linkIdentity).not.toHaveBeenCalled();
});
it("refuse une session incohérente renvoyée par la liaison", async () => {
  mockAuth.linkIdentity.mockResolvedValueOnce({ data: { user, session: {user:{id:"autre"}} } });
  await expect(lierCompteGoogle(user.id)).resolves.toMatchObject({ kind: "erreur" });
});
it.each([{ id: user.id, identities: [] },{...user, id:"autre"}, null])("ne confirme pas une identité absente ou étrangère", async (u) => {
  mockAuth.getUser.mockResolvedValueOnce({ data: { user: u } });
  await expect(lierCompteGoogle(user.id)).resolves.toMatchObject({ kind: "erreur" });
});
it("préserve le motif de refus sans exposer le diagnostic brut", async () => {
  mockAuth.linkIdentity.mockResolvedValueOnce({error:{code:"identity_already_exists",message:"détail privé"}});
  await expect(lierCompteGoogle(user.id)).resolves.toEqual({kind:"erreur",raison:"deja_pris",detail:"LIAISON_REFUSEE"});
});
it("ne lie rien en cas d’annulation", async () => {
  mockToken.mockResolvedValueOnce({ kind: "annule" });
  await expect(lierCompteGoogle(user.id)).resolves.toEqual({kind:"annule"});
  expect(mockAuth.linkIdentity).not.toHaveBeenCalled();
});
