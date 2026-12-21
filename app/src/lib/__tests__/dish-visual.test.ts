import { dishVisual, editorialFamily, visualDish, familyImage } from "../dish-visual";
import { buildGuide, filterGuide } from "../saveurs";
import type { PlaceWithAdn } from "../data-source";
import type { MenuItem } from "../outings";
import { inMenuId, leChaMenuId, placeDishes } from "../place-menu-catalog";
import families from "../../data/saveurs.json";
const item:MenuItem={id:"item1",place_id:"r1",place_name:"R1",name:"Cheese burger frites",price_xof:5000,is_published:true,photo_url:null,observed_on:"2026-10-01"};
const at=(row:MenuItem)=>dishVisual(row.place_id,visualDish(row));
const place=(id:string)=>({id,name:"Lieu",location:{neighborhood:"Zone 4"}} as PlaceWithAdn);
it("partage le tteokbokki illustré entre le dico et le menu sans attribuer de photo au lieu",()=>{
 const guide=buildGuide([place(leChaMenuId)],[],null);
 const family=guide.find(f=>f.slug==="tteokbokki")!;
 const visual=familyImage(family.art);
 expect(visual).toBeDefined();
 expect(dishVisual(leChaMenuId,family.versions[0]!.dish)).toEqual({source:visual,illustration:true});
 const row={...item,name:"Tteokbokki"};
 expect(at(row)).toEqual({source:visual,illustration:true});
 expect(at({...row,photo_url:"https://example.invalid/propre.jpg"})).toMatchObject({illustration:false,fallback:visual});
 expect(at({...row,food_family:"tteokbokki",illustration_key:null})).toBeUndefined();
 expect(at({...row,name:"Sauce tteokbokki"})).toBeUndefined();
});
it("mutualise l’image, jamais les données des deux recettes",()=>{
 const other={...item,id:"item2",place_id:"r2",price_xof:9000};
 expect(at(item)).toMatchObject({source:familyImage("burger"),illustration:true});
 expect(at(other)?.source).toBe(at(item)?.source);
 expect(editorialFamily(item.place_id,visualDish(item))).toBeUndefined();
 expect(dishVisual("r2",visualDish(item))).toBeUndefined();
 expect(at({...item,name:"Sauce burger"})).toBeUndefined();
 expect(at({...item,is_published:false})).toBeUndefined();
 expect(item.price_xof).toBe(5000);expect(other.price_xof).toBe(9000);
});
it("la photo publiée prend la priorité et sa panne garde l’illustration commune",()=>{
 const url="https://example.invalid/restaurant1.jpg";
 const visual=at({...item,photo_url:url});
 expect(visual).toMatchObject({source:{uri:url},illustration:false,fallback:familyImage("burger")});
 expect(at({...item,name:"Pancake egg & bacon",food_family:"pancake",illustration_key:null})).toBeUndefined();
 expect(at({...item,name:"Pancake egg & bacon",food_family:"pancake",illustration_key:"pancake"})).toBeUndefined();
 expect(at({...item,name:"Spécialité du chef",illustration_key:"__proto__"})).toBeUndefined();
});
it("une ligne, deux familles, une seule illustration et la même destination",()=>{
 const guide=buildGuide([place(leChaMenuId),place(inMenuId)],[],null);
 const bao=guide.find(x=>x.slug==="bao")!,burger=guide.find(x=>x.slug==="burger")!;
 const v=bao.versions.find(x=>x.dish.name==="Classic Bao Burger")!;
 expect(burger.versions.find(x=>x.dish.key===v.dish.key)?.dish).toBe(v.dish);
 expect(dishVisual(v.place.id,v.dish)?.source).toBe(familyImage("bao"));
 expect(new Set(burger.versions.map(v=>v.place.id)).size).toBe(2);
 expect(filterGuide(guide,"BŒUF confit","salty").some(f=>f.slug==="bao")).toBe(true);
 expect(filterGuide(guide,"nom introuvable","")).toEqual([]);
 expect(families).toHaveLength(13);
 for(const family of families) if(family.art) expect(familyImage(family.art)).toBeDefined();
 expect(dishVisual(inMenuId,v.dish)).toBeUndefined();
 expect(editorialFamily(inMenuId,v.dish)).toBeUndefined();
 expect(buildGuide([place(inMenuId)],[],[])).toEqual([]);
});
it("distingue les homonymes et n’attribue pas de photo officielle par nom",()=>{
 const a={...item,place_id:leChaMenuId,name:"Cheese Corn Dog",photo_url:"https://example.invalid/a"};
 const dishes=placeDishes(leChaMenuId,[a,{...a,id:"other",photo_url:null}]).filter(d=>d.name===a.name);
 expect(dishes.filter(x=>x.published)).toHaveLength(2);
 expect(at({...a,photo_url:null})).toBeUndefined();
 expect(dishVisual(leChaMenuId,dishes.find(d=>d.key==="cheese-corn-dog")!)?.illustration).toBe(false);
});
it("relie la nouvelle référence du Chā à deux familles et remplace leur illustration par la même photo du lieu",()=>{
 const row={...item,place_id:leChaMenuId,name:"Classic Bao Burger",photo_url:"https://example.invalid/cha",food_family:"bao",illustration_key:"bao"};
 const links=["bao","burger"].map(slug=>({slug,title:slug,category:"salty",definition:"Plat",item_name:row.name,item_id:row.id,place_id:row.place_id}));
 const result=buildGuide([place(leChaMenuId)],[row],links);
 expect(result).toHaveLength(2);
 for(const f of result){
   const choices=f.versions.filter(v=>v.dish.name===row.name);
   expect(choices).toHaveLength(1);
   expect(choices[0]?.dish.key).toBe(row.id);
   expect(dishVisual(leChaMenuId,choices[0]!.dish)).toMatchObject({source:{uri:row.photo_url},illustration:false});
 }
});
it("la base est prioritaire sur le cache éditorial et refuse les relations orphelines",()=>{
 const guideRow={slug:"burger",title:"Burger",category:"salty",definition:"Plat",item_name:item.name,item_id:item.id,place_id:item.place_id};
 const rows=[place("r1"),place("r2")];
 expect(buildGuide(rows,[item],[guideRow])[0]?.versions).toHaveLength(1);
 for(const change of [{place_id:"r2"},{item_id:"x"},{item_name:"Différent"}])
   expect(buildGuide(rows,[item],[{...guideRow,...change}])[0]?.versions).toHaveLength(0);
});
