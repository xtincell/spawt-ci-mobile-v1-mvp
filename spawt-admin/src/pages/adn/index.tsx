import { useCallback, useEffect, useState } from "react";
import { supabaseClient as db } from "../../utility/supabaseClient";
import {
  ANSWER_VALUES, POSTURE_QUESTIONS, answerLabel, budgetTier, emptyAnswers, needsQualification, prefill, toAxes,
  type AdnAxis, type Answers, type PlaceToQualify,
} from "./logic";

// ADN en série : donner un ADN éditorial aux lieux qui n'en ont pas, un lieu à la fois, environ 30 s
// chacun (phase 4 du plan « modèle v2 » validé par Alexandre le 07/12/2026). Enregistrement par
// `set_place_editorial_adn` : réservé à l'équipe, refuse d'écraser une modification concurrente,
// trace l'historique éditorial et recalcule l'ADN du lieu.

const AXES: readonly AdnAxis[] = POSTURE_QUESTIONS.map((q) => q.axis);
const SELECT = "id,name,neighborhood,cuisine,price_tier,avg_ticket_xof,cover_photo_url,place_adn(updated_at,"
  + AXES.map((a) => "base_" + a).join(",") + ")";

type Row = Omit<PlaceToQualify, "adn_updated_at" | "base"> & { place_adn: Record<string, unknown> | Record<string, unknown>[] | null };

function toPlace(row: Row): PlaceToQualify | null {
  const adn = Array.isArray(row.place_adn) ? row.place_adn[0] : row.place_adn;
  if (!adn || typeof adn.updated_at !== "string") return null;
  const base = {} as Record<AdnAxis, number>;
  for (const axis of AXES) base[axis] = Number(adn["base_" + axis] ?? 0) || 0;
  return {
    id: row.id, name: row.name, neighborhood: row.neighborhood, cuisine: row.cuisine, price_tier: row.price_tier,
    avg_ticket_xof: row.avg_ticket_xof, cover_photo_url: row.cover_photo_url, adn_updated_at: adn.updated_at, base,
  };
}

const MESSAGES: Record<string, string> = {
  adn_revision_conflict: "Ce lieu vient d’être modifié ailleurs. Actualisez la liste avant de reprendre.",
  staff_required: "Cet enregistrement est réservé à l’équipe SPAWT.",
};

export function AdnEnSeriePage() {
  const [queue, setQueue] = useState<PlaceToQualify[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [done, setDone] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  const show = useCallback((list: PlaceToQualify[], at: number) => {
    setQueue(list);
    setIndex(at);
    const next = list[at];
    setAnswers(next ? prefill(next) : emptyAnswers());
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed("");
    const result = await db.from("places").select(SELECT).eq("is_published", true).eq("city_code", "abidjan").order("name").limit(1000);
    setLoading(false);
    if (result.error) { setFailed("Les lieux n’ont pas pu être chargés. Vérifier la connexion."); return; }
    const list = ((result.data ?? []) as unknown as Row[]).map(toPlace).filter((p): p is PlaceToQualify => p !== null && needsQualification(p));
    show(list, 0);
  }, [show]);

  useEffect(() => { void load(); }, [load]);

  const current = queue[index];

  async function save() {
    if (!current || busy) return;
    setBusy(true);
    setFailed("");
    const { error } = await db.rpc("set_place_editorial_adn", {
      p_place_id: current.id, p_axes: toAxes(answers), p_expected_updated_at: current.adn_updated_at,
    });
    setBusy(false);
    if (error) {
      const code = Object.keys(MESSAGES).find((key) => error.message?.includes(key));
      setFailed(code ? MESSAGES[code]! : `Rien n’a été enregistré : ${error.message}`);
      return;
    }
    setDone((n) => n + 1);
    const rest = queue.filter((p) => p.id !== current.id);
    show(rest, Math.min(index, Math.max(0, rest.length - 1)));
  }

  function skip() {
    if (!current) return;
    show(queue, index + 1 < queue.length ? index + 1 : 0);
  }

  const tier = current ? budgetTier(current) : null;
  return (
    <main className="editorial-workspace adn-serie">
      <h1>ADN en série</h1>
      <p>Donne à chaque lieu sa posture en cinq réponses. Les réponses déjà connues (cuisine, panier moyen) sont pré-cochées ; « Je ne sais pas » laisse l’axe aux faits et aux avis.</p>
      <p aria-live="polite" className="adn-serie__compteur">
        {loading ? "Chargement des lieux…" : `${queue.length} lieu${queue.length > 1 ? "x" : ""} sans ADN${done ? ` · ${done} enregistré${done > 1 ? "s" : ""} pendant cette séance` : ""}`}
      </p>
      {failed ? <p role="alert">{failed}</p> : null}
      {!loading && !current ? <p>Tous les lieux publiés d’Abidjan ont un ADN éditorial.</p> : null}
      {current ? (
        <article className="panel adn-serie__lieu" aria-labelledby="adn-serie-nom">
          <header className="adn-serie__entete">
            {current.cover_photo_url ? <img src={current.cover_photo_url} alt="" width={96} height={96} /> : null}
            <div>
              <h2 id="adn-serie-nom">{current.name}</h2>
              <p>{[current.neighborhood, (current.cuisine ?? []).join(", ")].filter(Boolean).join(" · ") || "Quartier et cuisine à compléter dans la fiche"}</p>
              {tier ? <p>Panier connu : niveau {tier} sur 4</p> : null}
            </div>
          </header>
          {POSTURE_QUESTIONS.map((q) => (
            <fieldset key={q.axis}>
              <legend>{q.question}</legend>
              <div role="radiogroup" aria-label={q.question} className="adn-serie__choix">
                {ANSWER_VALUES.map((value) => (
                  <button key={value} type="button" role="radio" aria-checked={answers[q.axis] === value}
                    className={answers[q.axis] === value ? "is-choisi" : undefined}
                    onClick={() => setAnswers((a) => ({ ...a, [q.axis]: value }))}>
                    {answerLabel(q, value)}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="adn-serie__actions">
            <button type="button" className="btn-primary" disabled={busy} onClick={() => void save()}>Enregistrer et suivant</button>
            <button type="button" disabled={busy || queue.length < 2} onClick={skip}>Passer</button>
            <button type="button" disabled={busy} onClick={() => void load()}>Actualiser</button>
          </div>
        </article>
      ) : null}
    </main>
  );
}
