# muse_clicker_alpha — 森のミューズ クリッカー α版（開発ソース）

α版アーティファクト（sen-nomiyuzu-kurituka-b）の **Git 正本**。
起点: GAME_VERSION `3.6.6-beta.39`（アーティファクト側ソース形、画像は assets/ の外部ファイル）。

## 構成

- `src/` — 単一ファイル index.html を節見出しに沿って切り分けた 25 ピース
  （html 3 + css 1 + js 21）。連結順がそのまま実行順。
- `assets/` — アーティファクト側ソースが参照する外部ファイル（画像・デバッグページ）。
- `icon.webp` — アーティファクトのアイコン。
- `split.py` — 起点ソースからピースを切り分けた記録（行番号表は beta.39 用）。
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
- 経緯と移行計画: ワークスペースの `git-split-migration-plan-2026-11-30.md` を参照。
