  /* ================= definition snapshot for the debug page =================
     The debug page (assets/debug.html) cannot fetch this file in the
     Muse app distribution (every candidate URL 404s), so the game
     publishes its own definitions — read-only, no game state — as a
     JSON snapshot under a dedicated localStorage key on every boot.
     The debug page reads that snapshot to build its CSV exports.
     This writes ONLY the key below; the save keys are untouched and
     nothing here mutates game state. */
  var DEFS_KEY = "muse-clicker-beta-defs-v1";
  function publishDefsSnapshot(){
    try{
      var treeFlat = [];
      TREE_ROWS.forEach(function(row){ row.forEach(function(n){
        treeFlat.push({ id:n.id, name:n.name, cost:n.cost, req:(n.req||[]).slice(), desc:n.desc });
      }); });
      var snap = {
        v: 1,
        gameVersion: GAME_VERSION,
        savedAt: Date.now(),
        upgrades: UPGRADES.map(function(u){ return { id:u.id, name:u.name, desc:u.desc, base:u.base, growth:u.growth, max:u.max||0, max4:u.max4||0 }; }),
        once: ONCE.map(function(d){
          var o = { id:d.id, name:d.name, desc:d.desc };
          if(typeof d.cost === 'number') o.cost = d.cost;
          if(typeof d.costLog === 'number') o.costLog = d.costLog;
          if(d.mult) o.mult = d.mult;
          if(typeof d.exp === 'number') o.exp = d.exp;
          if(typeof d.tapPct === 'number') o.tapPct = d.tapPct;
          if(typeof d.bloom === 'number') o.bloom = d.bloom;
          if(typeof d.soilUp === 'number') o.soilUp = d.soilUp;
          if(d.bee) o.bee = true;
          if(d.soil) o.soil = true;
          if(d.fruit) o.fruit = true;
          if(d.bird) o.bird = true;
          if(d.vine) o.vine = true;
          return o;
        }),
        msTable: MS_TABLE.map(function(t){ return { upg:t.upg, steps:t.steps.map(function(s){ return [s[0], s[1]]; }) }; }),
        treeFlat: treeFlat,
        ceilTree: CEILTREE.map(function(n){ return { id:n.id, name:n.name, cost:n.cost, req:(n.req||[]).slice(), desc:n.desc, revealText:n.revealText||'' }; }),
        mTree: MTREE.map(function(n){ return { id:n.id, name:n.name, cost:n.cost, req:(n.req||[]).slice(), desc:n.desc }; }),
        pTree: PTREE.map(function(n){ return { id:n.id, name:n.name, cost:n.cost, req:(n.req||[]).slice(), desc:n.desc }; }),
        achCats: ACH_CATS.map(function(c){ return { id:c.id, label:c.label, steps:c.steps.slice(), names:c.names.slice(), rewards:c.rewards ? c.rewards.slice() : null, bonus:{ type:c.bonus.type, pct:c.bonus.pct }, unit:c.unit, logBonus:c.logBonus ? 1 : 0 }; })
      };
      localStorage.setItem(DEFS_KEY, JSON.stringify(snap));
    }catch(e){}
  }

  /* ================================================================
     BetaCheat — ベータ版専用の検証ツール（本編とは分離）
     ----------------------------------------------------------------
     このブロックはベータスペースだけに存在する。本番版へは移植しない。
     - 本編の関数は書き換えず、公開されている操作（gainDew / saveGame /
       refresh）だけを呼ぶ。
     - チート独自の状態（原初の核ストック、異変タイマー、時間加速、
       まとめ買い解放オーバーライド）は本体セーブには一切書かず、
       専用キー muse-clicker-beta-cheat-v1 にだけ保存する。
       ハードリセットでも本体セーブ側は汚れない。
     - まとめ買い解放は例外的に、本編の3つのゲート関数
       （onceBulkUnlocked / hiveBulkUnlocked / bulkUnlocked）が
       __betaCheatUnlocks を併せて読む形にした。実績フラグや転輪回数は
       立てないので、実績ボーナス（全生産 +3% / +2%）は付かず、
       バランス検証は汚れない。
     - 原初の発見も例外的に、本編の 原初の恵み の購入成功が
       __betaPrimalStart（このブロックが公開するフック）を呼んで
       異変タイマーを始める形にした。根の力の全解放チートは
       コンプ条件の検証用に、本体セーブのツリーを直接書き換える
       （森の核の付与と同じ扱い）。
     - 異変タイマーは設計どおり単一管理：発見を原点とする経過秒 T が
       全層の入力。掌握前は開いている間だけ進み（オフライン停止）、
       掌握後は実時間で進む（不在でも進行）。
     - 時間加速は「ゲーム全体の時間の流れ」への倍率として実装した
       （旧仕様では異変タイマーにしか効かず、土壌の掘削のような
       時間待ちが短縮されなかった）。倍率は __betaTimeSpeed として
       本編側へ公開し、メインループが dt の倍率化と
       betaAdvanceAnchors（絶対時刻アンカーの毎ティック引き寄せ）
       で、生産・土壌・作物・蜂鳥の仕事・イベント間隔・効果時間の
       すべてへ同じ倍率を適用する。異変タイマー自身は従来どおり
       このブロックの tick が進める（掌握後は masteredAt をずらして
       同じ倍率を効かせる）。本編へは移植しない。
     ================================================================ */
  /* Published by BetaCheat for the three bulk-purchase gates; mutated
     in place so the gates always read the current cheat state. */
  var __betaCheatUnlocks = { onceBulk: false, hiveBulk: false, upgradeBulk: false };
  /* Published by BetaCheat for the primal trigger: buying 原初の恵み
     in the main game calls this (when present) to start the anomaly
     timer — the beta stand-in for 原初の発見. Null where the cheat
     block does not exist, and buyOnce guards on it. */
  var __betaPrimalStart = null;
  var BetaCheat = (function(){
    var KEY = "muse-clicker-beta-cheat-v1";
    var vault = { primCores: 0, discoveredAt: null, elapsedSec: 0, masteredAt: null, speed: 1, unlockOnceBulk: false, unlockHiveBulk: false, unlockUpgradeBulk: false };
    try{
      var raw = localStorage.getItem(KEY);
      if(raw){ var d = JSON.parse(raw); if(d && typeof d === "object"){
        if(typeof d.primCores === "number") vault.primCores = d.primCores;
        if(typeof d.discoveredAt === "number") vault.discoveredAt = d.discoveredAt;
        if(typeof d.elapsedSec === "number") vault.elapsedSec = d.elapsedSec;
        if(typeof d.masteredAt === "number") vault.masteredAt = d.masteredAt;
        if(typeof d.speed === "number" && d.speed >= 1) vault.speed = d.speed;
        if(typeof d.unlockOnceBulk === "boolean") vault.unlockOnceBulk = d.unlockOnceBulk;
        if(typeof d.unlockHiveBulk === "boolean") vault.unlockHiveBulk = d.unlockHiveBulk;
        if(typeof d.unlockUpgradeBulk === "boolean") vault.unlockUpgradeBulk = d.unlockUpgradeBulk;
      }}
    }catch(e){}
    var lastTickAt = Date.now();
    function syncUnlocks(){
      __betaCheatUnlocks.onceBulk = !!vault.unlockOnceBulk;
      __betaCheatUnlocks.hiveBulk = !!vault.unlockHiveBulk;
      __betaCheatUnlocks.upgradeBulk = !!vault.unlockUpgradeBulk;
      /* the time-speed is published the same way: the main loop
         reads __betaTimeSpeed every tick (see betaAdvanceAnchors) */
      __betaTimeSpeed = vault.speed;
    }
    syncUnlocks();
    function persist(){ syncUnlocks(); try{ localStorage.setItem(KEY, JSON.stringify(vault)); }catch(e){} }
    /* 原初の発見（本編の 原初の恵み 購入から呼ばれる）：まだ発見して
       いなければ、異変タイマーを原点から始める。発見済みなら何も
       しない（タイマーを勝手に巻き戻さない）。 */
    __betaPrimalStart = function(){
      if(vault.discoveredAt != null) return;
      vault.discoveredAt = Date.now(); vault.elapsedSec = 0; vault.masteredAt = null; lastTickAt = Date.now();
      persist(); render();
    };
    /* Current anomaly time T (seconds since discovery).
       Before mastery: only the accumulated open-page time counts.
       After mastery: real time since mastery is added on top. */
    function timerSec(now){
      if(vault.discoveredAt == null) return null;
      var t = vault.elapsedSec;
      if(vault.masteredAt != null) t += Math.max(0, (now - vault.masteredAt) / 1000);
      return t;
    }
    function fmtDur(sec){
      if(sec == null) return "未発見";
      var m = Math.floor(sec / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
      if(d > 0) return d + "日 " + (h % 24) + "時間 " + (m % 60) + "分";
      if(h > 0) return h + "時間 " + (m % 60) + "分 " + Math.floor(sec % 60) + "秒";
      if(m > 0) return m + "分 " + Math.floor(sec % 60) + "秒";
      return Math.floor(sec) + "秒";
    }
    /* Layer onset offsets (minutes) — design order with the compressed
       timescale Ake approved (soil jumps at ~30 min). Display only:
       which layers have begun to stir at the current T. */
    var LAYERS = [
      { name: "精霊・蔦", at: 0 }, { name: "花", at: 3 }, { name: "種", at: 8 },
      { name: "鳥", at: 15 }, { name: "果実", at: 22 }, { name: "土壌", at: 30 }
    ];
    function render(){
      var now = Date.now();
      var curLogEl = $("cheatCurLog"), maxLogEl = $("cheatMaxLog");
      if(!curLogEl) return;
      var rl = bnLog10(state.run.dew);
      curLogEl.textContent = (rl === -Infinity) ? "—" : ("e" + rl.toFixed(1));
      maxLogEl.textContent = "e" + (Number(state.stats.maxRunLog || 0)).toFixed(1);
      $("cheatCoreNow").textContent = String(state.cores || 0);
      $("cheatPrimNow").textContent = String(vault.primCores);
      var t = timerSec(now);
      $("cheatTimerNow").textContent = (t == null) ? "未発見" :
        ("T = " + fmtDur(t) + (vault.masteredAt != null ? "（掌握済み：不在でも進行）" : "（未掌握：開いている間だけ進行）") + (vault.speed > 1 ? "／加速 ×" + vault.speed : ""));
      $("cheatDiscoverBtn").textContent = (t == null) ? "原初を発見する" : "発見済み（押すとタイマーを原点に戻す）";
      $("cheatMasterBtn").textContent = (vault.masteredAt != null) ? "掌握を取り消す" : "掌握する（オフラインでも進行）";
      var html = "";
      if(t != null){
        var tMin = t / 60;
        html = LAYERS.map(function(L){
          var on = tMin >= L.at;
          return "<span class=\"" + (on ? "on" : "") + "\">" + L.name + "（" + L.at + "分〜）" + (on ? " 発現中" : "") + "</span>";
        }).join(" → ");
        html = "異変カスケードの発現（仮置きの開始位置）: " + html;
      }
      $("cheatLayers").innerHTML = html;
      var seg = $("cheatSpeedSeg");
      if(seg){ var bs = seg.querySelectorAll("button"); for(var i = 0; i < bs.length; i++){
        bs[i].classList.toggle("active", Number(bs[i].getAttribute("data-speed")) === vault.speed);
      }}
      var uob = $("cheatUnlockOnceBulk"), uhb = $("cheatUnlockHiveBulk");
      if(uob){
        var onceOn = !!vault.unlockOnceBulk || !!(state.ach && state.ach.asc_t5);
        uob.textContent = "恵み一括購入：" + (vault.unlockOnceBulk ? "解放中（チート）" : (onceOn ? "解放済み（実績）" : "OFF"));
        uob.classList.toggle("primary", !!vault.unlockOnceBulk);
      }
      if(uhb){
        var hiveOn = !!vault.unlockHiveBulk || !!(state.ach && state.ach.hive_t1000);
        uhb.textContent = "巣箱のまとめ買い：" + (vault.unlockHiveBulk ? "解放中（チート）" : (hiveOn ? "解放済み（実績）" : "OFF"));
        uhb.classList.toggle("primary", !!vault.unlockHiveBulk);
      }
      var uub = $("cheatUnlockUpgradeBulk");
      if(uub){
        var upgNatural = !!(state.stats && state.stats.ascensions > 0);
        uub.textContent = "通常強化の纏め買い：" + (vault.unlockUpgradeBulk ? "解放中（チート）" : (upgNatural ? "解放済み（転輪）" : "OFF"));
        uub.classList.toggle("primary", !!vault.unlockUpgradeBulk);
      }
    }
    function tick(){
      var now = Date.now();
      var dt = (now - lastTickAt) / 1000;
      lastTickAt = now;
      if(vault.discoveredAt != null && dt > 0 && dt < 10){
        if(vault.masteredAt == null){
          vault.elapsedSec += dt * vault.speed; /* 異変タイマー自身の加速（従来どおり） */
          persist();
        }else if(vault.speed > 1){
          /* 掌握後は実時間で進むタイマーにも全体加速を効かせる:
             原点 (masteredAt) を余分な分だけ手前へずらす —
             betaAdvanceAnchors のアンカーずらしと同じ手 */
          vault.masteredAt -= dt * (vault.speed - 1) * 1000;
          persist();
        }
      }
      render();
    }
    function jumpToLog(log){
      if(isNaN(log) || log < 0) { toast("対数は0以上の数字で入れてね"); return; }
      var target = bnFromLog10(log);
      var lower = (bnCmp(state.dew, state.run.dew) <= 0) ? state.dew : state.run.dew;
      if(bnCmp(lower, target) >= 0){ toast("もう e" + log + " には到達してるわ（現在 e" + bnLog10(state.run.dew).toFixed(1) + "）"); return; }
      gainDew(bnSub(target, lower));
      refresh(); saveGame(true); render();
      toast("🧪 βチート：到達対数を <b>e" + log + "</b> までジャンプしたわ");
    }
    function grantCores(n){ state.cores = (state.cores || 0) + n; state.stats.totalCores = (state.stats.totalCores || 0) + n; refresh(); saveGame(true); render(); toast("🧪 βチート：森の核 +" + n); }
    function grantPrim(n){ vault.primCores += n; persist(); render(); toast("🧪 βチート：原初の核 +" + n + "（β検証用ストック）"); }
    function wire(){
      if(!$("cheatJumpBtn")) return;
      $("cheatJumpBtn").addEventListener("click", function(){ jumpToLog(Number($("cheatLogInput").value)); });
      $("cheatJump50").addEventListener("click", function(){ jumpToLog(50); });
      $("cheatJump125").addEventListener("click", function(){ jumpToLog(125); });
      $("cheatJump250").addEventListener("click", function(){ jumpToLog(250); });
      $("cheatCore10").addEventListener("click", function(){ grantCores(10); });
      $("cheatCore100").addEventListener("click", function(){ grantCores(100); });
      var treeAllBtn = $("cheatTreeAllBtn");
      if(treeAllBtn) treeAllBtn.addEventListener("click", function(){
        var n = 0;
        for(var tid in TREE){ if(!state.tree[tid]){ state.tree[tid] = true; n++; } }
        refresh(); saveGame(true); render();
        toast("🧪 βチート：根の力を全解放したわ（今回 " + n + " ノード）——原初の恵みの購入が通る状態になったはず");
      });
      var v2btn = $("cheatVine2Btn");
      if(v2btn) v2btn.addEventListener("click", function(){
        var v2 = vine2();
        v2.growth = (v2.growth || 0) + 1000;
        vine2CheckMilestones();
        vine2Sig = '';
        refresh(); saveGame(true); render();
        toast("🧪 βチート：蔦の成長 +1000m（総延長 " + (Math.floor(vine2Total() * 10) / 10) + " m）");
      });
      $("cheatPrim1").addEventListener("click", function(){ grantPrim(1); });
      $("cheatPrim10").addEventListener("click", function(){ grantPrim(10); });
      $("cheatDiscoverBtn").addEventListener("click", function(){
        vault.discoveredAt = Date.now(); vault.elapsedSec = 0; vault.masteredAt = null; lastTickAt = Date.now();
        persist(); render(); toast("🧪 βチート：原初を発見した。異変タイマーが原点から動き出したわ");
      });
      $("cheatAdv30m").addEventListener("click", function(){ advance(1800); });
      $("cheatAdv6h").addEventListener("click", function(){ advance(21600); });
      $("cheatAdv24h").addEventListener("click", function(){ advance(86400); });
      $("cheatMasterBtn").addEventListener("click", function(){
        if(vault.discoveredAt == null){ toast("まず原初を発見してね"); return; }
        if(vault.masteredAt == null){ vault.masteredAt = Date.now(); toast("🧪 βチート：原初を掌握した。以後は不在でも異変が進むわ"); }
        else { vault.elapsedSec = timerSec(Date.now()); vault.masteredAt = null; toast("🧪 βチート：掌握を取り消した。タイマーは開いている間だけ進むわ"); }
        persist(); render();
      });
      var seg = $("cheatSpeedSeg");
      if(seg){ var bs = seg.querySelectorAll("button"); for(var i = 0; i < bs.length; i++){
        (function(btn){ btn.addEventListener("click", function(){
          vault.speed = Number(btn.getAttribute("data-speed")) || 1; persist(); render();
          toast("🧪 βチート：ゲーム全体の時間加速を ×" + vault.speed + " にしたわ");
        }); })(bs[i]);
      }}
      $("cheatUnlockOnceBulk").addEventListener("click", function(){
        vault.unlockOnceBulk = !vault.unlockOnceBulk;
        persist(); refresh(); render();
        toast(vault.unlockOnceBulk
          ? "🧪 βチート：恵み一括購入を解放状態にしたわ（実績は付いていない）"
          : "🧪 βチート：恵み一括購入の解放を取り消したわ");
      });
      $("cheatUnlockHiveBulk").addEventListener("click", function(){
        vault.unlockHiveBulk = !vault.unlockHiveBulk;
        persist(); refresh(); render();
        toast(vault.unlockHiveBulk
          ? "🧪 βチート：巣箱のまとめ買いを解放状態にしたわ（実績は付いていない）"
          : "🧪 βチート：巣箱のまとめ買いの解放を取り消したわ");
      });
      $("cheatUnlockUpgradeBulk").addEventListener("click", function(){
        vault.unlockUpgradeBulk = !vault.unlockUpgradeBulk;
        persist(); refresh(); render();
        toast(vault.unlockUpgradeBulk
          ? "🧪 βチート：通常強化の纏め買いを解放状態にしたわ（転輪回数は付いていない）"
          : "🧪 βチート：通常強化の纏め買いの解放を取り消したわ");
      });
      $("cheatResetBtn").addEventListener("click", function(){
        vault = { primCores: 0, discoveredAt: null, elapsedSec: 0, masteredAt: null, speed: 1, unlockOnceBulk: false, unlockHiveBulk: false, unlockUpgradeBulk: false };
        try{ localStorage.removeItem(KEY); }catch(e){}
        persist(); refresh(); render(); toast("🧪 βチート：チート状態（原初の核ストック・タイマー・解放状態）をリセットしたわ");
      });
      setInterval(tick, 500);
      render();
    }
    function advance(sec){
      if(vault.discoveredAt == null){ toast("まず原初を発見してね"); return; }
      if(vault.masteredAt != null){ vault.masteredAt -= sec * 1000; }
      else { vault.elapsedSec += sec; }
      persist(); render(); toast("🧪 βチート：異変タイマーを " + fmtDur(sec) + " 進めたわ");
    }
    return { wire: wire, timerSec: timerSec, vault: function(){ return vault; } };
  })();

  /* ================= cost measurement API (v3.4.1, extended v3.4.3) =================
     v3.4.3 adds benchSaveFull (the whole saveGame pipeline, writes
     redirected to scratch keys), benchRenderBreakdown (refreshShop
     / renderStats / renderTree / layer renders timed separately)
     and benchTapBurst (a 30/sec x 10sec pointerdown burst on a
     cloned state, with long-task observation). On-demand benchmarks for the debug page's 計算コスト section.
     The debug page loads this game in a hidden probe iframe
     (…#costprobe) and calls window.__MUSE_COST__; nothing here
     runs during normal play, and no benchmark mutates the live
     state (the production / render / save benches only call the
     game's own read paths — refresh() is the game's real render
     pass — and the offline dry run settles a deep clone inside
     the probe, whose saveGame is disabled, then restores the
     live state object). Reported times are this device's, and
     per-call figures include the performance.now() overhead of
     the harness itself. */
  function costAvgMax(times){
    var sum = 0, mx = 0;
    for(var i = 0; i < times.length; i++){ sum += times[i]; if(times[i] > mx) mx = times[i]; }
    return { avgMs: times.length ? sum / times.length : 0, maxMs: mx, totalMs: sum };
  }
  function costBenchSeries(fn, n, warm){
    var i, t0;
    for(i = 0; i < (warm || 0); i++) fn();
    var times = [];
    for(i = 0; i < n; i++){ t0 = performance.now(); fn(); times.push(performance.now() - t0); }
    return costAvgMax(times);
  }
  function costCountTrue(map){ var n = 0; if(map) for(var k in map){ if(map[k]) n++; } return n; }
  function costSummary(){
    return {
      version: GAME_VERSION,
      probe: PROBE_MODE,
      measureOn: COST_ON,
      dewLog: Math.round(bnLog10(state.dew) * 1000) / 1000,
      runLog: Math.round(bnLog10(state.run ? state.run.dew : 0) * 1000) / 1000,
      maxRunLog: state.stats ? Math.round((state.stats.maxRunLog || 0) * 1000) / 1000 : 0,
      soilLevel: soilLevel(),
      soilEffective: Math.round(soilEffectiveLevel() * 100) / 100,
      onceCount: costCountTrue(state.once),
      treeCount: costCountTrue(state.tree) + costCountTrue(state.ceiltree) + costCountTrue(state.mtree),
      achCount: costCountTrue(state.ach),
      plants: state.fruit && state.fruit.plants ? state.fruit.plants.length : 0,
      tickMs: 250,
      saveIntervalMs: 10000,
      offlineCapHours: offlineCapSec() / 3600,
      offlineRatePct: Math.round(offlineRate() * 100)
    };
  }
  function costBenchPipeline(n){
    n = Math.max(1, Math.min(5000, Math.floor(n) || 1000));
    var sampleLog = bnLog10(perSecond());
    if(!isFinite(sampleLog)) sampleLog = 10;
    function pack(r){ return { n: n, avgUs: Math.round(r.avgMs * 100000) / 100, maxUs: Math.round(r.maxMs * 100000) / 100, totalMs: Math.round(r.totalMs * 100) / 100 }; }
    return {
      n: n,
      finishProd: pack(costBenchSeries(function(){ return finishProd(sampleLog); }, n, 20)),
      perSecondRaw: pack(costBenchSeries(function(){ return perSecondRaw(); }, n, 20)),
      clickGainRaw: pack(costBenchSeries(function(){ return clickGainRaw(); }, n, 20)),
      flowerBonusRaw: pack(costBenchSeries(function(){ return flowerBonusRaw(); }, n, 20))
    };
  }
  function costBenchLayers(n){
    n = Math.max(1, Math.min(20000, Math.floor(n) || 5000));
    var layerSample = plantBoostLog() + beeBoostLog() + birdBoostLog() + soilBoostLog() + passiveLog('all');
    var defs = [
      ['株（plantBoostLog）', function(){ return plantBoostLog(); }],
      ['蜂（beeBoostLog）', function(){ return beeBoostLog(); }],
      ['鳥（birdBoostLog）', function(){ return birdBoostLog(); }],
      ['土壌（soilBoostLog）', function(){ return soilBoostLog(); }],
      ['蔦（vineBoostLog）', function(){ return vineBoostLog(layerSample); }],
      ['収穫パッシブ全種（passiveLog 合計）', function(){ var s = 0; for(var i = 0; i < SEED_TYPE_IDS.length; i++) s += passiveLog(SEED_TYPE_IDS[i]); return s; }],
      ['第2層リフト（prodLogBoost）', function(){ return prodLogBoost(); }],
      ['生産指数（expBoost）', function(){ return expBoost(); }],
      ['恵み倍率（onceMult・all）', function(){ return onceMult('all'); }],
      ['ツリー倍率（treeMult・all）', function(){ return treeMult('all'); }],
      ['実績倍率（achBonusMult・all）', function(){ return achBonusMult('all'); }]
    ];
    return defs.map(function(d){
      var r = costBenchSeries(d[1], n, 50);
      return { name: d[0], n: n, avgUs: Math.round(r.avgMs * 100000) / 100, maxUs: Math.round(r.maxMs * 100000) / 100, totalMs: Math.round(r.totalMs * 100) / 100 };
    });
  }
  function costBenchRender(n){
    n = Math.max(1, Math.min(100, Math.floor(n) || 20));
    var times = [], i, t0;
    refresh();
    for(i = 0; i < n; i++){ t0 = performance.now(); refresh(); times.push(performance.now() - t0); }
    var r = costAvgMax(times);
    return { n: n, avgMs: Math.round(r.avgMs * 1000) / 1000, maxMs: Math.round(r.maxMs * 1000) / 1000, totalMs: Math.round(r.totalMs * 100) / 100 };
  }
  function costBenchSave(n){
    n = Math.max(1, Math.min(500, Math.floor(n) || 50));
    var str = '', times = [], i, t0;
    for(i = 0; i < n; i++){ t0 = performance.now(); str = JSON.stringify(state); times.push(performance.now() - t0); }
    var r = costAvgMax(times);
    var bytes = 0;
    try{ bytes = new Blob([str]).size; }catch(e){}
    return { n: n, bytes: bytes, chars: str.length, avgMs: Math.round(r.avgMs * 1000) / 1000, maxMs: Math.round(r.maxMs * 1000) / 1000, saveIntervalMs: 10000 };
  }
  /* ---- v3.4.3 extension 1: FULL save pipeline ------------------
     benchSave above times JSON.stringify(state) alone. A real
     saveGame does much more, in this order: peek the stored save
     (getItem + parse), stringify the whole state, read it back
     and parse it again to verify, build + stringify + parse the
     bee backup, read + parse the previous fruit backup, build +
     stringify + parse the fruit backup, and synchronously write
     all three keys to localStorage. This bench reproduces every
     one of those steps with the same payloads, EXCEPT that the
     three writes go to dedicated scratch keys (removed again
     when the bench ends) instead of the real save keys — so the
     measured write cost is the real synchronous localStorage
     cost at the real payload sizes, while the player's save is
     never touched, not even in the probe. The live state object
     is never mutated (no rev / savedAt bump, no alloc sync), and
     the bench verifies both facts before returning. */
  var COST_SCRATCH_KEYS = ['muse-clicker-beta-cost-scratch-main-v1', 'muse-clicker-beta-cost-scratch-bee-v1', 'muse-clicker-beta-cost-scratch-fruit-v1'];
  function costPhaseStat(times){
    var r = costAvgMax(times);
    return { avgMs: Math.round(r.avgMs * 1000) / 1000, maxMs: Math.round(r.maxMs * 1000) / 1000, totalMs: Math.round(r.totalMs * 100) / 100 };
  }
  function costBenchSaveFull(n){
    n = Math.max(1, Math.min(100, Math.floor(n) || 20));
    var storedBefore = null;
    try{ storedBefore = localStorage.getItem(SAVE_KEY); }catch(e){}
    var stateJsonBefore = '';
    try{ stateJsonBefore = JSON.stringify(state); }catch(e){}
    var phParse = [], phStringify = [], phVerify = [], phBackup = [], phWrite = [], phTotal = [];
    var bytes = 0, chars = 0, beeBytes = 0, fruitBytes = 0;
    try{
      for(var i = 0; i < n; i++){
        var iterT0 = performance.now();
        /* 1. stored-save read + parse (peekStoredSave equivalent) */
        var t0 = performance.now();
        var rawStored = null;
        try{ rawStored = localStorage.getItem(SAVE_KEY); if(rawStored) JSON.parse(rawStored); }catch(e1){}
        phParse.push(performance.now() - t0);
        /* 2. whole-state stringify */
        t0 = performance.now();
        var str = JSON.stringify(state);
        phStringify.push(performance.now() - t0);
        chars = str.length;
        try{ bytes = new Blob([str]).size; }catch(e2){}
        /* 3. read-back verification parse */
        t0 = performance.now();
        try{ JSON.parse(str); }catch(e3){}
        phVerify.push(performance.now() - t0);
        /* 4. backups: bee build/stringify/parse + previous fruit
           backup read/parse + fruit build/stringify/parse */
        t0 = performance.now();
        var beeStr = '', fruitStr = '';
        try{
          beeStr = JSON.stringify({ bee: state.bee, beesBlessing: !!(state.once && state.once.bees), savedAt: state.savedAt });
          JSON.parse(beeStr);
          var prevFruitRaw = null;
          try{ prevFruitRaw = localStorage.getItem(FRUIT_SAVE_KEY); if(prevFruitRaw) JSON.parse(prevFruitRaw); }catch(e4){}
          fruitStr = JSON.stringify({ fruit: state.fruit, passive: state.passive, replantCfg: state.replantCfg, ascensions: state.stats ? (Number(state.stats.ascensions) || 0) : 0, savedAt: state.savedAt });
          JSON.parse(fruitStr);
        }catch(e5){}
        phBackup.push(performance.now() - t0);
        try{ beeBytes = new Blob([beeStr]).size; fruitBytes = new Blob([fruitStr]).size; }catch(e6){}
        /* 5. synchronous writes x3 — to scratch keys, never the
           real save keys (same sizes, same storage engine) */
        t0 = performance.now();
        try{
          localStorage.setItem(COST_SCRATCH_KEYS[0], str);
          localStorage.setItem(COST_SCRATCH_KEYS[1], beeStr);
          localStorage.setItem(COST_SCRATCH_KEYS[2], fruitStr);
        }catch(e7){}
        phWrite.push(performance.now() - t0);
        phTotal.push(performance.now() - iterT0);
      }
    }finally{
      for(var ci = 0; ci < COST_SCRATCH_KEYS.length; ci++){ try{ localStorage.removeItem(COST_SCRATCH_KEYS[ci]); }catch(e8){} }
    }
    var storedAfter = null;
    try{ storedAfter = localStorage.getItem(SAVE_KEY); }catch(e9){}
    var stateJsonAfter = '';
    try{ stateJsonAfter = JSON.stringify(state); }catch(e10){}
    var tot = costPhaseStat(phTotal);
    var stringifyStat = costPhaseStat(phStringify);
    return {
      n: n, bytes: bytes, chars: chars, beeBytes: beeBytes, fruitBytes: fruitBytes,
      totalBytes: bytes + beeBytes + fruitBytes,
      avgMs: tot.avgMs, maxMs: tot.maxMs,
      stringifyAvgMs: stringifyStat.avgMs,
      breakdown: {
        parseStored: costPhaseStat(phParse),
        stringify: stringifyStat,
        verifyParse: costPhaseStat(phVerify),
        backup: costPhaseStat(phBackup),
        write: costPhaseStat(phWrite)
      },
      storedSaveUnchanged: (storedBefore === storedAfter),
      stateUnchanged: (stateJsonBefore === stateJsonAfter),
      saveIntervalMs: 10000, probe: PROBE_MODE
    };
  }
  /* ---- v3.4.3 extension 2: refresh() breakdown -----------------
     Times refresh() as a whole (same as benchRender) and then
     each part on its own: refreshShop, renderStats, renderTree,
     the other layer renders bundled (ascension info + bee + soil
     + bird + vine), and help/badges/taskbar. renderStats and
     renderTree are called DIRECTLY, so they are measured even
     while their tab / screen is closed — the same calls refresh()
     makes while they are open. renderTree's signature guard is
     reset before each timed call, so the figure is a full rebuild
     (the cost when something actually changed, which is the spike
     case), not the guarded no-op. "other" is the refresh total
     minus the measured parts (header counters, fruit checks,
     news badges and call overhead), clamped at zero. */
  function costBenchRenderBreakdown(n){
    n = Math.max(1, Math.min(100, Math.floor(n) || 20));
    var statsActive = false, treeOpen = false;
    try{ statsActive = $('page-stats').classList.contains('active'); }catch(e){}
    try{ treeOpen = $('treeScreen').classList.contains('open'); }catch(e2){}
    refresh();
    var total = costBenchSeries(function(){ refresh(); }, n, 1);
    var shop = costBenchSeries(function(){ refreshShop(); }, n, 1);
    var stats = costBenchSeries(function(){ renderStats(); }, n, 1);
    var tree = costBenchSeries(function(){ lastTreeSig = ''; renderTree(); }, n, 1);
    var layers = costBenchSeries(function(){
      renderAscInfo();
      checkBeeActive(); renderBee();
      checkSoilActive(); renderSoil();
      checkFruitActive();
      checkBirdActive(); renderBird();
      checkVineActive(); renderVine();
    }, n, 1);
    var misc = costBenchSeries(function(){ renderHelp(); renderNewsBadges(); syncTaskbar(); }, n, 1);
    function pack(r){ return { avgMs: Math.round(r.avgMs * 1000) / 1000, maxMs: Math.round(r.maxMs * 1000) / 1000, totalMs: Math.round(r.totalMs * 100) / 100 }; }
    var partsSum = shop.avgMs + stats.avgMs + tree.avgMs + layers.avgMs + misc.avgMs;
    var otherAvg = Math.max(0, total.avgMs - partsSum);
    return {
      n: n,
      refreshTotal: pack(total),
      parts: [
        { key: 'shop', name: 'refreshShop（購入リスト）', stat: pack(shop) },
        { key: 'stats', name: 'renderStats（統計タブ）', stat: pack(stats) },
        { key: 'tree', name: 'renderTree（ツリー全体再構築）', stat: pack(tree) },
        { key: 'layers', name: 'その他レイヤー描画（転輪情報＋蜂・土壌・鳥・蔦）', stat: pack(layers) },
        { key: 'misc', name: 'ヘルプ・バッジ・タスクバー同期', stat: pack(misc) }
      ],
      other: { avgMs: Math.round(otherAvg * 1000) / 1000 },
      statsTabActive: statsActive,
      treeScreenOpen: treeOpen,
      probe: PROBE_MODE
    };
  }
  /* ---- v3.4.3 extension 3: tap-burst simulation ----------------
     Probe-only. Swaps the live state for a deep clone (the same
     isolation as the offline dry run; the probe never saves), then
     dispatches real pointerdown events on the frame at `rate` per
     second for `seconds` — the exact handler path a player's taps
     take (eggObserveTap + doClick, coalesced rAF refresh included
     via the game's own loop running alongside). Each dispatch is
     timed individually; dispatches over 50ms are counted with
     their longest value, and a PerformanceObserver longtask log
     runs in parallel where the browser supports it. Afterwards
     the original state object is restored and the stored save is
     verified untouched. Returns a Promise. */
  function costBenchTapBurst(opts){
    if(!PROBE_MODE) return Promise.resolve({ error: '連打シミュレーションはプローブ内でのみ実行できます' });
    opts = opts || {};
    var rate = Math.max(1, Math.min(60, Math.floor(Number(opts.rate) || 30)));
    var seconds = Math.max(0.5, Math.min(15, Number(opts.seconds) || 10));
    var totalTaps = Math.round(rate * seconds);
    var storedBefore = costStoredRaw();
    var origState = state, origBuffs = activeBuffs, origCrit = critCharge;
    var clone = null;
    try{ clone = normalizeSave(JSON.parse(JSON.stringify(origState))); }catch(e){ return Promise.resolve({ error: String((e && e.message) || e) }); }
    state = clone;
    var longTasks = [], ltSupported = false, ltObserver = null;
    try{
      if(window.PerformanceObserver){
        var supportedTypes = (PerformanceObserver.supportedEntryTypes || []);
        if(supportedTypes.length === 0 || supportedTypes.indexOf('longtask') >= 0){
          ltObserver = new PerformanceObserver(function(list){
            var entries = list.getEntries();
            for(var li = 0; li < entries.length; li++) longTasks.push(Math.round(entries[li].duration * 1000) / 1000);
          });
          ltObserver.observe({ entryTypes: ['longtask'] });
          ltSupported = true;
        }
      }
    }catch(e2){ ltObserver = null; ltSupported = false; }
    return new Promise(function(resolve){
      var times = [], sent = 0, wallT0 = performance.now();
      var iv = setInterval(function(){
        var rect = null;
        try{ rect = frameRect(); }catch(e3){}
        var cx = rect ? rect.left + rect.width / 2 : 100;
        var cy = rect ? rect.top + rect.height / 2 : 100;
        var ev = null;
        try{ ev = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: cx, clientY: cy }); }
        catch(e4){
          try{ ev = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: cx, clientY: cy }); }
          catch(e5){ ev = document.createEvent('Event'); ev.initEvent('pointerdown', true, true); }
        }
        var t0 = performance.now();
        try{ frame.dispatchEvent(ev); }catch(e6){}
        times.push(performance.now() - t0);
        sent++;
        if(sent >= totalTaps){
          clearInterval(iv);
          setTimeout(function(){
            try{ if(ltObserver) ltObserver.disconnect(); }catch(e7){}
            /* collect any longtask entries flushed late */
            try{
              if(ltObserver && ltObserver.takeRecords){
                var rest = ltObserver.takeRecords();
                for(var ri = 0; ri < rest.length; ri++) longTasks.push(Math.round(rest[ri].duration * 1000) / 1000);
              }
            }catch(e8){}
            state = origState; activeBuffs = origBuffs; critCharge = origCrit;
            var modal = $('offlineModal');
            if(modal) modal.classList.remove('open');
            try{ refresh(); }catch(e9){}
            var r = costAvgMax(times);
            var over = 0, overMax = 0;
            for(var ti = 0; ti < times.length; ti++){ if(times[ti] > 50){ over++; if(times[ti] > overMax) overMax = times[ti]; } }
            var ltMax = 0;
            for(var lj = 0; lj < longTasks.length; lj++){ if(longTasks[lj] > ltMax) ltMax = longTasks[lj]; }
            resolve({
              rate: rate, seconds: seconds, taps: times.length,
              avgMs: Math.round(r.avgMs * 1000) / 1000,
              maxMs: Math.round(r.maxMs * 1000) / 1000,
              wallMs: Math.round((performance.now() - wallT0) * 100) / 100,
              over50Count: over,
              over50MaxMs: Math.round(overMax * 1000) / 1000,
              longTaskSupported: ltSupported,
              longTaskCount: longTasks.length,
              longTaskMaxMs: Math.round(ltMax * 1000) / 1000,
              stateRestored: (state === origState),
              storedSaveUnchanged: (costStoredRaw() === storedBefore),
              probe: PROBE_MODE
            });
          }, 120);
        }
      }, 1000 / rate);
    });
  }
  function costBnBench(n){
    n = Math.max(1, Math.min(5000, Math.floor(n) || 1000));
    var prev = COST_ON;
    COST_ON = true; COST.bnGen = 0; COST.bnOps = 0;
    var t0 = performance.now();
    for(var i = 0; i < n; i++){ perSecondRaw(); clickGainRaw(); flowerBonusRaw(); }
    var ms = performance.now() - t0;
    var out = { n: n, bnGen: COST.bnGen, bnOps: COST.bnOps,
      genPerIter: Math.round(COST.bnGen / n * 100) / 100, opsPerIter: Math.round(COST.bnOps / n * 100) / 100,
      totalMs: Math.round(ms * 100) / 100 };
    COST_ON = prev;
    return out;
  }
  var costSamplePrev = null;
  function costSampleBegin(){
    costSamplePrev = COST_ON;
    COST_ON = true; COST.bnGen = 0; COST.bnOps = 0;
    return true;
  }
  function costSampleRead(){
    var out = { bnGen: COST.bnGen, bnOps: COST.bnOps };
    if(costSamplePrev !== null){ COST_ON = costSamplePrev; costSamplePrev = null; }
    return out;
  }
  function costSetMeasure(on){
    COST_ON = !!on;
    try{ localStorage.setItem(COST_MEASURE_KEY, COST_ON ? 'on' : 'off'); }catch(e){}
    return COST_ON;
  }
  function costProdSnapshot(){
    return {
      psLog: Math.round(bnLog10(perSecond()) * 1000000) / 1000000,
      cgLog: Math.round(bnLog10(clickGain()) * 1000000) / 1000000,
      fbLog: Math.round(bnLog10(flowerBonus()) * 1000000) / 1000000
    };
  }
  function costStoredRaw(){
    try{ return localStorage.getItem(SAVE_KEY); }catch(e){ return null; }
  }
  /* Offline dry run (probe-only): settle `hours` of absence
     against a deep clone of the current state with the REAL
     applyOffline, then put the live state object back. The
     probe's saveGame is disabled and COST_DRYRUN suppresses it
     a second time (and keeps the clone's report off screen), so
     neither the stored save nor the live in-memory state can
     change; the result reports the stored bytes' identity and
     the state-object restoration as its own check. */
  function costOfflineDryRun(hours){
    if(!PROBE_MODE) return { error: 'ドライランはプローブ内でのみ実行できます' };
    hours = Math.max(0.1, Math.min(720, Number(hours) || 72));
    var storedBefore = costStoredRaw();
    var origState = state, origBuffs = activeBuffs, origCrit = critCharge;
    var clone = null, result = null;
    COST_DRYRUN = true; COST_DRY_STEPS = 0;
    try{
      clone = normalizeSave(JSON.parse(JSON.stringify(origState)));
      state = clone;
      var t0 = performance.now();
      applyOffline({ savedAt: Date.now() - Math.floor(hours * 3600) * 1000 });
      var ms = performance.now() - t0;
      result = {
        hours: hours,
        steps: COST_DRY_STEPS > 0 ? COST_DRY_STEPS : 1,
        totalMs: Math.round(ms * 100) / 100,
        capHours: offlineCapSec() / 3600,
        ratePct: Math.round(offlineRate() * 100),
        cloneDewLog: clone.offlineReport ? Math.round(bnLog10(clone.offlineReport.dew) * 1000) / 1000 : null,
        cloneSoilAfter: clone.soil ? Math.floor(clone.soil.level || 0) : 0
      };
    }catch(e){
      result = { error: String((e && e.message) || e) };
    }
    state = origState; activeBuffs = origBuffs; critCharge = origCrit;
    COST_DRYRUN = false;
    var modal = $('offlineModal');
    if(modal) modal.classList.remove('open');
    try{ refresh(); }catch(e2){}
    result.stateRestored = (state === origState);
    result.storedSaveUnchanged = (costStoredRaw() === storedBefore);
    return result;
  }
  window.addEventListener('storage', function(ev){
    if(ev && ev.key === COST_MEASURE_KEY) COST_ON = (ev.newValue === 'on');
  });
  window.__MUSE_COST__ = {
    version: GAME_VERSION,
    probe: PROBE_MODE,
    summary: costSummary,
    setMeasure: costSetMeasure,
    counters: function(){ return { bnGen: COST.bnGen, bnOps: COST.bnOps, on: COST_ON }; },
    resetCounters: function(){ COST.bnGen = 0; COST.bnOps = 0; },
    benchPipeline: costBenchPipeline,
    benchLayers: costBenchLayers,
    benchRender: costBenchRender,
    benchRenderBreakdown: costBenchRenderBreakdown,
    benchSave: costBenchSave,
    benchSaveFull: costBenchSaveFull,
    benchTapBurst: costBenchTapBurst,
    bnBench: costBnBench,
    sampleBegin: costSampleBegin,
    sampleRead: costSampleRead,
    prodSnapshot: costProdSnapshot,
    offlineDryRun: costOfflineDryRun
  };

