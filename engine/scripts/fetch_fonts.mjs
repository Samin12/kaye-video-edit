// One-time: copy the exact Google Fonts files that @remotion/google-fonts would load into public/fonts,
// so renders never touch the network. Re-run only if the font list in src/fonts.ts changes.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname).replace(/%20/g, ' ');
const require = createRequire(path.join(here, '..', 'package.json'));
const WANT = [
  ['Fraunces', 'italic', ['500', '600', '700']],
  ['Fraunces', 'normal', ['600']],
  ['Outfit', 'normal', ['400', '500', '600']],
  ['Newsreader', 'normal', ['400', '500', '600']],
  ['Newsreader', 'italic', ['500']],
  ['DMSans', 'normal', ['400', '500', '600']],
  ['JetBrainsMono', 'normal', ['400', '500']],
  ['Caveat', 'normal', ['500', '600']],
];
const out = path.join(here, '..', 'public', 'fonts');
const manifest = [];
for (const [mod, style, weights] of WANT) {
  const info = require(`@remotion/google-fonts/${mod}`).getInfo();
  for (const w of weights) {
    const url = info.fonts?.[style]?.[w]?.latin;
    if (!url) throw new Error(`${mod} ${style} ${w}: no latin file in @remotion/google-fonts`);
    const file = `${mod}-${style}-${w}.woff2`;
    const dest = path.join(out, file);
    if (!fs.existsSync(dest)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    }
    manifest.push({ family: info.fontFamily, style, weight: w, file, bytes: fs.statSync(dest).size });
  }
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.table(manifest);
