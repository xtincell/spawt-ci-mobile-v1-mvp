"""Recette sur émulateur jetable déjà authentifié par la fixture, depuis l'accueil."""
import argparse
import json
import os
import re
import subprocess
import time
import uuid
import xml.etree.ElementTree as ET

def run(*args):
    return subprocess.check_output(args, text=True, timeout=30).strip()

def check(condition, message):
    if not condition:
        raise RuntimeError(message)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serial", required=True)
    parser.add_argument("--container", required=True)
    parser.add_argument("--person", required=True, type=uuid.UUID)
    parser.add_argument("--place", required=True, type=uuid.UUID)
    parser.add_argument("--apk-sha256",required=True,help="Empreinte du candidat de recette ou du build signé, conservée dans le résultat")
    args = parser.parse_args()
    check(re.fullmatch(r"[a-f0-9]{64}",args.apk_sha256), "Empreinte SHA-256 requise")
    check(re.fullmatch(r"emulator-[0-9]+", args.serial), "Émulateur local requis")
    check(re.fullmatch(r"spawt-pilot-[A-Za-z0-9_-]+-db", args.container), "Conteneur de recette requis")
    check(not any(os.getenv(k) for k in ("DOCKER_HOST","ADB_SERVER_SOCKET","ANDROID_ADB_SERVER_ADDRESS")), "Services locaux requis")
    socket = "unix:///var/run/docker.sock"
    def sql(query):
        return run("docker","-H",socket,"exec",args.container,"psql","-XAtq","-v","ON_ERROR_STOP=1",
                   "-U","postgres","-d","pilot_http","-c",query)
    def adb(*cmd):
        return run("adb","-H","127.0.0.1","-s",args.serial,*cmd)
    def guard():
        check(adb("shell","getprop","ro.kernel.qemu")=="1", "Émulateur attendu")
        for family in ("-4","-6"):
            routes=adb("shell","ip",family,"route","show","table","all")
            check(not re.search(r"^default\b", routes,re.M), "Route Internet présente : essai arrêté")
        forwards=adb("reverse","--list").splitlines()
        check(all(re.fullmatch(r"\S+ tcp:(54321|8081) tcp:\1",line) for line in forwards), "Redirection non locale à la fixture")
        check(any("tcp:54321 tcp:54321" in line for line in forwards), "Passerelle de recette absente")
    guard()
    check(re.search(r"versionCode=60\b",adb("shell","dumpsys","package","com.upgraders.spawt")), "Build 60 requis")
    paths=adb("shell","pm","path","com.upgraders.spawt").splitlines()
    check(len(paths)==1 and paths[0].startswith("package:/data/app/") and paths[0].endswith("/base.apk"),"APK autonome requis")
    installed_sha=adb("shell","sha256sum",paths[0].removeprefix("package:")).split()[0]
    check(installed_sha==args.apk_sha256,"Empreinte de l’APK installé différente du candidat")
    check(sql("SELECT current_database()='pilot_http' AND to_regrole('pilot_rest_smoke') IS NOT NULL")=="t","Base de recette attendue")
    check(sql(f"SELECT EXISTS(SELECT FROM pilot_private.people WHERE person='{args.person}' AND population='externe')")=="t",
          "Personne synthétique externe requise")
    start=sql("SELECT clock_timestamp()::text")
    admin=uuid.uuid4()
    def snapshot():
        query=f"""BEGIN;
INSERT INTO auth.users(id) VALUES ('{admin}');
INSERT INTO public.spawt_staff(id,email,display_name,role,is_active)
VALUES ('{admin}','probe-{admin}@example.invalid','Recette','admin',true);
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='{admin}';
SELECT jsonb_build_object('active',r->'active','rule',r->'activation_rule') FROM public.admin_pilot_funnel('{start}',clock_timestamp()) r;
RESET ROLE;
SELECT jsonb_build_object('saved',(SELECT count(*) FROM public.saved_places WHERE spawter_id='{args.person}' AND place_id='{args.place}'),
 'views',(SELECT count(*) FROM pilot_private.actions WHERE person='{args.person}' AND kind='place_viewed' AND applied AND action_at>='{start}'),
 'adds',(SELECT count(*) FROM pilot_private.favorite_receipts WHERE person='{args.person}' AND place_id='{args.place}' AND confirmed_at>='{start}'));
ROLLBACK;"""
        report, detail=map(json.loads,sql(query).splitlines())
        check(report["rule"]=="confirmed_place_favorite_v2","Règle d’activation du panneau inattendue")
        return dict(active=report["active"],**detail)
    def tap_card():
        guard()
        adb("shell","uiautomator","dump","/sdcard/pilot-favorite-ui.xml")
        surface=ET.fromstring(adb("exec-out","cat","/sdcard/pilot-favorite-ui.xml"))
        names=sql(f"SELECT name FROM public.places WHERE id='{args.place}'")
        captions={f"Ajouter {names} à mes favoris",f"Retirer {names} de mes favoris"}
        targets=[n for n in surface.iter("node") if n.get("package")=="com.upgraders.spawt" and (n.get("resource-id","").split("/")[-1]=="save-intent-"+str(args.place) or n.get("content-desc","").strip() in captions) and n.get("enabled")=="true"]
        check(len(targets)==1, "Bouton favori du lieu attendu sur l’accueil")
        x,y,r,b=map(int,re.findall(r"-?\d+",targets[0].attrib["bounds"]))
        adb("shell","input","tap",str((x+r)//2),str((y+b)//2))
    def wait_for(active,saved,minimum):
        for _ in range(35):
            result=snapshot()
            check(result["views"]==0,"Une fiche a été ouverte")
            if result["active"]==active and result["saved"]==saved and result["adds"]>=minimum:
                return result
            time.sleep(1)
        raise RuntimeError("Écart dans le panneau de test : "+json.dumps(result))
    before=snapshot()
    check(before==dict(active=0,saved=0,views=0,adds=0), "Fixture neuve et fenêtre vide requises")
    tap_card()
    first=wait_for(1,1,1)
    tap_card()
    removed=wait_for(1,0,1)
    tap_card()
    repeated=wait_for(1,1,first["adds"]+1)
    print(json.dumps(dict(apk_sha256=installed_sha,activation_rule="confirmed_place_favorite_v2",before=before,first=first,removed=removed,repeated=repeated),ensure_ascii=False))
if __name__=="__main__":
    main()
