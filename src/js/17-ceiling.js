"use strict";
  function doAscend(forced){
    /* A voluntary ascension re-verifies eligibility at execution
       time — per-run requirement AND the ascension interval — so a
       stale confirmation or a double activation can never chain a
       second ritual out of the run that was just returned. The
       forced ascension (the old ceiling swallowing a run) is
       involuntary and bypasses both checks. */
    if(!forced && !canAscend()) return;
    var capAsc = !!forced || capAscensionNow();
    var pend = pendingCores(capAsc);
    /* Post-break 原初の核： a voluntary ascension over the ceiling
       pays pendingMystery() and counts as a cap for stats and
       achievements. The forced path pays nothing here — doCap has
       already granted its mystery currency before calling in. */
    var mysGain = forced ? 0 : pendingMystery();
    var isFirstAscension = state.stats.ascensions === 0;
    state.cores += pend;
    state.stats.totalCores += pend;
    state.stats.ascensions++;
    if(mysGain > 0){
      state.mystery = (state.mystery || 0) + mysGain;
      state.stats.mysteryTotal = (state.stats.mysteryTotal || 0) + mysGain;
      state.stats.caps = (state.stats.caps || 0) + 1;
    }
    state.lastAscAt = Date.now();
    /* prestige reset: run-scoped progress only */
    state.dew = BN_ZERO; state.flowers = 0; state.clicks = 0; state.segments = 0;
    state.lv = { power:0, spirit:0, bloom:0, crystal:0, roots:0, dewpot:0, starspirit:0, mycelium:0, sunres:0 };
    /* 先駆けの精霊 line: a fresh run starts with 森の精霊 already
       levelled, so auto production (and offline gains) run from the
       first moment of the run. */
    if(state.tree.herald4){ state.lv.spirit = 8; state.lv.power = 5; }
    else if(state.tree.herald3){ state.lv.spirit = 5; state.lv.power = 3; }
    else if(state.tree.herald2) state.lv.spirit = 3;
    else if(state.tree.herald) state.lv.spirit = 1;
    state.once = {};
    state.ms = {};
    onceVersion++; msVersion++; /* aggregate caches: both sets reset */
    /* bees are first-ascension reset targets: hives, bees, pools and
       honey return to the forest. What persists is the permanent
       side — the lifetime offered total, the swarm fields, and the
       lifetime pollinated total (which keeps widening the bloom
       stream in the next run via bloomMult). The allocation ratio
       needs no handling here at all: it lives in state.beeCfg,
       outside this reset target, so it is kept structurally. */
    if(state.bee){
      var bOff = state.bee.offered || 0, bFld = state.bee.fields || {}, bSw = state.bee.swarms || 0, bLife = state.bee.lifePollinated || 0;
      state.bee = defaultBee();
      state.bee.offered = bOff; state.bee.fields = bFld; state.bee.swarms = bSw; state.bee.lifePollinated = bLife;
    }
    /* soil persists ONLY once 土壌の常駐 is owned; until then the
       time wall restarts with each run, like the other layers */
    if(state.soil && !(state.tree && state.tree.so_home)) state.soil = defaultSoil();
    /* Blessing-lifted cap does NOT persist: blessings are per-run
       (state.once was just cleared above), so depth grown into the
       blessing margin (e.g. 40 steps under a 35-step tree cap) is
       clamped back to the tree-only cap here. Re-buying the
       blessings in the new run lifts the cap again and the soil
       resumes growing. The harvest passive's extra steps are a
       separate frame added on top of the depth (soilBoostLog) and
       are NOT clamped. */
    if(state.soil && state.tree && state.tree.so_home){
      var treeCap = soilTreeCap();
      if(soilLevel() > treeCap){
        state.soil.level = treeCap;
        state.soil.frac = 0;
      }
    }
    /* birds: flock, song and groves return to the forest; the
       lifetime carried total persists (the permanent side) */
    if(state.bird){
      var bdCarried = state.bird.carried || 0;
      state.bird = defaultBird();
      state.bird.carried = bdCarried;
    }
    /* vines: this run's web unwinds; the lifetime woven total persists.
       beta.18: the peak (high-water mark) also persists across the
       reset, raised to the web's final reach if that was higher, so
       the return acceleration can pull the new run back up to it. */
    if(state.vine){
      var vnWoven = state.vine.woven || 0;
      var vnPeak = Math.max(state.vine.peak || 0, state.vine.web || 0);
      state.vine = defaultVine();
      state.vine.woven = vnWoven;
      state.vine.peak = vnPeak;
    }
    /* seeds are per-run equipment: stock and plantings return to the
       forest (plots bought with cores are infrastructure and stay).
       Exception (v3.6.0, stage 1): while 結実の恵み is owned, the
       BASE seed stock carries over the rotation — plantings still
       return to the forest. Exception (v3.6.3): a planted
       SPECIALIZED株 hands its seed back to the specialized stock
       as it returns (below, before the plantings are cleared),
       instead of vanishing with the garden — a specialized seed
       is a six-hour craft, so the rotation must not eat the
       planted ones and force a re-craft every cycle. Base plants
       return nothing, as before, and the bird phase's jobs /
       levels / passives are untouched by ascension as before. */
    if(state.fruit){
      /* 植え継ぎの格上げ (beta.31): once the 植え継ぎ achievement
         is unlocked (gardenReplantUnlocked) AND at least one株 is
         planted, the plantings themselves survive the turn of the
         wheel — plants is left completely untouched (each株's
         m / u / r / f / tp stay absolute timestamps and simply
         keep running through the usual settlement / freeze
         machinery), and nextAt / kind / started are untouched
         too, so the garden counts as never having closed
         (started stays up, so checkFruitActive's opening
         announcement does not fire again on the next run).
         clearedAt is set to 0 instead — the garden is not empty,
         matching how an un-cleared garden is recorded. The
         specialized-seed return below is SKIPPED in that case:
         the株 stay planted, so handing their seeds back as well
         would pay the same seed out twice（二重取り）. The
         lastLayout memory update and the base-seed rule
         (fr_yield1 keeps the stock) run exactly as before.
         Without the achievement — or with an empty garden — the
         reset is exactly the beta.30 behaviour: specialized
         seeds returned, plantings cleared, nextAt re-armed,
         kind = null, clearedAt = now, started = false. */
      var keepPlants = gardenReplantUnlocked() && !!(state.fruit.plants && state.fruit.plants.length);
      if(!keepPlants && state.fruit.plants) state.fruit.plants.forEach(function(p){ if(p && p.sp) addSpStock(p.t, 1); });
      if(!(state.tree && state.tree.fr_yield1)) state.fruit.stock = emptySeedStock();
      /* 植え継ぎの記憶 (beta.30): just before the plantings are
         cleared, remember the layout of the株 still alive at the
         turn of the wheel (p.u > now, the same "alive" definition
         renderGarden uses), so the 植え継ぎ achievement's
         「前回の構成で植える」 can restore it in the next run.
         A garden with nothing alive never overwrites the memory
         — an empty rotation keeps the last real layout. The
         forced ascension comes through this same path, so it is
         covered too. */
      var aliveLayout = (state.fruit.plants || []).filter(function(p){ return p && p.u > Date.now(); });
      if(aliveLayout.length) state.fruit.lastLayout = aliveLayout.map(function(p){ return { t: p.t, sp: p.sp ? 1 : 0 }; });
      if(keepPlants){
        state.fruit.clearedAt = 0;
      }else{
        state.fruit.plants = []; state.fruit.nextAt = Date.now() + beeTimerDurationMs(fruitCycleMs()); state.fruit.kind = null; state.fruit.clearedAt = Date.now(); state.fruit.started = false;
      }
    }
    state.run = { dew: BN_ZERO, flowers: 0 };
    critCharge = 0;
    critT = 0;
    runZone = 0;
    activeBuffs = [];
    showAlraunePortrait(false); /* buffs cleared: the portrait state flips back here */
    tendrils = []; sinceFlower = 0; lastStageIdx = 0;
    svg.innerHTML = '';
    frame.classList.remove('grown');
    frame.classList.remove('critical'); frame.classList.remove('crit-warm'); frame.classList.remove('crit-hot');
    document.body.classList.remove('critical-mode'); document.body.classList.remove('crit-warm-mode'); document.body.classList.remove('crit-hot-mode');
    stageNameEl.textContent = stages[0].name;
    if(forced){
      sayPriority('……ごめんね、{PlayerName}。呑まれちゃった。でも大丈夫、核は残ったし、謎の通貨も手に入ったわ。また一緒に育てましょ。');
      toast('強制自然転輪 <b>森の核 +' + fmt(pend) + '</b>／謎の通貨を獲得', 'ntAscend');
    }else{
      sayPriority('自然転輪……森が光に還っていくわ。でも大丈夫、核と年輪は残ってる。ここから、もっと大きな森に育てましょ。');
      toast('自然転輪完了 <b>森の核 +' + fmt(pend) + '</b>' + (mysGain > 0 ? '／カンスト超えで <b>原初の核 +' + fmt(mysGain) + '</b>' : ''), 'ntAscend');
    }
    if(isFirstAscension) toast('通常強化の <b>纏め買い</b> が解放されたわ（強化タブ）', 'ntMilestone');
    fanfare();
    checkAchievements();
    renderStageList();
    refresh();
    /* 転輪後の自動植え付け (beta.32): refresh() just opened the
       garden for the new run (checkFruitActive latched started),
       so the per-plot config plants its designated seeds into
       the still-empty plots at once — plots whose株 survived
       the turn (beta.31) are occupied and skipped. Reported
       once, here: what was planted, and what the stock could
       not cover. */
    var apR = autoPlantConfigured(Date.now());
    if(apR){
      renderFruit();
      if(apR.planted > 0){
        toast('自動植え直し <b>' + plantedByText(apR.plantedBy) + '</b> を植えたわ' + (Object.keys(apR.missed).length ? '（' + missedText(apR.missed) + 'は在庫がなくて植えられなかった）' : ''), 'ntAscend');
      }else if(Object.keys(apR.missed).length){
        toast('自動植え直し：' + missedText(apR.missed) + 'は在庫がなくて植えられなかったわ', 'ntAscend');
      }
    }
    saveGame(true);
  }
  /* ---- The ceiling: cap, forced ascension, limit break ----
     When an uncontrolled run's production reaches the old ceiling
     (CAP_BN ~ 1.8e308), disordered nature swallows the forest: the
     run ends in a forced ascension (cores by the usual formula) and
     grants mystery currency. If the mystery tree's first node has
     been opened, the same moment becomes the limit break instead:
     control is gained, the currency is named 原初の核， the second
     tree is revealed, and the run continues past the ceiling. */
  var capInProgress = false;
  var storyCb = null;
  function showStory(title, html, cb){
    $('storyTitle').textContent = named(title);
    $('storyText').innerHTML = named(html);
    storyCb = cb || null;
    openModal('storyModal');
  }
  $('storyClose').addEventListener('click', function(){
    closeModal('storyModal');
    var cb = storyCb; storyCb = null;
    if(cb) cb();
  });
  /* Flat "+1 per cap" bonus, shared by BOTH 原初の核 supply
     routes: 混沌の実り (second layer). Before the limit break it
     adds to the cap grant in doCap; after the break it adds to the
     over-cap ascension grant in pendingMystery. */
  function mysteryBonusFlat(){
    var g = 0;
    if(state.mtree && state.mtree.m_mys) g += 1;
    return g;
  }
  function mysteryGainOnCap(){
    return 1 + mysteryBonusFlat();
  }
  /* Post-break supply (design intent): the 原初の核 supply does NOT
     stop at the limit break. Forced ascensions no longer happen, so
     instead a voluntary first ascension performed while the run is
     over the old ceiling pays out — and the further past the
     ceiling the run went, the more it pays: 1 at the ceiling
     itself, +1 for every full 10 orders of magnitude beyond it,
     plus the flat per-cap bonuses above. Under the ceiling (or
     before the break) it pays nothing. */
  function pendingMystery(){
    if(!state.limitBroken) return 0;
    var L = bnLog10(state.run.dew);
    if(L === -Infinity || L < CAP_LOG) return 0;
    return 1 + Math.floor((L - CAP_LOG) / 10) + mysteryBonusFlat();
  }
  function doCap(){
    if(capInProgress || state.limitBroken) return;
    /* the ceiling hold: without the primal discovery there is no
       cap event at all — the run just stops at the ceiling (see
       ceilingHoldActive / gainDew) */
    if(!(state.stats && state.stats.primalBought)) return;
    /* the primal discovery: a forced ascension reached with
       原初の恵み in hand is the moment the forest is found out.
       From here on the ？？？ panel exists (see renderPtreeCard). */
    state.stats.primalDiscovered = true;
    capInProgress = true;
    /* Grant-once (beta.6, same shape as the main build's fix):
       the cap count and the mystery currency are granted HERE, on
       entry, but the cores and the run reset only happen when the
       story modal is closed (doAscend(true) in the callback
       below). capInProgress alone cannot guard a reload: it lives
       only in memory, so a page reloaded with the modal still
       open re-entered doCap on its first tick and granted again —
       once per reload. The grant therefore rides on a PERSISTED
       per-run flag: state.run.capGranted is set in the same
       breath as the grant and saved immediately, so the grant,
       the mark and the save are one indivisible step. Re-entry
       with the flag standing still re-shows the story modal
       (run.dew is still at the ceiling), and closing it runs the
       forced ascension exactly once; the run reset in doAscend
       then clears the flag with the rest of the run. `gain` is
       still computed unconditionally so the modal copy reads the
       same on a re-show as it did on the first pass. A save
       written before the flag existed simply has it unset —
       treated as not yet granted, no migration. */
    var gain = mysteryGainOnCap();
    if(!state.run.capGranted){
      state.stats.caps = (state.stats.caps || 0) + 1;
      state.mystery = (state.mystery || 0) + gain;
      state.stats.mysteryTotal = (state.stats.mysteryTotal || 0) + gain;
      state.run.capGranted = true;
      saveGame(true);
    }
    checkAchievements();
    if(state.mtree && state.mtree.m_seed){
      /* limit break — the second ascension */
      state.limitBroken = true;
      critCharge = 0;
      critT = 0;
      frame.classList.remove('critical'); frame.classList.remove('crit-warm'); frame.classList.remove('crit-hot');
      document.body.classList.remove('critical-mode'); document.body.classList.remove('crit-warm-mode'); document.body.classList.remove('crit-hot-mode');
      capInProgress = false;
      fanfare();
      showStory('原初回帰',
        '森が天井に届き、無秩序の自然があふれ出した、その瞬間——{PlayerName}の手が、謎の力に触れた。<br>荒ぶる森が、すっと静まる。呑まれるはずだった森は、御す力を得たのだった。<br><br>謎の通貨の名が分かる：<b>「原初の核」</b>。原初掌握の全容が開かれ、<b>原初回帰</b>の層に届いた証になる。<br>もう森が天井で終わることはない。生産は旧き天井を超えて、どこまでも伸びていく。',
        function(){ sayPriority('掴んだわ……！ 無秩序の自然を、御す力を。もう森に呑まれることはないの。{PlayerName}、見てて。ここから先は、誰も見たことのない森よ。'); });
      toast('<b>原初回帰</b>：謎の通貨は「原初の核」だった', 'ntMilestone');
      refresh();
      saveGame(true);
      return;
    }
    var pend = pendingCores(true);
    showStory('無秩序の自然',
      '生産が旧き天井（約1.8e308）に達した。森は制御を失って荒ぶり、蔦と花と光が渦になって——{PlayerName}とミューを、呑み込んだ。<br><br>この周回はここで終わり、<b>強制自然転輪</b>になる。森の核は通常の計算で <b>+' + fmt(pend) + '</b> 得られるわ。<br>そして、呑まれた森の奥から、正体不明の通貨が <b>' + gain + ' 個</b> こぼれ落ちてきた……。',
      function(){ capInProgress = false; doAscend(true); });
    refresh();
    saveGame(true);
  }
  $('ascendBtn').addEventListener('click', function(){
    if(!canAscend()) return;
    var mysPendC = pendingMystery();
    var bdM = coreBreakdown(capAscensionNow());
    var mysTxt = mysPendC > 0 ? '<br>カンスト超えの実りとして <b>原初の核 +' + fmt(mysPendC) + '</b> も得られるわ。' : '';
    $('ascConfirmText').innerHTML = 'しずく・花・通常強化・一度きりの恵みを還すわ。' + coreForecastHTML(bdM) + mysTxt + '<br>実績とツリーは残るから、安心してちょうだい。';
    openModal('ascModal');
  });
  $('ascCancel').addEventListener('click', function(){ closeModal('ascModal'); });
  $('ascConfirm').addEventListener('click', function(){ closeModal('ascModal'); doAscend(); });

