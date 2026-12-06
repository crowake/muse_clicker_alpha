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
     production through the composition at soilBoostLog below
     (alpha.137: DEPTH x HUMUS STRENGTH — the depth itself is
     one factor and the humus strength the other; there is no
     per-layer rate anywhere) and feeds the fruit
     garden ahead of it: every
     SOIL_STEPS_PER_SEED layers add a bonus seed to each harvest
     (capped), the e50 -> e100 bridge. Unlock mirrors the other
     layers: the e50-band blessing 豊かな土の恵み opens it for
     the run; the tree node 土壌の常駐 makes the unlock
     permanent. All tuning constants live here so real play can
     rebalance — every number of the new form is a PLACEHOLDER
     pending test play. */
  var SOIL_LAYER_BASE = 30;         /* T(n) = BASE + QUAD x n^2 (PLACEHOLDER, curve C) */
  var SOIL_LAYER_QUAD = 0.3132;
  /* alpha.137: the per-layer rate is ABOLISHED as a concept
     (the 2026-12-05 decision: no fixed magic number) — the
     depth no longer converts to production through any rate;
     it enters the composition at soilBoostLog AS ITSELF,
     multiplied by the humus strength. The value 1.1 survives
     ONLY as the frozen unit of the alpha.132/133 migration
     accounting in 06-state.js (migrateSoilV1's preGrantLog
     and migrateHumusV1's credit conversion were written
     against it; that accounting is history and keeps this
     unit — it is never re-read as a live rate). */
  var LEGACY_SOIL_LOG_PER_STEP = 1.1;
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
  /* ================= humus （腐葉土） ==========================
     alpha.133 (soil rebuild flight 2) introduced the soil's
     second axis — QUALITY, where the depth is quantity.
     alpha.137 (the 2026-12-05 evening correction) rebuilds
     its SUPPLY and its EFFECT to the decided composition:
     - SUPPLY is the forest's metabolism, not the depth: the
       flowers the BEES USE UP in their work (the visits in
       beeWork, 19-bees.js) fall to the forest floor as
       LITTER, and time decomposes the litter into HUMUS.
       The humus growth rate therefore sits DOWNSTREAM of
       (flower supply rate x bee processing rate) — nothing
       here grows from the depth any more, so soil grown
       alone stays weak (the composition's design).
     - EFFECT is the STRENGTH: a dimensionless strength read
       off the lifetime accumulated amount by the one
       function humusStrengthFromTotal below. The soil's log
       contribution is DEPTH x STRENGTH (soilBoostLog) — the
       strength is not a multiplier on production and there
       is no per-layer rate anywhere.
     The strength curve is FRONT-LOADED (the 2026-12-05
     addition): it stands up firmly on early consumption, so
     the flower -> soil cycle is felt early, and flattens
     toward a soft cap at the deep end. All constants are
     PLACEHOLDER pending test play.
     Humus NEVER resets at ascension — it lives on the
     permanent side (state.humus is not a reset target), so
     while the depth (the run's progress) returns to 0, the
     quality (the lifetime's progress) stays: every layer
     the return climb regrows is worth the full strength.
     Settlement runs on the same wall clock as the soil
     itself, offline absences included. */
  /* ---- the legacy multiplier unit (alpha.133), FROZEN ----
     The x1.1 -> x5.7 direct-multiplier curve below is no
     longer an effect: nothing in production reads it. It
     stays, byte for byte, because the alpha.133 migration
     accounting (migrateHumusV1 in 06-state.js) converts the
     retired vine2 steps value into humus credit THROUGH
     this curve, and that accounting is history — it must
     keep reading the unit it was written against. */
  var HUMUS_X0 = 20000;             /* legacy amount -> thickness scale */
  function humusThickness(total){ return Math.log10(1 + Math.max(0, total || 0) / HUMUS_X0); }
  var HUMUS_Q_ANCHORS = [
    [0, 1], [0.053, 1.1], [0.991, 2], [1.577, 3], [1.933, 4], [2.166, 5], [3.307, 5.4]
  ];
  function humusMultFromH(H){
    if(!(H > 0)) return 1;
    var A = HUMUS_Q_ANCHORS;
    if(H >= A[A.length - 1][0]){
      var hEnd = A[A.length - 1][0];
      return 5.4 + 0.3 * (1 - Math.exp(-(H - hEnd) / 1.5));
    }
    for(var i = 1; i < A.length; i++){
      if(H <= A[i][0]){
        var t = (H - A[i - 1][0]) / (A[i][0] - A[i - 1][0]);
        t = t * t * (3 - 2 * t);
        return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * t;
      }
    }
    return 5.4;
  }
  function humusMultFromTotal(total){ return humusMultFromH(humusThickness(total)); }
  function humusMult(){ return state.humus ? humusMultFromTotal(state.humus.total) : 1; }
  function humusThicknessNow(){ return state.humus ? humusThickness(state.humus.total) : 0; }
  /* ---- supply dials (all PLACEHOLDER) ----
     HUMUS_PER_FLOWER: litter per flower the bees use up —
     the conversion that puts the bee band's consumption
     pace (tens of flowers a second at the unlock band,
     ~1e4/sec on a graduated forest; see the alpha.137
     report's calibration premises) onto the accumulated
     amount's scale, where a standard climb to graduation
     lands near the amount the retired depth model produced
     (~3e6). HUMUS_DECOMP_RATE: the share of the litter
     pool that decomposes per second (half-life ~300s) —
     decomposition is a pool process now, not a per-layer
     capacity, so it never stalls at depth 0. HUMUS_YIELD
     and the soillog yield dial are unchanged in role. */
  var HUMUS_PER_FLOWER = 0.003;     /* litter per used-up flower (PLACEHOLDER) */
  var HUMUS_DECOMP_RATE = 0.00231;  /* litter pool share decomposed per second (PLACEHOLDER: ln2/300) */
  var HUMUS_YIELD = 1;              /* humus per unit of litter decomposed, before yield multipliers (PLACEHOLDER) */
  var HUMUS_SOILLOG_YIELD_PER = 0.05; /* dig soillog: +5% yield per soillog point (Lv x 0.12 summed) — PLACEHOLDER */
  /* ---- THE strength curve — one replaceable function ----
     The amount is read through a log thickness on a small
     scale (HUMUS_STRENGTH_X0), so the first anchors sit at
     early amounts: strength 0.35 already stands at the
     amount a few hours of bee-band work accumulates
     (~650), 0.55 at ~4,500, and the graduation band
     (a standard forest's lifetime consumption, ~5e6)
     reads ~1.10 — the value that makes 77 layers x
     strength land on the old band (~85 log). Past the
     last anchor the curve creeps toward the soft cap
     HUMUS_STRENGTH_CAP, so the deep side's slope is at
     most CAP per layer, forever. Between anchors the
     curve is smoothstepped (continuous, monotone). */
  var HUMUS_STRENGTH_X0 = 500;      /* amount -> strength thickness scale (PLACEHOLDER) */
  var HUMUS_STRENGTH_CAP = 1.5;     /* the strength's soft cap (PLACEHOLDER) */
  var HUMUS_STRENGTH_ANCHORS = [
    [0, 0.05], [0.36, 0.35], [1, 0.55], [2, 0.8], [3, 0.98], [3.9, 1.1], [5, 1.25]
  ];
  function humusStrengthH(total){ return Math.log10(1 + Math.max(0, Number(total) || 0) / HUMUS_STRENGTH_X0); }
  function humusStrengthFromH(h){
    if(!(h > 0)) return HUMUS_STRENGTH_ANCHORS[0][1];
    var A = HUMUS_STRENGTH_ANCHORS;
    if(h >= A[A.length - 1][0]){
      var hEnd = A[A.length - 1][0];
      return A[A.length - 1][1] + (HUMUS_STRENGTH_CAP - A[A.length - 1][1]) * (1 - Math.exp(-(h - hEnd) / 1.5));
    }
    for(var i = 1; i < A.length; i++){
      if(h <= A[i][0]){
        var t = (h - A[i - 1][0]) / (A[i][0] - A[i - 1][0]);
        t = t * t * (3 - 2 * t);
        return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * t;
      }
    }
    return HUMUS_STRENGTH_CAP;
  }
  function humusStrengthFromTotal(total){ return humusStrengthFromH(humusStrengthH(total)); }
  function humusStrength(){ return state.humus ? humusStrengthFromTotal(state.humus.total) : 0; }
  /* dial readers: the tree's humus branch (so_litter doubles
     the litter each used-up flower leaves, so_decomp doubles
     the decomposition rate — both PLACEHOLDER x2, single
     nodes off so_home) and the dig soillog property, which
     turns the YIELD dial (the conversion of litter into
     humus), so existing soillog equipment keeps a soil-side
     effect, on the quality axis. */
  function humusLitterMult(){ return (state.tree && state.tree.so_litter) ? 2 : 1; }
  function humusDecompMult(){ return (state.tree && state.tree.so_decomp) ? 2 : 1; }
  function humusYieldMult(){ return 1 + digPropLogSum('soillog') * HUMUS_SOILLOG_YIELD_PER; }
  /* Display helper: humus amounts live in study units and run
     from single digits to the billions on thick saves. */
  function humusFmt(x){
    x = Number(x) || 0;
    if(x < 10000) return String(Math.round(x));
    return fmt(bnFromNumber(x));
  }
  /* Per-second rates for the humus block: small rates keep
     one decimal (the dials make them fractional), large ones
     reuse humusFmt's compression. alpha.138: below 0.1 the
     one-decimal rounding crushed real flows to a displayed
     0 (the decomposition of a small litter pool runs at
     ~0.05/s) — tiny positive rates keep two significant
     digits instead, so a moving flow never reads as 0. */
  function humusRateFmt(x){
    x = Number(x) || 0;
    if(x < 100){
      if(x > 0 && x < 0.1) return String(parseFloat(x.toPrecision(2)));
      return String(Math.round(x * 10) / 10);
    }
    return humusFmt(x);
  }
  /* The feed: the flowers the bees used up since the last
     settlement (banked in state.humus.consumed by beeWork)
     fall as litter — HUMUS_PER_FLOWER apiece, turned by the
     litter dial. With sec > 0 the freshly fallen litter also
     decomposes for that span's share (the offline settlement
     passes the absence, whose bee work happened inside it);
     with sec = 0 it simply joins the pool. Returns
     { consumed, fed, conv } for the caller's rate display.
     Not time-gated itself: the consumption already
     happened in bee time. */
  function humusFeedBurst(sec){
    var out = { consumed: 0, fed: 0, conv: 0 };
    if(!state.humus) return out;
    var consumed = Math.max(0, Number(state.humus.consumed) || 0);
    state.humus.consumed = 0;
    if(!(consumed > 0)) return out;
    out.consumed = consumed;
    out.fed = consumed * HUMUS_PER_FLOWER * humusLitterMult();
    if(sec > 0) out.conv = out.fed * (1 - Math.exp(-HUMUS_DECOMP_RATE * humusDecompMult() * sec));
    state.humus.litter = (state.humus.litter || 0) + (out.fed - out.conv);
    if(out.conv > 0) state.humus.total = (state.humus.total || 0) + out.conv * HUMUS_YIELD * humusYieldMult();
    return out;
  }
  /* Display rates (per second over the last settlement
     window): the consumption pace, the litter it leaves,
     and the humus the decomposition produced. */
  var humusRateCache = { cons: 0, feed: 0, gen: 0 };
  /* The humus clock is a wall-clock anchor twin of soilSync's:
     each real second is credited exactly once — foreground,
     backgrounded, offline. The settlement feeds the banked
     consumption into the pool, then decomposes a share of
     the pool for the elapsed span at the yield. Neither
     step reads the depth or the soil's unlock any more:
     the supply is the bees' work, which runs before the
     soil layer even opens, and the forest floor accumulates
     it regardless (the pane and the report stay gated on
     the soil unlock, as before). */
  function humusSync(){
    if(!state.humus) return;
    var now = Date.now();
    if(!state.humus.lastAt) state.humus.lastAt = state.savedAt || now;
    var elapsed = (now - state.humus.lastAt) / 1000;
    state.humus.lastAt = now;
    var f = humusFeedBurst(0);
    if(!(elapsed > 0)) return;
    var share = 1 - Math.exp(-HUMUS_DECOMP_RATE * humusDecompMult() * elapsed);
    var conv = (state.humus.litter || 0) * share;
    state.humus.litter = (state.humus.litter || 0) - conv;
    if(conv > 0) state.humus.total = (state.humus.total || 0) + conv * HUMUS_YIELD * humusYieldMult();
    humusRateCache.cons = f.consumed / elapsed;
    humusRateCache.feed = f.fed / elapsed;
    humusRateCache.gen = conv * HUMUS_YIELD * humusYieldMult() / elapsed;
  }
  /* alpha.135: the humus block's renderer (display only —
     reads the same dials and curve humusSync settles by and
     writes nothing). alpha.137: the figures are the lifetime
     amount and the STRENGTH it reads as; the rate line tells
     the supply story (flowers the bees used up -> litter ->
     humus) from the last settlement window's rates. Two
     bars, both in the shared .pbar vocabulary: the
     decomposition bar's width is the share of all fallen
     litter already converted (the converted side estimated
     back into litter units at the current yield — a display
     estimate, not a ledger); it advances by tick, so it
     wears the flowing stripes, and it never wears
     .pbar-done: the metabolism has no finished state, the
     pool only empties and refills. The next-anchor bar is
     plain progress toward the strength curve's next
     milestone, measured along the strength thickness
     between the anchors that bracket it. */
  function renderHumusBlock(){
    if(!$('humusBlock')) return;
    var total = state.humus ? (state.humus.total || 0) : 0;
    var litter = state.humus ? (state.humus.litter || 0) : 0;
    var hS = humusStrengthH(total), str = humusStrengthFromH(hS);
    setTxtIf($('humusTotalVal'), humusFmt(total));
    setTxtIf($('humusStrengthVal'), str.toFixed(2));
    /* alpha.138: the thickness under the strength — the one
       intermediate step of the amount -> strength reading,
       so the conversion can be followed (amount, thickness,
       strength) instead of two figures side by side. */
    setTxtIf($('humusThicknessVal'), '厚み ' + hS.toFixed(2));
    var dl = $('humusDecompLine');
    if(dl){
      if(humusRateCache.cons > 0 || litter > 0 || total > 0)
        setTxtIf(dl, '落ち葉 ' + humusFmt(litter) + '（蜂が使い終えた花 +' + humusRateFmt(humusRateCache.cons) + '/秒 → 落ち葉 +' + humusRateFmt(humusRateCache.feed) + '/秒・分解して腐葉土 +' + humusRateFmt(humusRateCache.gen) + '/秒）');
      else
        setTxtIf(dl, '落ち葉 ' + humusFmt(litter) + '——蜂が花を訪れるたび、使い終えた花が森の床に落ちて、やがて腐葉土になっていくわ');
    }
    var db = $('humusDecompBar');
    if(db){
      var conv = total / Math.max(1e-9, HUMUS_YIELD * humusYieldMult());
      var share = (conv + litter) > 0 ? conv / (conv + litter) * 100 : 0;
      var w = Math.min(100, share).toFixed(1) + '%';
      if(db.style.width !== w) db.style.width = w;
    }
    var next = null, prev = HUMUS_STRENGTH_ANCHORS[0];
    for(var i = 1; i < HUMUS_STRENGTH_ANCHORS.length; i++){
      if(hS < HUMUS_STRENGTH_ANCHORS[i][0] - 1e-9){ next = HUMUS_STRENGTH_ANCHORS[i]; prev = HUMUS_STRENGTH_ANCHORS[i - 1]; break; }
    }
    var nl = $('humusNextLine'), nw = $('humusNextBarWrap'), nb = $('humusNextBar');
    if(next){
      if(nw) nw.style.display = '';
      var need = HUMUS_STRENGTH_X0 * (Math.pow(10, next[0]) - 1);
      if(nl) setTxtIf(nl, '次の節目 強さ ' + next[1].toFixed(2) + ' まで：腐葉土 あと ' + humusFmt(Math.max(0, need - total)));
      if(nb){
        var pct = Math.min(100, Math.max(0, (hS - prev[0]) / (next[0] - prev[0]) * 100));
        var w2 = pct.toFixed(1) + '%';
        if(nb.style.width !== w2) nb.style.width = w2;
      }
    } else {
      if(nw) nw.style.display = 'none';
      if(nl) setTxtIf(nl, '節目はすべて通過したわ。あとは蓄積が増すにつれ、強さは少しずつ上限の ' + HUMUS_STRENGTH_CAP.toFixed(2) + ' へ近づいていくわ');
    }
  }
  /* THE composition (alpha.137, the 2026-12-05 evening
     decision): the soil's log contribution is
       DEPTH x HUMUS STRENGTH + the vine2 soil layer log.
     The depth enters AS ITSELF — a count of layers time
     grew, no rate, no knee, no conversion function — and
     the strength (humusStrength above) is the other
     factor. Soil grown without the forest's metabolism
     behind it is weak BY THIS SHAPE: at strength 0.05 a
     77-layer soil is worth 3.85 log, against ~85 once the
     strength stands at its graduation value. The other
     depth readers keep their own rules and do NOT pass
     through here: soilSeedBonus (a harvest seed-count rule
     on the grown depth), maturationMs (its own exponential
     curve on the grown depth), and the achievement / peak
     records (the depth itself is their metric). The dig
     soillog property adds no log here either: it turns the
     humus yield dial (see humusYieldMult), so its
     production arrives through the humus it helps make. */
  function soilBoostLog(){
    return soilLevel() * humusStrength() + vine2LayerLog('soil');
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
      /* alpha.133: the quality axis used to ride this line as
         one more clause; alpha.135 moves it into its own
         block below (renderHumusBlock) — the strength is
         still half of the 土の力 figure above (soilBoostLog
         is depth x strength), the block just gives the axis
         a face of its own. */
      /* alpha.138: the parenthetical now carries the product
         itself — the 実効値 (the log the two factors make) —
         so the step from 段数 x 強さ to the multiplier can be
         followed: x = 10^(効き). */
      var strNow = humusStrength();
      setTxtIf(boostEl, '土の力：全生産 ×' + fmtMultCoreBN(bnFromLog10(soilBoostLog())) + '（' + lv + ' 段 × 腐葉土の強さ ' + strNow.toFixed(2) + ' ＝ 効き ' + (lv * strNow).toFixed(2) + '）' + (sb > 0 ? '・果実園の収穫で種 +' + sb + '（土の実り）' : '・土が ' + SOIL_STEPS_PER_SEED + ' 段に届くと、果実園の収穫で種が増え始めるわ') + (soilPt > 0 ? '・土パッシブ ' + fmtPt(soilPt) + 'pt：成長速度 ×' + fmtPassiveMult('soil') : '') + (aTotal > 1 ? '・土壌の加速 ×' + (aTotal >= 100 ? Math.round(aTotal) : aTotal.toFixed(2)) + (aParts.length ? '（' + aParts.join('・') + '）' : '') : '') + ((state.tree && state.tree.so_home) ? '・常駐化済み（転輪で深さは戻るけれど、ピークは残って復帰を助けるわ）' : '・常駐化していない間は、自然転輪で土は森に還るわ'));
    }
    /* alpha.135: the humus block under the boost line. */
    renderHumusBlock();
  }

