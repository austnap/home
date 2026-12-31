// Packs the 3D beach into one small file (3d/beach.js) and stamps every file's version into the links, so browsers never mix old and new.
import { build } from 'esbuild'; import { readFileSync as read, writeFileSync as write } from 'fs'; import { createHash } from 'crypto';
await build({ entryPoints: ['3d/world.js'], bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: '3d/beach.js', legalComments: 'eof' });
const v = f => createHash('sha1').update(read(f)).digest('hex').slice(0, 8), edit = (f, ...r) => { let s = read(f, 'utf8'); for (const [a, b] of r) { if (!a.test(s)) throw Error(f + ' ' + a); s = s.replace(a, b); } write(f, s); };
edit('themes/themes.js', [/3d\/beach\.js(\?v=\w+)?/, `3d/beach.js?v=${v('3d/beach.js')}`]);
edit('index.html', [/themes\/themes\.css(\?v=\w+)?/, `themes/themes.css?v=${v('themes/themes.css')}`], [/themes\/themes\.js(\?v=\w+)?/, `themes/themes.js?v=${v('themes/themes.js')}`]);
console.log('beach.js', (read('3d/beach.js').length / 1024 | 0) + ' KB');
