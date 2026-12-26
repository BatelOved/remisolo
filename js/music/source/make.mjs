// Writes js/music/songs.js and js/music/warmups.js from the sources in this folder: node js/music/source/make.mjs
// The app loads only the written files, so nothing has to be worked out on the iPad.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { finish } from './build.js';
import short from './songs-short.js';
import folk from './songs-folk.js';
import classical from './songs-classical.js';
import warmupSource from './warmups.js';

const print = (name, list) => `// Written by js/music/source/make.mjs. Change the files in source/ and run it again.\nexport const ${name} = [\n${list.map(s => JSON.stringify(s, null, 1)).join(',\n')}\n];\n`;
export function make() {
  const songs = finish([...short, ...folk, ...classical]).sort((a, b) => a.level - b.level);
  return { 'songs.js': print('songs', songs), 'warmups.js': print('warmups', finish(warmupSource)) };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const [file, text] of Object.entries(make())) writeFileSync(new URL(`../${file}`, import.meta.url), text);
