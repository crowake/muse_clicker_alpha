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
    state.dew = BN_ZERO; state.flowers = BN_ZERO; state.clicks = BN_ZERO; state.segments = 0;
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
       stream in the next run via bloomMult). The allocation weights
       need no handling here at all: they live in state.beeCfg,
       outside this reset target, so they are kept structurally. */
    if(state.bee){
      var bOff = state.bee.offered || BN_ZERO, bFld = state.bee.fields || {}, bSw = state.bee.swarms || 0, bLife = state.bee.lifePollinated || BN_ZERO;
      /* alpha.196: the queen, her jelly stock, the conversion
         baseline and the field investment levels are permanent
         side too — the queen is not a per-run creature */
      var bQueen = !!state.bee.queen, bJelly = state.bee.jelly || BN_ZERO, bJellyBase = state.bee.jellyBase || BN_ZERO, bJellyLv = state.bee.jellyLv || {};
      state.bee = defaultBee();
      state.bee.offered = bOff; state.bee.fields = bFld; state.bee.swarms = bSw; state.bee.lifePollinated = bLife;
      state.bee.queen = bQueen; state.bee.jelly = bJelly; state.bee.jellyBase = bJellyBase; state.bee.jellyLv = bJellyLv;
    }
    /* soil (alpha.132): the depth is the RUN's progress and
       returns to 0 at every ascension. With 土壌の常駐 the layer
       itself stays unlocked and the PEAK depth is held on the
       permanent side, so the return acceleration can pull the
       new run's soil back up in its opening minutes; without the
       node the soil returns to the forest entirely, peak
       included, and the time wall restarts with the run like the
       other layers. (Blessings are per-run and were cleared
       above: their acceleration simply stops applying.) */
    if(state.soil && !(state.tree && state.tree.so_home)) state.soil = defaultSoil();
    else if(state.soil){
      state.soil.peak = Math.max(state.soil.peak || 0, soilLevel());
      state.soil.level = 0;
      state.soil.frac = 0;
    }
    /* birds: flock, song and groves return to the forest; the
       lifetime carried total persists (the permanent side) */
    if(state.bird){
      var bdCarried = state.bird.carried || BN_ZERO;
      state.bird = defaultBird();
      state.bird.carried = bdCarried;
    }
    /* vines: this run's web unwinds; the lifetime woven total persists.
       beta.18: the peak (high-water mark) also persists across the
       reset, raised to the web's final reach if that was higher, so
       the return acceleration can pull the new run back up to it. */
    if(state.vine){
      var vnWoven = state.vine.woven || BN_ZERO;
      var vnPeak = bnCmp(state.vine.peak || BN_ZERO, state.vine.web || BN_ZERO) >= 0 ? (state.vine.peak || BN_ZERO) : (state.vine.web || BN_ZERO);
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
      /* alpha.148: a specialized株 hands back its own KIND's
         seed ('all'株 to the legacy stock, as before) */
      if(!keepPlants && state.fruit.plants) state.fruit.plants.forEach(function(p){
        if(p && p.sp){ var ak = spKindKeyOf(p.t, p.spk); if(ak) addSpKindStock(ak, 1); else addSpStock(p.t, 1); }
      });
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
      if(aliveLayout.length) state.fruit.lastLayout = aliveLayout.map(function(p){
        var e = { t: p.t, sp: p.sp ? 1 : 0 };
        if(p.sp){ var lk = spKindKeyOf(p.t, p.spk); if(lk) e.spk = lk; }
        return e;
      });
      if(keepPlants){
        state.fruit.clearedAt = 0;
      }else{
        state.fruit.plants = []; state.fruit.nextAt = Date.now() + beeTimerDurationMs(fruitCycleMs()); state.fruit.kind = null; state.fruit.clearedAt = Date.now(); state.fruit.started = false;
      }
    }
    state.run = { dew: BN_ZERO, flowers: BN_ZERO };
    runZone = 0;
    activeBuffs = [];
    showAlraunePortrait(false); /* buffs cleared: the portrait state flips back here */
    tendrils = []; sinceFlower = 0; lastStageIdx = 0;
    resetVineVisuals(); /* beta.74: canvas + sprite wipe (was svg.innerHTML) */
    frame.classList.remove('grown');
    stageNameEl.textContent = stages[0].name;
    if(forced){
      sayPriority('……ごめんね、{PlayerName}。呑まれちゃった。でも大丈夫、核は残ったし、謎の通貨も手に入ったわ。また一緒に育てましょ。');
      toast('強制自然転輪 <b>森の核 +' + fmt(pend) + '</b>／謎の通貨を獲得', 'ntAscend');
    }else{
      sayPriority('自然転輪……森が光に還っていくわ。でも大丈夫、核と年輪は残ってる。ここから、もっと大きな森に育てましょ。');
      toast('自然転輪完了 <b>森の核 +' + fmt(pend) + '</b>' + (mysGain > 0 ? '／天井超えで <b>原初の核 +' + fmt(mysGain) + '</b>' : ''), 'ntAscend');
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
  /* The ceiling's re-arm time (seconds of live tick time,
     PROVISIONAL value). The watch itself (run.dew >= CAP_BN)
     is unchanged, and the reset in doAscend works — the
     soft-lock this guards against lives one step later: with
     a thick enough permanent side (both trees, achievements,
     the vine2 log shelves, resident soil, the herald start
     levels), a fresh run's baseline production can cross the
     old ceiling again inside a single 250ms tick, so the modal
     re-opened the instant it was closed, forever — and each
     cycle re-granted its mystery currency, because doAscend
     replaces state.run and with it the capGranted flag.
     alpha.99 first answered with a flat 30s re-arm on every
     run; alpha.100 makes the re-arm CONDITIONAL (Ake,
     2026-12-03): before the entry can be afforded, repeated
     caps are the designed road TO the entry — each cap pays
     its mystery currency, and the entry's price is paid out
     of exactly that accumulation — so the ceiling stays
     ungated while the cumulative earned total
     (stats.mysteryTotal, the same figure the primal fog's
     visibility reads) is below the entry's cheapest-path
     cost. Once the total reaches that cost, the entry stands
     buyable and the instant re-cap is pure trap: from then
     on, each run must accumulate CAP_REARM_S of live time
     before the ceiling can swallow it. A legitimate climb
     takes minutes even under the critical runaway, so the
     arm time never binds in normal play; in the degenerate
     state it opens a playable window between caps (long
     enough to reach the ？？？ panel and buy the entry), and
     a save already past the threshold is gated from its
     first run after boot. The threshold reads the entry
     cost out of the tree defs via ptreePathCost, so it
     follows if the entry's price ever changes. The counter
     is state.run.capArmT, accumulated by the main loop's
     ceiling block — frozen ticks return before that block,
     so the presentation itself never eats the window. */
  var CAP_REARM_S = 300;
  function capRearmNeed(){
    var total = (state.stats && state.stats.mysteryTotal) || 0;
    return ptreePathCost('ptree_entry') <= total ? CAP_REARM_S : 0;
  }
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
    if(state.primal && state.primal.m_mys) g += 1;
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
    return pendingMysteryBreakdown().total;
  }
  /* The same grant, split into the terms the ascension pane's
     forecast displays (alpha.260): the base 1 for reaching the
     ceiling, the over-ceiling term, and the flat bonus. The
     pane's headline and rows read THIS object, and
     pendingMystery() returns its total, so what the pane
     promises and what an ascension pays can never drift apart.
     Display only — the arithmetic is the grant's own. */
  function pendingMysteryBreakdown(){
    var L = bnLog10(state.run.dew);
    var none = { total: 0, base: 0, over: 0, flat: 0, L: L };
    if(!state.limitBroken) return none;
    if(L === -Infinity || L < CAP_LOG) return none;
    /* alpha.156: the income side of the primal repricing pair.
       The old form paid 1 core per full 10 orders past the
       ceiling — linear in the over-ceiling distance. Against
       the new depth-band prices (x~3 per depth, one-shot total
       ~190k cores) a linear income could never inflate, and
       core-income inflation IS the primal phase's gate (no
       separate unlock gates by design). The new form adds a
       quadratic term in the same units — x = tens of orders
       past the ceiling, gain = 1 + floor(x + x^2/4) + flat —
       echoing the forest-core formula's squared grammar.
       Values (before the flat bonus): L=400 -> 31, L=500 ->
       112, L=700 -> 423, L=1000 -> 1266, L=2000 -> 7325.
       At the ceiling itself it still pays exactly 1, so the
       cap grant and the first over-ceiling ascension agree.
       Placeholder curve, tuned with the prices as a pair. */
    var x = (L - CAP_LOG) / 10;
    var over = Math.floor(x + x * x / 4);
    var flat = mysteryBonusFlat();
    return { total: 1 + over + flat, base: 1, over: over, flat: flat, L: L };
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
       entry. capInProgress alone cannot guard a reload: it lives
       only in memory, so a page reloaded with the modal still
       open re-entered doCap on its first tick and granted again —
       once per reload. The grant therefore rides on a PERSISTED
       per-run flag: state.run.capGranted is set in the same
       breath as the grant and saved immediately, so the grant,
       the mark and the save are one indivisible step.
       beta.69: the cores and the run reset no longer wait for
       the modal to close — doAscend(true) settles them in this
       same synchronous pass, right after the presentation opens
       (below). The flag still earns its keep for the one gap
       that remains: a page that dies between this grant-save
       and the settle re-enters doCap on its first tick with the
       run still at the ceiling, skips the grant (flag standing)
       and settles exactly once; the run reset in doAscend then
       clears the flag with the rest of the run. `gain` is still
       computed unconditionally so the modal copy reads the same
       on a re-show as it did on the first pass. A save written
       before the flag existed simply has it unset — treated as
       not yet granted, no migration. */
    var gain = mysteryGainOnCap();
    if(!state.run.capGranted){
      state.stats.caps = (state.stats.caps || 0) + 1;
      state.mystery = (state.mystery || 0) + gain;
      state.stats.mysteryTotal = (state.stats.mysteryTotal || 0) + gain;
      state.run.capGranted = true;
      saveGame(true);
    }
    /* alpha.238 (extras seat): the primal prototype resets its
       magic stock and route fills on every forced ascension —
       each run starts the contamination from zero (Ake
       2026-12-13). Placed outside the grant-once block so the
       death-gap re-entry above also lands on a reset state;
       the reset itself is idempotent. typeof-guarded like the
       other primalProto* seats: a no-op where the extras are
       absent (beta / production bakes). */
    if(typeof primalProtoOnCap === 'function') primalProtoOnCap();
    if(state.primal && state.primal.m_seed){
      checkAchievements();
      /* limit break — the second ascension */
      state.limitBroken = true;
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
    /* beta.69: 演出開始 → 転輪 → 時間停止. The settled record
       rides in the save (state.capStory) BEFORE the settle, so a
       page that goes away mid-presentation re-opens this same
       moment on the next boot (resumeCapStoryOnBoot) without
       settling twice — the run is already reset by then, so
       doCap can never fire for it again. The story copy states
       the amounts as paid: pend was computed from this state in
       this same synchronous pass, and doAscend(true) below pays
       exactly it, because nothing runs between the two. The
       achievement pass for the cap grant itself also runs
       inside the presentation (after beginCapPresentation), so
       its unlock toasts queue behind the silence like
       everything else this moment produces. */
    state.capStory = { pend: pend, gain: gain };
    /* alpha.245: arm the post-cap dialogue scene for this cap
       (11-notices.js) in the same breath as capStory, so a page
       that dies mid-presentation re-stages both on the next
       boot. When the story closes, Muse falls silent until
       the player's first action, speaks this cap's opening
       lines, and her everyday pools follow the cap era from
       there. The limit-break path above never reaches here —
       its own story and closing line stand as they are. A
       re-entry after the grant (the death-gap above) re-arms
       the same scene for the same cap count. */
    state.capDlg = { n: state.stats.caps, step: 0 };
    beginCapPresentation();
    checkAchievements();
    doAscend(true);
    saveGame(true);
  }
  /* ---- beta.69: the forced-ascension presentation ----
     Ake's sequence: 演出開始 → 転輪 → 時間停止 → 演出終了 → 時間再開.
     The moment the ceiling is reached, the story modal opens over
     a darkened, silent forest AND the forced ascension settles at
     once (doCap calls doAscend(true) immediately after opening
     the presentation). While the presentation is up, game time
     is stopped: the main loop's tick is a no-op that only keeps
     its dt anchor fresh (40-main-loop.js), so no production, no
     passive settlement, no timer advances — and the autosave
     keeps savedAt fresh, so the stopped span cannot accrue as
     an offline absence either. On close, every absolute-time
     anchor is shifted forward by the stopped span
     (capShiftAnchors), so the stopped minutes never return as
     ripening, buff time or job progress.
     暗転 is the #capDark overlay (07-primal.css): the world
     falls to near-black on a slow fade, under the still-lit
     story modal. 沈黙 is the gate in 11-notices.js: while the
     presentation is open, Muse's lines are dropped and her
     result line / toasts are queued, landing only when the
     moment ends. The limit-break story beside this one stays
     light and unstopped, by design: no run ends there. */
  var capFrozen = false;
  var capFreezeStart = 0;
  function capStoryHTML(pend, gain){
    return '生産が旧き天井（約1.8e308）に達した。森は制御を失って荒ぶり、蔦と花と光が渦になって——{PlayerName}とミューを、呑み込んだ。<br><br>この周回はここで終わり、<b>強制自然転輪</b>になった。森の核は通常の計算で <b>+' + fmt(pend) + '</b> 得られたわ。<br>そして、呑まれた森の奥から、正体不明の通貨が <b>' + gain + ' 個</b> こぼれ落ちてきた……。';
  }
  /* alpha.99: the forced-ascension scene is staged on the top
     screen. Until now the story modal opened over whatever pane
     the player happened to be in (the shop, in あけ's report);
     the pre-break ceiling is the run's climax, so the moment is
     moved home: the panel drawer and any full-screen tree are
     closed, and the primal pane's black fog (alpha.93's grain)
     spreads over the whole screen while the flat dark deepens —
     the forest being swallowed — with Muse's figure left
     hazily visible inside a soft clearing punched over her
     frame, the primal fog's own visual language. The fog canvas
     is painted once per presentation (and again only if the
     viewport is resized mid-scene); the spread itself is a CSS
     opacity transition, so the standing scene costs no frames.
     Only this presentation is staged so: the limit-break story
     beside it keeps its light, unstaged form, and nothing after
     the break changes. */
  function paintCapFog(){
    var cv = $('capFog');
    if(!cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = window.innerWidth, H = window.innerHeight;
    if(W <= 0 || H <= 0) return;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(4,6,5,0.99)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = primalFogGrainPattern(ctx);
    ctx.fillRect(0, 0, W, H);
    /* the clearing over Muse: centred on her frame, wide enough
       to hold her figure and the portrait's glow, its rim left
       slightly veiled (the punch never reaches full strength) so
       she reads as a figure inside the fog, not a cut-out. */
    var cx = W / 2, cy = H / 2, R = Math.max(170, Math.min(560, Math.min(W, H) * 0.44));
    if(frame){
      var fr = frame.getBoundingClientRect();
      if(fr.width > 0 && fr.height > 0){
        cx = fr.left + fr.width / 2;
        cy = fr.top + fr.height / 2;
        R = Math.max(170, Math.min(560, Math.max(fr.width, fr.height) * 0.68));
      }
    }
    ctx.globalCompositeOperation = 'destination-out';
    var gr = ctx.createRadialGradient(cx, cy, R * 0.22, cx, cy, R);
    gr.addColorStop(0, 'rgba(0,0,0,0.94)');
    gr.addColorStop(0.6, 'rgba(0,0,0,0.78)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  window.addEventListener('resize', function(){ if(capFrozen && document.body.classList.contains('cap-fog')){ paintCapFog(); stageCapGlow(); } });
  /* alpha.253: the presentation's keyboard lock. While
     body.cap-lock stands (beginCapPresentation to the story's
     close), a capture-phase guard swallows keydown before it
     can reach the game's handlers — the frame's Enter / Space
     tap above all — with one exemption: keys aimed inside the
     story modal, the presentation's one live surface. The
     pointer side is the #capShield (07-primal.css), and
     doClick gates itself on capInProgress as the last wall. */
  window.addEventListener('keydown', function(e){
    if(!document.body.classList.contains('cap-lock')) return;
    var sm = $('storyModal');
    if(sm && e.target && sm.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  /* ---- alpha.246: the ceiling's approach, staged ----
     Ake (2026-12-13): as the ceiling nears, the world darkens;
     at the cap itself, in the full dark, a pair of red beast
     eyes opens and looks at the player. Two seats, both pure
     presentation — nothing here reads back into production,
     state or saves.
     (1) The approach darkening (#ceilDark, 07-primal.css) rides
     the per-tick seat the old critical frame staging used
     (40-main-loop.js): a pure function of the run's log distance
     through the band just past e250 up to CAP_LOG, convex so
     most of the band stays a faint dusk the player can still
     work in and only the last stretch goes deep. It stands only
     while the ceiling hold is alive — the primal gift bought,
     the limit not yet broken, no cap presentation standing —
     and it is quantized to 0.02 steps behind a CSS transition,
     so the standing scene costs a style write only when the
     step actually changes.
     (2) The eyes (#capEyes) are the cap presentation's climax
     beat, sequenced inside beginCapPresentation below: the fog
     settles, then — in full dark, nothing brightening — the
     eyes play Ake's choreography (alpha.253): open from a
     slit, settle, blink once, narrow to a glare and hold
     still, close. Only then does light come, and only around
     Muse (#capGlow): the story opens onto her lit figure,
     and when the story closes the light spreads outward into
     the new run's dawn (endCapPresentation). No words, no
     explanation, every cap (PROVISIONAL: whether the beat
     changes with the cap count is undecided). Since alpha.253
     the eyes are silhouettes — a glowing red eye-shape only,
     no iris, pupil or highlight (Ake: the drawn eye was
     「まんま」) — and the design is its own, NOT the magic
     eye's vertical single eye. */
  var CEIL_DARK_FLOOR_LOG = 250;
  var CEIL_DARK_MAX = 0.82;
  /* alpha.254 (Ake 2026-12-14): the approach's weight moved
     into the last stretch. On his device the old composite
     (dark × fog transmittance) already hindered operation at
     log 303 and measured ≈0.09 at log 307.4 — the veil cost
     the player the run's final hours, not its final minutes.
     Both exponents steepened (dark 2.2 → 6, fog 1.6 → 6.5);
     the caps (0.82 / 0.62), the fog's start (t = 0.5), the
     band itself and the t = 1 composite (0.068) are all
     unchanged, so the two stages still read in order — the
     darkening does the long approach, the fog rushes the
     last of it. Nominal composite transmittance, before →
     after: log 285: 0.70 → 0.96 / 300: 0.26 → 0.62 /
     303: 0.18 → 0.44 / 307: 0.09 → 0.15 / 307.9: 0.07 →
     0.09 / cap: 0.068 → 0.068. PROVISIONAL knobs: CEIL_DARK_EXP
     and CEIL_FOG_EXP below. */
  var CEIL_DARK_EXP = 6;
  var ceilDarkShown = -1;
  /* the band's progress, shared by both approach stages
     (alpha.248): 0 outside the staging's gates — the cap
     presentation standing, the limit broken, the gift not
     yet bought, or the run at or below the band's floor. */
  function ceilingBandT(){
    if(capInProgress || state.limitBroken) return 0;
    if(!(state.stats && state.stats.primalBought)) return 0;
    if(!state.run || !state.run.dew) return 0;
    var L = bnLog10(state.run.dew);
    if(L === -Infinity || L <= CEIL_DARK_FLOOR_LOG) return 0;
    var t = (L - CEIL_DARK_FLOOR_LOG) / (CAP_LOG - CEIL_DARK_FLOOR_LOG);
    return t > 1 ? 1 : t;
  }
  function ceilingDarkOpacity(){
    return Math.round(CEIL_DARK_MAX * Math.pow(ceilingBandT(), CEIL_DARK_EXP) * 50) / 50;
  }
  /* ---- alpha.248: the approach's second stage — fog ----
     Ake (2026-12-13): 「始まったらまず暗く。そして進むと
     靄がかかり…」 — the darkening is only the first stage.
     In the band's latter half the darkness itself gains
     weather: the primal's grain fog (#ceilFog, a canvas
     painted ONCE with primalFogGrainPattern — the same
     grain the cap scene's fog and the primal pane speak)
     creeps over the dimmed world and thickens toward the
     ceiling, so the cap presentation's own fog reads as a
     continuation of weather already standing, not a new
     effect arriving from nowhere. Updates are opacity and
     transform only — the canvas is never repainted per
     frame (the primal tree fog's lesson); a slow CSS drift
     (transform, gated by the .ceil-fog-on class) gives the
     standing mist its breath.
     Band (PROVISIONAL): the fog's progress u starts at
     t = 0.5 (L ≈ 279.1) and rises as CEIL_FOG_MAX × u^CEIL_FOG_EXP
     (1.6 at alpha.248; 6.5 since the alpha.254 retune —
     see the note at CEIL_DARK_EXP)
     to the ceiling, quantized to the same 0.02 steps as
     the darkening and driven from the same tick seat. The
     gates are the darkening's own (ceilingBandT), so the
     fog yields the moment the cap presentation takes the
     screen — its grain fog fades in over this one's
     fade-out, one weather handing over to itself. */
  var CEIL_FOG_START_T = 0.5;
  var CEIL_FOG_MAX = 0.62;
  var CEIL_FOG_EXP = 6.5;
  var ceilFogShown = -1;
  var ceilFogPainted = false;
  function ceilingFogU(){
    var t = ceilingBandT();
    if(t <= CEIL_FOG_START_T) return 0;
    var u = (t - CEIL_FOG_START_T) / (1 - CEIL_FOG_START_T);
    return u > 1 ? 1 : u;
  }
  function ceilingFogOpacity(){
    var u = ceilingFogU();
    if(u <= 0) return 0;
    return Math.round(CEIL_FOG_MAX * Math.pow(u, CEIL_FOG_EXP) * 50) / 50;
  }
  /* ---- alpha.250: the approach breathes ----
     Ake (2026-12-14): the approach read as a still picture
     — 「暗くなるだけ？動的エフェクトなし？」 Two motions,
     both pure presentation and both ridden on seats that
     already exist, so the standing scene still costs no
     per-frame work:
     (1) The fog's drift (a CSS transform animation on the
     once-painted canvas) was a fixed 90s sway — too slow
     to see. Its period and travel now follow the fog's
     own progress u: the driver below writes the CSS
     variables the keyframes read, on the same quantized
     steps that move the fog's opacity. Far out the mist
     barely stirs (34s period, ±1.1% travel); near the
     ceiling it drifts wide and quick (12s, ±2.6%) — the
     weather itself hurrying as the end of the band nears.
     (2) In the band's deep stretch (t ≥ 0.8, PROVISIONAL)
     the darkness breathes: a second black veil
     (#ceilBreath) runs a slow, small CSS opacity cycle
     (11s, at most +.05) over the standing dark — a swell,
     never a flicker. The driver only toggles its class at
     the band's edge; when the gates fall (the cap takes
     the screen, the limit breaks) the class falls with
     them and the cap's own staging owns the dark. */
  var CEIL_FOG_DRIFT_DUR_FAR = 34, CEIL_FOG_DRIFT_DUR_NEAR = 12;
  var CEIL_FOG_AMP_X_FAR = 1.1, CEIL_FOG_AMP_X_NEAR = 2.6;
  var CEIL_FOG_AMP_Y_FAR = 0.7, CEIL_FOG_AMP_Y_NEAR = 1.6;
  var CEIL_BREATH_START_T = 0.8;
  var ceilBreathShown = false;
  function ceilFogDriftParams(u){
    return {
      dur: CEIL_FOG_DRIFT_DUR_FAR + (CEIL_FOG_DRIFT_DUR_NEAR - CEIL_FOG_DRIFT_DUR_FAR) * u,
      ax: CEIL_FOG_AMP_X_FAR + (CEIL_FOG_AMP_X_NEAR - CEIL_FOG_AMP_X_FAR) * u,
      ay: CEIL_FOG_AMP_Y_FAR + (CEIL_FOG_AMP_Y_NEAR - CEIL_FOG_AMP_Y_FAR) * u
    };
  }
  function paintCeilFog(){
    var cv = $('ceilFog');
    if(!cv) return;
    var W = window.innerWidth, H = window.innerHeight;
    if(W <= 0 || H <= 0) return;
    /* the element box is oversized by the CSS (108%) so
       the drift never uncovers an edge; the bitmap is
       painted at half scale — the grain's soft blotches
       lose nothing the eye can catch, and the standing
       canvas stays cheap to composite. No clearing is
       punched: she is not swallowed yet; the whole world
       simply gets misty. */
    var S = 0.5, BW = Math.round(W * 1.08), BH = Math.round(H * 1.08);
    cv.width = Math.round(BW * S);
    cv.height = Math.round(BH * S);
    var ctx = cv.getContext('2d');
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(4,6,5,0.99)';
    ctx.fillRect(0, 0, BW, BH);
    ctx.fillStyle = primalFogGrainPattern(ctx);
    ctx.fillRect(0, 0, BW, BH);
    ceilFogPainted = true;
  }
  window.addEventListener('resize', function(){ if(ceilFogShown > 0){ ceilFogPainted = false; paintCeilFog(); } });
  function updateCeilingDark(){
    var o = ceilingDarkOpacity();
    if(o !== ceilDarkShown){
      ceilDarkShown = o;
      var el = $('ceilDark');
      if(el) el.style.opacity = o > 0 ? String(o) : '';
    }
    var f = ceilingFogOpacity();
    if(f !== ceilFogShown){
      ceilFogShown = f;
      var fel = $('ceilFog');
      if(fel){
        if(f > 0 && !ceilFogPainted) paintCeilFog();
        fel.style.opacity = f > 0 ? String(f) : '';
        fel.classList.toggle('ceil-fog-on', f > 0);
        if(f > 0){
          var dp = ceilFogDriftParams(ceilingFogU());
          fel.style.setProperty('--ceilFogDriftDur', dp.dur.toFixed(1) + 's');
          fel.style.setProperty('--ceilFogAmpX', dp.ax.toFixed(2) + '%');
          fel.style.setProperty('--ceilFogAmpY', dp.ay.toFixed(2) + '%');
        }
      }
    }
    var bOn = ceilingBandT() >= CEIL_BREATH_START_T;
    if(bOn !== ceilBreathShown){
      ceilBreathShown = bOn;
      var bel = $('ceilBreath');
      if(bel) bel.classList.toggle('ceil-breath-on', bOn);
    }
  }
  /* alpha.255: in the short cap presentation (caps >= 3), the
     story opens this long after the darkness stands — long
     enough for 暗くなる to register, short enough to read as
     a fast-forward beside the full form's 6.6s. Provisional. */
  var CAP_SHORT_STORY_MS = 1600;
  var capEyesTimers = [];
  function clearCapEyes(){
    for(var i = 0; i < capEyesTimers.length; i++) clearTimeout(capEyesTimers[i]);
    capEyesTimers = [];
    document.body.classList.remove('cap-eyes');
  }
  /* alpha.253: the light around Muse (#capGlow) shares the
     fog clearing's geometry — the same centre and radius
     paintCapFog punches over her frame — so the light stands
     exactly where the fog already leaves her visible. Sized
     here, at staging time and on resize; the CSS owns the
     fades and the dawn's spread. */
  function stageCapGlow(){
    var el = $('capGlow');
    if(!el) return;
    var W = window.innerWidth, H = window.innerHeight;
    if(W <= 0 || H <= 0) return;
    var cx = W / 2, cy = H / 2, R = Math.max(170, Math.min(560, Math.min(W, H) * 0.44));
    if(frame){
      var fr = frame.getBoundingClientRect();
      if(fr.width > 0 && fr.height > 0){
        cx = fr.left + fr.width / 2;
        cy = fr.top + fr.height / 2;
        R = Math.max(170, Math.min(560, Math.max(fr.width, fr.height) * 0.68));
      }
    }
    el.style.left = Math.round(cx - R) + 'px';
    el.style.top = Math.round(cy - R) + 'px';
    el.style.width = Math.round(R * 2) + 'px';
    el.style.height = Math.round(R * 2) + 'px';
  }
  var capDawnTimer = 0;
  function clearCapDawn(){
    if(capDawnTimer){ clearTimeout(capDawnTimer); capDawnTimer = 0; }
    document.body.classList.remove('cap-dawn');
    document.body.classList.remove('cap-glow');
  }
  function beginCapPresentation(){
    var cs = state.capStory;
    if(!cs) return;
    capInProgress = true;
    capFrozen = true;
    capFreezeStart = Date.now();
    capSilenceBegin();
    /* stage the scene on the top screen: close the panel drawer
       and any full-screen tree, so Muse's frame is the stage */
    closePanelDrawer();
    if($('treeScreen') && $('treeScreen').classList.contains('open')) closeTree();
    if($('ptreeScreen') && $('ptreeScreen').classList.contains('open')) closePtree();
    paintCapFog();
    stageCapGlow();
    document.body.classList.add('cap-dark');
    document.body.classList.add('cap-fog');
    /* alpha.253: input locks from this moment until the story
       closes (endCapPresentation lifts it) — Ake found the
       forest answerable to taps mid-presentation */
    document.body.classList.add('cap-lock');
    /* alpha.246, choreography alpha.253: the climax beat. The
       story no longer opens at once. The darkness settles
       first (the fog's own 2.6s spread); at 1.5s the beast's
       eyes play their one keyframed pass in the CSS (open —
       blink — narrow and hold — close, 3.7s), the whole
       segment in full dark. Only once the eyes have closed
       (5.3s) does light come, and only around Muse
       (cap-glow, a 1.2s gather); at 6.6s the story opens onto
       her lit figure. The whole beat lives inside the frozen
       span — capFreezeStart was taken above, so
       capShiftAnchors hands these seconds back to the anchors
       on close like the rest of the presentation, and game
       time never notices. A boot resume re-stages the same
       beat through this same function. */
    /* alpha.255: from the THIRD forced ascension on, the full
       beat is くどい — the caps now arrive minutes apart, and
       Ake asked for a fast-forward shape (2026-12-14). The
       form is decided by the cap count THIS ascension became:
       state.stats.caps was already incremented in doCap (and
       persisted before any save that can resume here), so
       caps 1–2 play the full form above and caps >= 3 play
       the short form: 暗くなる → ウィンドウ → 明るくなる —
       no eyes, no local light before the story; the darkness
       stands, the story opens at CAP_SHORT_STORY_MS, and the
       dawn on close is endCapPresentation's own 2.8s lift of
       the fog and dark, unchanged. The input lock and the
       silence span cover the short form exactly as they cover
       the full one — only the middle beats are skipped. */
    var capShortForm = ((state.stats && state.stats.caps) || 0) >= 3;
    clearCapEyes();
    clearCapDawn();
    if(capShortForm){
      capEyesTimers.push(setTimeout(function(){
        showStory('無秩序の自然', capStoryHTML(cs.pend, cs.gain), function(){ endCapPresentation(); });
      }, CAP_SHORT_STORY_MS));
      return;
    }
    capEyesTimers.push(setTimeout(function(){
      document.body.classList.add('cap-eyes');
    }, 1500));
    capEyesTimers.push(setTimeout(function(){
      document.body.classList.remove('cap-eyes');
      document.body.classList.add('cap-glow');
    }, 5300));
    capEyesTimers.push(setTimeout(function(){
      showStory('無秩序の自然', capStoryHTML(cs.pend, cs.gain), function(){ endCapPresentation(); });
    }, 6600));
  }
  function endCapPresentation(){
    var span = capFreezeStart > 0 ? Date.now() - capFreezeStart : 0;
    if(span > 0) capShiftAnchors(span);
    capFrozen = false;
    capFreezeStart = 0;
    clearCapEyes(); /* alpha.246: the eyes beat leaves no timers or classes behind */
    /* alpha.253: the input lock lifts HERE, in the same pass
       that ends the silence's guard below — the story has
       closed, so the very next tap is a real tap again and
       breaks the alpha.245 silence exactly as designed. The
       dawn spread that follows is presentation over live
       input, not part of the lock. */
    document.body.classList.remove('cap-lock');
    /* alpha.253: the dawn. The dark does not snap away when
       the story closes: the light standing around Muse
       spreads outward (cap-dawn — the glow swells while the
       fog and the flat dark lift under it over 2.8s), the
       first light of the new run. Pure presentation: every
       state step below — the silence's end, the dialogue
       scene, the save — runs at this same moment exactly as
       before, ungated by the spread; the class cleanup rides
       a timer and leaves nothing behind. */
    document.body.classList.add('cap-dawn');
    if(capDawnTimer) clearTimeout(capDawnTimer);
    capDawnTimer = setTimeout(function(){
      capDawnTimer = 0;
      document.body.classList.remove('cap-dark');
      document.body.classList.remove('cap-fog');
      document.body.classList.remove('cap-glow');
      document.body.classList.remove('cap-dawn');
    }, 2900);
    delete state.capStory;
    capInProgress = false;
    capSilenceEnd();
    /* alpha.245: the post-cap dialogue scene takes the bubble
       from here — silence until the player's first action
       (capDlgOnStoryClosed in 11-notices.js). Runs after the
       silence flush, so this moment's queued toasts still land
       and the silence is the last word of the pass. */
    capDlgOnStoryClosed();
    saveGame(true);
  }
  /* Every absolute-time anchor the live loop and the boot settle
     read, shifted forward by the stopped span — betaAdvanceAnchors'
     anchor set with freezeOffline's sign. Anchors move only while
     they read as live bookkeeping (> 0), the house convention.
     Deliberately NOT shifted: savedAt (the autosave kept it fresh
     through the freeze, so no absence accrues) and the UI / input
     cadences, which measure the player's real actions, not the
     forest's clock. */
  function capShiftAnchors(spanMs){
    if(state.soil && state.soil.lastAt > 0) state.soil.lastAt += spanMs;
    if(state.humus && state.humus.lastAt > 0) state.humus.lastAt += spanMs;
    if(state.fruit){
      if(state.fruit.nextAt > 0) state.fruit.nextAt += spanMs;
      if(state.fruit.plants) state.fruit.plants.forEach(function(p){
        if(!p) return; /* alpha.218: an empty plot has no anchors */
        if(p.m > 0) p.m += spanMs;
        if(p.u > 0) p.u += spanMs;
        if(p.r > 0) p.r += spanMs;
      });
    }
    if(state.bird && state.bird.groves) state.bird.groves.forEach(function(g){ if(g.u > 0) g.u += spanMs; });
    if(state.bphase && Array.isArray(state.bphase.jobs)) state.bphase.jobs.forEach(function(j){ if(j && j.start > 0) j.start += spanMs; });
    for(var ci = 0; ci < activeBuffs.length; ci++) activeBuffs[ci].until += spanMs;
    if(nextEventAt > 0) nextEventAt += spanMs;
    if(pendingOrb) orbExpiresAt += spanMs;
    lastEventSpawnAt += spanMs;
    if(state.lastAscAt > 0) state.lastAscAt += spanMs;
  }
  function sanitizeCapStory(src){
    if(!src || typeof src !== 'object') return null;
    var pend = Number(src.pend), gain = Number(src.gain);
    if(!isFinite(pend) || pend < 0 || !isFinite(gain) || gain < 0) return null;
    return { pend: pend, gain: gain };
  }
  /* Boot: a presentation left open when the page went away is
     re-opened — the ascension already settled before that save
     was written, so this only re-stages the dark, silent moment
     (frozen again until closed) and never settles a second time. */
  function resumeCapStoryOnBoot(){
    var cs = sanitizeCapStory(state.capStory);
    if(!cs){
      /* no pending presentation: leave the state keyless, so
         saves that never met the ceiling carry no trace of it */
      if('capStory' in state) delete state.capStory;
      return;
    }
    state.capStory = cs;
    beginCapPresentation();
  }
  $('ascendBtn').addEventListener('click', function(){
    if(!canAscend()) return;
    var mysPendC = pendingMystery();
    var bdM = coreBreakdown(capAscensionNow());
    var mysTxt = mysPendC > 0 ? '<br>天井超えの実りとして <b>原初の核 +' + fmt(mysPendC) + '</b> も得られるわ。' : '';
    $('ascConfirmText').innerHTML = 'しずく・花・通常強化・一度きりの恵みを還すわ。' + coreForecastHTML(bdM) + mysTxt + '<br>実績とツリーは残るから、安心してちょうだい。';
    openModal('ascModal');
  });
  $('ascCancel').addEventListener('click', function(){ closeModal('ascModal'); });
  $('ascConfirm').addEventListener('click', function(){ closeModal('ascModal'); doAscend(); });

