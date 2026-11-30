import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
const base = process.env.SPAWT_PRO_URL || "http://127.0.0.1:5180";
const online = base.startsWith("https:");
const output = path.resolve(`../output/spawt-pro-dashboard-2026-11-05/${online ? "online" : "local"}`);
await fs.mkdir(output, { recursive: true });
let credentials;
if (online) {
  process.stdout.write("Connexion de recette (entrée masquée) : ");
  credentials = JSON.parse(await new Promise((resolve) => {
    let input = "";
    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("data", (chunk) => {
      input += chunk;
      if (/[\r\n]/.test(input)) {
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdin.pause();
        resolve(input.trim());
      }
    });
  }));
  process.stdout.write("\n");
}
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 1512, height: 1100 }, reducedMotion: "reduce" });
const page = await context.newPage();
const checks = [], errors = [], badAssets = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (r) => { if (r.url().startsWith(base) && r.status() >= 400) badAssets.push({ status: r.status(), url: r.url() }); });
const check = (name, result) => { assert.ok(result, name); checks.push(name); };
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(output, name + ".png"), fullPage: true });
};
const dashboard = () => page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
try {
  await page.goto(base);
  if (online) {
    await page.getByRole("textbox", { name: "Adresse email" }).fill(credentials.email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(credentials.password);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  }
  await dashboard();
  check("Dashboard is the default entry", new URL(page.url()).hash === "#dashboard");
  await page.locator(".dashboard-program-image img").waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('.dashboard img')].every(img => img.complete && img.naturalWidth > 0), undefined, { timeout: 60000 });
  const stats = await page.locator(".dashboard-stat > strong").allTextContents();
  check("Activity is loaded and separated from reviews", stats.join("|") === "77|59|29 %|5");
  check("The existing fiche remains in navigation", await page.getByRole("navigation").getByRole("button", { name: "Ma fiche", exact: true }).isVisible());
  await page.getByRole("button", { name: "1 novembre 2026 : 7 spawts, dont 2 visites de retour", exact: true }).hover();
  check("Chart hover reveals the actual day", (await page.locator(".dashboard-chart-readout").innerText()).includes("7 spawts"));
  await shot("01-dashboard-desktop");
  await page.getByLabel("Période du dashboard").selectOption("7");
  check("Period updates metrics and chart together", (await page.locator(".dashboard-stat > strong").allTextContents()).join("|") === "26|26|23 %|3" && await page.locator(".dashboard-day").count() === 7);
  await page.getByRole("button", { name: "Lire la synthèse des retours", exact: true }).click();
  check("Experience link opens synthesis with the selected period", (await page.getByRole("tab", { name: "Synthèse des retours" }).getAttribute("aria-selected")) === "true" && await page.getByLabel("Période des retours").inputValue() === "7");
  await page.getByRole("navigation").getByRole("button", { name: "Dashboard", exact: true }).click();
  await page.getByRole("button", { name: "Voir les spawters pertinents", exact: true }).click();
  check("Audience link goes directly to relevant profiles", (await page.getByRole("tab", { name: /Spawters pertinents/ }).getAttribute("aria-selected")) === "true");
  check("Critical experienced profiles remain visible", await page.locator(".person-card").filter({ hasText: "Awa" }).isVisible());
  await page.getByRole("navigation").getByRole("button", { name: "Dashboard", exact: true }).click();
  await page.locator(".dashboard-priority-action").click();
  await page.getByRole("dialog", { name: "Faire évoluer cette action" }).waitFor();
  check("Priority opens the existing sourced action", await page.getByLabel("L’amélioration à préparer").inputValue() === "Fluidifier le service du brunch" && (await page.locator(".source-banner").innerText()).includes("Sara"));
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await page.getByRole("button", { name: "Préparer ce moment", exact: true }).click();
  check("Next program opens its real editor", await page.getByLabel("Nom de l’expérience").inputValue() === "Le brunch du dimanche");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await page.locator(".dashboard-readiness").getByRole("button", { name: "Ma fiche", exact: true }).click();
  await page.getByRole("heading", { name: "Ma fiche", exact: true }).waitFor();
  check("Dashboard links to the complete original venue page", await page.locator(".place-layout img").count() === 7);
  await page.getByRole("navigation").getByRole("button", { name: "Retour des spawters", exact: false }).click();
  check("Feedback navigation still opens synthesis first", (await page.getByRole("tab", { name: "Synthèse des retours" }).getAttribute("aria-selected")) === "true");
  await page.getByRole("link", { name: "SPAWT Pro, dashboard", exact: true }).click();
  await dashboard();
  await page.reload();
  await dashboard();
  check("Dashboard survives reload", await page.locator(".dashboard-stat > strong").first().innerText() === "77");
  await page.setViewportSize({ width: 390, height: 844 });
  check("Mobile dashboard fits without horizontal scrolling", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot("02-dashboard-mobile");
  await page.getByLabel("Période du dashboard").selectOption("7");
  await page.locator(".dashboard-day").first().focus();
  check("The daily chart is keyboard accessible", (await page.locator(".dashboard-chart-readout").innerText()).includes("29 oct."));
  await page.getByRole("button", { name: "Ouvrir la navigation", exact: true }).click();
  check("Mobile navigation exposes dashboard and fiche", await page.getByRole("navigation").getByRole("button", { name: "Dashboard", exact: true }).isVisible() && await page.getByRole("navigation").getByRole("button", { name: "Ma fiche", exact: true }).isVisible());
  check("No runtime errors or missing assets", errors.length === 0 && badAssets.length === 0);
  await fs.writeFile(path.join(output, "receipt.json"), JSON.stringify({ status: "pass", base, checks, errors, badAssets, date: new Date().toISOString(), boundary: online ? "Authenticated private online demo, read-only UI checks" : "Fresh local demo, desktop and mobile Chrome viewport" }, null, 2));
  console.log(JSON.stringify({ status: "pass", checks: checks.length, output }));
} catch (error) {
  console.error(String(error.message).replaceAll(credentials?.password || "__unset_secret__", "[redacted]"));
  await shot("failure").catch(() => {});
  process.exitCode = 1;
} finally { await browser.close(); }
