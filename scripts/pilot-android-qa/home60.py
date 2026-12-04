"""Drive only the emulator with disabled network and a local synthetic account."""
import hashlib
import os
import pathlib
import re
import subprocess
import time
import uuid

import native

account = native.FIXTURES[0]
person = str(uuid.UUID(account["id"]))
db = os.environ["PILOT_DB_CONTAINER"]
if not re.fullmatch(r"spawt-pilot-[A-Za-z0-9_-]+-db", db):
    raise RuntimeError("Local fixture required")
# Seeded identities are internal by default. This transaction affects only the disposable fixture.
sql = f"""BEGIN;
DELETE FROM public.internal_phone_allowlist WHERE phone_e164=(SELECT phone_e164 FROM public.spawters WHERE id='{person}');
UPDATE public.spawters SET is_internal=false,is_demo=false,is_seed=false WHERE id='{person}';
COMMIT;"""
subprocess.run(["docker","exec","-i",db,"psql","-Xq","-v","ON_ERROR_STOP=1","-U","postgres","-d","pilot_http"],input=sql,text=True,check=True)
for af in ("-4","-6"):
    assert not re.search(r"^default\b",native.adb("shell","ip",af,"route","show","table","all"),re.M)
native.adb("shell","am","start","-W","-n",native.PACKAGE+"/.MainActivity")
native.login(account)
native.find("Accueil")
place = None
for attempt in range(15):
    nodes=native.tree().iter("node")
    for node in nodes:
        marker=node.get("resource-id","").split("/")[-1]
        if marker.startswith("save-intent-") and node.get("enabled")=="true":
            place=str(uuid.UUID(marker.removeprefix("save-intent-")))
            break
    if place: break
    native.adb("shell","input","swipe","520","1610","520","930","380")
    time.sleep(.8)
if not place: raise RuntimeError("Home favorite button not visible")
with open(os.environ["PILOT_DEBUG_APK"],"rb") as f:
    digest=hashlib.file_digest(f,"sha256").hexdigest()
subprocess.run(["python3",str(pathlib.Path(__file__).with_name("favori_accueil.py")),"--serial","emulator-5554","--person",person,"--place",place,"--container",db,"--apk-sha256",digest],check=True)
