'use strict';
const { t } = require('./i18n.cjs');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { createHash, randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const run = require('node:util').promisify(execFile);
const home =
  process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Application Support')
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
const dataDir = path.join(home, 'winc-project-switcher');
const hash = (s) => createHash('sha256').update(s).digest('hex');
const key = (p) =>
  p?.remote ? '/dev/null/winc-remote:' + p.remote.host + p.remote.path : p?.path || '';
const id = (p) => hash(key(p)).slice(0, 24);
const label = (p) => p.name || path.basename(p.path || p.remote?.path || '') || '/';
const location = (p) => (p.remote ? { remote: p.remote } : { path: p.path });
const display = (p) => (p.remote ? p.remote.host + ':' + p.remote.path : p.path);
const groupId = (name) => hash(name).slice(0, 16);

function folder(raw) {
  const name = raw.trim().replace(/^~(?=\/|$)/, os.homedir());
  if (!path.isAbsolute(name) || name.startsWith('/dev/null/')) throw Error(t('absolute'));
  const resolved = path.resolve(name);
  if (!fs.statSync(resolved, { throwIfNoEntry: false })?.isDirectory()) throw Error(t('missing'));
  return { path: resolved };
}

// Winc's directory list is read only. Keep additions and exceptions separate.
function merge(list, s) {
  const all = new Map();
  for (const p of [...list.filter((p) => p.pinned), ...Object.values(s.added)]) {
    if (!key(p)) continue;
    const k = id(p);
    if (!s.hidden[k] && !all.has(k))
      all.set(k, { ...p, k, name: s.meta[k]?.name || label(p), group: s.meta[k]?.group || '' });
  }
  const rank = new Map(s.order.map((k, i) => [k, i]));
  return [...all.values()].sort(
    (a, b) => (rank.get(a.k) ?? Infinity) - (rank.get(b.k) ?? Infinity)
  );
}
function add(s, p) {
  const k = id(p);
  delete s.hidden[k];
  s.added[k] = { ...location(p), name: label(p) };
}
function remove(s, k) {
  delete s.added[k];
  s.hidden[k] = true;
  s.order = s.order.filter((x) => x !== k);
}
function reorder(s, list, k, target) {
  const rows = merge(list, s),
    current = rows.find((p) => p.k === k);
  if (!current) return;
  const group = rows.filter((p) => p.group === current.group).map((p) => p.k);
  const before = group.indexOf(k);
  group.splice(before, 1);
  group.splice(Math.max(0, Math.min(group.length, target)), 0, k);
  let i = 0;
  s.order = rows.map((p) => (p.group === current.group ? group[i++] : p.k));
}
function load() {
  const file = path.join(dataDir, 'projects.json');
  if (!fs.existsSync(file)) return { added: {}, hidden: {}, meta: {}, order: [], collapsed: {} };
  let s;
  try {
    s = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw Error(t('invalidConfig'));
  }
  if (!s?.added || !s.hidden || !s.meta || !Array.isArray(s.order) || !s.collapsed)
    throw Error(t('invalidConfig'));
  return s;
}
function write(file, bytes) {
  const tmp = file + '.' + randomUUID();
  try {
    fs.writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
function change(fn) {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const lock = path.join(dataDir, 'edit.lock');
  if (fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs > 30000)
    fs.rmSync(lock, { force: true });
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
  } catch {
    throw Error(t('locked'));
  }
  try {
    const s = load();
    fn(s);
    write(path.join(dataDir, 'projects.json'), JSON.stringify(s, null, 2) + '\n');
    return s;
  } finally {
    fs.rmSync(lock, { force: true });
  }
}
function png(file) {
  try {
    const st = fs.lstatSync(file);
    if (!st.isFile() || st.size > 1024 * 1024) return;
    const b = fs.readFileSync(file);
    if (
      b.length >= 33 &&
      b.toString('hex', 0, 8) === '89504e470d0a1a0a' &&
      b.readUInt32BE(16) <= 1024 &&
      b.readUInt32BE(20) <= 1024
    )
      return b;
  } catch {}
}
const iconFile = (k) => path.join(dataDir, 'icons', k + '.png');
function icon(p) {
  const personal = png(iconFile(p.k));
  if (personal) return personal;
  if (p.path && path.isAbsolute(p.path)) {
    const local = png(path.join(p.path, '.winc', 'icon.png'));
    if (local && local.length <= 32768) return local;
  }
  return png(path.join(dataDir, 'legacy', hash(key(p)) + '.png'));
}
async function setIcon(k, file) {
  if (!/^[a-f0-9]{24}$/.test(k)) throw Error(t('invalidId'));
  fs.mkdirSync(path.dirname(iconFile(k)), { recursive: true, mode: 0o700 });
  if (!file) {
    fs.rmSync(iconFile(k), { force: true });
    return;
  }
  if (!path.isAbsolute(file) || !fs.statSync(file).isFile()) throw Error(t('localImage'));
  let b = png(file);
  if (process.platform === 'darwin' && (!b || b.readUInt32BE(16) > 64 || b.readUInt32BE(20) > 64)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'winc-icon-'));
    try {
      const out = path.join(tmp, 'icon.png');
      await run('/usr/bin/sips', ['-Z', '64', '-s', 'format', 'png', file, '--out', out], {
        timeout: 15000,
      });
      b = png(out);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  if (!b || b.length > 32768) throw Error(t('smallPng'));
  write(iconFile(k), b);
}
async function chooseFolders() {
  const script =
    "on run argv\nset picked to choose folder with prompt (item 1 of argv) with multiple selections allowed\nset paths to {}\nrepeat with f in picked\nset end of paths to POSIX path of f\nend repeat\nset AppleScript's text item delimiters to linefeed\nreturn paths as text\nend run";
  try {
    const { stdout } = await run('/usr/bin/osascript', ['-e', script, t('chooser')]);
    return stdout.split('\n').filter(Boolean).map(folder);
  } catch (e) {
    if (String(e.stderr).includes('(-128)')) return [];
    throw Error(t('chooseFailed'));
  }
}
module.exports = {
  dataDir,
  key,
  id,
  groupId,
  location,
  display,
  label,
  merge,
  add,
  remove,
  reorder,
  load,
  change,
  chooseFolders,
  folder,
  icon,
  setIcon,
};
