// Build: concatenates src/ parts into a single index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const r = (f) => fs.readFileSync(path.join(root, 'src', f), 'utf8');
let html = r('template.html');
const sub = (marker, content) => {
  if (!html.includes(marker)) throw new Error('Missing marker ' + marker);
  html = html.split(marker).join('\u0000').replace('\u0000', () => content);
  if (html.includes('\u0000')) throw new Error('Marker used twice ' + marker);
};
let dash = r('dashboard-panel.html');
if (!dash.includes('<!--__JOURNEY_DASH__-->')) throw new Error('dash marker');
dash = dash.replace('<!--__JOURNEY_DASH__-->', () => r('journey-dash.html'));
sub('/*__DASH_PANEL__*/\n', dash);
sub('/*__SETTINGS_PANEL__*/\n', r('settings-panel.html'));
sub('<!--__LANDING_HERO-->', r('landing-hero.html'));
sub('<!--__LANDING_PREVIEW-->', r('landing-preview.html'));
sub('<!--__JOURNEY_OVERLAY-->', r('journey-overlay.html'));
sub('<!--__DIALOGS-->', r('dialogs.html'));
sub('/*__JOURNEY_CSS__*/', r('journey.css'));
sub('/*__LANDING_CSS__*/', r('landing.css'));
sub('/*__EXTRA_CSS__*/', r('extra.css') + '\n' + r('care.css'));
const js = ['data.js', 'journey-content.js', 'journey-scene.js', 'journey-ui.js', 'landing.js', 'care.js', 'app.js'].map(r).join('\n;\n');
if (/<\/script/i.test(js)) throw new Error('script contains </script');
sub('/*__SCRIPTS__*/', js);
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
