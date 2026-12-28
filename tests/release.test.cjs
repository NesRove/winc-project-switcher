const test = require('node:test');
const assert = require('node:assert/strict');
const { releaseManifest, targets } = require('../scripts/release.cjs');
const assets = targets.map((target) => ({
  name: 'project-switcher-' + target + '.zip',
  digest: 'sha256:' + 'a'.repeat(64),
  size: 100,
}));
test('release pins each OS and architecture to its own GitHub asset', () => {
  const m = releaseManifest('example/switcher', assets);
  assert.deepEqual(
    Object.keys(m.main.binaries),
    m.platforms.flatMap((os) => [os + '-arm64', os + '-x64'])
  );
  for (const [target, b] of Object.entries(m.main.binaries)) {
    assert.equal(
      b.url,
      `https://github.com/example/switcher/releases/download/v${m.version}/project-switcher-${target}.zip`
    );
    assert.equal(b.sha256, 'a'.repeat(64));
    assert.equal(b.size, 100);
  }
  assert.equal(m.main.command, '${plugin:dir}/.winc-bin/project-switcher');
  assert.deepEqual(
    m.permissions.find((p) => p.kind === 'process'),
    { kind: 'process', command: m.main.command }
  );
});
test('a partial or invalid release cannot overwrite the install manifest', () => {
  assert.throws(() => releaseManifest('example/switcher', assets.slice(1)));
  for (const patch of [
    { digest: 'bad' },
    { size: 0 },
    { browser_download_url: 'https://example.org/test.zip' },
  ]) {
    assert.throws(() =>
      releaseManifest('example/switcher', [{ ...assets[0], ...patch }, ...assets.slice(1)])
    );
  }
});
