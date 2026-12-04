#!/usr/bin/env node
/* index.src.html (人が編集する元) から index.html (公開される軽い版) を作る。
   中のスクリプトから注釈と余分な空白だけを取る。名前の付け替えや書き換えはしない (動きは同じ)。
     node tools/build.js          … index.html を作り直す
     node tools/build.js --check  … index.html が index.src.html から作ったものと同じか確かめるだけ (違えば終了コード1)
   terser が必要: npm i --prefix /tmp terser */
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
let terser;
for (const p of [root, '/tmp']) { try { terser = require(require.resolve('terser', { paths: [p] })); break; } catch (e) {} }
if (!terser) { console.error('terser がありません: npm i --prefix /tmp terser'); process.exit(2); }
const NOTE = '<!-- このファイルは自動で作られます。直接編集しないでください。編集は index.src.html、そのあと node tools/build.js -->\n';
(async () => {
  const src = fs.readFileSync(path.join(root, 'index.src.html'), 'utf8');
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g;
  let out = '', last = 0, m, n = 0;
  while ((m = re.exec(src))) {
    const attrs = m[1] || '', code = m[2];
    out += src.slice(last, m.index); last = re.lastIndex;
    if (/\ssrc=/.test(attrs) || /\stype="(?!text\/javascript")/.test(attrs) || code.trim().length < 200) { out += m[0]; continue; }
    const r = await terser.minify(code, { compress: false, mangle: false, format: { comments: false } });
    if (!r.code || /<\/script/i.test(r.code)) { console.error('スクリプトを軽くできませんでした (元の文法を確認):', attrs); process.exit(1); }
    new Function(r.code); // 文法の確認
    out += '<script' + attrs + '>' + r.code + '</script>'; n++;
  }
  out += src.slice(last);
  const i = out.indexOf('\n') + 1; // <!DOCTYPE html> の次の行に注意書き
  out = out.slice(0, i) + NOTE + out.slice(i);
  const dst = path.join(root, 'index.html');
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(dst) && fs.readFileSync(dst, 'utf8') === out;
    console.log('build: index.html は index.src.html から作ったものと' + (same ? '同じです' : '違います (node tools/build.js を実行してください)'));
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(dst, out);
  console.log('build: scripts', n, ' ', src.length, '->', out.length, '文字');
})();
