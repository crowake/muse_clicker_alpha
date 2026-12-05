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
     production (the depth converted by soilDepthLog — the flat
     SOIL_LOG_PER_STEP up to the 77-layer knee, the house
     soft-cap tail past it; alpha.136) and feeds the fruit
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
  var SOIL_LOG_PER_STEP = 1.1;      /* all-production log10 per layer (the flat rate below the knee; also the legacy unit the alpha.132/133 migration accounting in 06-state.js was written against — that accounting keeps this unit and is NOT re-read through the curve below) */
  /* alpha.136: the depth -> production-log conversion is no
     longer the flat rate all the way out. soilDepthLog (at
     soilBoostLog below) keeps the flat rate up to the KNEE —
     77 layers, the soil phase's graduation mark, the same
     depth the humus ramp calls its x5 anchor — and past it
     bends into the house soft-cap tail (the softCapLogTail
     shape, beta.54): KNEE + B x ln(1 + (x - KNEE)/B), value
     and slope continuous at the knee, growing forever with
     increments decaying toward zero. No ceiling, by the
     house rule. Both constants are PLACEHOLDER: at and below
     the knee the conversion is EXACTLY the old line (77 layers
     = 84.7 log), so the main band is untouched; the deep side
     (150 / 320 layers) reads lower than the old straight
     line, which is the soft cap's intent. */
  var SOIL_DEPTH_LOG_KNEE = 77 * SOIL_LOG_PER_STEP;  /* = 84.7 log (PLACEHOLDER) */
  var SOIL_DEPTH_LOG_TAIL = 50;                      /* tail scale B, log units (PLACEHOLDER: the passive tail's placeholder value) */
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
     alpha.133 (soil rebuild flight 2): the soil's second axis —
     QUALITY, where the depth is quantity. The forest's own
     metabolism makes it: flowers the bees have used up and
     fallen leaves settle on the forest floor as LITTER, and
     time decomposes the litter into HUMUS. Three dials, all
     PLACEHOLDER pending test play: (1) how fast litter settles
     (generation), (2) how much humus each unit of litter yields
     (the conversion yield — the dial the dig soillog property
     now turns, see humusYieldMult), (3) the curve from the
     accumulated amount to the production multiplier.
     The multiplier is a small DIRECT multiplier on all
     production (x1.1 near the soil phase's entry, about x5 at
     the 77-layer mark, still only ~x5.4 at 150) — NOT a
     per-layer log factor: it enters the log-space production
     sum as +log10(q) in soilBoostLog, one term. Both the
     amount and the effect are soft-capped: the amount through
     the thickness H = log10(1 + total/X0), the effect through
     the anchor curve's flattening tail.
     Humus NEVER resets at ascension — it lives on the
     permanent side (state.humus is not a reset target), so
     while the depth (the run's progress) returns to 0, the
     quality (the lifetime's progress) stays and pulls the new
     run's opening along. Generation runs on the same wall
     clock as the soil itself, offline absences included. */
  var HUMUS_X0 = 20000;             /* amount -> thickness scale (PLACEHOLDER; the study's fit) */
  var HUMUS_LITTER_PER_SEC = 1;     /* litter settled per second per layer of depth (PLACEHOLDER: the study model — while the soil stands at depth n, litter accrues at n/sec, so a standard climb accumulates x(N) = sum T(n)*n) */
  var HUMUS_DECOMP_PER_SEC = 2;     /* litter decomposed per second per layer of depth (PLACEHOLDER: twice the settle rate, so decomposition keeps up and the stock stays thin) */
  var HUMUS_YIELD = 1;              /* humus per unit of litter decomposed, before yield multipliers (PLACEHOLDER) */
  var HUMUS_SOILLOG_YIELD_PER = 0.05; /* dig soillog: +5% yield per soillog point (Lv x 0.12 summed) — PLACEHOLDER */
  /* The amount's thickness: the log-soft-capped measure the
     multiplier curve reads (77-layer standard growth -> 2.17,
     150 -> 3.31). */
  function humusThickness(total){ return Math.log10(1 + Math.max(0, total || 0) / HUMUS_X0); }
  /* THE multiplier curve — one replaceable function, by design
     (the 2026-12-05 decision: the ramp is a placeholder to be
     settled by test play, so the whole H -> q mapping lives
     here and nowhere else). Anchors are the DECISION
     DOCUMENT's ramp, expressed in H at the layer-equivalents
     of the standard model (H values from the study, which both
     sides agree on): x2 at 37 layers (H 0.99), x3 at 54
     (H 1.58), x4 at 67 (H 1.93), x5 at 77 (H 2.17), ~x5.4 at
     150 (H 3.31), with the entry at x1.1 (10 layers, H 0.05).
     Between anchors the curve is smoothstepped (continuous,
     monotone); past the last anchor it creeps toward an
     asymptote of x5.7 — the effect's soft cap. */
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
  /* dial readers: the tree's humus branch (so_litter doubles
     the settling, so_decomp doubles the decomposition — both
     PLACEHOLDER x2, single nodes off so_home) and the dig
     soillog property, whose log-add role was retired with the
     old soil: it now turns the YIELD dial (the conversion of
     litter into humus), so existing soillog equipment keeps a
     soil-side effect, on the new axis. */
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
     reuse humusFmt's compression. */
  function humusRateFmt(x){
    x = Number(x) || 0;
    if(x < 100) return String(Math.round(x * 10) / 10);
    return humusFmt(x);
  }
  /* The humus clock is a wall-clock anchor twin of soilSync's:
     each real second is credited exactly once — foreground,
     backgrounded, offline — and while the soil layer is locked
     the anchor simply tracks now. Within a span, generation
     settles litter at (depth x litter dials) per second and
     decomposition converts up to (depth x decomp dials) per
     second of it at the yield; the depth and dials are read at
     sync time, the same settlement-time approximation soilSync
     makes for its acceleration. */
  function humusSync(){
    if(!state.humus) return;
    var now = Date.now();
    if(!soilUnlocked()){ state.humus.lastAt = now; return; }
    if(!state.humus.lastAt) state.humus.lastAt = state.savedAt || now;
    var elapsed = (now - state.humus.lastAt) / 1000;
    state.humus.lastAt = now;
    if(!(elapsed > 0)) return;
    var depth = soilLevel();
    if(depth <= 0) return;
    var litter = (state.humus.litter || 0)
      + HUMUS_LITTER_PER_SEC * depth * humusLitterMult() * elapsed;
    var conv = Math.min(litter, HUMUS_DECOMP_PER_SEC * depth * humusDecompMult() * elapsed);
    state.humus.litter = litter - conv;
    if(conv > 0) state.humus.total = (state.humus.total || 0) + conv * HUMUS_YIELD * humusYieldMult();
  }
  /* alpha.135: the humus block's renderer (display only —
     reads the same dials and curve humusSync settles by and
     writes nothing). Two bars, both in the shared .pbar
     vocabulary: the decomposition bar's width is the share
     of all settled litter already converted (the converted
     side estimated back into litter units at the current
     yield — a display estimate, not a ledger); it advances
     by tick, so it wears the flowing stripes, and it never
     wears .pbar-done: the metabolism has no finished state,
     the pool only empties and refills. The next-anchor bar
     is plain progress toward the placeholder ramp's next
     milestone, measured along H between the anchors that
     bracket it. */
  function renderHumusBlock(){
    if(!$('humusBlock')) return;
    var total = state.humus ? (state.humus.total || 0) : 0;
    var litter = state.humus ? (state.humus.litter || 0) : 0;
    var H = humusThickness(total), q = humusMultFromH(H);
    setTxtIf($('humusTotalVal'), humusFmt(total));
    setTxtIf($('humusMultVal'), '×' + q.toFixed(2));
    var depth = soilLevel();
    var settle = HUMUS_LITTER_PER_SEC * depth * humusLitterMult();
    var decompCap = HUMUS_DECOMP_PER_SEC * depth * humusDecompMult();
    var gen = Math.min(settle + litter, decompCap) * HUMUS_YIELD * humusYieldMult();
    var dl = $('humusDecompLine');
    if(dl){
      if(depth <= 0) setTxtIf(dl, '落ち葉 ' + humusFmt(litter) + '・厚み ' + H.toFixed(2) + '——土が育ち始めると、落ち葉が積もり、分解されて腐葉土になっていくわ');
      else setTxtIf(dl, '落ち葉 ' + humusFmt(litter) + '・厚み ' + H.toFixed(2) + '（積もり +' + humusRateFmt(settle) + '/秒・分解 +' + humusRateFmt(decompCap) + '/秒 → 腐葉土 +' + humusRateFmt(gen) + '/秒）');
    }
    var db = $('humusDecompBar');
    if(db){
      var conv = total / Math.max(1e-9, HUMUS_YIELD * humusYieldMult());
      var share = (conv + litter) > 0 ? conv / (conv + litter) * 100 : 0;
      var w = Math.min(100, share).toFixed(1) + '%';
      if(db.style.width !== w) db.style.width = w;
    }
    var next = null, prev = HUMUS_Q_ANCHORS[0];
    for(var i = 1; i < HUMUS_Q_ANCHORS.length; i++){
      if(H < HUMUS_Q_ANCHORS[i][0] - 1e-9){ next = HUMUS_Q_ANCHORS[i]; prev = HUMUS_Q_ANCHORS[i - 1]; break; }
    }
    var nl = $('humusNextLine'), nw = $('humusNextBarWrap'), nb = $('humusNextBar');
    if(next){
      if(nw) nw.style.display = '';
      var need = HUMUS_X0 * (Math.pow(10, next[0]) - 1);
      if(nl) setTxtIf(nl, '次の節目 ×' + next[1] + ' まで：厚み あと ' + Math.max(0, next[0] - H).toFixed(2) + '（腐葉土 あと ' + humusFmt(Math.max(0, need - total)) + '）');
      if(nb){
        var pct = Math.min(100, Math.max(0, (H - prev[0]) / (next[0] - prev[0]) * 100));
        var w2 = pct.toFixed(1) + '%';
        if(nb.style.width !== w2) nb.style.width = w2;
      }
    } else {
      if(nw) nw.style.display = 'none';
      if(nl) setTxtIf(nl, '節目はすべて通過したわ。あとは厚みが増すにつれ、倍率は少しずつ上限の ×5.7 へ近づいていくわ');
    }
  }
  /* THE depth -> production-log conversion — one replaceable
     function, the humusMultFromH discipline (alpha.136): the
     flat SOIL_LOG_PER_STEP up to the knee, the house soft-cap
     tail (softCapLogTail's shape) past it. Every production
     reader goes through here, so retuning the soil's power
     curve is a one-function change. NOTE: this converts the
     DEPTH only. The other depth readers keep their own rules
     and do NOT pass through here: soilSeedBonus (a harvest
     seed-count rule on the grown depth), maturationMs (its
     own exponential curve on the grown depth), humusSync's
     per-layer litter rate (a generation dial), and the
     achievement / peak records (the depth itself is their
     metric). */
  function soilDepthLog(depth){
    var raw = Math.max(0, Number(depth) || 0) * SOIL_LOG_PER_STEP;
    if(raw <= SOIL_DEPTH_LOG_KNEE) return raw;
    return SOIL_DEPTH_LOG_KNEE + SOIL_DEPTH_LOG_TAIL * Math.log(1 + (raw - SOIL_DEPTH_LOG_KNEE) / SOIL_DEPTH_LOG_TAIL);
  }
  function soilBoostLog(){
    if(!state.soil) return Math.log10(humusMult()) + vine2LayerLog('soil');
    /* Power side (alpha.132): the grown depth ITSELF, converted
       by soilDepthLog (alpha.136: flat to the 77-layer knee,
       soft-cap tail past it) — the extra-steps frames that used
       to widen this are retired, so the depth production reads
       is the depth time grew. alpha.133: the humus multiplier
       joins as +log10(q) — a direct multiplier riding the log
       sum as one term. The dig soillog property no longer adds
       log here: it turns the humus yield dial instead (see
       humusYieldMult), so its production arrives through the
       humus it helps make. */
    return soilDepthLog(soilLevel()) + Math.log10(humusMult()) + vine2LayerLog('soil');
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
         block below (renderHumusBlock) — the multiplier is
         still part of the 土の力 figure above (soilBoostLog
         includes +log10(q)), the block just gives the axis a
         face of its own. */
      setTxtIf(boostEl, '土の力：全生産 ×' + fmtMultCoreBN(bnFromLog10(soilBoostLog())) + '（1段ごとに ×' + fmtMultCoreBN(bnFromLog10(SOIL_LOG_PER_STEP)) + '・77段より深いところでは伸びが少しずつ緩やかになる）' + (sb > 0 ? '・果実園の収穫で種 +' + sb + '（土の実り）' : '・土が ' + SOIL_STEPS_PER_SEED + ' 段に届くと、果実園の収穫で種が増え始めるわ') + (soilPt > 0 ? '・土パッシブ ' + fmtPt(soilPt) + 'pt：成長速度 ×' + fmtPassiveMult('soil') : '') + (aTotal > 1 ? '・土壌の加速 ×' + (aTotal >= 100 ? Math.round(aTotal) : aTotal.toFixed(2)) + (aParts.length ? '（' + aParts.join('・') + '）' : '') : '') + ((state.tree && state.tree.so_home) ? '・常駐化済み（転輪で深さは戻るけれど、ピークは残って復帰を助けるわ）' : '・常駐化していない間は、自然転輪で土は森に還るわ'));
    }
    /* alpha.135: the humus block under the boost line. */
    renderHumusBlock();
  }

