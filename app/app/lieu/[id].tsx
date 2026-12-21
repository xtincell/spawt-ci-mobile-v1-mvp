import { Redirect, useLocalSearchParams } from "expo-router";
export default function PublicPlaceLink() {
  const { id, dishId } = useLocalSearchParams<{ id: string; dishId?: string }>();
  return <Redirect href={{ pathname: "/place/[id]", params: { id, ...(typeof dishId === "string" && dishId ? { dishId } : {}) } }} />;
}
