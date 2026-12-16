export interface SharedItem { place_id: string; place_name: string; neighborhood?: string; photo_url?: string | null; menu_item_id?: string | null; dish_name?: string | null; price_xof?: number | null; observed_on?: string | null;
 event_id?: string | null; event_title?: string | null; event_starts_at?: string | null;
 event_selected_on?: string | null; event_status?: string | null; event_adult_xof?: number | null; event_date_changed?: boolean | null;
}
export interface SharedPage { title: string; description: string; canonical: string; appLink: string; items: SharedItem[]; }
export const escapeHtml = (value: unknown): string => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const httpsImage = (s?: string | null): string | null => { try { const u = new URL(s ?? ""); return u.protocol === "https:" ? u.href : null; } catch { return null; } };
const dateOnly = new Intl.DateTimeFormat("fr-CI", { timeZone: "Africa/Abidjan", weekday: "long", day: "numeric", month: "long" });
const dateTime = new Intl.DateTimeFormat("fr-CI", {
 timeZone: "Africa/Abidjan", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
});
const eventStatuses = new Map([
 ["confirmed", "Confirmé"], ["tentative", "À confirmer"], ["cancelled", "Annulé"], ["sold_out", "Complet"],
]);

function eventDetails(item: SharedItem): string {
 const start = Date.parse(item.event_starts_at ?? "");
 const startDate = Number.isFinite(start) ? new Date(start) : null;
 const selectedOn = item.event_selected_on ?? "";
 const selected = /^\d{4}-\d{2}-\d{2}$/.test(selectedOn) ? Date.parse(selectedOn) : NaN;
 const displayDay = Number.isFinite(selected)
   && (item.event_date_changed || !startDate || startDate.toISOString().slice(0, 10) !== selectedOn)
   ? dateOnly.format(selected)
   : startDate ? dateTime.format(startDate) : "";
 const status = eventStatuses.get(item.event_status ?? "");
 const meta = [displayDay, status].filter(Boolean).join(" · ");
 const price = item.event_adult_xof == null ? "Prix à confirmer" : item.event_adult_xof === 0
  ? "Gratuit" : item.event_adult_xof.toLocaleString("fr-CI") + " F CFA";
 return (meta ? '<p class="meta">' + escapeHtml(meta) + '</p>' : '') + '<p>' + escapeHtml(price) + '</p>'
  + (item.event_date_changed ? '<p class="meta">Date ou horaire modifié. Vérifie la fiche dans SPAWT.</p>' : '');
}

export function renderShare(page: SharedPage): string {
 const e = escapeHtml; const image = httpsImage(page.items[0]?.photo_url);
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${e(page.title)} — SPAWT</title><meta name="description" content="${e(page.description)}"><meta property="og:type" content="website"><meta property="og:title" content="${e(page.title)}"><meta property="og:description" content="${e(page.description)}"><meta property="og:url" content="${e(page.canonical)}">${image ? `<meta property="og:image" content="${e(image)}">` : ""}<link rel="canonical" href="${e(page.canonical)}"><style>
@font-face{font-family:Gotham;src:url('/fonts/Gotham-Book.woff2')}@font-face{font-family:Klinsman;src:url('/fonts/Klinsman-Bold.woff2');font-weight:700}*{box-sizing:border-box}body{margin:0;background:#FAFAF8;color:#0A0A0A;font:16px/1.6 Gotham,Arial,sans-serif}main,header,footer{max-width:760px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;align-items:center}a{color:#2D6B4F}h1,h2,.brand{font-family:Klinsman,Arial,sans-serif;line-height:1.1}h1{font-size:clamp(32px,7vw,58px);margin:20px 0 12px}h2{font-size:27px;margin:12px 0 4px}.brand{font-size:30px;color:inherit;text-decoration:none}.intro{font-size:19px}.actions{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.button{display:inline-block;padding:13px 20px;border:1px solid #0A0A0A;border-radius:8px;text-decoration:none;color:#0A0A0A}.primary{background:#0A0A0A;color:#FAFAF8}article{padding:24px 0;border-top:1px solid #d9d7d0}article img{width:100%;max-height:360px;object-fit:cover;border-radius:14px}p{margin:8px 0}.meta{color:#555;font-size:14px}footer{border-top:1px solid #d9d7d0}
</style></head><body><header><a class="brand" href="/">SPAWT</a><a href="/carte">Explorer les lieux</a></header><main><p>LES ENVIES SE PARTAGENT</p><h1>${e(page.title)}</h1><p class="intro">${e(page.description)}</p><div class="actions"><a class="button primary" href="${e(page.appLink)}">Ouvrir dans SPAWT</a><a class="button" href="/#telecharger">Découvrir l’app</a></div>${page.items.length ? page.items.map(item => {
 const photo = httpsImage(item.photo_url);
 const title = item.event_title ?? item.dish_name ?? item.place_name;
 return `<article>${photo ? `<img src="${e(photo)}" alt="${e(title)}" loading="lazy" referrerpolicy="no-referrer">` : ""}<h2>${e(title)}</h2><p>${e((item.dish_name || item.event_id) ? item.place_name + (item.neighborhood ? " · " : "") : "")}${e(item.neighborhood)}</p>${item.event_id ? eventDetails(item) : item.menu_item_id ? `<p>${item.price_xof == null ? "Prix à confirmer" : e(item.price_xof.toLocaleString("fr-FR")) + " F CFA"}</p><p class="meta">Menu relevé le ${e(item.observed_on)}</p>` : ""}<a href="/lieu/${e(item.place_id)}">Voir ce lieu</a></article>`;
 }).join("") : "<p>Aucune adresse publiée dans cette sélection pour le moment.</p>"}</main><footer><p>Garde ce qui te tente, choisis avec ta bande et retrouve tes envies dans SPAWT.</p><a href="/statut">Vérifier les contenus et la version disponible</a></footer></body></html>`;
}
