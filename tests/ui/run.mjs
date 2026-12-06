// Ρυθμός — UI tests that actually run (node, no browser needed).
// Run: node tests/ui/run.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const UI = path.join(ROOT, 'ui');
let failures = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log('PASS', name);
  else { failures++; console.error('FAIL', name, extra); }
};

// 1. every JS file parses
const jsDir = path.join(UI, 'js');
for (const f of readdirSync(jsDir).filter(f => f.endsWith('.js'))) {
  const r = spawnSync(process.execPath, ['--check', path.join(jsDir, f)], { encoding: 'utf8' });
  ok(`syntax ${f}`, r.status === 0, r.stderr);
}

// 2. offline-first invariants: no CDN, no service worker, no remote code
const html = readFileSync(path.join(UI, 'index.html'), 'utf8');
ok('no CDN references', !/cdn\.jsdelivr|unpkg|googleapis/.test(html));
ok('no service worker registration', !/serviceWorker/.test(html));
ok('no manifest.webmanifest link', !/manifest\.webmanifest/.test(html));
let allJs = '';
for (const f of readdirSync(jsDir)) allJs += readFileSync(path.join(jsDir, f), 'utf8');
ok('no document.write', !allJs.includes('document.write'));
ok('no sw.js / good/ machinery', !/sw\.js|good\/index/.test(allJs));
ok('no eval / new Function', !/\beval\(|new Function\(/.test(allJs));
const urls = allJs.match(/https?:\/\/[^"'\s)<>]+/g) || [];
const nonSvg = urls.filter(u => !u.startsWith('http://www.w3.org'));
ok('no external URLs in JS', nonSvg.length === 0, nonSvg.join(','));

// 3. themes: exactly the 7 flat ones, worlds removed
const themes = readFileSync(path.join(jsDir, '22-themes.js'), 'utf8');
const rhBlock = themes.slice(themes.indexOf('var RH_THEMES=['), themes.indexOf('];', themes.indexOf('var RH_THEMES=[')));
const ids = [...rhBlock.matchAll(/\{id:'([a-z0-9]+)',n:'/g)].map(m => m[1]);
ok('7 flat themes', ids.length === 7 && ids.join(',') === 'light,paper,nature,butterflies,blue,dusk,dark', ids.join(','));
ok('world3d/blackhole gone from themes', !/world3d|blackhole/.test(themes));
ok('single theme group', !/Κόσμοι/.test(themes));

// 4. repairs module restores the dead-block functions
const repairs = readFileSync(path.join(jsDir, '46-repairs.js'), 'utf8');
for (const fn of ['sleepSleep', 'sleepCardHTML', 'logDel', 'rateDay', 'setExam', 'examCardHTML']) {
  ok(`repairs define ${fn}`, repairs.includes(`function ${fn}(`));
}

// 5. import guard behaves (run the real module in a sandbox)
const stab = readFileSync(path.join(jsDir, '41-stability.js'), 'utf8');
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(stab, ctx);
const good = { logs: [{ type: 'fixed', id: 'a', start: 1, end: 2, dur: 1 }], fixedDefs: [], monthlyDefs: [], courses: [], reminders: [] };
ok('guard accepts good backup', ctx.rhValidateBackup(good).ok === true);
ok('guard rejects missing arrays', ctx.rhValidateBackup({ logs: [] }).ok === false);
ok('guard rejects bad log times', ctx.rhValidateBackup({ ...good, logs: [{ type: 'fixed', id: 'a', start: 'x', end: 2, dur: 1 }] }).ok === false);
ok('guard rejects giant string', ctx.rhValidateBackup({ ...good, note: 'x'.repeat(20001) }).ok === false);
ok('guard rejects non-finite number', ctx.rhValidateBackup({ ...good, logs: [{ type: 'fixed', id: 'a', start: 1, end: 2, dur: null }] }).ok === false);

// 6. audio placeholders documented
ok('audio README present', existsSync(path.join(UI, 'audio', 'README.md')));

// 6b. crash guard: file tracks must load via fetch->blob, never direct src
const resilient = readFileSync(path.join(jsDir, '09-audio-resilient.js'), 'utf8');
ok('file tracks use blob guard', !/audStartUrl\(tr\.url/.test(resilient) && /fetch\(tr\.url\)/.test(resilient));

// 6c. scanner: edge mode added WITHOUT removing 4-point mode
const scanner = readFileSync(path.join(jsDir, '45-tools-scanner.js'), 'utf8');
ok('scanner rigid edges present', /function dragEdge\(/.test(scanner) && /q0\[k\]\.x\+dx/.test(scanner) && /scQe/.test(scanner));
ok('scanner 4-point mode intact', /function dragCorner\(/.test(scanner) && /scQhtl/.test(scanner));
ok('scanner no confusing toggle', !/edgeToggle/.test(scanner) && !/scEdge/.test(scanner));

// 6d. activities: 3x3 grid view + compact metrics, list default untouched
const acts = readFileSync(path.join(jsDir, '39-activities.js'), 'utf8');
const actCss = readFileSync(path.join(ROOT, 'ui/css/21-activities.css'), 'utf8');
ok('activities grid view present', /function rhActSetView\(/.test(acts) && /act-grid3/.test(actCss) && /repeat\(3,minmax\(0,1fr\)\)/.test(actCss));
ok('activities compact metrics', /\.activity \.metric\{padding:6px 8px/.test(actCss));
ok('grid class cannot leak to other tabs', /g&&currentTab==='activities'/.test(acts));
ok('grid minimal cards 1:1.25 + play', /aspect-ratio:1\/1\.25/.test(actCss) && /content:'▶'/.test(actCss));

// 6f. hold&drag on touch + live color input + thin panel handle

// 6e. desktop shell: single-document panels, no iframes, mobile path untouched
const shell = readFileSync(path.join(jsDir, '50-desktop-shell.js'), 'utf8');
const idxHtml = readFileSync(path.join(UI, 'index.html'), 'utf8');
ok('desktop shell wired', idxHtml.includes('js/50-desktop-shell.js') && idxHtml.includes('css/24-desktop.css'));
ok('desktop shell single-doc', !/iframe/i.test(shell) && /renderAllPanels/.test(shell) && /IS_DESKTOP/.test(shell));
ok('desktop shell early-return on mobile', /if\(!IS_DESKTOP\)return;/.test(shell));
ok('desktop shell drag swap + toggle', /rh_panel_order/.test(shell) && /rh_ui_mode/.test(shell) && /rhModeToggle/.test(shell));

// 6f. hold&drag on touch + live color input + thin panel handle
const gm = readFileSync(path.join(jsDir, '47-grid-minimal.js'), 'utf8');
ok('hold-drag + color sync module', /rhGripDown\(e,card\)/.test(gm) && /input\[type=color\]/.test(gm) && idxHtml.includes('js/47-grid-minimal.js'));
ok('thin center panel handle', /rh-bar/.test(shell) && !/⠿/.test(shell));


// 7. fonts vendored
ok('fonts vendored', existsSync(path.join(UI, 'fonts', 'roboto-greek-400.css')) && existsSync(path.join(UI, 'fonts', 'roboto-greek-400-normal.woff2')));

console.log(failures === 0 ? '\nALL UI TESTS PASSED' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
