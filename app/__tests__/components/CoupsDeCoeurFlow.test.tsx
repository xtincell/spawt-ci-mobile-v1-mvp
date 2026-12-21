// @ts-ignore React Test Renderer n'inclut pas de déclarations.
import R from "react-test-renderer";
import Screen from "../../app/coups-de-coeur";
const mockRemove=jest.fn(async(_id:string)=>({ok:true}));
const mockList=jest.fn();
jest.mock("../../src/lib/data-source",()=>({isSupabaseConfigured:true,listMyCoupsDeCoeur:()=>mockList(),removeCoupDeCoeur:(id:string)=>mockRemove(id)}));
jest.mock("react-native-safe-area-context",()=>({SafeAreaView:"View"}));
jest.mock("expo-router",()=>({useRouter:()=>({push:jest.fn(),back:jest.fn()})}));
jest.mock("react-i18next",()=>({useTranslation:()=>({t:(key:string)=>key})}));
jest.mock("../../src/lib/analytics",()=>({track:jest.fn()}));
it("distingue une erreur de lecture, autorise l'annulation et demande confirmation avant le retrait",async()=>{
 mockList.mockResolvedValueOnce(null).mockResolvedValueOnce([{place_id:"a",place_name:"A",is_current_month:true},{place_id:"b",place_name:"B",is_current_month:false}]).mockResolvedValue([]);
 let app!:ReturnType<typeof R.create>;
 await R.act(async()=>{app=R.create(<Screen/>);});
 expect(JSON.stringify(app.toJSON())).toContain("common.retry");
 const retry=app.root.findAll((n:{props:{onPress?:unknown;accessibilityRole?:string}})=>n.props.accessibilityRole==="button"&&!!n.props.onPress).at(-1);
 expect(retry).toBeDefined();
 await R.act(async()=>{retry!.props.onPress();});
 expect(app.root.findAllByProps({testID:"cdc-remove-b"})).toHaveLength(0);
 const press=(testID:string)=>R.act(async()=>{app.root.findByProps({testID}).props.onPress();});
 await press("cdc-remove-a");await press("cdc-cancel");expect(mockRemove).not.toHaveBeenCalled();
 await press("cdc-remove-a");expect(mockRemove).not.toHaveBeenCalled();
 await press("cdc-remove-a");expect(mockRemove).toHaveBeenCalledTimes(1);expect(mockRemove).toHaveBeenCalledWith("a");
 expect(JSON.stringify(app.toJSON())).toContain("cdc.mine_empty_title");
 R.act(()=>app.unmount());
});
