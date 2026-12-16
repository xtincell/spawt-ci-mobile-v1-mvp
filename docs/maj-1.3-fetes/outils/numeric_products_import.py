#!/usr/bin/env python3
"""Numeric Products « On sort où ? » (tableur Sorties_Cote_Ivoire.xlsx) -> SPAWT.

Usage : python3 -I numeric_products_import.py <Sorties_Cote_Ivoire.xlsx> <dossier_sortie>

Produit, sans dépendance externe :
  - np_normalise.json : fiches, répertoire, parcours, calendrier, séparés en
    couche « publique » (faits : adresse, horaires, contacts, budget) et couche
    « sélection » (rubrique, coup de cœur, textes de Numeric Products).
  - np_research_records.sql : import idempotent dans public.research_records
    (migration 0075, lecture réservée à l'équipe). Rien n'est publié.
  - np_research_records.down.sql : retrait complet de l'import.

Les données de Numeric Products ne doivent jamais être versées dans le dépôt
public : elles vivent sur le Drive privé de SPAWT.
"""
import json, re, sys, zipfile, unicodedata, os
import xml.etree.ElementTree as ET

SOURCE_ID = "numeric_products_on_sort_ou_2026"
RELEVE = "2026-11"
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
# Début de chaque chapitre en page PDF (page imprimée + 1), d'après le sommaire.
CHAPITRES = [(13, "En amoureux", True), (47, "En famille", True), (73, "Entre amis", True),
             (103, "Les soirées", True), (126, "Manger", True), (165, "Plages et nature", True),
             (189, "Culture et découverte", True), (212, "Détente", True),
             (229, "Beauté, style et forme", False), (253, "Shopping et vie pratique", False),
             (294, "Sortir par commune", True), (309, "La Côte d'Ivoire ville par ville", False),
             (317, "Sorties clés en main", True), (326, "Infos utiles", False)]

def lire(path):
    z = zipfile.ZipFile(path)
    ss = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            ss.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
    noms = [s.get("name") for s in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NS)]
    feuilles = {}
    for i, nom in enumerate(noms, 1):
        sh = ET.fromstring(z.read(f"xl/worksheets/sheet{i}.xml"))
        liens = {}
        rels_path = f"xl/worksheets/_rels/sheet{i}.xml.rels"
        if rels_path in z.namelist():
            rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read(rels_path))}
            hl = sh.find("m:hyperlinks", NS)
            for h in (hl if hl is not None else []):
                liens[h.get("ref")] = rels.get(h.get("{%s}id" % R_NS))
        lignes = []
        for r in sh.iter("{%s}row" % NS["m"]):
            ligne = {}
            for c in r.findall("m:c", NS):
                ref = c.get("r"); col = re.match(r"[A-Z]+", ref).group()
                t = c.get("t"); v = c.find("m:v", NS); is_ = c.find("m:is", NS)
                if t == "s" and v is not None: val = ss[int(v.text)]
                elif t == "inlineStr" and is_ is not None: val = "".join(x.text or "" for x in is_.iter("{%s}t" % NS["m"]))
                else: val = v.text if v is not None else None
                ligne[col] = {"v": val, "lien": liens.get(ref)}
            lignes.append(ligne)
        feuilles[nom] = lignes
    return feuilles

def slug(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:80]

def table(lignes, entete=2):
    h = {k: (c["v"] or "").strip() for k, c in lignes[entete].items()}
    out = []
    for l in lignes[entete + 1:]:
        d = {}
        for k, c in l.items():
            if k in h and h[k]:
                d[h[k]] = (c["v"].strip() if isinstance(c["v"], str) else c["v"])
                if c["lien"]: d[h[k] + " (lien)"] = c["lien"]
        if any(v for v in d.values()): out.append(d)
    return out

def chapitre(page):
    try: p = int(page)
    except (TypeError, ValueError): return (None, None)
    cur = (None, None)
    for debut, nom, dedans in CHAPITRES:
        if p >= debut: cur = (nom, dedans)
    return cur

def puces(s):
    return [x.strip() for x in re.split(r"\s*•\s*", s or "") if x.strip()]

def main(xlsx, sortie):
    f = lire(xlsx)
    fiches = []
    for d in table(f["Fiches"]):
        chap, dedans = chapitre(d.get("Page PDF"))
        nom = d.get("Lieu ou activité")
        fiches.append({
            "id": f"fiche-{slug(nom)}-p{d.get('Page PDF')}",
            "nom": nom, "page_pdf": d.get("Page PDF"), "chapitre": chap, "perimetre_spawt": dedans,
            "publique": {
                "type": d.get("Type"), "gamme_prix": d.get("Gamme de prix"),
                "budget_detaille": d.get("Budget détaillé"), "adresse": d.get("Adresse"),
                "horaires": d.get("Horaires"), "contacts": puces(d.get("Contacts")),
                "acces": d.get("Accès"), "itineraire": d.get("Itinéraire (lien)"),
                "site": d.get("Photos ou site (lien)"), "releve": RELEVE},
            "selection": {
                "rubrique": d.get("Rubrique"), "coup_de_coeur": d.get("Coup de cœur") == "Oui",
                "public_et_themes": [x.strip() for x in (d.get("Public et thèmes") or "").split("·") if x.strip()],
                "a_gouter": puces(d.get("À goûter ou à faire")), "ambiance": d.get("Ambiance"),
                "bon_a_savoir": d.get("Bon à savoir"), "le_lieu_en_bref": d.get("Le lieu en bref"),
                "pourquoi_on_aime": puces(d.get("Pourquoi on aime"))}})
    repertoire = [{"id": f"rep-{slug(d.get('Lieu'))}-{slug(d.get('Zone'))}", **d} for d in table(f["Répertoire"])]
    parcours = table(f["Parcours"]); calendrier = table(f["Calendrier"])
    os.makedirs(sortie, exist_ok=True)
    json.dump({"source": SOURCE_ID, "releve": RELEVE, "fiches": fiches, "repertoire": repertoire,
               "parcours": parcours, "calendrier": calendrier},
              open(os.path.join(sortie, "np_normalise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    def q(x): return "NULL" if x is None else "'" + str(x).replace("'", "''") + "'"
    def j(x): return q(json.dumps(x, ensure_ascii=False)) + "::jsonb"
    rows = []
    for fi in fiches:
        rows.append((fi["id"], "np_fiche_publique", fi["publique"].get("site") or fi["publique"].get("itineraire"),
                     fi["nom"], {**fi["publique"], "chapitre": fi["chapitre"], "perimetre_spawt": fi["perimetre_spawt"], "page_pdf": fi["page_pdf"]}))
        rows.append((fi["id"], "np_selection", None, fi["nom"], {**fi["selection"], "chapitre": fi["chapitre"], "page_pdf": fi["page_pdf"]}))
    for r in repertoire:
        rows.append((r["id"], "np_repertoire", r.get("Plan (lien)"), r.get("Lieu"), {**r, "releve": RELEVE}))
    seen = set(); vals = []
    for nid, typ, url, nom, facts in rows:
        key = (typ, nid)
        if key in seen: continue
        seen.add(key)
        rid = f"{SOURCE_ID}:{typ}:{nid}"[:128]
        vals.append(f"({q(rid)},{q(SOURCE_ID)},{q(nid)},{q(typ)},{q(url)},NULL,NULL,{q(nom)},{j(facts)})")
    sql = ["-- Import Numeric Products -> public.research_records (staff seulement). Idempotent.",
           "-- Généré par docs/maj-1.3-fetes/outils/numeric_products_import.py. Rien n'est publié.",
           "BEGIN;",
           "INSERT INTO public.research_records (record_id, source_id, source_native_id, record_type, source_url, collected_at, published_at, place_name, facts) VALUES",
           ",\n".join(vals),
           "ON CONFLICT (source_id, record_type, source_native_id) DO UPDATE SET facts = EXCLUDED.facts, source_url = EXCLUDED.source_url, place_name = EXCLUDED.place_name, updated_at = now();",
           "COMMIT;"]
    open(os.path.join(sortie, "np_research_records.sql"), "w", encoding="utf-8").write("\n".join(sql) + "\n")
    open(os.path.join(sortie, "np_research_records.down.sql"), "w", encoding="utf-8").write(
        f"DELETE FROM public.research_records WHERE source_id = '{SOURCE_ID}' AND place_id IS NULL;\n")
    dedans = sum(1 for x in fiches if x["perimetre_spawt"])
    print(json.dumps({"fiches": len(fiches), "dans_perimetre": dedans, "coups_de_coeur": sum(x["selection"]["coup_de_coeur"] for x in fiches),
                      "repertoire": len(repertoire), "parcours": len(parcours), "calendrier": len(calendrier), "lignes_sql": len(vals)}, ensure_ascii=False))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
