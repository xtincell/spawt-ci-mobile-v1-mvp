import TestRenderer,{act} from "react-test-renderer";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { ReservationSheet } from "../../src/components/place/ReservationSheet";

jest.mock("react-i18next",()=>({useTranslation:()=>({t:(key:string)=>key})}));
jest.mock("@react-native-community/datetimepicker",()=>"DatePicker");
jest.mock("../../src/components/brand/CatMark",()=>({CatMark:() => null}));
let tree:TestRenderer.ReactTestRenderer;
const confirm=jest.fn();
const press=(id:string)=>tree.root.findAllByProps({testID:id}).find(n=>n.props.onPress)!.props.onPress();
beforeEach(async()=>{
  confirm.mockClear();
  await act(async()=>{
    tree=TestRenderer.create(<ThemeProvider><ReservationSheet visible placeName="Maison" onConfirm={confirm} onClose={()=>{}}/></ThemeProvider>);
  });
});
afterEach(async()=>{await act(async()=>tree.unmount());});
it("can leave the time open without claiming availability",async()=>{
  await act(async()=>{press("resa-confirm");});
  expect(confirm).toHaveBeenCalledWith(2,null);
});
it("retains the group when changing days and guards a double tap",async()=>{
  act(()=>press("resa-count-5"));
  act(()=>press("resa-date-1"));
  act(()=>press("resa-hour-13.5"));
  act(()=>press("resa-date-2"));
  await act(async()=>{press("resa-confirm");press("resa-confirm");});
  expect(confirm).toHaveBeenCalledTimes(1);
  const expected=new Date();
  expected.setDate(expected.getDate()+2);
  expected.setHours(13,30,0,0);
  expect(confirm).toHaveBeenCalledWith(5,expected.toISOString());
});
