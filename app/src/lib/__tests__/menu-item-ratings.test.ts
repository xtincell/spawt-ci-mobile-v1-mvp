const mockRpc = jest.fn();
const mockHeader = jest.fn();
const mockVisit = {
  select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), is: jest.fn().mockReturnThis(),
  not: jest.fn().mockReturnThis(), neq: jest.fn().mockReturnThis(), contains: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(), setHeader: jest.fn().mockReturnThis(), abortSignal: jest.fn().mockReturnThis(),
  maybeSingle: jest.fn(),
};
let mockOwner: string | null = "owner-a";
jest.mock("../supabase", () => ({ supabase: {
  from: (table: string) => table === "spawt_checkin" ? mockVisit : null,
  auth: { getSession: async () => ({ data: { session: mockOwner ? { user: { id: mockOwner }, access_token: "test-" + mockOwner } : null } }) },
  rpc: (name: string, args?: unknown) => ({
    setHeader: (key: string, value: string) => {
      mockHeader(key,value); return { abortSignal: () => mockRpc(name,args) };
    },
  }),
} }));
import { hasTastedMenuItem, readMenuItemRating, writeMenuItemRating } from "../menu-item-ratings";

beforeEach(() => { mockOwner = "owner-a"; mockRpc.mockReset(); mockHeader.mockClear(); });
test("reads only the requested dish and preserves empty vs failed reads", async () => {
  mockRpc.mockResolvedValueOnce({data:[{menu_item_id:"second",rating:1},{menu_item_id:"dish",rating:4}],error:null})
    .mockResolvedValueOnce({data:[],error:null}).mockResolvedValueOnce({data:null,error:{code:"unavailable"}});
  await expect(readMenuItemRating("owner-a","dish")).resolves.toBe(4);
  await expect(readMenuItemRating("owner-a","dish")).resolves.toBeNull();
  await expect(readMenuItemRating("owner-a","dish")).rejects.toThrow();
  expect(mockHeader).toHaveBeenCalledWith("Authorization","Bearer test-owner-a");
});
test("adding, changing and clearing a rating uses only the dish-rating RPC", async () => {
  mockRpc.mockImplementation((_name,args) => ({data:args.p_rating,error:null}));
  for (const value of [3,5,null]) await writeMenuItemRating("owner-a","dish",value);
  expect(mockRpc.mock.calls).toEqual([3,5,null].map(value => ["set_menu_item_rating",{p_menu_item_id:"dish",p_rating:value}]));
});
test("refuses a stale account, fractional scores and unconfirmed writes", async () => {
  mockOwner="owner-b";
  await expect(writeMenuItemRating("owner-a","dish",4)).rejects.toThrow("session");
  await expect(readMenuItemRating("owner-a","dish")).rejects.toThrow("session");
  mockOwner="owner-a";
  for (const value of [0,6,2.5]) await expect(writeMenuItemRating("owner-a","dish",value)).rejects.toThrow();
  expect(mockRpc).not.toHaveBeenCalled();
  mockRpc.mockResolvedValueOnce({data:null,error:null});
  await expect(writeMenuItemRating("owner-a","dish",3)).rejects.toThrow("unconfirmed");
  mockRpc.mockResolvedValueOnce({data:null,error:{message:"product_not_tasted"}});
  await expect(writeMenuItemRating("owner-a","dish",3)).rejects.toThrow("product_not_tasted");
});

test("une consommation est confirmée par le serveur pour le bon compte, lieu et produit", async () => {
  mockVisit.maybeSingle.mockResolvedValueOnce({data:{id:"v"},error:null})
    .mockResolvedValueOnce({data:null,error:null}).mockResolvedValueOnce({data:null,error:{message:"error"}});
  await expect(hasTastedMenuItem("owner-b","place","dish")).rejects.toThrow("session");
  expect(mockVisit.select).not.toHaveBeenCalled();
  await expect(hasTastedMenuItem("owner-a","place","dish")).resolves.toBe(true);
  expect(mockVisit.select).toHaveBeenCalledWith("id");
  expect(mockVisit.eq.mock.calls).toEqual([["spawter_id","owner-a"],["place_id","place"],["is_seed",false],["is_cancelled",false]]);
  expect(mockVisit.not).toHaveBeenCalledWith("checked_in_at","is",null);
  expect(mockVisit.is).toHaveBeenCalledWith("deleted_at",null);
  expect(mockVisit.neq).toHaveBeenCalledWith("check_in_type","passive");
  expect(mockVisit.contains).toHaveBeenCalledWith("consumed_products", '[{"id":"dish"}]');
  expect(mockVisit.setHeader).toHaveBeenCalledWith("Authorization","Bearer test-owner-a");
  await expect(hasTastedMenuItem("owner-a","place","dish")).resolves.toBe(false);
  await expect(hasTastedMenuItem("owner-a","place","dish")).rejects.toThrow("tasting_read_failed");
  expect(mockRpc).not.toHaveBeenCalled();
});
