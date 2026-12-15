"use strict";
  /* ================================================================
     原初プロトタイプ（alpha.231 実装／alpha.232 調整）— α ライン専用の実験実装
     ----------------------------------------------------------------
     このファイルは α ライン専用の extras（headers/alpha/files.json
     の extraJs / extraCss）で、set-line.py がライン切替時に
     manifest へ機械的に付け外しする。β／本番のビルドには一切
     含まれない（42-alpha-cheat.js と同じ置き方）。
     本体側の受け口は typeof ガード付きの3点だけ：
       - 40-main-loop.js の tick → primalProtoTick(dt)
       - 36-offline.js の applyOffline → primalProtoSettleOffline(...)
       - 08-derived.js の finishProd → primalProtoPhiLog()
         （＋ 09-production.js の prodKey → primalProtoPhiKey()）
     状態は state.proto（defaultState のデフォルト補完で入る。
     移行ラッチは新設しない）にだけ持ち、転輪リセットの対象にも
     ならない（doAscend は名前付きフィールドしか戻さない）。

     ★暫定規則（プロトタイプ専用。本設計の決定ではない）：
       - 靄が晴れる条件は、当初は本設計の「限界突破の少し先」を
         暫定的に「limitBroken かつ ptree_entry 以外の原初掌握
         ノードを1つ以上所持」と読んでいた。alpha.259 で
         あけの決定により正式化され、条件は特例ノード「新たな魔力」
         （ptree_gate、限界突破の真上）の所持に差し替わった
         （末尾の alpha.259 注記参照）。旧規則で晴れていた
         セーブが ptree_gate 未所持なら段階1（靄）に戻る。
       - 効果の配線は第1段の仮置き：総影響 Φ が (1+Φ) として
         全生産に乗るだけ（finishProd への log 加算）。経路別の
         本配線・特殊効果は次の段の話で、ここには無い。
       - 通貨名「原初の魔力」、経路名・数値の単位はすべて仮置き。

     式は数式シミュレーション第2回（primal-formula-sim2）の
     較正点 P* の移植：時間の単位は「時間（h）」で、ゲームの
     tick dt（秒）を 1/3600 倍して同じ積分を回す。
       dx_i/dt = ( a_i + Σ_j w_{j→i}·I_j + u_i ) / R_i − μ·x_i
       I_i = A_i · r_i^γ,  r_i = x_i / S_i （飽和で頭打ち）
       R_i = R0_i · 2^(−caps)   （耐性：速度だけを落とし止めない）
       魔力生成 = g0 · (1 + φ·Φ),  Φ = Σ I_i
       飽和超過分は下流の辺へ 50% が spill する（sim2 と同じ）。
     較正点（alpha.231）：γ=3、φ=0.1、μ=0.05、speed=3.5、
     seep=3e-4、η=0.01、g0=1.0。caps=10 で発火約 8.25h の点。

     alpha.232 調整（あけ承認 2026-12-13）：「初到達は長く」の
     ため定数だけを締めた（式の形は不変）。新較正点は sim3 系の
     モデルにゲーム準拠の離散注ぎ（効率優先）を足した探索で選定：
       γ=3、φ=0.05、μ=0.025、speed=2.0、seep=3e-4、η=0.005、
       g0=0.5、R0 は全経路 ×2。
     caps=10・静的プロファイル・効率優先の注ぎで、潜伏 19h →
     点火 37h → 飽和 63h（sim3 主較正点の点火 20.05h＋弧 8.45h
     に対して初到達は約2倍の長さ）。caps<10 の自律相は Φ が
     ほぼ 0 のまま静かで、操作できる弧は caps≈10 から始まる
     （最初の10回の強制転輪は無操作が前提、という今朝の決定）。

     alpha.233（あけ指摘 2026-12-13）：靄の見せ方を直した。
     alpha.232 は「空のペインに数字だけ」だったが、あけの
     イメージは「本来の UI がそのまま在って、全体に霞が
     かかっている」。段階1では #ppMain を通常どおり描き、
     その上に霞レイヤー（ぼかし＋覆い）を重ねる。霞の下は
     形は在るが判読できず、操作も受け付けない（inert＋
     pointer-events 遮断）。鮮明に見えるのは、霞の上に浮く
     魔力の数字だけ——その数字は下の本来の値表示と同位置に
     重ねる。定数は alpha.232 のまま変更なし。

     alpha.237（あけ承認 2026-12-13）：霞の数字の書式だけを
     直した。本体の fmt は1未満を切り捨てるため、生成
     0.5/時 の現行定数では溜まり始めて約2時間、霞の数字が
     「0」のまま動かなかった。書式をペイン本体と同じ小数
     2桁（ppFmt）へ揃え、0.01 から増えていくのが見える
     ようにした。数値・生成・積分・解放後の表示は無変更。

     alpha.238（あけ承認 2026-12-13）：較正の物差しは限界
     突破前の靄の中（注ぎなし・自動のみ）。caps=5（梯子の
     途中）を前提に、発見起点で最初の跳ね（最初の経路の
     r=0.5）が約1時間になるよう、PP_SEEP を 3e-4→0.3、
     PP_R0 を sim2 基準の 0.5 倍へ下げた。注ぎ側
     （PP_ETA 等）は較正対象外。併せて霞を黒い靄へ
     （11-primal-proto.css）。さらに強制転輪（doCap）の
     たび魔力と充填をリセットする受け口 primalProtoOnCap
     を追加（較正の起点は周回開始＝リセット直後）。

     alpha.247（あけ決定 2026-12-13）：較正の物差しを
     caps=0（最初から）に差し替え。238 は caps=5 前提で、
     あけの実セーブ（caps=0）では 200 時間でも跳ねず、
     魔力の伸びも平坦で「暴走」に見えなかった。式の形は
     不変、定数のみ：PP_R0 は蔦だけ ÷40（靄相の自律流入
     で蔦が約1時間で弾ける速度）、他経路は ×32（解放後
     caps=10 の弧が分単位に崩れないための受け）、
     PP_PHI_FB は 0.05→0.3（魔力生成のフィードバックを
     強め、靄の中で数字の伸びが1時間のうちに目に見えて
     上に曲がるように）。sim 実測（自律・caps=0）：蔦の
     跳ね 1.10h、魔力は 1h で 0.61（5分増分が 0.025→
     0.045 へ加速）、Φ は 2h で 24.7 に達し、その後は
     蜂 11.3h・発掘 17.5h と長い尾を引く。解放後
     （caps=10・注ぎあり）の弧は点火→80% が約 3〜4.2h
     （政策依存）で sim3 家系の数時間級に戻る。

     alpha.259（あけ決定 2026-12-14）：靄の解放を「限界突破の
     次」に正式化。原初掌握ツリーの限界突破の真上に特例ノード
     「新たな魔力」（ptree_gate、価格5・仮置き）を新規挿入し
     （接続は entry → ptree_gate → r_soft）、晴れる条件を
     その所持に差し替えた。価格は力のノードではなく門の
     ノードとして小さく置く。旧暫定規則は廃止（上記参照）。

     alpha.261（あけ決定 2026-12-14）：果樹園パッシブを汚染
     経路から外し、経路は6つ（蔦／蜂／果樹園株／鳥／発掘／
     土壌）になった。あけの言葉では「パッシブは汚染先じゃ
     ない」——パッシブは生き物ではなく収穫の蓄積（記録と
     貯蔵）で、魔力を注いで満ちる対象ではない。汚染先は
     生き物と場だけにし、パッシブは「汚染が効いてくる
     通り道」として位置づけ直す：果樹園の汚染は株に入り、
     その影響はパッシブ側の通り道を通って外へ効く（第1段の
     仮配線では、株経路の影響が果樹園のチャネルを代表する）。
     付け替えの要点：
       - パッシブの影響の天井 40 は株へ統合（35→75）。
         Φmax = Σ PP_A = 245 は6経路でも維持し、上限を
         機械的に下げない（上限そのものの最終判断は強さの
         相対形と一体のため別途）。
       - 干渉行列は、パッシブ経由だった辺を株へ付け替えた
         （果樹園がハブである構造は株が引き継ぐ）。
       - セーブの x は経路の同一性で対応付ける（ppState）。
         旧形（長さ7）の [2] パッシブの充填は捨てられ、
         他の経路はそのまま引き継がれる。
     較正の物差し（靄段階 caps=0・無操作で蔦の跳ね ≈1時間、
     魔力の数値曲線、caps 梯子の単調性）は不変であることを
     シミュレーションと実機で再確認済み（報告書参照）。

     alpha.262（あけの原則 2026-12-14）：影響の配分を全体
     見直し。261 で株へ統合した結果、株の影響上限（75）が
     土壌（60）を抜いて最大になり、カスケード設計の「土壌は
     最後で最大」ともずれていた。あけの原則は「重いほど
     影響がデカくあるべき」——影響上限 A を規模 S への比例
     （A = k·S、k = 245/1120 = 0.21875、全経路共通）で組み
     直し、Φmax = ΣA = 245 は維持した。これで影響の順序は
     規模の順序そのものになり、土壌が最大に戻る。抵抗 R0 は
     点検のうえ不変（R0/S は蔦の物差し例外を除きほぼ一定で、
     跳ね順＝蔦が先・土壌が最後、も保たれる）。A 比例化で
     序盤の Φ が痩せて魔力の数値曲線が緩んだ分は、生成の
     フィードバック PP_PHI_FB を 0.3→0.4 へ上げて復旧した
     （sim 実測：caps=0・無操作で蔦の跳ね 1.10h 不変、魔力
     1h 0.606／2h 2.738／6h 22.25 で基準とほぼ一致、caps
     梯子は単調のまま）。中盤以降の Φ の伸びが緩やかに
     なる（影響が重い後段の経路へ寄った帰結）ことは開示の
     うえ受け入れた（報告書参照）。

     alpha.263（あけ決定 2026-12-14）：決定済み部品3件の実装。
       (1) 精霊経路の追加（兆し型）。経路は7つになり、カスケード
         の先頭に精霊が立つ（規模50、抵抗は蔦の半分＝最低）。
         精霊は「一番影響を受けやすく生産も弱い」存在で、役割は
         力ではなく兆し——真っ先に染まって見えるが、梯子全体は
         前倒ししない。そのために魔力発生（E）への寄与は全
         チャネルで PP_SPIRIT_EW = 0.15 に絞る：干渉行列の
         精霊の行、生成フィードバック（phiGen）、飽和超過の
         spill の3箇所に同じ係数がかかる。加えて精霊の行には
         土壌への直接の辺を置かない（土壌へは結線経由でのみ
         届く。直接の辺＋spill の取り分があると、靄段階
         caps=0 で最後の砦の土壌が 118h→28h に落ちる
         「点火装置」化したため。sim 実測：辺なし＋spill 絞りで
         土壌の跳ねは 116.7h と旧形とほぼ一致に戻る）。
         さらに精霊の分の生成寄与には最低保証の床
         PP_SPIRIT_FLOOR = 0.25 を置く（ベーシックインカム枠：
         基礎生成に加えて精霊の分は最低保証される、という
         あけのバランス。E の種の受け皿でもある）。
         影響上限は A = k·S を7経路で組み直し（k = 245/1170、
         ΣS = 1170、Φmax = 245 は維持。精霊 A ≈ 10.47 で最小、
         土壌は 87.5→83.76）。
       (2) 抵抗の caps 曲線を C 型へ：毎段半減（2^−caps）を
         「半減1回 → 以後 ×0.80/段」に替え、低下は caps=10 で
         止まって床（0.5×0.8^9 ≈ 0.0671 ≈ 1/14.9）になる。
         根拠は抵抗曲線の追試（C 型推奨：全段で内側均衡が立ち、
         caps=9 まで内側、caps=10 で先行群がほぼ満ち土壌が
         半分残る形）。caps=0 は倍率1で共通のため、靄段階の
         物差しには構造的に触らない。
       (3) 経路「発掘」の表示名を「地底」へ改名。発掘は行為の
         名前で、汚染先（生き物と場）の名前としては地底が
         正しい、というあけの指摘。本体の発掘システム側の
         呼称は変更しない。
     セーブの x は経路の同一性で対応付け（ppState）：旧々形
     （長さ7・パッシブ込み）は [2] を落として6経路形にし、
     6経路形は先頭に精霊（0）を足して7経路形にする。新形には
     rv=2 の印を付け、移行ラッチは持たず読み直しのたびに
     冪等に効く。物差しの再確認（sim＋実機）：caps=0・無操作で
     最初の跳ねは精霊 0.95h ≈ 1時間、蔦 1.10h は不変、魔力は
     1h 0.652／2h 2.879／6h 22.91（基準 0.606／2.738／22.25
     に対して +3〜8%、床と精霊の生成寄与による増分として
     開示）、caps 梯子は単調のまま。

     alpha.265（あけ決定 2026-12-15）：積分のコアをラフ式
     モデルへ入れ替え、「上限張り付き」を根本解消する。
     較正の正本は primal-core-sim-2026-12-14（定数表・退化
     条件）と primal-snowball-speed-sim-2026-12-14（雪だるま
     SPEED）。状態は充填量 x から充填率 r（0〜1）へ移行し、
     動態は
       dr_i/dt ＝ SPEED_eff × [ E/(R_i·S_i)·(1−r_i) − P_i·r_i ]
       E ＝ E0 ＋ k·Σ w_i·S_i·r_i（圧力。r から代数的に決まる）
       E0 ＝ k × S_精霊 × G0（精霊の床は導出形。定数直置きは
         「個体数の一律伸縮で r* 不変」の性質を壊すため禁止）
       SPEED_eff ＝ SPEED × (1 ＋ κ × Φ)（雪だるま：染まる
         ほど感染力が上がる。Φ は規模加重の平均充填）
     均衡 r* ＝ E ÷ (E＋P·R·S) は全 caps で内側（r*<1）に
     立ち、飽和したセーブからでも浄化が均衡まで引き戻す。
     張り付きは遠い終盤の地平として残るが、最初から張り付く
     ことはない（あけの線引き 2026-12-15）。κ は 1 から
     スタートし、将来は原初掌握ツリーで育てるパラメータ
     として ppKappa() の読み出し口に分離した（本便では
     proto.kappa 未設定＝1 固定）。抵抗の C 型曲線
     （ppCapsPow）と影響 A＝k·S の比例は不変。規模 S は
     設計値を錨に、既存量への連動を倍率バンド（×0.5〜×2）
     で丸めて実効規模にする（生値は入れない。較正メモ §6）。
     注ぎは局所圧の α 仮置き（攻撃項と同じ 1/(R·S) の効き
     方で (1−r) を掛ける形。注いでも 1 未満で止まり、全体も
     E のフィードバックで持ち上がる）。魔力ストックの生成は
     圧力 E に比例する形へ（生成 ＝ PP_GEN_K × E。これも
     α 仮置き：靄の中で数字が上に曲がる見え方を圧力側で
     担う）。生産への仮配線（Φ＝Σ A·r^γ、(1+Φ)）と Φmax
     245 は本便では変えない（相対形は別便）。
     較正の前提（あけ 2026-12-15）：素の系は最終強度では
     ない。均衡の深さ（床 caps=10 で全体 85%・土壌 0.694）
     は「掌握側パッシブ（κ の成長・抵抗低下・枷外し等）が
     後から乗る」余白を残した素の値として評価する。乗数の
     受け口は ppKappa()（κ）と ppKMult／ppResistMult／
     ppPMult／ppG0Mult（いずれも現時点では恒等）に分離し、
     掌握の段数はコアに埋め込まない（セット計算便の
     申し送り、2026-12-15）。
     セーブ移行：rv=3 の印を新設し、旧 x（充填量）を経路の
     同一性で r（充填率）へ読み替える（ppState、移行ラッチ
     は持たず冪等。旧々形・6経路形の組み替えも同じ経路で
     通す）。

     alpha.266（あけ決定 2026-12-15）：状態を比率 r から
     汚染個体数の絶対数 x へ戻す（絶対数化）。根拠は同日の
     あけの決定3件——「絶対数で効果量は計算してほしい」
     「そうしないと個体数増やすとデバフにしかならん」
     「森の成長を、原初の成長に数えるべき。個体数が鍵」。
     比率形では規模 S が侵食項の分母に入り、一律増は無意味・
     単独増は実害・減らすと強くなる逆転まで起きた（構造確認
     primal-core265-structure-check-2026-12-15 §5）。絶対数形
     では動態は
       dx_i/dt ＝ SPEED_eff × [ E/R_i·(1 − x_i/S_i) − P·x_i ]
       E ＝ E0 ＋ k·Σ w_i·x_i（汚染個体そのものが発生源）
     で、均衡 x*_i ＝ S_i·E/(E＋P·R_i·S_i) は比率形と同一の
     内側均衡（較正・物差しは不変）。新しく増えた個体は未染
     で入るため、個体急増の瞬間は比率 x/S が自然に下がる
     （希釈は実挙動）が、x 自体は減らず、均衡は規模に比例
     して上がる——個体増は燃料のまま。影響は実効規模に連動
     する絶対量 I_i ＝ (kA·S_eff,i)·r_i^γ（r_i ＝ x_i/S_eff,i）
     で計算し、表示からは固定分母「/245」を消した（Φmax の
     固定リテラルは廃止。天井は現在の個体数そのもの）。
     セーブ移行：rv=4 の印を新設し、rv=3 の r を設計規模
     PP_S との積で x に読み替える（汚染の実態は保存される。
     ppState、移行ラッチは持たず冪等。旧形の組み替えも同じ
     経路で通す）。

     alpha.267（あけ指摘 2026-12-15）：個体数連動の表示。
     「個体数が鍵」と決まったのに、連動が画面から読めな
     かったため、表示のみを足す（計算・バランスは不変）。
     各経路行の下段に「連動：〈連動元の実数量〉 → 規模
     ×〈バンド〉」の行を出し、合計の所に汚染個体数の合計
     ／規模の合計と全体充填を並べる。連動元の数量はゲーム
     内の表記設定に従う fmt() で描く（ppLinkSource。読みは
     ppLinkBand と同じ防御読み）。

     alpha.268（あけ承認 2026-12-15）：均衡の深さの再較正
     （比較メモ primal-fog-shallowness-options-2026-12-15 の
     推奨 B12）。変更は ppCapsPow の尾の単一ノブのみ：
     C型曲線の caps 2 以降の段ごとの乗率 ×0.80 → ×0.925
     （床 0.0671 → 0.2466）。あけの診断「充填が高すぎる」
     （軽い経路が 0.94〜0.995 に張り付き、住む深さに伸び
     しろが見えない）への対処で、浅くするのは天井でなく
     均衡の置き方。caps=0 の錨（全体均衡 ≈0.099・精霊の
     跳ね ≈1h）と物差し・靄の体験・セーブ形式は不変で、
     caps=10 の素の均衡は全体 0.578・土壌 0.292 へ浅く
     なり、掌握段階の段差も広がる（飽和は試練側に残る）。
     既存セーブの充填は状態の書き換えではなく、系の動態
     （浄化）で新しい均衡へ寄っていく（移行・ラッチなし）。
     ================================================================ */
  var PP_NAMES = ['精霊', '蔦', '蜂', '果樹園株', '鳥', '地底', '土壌'];
  var PP_LINK_LABEL = ['精霊のパッシブ', '巡り', '蜂の数', '株数', '鳥の数', '到達深度', '土の層数']; /* 連動元の表示名（alpha.267）。実数量の読みは ppLinkSource */
  var PP_COLORS = ['#9d8bd0', '#4caf7d', '#e0a92e', '#a3b18a', '#5aa9e6', '#b08968', '#8a6d4f'];
  var PP_S = [50, 100, 120, 150, 200, 150, 400];       /* 規模（設計値）：経路ごとの個体数の錨（alpha.263：精霊50を先頭に追加、ΣS = 1170）。実効規模は連動バンドで丸める（ppScaleEff） */
  var PP_KA = 245 / 1170; /* 影響の比例係数 kA：I_i ＝ (kA·S_eff,i)·r_i^γ。alpha.266 で絶対数化——天井は設計規模で固定せず実効規模に連動させる（満ちたときの影響は kA·S_eff で、森が育てば天井も上がる）。設計規模では Σ kA·S ＝ 245（旧 Φmax と同値だが、もはや固定分母ではない） */
  var PP_GAMMA = 3; /* Φ（表示・生産仮配線）の r 冪。コア入れ替え（alpha.265）でも仮配線は不変 */
  /* ---- ラフ式コアの定数（alpha.265、較正の正本は
     primal-core-sim-2026-12-14 §2） ---- */
  var PP_R0 = [0.25, 0.50, 1.00, 1.20, 2.00, 1.50, 3.00]; /* 耐性の初期値 R0（精霊が最低でカスケードの先頭、土壌が最大）。実効抵抗は R0 × ppCapsPow()（C型曲線） */
  var PP_WGT = [0.15, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];   /* 圧力 E への寄与 w（精霊だけ 0.15 に絞る＝兆し型。alpha.263 の PP_SPIRIT_EW の後継） */
  var PP_CORE_K = 0.19;    /* 圧力の発生係数 k（E の上限は E0＋k·ΣwS で有限。勝手に上げない——較正メモ §5） */
  var PP_FLOOR_G0 = 0.21;  /* 精霊の床の導出係数 G0：E0 ＝ PP_CORE_K × S_精霊（実効） × PP_FLOOR_G0 */
  var PP_P = 1.0;          /* 浄化力 P（全経路一律。経路差・成長は未決——較正メモ §8） */
  var PP_SPEED_CORE = 5.41; /* 原初専用の時間定数 SPEED（/時）。caps=0・ゼロ開始で精霊の跳ね＝1.00h（κ=0）に較正済み */
  var PP_KAPPA0 = 1;       /* 雪だるま係数 κ の初期値（あけ決定：1 からスタートし、原初掌握で育てる。読み出し口は ppKappa()） */
  var PP_GEN_K = 0.25;     /* 魔力ストック生成 ＝ PP_GEN_K × E（/時）。E0≈2.0 のとき 0.5/時＝旧基礎生成に一致する α 仮置き */
  var PP_POUR_ETA = 0.05;  /* 注ぎの写像の効率（α 仮置き）：Δr ＝ ストック × PP_POUR_ETA / (R·S) × (1−r) */
  /* 個体数の連動の錨（alpha.265、較正メモ §6）：実効規模は
     設計 S × バンド倍率（連動先／錨を ×0.5〜×2 に丸める）。
     錨は参照セーブ（2026-12-14 alpha.255 書き出し）の実数に
     置いた α 仮置き。連動先は [精霊=passive.spirit、
     蔦=log10(vine.web)、蜂=bee.bees、株=fruit.plants の株数、
     鳥=bird.birds、地底=dig.depth（到達深度＝恒常カウンタ、
     コード確認済み）、土壌=soil.level]。 */
  var PP_LINK_REF = [776, 5.48, 3934, 8, 665, 3, 231919];

  /* ---------- 状態（防御的に読み直す：保存形が崩れても 0 に戻す） ---------- */
  function ppState(){
    var p = state.proto;
    if(!p || typeof p !== 'object') p = state.proto = { x: [0, 0, 0, 0, 0, 0, 0], magic: 0, lastT: 0, dbgStage: 0, rv: 4 };
    /* 経路の同一性での対応付け（alpha.261 で導入、263 で7経路形、
       265 で充填率形、266 で絶対数形へ拡張）。インデックスでは
       なく経路の同一性で引き継ぐ。印 rv=4 が現行形（7経路の
       汚染個体数 x＝絶対数）。
       rv=3（alpha.265）の r は設計規模 PP_S との積で x に読み
       替える（x ＝ r × PP_S。汚染の実態はそのまま保存される）。
       rv=2（alpha.261〜264）の x は現行順の充填量なので絶対量
       としてそのまま引き継げる。印が無い旧形は2段で組み替える：
       旧々形（長さ7・パッシブ込み）は [2]（果樹園パッシブ）を
       取り除いて6経路形にし、6経路形は先頭に精霊（新規＝0）を
       足して7経路の充填量にする（充填量は絶対量なので、その
       まま現行形の x になる）。移行ラッチは持たず、読み直しの
       たびに冪等に効く（組み替え後は rv=4 が立つので再適用
       されない）。 */
    if(p.rv !== 4){
      var nx = null, i;
      if(p.rv === 3 && Array.isArray(p.r)){
        nx = [0, 0, 0, 0, 0, 0, 0];
        for(i = 0; i < 7; i++){
          var rv3 = Number(p.r[i]);
          nx[i] = isFinite(rv3) ? Math.min(Math.max(rv3, 0), 1) * PP_S[i] : 0;
        }
      } else if(Array.isArray(p.x)){
        if(p.rv === 2) nx = p.x.slice(0, 7);
        else if(p.x.length === 7) nx = [0, p.x[0], p.x[1], p.x[3], p.x[4], p.x[5], p.x[6]];
        else if(p.x.length === 6) nx = [0, p.x[0], p.x[1], p.x[2], p.x[3], p.x[4], p.x[5]];
      }
      p.x = [0, 0, 0, 0, 0, 0, 0];
      if(nx) for(i = 0; i < 7; i++){
        var av = Number(nx[i]);
        p.x[i] = isFinite(av) && av > 0 ? av : 0;
      }
      delete p.r;
      p.rv = 4;
    }
    if(!Array.isArray(p.x) || p.x.length !== 7) p.x = [0, 0, 0, 0, 0, 0, 0];
    for(var j = 0; j < 7; j++){
      var v = Number(p.x[j]);
      p.x[j] = isFinite(v) && v > 0 ? v : 0;
    }
    if(!(typeof p.magic === 'number' && isFinite(p.magic) && p.magic >= 0)) p.magic = 0;
    if(!(typeof p.lastT === 'number' && isFinite(p.lastT) && p.lastT >= 0)) p.lastT = 0;
    if(!(p.dbgStage === 1 || p.dbgStage === 2 || p.dbgStage === 3)) p.dbgStage = 0;
    return p;
  }

  /* ---------- 段階：0=未発見（タブ無し） / 1=？？？（靄） / 2=解放 ---------- */
  var ppStageCache = { sig: null, stage: 0 };
  function ppStage(){
    var p = ppState();
    var own = 0;
    if(state.primal) own += Object.keys(state.primal).length;
    if(state.primalLv) own += Object.keys(state.primalLv).length;
    var sig = p.dbgStage + '|' + own + '|' + (state.limitBroken ? 1 : 0) + '|' +
      ((state.stats && (state.stats.primalDiscovered || state.stats.primalBought)) ? 1 : 0);
    if(ppStageCache.sig === sig) return ppStageCache.stage;
    var st;
    if(p.dbgStage === 3) st = 0;
    else if(p.dbgStage === 2) st = 2;
    else if(p.dbgStage === 1) st = 1;
    else if(!(state.stats && (state.stats.primalDiscovered || state.stats.primalBought))) st = 0;
    else if(ppOwnsGate()) st = 2; /* 解放条件：特例ノード「新たな魔力」の所持（あけ決定 2026-12-14、ヘッダ参照） */
    else st = 1;
    ppStageCache.sig = sig; ppStageCache.stage = st;
    return st;
  }
  /* 解放条件（あけ決定 2026-12-14）：特例ノード「新たな魔力」
     （ptree_gate）の所持。ワンショットノードなので所有は
     state.primal 側にだけ立つ。 */
  function ppOwnsGate(){
    return !!(state.primal && state.primal['ptree_gate']);
  }

  /* ---------- 派生値 ---------- */
  /* Φ（表示・生産仮配線）：Σ (kA·S_eff,i)·r_i^γ、ただし
     r_i ＝ x_i / S_eff,i（alpha.266 で絶対数化：影響の天井は
     実効規模に連動し、固定分母は持たない）。仮配線 (1+Φ) の
     形自体は不変——変わるのは影響の読み方だけ。魔力生成は
     Φ でなく圧力 E 側。 */
  function ppInfluence(p, Se){
    if(!Se) Se = ppScaleEff();
    var I = [], phi = 0;
    for(var i = 0; i < 7; i++){
      var r = Se[i] > 0 ? Math.min(Math.max(p.x[i] / Se[i], 0), 1) : 0;
      var v = PP_KA * Se[i] * Math.pow(r, PP_GAMMA);
      I.push(v); phi += v;
    }
    return { I: I, phi: phi };
  }
  /* 比率の読み（表示のバー・補助表示用）：r_i ＝ x_i / S_eff,i */
  function ppRatio(p, Se, i){
    return Se[i] > 0 ? Math.min(Math.max(p.x[i] / Se[i], 0), 1) : 0;
  }
  function primalProtoPhi(){
    if(ppStage() < 2) return 0;
    return ppInfluence(ppState()).phi;
  }
  /* finishProd の受け口：(1+Φ) の log10。未解放・Φ=0 では 0。 */
  function primalProtoPhiLog(){
    var phi = primalProtoPhi();
    return phi > 0 ? Math.log10(1 + phi) : 0;
  }
  /* prodKey の受け口：Φ が動いたら生産キャッシュが切れるための指紋。 */
  function primalProtoPhiKey(){
    if(ppStage() < 2) return '';
    return 'pp' + (Math.round(primalProtoPhi() * 1000) / 1000);
  }
  /* 抵抗の caps 倍率 m_C（alpha.263 で C 型曲線へ）：半減1回 →
     以後 ×0.80/段、低下は caps=10 で止まって床
     0.5×0.8^9 ≈ 0.0671（≈1/14.9）。旧形は毎段半減（2^−caps）。
     caps=0 では 1（靄段階の物差しには触らない）。
     alpha.265 のコアでは実効抵抗 R_i ＝ PP_R0[i] × m_C として
     使う。掌握側の抵抗低下パッシブが将来乗る場合の単一点は
     ここ（この倍率への乗算）になる。
     alpha.268（あけ承認 2026-12-15、均衡の深さの再較正 B12）：
     尾を ×0.80 → ×0.925 へ緩める単一ノブ変更（床は
     0.5×0.925^9 ≈ 0.2466）。caps=0 は倍率 1 のままで錨
     （全体均衡 ≈0.099・精霊の跳ね ≈1h）は不変、caps=10 の
     素の均衡は全体 0.850 → 0.578（土壌 0.694 → 0.292）へ
     浅くなり、軽い経路が 0.99 の張り付きから外れる。梯子は
     全段で単調に深まる（段差 .023 以上）。根拠は比較メモ
     primal-fog-shallowness-options-2026-12-15 の推奨案。 */
  function ppCapsPow(){
    var caps = (state.stats && state.stats.caps) || 0;
    if(caps <= 0) return 1;
    var c = Math.min(caps, 10);
    return 0.5 * Math.pow(0.925, c - 1);
  }

  /* ---------- 個体数の連動（実効規模） ---------- */
  /* 実効規模 S_eff ＝ 設計 S × バンド倍率。バンドは連動先の
     基準値比を ×0.5〜×2 に丸めたもの（較正メモ §6：生値を
     そのまま S に入れない。偏りで充填の読みが薄まる／小さい
     経路が跳ぶ、への歯止め）。読み取りは防御的に行い、相手の
     系が未開始・欠落なら比 0 → 床の 0.5 になる。 */
  function ppLinkBand(){
    function band(v, ref){ if(!(v > 0)) return 0.5; var q = v / ref; return q < 0.5 ? 0.5 : (q > 2 ? 2 : q); }
    var b = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    try { b[0] = band(state.passive ? Number(state.passive.spirit) || 0 : 0, PP_LINK_REF[0]); } catch(e){}
    try { var w = state.vine && state.vine.web; var lg = (w && isFinite(w.e) && w.m > 0) ? (w.e + Math.log10(w.m)) : 0; b[1] = band(lg, PP_LINK_REF[1]); } catch(e){}
    try { b[2] = band(state.bee ? Number(state.bee.bees) || 0 : 0, PP_LINK_REF[2]); } catch(e){}
    try { var pl = (state.fruit && Array.isArray(state.fruit.plants)) ? state.fruit.plants.filter(function(x){ return !!x; }).length : 0; b[3] = band(pl, PP_LINK_REF[3]); } catch(e){}
    try { b[4] = band(state.bird ? Number(state.bird.birds) || 0 : 0, PP_LINK_REF[4]); } catch(e){}
    try { b[5] = band(state.dig ? Number(state.dig.depth) || 0 : 0, PP_LINK_REF[5]); } catch(e){}
    try { b[6] = band(state.soil ? Number(state.soil.level) || 0 : 0, PP_LINK_REF[6]); } catch(e){}
    return b;
  }
  function ppScaleEff(){
    var b = ppLinkBand(), s = [];
    for(var i = 0; i < 7; i++) s.push(PP_S[i] * b[i]);
    return s;
  }
  /* 連動元の実数量の表示（alpha.267）：ppLinkBand と同じ
     防御読みで実値を取り、ゲーム内の表記設定に従う fmt()
     で描く。蔦だけは巡り（vine.web の BN）をそのまま渡す。 */
  function ppLinkSource(i){
    try {
      switch(i){
        case 0: return fmt(state.passive ? Number(state.passive.spirit) || 0 : 0);
        case 1: return fmt((state.vine && state.vine.web) || 0);
        case 2: return fmt(state.bee ? Number(state.bee.bees) || 0 : 0);
        case 3: return fmt((state.fruit && Array.isArray(state.fruit.plants)) ? state.fruit.plants.filter(function(x){ return !!x; }).length : 0);
        case 4: return fmt(state.bird ? Number(state.bird.birds) || 0 : 0);
        case 5: return fmt(state.dig ? Number(state.dig.depth) || 0 : 0);
        case 6: return fmt(state.soil ? Number(state.soil.level) || 0 : 0);
      }
    } catch(e){}
    return '0';
  }

  /* ---------- ラフ式コア（alpha.265） ---------- */
  /* 圧力 E：汚染個体（w·x の加重和。265 の w·S·r と同一）が発生源で、精霊の床
     E0 が種になる。E0 は必ず導出形（k × S_精霊（実効） × G0）
     ——定数直置きは一律伸縮での r* 不変性を壊す（較正メモ §5）。 */
  function ppPressure(p, Se){
    var kEff = PP_CORE_K * ppKMult();
    var e = kEff * Se[0] * PP_FLOOR_G0 * ppG0Mult();
    for(var i = 0; i < 7; i++) e += kEff * PP_WGT[i] * p.x[i];
    return e;
  }
  /* 雪だるま係数 κ の読み出し口：将来は原初掌握ツリーが
     state.proto.kappa を育てる（あけ決定：1 からスタートして
     掌握で育てる）。未設定なら初期値 PP_KAPPA0。転輪リセット
     （primalProtoOnCap）は kappa に触らない。 */
  function ppKappa(){
    var p = state.proto;
    return (p && typeof p.kappa === 'number' && isFinite(p.kappa) && p.kappa >= 0) ? p.kappa : PP_KAPPA0;
  }
  /* 掌握パッシブの乗数の受け口（2026-12-15 のセット計算の
     申し送り）：素（M0）の較正はそのままに、掌握側が後から
     乗せる乗数の入口だけを用意する。現時点では全て恒等（1）
     で、掌握の段数そのものはコアに埋め込まない。深さの主軸は
     k（ppKMult）、抵抗は経路別（ppResistMult）、浄化 P と床
     G0 にもそれぞれ受け口を置く。κ は上の ppKappa() が
     受け口（速さだけのレバーで、均衡は動かさない）。 */
  function ppKMult(){ return 1; }
  function ppPMult(){ return 1; }
  function ppG0Mult(){ return 1; }
  function ppResistMult(i){ return 1; }
  /* 1ステップ：E を凍結した指数積分（線形化した各経路の厳密解）。
     無条件安定で、固定点は真の均衡 r* そのもの（刻み幅に
     依らない）。較正側の RK4 との一致は sim で確認済み
     （跳ね時刻の差は刻み 0.002h で 1% 級）。 */
  function ppStepCore(p, dtH, Se, capsPow, kappa){
    var E = ppPressure(p, Se);
    p.magic += PP_GEN_K * E * dtH;
    var sSum = 0, xSum = 0, i;
    for(i = 0; i < 7; i++){ sSum += Se[i]; xSum += p.x[i]; }
    var phiFill = sSum > 0 ? Math.min(Math.max(xSum / sSum, 0), 1) : 0;
    var se = PP_SPEED_CORE * (1 + kappa * phiFill);
    var pEff = PP_P * ppPMult();
    for(i = 0; i < 7; i++){
      /* dx/dt ＝ se × [ E/R_i·(1 − x/S_i) − P·x ] は x の線形
         ODE：定数項 a ＝ se·E/R_i、減衰 b ＝ se·(E/(R_i·S_i)＋P)。
         固定点 eq ＝ a/b ＝ S_i·E/(E＋P·R_i·S_i) は比率形の
         均衡 r* に規模を掛けたもので、内側（< S_i）に立つ。 */
      var Ri = PP_R0[i] * capsPow * ppResistMult(i);
      var a = se * E / Ri;
      var bq = se * (E / (Ri * Se[i]) + pEff);
      var eq = a / bq;
      var nv = eq + (p.x[i] - eq) * Math.exp(-bq * dtH);
      p.x[i] = isFinite(nv) && nv > 0 ? nv : 0;
    }
  }
  function ppIntegrate(p, hours){
    if(!(hours > 0)) return;
    var Se = ppScaleEff(), capsPow = ppCapsPow(), kappa = ppKappa(), left = hours;
    while(left > 1e-9){
      var dtH = Math.min(0.002, left);
      ppStepCore(p, dtH, Se, capsPow, kappa);
      left -= dtH;
    }
  }

  /* ---------- 本体からの受け口 ---------- */
  /* tick（40-main-loop.js）：森の時計 dt（秒）で進める。
     alpha.232：仮解放（段階1）の間も積分だけは回す——靄の中で
     魔力の数字が溜まっていくのが仮解放の見せ方（あけ決定
     2026-12-13）。効果（生産への Φ）と操作（注ぐ）は従来どおり
     解放後（段階2）だけに限る。未発見（段階0）の間は到達済み
     時刻だけを今に合わせ、発見した瞬間から数える。 */
  function primalProtoTick(dt){
    var p = ppState();
    if(ppStage() < 1){ p.lastT = Date.now(); return; }
    if(p.lastT === 0) p.lastT = Date.now();
    ppIntegrate(p, dt / 3600);
    p.lastT = Date.now();
  }
  /* オフライン（36-offline.js の applyOffline）：不在スパン
     [endMs−elapsedSec, endMs) を受ける。既に lastT まで積分
     済みの分は差し引くので、起動時精算と下の起動時キャッチ
     アップが重なっても二重計上にはならない。精算量は本体の
     オフライン上限（offlineCapSec）に揃える。 */
  function primalProtoSettleOffline(elapsedSec, endMs){
    var p = ppState();
    if(ppStage() < 1){ if(endMs > p.lastT) p.lastT = endMs; return; }
    var from = Math.max(p.lastT || 0, endMs - elapsedSec * 1000);
    var todo = Math.max(0, (endMs - from) / 1000);
    var cap = (typeof offlineCapSec === 'function') ? offlineCapSec() : todo;
    if(todo > 0) ppIntegrate(p, Math.min(todo, cap) / 3600);
    if(endMs > p.lastT) p.lastT = endMs;
  }

  /* doCap 受け口（17-ceiling.js から typeof ガードで呼ばれる、
     alpha.238・あけ決定 2026-12-13）：強制転輪のたびに魔力
     ストックと全経路の充填をリセットし、汚染は周回ごとに
     ゼロから始まる。発見状態・段階（？？？／解放）などの
     フラグはリセットしない。任意転輪（限界突破後）でも
     リセットするかは未定のため、doAscend には結線しない。 */
  function primalProtoOnCap(){
    var p = ppState();
    p.x = [0, 0, 0, 0, 0, 0, 0];
    p.magic = 0;
    p.lastT = Date.now();
    ppRender();
  }

  /* ---------- 注ぐ（プレイヤー操作） ---------- */
  /* 写像は α 仮置き（alpha.265、266 で絶対数形）：ストック
     全量を局所圧として攻撃項と同じ効き方で
     Δx ＝ ストック × PP_POUR_ETA / R_i × (1 − x_i/S_i) に
     変換する（265 の Δr 形に規模を掛けた等価形）。(1 − x/S)
     を掛けるため注いでも規模未満で止まり、均衡を超えた分は
     浄化が引き戻す。E のフィードバックで全体も持ち上がる
     前提（較正メモ §5 の Q の読みと同じ）。 */
  function ppPour(i){
    var p = ppState();
    if(ppStage() < 2) return;
    var Se = ppScaleEff();
    var r = ppRatio(p, Se, i);
    if(r >= 0.999){ toast('その経路はもう満ちているわ'); return; }
    if(!(p.magic > 0)){ toast('原初の魔力がまだ溜まっていないわ'); return; }
    var before = p.x[i];
    var dx = p.magic * PP_POUR_ETA / (PP_R0[i] * ppCapsPow() * ppResistMult(i)) * (1 - r);
    p.magic = 0;
    p.x[i] = Math.min(p.x[i] + dx, Se[i] * 0.999999);
    toast('🧪 原初：' + PP_NAMES[i] + ' へ魔力を注いだ（共鳴 +' + ppNum(p.x[i] - before) + '）');
    ppRender();
    if(typeof saveGame === 'function') saveGame(true);
  }

  /* ---------- 画面（タスクバーボタン＋ドロワーペインを自前で建てる） ---------- */
  var ppEls = null;
  function ppBuildDom(){
    if(document.getElementById('pane-primalproto')) return;
    var inner = document.querySelector('.taskbar-inner');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'task-btn';
    btn.id = 'taskPrimalProto';
    btn.setAttribute('data-panel', 'primalproto');
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.style.display = 'none';
    btn.textContent = '？？？';
    btn.addEventListener('click', function(){ openPanel('primalproto'); ppRender(); });
    /* alpha.257 （あけ決定 2026-12-14): 原初のタブは最右ではなく
       蔦と自然転輪の間。自然転輪ボタン（#taskAsc）の直前に挿す。
       実名（原初）になった後も同じ位置。 */
    var ascBtn = document.getElementById('taskAsc');
    if(inner){
      if(ascBtn && ascBtn.parentNode === inner) inner.insertBefore(btn, ascBtn);
      else inner.appendChild(btn);
    }
    var body = document.getElementById('panelDrawerBody');
    var pane = document.createElement('div');
    pane.className = 'drawer-pane';
    pane.id = 'pane-primalproto';
    pane.setAttribute('data-title', '？？？');
    pane.innerHTML =
      '<div class="shop proto-wrap">' +
        '<h2><span id="ppTitle">？？？</span><span class="proto-badge">αプロトタイプ</span></h2>' +
        /* 段階1（靄）でも #ppMain は通常どおり描く。その全体に
           霞レイヤー（#ppFogLayer）を重ね、魔力の数字
           （#ppFogNum）だけを霞の上に浮かせる（alpha.233）。 */
        '<div class="proto-stage" id="ppStage">' +
          '<div id="ppMain" style="display:none;">' +
            '<p class="note">得体のしれない何かが、森の結線を伝って広がっていく気がする。魔力は使わなくても少しずつ染み出し、注げば急に進む。（仮配線：総影響 Φ が生産 ×(1+Φ) に乗っている）</p>' +
            '<div class="proto-magicrow"><span>原初の魔力</span><b id="ppMagic">0</b></div>' +
            '<p class="note" id="ppGen"></p>' +
            '<div class="proto-magicrow"><span>総影響 Φ</span><b id="ppPhi">0</b></div>' +
            '<p class="note" id="ppMult"></p>' +
            '<div class="proto-magicrow"><span>共鳴個体数</span><b id="ppPop">0</b></div>' +
            '<p class="note" id="ppPopNote"></p>' +
            '<div id="ppPaths"></div>' +
          '</div>' +
          '<div class="proto-foglayer" id="ppFogLayer" style="display:none;"></div>' +
          '<div class="proto-fognum" id="ppFogNum" style="display:none;">0</div>' +
        '</div>' +
        '<div class="proto-debug" id="ppDebug"></div>' +
      '</div>';
    if(body) body.appendChild(pane);
    /* 経路の行（建てて使い回す） */
    var paths = document.getElementById('ppPaths');
    var rows = [];
    PP_NAMES.forEach(function(name, i){
      var row = document.createElement('div');
      row.className = 'proto-row';
      row.innerHTML =
        '<div class="proto-row-head"><span>' + name + '</span>' +
        '<span class="proto-row-nums"></span>' +
        '<button type="button" class="btn proto-pour">注ぐ</button></div>' +
        '<div class="proto-row-link"></div>' +
        '<div class="pbar"><div style="width:0%;background:' + PP_COLORS[i] + ';"></div></div>';
      row.querySelector('.proto-pour').addEventListener('click', function(){ ppPour(i); });
      paths.appendChild(row);
      rows.push({ nums: row.querySelector('.proto-row-nums'), link: row.querySelector('.proto-row-link'), fill: row.querySelector('.pbar > div'), bar: row.querySelector('.pbar'), btn: row.querySelector('.proto-pour') });
    });
    /* デバッグ（α検証用：段階の強制と時間の早回し） */
    var dbg = document.getElementById('ppDebug');
    dbg.innerHTML =
      '<p class="proto-debug-title">🧪 α検証用（プロトタイプ）</p>' +
      '<div class="proto-debug-row"><span>段階：</span><span id="ppDbgStage"></span></div>' +
      '<div class="proto-debug-row">' +
        '<button type="button" class="btn" data-ppstage="0">自動</button>' +
        '<button type="button" class="btn" data-ppstage="1">？？？に固定</button>' +
        '<button type="button" class="btn" data-ppstage="2">解放に固定</button>' +
        '<button type="button" class="btn" data-ppstage="3">隠す</button>' +
      '</div>' +
      '<div class="proto-debug-row">' +
        '<button type="button" class="btn" data-ppadv="600">+10分</button>' +
        '<button type="button" class="btn" data-ppadv="3600">+1時間</button>' +
        '<button type="button" class="btn" data-ppadv="21600">+6時間</button>' +
        '<button type="button" class="btn" id="ppDbgReset">状態リセット</button>' +
      '</div>';
    dbg.querySelectorAll('[data-ppstage]').forEach(function(b){
      b.addEventListener('click', function(){
        var p = ppState();
        p.dbgStage = Number(b.getAttribute('data-ppstage')) || 0;
        ppStageCache.sig = null;
        if(ppStage() >= 2 && p.lastT === 0) p.lastT = Date.now();
        ppSyncChrome(); ppRender();
        toast('🧪 原初プロトタイプ：段階の強制を「' + b.textContent + '」にしたわ');
      });
    });
    dbg.querySelectorAll('[data-ppadv]').forEach(function(b){
      b.addEventListener('click', function(){
        var p = ppState();
        if(ppStage() < 1){ toast('まだ何も無いわ'); return; }
        ppIntegrate(p, (Number(b.getAttribute('data-ppadv')) || 0) / 3600);
        p.lastT = Date.now();
        ppRender();
        if(typeof saveGame === 'function') saveGame(true);
        toast('🧪 原初プロトタイプ：時間を進めたわ');
      });
    });
    document.getElementById('ppDbgReset').addEventListener('click', function(){
      var p = ppState();
      p.x = [0, 0, 0, 0, 0, 0, 0]; p.magic = 0; p.lastT = Date.now();
      ppRender();
      if(typeof saveGame === 'function') saveGame(true);
      toast('🧪 原初プロトタイプ：充填と魔力をリセットしたわ');
    });
    ppEls = { rows: rows };
  }
  function ppFmt(v, d){
    var m = Math.pow(10, d);
    return String(Math.round(v * m) / m);
  }
  /* 絶対数の表示（汚染個体数・規模用）：桁で小数桁を落とす */
  function ppNum(v){
    if(!(v > 0)) return '0';
    return ppFmt(v, v < 10 ? 2 : (v < 100 ? 1 : 0));
  }
  function ppRender(){
    var pane = document.getElementById('pane-primalproto');
    if(!pane || !ppEls) return;
    var st = ppStage(), p = ppState();
    var fogged = st === 1;
    document.getElementById('ppTitle').textContent = st === 2 ? '原初' : '？？？';
    /* 段階1（靄）でも本来の UI はそのまま描く（alpha.233）。
       霞レイヤーが全体を覆い、#ppMain は inert＋ぼかしで
       判読も操作もできない。鮮明なのは霞の上の数字だけ。 */
    var main = document.getElementById('ppMain');
    main.style.display = st >= 1 ? '' : 'none';
    document.getElementById('ppStage').classList.toggle('proto-fogged', fogged);
    document.getElementById('ppFogLayer').style.display = fogged ? '' : 'none';
    var fogNum = document.getElementById('ppFogNum');
    fogNum.style.display = fogged ? '' : 'none';
    main.inert = fogged;
    if(fogged) main.setAttribute('aria-hidden', 'true'); else main.removeAttribute('aria-hidden');
    var dbgStage = document.getElementById('ppDbgStage');
    if(dbgStage) dbgStage.textContent = ['自動', '？？？に固定', '解放に固定', '隠す'][p.dbgStage || 0] + '（現在：' + ['未発見', '？？？', '解放'][st] + '）';
    if(st < 1) return;
    var band = ppLinkBand();
    var Se = PP_S.map(function(s, i){ return s * band[i]; });
    var inf = ppInfluence(p, Se);
    document.getElementById('ppMagic').textContent = ppFmt(p.magic, 2);
    document.getElementById('ppGen').textContent = '生成 ' + ppFmt(PP_GEN_K * ppPressure(p, Se), 2) + ' /時（広がりとともに加速している）';
    document.getElementById('ppPhi').textContent = ppFmt(inf.phi, 2);
    document.getElementById('ppMult').textContent = '仮配線：全生産 ×' + ppFmt(1 + inf.phi, 2);
    /* 個体数の全体像（alpha.267）：汚染個体数の合計と規模の
       合計を Φ と並べて出す。規模は連動で動くため、合計も
       森の成長に付いて伸びる。 */
    var xSum = 0, sSum = 0;
    for(var si = 0; si < 7; si++){ xSum += p.x[si]; sSum += Se[si]; }
    document.getElementById('ppPop').textContent = ppNum(xSum) + ' ／ 規模 ' + ppNum(sSum);
    document.getElementById('ppPopNote').textContent = '全体の充填 ' + ppFmt(sSum > 0 ? xSum / sSum * 100 : 0, 1) + '%（規模は森の個体数に連動している）';
    ppEls.rows.forEach(function(row, i){
      var r = ppRatio(p, Se, i);
      row.nums.textContent = '共鳴 ' + ppNum(p.x[i]) + ' ／ 規模 ' + ppNum(Se[i]) + '（充填 ' + ppFmt(r * 100, 1) + '%）／ 影響 ' + ppFmt(inf.I[i], 1);
      row.link.textContent = '連動：' + PP_LINK_LABEL[i] + ' ' + ppLinkSource(i) + ' → 規模 ×' + ppFmt(band[i], 2);
      row.fill.style.width = (r * 100) + '%';
      row.bar.classList.toggle('pbar-done', r >= 0.999);
      row.btn.disabled = fogged || !(p.magic > 0) || r >= 0.999;
    });
    if(fogged){
      /* 霞の上に浮く数字は魔力だけ（あけ決定 2026-12-13）。
         書式はペイン本体と同じ小数2桁（ppFmt）。本体の fmt は
         1未満を切り捨てるため、生成 0.5/時 では溜まり始めて
         約2時間「0」のまま動かず、「溜まっていくのが見える」
         という意図に反した（alpha.237 で修正、あけ承認）。
         置き場所は、霞の下にある本来の値表示（#ppMagic）の
         真上——同じ数字が、霞の下では霞み、上では読める。 */
      fogNum.textContent = ppFmt(p.magic, 2);
      var stageEl = document.getElementById('ppStage');
      var magicEl = document.getElementById('ppMagic');
      var sr = stageEl.getBoundingClientRect(), mr = magicEl.getBoundingClientRect();
      if(sr.width > 0 && mr.width > 0){
        fogNum.style.top = Math.round(mr.top - sr.top - 3) + 'px';
        fogNum.style.right = Math.round(sr.right - mr.right) + 'px';
      }
    }
  }
  /* タスクバーの出し分けと、開いている間の再描画（500ms） */
  function ppSyncChrome(){
    var st = ppStage();
    var btn = document.getElementById('taskPrimalProto');
    if(btn){
      btn.style.display = st === 0 ? 'none' : '';
      btn.textContent = st === 2 ? '原初' : '？？？';
    }
    var pane = document.getElementById('pane-primalproto');
    if(pane) pane.setAttribute('data-title', st === 2 ? '原初' : '？？？');
    if(st === 0 && typeof openPanelKey !== 'undefined' && openPanelKey === 'primalproto' && typeof closePanelDrawer === 'function') closePanelDrawer();
    if(st >= 1 && pane && pane.classList.contains('active')) ppRender();
  }

  /* ---------- 起動配線（extras は全 JS の最後に読まれる） ---------- */
  ppBuildDom();
  /* 起動時の不在分：本体の起動時精算（applyOffline）は extras
     読込より前に走ることがあるため、lastT から残りをここで
     積分する。精算側が先に処理していた分は lastT が進んで
     いるので二重にはならない（primalProtoSettleOffline の
     差し引きと同じ理屈）。 */
  (function ppBootCatchUp(){
    var p = ppState(), now = Date.now();
    if(p.lastT === 0){ p.lastT = now; return; }
    if(ppStage() >= 1){
      var span = (now - p.lastT) / 1000;
      if(span > 1){
        var cap = (typeof offlineCapSec === 'function') ? offlineCapSec() : span;
        ppIntegrate(p, Math.min(span, cap) / 3600);
      }
    }
    p.lastT = now;
  })();
  ppSyncChrome();
  setInterval(ppSyncChrome, 500);
