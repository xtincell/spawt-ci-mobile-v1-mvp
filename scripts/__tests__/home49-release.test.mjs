import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { androidPublicationProfile, validateAndroidReleaseProof } from '../validate-android-release.mjs';
import { verifyMirror } from '../verify-android-mirror.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const screens = ['accueil-49-320', 'accueil-49-393', 'fiche-49-le-cha', 'menu-49-le-cha', 'avis-49-alexandre-developpe', 'distinctions-49-cartes', 'distinction-49-novembre', 'menu-49-le-cha-direct', 'carte-49', 'envies-49-adresses', 'envies-49-plats'];
const checks = ['320: contextes visibles sur la meme ligne', '393: contextes visibles sur la meme ligne',
  'accueil puis recherche ouvrent la fiche en direct', 'Rendu de la fiche approuvee dans la WebView signee',
  'macaron de note et auteurs en un seul bouton', 'le macaron unique ouvre tous les avis',
  'avis Alexandre developpe sur la meme carte', 'distinction : palmares de novembre consultable',
  'distinction : le mois precedent est accessible', 'retour Android referme le palmares',
  'carte du restaurant reformatee et consultable', 'informations du menu natif accessibles',
  'inventaire ou carte native accessible', 'lieu retrouve dans les envies', 'plat retrouve dans les favoris'];
const fingerprints = Object.fromEntries(screens.map(name => [name + '.png', digest(name)]));
const bytes = Buffer.from('504b030400020304', 'hex');
const recipe = {
  version: '1.1.8', build: 49, buildDate: '2026-11-27', tag: 'local-build-android-2026-11-27-49',
  sourceCommit: '1'.repeat(40), buildWorkflowCommit: '2'.repeat(40), qaWorkflowCommit: '3'.repeat(40),
  buildRun: 100, qaRun: 101, sha256: digest(bytes), bytes: bytes.length,
  publicationProfile: 'home49-alpha', publicationDecision: 'owner-approved-build49-alpha-with-pending-receipts', screenshots: fingerprints,
};
const metadata = { ...recipe, runId: recipe.buildRun, signatureMatchesBuild25: true, zipCrcPassed: true,
  nativePackageVerified: true, compiledBackendConfigVerified: true, compiledFirebaseConfigVerified: true };
const proof = {
  qaMetadata: metadata, fingerprints, opening: { passed: true }, firebase: { defaultAppInitialized: true },
  assertions: checks.map(check => ({ check, passed: true })),
  upgrade: { from: 48, to: 49, installedOverPrevious: true, backgroundLocationDeclared: true },
};
test('build 49 receives only its observed alpha profile, upgrade and native proof', () => {
  const { qualification } = validateAndroidReleaseProof(recipe, metadata, proof);
  assert.equal(qualification.qualification, 'alpha');
  assert.equal(qualification.fullLiveReceipt, false);
  assert.equal(qualification.physicalGuetReceipt, false);
  assert.throws(() => androidPublicationProfile({ ...recipe, publicationProfile: 'complete' }));
  assert.throws(() => validateAndroidReleaseProof(recipe, metadata, { ...proof, fingerprints: {} }));
  assert.throws(() => validateAndroidReleaseProof(recipe, metadata, { ...proof, assertions: proof.assertions.slice(1) }));
  assert.throws(() => validateAndroidReleaseProof(recipe, metadata, { ...proof, qaMetadata: { ...metadata, sourceCommit: '4'.repeat(40) } }));
  assert.throws(() => validateAndroidReleaseProof(recipe, metadata, { ...proof, upgrade: { ...proof.upgrade, installedOverPrevious: false } }));
});

test('promotion checks resumable and complete APK from the first-party mirror', async () => {
  const responses = (fault = '') => async (url, options) => {
    assert.equal(options.redirect, 'error');
    assert.ok(url.startsWith('https://spawt.online/downloads/'));
    if (url.endsWith('.sha256')) return new Response(recipe.sha256 + '  spawt-1.1.8-build49.apk\n');
    if (options.method === 'HEAD') return new Response(null, { headers: { 'content-length': String(bytes.length), 'accept-ranges': 'bytes' } });
    if (options.headers?.Range) return new Response(bytes.subarray(0, 4), {
      status: fault === 'resume' ? 200 : 206, headers: { 'content-range': 'bytes 0-3/' + bytes.length },
    });
    return new Response(fault === 'corrupt' ? Buffer.alloc(bytes.length) : bytes, { headers: {
      'content-type': 'application/vnd.android.package-archive', 'content-length': String(bytes.length),
    } });
  };
  await verifyMirror(recipe, responses());
  await assert.rejects(verifyMirror(recipe, responses('resume')));
  await assert.rejects(verifyMirror(recipe, responses('corrupt')));
});
