"use strict";
  /* ================================================================
     AlphaCheat — α版専用の検証ツール（本編とは分離）
     ----------------------------------------------------------------
     このファイルは α ライン専用の extras（headers/alpha/files.json の
     extraJs）で、set-line.py がライン切替時に manifest へ機械的に
     付け外しする。β／本番のビルドには一切含まれない（手作業の
     除去はしない・させない）。表示名は「αチート」に寄せてあるが、
     内部識別子（BetaCheat / __betaCheatUnlocks / 専用キー等）は
     本体側の受け口と保存済みチート状態の互換のため据え置く。
     - 本編の関数は書き換えず、公開されている操作（gainDew / saveGame /
       refresh）だけを呼ぶ。
     - チート独自の状態（原初の核ストック、時間加速、
       まとめ買い解放オーバーライド）は本体セーブには一切書かず、
       専用キー muse-clicker-beta-cheat-v1 にだけ保存する。
       ハードリセットでも本体セーブ側は汚れない。
     - まとめ買い解放は例外的に、本編の3つのゲート関数
       （onceBulkUnlocked / hiveBulkUnlocked / bulkUnlocked）が
       __betaCheatUnlocks を併せて読む形にした。実績フラグや転輪回数は
       立てないので、実績ボーナス（全生産 +3% / +2%）は付かず、
       バランス検証は汚れない。
     - 根の力の全解放チートはコンプ条件の検証用に、本体セーブの
       ツリーを直接書き換える（森の核の付与と同じ扱い）。
     - 時間加速は「ゲーム全体の時間の流れ」への倍率として実装した
       （旧仕様では異変タイマーにしか効かず、土壌の掘削のような
       時間待ちが短縮されなかった）。倍率は __betaTimeSpeed として
       本編側へ公開し、メインループが dt の倍率化と
       betaAdvanceAnchors（絶対時刻アンカーの毎ティック引き寄せ）
       で、生産・土壌・作物・蜂鳥の仕事・イベント間隔・効果時間の
       すべてへ同じ倍率を適用する。本編へは移植しない。
     ================================================================ */
  /* Published by BetaCheat for the three bulk-purchase gates; mutated
     in place so the gates always read the current cheat state. */
  var __betaCheatUnlocks = { onceBulk: false, hiveBulk: false, upgradeBulk: false };
  var BetaCheat = (function(){
    var KEY = "muse-clicker-beta-cheat-v1";
    var vault = { primCores: 0, speed: 1, unlockOnceBulk: false, unlockHiveBulk: false, unlockUpgradeBulk: false };
    try{
      var raw = localStorage.getItem(KEY);
      if(raw){ var d = JSON.parse(raw); if(d && typeof d === "object"){
        if(typeof d.primCores === "number") vault.primCores = d.primCores;
        if(typeof d.speed === "number" && d.speed >= 1) vault.speed = d.speed;
        if(typeof d.unlockOnceBulk === "boolean") vault.unlockOnceBulk = d.unlockOnceBulk;
        if(typeof d.unlockHiveBulk === "boolean") vault.unlockHiveBulk = d.unlockHiveBulk;
        if(typeof d.unlockUpgradeBulk === "boolean") vault.unlockUpgradeBulk = d.unlockUpgradeBulk;
      }}
    }catch(e){}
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
    function render(){
      var curLogEl = $("cheatCurLog"), maxLogEl = $("cheatMaxLog");
      if(!curLogEl) return;
      var rl = bnLog10(state.run.dew);
      curLogEl.textContent = (rl === -Infinity) ? "—" : ("e" + rl.toFixed(1));
      maxLogEl.textContent = "e" + maxRunLogOf(state.stats).toFixed(1);
      $("cheatCoreNow").textContent = String(state.cores || 0);
      $("cheatPrimNow").textContent = String(vault.primCores);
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
      render();
    }
    function jumpToLog(log){
      if(isNaN(log) || log < 0) { toast("対数は0以上の数字で入れてね"); return; }
      var target = bnFromLog10(log);
      var lower = (bnCmp(state.dew, state.run.dew) <= 0) ? state.dew : state.run.dew;
      if(bnCmp(lower, target) >= 0){ toast("もう e" + log + " には到達してるわ（現在 e" + bnLog10(state.run.dew).toFixed(1) + "）"); return; }
      gainDew(bnSub(target, lower));
      refresh(); saveGame(true); render();
      toast("🧪 αチート：到達対数を <b>e" + log + "</b> までジャンプしたわ");
    }
    function grantCores(n){ state.cores = (state.cores || 0) + n; state.stats.totalCores = (state.stats.totalCores || 0) + n; refresh(); saveGame(true); render(); toast("🧪 αチート：森の核 +" + n); }
    function grantPrim(n){ vault.primCores += n; persist(); render(); toast("🧪 αチート：原初の核 +" + n + "（α検証用ストック）"); }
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
        toast("🧪 αチート：根の力を全解放したわ（今回 " + n + " ノード）——原初の恵みの購入が通る状態になったはず");
      });
      var v2btn = $("cheatVine2Btn");
      if(v2btn) v2btn.addEventListener("click", function(){
        var v2 = vine2();
        v2.growth = bnAdd(v2.growth || BN_ZERO, bnFromNumber(1000));
        vine2CheckMilestones();
        vine2Sig = '';
        refresh(); saveGame(true); render();
        /* alpha.91: the total is a BN now — same hybrid readout
           as the stats row (exact string in the old range, fmt
           past it) */
        var tot91 = vine2Total();
        toast("🧪 αチート：蔦の成長 +1000m（総延長 " + (bnCmp(tot91, bnFromNumber(1e15)) <= 0 ? (Math.floor(bnNumCapped(tot91, 1e15) * 10) / 10) : fmt(tot91)) + " m）");
      });
      $("cheatPrim1").addEventListener("click", function(){ grantPrim(1); });
      $("cheatPrim10").addEventListener("click", function(){ grantPrim(10); });
      var seg = $("cheatSpeedSeg");
      if(seg){ var bs = seg.querySelectorAll("button"); for(var i = 0; i < bs.length; i++){
        (function(btn){ btn.addEventListener("click", function(){
          vault.speed = Number(btn.getAttribute("data-speed")) || 1; persist(); render();
          toast("🧪 αチート：ゲーム全体の時間加速を ×" + vault.speed + " にしたわ");
        }); })(bs[i]);
      }}
      $("cheatUnlockOnceBulk").addEventListener("click", function(){
        vault.unlockOnceBulk = !vault.unlockOnceBulk;
        persist(); refresh(); render();
        toast(vault.unlockOnceBulk
          ? "🧪 αチート：恵み一括購入を解放状態にしたわ（実績は付いていない）"
          : "🧪 αチート：恵み一括購入の解放を取り消したわ");
      });
      $("cheatUnlockHiveBulk").addEventListener("click", function(){
        vault.unlockHiveBulk = !vault.unlockHiveBulk;
        persist(); refresh(); render();
        toast(vault.unlockHiveBulk
          ? "🧪 αチート：巣箱のまとめ買いを解放状態にしたわ（実績は付いていない）"
          : "🧪 αチート：巣箱のまとめ買いの解放を取り消したわ");
      });
      $("cheatUnlockUpgradeBulk").addEventListener("click", function(){
        vault.unlockUpgradeBulk = !vault.unlockUpgradeBulk;
        persist(); refresh(); render();
        toast(vault.unlockUpgradeBulk
          ? "🧪 αチート：通常強化の纏め買いを解放状態にしたわ（転輪回数は付いていない）"
          : "🧪 αチート：通常強化の纏め買いの解放を取り消したわ");
      });
      $("cheatResetBtn").addEventListener("click", function(){
        vault = { primCores: 0, speed: 1, unlockOnceBulk: false, unlockHiveBulk: false, unlockUpgradeBulk: false };
        try{ localStorage.removeItem(KEY); }catch(e){}
        persist(); refresh(); render(); toast("🧪 αチート：チート状態（原初の核ストック・解放状態）をリセットしたわ");
      });
      setInterval(tick, 500);
      render();
    }
    return { wire: wire, vault: function(){ return vault; } };
  })();
  /* 起動配線: このファイルは extras として全 JS の最後に読み込まれる
     （本体 init は既に走り終えていて、state と DOM が揃っている）。
     本体側からは呼ばれないので、定義の最後で自分で配線する。
     β／本番ではこのファイル自体が存在しないため、配線も起きない。 */
  BetaCheat.wire();
