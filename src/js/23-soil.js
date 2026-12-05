"use strict";
  /* ================= soil （土壌） ==============================
     The e50 band's layer, companion to 上限突破・弐: where the cap
     break is a reward for REACHING, soil is a reward for TIME.
     It is a deliberate time wall — soil deepens only with elapsed
     real time (online ticks and offline absence alike).
     alpha.132 REBUILD (the soil redesign, decision doc
     2026-12-05): there is no depth cap any more. Each layer takes
     longer than the one before — T(n) = 30 + 0.3132 x n^2
     effective seconds to grow layer n — so time itself is the
     soft cap (depth grows with the cube root of time: ~150
     layers at 100h, ~320 at 1000h, unaccelerated). Depth is
     decided by "time x acceleration" and NOTHING else: the two
     frames that used to add effective steps on top of the grown
     depth (the 土 harvest passive's extra steps and the vine2
     soil steps channel) are retired as effects — the passive
     keeps only its time side, and the steps channel's stored
     value stays in the save, inert, until the humus flight
     converts it. What used to RAISE THE CAP now ACCELERATES the
     clock instead: the tree's soil branch (so_deep1..5) and the
     four soil blessings multiply the growth speed, joining the
     orchard-side channels （土の種 / 土 passive time side / vine2
     time channel) in the one soilAccelMult() below. Ascension
     resets the depth (the run's progress); with 土壌の常駐 the
     layer stays unlocked and the PEAK depth is held, and while
     the depth is below the peak a fixed RETURN multiplier pulls
     it back within the opening of the run. Grown soil lifts ALL
     production (SOIL_LOG_PER_STEP per layer, folded into
     finishProd) and feeds the fruit garden ahead of it: every
     SOIL_STEPS_PER_SEED layers add a bonus seed to each harvest
     (capped), the e50 -> e100 bridge. Unlock mirrors the other
     layers: the e50-band blessing 豊かな土の恵み opens it for
     the run; the tree node 土壌の常駐 makes the unlock
     permanent. All tuning constants live here so real play can
     rebalance — every number of the new form is a PLACEHOLDER
     pending test play. */
  var SOIL_LAYER_BASE = 30;         /* T(n) = BASE + QUAD x n^2 (PLACEHOLDER, curve C) */
  var SOIL_LAYER_QUAD = 0.3132;
  var SOIL_LOG_PER_STEP = 1.1;      /* all-production log10 per layer */
  var SOIL_STEPS_PER_SEED = 16;     /* harvest bonus: +1 seed per 16 layers */
  var SOIL_SEED_BONUS_CAP = 2;
  /* tree soil branch: each so_deep node multiplies the soil
     clock by this (PLACEHOLDER: x2 per node, x32 for the whole
     branch — deliberately NOT bound by the old x4 guideline,
     per the 2026-12-05 decision; test play will tune it) */
  var SOIL_TREE_ACCEL_PER = 2;
  /* return acceleration: while the depth is below the held
     peak, the clock runs this many times faster (PLACEHOLDER:
     a fixed x50 — the peak-77 reference depth returns in
     S(77)/50 ~ 17 min on this multiplier alone; deeper peaks
     take longer, and reinforcing those is the primal side's
     job, per the 2026-12-05 decision) */
  var SOIL_RETURN_MULT = 50;
  /* Effective seconds to grow layer n (from depth n-1 to n). */
  function soilLayerSec(n){ return SOIL_LAYER_BASE + SOIL_LAYER_QUAD * n * n; }
  function soilUnlocked(){ return !!((state.tree && state.tree.so_home) || (state.once && state.once.soilbed)); }
  function soilLevel(){ return state.soil ? Math.floor(state.soil.level || 0) : 0; }
  function soilPeak(){ return state.soil ? Math.max(soilLevel(), Math.floor(state.soil.peak || 0)) : 0; }
  /* ---- the acceleration sum (one reader, pane-displayable) --
     Every channel that hurries the soil's clock, multiplied
     together: the orchard side （土の種 seed factor, the 土
     passive's time side, the vine2 soil time channel), the
     tree's soil branch as staged multipliers, this run's soil
     blessings, and the return multiplier while below peak.
     The unaccelerated clock (all channels at 1) is the
     calibration baseline. */
  function soilTreeAccelMult(){
    var m = 1;
    if(!state.tree) return m;
    ['so_deep1','so_deep2','so_deep3','so_deep4','so_deep5'].forEach(function(id){ if(state.tree[id]) m *= SOIL_TREE_ACCEL_PER; });
    return m;
  }
  function soilBlessAccelMult(){ return onceAggregates().soilAccel; }
  function soilReturnMult(){ return soilLevel() < soilPeak() ? SOIL_RETURN_MULT : 1; }
  function soilAccelMult(){
    return seedMult('soil') * soilPassiveTimeMult() * vine2ChanMult('soil', 'time')
      * soilTreeAccelMult() * soilBlessAccelMult() * soilReturnMult();
  }
  /* Advance the soil by ACCELERATED (effective) seconds: whole
     layers fold into level — each costing its own T(n) — and
     the sub-layer remainder stays in frac, in the same
     effective seconds. The peak follows the depth up. There is
     no cap: the loop count is the layers actually grown, which
     the cubic cumulative keeps small for any real span (the
     guard only fences off fabricated-input absurdity; hitting
     it just leaves the rest of the credit in frac for the next
     sync). */
  function soilAdvance(sec){
    if(!(sec > 0) || !state.soil) return;
    state.soil.frac = (state.soil.frac || 0) + sec;
    var guard = 0;
    while(state.soil.frac >= soilLayerSec(soilLevel() + 1)){
      state.soil.frac -= soilLayerSec(soilLevel() + 1);
      state.soil.level = soilLevel() + 1;
      if(++guard > 2000000) break;
    }
    if(soilLevel() > (state.soil.peak || 0)) state.soil.peak = soilLevel();
  }
  /* The soil's clock is a saved wall-clock anchor (state.soil.lastAt),
     NOT the main loop's dt. The loop's dt is clamped to 5s per tick
     (it exists to keep dew sane after a sleep), and intervals are
     throttled or paused while the page sits in a background tab —
     under dt accounting the soil silently lost all of that time,
     and because the autosave kept refreshing savedAt, the offline
     pass on the next load could never give it back either: the
     in-progress fraction looked "not saved". With the anchor saved
     alongside frac, soilSync credits each real second exactly once
     — foreground ticks, a backgrounded page waking up, and a full
     reload all read the same anchor, so no span is ever counted
     twice (the anchor moves to now on every sync) and none is
     dropped. While the layer is locked the anchor simply tracks
     now, so no time banks up before the soil even opens. Saves
     from before the anchor existed seed it from savedAt, which
     credits the absence since that save exactly as the old
     offline pass did. */
  function soilSync(){
    if(!state.soil) return;
    var now = Date.now();
    if(!soilUnlocked()){ state.soil.lastAt = now; return; }
    if(!state.soil.lastAt) state.soil.lastAt = state.savedAt || now;
    var elapsed = (now - state.soil.lastAt) / 1000;
    state.soil.lastAt = now;
    /* the elapsed real seconds are credited through the one
       acceleration sum (soilAccelMult): the orchard channels
       （土の種 / 土 passive time side / vine2 time channel), the
       tree branch, the run's blessings and the return
       multiplier. The wall itself never moves — acceleration
       only ever multiplies the credit. */
    if(elapsed > 0) soilAdvance(elapsed * soilAccelMult());
  }
  function soilBoostLog(){
    if(!state.soil) return digPropLogSum('soillog') + vine2LayerLog('soil');
    /* Power side (alpha.132): the grown depth ITSELF x
       SOIL_LOG_PER_STEP — the extra-steps frames that used to
       widen this are retired, so the depth production reads is
       the depth time grew. (The humus flight adds its +log10(q)
       term here.) */
    /* dig equipment (STAGE 3): equipped soillog properties add
       into this same layer aggregate */
    return soilLevel() * SOIL_LOG_PER_STEP + digPropLogSum('soillog') + vine2LayerLog('soil');
  }
  /* Deep soil feeds the harvest ahead: bonus seeds per harvest.
     Reads the grown depth, still capped at SOIL_SEED_BONUS_CAP
     (+2). */
  function soilSeedBonus(){
    if(!soilUnlocked()) return 0;
    return Math.min(SOIL_SEED_BONUS_CAP, Math.floor(soilLevel() / SOIL_STEPS_PER_SEED));
  }
  function checkSoilActive(){
    if(!state.soil) return;
    if(soilUnlocked() && !state.soil.started){
      state.soil.started = true;
      notifyNew('soil', '土壌');
      sayPriority('ねえ{PlayerName}、足もとを見て。土が、静かに深くなり始めたわ。急がせられないもの——時間だけが育てるの。離れている間も、土は森を待っていてくれるわ。');
    }
  }
  /* alpha.128: the soil pane's subtabs （土壌／発掘／装備）,
     declared in PANEL_SUBTABS (33-panels) and persisted as
     the settings key soilTab — the shopTab pattern. The
     selection only flips which section wrapper is shown:
     the soil section proper (#soilSecSoil), the dig wrapper
     (#soilSecDig around #digBox) and the equipment wrapper
     (#soilSecEquip around #equipBox). The dig/equip boxes
     keep their own unlock-driven display management inside
     renderDig untouched — the wrappers are a second,
     independent gate, so nothing in 29-dig had to change
     and the equipment UI moves into its tab exactly as it
     stands (its mail-pattern rework is a later flight).
     While excavation is locked the 発掘／装備 buttons hide
     and the effective tab falls back to 土壌 (the vine
     pane's locked-side mould). All three sections keep
     rendering underneath exactly as before, so changes
     that happen while a tab is hidden are already
     reflected when the player switches over. */
  function soilTabNow(){
    var t = state.settings && state.settings.soilTab;
    if(t !== 'dig' && t !== 'equip') return 'soil';
    return digUnlocked() ? t : 'soil';
  }
  function applySoilTab(){
    var t = soilTabNow();
    var unl = digUnlocked();
    var secs = { soil: $('soilSecSoil'), dig: $('soilSecDig'), equip: $('soilSecEquip') };
    Object.keys(secs).forEach(function(k){
      if(secs[k]) secs[k].style.display = (t === k) ? '' : 'none';
    });
    var bar = $('soilSubtabs');
    if(bar) bar.querySelectorAll('button[data-soiltab]').forEach(function(b){
      var v = b.getAttribute('data-soiltab');
      var on = v === t;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if(v !== 'soil') b.style.display = unl ? '' : 'none';
    });
  }
  (function initSoilSubtabs(){
    var bar = $('soilSubtabs');
    if(!bar) return;
    bar.querySelectorAll('button[data-soiltab]').forEach(function(b){
      b.addEventListener('click', function(){
        var v = b.getAttribute('data-soiltab');
        setSetting('soilTab', (v === 'dig' || v === 'equip') ? v : 'soil');
        applySoilTab();
        saveGame(true);
      });
    });
  })();
  function renderSoil(force){
    var card = $('soilCard');
    if(!card) return;
    var unl = soilUnlocked();
    card.style.display = unl ? '' : 'none';
    var tile = $('statSoilTile');
    if(tile) tile.style.display = unl ? '' : 'none';
    /* STAGE 3: the excavation / equipment sections live in
       this card (in their own subtabs since alpha.128) and
       render on the same cadence */
    renderDig(force);
    applySoilTab();
    if(!unl) return;
    var lv = soilLevel(), peak = soilPeak();
    /* alpha.132: the depth IS the depth — no effective-level
       widening remains for the tile to summarise. */
    $('stSoil').textContent = lv + ' 段';
    if(!force && !paneOpen('soil')) return;
    var nt = $('soilNew');
    /* beta.51 (spec §7): this block only runs while the soil
       pane is open (or forced) — so reaching it with the pane
       open is exactly "the player has seen the soil pane", and
       the dig marker is marked seen here. The card's newtag
       lights for the dig opening over the same span as the tab
       badge (digUnseen), alongside the soil news tag as before. */
    if(paneOpen('soil')) digSeenSet();
    if(nt) nt.style.display = ((state.news && state.news['soil']) || digUnseen()) ? '' : 'none';
    var sumEl = $('soilSummary');
    if(sumEl){
      /* remaining REAL seconds at the current acceleration:
         the layer's effective length minus the credited frac,
         divided back by the accel sum that produced the frac */
      var accelNow = soilAccelMult();
      var remain = Math.max(0, Math.ceil((soilLayerSec(lv + 1) - (state.soil.frac || 0)) / Math.max(accelNow, 1e-9)));
      setTxtIf(sumEl, '土壌 ' + lv + ' 段' + (peak > lv ? '（ピーク ' + peak + ' 段）' : '') + '・次の1段まで あと ' + Math.floor(remain / 60) + '分' + String(remain % 60).padStart(2, '0') + '秒（時間の経過でのみ育つわ・深くなるほど1段が重くなるの・' + ((state.settings && state.settings.offlineEnabled === false) ? 'オフラインプロセスがオフの間は進まないの' : 'オフラインでも進むの') + '）');
    }
    var bar = $('soilBar');
    if(bar){
      /* the bar is the progress WITHIN the current layer
         (frac against this layer's own length) */
      var barW = Math.min(100, (state.soil.frac || 0) / soilLayerSec(lv + 1) * 100) + '%';
      if(bar.style.width !== barW) bar.style.width = barW;
    }
    var boostEl = $('soilBoostInfo');
    if(boostEl){
      var sb = soilSeedBonus();
      var soilPt = passivePt('soil');
      /* the acceleration breakdown: total, then every channel
         that is actually hurrying the clock right now */
      var aParts = [];
      var aSeed = seedMult('soil'), aPass = soilPassiveTimeMult(), aVine = vine2ChanMult('soil', 'time'),
          aTree = soilTreeAccelMult(), aBless = soilBlessAccelMult(), aRet = soilReturnMult();
      if(aSeed > 1) aParts.push('土の種 ×' + aSeed.toFixed(2));
      if(aPass > 1) aParts.push('土パッシブ ×' + aPass.toFixed(2));
      if(aVine > 1) aParts.push('巡る蔦 ×' + aVine.toFixed(2));
      if(aTree > 1) aParts.push('根の力 ×' + aTree.toFixed(0));
      if(aBless > 1) aParts.push('恵み ×' + aBless.toFixed(2));
      if(aRet > 1) aParts.push('復帰 ×' + aRet.toFixed(0));
      var aTotal = soilAccelMult();
      setTxtIf(boostEl, '土の力：全生産 ×' + fmtMultCoreBN(bnFromLog10(soilBoostLog())) + '（1段ごとに ×' + fmtMultCoreBN(bnFromLog10(SOIL_LOG_PER_STEP)) + '）' + (sb > 0 ? '・果実園の収穫で種 +' + sb + '（土の実り）' : '・土が ' + SOIL_STEPS_PER_SEED + ' 段に届くと、果実園の収穫で種が増え始めるわ') + (soilPt > 0 ? '・土パッシブ ' + fmtPt(soilPt) + 'pt：成長速度 ×' + fmtPassiveMult('soil') : '') + (aTotal > 1 ? '・土壌の加速 ×' + (aTotal >= 100 ? Math.round(aTotal) : aTotal.toFixed(2)) + (aParts.length ? '（' + aParts.join('・') + '）' : '') : '') + ((state.tree && state.tree.so_home) ? '・常駐化済み（転輪で深さは戻るけれど、ピークは残って復帰を助けるわ）' : '・常駐化していない間は、自然転輪で土は森に還るわ'));
    }
  }

