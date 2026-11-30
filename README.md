# muse_clicker_alpha — 森のミューズ クリッカー α版（開発ソース）

> **⚠ α版（開発中）— 未公開の内容（ネタバレ）を含みます。セーブデータの互換性は保証されません**
> これは開発中のα版です。本番・β版には未反映の内容を含みます。

α版アーティファクト（sen-nomiyuzu-kurituka-b）の **Git 正本**。
現行: GAME_VERSION `3.6.6-beta.52`、ライン: alpha（manifest.json の `line`）。

このリポジトリは通常の Web プロジェクトの形をしており、**トップの
`index.html` からそのまま遊べる**（静的サーバで配信するだけ）。

## 構成

- `index.html` — 起点。`src/css/*.css` を link、`src/js/*.js` を script で
  読み込み、画像は `Resource/…` を相対パスで参照する。
- `src/css/` — コンポーネント単位の CSS 9 ファイル（読み込み順＝カスケード順）。
  末尾の `09-alpha-warning.css` はα専用（β昇格時に除去）。
- `src/js/` — 機能・システム単位の JS 42 ファイル。script タグの読み込み順が
  そのまま実行順。元は 1 本の IIFE に包まれていたため、各ファイル冒頭に
  `"use strict";` を置き、IIFE の開閉行だけは export.py 側が保持する
  （下記「書き出し」参照）。字下げが全体に 2 スペース残っているのは、
  書き出しのバイト一致を優先したため。
  先頭の `00-line-header.js` はライン印（`LINE_MARK`）の定義で全ライン共通。
  末尾の `41-alpha-warning.js` と index.html 内の
  `<!-- ALPHA-WARNING:BEGIN/END -->` 区間はα専用（下記「ライン別ヘッダー」参照）。
- `headers/` — ライン別ヘッダー（看板）部品。タイトル・警告帯・注意書き・
  見出し・バージョン表記のライン固有部分を、index.html のマーカー区間に
  対応する部品ファイルとしてラインごとに保管する。詳細は `headers/README.md`。
- `set-line.py` — 看板をライン間で差し替えるツール
  （`python3 set-line.py alpha|beta`）。GAME_VERSION には触らない。
- `Resource/` — 画像データの正本置き場
  （muse.webp／alraune.webp／spirit.gif／bloom.gif／icon.webp）。
- `assets/` — 画像以外の外部ファイル（debug.html のみ。ゲームからは
  `assets/debug.html` として参照される）。
- `manifest.json` — css／js の読み込み順の正本（export.py もこれを使う）。
- `export.py` — 書き出し専用変換（後述）。リポジトリの実行形ではない。
- `split.py` — 初期分割の記録（歴史的資料。現行の分割はこれより細かい）。

## 遊ぶ／動作確認する

```
python3 -m http.server 8000
# ブラウザで http://localhost:8000/ を開く
```

編集したらブラウザを再読み込みするだけ。ビルドは要らない。

## 書き出し（export.py）

連結（単一ファイル化）は書き出し専用の変換としてのみ存在する。

```
python3 export.py          # -> dist/index.html       アーティファクト側ソース形
python3 export.py --prod   # -> dist/index-prod.html  本番形（単一ファイル）
```

- ソース形: CSS を `<style>` に、JS を単一 `<script>` に内包し、元の IIFE で
  包み直し、画像パスを `Resource/` → `assets/` に書き換えたもの。
  ソース無変更ならアーティファクト側ソースと **バイト完全一致** する
  （beta.40 で sha256 `58780cdd…` 一致を確認済み）。
- 本番形: ソース形の `assets/…` 参照をすべて data URI に埋め込んだ単一
  ファイル（参照に付いた `?v=N` は落とす）。変換規則は本番 v3.10.0 の
  実ファイルで検証済みで、export.py の変換を通すと本番 index.html と
  **バイト完全一致** する（sha256 `7cf3845f…`）。

## ライン別ヘッダー（看板）

ゲーム本体は全ライン共通で、タイトル・警告帯・注意書き・見出し・
バージョン表記の**看板だけがラインごとに違う**。看板は index.html 内の
マーカー区間（`LINE-TITLE`／`ALPHA-WARNING`／`LINE-BANNER`／`LINE-H1`／
`LINE-BUILDVER`）と `src/js/00-line-header.js` の `LINE_MARK` に分離してあり、
実体は `headers/<line>/` の部品ファイルが正。切り替えは
`python3 set-line.py <line>` で行い、手書きで書き換えない。
βラインの部品（無印・バナー無し＝現行βスペースの看板）も保管済み。
詳細と手順は `headers/README.md` を参照。

## 運用メモ

- 編集はファイル単位（便＝ブランチ）。基盤ファイル（01–09 あたり）を触る
  便は同時 1 本までが安全。
- アーティファクトへの反映は、export.py のソース形で置き換える経路を使う。
  画像の配置対応: Resource/muse.webp・alraune.webp・spirit.gif・bloom.gif は
  アーティファクト側 `assets/` 配下へ、Resource/icon.webp はアーティファクト側
  ルートの `icon.webp` へ置く。
- 分割の対応表（新ファイル ⇄ 旧ピース／元の節）と再構成の判断点:
  ワークスペースの `alpha-repo-prod-build-2026-11-30.md` を参照。
- 経緯と移行計画: ワークスペースの `git-split-migration-plan-2026-11-30.md` を参照。
