# integrate.py — 定型統合スクリプト

ブランチ列車を main へ統合する定型作業を、便ではなくスクリプト実行で済ませるための道具（2026-12-03 の α統合の定型化）。**push は絶対にしない**（push は従来どおり別途承認）。

## 前提

- 対象リポジトリに git の作者情報（user.name／user.email）が設定されていること（本リポジトリは repo ローカル設定済み。新規クローンでは最初に設定する）。
- 作業ツリーに tracked な未コミット変更がないこと（あればスクリプトが開始前に止まる）。

## 使い方

```sh
# 事前に競合の見通しだけ知りたい時（作業ツリーは元に戻る）
python3 integrate.py --dry-run \
  --branches digfix-a,uncap-b,primal-c --final-version 3.6.6-alpha.98

# 実統合
python3 integrate.py \
  --branches digfix-a,uncap-b,primal-c --final-version 3.6.6-alpha.98 \
  [--resolve-file src/js/04-defs-trees.js=ours] \
  [--golden-cmd "node /path/to/golden-harness.mjs"]
```

- `--branches`: 統合する ref（ブランチ名でも SHA でも可）を順序どおりカンマ区切りで。横枝も列の適切な位置に入れる。
- `--final-version`: 統合後の版数。マージ後に同期5点（GAME_VERSION／manifest gameVersion／headers/<line>/buildver.txt／index.html LINE-BUILDVER／assets/debug.html EXPECTED_VERSION）が全てこの値と一致するか自動確認する。
- `--target`: 統合先ブランチ（既定 main）。`--line`: buildver のライン（既定 alpha）。
- `--golden-cmd`: ゴールデン照合の既存ハーネスをコマンド文字列で渡すと、dist 再ビルド後に実行する。省略時は SKIPPED と表示される。

## 自動で裁定してよい競合（これ以外は止まる）

1. **版数のみの競合**：競合ハンクの両側が版数文字列だけ違う場合、新しい版数の側を採用する。同期5点の版数上げが毎回ぶつかるのはこのパターン。
2. **`--resolve-file PATH=ours|theirs` で明示されたファイル**：そのファイルは指定側を丸ごと採用する。これは「ツリー定義は新しい形の側を正とする」（2026-12-03 の裁定）のような、**運用者が決めた**裁定を渡すための口。スクリプトが勝手に解釈することはない。

上記以外の競合が出たら、その場で止まり、マージを abort して競合ファイルとハンク内容を報告する。既に完了したマージは残るので、全体を戻す時は表示される復旧コマンド（`git reset --hard <開始コミット>`）を使う。

## マージ後に自動で走る確認

- 版数同期5点の最終確認
- `export.py` による dist 再ビルド（サイズと SHA-256 を表示）
- ゴールデン照合（`--golden-cmd` 指定時）
- リポジトリ形・dist 形の起動チェック（headless Chromium。dist 形はルート静的ファイル sw.js／manifest.webmanifest／icons を添えたステージングで確認）
- 要約表示：コミット範囲、変更ファイル数、各確認の合否

## 検証

2026-12-03 の実統合（alpha.88 → alpha.98、`0b2a1aa`）を使い捨てクローンで再生し、結果ツリーが手作業の統合と一致することを確認済み。詳細は開発側報告書 `integration-script-2026-12-03.md`。
