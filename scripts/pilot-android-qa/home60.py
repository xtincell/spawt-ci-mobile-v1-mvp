"""Drive only the emulator with disabled network and a local synthetic account."""
import json
import hashlib
import os
import pathlib
import re
import subprocess
import time
import uuid

import native

def dismiss_notification(surface):
    """Decline only the Android notification permission; do not save a screenshot."""
    controls=[n for n in surface.iter("node") if n.get("package","").endswith(".permissioncontroller")]
    is_notification=any("notification" in n.get("text","").casefold() for n in controls)
    deny=next((n for n in controls if n.get("resource-id","").endswith("/permission_deny_button")),None)
    if is_notification and deny is not None:
        native.touch(deny)
        time.sleep(1)
        return True
    return False

account = native.FIXTURES[0]
person = str(uuid.UUID(account["id"]))
db = os.environ["PILOT_DB_CONTAINER"]
if not re.fullmatch(r"spawt-pilot-[A-Za-z0-9_-]+-db", db):
    raise RuntimeError("Local fixture required")
for af in ("-4","-6"):
    assert not re.search(r"^default\b",native.adb("shell","ip",af,"route","show","table","all"),re.M)
native.adb("shell","am","start","-W","-n",native.PACKAGE+"/.MainActivity")
# The throwaway entry authenticates a returning synthetic account on the loopback gateway.
# Only the splash entry is replaced. Every home card and favorite handler is the build-60 source.
for poll in range(100):
    try:
        tree=native.tree()
    except (native.ET.ParseError, subprocess.SubprocessError):
        time.sleep(1); continue
    nodes=list(tree.iter("node"))
    for node in nodes:
        resource=node.get("resource-id","").split("/")[-1]
        if resource.startswith("qa-bootstrap-failed"): raise RuntimeError(resource)
    if dismiss_notification(tree): continue
    skip=next((n for n in nodes if native.match("app-opening-skip",n)),None)
    if skip is not None: native.touch(skip)
    if any(native.match("Accueil",n) or n.get("resource-id","").split("/")[-1].startswith("save-intent-") for n in nodes): break
    if poll in (10,30,60):
        print("Fixture startup markers",[n.get("resource-id","").split("/")[-1] for n in nodes if "qa-bootstrap" in n.get("resource-id","")],flush=True)
    time.sleep(1)
# Use the Android resource id or the exact accessibility label on the real bookmark.
# Derive names from known local fixtures only; prints contain no identity, location, or screenshot.
rows=json.loads(pathlib.Path(__file__).with_name("lieux-abidjan-publics.json").read_text())
single=json.loads(pathlib.Path(__file__).with_name("in-concept-store.json").read_text())
rows.append(single)
labels={f"Ajouter {row['name']} à mes favoris":row["id"] for row in rows}
place=None
seen=set()
for attempt in range(72):
    try:
        surface=native.tree()
    except (native.ET.ParseError,subprocess.SubprocessError):
        continue
    nodes=list(surface.iter("node"))
    if dismiss_notification(surface): continue
    skip=next((n for n in nodes if native.match("app-opening-skip",n)),None)
    if skip is not None:
        native.touch(skip)
        continue
    for n in nodes:
        rid=n.get("resource-id","").split("/")[-1]
        if rid.startswith(("qa-bootstrap","home-panel","home-scroll","home-card","home-personalized","home-feed","data-load","splash","app-opening")):
            seen.add(re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27,}","PLACE",rid))
        text=n.get("content-desc","").strip()
        if n.get("enabled")!="true": continue
        if rid.startswith("save-intent-"):
            place=str(uuid.UUID(rid.removeprefix("save-intent-")))
        elif text in labels:
            place=str(uuid.UUID(labels[text]))
        if place: break
    if place: break
    if attempt%8==0: print("Anonymous visible QA markers",sorted(seen),flush=True)
    if attempt<8: time.sleep(2); continue
    direction=(attempt//16)%2
    if direction: native.adb("shell","input","swipe","460","1060","460","1530","380")
    else: native.adb("shell","input","swipe","460","1530","460","1060","380")
    time.sleep(.5)
if not place: raise RuntimeError("Home bookmark not exposed; UI markers "+str(sorted(seen)))
with open(os.environ["PILOT_DEBUG_APK"],"rb") as f:
    digest=hashlib.file_digest(f,"sha256").hexdigest()
subprocess.run(["python3",str(pathlib.Path(__file__).with_name("favori_accueil.py")),"--serial","emulator-5554","--person",person,"--place",place,"--container",db,"--apk-sha256",digest],check=True)
