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
     ================================================================ */
  var PP_NAMES = ['精霊', '蔦', '蜂', '果樹園株', '鳥', '地底', '土壌'];
  var PP_COLORS = ['#9d8bd0', '#4caf7d', '#e0a92e', '#a3b18a', '#5aa9e6', '#b08968', '#8a6d4f'];
  var PP_S = [50, 100, 120, 150, 200, 150, 400];       /* 規模：経路ごとの飽和量（alpha.263：精霊50を先頭に追加、ΣS = 1170） */
  var PP_A = [10.4701, 20.9402, 25.1282, 31.4103, 41.8803, 31.4103, 83.7607]; /* 影響の天井（倍率軸）。alpha.263：A = k·S（k = 245/1170）で7経路に組み直し、ΣA = 245（Φmax）は維持。精霊が最小、土壌が最大 */
  var PP_R0 = [0.00625, 0.0125, 25.6, 22.4, 48.0, 32.0, 80.0]; /* 耐性の初期値（alpha.247 再較正の順序を継承。精霊は蔦の半分＝最低抵抗でカスケードの先頭） */
  var PP_SEEPW = [0.28, 1.0, 0.8, 0.85, 0.5, 0.6, 0.3];  /* 自律の染み出しの経路重み（精霊 0.28：跳ねが蔦より僅かに先・約0.95h になる置き方） */
  var PP_GAMMA = 3, PP_PHI_FB = 0.4, PP_MU = 0.025, PP_SPEED = 2.0; /* PHI_FB は alpha.262 で 0.3→0.4（A 比例化で序盤の Φ が痩せた分、魔力生成のフィードバックで数値曲線の物差しを復旧） */
  var PP_SEEP = 0.3, PP_G0 = 0.5, PP_ETA = 0.005;      /* SEEP は alpha.238 で 3e-4→0.3（靄中・自動相の較正） */
  var PP_PHI_MAX = 245; /* = Σ PP_A（7経路でも維持。alpha.263 注記参照） */
  var PP_SPIRIT_EW = 0.15;    /* 精霊の E 寄与の絞り（alpha.263・兆し型）：W の行・生成フィードバック・spill の全チャネルに同じ係数 */
  var PP_SPIRIT_FLOOR = 0.25; /* 精霊の分の生成寄与の最低保証（alpha.263・ベーシックインカム枠、Φ 単位の仮置き） */
  /* 伝播の辺 w_{j→i}（sim2 の W_BASE × speed）。行 j が源、列 i が受け手。
     alpha.261：パッシブ経由だった辺は株（添字3）へ付け替え済み。
     alpha.263：精霊（添字0）の行は PP_SPIRIT_EW で絞り、土壌への
     直接の辺だけは精霊に置かない（全経路→土壌 ≥0.35e-3 の規則から
     精霊を外す。理由はヘッダの (1) 参照）。 */
  var PP_W = (function(){
    var w = [], i, j;
    for(j = 0; j < 7; j++){ w.push([0, 0, 0, 0, 0, 0, 0]); }
    function edge(a, b, v){ w[a][b] = v; }
    edge(0, 1, 0.5e-3); /* 精霊→蔦（行ごと EW で絞られる） */
    edge(1, 2, 0.5e-3); edge(2, 3, 0.4e-3); edge(3, 4, 0.3e-3);
    edge(4, 5, 0.4e-3); edge(5, 6, 0.5e-3);
    edge(1, 5, 0.4e-3); edge(1, 3, 0.3e-3); edge(4, 3, 0.3e-3);
    for(j = 0; j < 6; j++){ if(j !== 0) w[j][6] = Math.max(w[j][6], 0.35e-3); }
    for(j = 0; j < 7; j++){ if(j !== 3) w[3][j] = Math.max(w[3][j], 0.30e-3); }
    for(i = 0; i < 7; i++) w[0][i] *= PP_SPIRIT_EW;
    for(j = 0; j < 7; j++) for(i = 0; i < 7; i++) w[j][i] *= PP_SPEED;
    return w;
  })();

  /* ---------- 状態（防御的に読み直す：保存形が崩れても 0 に戻す） ---------- */
  function ppState(){
    var p = state.proto;
    if(!p || typeof p !== 'object') p = state.proto = { x: [0, 0, 0, 0, 0, 0, 0], magic: 0, lastT: 0, dbgStage: 0, rv: 2 };
    /* 経路の同一性での対応付け（alpha.261 で導入、alpha.263 で
       7経路形へ拡張）。インデックスではなく経路の同一性で引き
       継ぐ。印 rv=2 が新形（7経路：精霊・蔦・蜂・株・鳥・地底・
       土壌）。印が無い形は2段で組み替える：旧々形（長さ7・
       パッシブ込み）は [2]（果樹園パッシブ）の充填を取り除いて
       6経路形にし、6経路形は先頭に精霊（新規＝0）を足して
       7経路形にする。移行ラッチは持たず、読み直しのたびに
       冪等に効く（組み替え後は rv=2 が立つので再適用されない）。 */
    if(p.rv !== 2){
      if(Array.isArray(p.x) && p.x.length === 7) p.x = [p.x[0], p.x[1], p.x[3], p.x[4], p.x[5], p.x[6]];
      if(Array.isArray(p.x) && p.x.length === 6) p.x = [0, p.x[0], p.x[1], p.x[2], p.x[3], p.x[4], p.x[5]];
      p.rv = 2;
    }
    if(!Array.isArray(p.x) || p.x.length !== 7) p.x = [0, 0, 0, 0, 0, 0, 0];
    for(var i = 0; i < 7; i++){
      var v = Number(p.x[i]);
      p.x[i] = isFinite(v) ? Math.min(Math.max(v, 0), PP_S[i]) : 0;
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
  function ppInfluence(p){
    var I = [], phi = 0;
    for(var i = 0; i < 7; i++){
      var r = p.x[i] / PP_S[i];
      var v = PP_A[i] * Math.pow(r, PP_GAMMA);
      I.push(v); phi += v;
    }
    /* phiGen は魔力生成フィードバック専用の Φ（alpha.263）：
       精霊の分だけは寄与を PP_SPIRIT_EW に絞り、最低保証の床
       PP_SPIRIT_FLOOR を下回らない。表示・生産配線の Φ（phi）
       は全経路の素の合計のまま。 */
    var phiGen = phi - I[0] + Math.max(PP_SPIRIT_FLOOR, PP_SPIRIT_EW * I[0]);
    return { I: I, phi: phi, phiGen: phiGen };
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
  /* 抵抗の caps 倍率（alpha.263 で C 型曲線へ）：半減1回 →
     以後 ×0.80/段、低下は caps=10 で止まって床
     0.5×0.8^9 ≈ 0.0671（≈1/14.9）。旧形は毎段半減（2^−caps）。
     caps=0 では 1（靄段階の物差しには触らない）。 */
  function ppCapsPow(){
    var caps = (state.stats && state.stats.caps) || 0;
    if(caps <= 0) return 1;
    var c = Math.min(caps, 10);
    return 0.5 * Math.pow(0.8, c - 1);
  }

  /* ---------- 積分（sim2 の1ステップと spill） ---------- */
  function ppSpill(p, j, excess){
    /* 精霊の溢れも E 寄与として絞る（alpha.263・兆し型）。
       絞らないと、抵抗最低・規模最小の精霊が飽和後に毎ステップ
       大きな超過を吐き続け、spill 経由の点火装置になる。 */
    if(j === 0) excess *= PP_SPIRIT_EW;
    var tot = 0, i;
    for(i = 0; i < 7; i++) if(PP_W[j][i] > 0) tot += PP_W[j][i];
    if(tot <= 0 || excess <= 0) return;
    for(i = 0; i < 7; i++){
      if(PP_W[j][i] > 0){
        p.x[i] += excess * (PP_W[j][i] / tot) * 0.5;
        if(p.x[i] > PP_S[i]) p.x[i] = PP_S[i];
      }
    }
  }
  function ppStep(p, dtH, capsPow){
    var inf = ppInfluence(p), I = inf.I;
    p.magic += PP_G0 * (1 + PP_PHI_FB * inf.phiGen) * dtH;
    var excess = [0, 0, 0, 0, 0, 0, 0], i, j;
    for(i = 0; i < 7; i++){
      var s = PP_SEEP * PP_SPEED * PP_SEEPW[i];
      for(j = 0; j < 7; j++) s += PP_W[j][i] * I[j];
      var dx = (s / (PP_R0[i] * capsPow) - PP_MU * p.x[i]) * dtH;
      var nx = p.x[i] + dx;
      if(nx < 0) nx = 0;
      if(nx > PP_S[i]){ excess[i] = nx - PP_S[i]; nx = PP_S[i]; }
      p.x[i] = nx;
    }
    for(j = 0; j < 7; j++) if(excess[j] > 0) ppSpill(p, j, excess[j]);
  }
  function ppIntegrate(p, hours){
    if(!(hours > 0)) return;
    var capsPow = ppCapsPow(), left = hours;
    while(left > 1e-9){
      var dtH = Math.min(0.05, left);
      ppStep(p, dtH, capsPow);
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
  function ppPour(i){
    var p = ppState();
    if(ppStage() < 2) return;
    if(p.x[i] >= PP_S[i]){ toast('その経路はもう満ちているわ'); return; }
    if(!(p.magic > 0)){ toast('原初の魔力がまだ溜まっていないわ'); return; }
    var before = p.x[i];
    var dx = p.magic * PP_ETA * PP_SPEED / (PP_R0[i] * ppCapsPow());
    p.magic = 0;
    p.x[i] += dx;
    if(p.x[i] > PP_S[i]){ var ex = p.x[i] - PP_S[i]; p.x[i] = PP_S[i]; ppSpill(p, i, ex); }
    toast('🧪 原初：' + PP_NAMES[i] + ' へ魔力を注いだ（充填 +' + (Math.round((p.x[i] - before) * 10) / 10) + '）');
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
        '<div class="pbar"><div style="width:0%;background:' + PP_COLORS[i] + ';"></div></div>';
      row.querySelector('.proto-pour').addEventListener('click', function(){ ppPour(i); });
      paths.appendChild(row);
      rows.push({ nums: row.querySelector('.proto-row-nums'), fill: row.querySelector('.pbar > div'), bar: row.querySelector('.pbar'), btn: row.querySelector('.proto-pour') });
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
    var inf = ppInfluence(p);
    document.getElementById('ppMagic').textContent = ppFmt(p.magic, 2);
    document.getElementById('ppGen').textContent = '生成 ' + ppFmt(PP_G0 * (1 + PP_PHI_FB * inf.phiGen), 2) + ' /時（総影響が生成を加速している）';
    document.getElementById('ppPhi').textContent = ppFmt(inf.phi, 2) + ' / ' + PP_PHI_MAX;
    document.getElementById('ppMult').textContent = '仮配線：全生産 ×' + ppFmt(1 + inf.phi, 2);
    ppEls.rows.forEach(function(row, i){
      var r = p.x[i] / PP_S[i];
      row.nums.textContent = '充填 ' + ppFmt(r * 100, 1) + '% ／ 影響 ' + ppFmt(inf.I[i], 1);
      row.fill.style.width = (r * 100) + '%';
      row.bar.classList.toggle('pbar-done', r >= 1);
      row.btn.disabled = fogged || !(p.magic > 0) || r >= 1;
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
