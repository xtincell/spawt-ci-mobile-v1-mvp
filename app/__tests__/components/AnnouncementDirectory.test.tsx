import TestRenderer, { act } from "react-test-renderer";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { Announcements } from "../../src/components/Announcements";
import { directoryGroups, directoryRows, matchingEntries } from "../../src/components/announcement-directory";
import type { Announcement } from "../../src/lib/announcements";

const mockPush = jest.fn();
const mockRead = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string, opts?: {count?:number}) =>
  opts?.count == null ? s : String(opts.count) }) }));
jest.mock("../../src/components/DataLoadNotice", () => ({ DataLoadNotice: () => null }));
jest.mock("../../src/lib/content-sync", () => ({ useContentRevision: () => 0 }));
jest.mock("../../src/lib/announcements", () => ({ listAnnouncements: (id?: string) => mockRead(id) }));

const article: Announcement = { id:"a",kind:"news",title:"La rédaction",body:"Une visite",starts_at:"2026-12-18",deep_link:"/explore" };
const first: Announcement = { ...article,kind:"info",id:"p1",title:"Non confirmé · Répertoire des sorties (1/2)",
  body:"Avant-propos\r\nCasa Baobab — Marcory et la Zone 4 · Non confirmé\r\nAbidjan Karting · Non confirmé",deep_link:"/actualites/p2" };
const last: Announcement = { ...first,id:"p2",title:"Non confirmé · Répertoire des sorties (2/2)",
  body:"Le phare — Port-Bouët et Vridi · Non confirmé\nAbidjan Karting · Non confirmé",deep_link:"/actualites/p1" };

let tree:TestRenderer.ReactTestRenderer;
async function render(id?:string) {
  await act(async()=>{ tree=TestRenderer.create(<ThemeProvider><Announcements {...(id?{id}:{})}/></ThemeProvider>); });
}
const findButton = (id:string) => tree.root.findAll(n=>n.props.testID===id && typeof n.props.onPress==="function")[0]!;
function press(id:string){ act(()=>findButton(id).props.onPress()); }
const content = () => JSON.stringify(tree.toJSON());
beforeEach(()=>{
  mockPush.mockReset();
  mockRead.mockImplementation((id?:string)=>Promise.resolve([article,first,last].filter(row=>!id||row.id===id)));
});
afterEach(()=>{ if(tree)act(()=>tree.unmount()); });

it("réunit uniquement les deux lots réciproques et préserve les zones publiées et les inconnues",()=>{
  const grouped=directoryGroups([last,first,article]);
  expect(grouped).toHaveLength(2);
  expect(grouped[0]?.article.id).toBe("p1");
  const entries=directoryRows([first,last]);
  expect(entries).toHaveLength(3);
  expect(matchingEntries(entries,"Baobab Marcory",null)[0]).toMatchObject({name:"Casa Baobab",area:"Marcory et la Zone 4",articleId:"p1"});
  expect(matchingEntries(entries,"abidjan","")[0]?.name).toBe("Abidjan Karting");
  expect(matchingEntries(entries,"port bouet",null)[0]?.area).toBe("Port-Bouët et Vridi");
  expect(matchingEntries(entries,"Baobab","Port-Bouët et Vridi")).toHaveLength(0);
  expect(directoryGroups([first,{...last,deep_link:null}])).toHaveLength(2);
});

it("ouvre l'article avant le lien vers les sélections et regroupe les volumes du répertoire",async()=>{
  await render();
  expect(findButton("article-open-p2")).toBeUndefined();
  expect(findButton("article-open-p1")).toBeDefined();
  expect(content()).not.toContain("Avant-propos");
  press("article-open-a");
  expect(mockPush).toHaveBeenCalledWith("/actualites/a");
  await act(async()=>tree.update(<ThemeProvider><Announcements id="a"/></ThemeProvider>));
  press("article-link-a");
  expect(mockPush).toHaveBeenLastCalledWith("/explore");
});

it("cherche sur les deux lots, combine zone et texte et conserve l'accès au lot lié",async()=>{
  await render("p1");
  expect(mockRead).toHaveBeenCalledWith("p2");
  expect(content()).toContain("announcements.caution");
  expect(content()).not.toContain("Avant-propos");
  const query=(q:string)=>act(()=>tree.root.findByProps({testID:"directory-search"}).props.onChangeText(q));
  query("port bouet");
  expect(content()).toContain("Le phare");
  expect(content()).not.toContain("Casa Baobab");
  press("directory-zone");
  press("directory-zone-Marcory et la Zone 4");
  expect(content()).toContain("vacancesPlus.emptySearch");
  press("directory-clear");
  expect(content()).toContain("Casa Baobab");
  expect(content()).not.toContain("Le phare");
  press("directory-plan-Casa Baobab");
  expect(mockPush).toHaveBeenCalledWith({ pathname:"/vacances", params:{ articleId:"p1",idea:"Casa Baobab — Marcory et la Zone 4" } });
  press("directory-reset");
  press("article-link-p1");
  expect(mockPush).toHaveBeenCalledWith("/actualites/p2");
});

it("conserve le lot disponible quand la lecture de la suite échoue",async()=>{
  mockRead.mockImplementation((id:string)=>id==="p1"?Promise.resolve([first]):Promise.reject(new Error("offline")));
  await render("p1");
  expect(content()).toContain("Casa Baobab");
  expect(content()).not.toContain("Le phare");
  press("article-link-p1");
  expect(mockPush).toHaveBeenCalledWith("/actualites/p2");
});
