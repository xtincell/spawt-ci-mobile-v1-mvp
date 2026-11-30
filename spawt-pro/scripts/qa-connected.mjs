import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const base = process.env.SPAWT_PRO_URL || "https://pro.spawt.online";
const output = path.resolve(
  process.env.SPAWT_PRO_QA_DIR || "../output/spawt-pro-online-2026-11-04",
);
await fs.mkdir(output, { recursive: true });
process.stdout.write("Connexion de recette (entrée masquée) : ");
const credentials = JSON.parse(
  await new Promise((resolve) => {
    let text = "";
    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("data", (chunk) => {
      text += chunk.toString();
      if (text.includes("\n") || text.includes("\r")) {
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdin.pause();
        resolve(text.trim());
      }
    });
  }),
);
process.stdout.write("\n");
const browser = await chromium.launch({
  headless: true,
  channel: process.env.SPAWT_PRO_BROWSER || "chrome",
});
const context = await browser.newContext({
  viewport: { width: 1512, height: 1100 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
const checks = [],
  errors = [],
  badAssets = [];
let access, workspace;
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.url().startsWith(base) && r.status() >= 400)
    badAssets.push({ status: r.status(), url: r.url() });
});
const check = (label, value) => {
  assert.ok(value, label);
  checks.push(label);
};
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: path.join(output, name + ".png"),
    fullPage: true,
  });
};
const env = Object.fromEntries(
  (await fs.readFile(".env.production.local", "utf8"))
    .trim()
    .split("\n")
    .map((l) => l.split(/=(.*)/s).slice(0, 2)),
);
const request = async (resource, options = {}) => {
  const r = await fetch(env.VITE_SUPABASE_URL + "/rest/v1/" + resource, {
    ...options,
    headers: {
      apikey: env.VITE_SUPABASE_ANON_KEY,
      Authorization: "Bearer " + access,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  return { status: r.status, body: await r.json() };
};
const saved = () =>
  page
    .getByText("Enregistré sur les serveurs SPAWT", { exact: true })
    .waitFor();
const saveChange = async (button) => {
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/rest/v1/rpc/save_pro_workspace") &&
      r.request().method() === "POST",
  );
  await button.click();
  assert.equal((await response).status(), 200, "The save RPC succeeds");
  await saved();
};
const marker = "Recette " + Date.now();
try {
  await page.goto(base + "/#feedback");
  await page
    .getByRole("heading", { name: "Heureux de te retrouver." })
    .waitFor();
  await shot("00-connexion");
  await page
    .getByRole("textbox", { name: "Adresse email" })
    .fill(credentials.email);
  await page
    .getByLabel("Mot de passe", { exact: true })
    .fill(credentials.password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await page
    .getByRole("heading", { name: "Retour des spawters", exact: true })
    .waitFor();
  check("Login with existing SPAWT account succeeds", true);
  access = await page.evaluate(
    () => JSON.parse(localStorage.getItem("spawt-pro-auth")).access_token,
  );
  workspace = (await request("pro_workspaces?select=id,data,version")).body[0];
  check(
    "The private Le Jardin workspace is loaded from the API",
    workspace.data.place.name === "Le Jardin",
  );
  check(
    "Synthesis is the first tab",
    (await page
      .getByRole("tab", { name: "Synthèse des retours" })
      .getAttribute("aria-selected")) === "true",
  );
  check(
    "Five experience verbatims, no leaderboard",
    (await page.locator(".verbatim-card").count()) === 5 &&
      (await page.locator(".person-card").count()) === 0,
  );
  await shot("01-synthese");
  await page
    .getByRole("button", { name: "Voir les spawters pertinents", exact: true })
    .click();
  await page.locator(".person-card").first().waitFor();
  check(
    "Synthesis button opens the relevant people tab",
    (await page.locator(".person-card").count()) === 5,
  );
  check(
    "Status, specialties and badges are directly visible",
    (await page.locator(".people-grid").innerText()).includes("Djidji") &&
      (await page.locator(".people-grid").innerText()).includes("Guide") &&
      (await page.locator(".people-grid").innerText()).includes(
        "Cuisine ivoirienne",
      ),
  );
  check(
    "A critical reviewer stays relevant",
    (await page.locator(".person-card").filter({ hasText: "Awa" }).count()) ===
      1,
  );
  await page
    .locator(".person-card")
    .filter({ hasText: "Sara" })
    .locator(".name-button")
    .hover();
  check(
    "Hover reveals reputation",
    await page
      .locator(".person-card")
      .filter({ hasText: "Sara" })
      .locator(".peek-bubble")
      .isVisible(),
  );
  await shot("02-profils-pertinents");
  await page
    .locator(".person-card")
    .filter({ hasText: "Sara" })
    .getByRole("button", { name: "Ouvrir le Palais et ses retours" })
    .click();
  await page.getByRole("dialog").waitFor();
  await shot("03-palais-et-expertise");
  await page
    .getByLabel("Ta réponse à Sara")
    .fill(marker + " Merci pour ce retour.");
  await saveChange(page
    .getByRole("button", {
      name: /Enregistrer ma réponse|Mettre à jour ma réponse/,
    }));
  await page
    .getByRole("button", { name: "Préparer une amélioration", exact: true })
    .click();
  await page.getByLabel("L’amélioration à préparer").fill(marker);
  await saveChange(page.getByRole("button", { name: "Enregistrer l’action" }));
  check(
    "Review-to-action flow persists remotely",
    (await request("pro_workspaces?select=data")).body[0].data.actions.some(
      (a) => a.title === marker,
    ),
  );
  await page.reload();
  await page
    .getByRole("heading", { name: "Améliorer l’expérience", exact: true })
    .waitFor();
  await page.getByRole("heading", { name: marker, exact: true }).waitFor();
  check("Remote action survives a full page reload", true);
  await shot("04-plan-amelioration");
  await page.getByRole("button", { name: "Ma fiche", exact: true }).click();
  await page.getByRole("heading", { name: "Ma fiche", exact: true }).waitFor();
  try {
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".place-layout img").length === 7 &&
        [...document.querySelectorAll(".place-layout img")].every(
          (img) => img.complete && img.naturalWidth > 0,
        ),
      undefined,
      { timeout: 60000 },
    );
  } catch (error) {
    console.error("Image loading diagnostics", await page.locator(".place-layout img").evaluateAll(
      images => images.map(img => ({ src: img.getAttribute("src"), complete: img.complete, width: img.naturalWidth })),
    ));
    throw error;
  }
  check("All seven generated venue, food and service photos load", true);
  await shot("05-le-jardin");
  await page.getByRole("button", { name: "Ajouter un plat" }).click();
  await page.getByLabel("Nom du plat").fill(marker);
  await page.getByLabel("Prix en FCFA").fill("7500");
  await saveChange(page.getByRole("button", { name: "Enregistrer le plat" }));
  check(
    "Menu creation persists remotely",
    (await request("pro_workspaces?select=data")).body[0].data.menu.some(
      (m) => m.name === marker,
    ),
  );
  await page
    .getByRole("button", { name: "Programmes & promos", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Créer une expérience", exact: true })
    .click();
  await page.getByLabel("Nom de l’expérience").fill(marker);
  await page
    .getByLabel("La promesse de ce moment")
    .fill("Expérience de recette, à retirer après vérification.");
  await page.getByLabel("Statut dans la démo").selectOption("Publié");
  await saveChange(page.getByRole("button", { name: "Publier dans la démo" }));
  check(
    "Program creation persists remotely",
    (await request("pro_workspaces?select=data")).body[0].data.programs.some(
      (p) => p.title === marker,
    ),
  );
  await shot("06-programmes");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/#feedback");
  await page
    .getByRole("heading", { name: "Retour des spawters", exact: true })
    .waitFor();
  await shot("07-synthese-mobile");
  check(
    "Synthesis fits a mobile viewport",
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByRole("tab", { name: /Spawters pertinents/ }).click();
  await shot("08-profils-mobile");
  check(
    "Profile view fits a mobile viewport",
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const anon = await fetch(
    env.VITE_SUPABASE_URL + "/rest/v1/pro_workspaces?select=id",
    { headers: { apikey: env.VITE_SUPABASE_ANON_KEY } },
  );
  check(
    "Anonymous requests cannot read workspaces",
    [401, 403].includes(anon.status),
  );
  const state = (await request("pro_workspaces?select=id,data,version"))
    .body[0];
  const conflict = await request("rpc/save_pro_workspace", {
    method: "POST",
    body: JSON.stringify({
      p_id: state.id,
      p_version: state.version - 1,
      p_data: state.data,
    }),
  });
  check(
    "Stale saves are rejected",
    conflict.status === 409 || conflict.body.code === "PT409",
  );
  check("No runtime errors", errors.length === 0);
  check("No missing deployed assets", badAssets.length === 0);
  await fs.writeFile(
    path.join(output, "receipt.json"),
    JSON.stringify(
      {
        status: "pass",
        base,
        checks,
        errors,
        badAssets,
        date: new Date().toISOString(),
        boundary:
          "Authenticated online demo; fictional data; Chrome desktop and mobile viewport",
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({ status: "pass", checks: checks.length, output }),
  );
} catch (e) {
  console.error(
    String(e.message).replaceAll(credentials.password, "[redacted]"),
  );
  process.exitCode = 1;
} finally {
  if (access && workspace) {
    try {
      const current = (await request("pro_workspaces?select=id,data,version"))
        .body[0];
      const d = current.data;
      d.actions = d.actions.filter((a) => a.title !== marker);
      d.menu = d.menu.filter((a) => a.name !== marker);
      d.programs = d.programs.filter((a) => a.title !== marker);
      if (d.replies.sara === marker + " Merci pour ce retour.") {
        if (workspace.data.replies.sara)
          d.replies.sara = workspace.data.replies.sara;
        else delete d.replies.sara;
      }
      const cleanup = await request("rpc/save_pro_workspace", {
        method: "POST",
        body: JSON.stringify({
          p_id: current.id,
          p_version: current.version,
          p_data: d,
        }),
      });
      console.log("Demo test records cleaned:", cleanup.status === 200);
    } catch {
      console.log("Demo cleanup requires review");
      process.exitCode = 1;
    }
  }
  await browser.close();
}
