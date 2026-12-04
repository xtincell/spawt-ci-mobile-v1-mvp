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
    if native.dismiss_notification_prompt(tree): continue
    skip=next((n for n in nodes if native.match("app-opening-skip",n)),None)
    if skip is not None: native.touch(skip)
    if any(native.match("Accueil",n) or n.get("resource-id","").split("/")[-1].startswith("save-intent-") for n in nodes): break
    if poll in (10,30,60):
        print("Fixture startup markers",[n.get("resource-id","").split("/")[-1] for n in nodes if "qa-bootstrap" in n.get("resource-id","")],flush=True)
    time.sleep(1)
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
