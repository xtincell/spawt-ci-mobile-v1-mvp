// Disposable CI entry page; copied only into the emulator runner's Metro tree.
import React, { useEffect, useState } from "react";
import { LogBox, Text } from "react-native";
import { useRouter } from "expo-router";
import { backendUrl, backendAnonKey } from "../src/lib/backend-identity";
import { supabase } from "../src/lib/supabase";
import { useSpawterStore } from "../src/store/spawter-store";
import fixture from "../qa-fixture.json";

LogBox.ignoreAllLogs(true);
const loopback = "http://127.0.0.1:54321";
let prepare: Promise<void> | null = null;

async function prepareFixture(setStage: (stage: string) => void) {
  if (backendUrl.valeur !== loopback || backendAnonKey.valeur !== "sb_publishable_spawt_abidjan_local_recette") throw Error("target");
  const headers = { "Content-Type": "application/json", apikey: backendAnonKey.valeur, Authorization: "Bearer "+backendAnonKey.valeur };
  const post = async (path: string, body: object) => {
    const response = await fetch(loopback+"/functions/v1/"+path, {method:"POST", headers, body:JSON.stringify(body)});
    if (!response.ok) throw Error(path);
    return response.json();
  };
  setStage("otp");
  await post("otp-send", {phone_e164:fixture.phone});
  const issued = await post("otp-verify", {phone_e164:fixture.phone,otp_code:"123456"});
  if (issued.user_id !== fixture.id) throw Error("fixture");
  setStage("session");
  const result=await supabase.auth.setSession({access_token:issued.access_token,refresh_token:issued.refresh_token});
  if(result.error || result.data.user?.id !== fixture.id) throw Error("session");
  setStage("restore");
  const recovered=await useSpawterStore.getState().recoverAuthenticatedAccount(fixture.id,new AbortController().signal);
  if(recovered!=="restored") throw Error("restore");
}

export default function FixtureEntry() {
  const router=useRouter();
  const [stage,setStage]=useState("starting");
  useEffect(()=>{
    let mounted=true;
    prepare ??= prepareFixture(setStage);
    prepare.then(()=>{if(mounted) router.replace("/(tabs)");})
      .catch(error=>{if(mounted) setStage("failed-"+(/^(target|fixture|session|restore|otp-send|otp-verify|ACCOUNT_[A-Z_]+)$/.test(error?.message)?error.message:"request"));});
    return ()=>{mounted=false;};
  },[router]);
  return <Text testID={"qa-bootstrap-"+stage}>{"QA "+stage}</Text>;
}
