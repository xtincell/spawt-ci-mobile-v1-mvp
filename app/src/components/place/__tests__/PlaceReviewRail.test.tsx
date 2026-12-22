import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { PlaceReviewRail } from "../PlaceReviewRail";
import { PlaceReviewProductsCard } from "../PlaceReviewProductsCard";
import type { PlaceReview } from "../../../lib/data-source";
import editorial from "../../../data/le-cha-review.json";

const mockPush = jest.fn();

it("conserve la marque équipe et le titre public entre le carrousel et la carte de dégustation", async () => {
  const review:PlaceReview = {
    id:"r1", spawter_id:"s1", spawter_display_name:"Awa", spawter_avatar_url:null,
    spawter_stage:"djidji", spawter_title_key:"title.archetype.braise", spawter_is_team:true,
    note_etoiles:4, photos:[], texte_avis:null, created_at:"2026-12-22", is_seed:false,
    review_products:[{id:"dish", name:"Alloco", rating:4}],
  };
  for (const card of [
    <PlaceReviewRail placeId="p" reviews={[review]}/>,
    <PlaceReviewProductsCard review={review} menu={[]} placeId="p" onDish={jest.fn()}/>,
  ]) {
    let tree!:ReactTestRenderer;
    await act(async () => { tree=create(card); });
    const body=JSON.stringify(tree.toJSON());
    expect(body).toContain("review.team_badge");
    expect(body).toContain("title.archetype.braise · Djidji");
    act(() => tree.unmount());
  }
});
jest.mock("expo-router",()=>({useRouter:()=>({push:mockPush})}));
jest.mock("react-i18next",()=>({useTranslation:()=>({t:(k:string)=>k})}));
jest.mock("../../../store/spawter-store",()=>({useSpawterStore:(fn:(s:unknown)=>unknown)=>fn({spawter:null})}));
jest.mock("../../../lib/data-source",()=>({isSupabaseConfigured:false}));

it("keeps Alexandre's photo in its card and opens his dedicated review, with no synthetic reviewers",async()=>{
  let tree!:ReactTestRenderer;
  await act(async()=>{tree=create(<PlaceReviewRail placeId={editorial.placeId} reviews={[]}/>);});
  const card=tree.root.findAll(n=>n.props.accessibilityLabel==="place.open_review · Alexandre" && n.props.onPress)[0]!;
  expect(card).toBeTruthy();
  const body=JSON.stringify(tree.toJSON());
  expect(body).toContain("Alexandre");expect(body).not.toContain("NayaK");
  act(()=>card.props.onPress());
  expect(mockPush).toHaveBeenCalledWith({pathname:"/lieu/[id]/avis/alexandre",params:{id:editorial.placeId}});
  act(()=>tree.unmount());
});
it("never shows Alexandre's review twice once the base publishes it for Le Chā",async()=>{
  mockPush.mockClear();
  const published:PlaceReview={id:"1ccccb8e",spawter_id:"c6e5c430",spawter_display_name:"Alexandre",spawter_avatar_url:null,spawter_stage:"touriste",note_etoiles:4,note_globale:4,texte_avis:editorial.quote,photos:["https://spawt.online/brand/editorial/lecha-table-960.webp"],created_at:"2026-11-30",is_seed:false};
  let tree!:ReactTestRenderer;
  await act(async()=>{tree=create(<PlaceReviewRail placeId={editorial.placeId} reviews={[published]}/>);});
  const cards=tree.root.findAll(n=>n.props.accessibilityLabel==="place.open_review · Alexandre" && n.props.onPress);
  expect(cards).toHaveLength(1);
  // La carte est celle de la base : sa photo vient de l'adresse https publiée avec l'avis.
  expect(JSON.stringify(tree.toJSON())).toContain("https://spawt.online/brand/editorial/lecha-table-960.webp");
  act(()=>cards[0]!.props.onPress());
  expect(mockPush).not.toHaveBeenCalledWith({pathname:"/lieu/[id]/avis/alexandre",params:{id:editorial.placeId}});
  act(()=>tree.unmount());
});
it("waits for the base before falling back on the embedded review",async()=>{
  let tree!:ReactTestRenderer;
  await act(async()=>{tree=create(<PlaceReviewRail placeId={editorial.placeId} reviews={[]} loaded={false}/>);});
  expect(tree.toJSON()).toBeNull();
  act(()=>tree.unmount());
});
it("shows the published stage and lets a short review expand into all three scores",async()=>{
  const review:PlaceReview={id:"01",spawter_id:"02",spawter_display_name:"Un pseudo",spawter_avatar_url:null,spawter_stage:"djidji",note_etoiles:4,note_globale:4,note_cuisine:5,note_cadre:4,note_service:3,texte_avis:"Très bon.",photos:[],created_at:"2026-11-24",is_seed:false};
  let tree!:ReactTestRenderer;
  await act(async()=>{tree=create(<PlaceReviewRail placeId="02" reviews={[review]}/>);});
  expect(JSON.stringify(tree.toJSON())).toContain("Djidji");
  expect(JSON.stringify(tree.toJSON())).not.toContain("review.ratings_detail");
  const card=tree.root.findAll(n=>n.props.accessibilityLabel==="place.open_review · Un pseudo" && n.props.onPress)[0]!;
  act(()=>card.props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("review.ratings_detail");
  act(()=>tree.unmount());
});
