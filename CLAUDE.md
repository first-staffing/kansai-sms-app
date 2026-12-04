# kansai-sms-app の決まり

- 担当者アプリの元は **index.src.html**。編集はこのファイルだけにする。
- **index.html は自動で作られる公開用の軽い版**（スクリプトの注釈と空白を取ったもの）。直接編集しない。
- 編集したら `node tools/build.js` で index.html を作り直し、両方をコミットする。
  - terser が要る: `npm i --prefix /tmp terser`
- 公開前に `sh tools/precheck.sh`（index.html が作り直されていないと NG になる）。
- 応募者フォーム（f.html・q.html）はこの仕組みの対象外。そのまま編集する。
- 軽い版で不具合が出たら: `cp index.src.html index.html` でコミットすれば元の形に戻る。
