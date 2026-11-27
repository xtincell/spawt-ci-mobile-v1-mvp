import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function verifyMirror(recipe, request = fetch) {
  const name = `spawt-${recipe.version}-build${recipe.build}.apk`;
  const url = `https://spawt.online/downloads/${name}`;
  const options = { redirect: 'error', signal: AbortSignal.timeout(5 * 60_000) };
  const sum = await request(url + '.sha256', options);
  assert.equal(sum.status, 200, 'Mirror checksum');
  assert.equal((await sum.text()).trim(), recipe.sha256 + '  ' + name, 'Mirror checksum differs');
  const head = await request(url, { ...options, method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(Number(head.headers.get('content-length')), recipe.bytes, 'Advertised size');
  assert.equal(head.headers.get('accept-ranges'), 'bytes', 'Advertised download resumption');
  const range = await request(url, { ...options, headers: { Range: 'bytes=0-3' } });
  assert.equal(range.status, 206, 'Mirror must resume downloads');
  assert.equal(range.headers.get('content-range'), 'bytes 0-3/' + recipe.bytes);
  assert.deepEqual(Buffer.from(await range.arrayBuffer()), Buffer.from('504b0304', 'hex'));
  const apk = await request(url, options);
  assert.equal(apk.status, 200);
  assert.equal(apk.headers.get('content-type')?.split(';')[0], 'application/vnd.android.package-archive');
  const digest = createHash('sha256');
  let bytes = 0;
  for await (const chunk of apk.body) { digest.update(chunk); bytes += chunk.length; }
  assert.equal(bytes, recipe.bytes, 'Incomplete mirror transfer');
  assert.equal(digest.digest('hex'), recipe.sha256, 'Mirror binary differs from the signed release');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const recipe = JSON.parse(readFileSync('documentation/android-release.json', 'utf8'));
  await verifyMirror(recipe);
  console.log('Android mirror, resumption and SHA-256 verified for build ' + recipe.build);
}
