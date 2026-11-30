# muse_clicker_alpha — 森のミューズ クリッカー α版（開発ソース）

α版アーティファクト（sen-nomiyuzu-kurituka-b）の **Git 正本**。
現行: GAME_VERSION `3.6.6-beta.40`（アーティファクト側ソース形、画像は Resource/ の外部ファイル）。

## 構成

- `src/` — 単一ファイル index.html を節見出しに沿って切り分けた 25 ピース
  （html 3 + css 1 + js 21）。連結順がそのまま実行順。画像データは含まない
  （base64 埋め込みなし。画像はすべて Resource/ を正本とし、ビルド成果物は
  アーティファクト側配置の `assets/…` パスを文字列として参照する）。
- `Resource/` — 画像データの正本置き場。全画像を個別ファイルで格納する
  （muse.webp／alraune.webp／spirit.gif／bloom.gif／icon.webp）。
- `assets/` — 画像以外の外部ファイル（debug.html のみ）。
- `split.py` — 起点ソースからピースを切り分けた記録（行番号表は現行版用）。
- `build.py` — `manifest.json` の順にピースを純粋連結し `dist/index.html` を再生成する。
- `manifest.json` — ピースの連結順。

## ビルドと検証

```
python3 build.py            # -> dist/index.html
```

ピース無変更なら、再生成物は起点ソースと **バイト完全一致** する（移行時の必須ゲート）。
初回投入時の確認結果: sha256 `593b287de2d6b8f4beec37c92dd8e600101499ff33eacb0d626bcf62fc166d78`
（起点 ts-spaces 側 index.html と一致）。

## 運用メモ

- 編集はピース単位（便＝ブランチ）。共有コア（01–04, 20）を触る便は同時 1 本まで。
- アーティファクトへの反映は、ビルド成果物で置き換える経路に切り替える（移行フェーズ 2）。
  画像の配置対応: Resource/muse.webp・alraune.webp・spirit.gif・bloom.gif は
  アーティファクト側 `assets/` 配下へ、Resource/icon.webp はアーティファクト側
  ルートの `icon.webp` へ置く（ビルド成果物 index.html の参照文字列は
  アーティファクト側配置のまま不変）。
- 経緯と移行計画: ワークスペースの `git-split-migration-plan-2026-11-30.md` を参照。
