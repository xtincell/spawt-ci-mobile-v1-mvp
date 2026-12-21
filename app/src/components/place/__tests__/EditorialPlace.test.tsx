import TestRenderer, {act} from "react-test-renderer";
import { ThemeProvider } from "../../../theme/ThemeProvider";
import type { PlaceReview } from "../../../lib/data-source";
import type { MenuItem } from "../../../lib/outings";
import { placeDishes } from "../../../lib/place-menu-catalog";
import { menuTicketDishes } from "../place-menu-photos";
import { productExcerpt } from "../FeaturedDish";
import { PlaceMenuTab } from "../PlaceMenuTab";

jest.mock("expo-router",()=>({useLocalSearchParams:()=>({}),useRouter:()=>({})}));
jest.mock("react-i18next",()=>({useTranslation:()=>({t:(key:string)=>key})}));
const item:MenuItem={ id:"a",place_id:"ici",name:"Burger",place_name:"Chez Awa",price_xof:4500,
  is_published:true,observed_on:"2026-12-19",photo_url:"https://example.invalid/assiette.jpg" };
const menu=[item,{...item,id:"b",name:"Deuxième burger"},{...item,id:"c",name:"Alloco",photo_url:"https://example.invalid/alloco.jpg"},
  {...item,id:"d",name:"Eau",photo_url:"https://example.invalid/eau.jpg"}];
const dishes=placeDishes("ici",menu);
const burger=dishes.find(d=>d.key==="b")!;
const review:PlaceReview={ id:"r",spawter_id:"u",spawter_display_name:"Awa",spawter_avatar_url:null,
  note_etoiles:4,texte_avis:"La terrasse est parfaite",photos:[],created_at:"2026-12-19",is_seed:false,
  review_products:[{id:"a",name:"Burger",rating:4,comment:"Très bon"}] };

it("conserve le produit demandé en tête du ticket et diversifie les deux autres photos",()=>{
  const ticket=menuTicketDishes("ici",dishes,burger);
  expect(ticket[0]).toBe(burger);
  expect(new Set(ticket.map(d=>d.key))).toEqual(new Set(["b","c","d"]));
});
it("n'attribue au plat ni le commentaire général ni celui du produit photographié à côté",()=>{
  expect(productExcerpt(burger,[review])).toBeUndefined();
  const exact={...review,review_products:[{id:"b",name:burger.name,rating:4 as const,comment:" Bien relevé "}]};
  expect(productExcerpt(burger,[{...exact,is_seed:true}])).toBeUndefined();
  expect(productExcerpt({...burger,placeId:"ailleurs"},[exact])).toBeUndefined();
  expect(productExcerpt(burger,[review,exact])).toEqual({name:"Awa",text:"Bien relevé"});
});
it("propose les pages photographiées quand aucun plat du lieu n'est encore transcrit",async()=>{
  const full=jest.fn(), urls=["https://example.invalid/menu.jpg"];
  const menuData={items:[],failed:false,loading:false,reload:jest.fn()};
  let tree!:TestRenderer.ReactTestRenderer;
  await act(async()=>{tree=TestRenderer.create(<ThemeProvider><PlaceMenuTab placeId="ici" urls={urls} menuData={menuData} onOpenMenu={full}/></ThemeProvider>);});
  const button=tree.root.findAll(n=>n.props.testID==="open-photo-menu" && typeof n.props.onPress==="function")[0]!;
  act(()=>button.props.onPress());
  expect(full).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(tree.toJSON())).not.toContain("place.menu_empty_title");
  act(()=>tree.update(<ThemeProvider><PlaceMenuTab placeId="ici" urls={urls} menuData={menuData}/></ThemeProvider>));
  expect(JSON.stringify(tree.toJSON())).toContain(urls[0]);
  act(()=>tree.unmount());
});
