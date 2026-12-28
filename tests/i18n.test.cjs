const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const { t, setLocale } = require('../plugins/project-switcher/i18n.cjs');
const model = require('../plugins/project-switcher/projects.cjs');
const { view } = require('../plugins/project-switcher/views.cjs');
const manifest = require('../plugins/project-switcher/plugin.json');
const languages = ['zh-CN', 'zh-TW', 'en-US'];
const flat = (nodes) => nodes.flatMap((n) => [n, ...flat(n.children || [])]);
const tables = languages.map((tag) =>
  require('../plugins/project-switcher/locales/' + tag + '.json')
);
test('the standalone plugin includes the repository license', () => {
  const root = path.resolve(__dirname, '..');
  assert.equal(manifest.license, 'MIT');
  assert.equal(require('../package.json').license, manifest.license);
  assert.deepEqual(
    fs.readFileSync(path.join(root, 'plugins/project-switcher/LICENSE')),
    fs.readFileSync(path.join(root, 'LICENSE'))
  );
});
test('localizations cover the same keys, placeholders and manifest references', () => {
  for (const table of tables) {
    assert.deepEqual(Object.keys(table).sort(), Object.keys(tables[0]).sort());
    for (const [key, val] of Object.entries(table)) {
      assert.ok(val.trim());
      assert.deepEqual(val.match(/\{\w+\}/g), tables[0][key].match(/\{\w+\}/g));
    }
    for (const label of [
      manifest.name,
      manifest.description,
      ...manifest.contributes.pages.map((p) => p.title),
    ]) {
      assert.match(label, /^%[\w.]+%$/);
      assert.ok(table[label.slice(1, -1)]);
    }
  }
});
test('locale fallback handles scripts, regions and interpolation', () => {
  for (const [locale, title] of [
    ['zh-Hans-TW', '添加项目'],
    ['zh_HK', '新增專案'],
    ['zh-Hant', '新增專案'],
    ['zh', '添加项目'],
    ['en-GB', 'Add project'],
    ['fr-FR', 'Add project'],
  ]) {
    setLocale(locale);
    assert.equal(t('add'), title);
    assert(t('pick', { name: '$&{name}' }).endsWith('$&{name}'));
  }
});
for (const [i, locale] of languages.entries())
  test(locale + ' all buttons are icon-only with localized hover titles', () => {
    setLocale(locale);
    const current = { path: '/current', name: 'Now' };
    const list = [
      { path: '/app', name: 'My project', pinned: true },
      { remote: { host: 'lab', path: '/a' }, name: 'Remote', pinned: true },
      { path: '/next', name: 'Next' },
    ];
    const state = {
      added: {},
      meta: { [model.id(list[0])]: { group: 'Custom' } },
      order: [],
      hidden: {},
      collapsed: {},
    };
    const items = model.merge(list, state);
    const actions = new Set();
    for (const page of ['quick', 'projects'])
      for (const mode of ['home', 'manage', 'edit', 'add'])
        for (const confirm of [true, false]) {
          const v = {
            mode,
            page,
            confirm,
            seq: 1,
            width: 238,
            q: '',
            edit: items[0].k,
            removing: confirm ? items[0].k : null,
          };
          const tree = view(v, { items, list, state, current });
          if (mode === 'manage') {
            assert.deepEqual(
              tree[0].children.map((n) => n.id),
              ['home', 'add']
            );
            assert(!v.actions.has('restore'));
          }
          const nodes = flat(tree);
          for (const n of nodes.filter((n) => n.type === 'button')) {
            assert.equal(n.compact, true, n.id);
            assert(n.tooltip.trim());
            assert.equal(n.text, n.tooltip);
            assert(
              n.icon.startsWith('winc:') ||
                fs.existsSync(path.join(__dirname, '../plugins/project-switcher', n.icon))
            );
            assert(!nodes.some((item) => item.type === 'text' && item.text === n.tooltip));
            if (locale === 'en-US') assert.doesNotMatch(n.tooltip, /\p{Script=Han}/u);
            if (n.id === 'add') assert.equal(n.tooltip, tables[i].add);
            if (n.id === 'home' && mode === 'manage') assert.equal(n.tooltip, tables[i].done);
            actions.add(n.id);
          }
        }
    for (const action of [
      'add',
      'home',
      'manage',
      'save',
      'savepath',
      'new',
      'icon',
      'reset',
      'remove',
      'cancel',
      'here',
      'pick' + model.id(list[2]),
      'use' + model.groupId('Custom'),
    ])
      assert(actions.has(action), action);
  });
