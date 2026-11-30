  /* ================= derived values ================= */
  function achCount(){ var n = 0; for(var id in state.ach){ if(state.ach[id]) n++; } return n; }
  /* ---- multiplier aggregate caches (v3.6.2) -------------------
     achBonusMult / achLogBonus / onceMult / onceTapPct /
     onceExpBoost / onceBloomMult / onceSoilBonus / msMult each
     used to re-walk their whole definition table (323 achievements,
     87 blessings, 73 milestones) on EVERY call — and the production
     pipeline calls several of them per channel, several channels
     per tick, with the shop and layer renders doing the same. The
     aggregates only change when an owned set changes, and owned
     sets change at exactly three kinds of site: a grant in
     checkAchievements, a purchase in applyOncePurchase /
     applyMsPurchase, and the ascension reset in doAscend. Those
     sites bump a version counter, and every cache is also keyed
     on the state object itself, so a restored or swapped state
     (import, the cost probes' clone) can never read a stale
     aggregate. Sums and products accumulate in the same
     definition order the old per-call loops used, so every value
     is bit-for-bit what the loops produced. */
  var achVersion = 0, onceVersion = 0, msVersion = 0;
  var achAggCache = { ref:null, ver:-1, eff:null, raw:null, log:0 };
  function achAggregates(){
    if(achAggCache.ref === state && achAggCache.ver === achVersion) return achAggCache;
    var raw = { all:0, click:0, auto:0, flower:0 };
    var eff = { all:0, click:0, auto:0, flower:0 };
    var log = 0;
    ACHS.forEach(function(a){
      if(!state.ach[a.id]) return;
      var t = a.bonus.type, p = a.bonus.pct;
      if(raw[t] !== undefined) raw[t] += p;
      if(t === 'all'){ eff.all += p; eff.click += p; eff.auto += p; eff.flower += p; }
      else if(eff[t] !== undefined) eff[t] += p;
      if(a.logBonus) log += a.logBonus;
    });
    achAggCache = { ref: state, ver: achVersion, eff: eff, raw: raw, log: log };
    return achAggCache;
  }
  function achBonusMult(type){
    var eff = achAggregates().eff;
    if(eff[type] === undefined){
      /* a channel outside the four known bonus types: walk the
         table exactly as before rather than guess */
      var pct = 0;
      ACHS.forEach(function(a){
        if(state.ach[a.id] && (a.bonus.type === type || a.bonus.type === 'all')) pct += a.bonus.pct;
      });
      return 1 + pct / 100;
    }
    return 1 + eff[type] / 100;
  }
  /* Log-space achievement bonus — a SEPARATE frame from the pct
     bonuses above. Each unlocked 原初の核 achievement adds +1 to
     the log10 of ALL production (i.e. ×10 per step, +10 total for
     all 10 steps). Folded into prodLogBoost(), so it applies in
     log space before the exponent boost, like the other log lifts. */
  function achLogBonus(){
    return achAggregates().log;
  }
  function treeMult(type){
    var m = 1;
    if(state.tree.root) m *= 1.5;
    if(state.tree.heartwood) m *= 3;
    if(state.tree.crown) m *= 5;
    if(state.tree.canopy) m *= 5;
    if(state.tree.canopy2) m *= 5;
    if(type === 'all') return m;
    var extra = 1;
    if(type === 'click'){
      if(state.tree.finger) extra *= 2;
      if(state.tree.finger2) extra *= 3;
      if(state.tree.finger3) extra *= 5;
      if(state.tree.finger4) extra *= 5;
    }
    if(type === 'auto'){
      if(state.tree.spiritbond) extra *= 2;
      if(state.tree.spirit2) extra *= 3;
      if(state.tree.spirit3) extra *= 5;
      if(state.tree.spirit4) extra *= 5;
    }
    return m * extra;
  }
  /* Production exponent boost — a small increment added to the
     EXPONENT of production, not a multiplier: with a total boost of
     e, every production channel computes value^(1 + e) instead of
     value. Increments come in +0.001 steps from two sources that add
     together: permanent tree nodes (the 指数 branch of the 大樹，
     +0.047 in total, plus the fruit-garden branch's +0.007 and the
     vine branch's +0.005 — the tree's exponent sums to +0.059),
     per-run one-time blessings carrying an `exp` field (+0.033 in
     total), and the second layer's 指数 nodes (+0.043).
     A tiny increment looks negligible early and grows teeth as raw
     production climbs — that is the point of exponent-space scaling. */
  function expBoost(){
    /* 鳥フェーズの全増加特化（植株分＋特化パッシブ分）も指数の
       合計に加わる。合算にハードキャップは置かない——どちらも
       対数と n/(n+2) の逓減で頭が重くなる形にしてある。 */
    return treeExpBoost() + onceExpBoost() + mtreeExpBoost() + spExpDeltaE();
  }
  function treeExpBoost(){
    var e = 0;
    if(state.tree.exp1) e += 0.003;
    if(state.tree.exp2) e += 0.004;
    if(state.tree.exp3) e += 0.005;
    if(state.tree.exp4) e += 0.008;
    if(state.tree.exp5) e += 0.011;
    if(state.tree.exp6) e += 0.016;
    if(state.tree.fr_exp1) e += 0.003;
    if(state.tree.fr_exp2) e += 0.004;
    if(state.tree.vn_exp) e += 0.005;
    return e;
  }
  /* 先駆けの加護 (herald assist): the run-start support line also
     lends a permanent hand to the two early pillars — spirit auto
     production and vine taps — as a flat log10 addition folded into
     both channels' raw logs (clickGainRaw / perSecondRaw). Each
     node adds +0.3..0.5 digits; the line totals +1.6 at 暁の大目覚め.
     The start levels themselves are granted in doAscend as before. */
  function heraldAssistLog(){
    var L = 0;
    if(state.tree.herald) L += 0.3;
    if(state.tree.herald2) L += 0.4;
    if(state.tree.herald3) L += 0.4;
    if(state.tree.herald4) L += 0.5;
    return L;
  }
  function onceExpBoost(){
    return onceAggregates().exp;
  }
  function mtreeExpBoost(){
    var e = 0;
    if(state.mtree){
      if(state.mtree.m_exp1) e += 0.008;
      if(state.mtree.m_exp2) e += 0.015;
      if(state.mtree.m_exp3) e += 0.02;
    }
    return e;
  }
  /* Second-layer production lift, in log10 space: the mystery tree
     multiplies production by literal powers of ten, which is how the
     forest keeps growing after the old ceiling. */
  function prodLogBoost(){
    var L = 0;
    L += achLogBonus();
    if(state.mtree){
      if(state.mtree.m_seed) L += Math.log10(3);
      if(state.mtree.m_prod1) L += 20;
      if(state.mtree.m_prod2) L += 60;
      if(state.mtree.m_prod3) L += 150;
    }
    /* 原初掌握 (ptree): log-adds and all-production multipliers
       fold into this same log-space aggregate, keyed on
       state.ptree ownership — no new formula, no new system. */
    if(state.ptree){
      for(var pti = 0; pti < PTREE.length; pti++){
        var ptn = PTREE[pti];
        if(!state.ptree[ptn.id]) continue;
        if(ptn.log) L += ptn.log;
        if(ptn.mult) L += Math.log10(ptn.mult);
      }
    }
    /* vine2 （巡る蔦フェーズ基盤）: its permanent buffs fold into
       this same log-space aggregate, keyed on vine2 accumulation
       and ownership — the repeatable environment quests' envLog,
       the one-time 深い呼吸 log lift, and the skill roster's log
       adds and all-production multipliers. No new formula. */
    if(state.vine2){
      var vv2 = state.vine2;
      if(vv2.envLog) L += vv2.envLog;
      /* STAGE 4: the closed cycle's blessing （輪の恵み） folds
         into this same aggregate as a plain log add — the roots
         return what fell, and the whole forest produces a little
         more for it. Additive only; nothing scales with it. */
      if(vv2.cycleLog) L += vv2.cycleLog;
      if(vv2.oqFlags && vv2.oqFlags.oq2) L += 8;
      if(vv2.oqFlags && vv2.oqFlags.oq9) L += Math.log10(2);
      if(vv2.oqFlags && vv2.oqFlags.oq13) L += 10;
      /* STAGE 2 random-event production buff: rides this same
         aggregate as log10(mult) while its deadline is live. */
      if(vv2.evtBuff && vv2.evtBuff.kind === 'prod' && vv2.evtBuff.until > Date.now()) L += Math.log10(vv2.evtBuff.mult);
      if(vv2.skills){
        if(vv2.skills.sk_sun) L += 3;
        if(vv2.skills.sk_bloom) L += 6;
        if(vv2.skills.sk_star) L += 12;
        if(vv2.skills.sk_sprout) L += Math.log10(1.5);
        if(vv2.skills.sk_tide) L += Math.log10(2);
        if(vv2.skills.sk_world) L += Math.log10(3);
      }
    }
    /* dig equipment (STAGE 3): the plog / pmult properties of
       EQUIPPED amber & fossils fold into this same log-space
       aggregate — plog as a direct log add, pmult as
       log10(1 + 0.02 x level) per instance. Values come from the
       item level only; rarity never enters. */
    if(state.dig) L += digEquipLogSum();
    var cbt = capBreakTier();
    if(cbt >= 3) L += Math.log10(125);
    else if(cbt >= 2) L += Math.log10(25);
    else if(cbt >= 1) L += Math.log10(5);
    return L;
  }
  /* Random-event buffs (session-only): { kind, mult, until, label }.
     Production channels fold active buffs in as log-space additions. */
  var activeBuffs = [];
  function buffLog(kind){
    var L = 0, now = Date.now(), honeyCounted = false;
    for(var i = 0; i < activeBuffs.length; i++){
      var bf = activeBuffs[i];
      if(!(bf.until > now && (bf.kind === 'all' || bf.kind === kind))) continue;
      /* 蜜の加護 is a single buff: even if duplicate honey entries
         somehow exist, its factor is counted only once — honey
         instances never multiply each other. */
      if(bf.honey){ if(honeyCounted) continue; honeyCounted = true; }
      L += Math.log10(bf.mult);
    }
    return L;
  }
  /* Log10 of the buff factor for one exact kind only (excludes the
     'all' kind): used to carry フラワーフィーバー onto the part of a
     tap that comes from auto production, which already carries any
     'all' buff inside perSecond(). */
  function buffLogOnly(kind){
    var L = 0, now = Date.now(), honeyCounted = false;
    for(var i = 0; i < activeBuffs.length; i++){
      var bf = activeBuffs[i];
      if(!(bf.until > now && bf.kind === kind)) continue;
      if(bf.honey){ if(honeyCounted) continue; honeyCounted = true; }
      L += Math.log10(bf.mult);
    }
    return L;
  }
  function hasBuff(kind){
    var now = Date.now();
    return activeBuffs.some(function(bf){ return bf.until > now && (bf.kind === 'all' || bf.kind === kind); });
  }
  /* Critical zone: once a run's production passes e250 (and the limit
     is not yet broken), disordered nature starts to run away — a
     charge builds quadratically and production inflates until the
     run hits the old ceiling and is swallowed. critCharge is
     session/run state.
     The zone additionally requires the primal discovery: until
     原初の恵み has been bought (stats.primalBought, kept forever),
     passing e250 changes nothing at all — no frame pulse, no
     runaway charge, no critical lines — and the run simply
     continues as normal play. Every critical effect (the charge
     in finishProd, critStage's frame pulse, the critical line
     pools) reads this one predicate, so the gate holds for all
     of them at once. */
  var critCharge = 0;
  /* critT is the zone's single clock: seconds elapsed since this run
     entered the critical zone, accumulated only while the zone is
     active. The warning演出 (Muse's line pools and the frame pulse)
     is staged by critT alone — never by the charge — so her panic
     follows the one timer, like every other式 in the design. */
  var critT = 0;
  /* Panic stage thresholds on critT (seconds, provisional): stage 2
     once the anomaly has had time to spread (10 min in), stage 3 at
     the ~30 min mark where the cascade's last layer (soil) jumps. */
  var CRIT_STAGE2_T = 600;
  var CRIT_STAGE3_T = 1800;
  function critActive(){
    return !state.limitBroken && !!(state.stats && state.stats.primalBought) && bnLog10(state.run.dew) >= CRIT_LOG;
  }
  /* Progress zones of a run, by log10 of run production: Muse's
     ambient lines and the critical演出 follow these. */
  var runZone = 0;
  function zoneFor(log){
    if(log >= CRIT_LOG) return 4;
    if(log >= 230) return 3;
    if(log >= 100) return 2;
    if(log >= 8) return 1;
    return 0;
  }
  function logOf(x){ return x > 0 ? Math.log10(x) : 0; }
  /* Shared production pipeline, in log10 space: raw channel value ->
     second-layer lift -> exponent boost (value^(1+e)) -> critical
     inflation -> BigNumber. */
  function finishProd(rawLog){
    /* Layer lifts add in log space: planted stock (fruit garden +
       the birds' distant groves), bees, birds, soil — and the vine
       network, which adds its own weight (see vineBoostLog). */
    var layerLog = plantBoostLog() + beeBoostLog() + birdBoostLog() + soilBoostLog() + passiveLog('all');
    var L = rawLog + prodLogBoost() + layerLog + vineBoostLog(layerLog);
    var e = expBoost();
    if(e) L = L * (1 + e);
    if(critActive()) L += critCharge;
    return bnFromLog10(L);
  }
  /* Tree discount lines — two separate lines, each with its own target.
     Discounts are permanent (tree never resets) and stack multiplicatively.
     upgPriceMult cuts ONLY regular-upgrade prices （交易の根／黄金の交易網）;
     oncePriceMult cuts ONLY one-time blessing prices, milestone blessings
     included （恵みの交易／祝福の市場）. The ascension requirement takes
     no discount at all: it is the raw formula value, floored at the
     first ascension's 100,000,000 (see ascRequirementFor). */
  function upgPriceMult(){
    var m = 1;
    if(state.tree.bargain1) m *= 0.5;
    if(state.tree.bargain2) m *= 0.2;
    if(state.tree.bargain3) m *= 0.2;
    return m;
  }
  function oncePriceMult(){
    var m = 1;
    if(state.tree.gift1) m *= 0.5;
    if(state.tree.gift2) m *= 0.2;
    if(state.tree.gift3) m *= 0.2;
    return m;
  }
  /* Blessing / milestone aggregates, cached like the achievement
     ones above (v3.6.2): one pass over ONCE computes every
     channel's multiplier product plus the tap-linkage total, the
     exponent total, the bloom product and the soil total, each
     accumulated in definition order so the floating-point results
     match the old per-call walks exactly. */
  var onceAggCache = { ref:null, ver:-1, mult:null, tapPct:0, exp:0, bloom:1, soilUp:0 };
  function onceAggregates(){
    if(onceAggCache.ref === state && onceAggCache.ver === onceVersion) return onceAggCache;
    var mult = { all:1, click:1, auto:1, flower:1 };
    var tapPct = 0, exp = 0, bloom = 1, soilUp = 0;
    ONCE.forEach(function(def){
      if(!state.once[def.id]) return;
      var f = def.mult || {};
      if(f.all){ mult.all *= f.all; mult.click *= f.all; mult.auto *= f.all; mult.flower *= f.all; }
      if(f.click) mult.click *= f.click;
      if(f.auto) mult.auto *= f.auto;
      if(f.flower) mult.flower *= f.flower;
      if(def.tapPct) tapPct += def.tapPct;
      if(def.exp) exp += def.exp;
      if(def.bloom) bloom *= def.bloom;
      if(def.soilUp) soilUp += def.soilUp;
    });
    onceAggCache = { ref: state, ver: onceVersion, mult: mult, tapPct: tapPct, exp: exp, bloom: bloom, soilUp: soilUp };
    return onceAggCache;
  }
  var msAggCache = { ref:null, ver:-1, map:null };
  function msAggregates(){
    if(msAggCache.ref === state && msAggCache.ver === msVersion) return msAggCache;
    var map = {};
    MILESTONES.forEach(function(def){
      if(state.ms && state.ms[def.id]) map[def.upg] = (map[def.upg] || 1) * def.mult;
    });
    msAggCache = { ref: state, ver: msVersion, map: map };
    return msAggCache;
  }
  /* Blessing prices depend on the static definition tables and on
     oncePriceMult() alone (the gift-discount line), so a computed
     price stays valid while that one multiplier is unchanged —
     the shop re-asked for every price on every 250ms refresh.
     The cached BNs are shared, never mutated (every BN op copies
     its inputs), exactly like the production cache's results. */
  var priceCache = { mult:null, once:{}, ms:{} };
  function priceCacheFor(m){
    if(priceCache.mult !== m) priceCache = { mult: m, once:{}, ms:{} };
    return priceCache;
  }
  function onceCost(def){
    /* 原初の恵みには割引が一切効かない（異質さ自体が仕込み）：
       価格キャッシュも経由せず、素の価格をそのまま返す。 */
    if(def.noDiscount) return bnFromLog10((def.costLog != null) ? def.costLog : Math.log10(def.cost));
    var m = oncePriceMult();
    var c = priceCacheFor(m).once[def.id];
    if(c === undefined){
      var L = (def.costLog != null) ? def.costLog : Math.log10(def.cost);
      c = bnFromLog10(L + Math.log10(m));
      priceCache.once[def.id] = c;
    }
    return c;
  }
  /* Milestone blessings: purchased ones multiply their upgrade's output. */
  function msMult(upgId){
    var m = msAggregates().map[upgId];
    return m === undefined ? 1 : m;
  }
  function msCost(def){
    var m = oncePriceMult();
    var c = priceCacheFor(m).ms[def.id];
    if(c === undefined){
      var u = UPG_BY_ID[def.upg];
      c = bnFromLog10(upgRawLogAt(u, def.need) + 1 + Math.log10(m));
      priceCache.ms[def.id] = c;
    }
    return c;
  }
  function onceMult(type){
    /* Every purchased blessing multiplies in, duplicates included.
       'all' entries feed every channel; channel entries feed their own. */
    var mult = onceAggregates().mult;
    return mult[type] !== undefined ? mult[type] : mult.all;
  }
  function allPctMult(){
    return (1 + state.lv.crystal * 0.20 * msMult('crystal')) * (1 + (state.lv.sunres || 0) * 0.15 * msMult('sunres'));
  }
  /* Tap linkage （タップ連動）: a tap also gains a percentage of the
     current per-second auto production, Cookie-Clicker click-frenzy
     style, so taps keep pace as auto production inflates instead of
     falling behind. The percentage ADDS across two sources: per-run
     one-time blessings (tapPct fields, starting at +1%) and the main
     ascension tree's 連動 branch off the tap limb (+1/+1/+2/+3%).
     With nothing owned the percentage is 0 and taps behave exactly
     as before. */
  function onceTapPct(){
    return onceAggregates().tapPct;
  }
  function treeTapPct(){
    var p = 0;
    if(state.tree.link1) p += 0.01;
    if(state.tree.link2) p += 0.01;
    if(state.tree.link3) p += 0.02;
    if(state.tree.link4) p += 0.03;
    return p;
  }
  function tapPct(){ return onceTapPct() + treeTapPct(); }
  /* ================= production cache =================
     The composite production figures (perSecond / clickGain /
     flowerBonus) fold together every multiplier in the game —
     levels, milestone blessings, one-time blessings, both trees,
     achievements, the bee / bird / vine / soil stocks, planted
     stock, event buffs and the critical charge — and a single
     250ms tick used to recompute them dozens of times (every
     visible price check, every stat row, the tick's own gain).
     They are now computed once per distinct input state and
     reused while the state is unchanged: prodKey() fingerprints
     EVERY input, so any change — a purchase, an unlock, a stock
     that grew, a buff that expired, a plant that matured —
     changes the key and the next call recomputes (that IS the
     invalidation point), while calls against an unchanged state
     (above all the dozens inside one refresh) hit the cache.
     BN results are never mutated by their consumers (every BN
     op copies its inputs), so sharing one result object across
     those calls is safe. */
  var prodCache = { key:null, ps:null, cg:null, fb:null };
  function prodKey(){
    var lv = state.lv;
    /* v3.6.2: the owned-id lists are concatenated directly instead
       of built as throwaway arrays on every call — prodKey runs
       once per production-cache check, dozens of times per tick,
       and the fingerprint string is the same set of ids in the
       same (insertion) order either way. */
    var own = function(map){
      var s = '';
      if(map) for(var k in map){ if(map[k]) s += k + ','; }
      return s;
    };
    var bs = [], now = Date.now();
    for(var i = 0; i < activeBuffs.length; i++){
      var bf = activeBuffs[i];
      if(bf.until > now) bs.push(bf.kind + ':' + bf.mult + (bf.honey ? ':h' : ''));
    }
    return [
      lv.power, lv.spirit, lv.bloom, lv.crystal, lv.roots, lv.dewpot || 0, lv.starspirit || 0, lv.mycelium || 0, lv.sunres || 0,
      own(state.once), own(state.ms), own(state.tree), own(state.ceiltree), own(state.mtree), own(state.ach),
      state.limitBroken ? 1 : 0, critActive() ? 1 : 0, critCharge,
      state.bee ? (state.bee.pollinated || 0) + '/' + (state.bee.offered || 0) : '',
      state.bird ? (state.bird.song || 0) + '/' + (state.bird.carried || 0) : '',
      state.vine ? (state.vine.web || 0) + '/' + (state.vine.woven || 0) : '',
      /* vine2's production inputs (envLog accumulation, owned
         skills, one-time flags, the live event buff) feed
         prodLogBoost, so they belong in this fingerprint too —
         otherwise a vine2-only change would serve a stale
         per-second value until some other input happened to move */
      state.vine2 ? ((state.vine2.envLog || 0) + '/' + (state.vine2.cycleLog || 0) + '/' + (state.vine2.layerLog ? ((state.vine2.layerLog.flower || 0) + ',' + (state.vine2.layerLog.bee || 0) + ',' + (state.vine2.layerLog.bird || 0) + ',' + (state.vine2.layerLog.seed || 0) + ',' + (state.vine2.layerLog.soil || 0)) : '') + '/' + own(state.vine2.skills) + '/' + own(state.vine2.oqFlags) + '/' + (state.vine2.evtBuff && state.vine2.evtBuff.until > now ? state.vine2.evtBuff.kind + ':' + state.vine2.evtBuff.mult : '') + '/' + vine2ChanSig()) : '',
      /* equipped dig items feed production (prodLogBoost and the
         layer aggregates), so their signature — uid, level and
         property ids per equipped slot — belongs in this
         fingerprint too: equip / unequip / reroll must never
         serve a stale per-second value */
      state.dig ? digProdSig() : '',
      state.soil ? (state.soil.level || 0) : 0,
      /* planted stock enters by TYPE composition, not just count:
         thinning one kind and planting another at the same total
         must still invalidate the cache */
      seedCompositionKey(now),
      /* harvest passives are production inputs too (per-type pt) */
      SEED_TYPE_IDS.map(function(id){ return passivePt(id); }).join(','),
      bs.join(',')
    ].join('|');
  }
  function prodCached(slot){
    if(prodCache.key !== prodKey()) return null;
    return prodCache[slot];
  }
  function prodStore(slot, v){
    var k = prodKey();
    if(prodCache.key !== k) prodCache = { key:k, ps:null, cg:null, fb:null };
    prodCache[slot] = v;
    return v;
  }
  function clickGain(){
    var v = prodCached('cg');
    if(v) return v;
    return prodStore('cg', clickGainRaw());
  }
  function clickGainRaw(){
    var base = (1 + state.lv.power) * msMult('power') + (state.lv.dewpot || 0) * 5 * msMult('dewpot');
    var L = logOf(base) + logOf(onceMult('click')) + logOf(treeMult('click')) + logOf(achBonusMult('click')) + logOf(allPctMult()) + buffLog('click') + heraldAssistLog();
    var flat = finishProd(L);
    var pct = tapPct();
    var total = flat;
    if(pct > 0){
      /* The linked part is pct of the CURRENT per-second production
         (which already carries auto/all buffs and the production
         pipeline). フラワーフィーバー must cover the WHOLE tap value,
         so the linked part is then multiplied by the click-only buff
         factor (the fever) — the flat part already carries it through
         buffLog('click') above, and the 'all' buff is not doubled:
         it reaches the linked part once, inside perSecond(). */
      var linked = bnMulNum(bnMulNum(perSecond(), pct), Math.pow(10, buffLogOnly('click')));
      total = bnAdd(flat, linked);
    }
    /* つるの種 lifts the WHOLE tap — the vine-power stream and the
       tap-linkage part alike (the seed table's つる covers both);
       the つる harvest passive frames the whole tap category too.
       The つる SPECIALIZED passive joins here as its own frame:
       it covers the whole tap category, so bee auto-clicks (which
       are paid through clickGain) inherit it from this one site. */
    return bnMulNum(bnMulNum(bnMulNum(total, seedMult('tsuru')), passiveMult('tsuru')), spTapMult());
  }
  function perSecond(){
    var v = prodCached('ps');
    if(v) return v;
    return prodStore('ps', perSecondRaw());
  }
  function perSecondRaw(){
    var base = state.lv.spirit * msMult('spirit') + (state.lv.starspirit || 0) * 8 * msMult('starspirit');
    if(base <= 0) return BN_ZERO;
    var pct = 1 + state.lv.roots * 0.25 * msMult('roots') + (state.lv.mycelium || 0) * 0.12 * msMult('mycelium');
    var L = logOf(base) + logOf(pct) + logOf(onceMult('auto')) + logOf(treeMult('auto')) + logOf(achBonusMult('auto')) + logOf(allPctMult()) + buffLog('auto') + heraldAssistLog();
    /* 精霊の種 lifts the auto-production stream (spirits, root
       network, crystal resonance — the whole auto category);
       the 精霊 harvest passive frames the same whole category */
    return bnMulNum(bnMulNum(finishProd(L), seedMult('spirit')), passiveMult('spirit'));
  }
  function bloomEvery(){ return Math.max(2, 6 - state.lv.bloom); }
  function flowerBonus(){
    var v = prodCached('fb');
    if(v) return v;
    return prodStore('fb', flowerBonusRaw());
  }
  function flowerBonusRaw(){
    var base = (2 + state.lv.bloom * 2) * msMult('bloom');
    var m = achBonusMult('flower');
    m *= onceMult('flower');
    if(state.tree.eternal) m *= 3;
    if(state.tree.eternal2) m *= 3;
    if(state.tree.eternal3) m *= 5;
    if(state.tree.eternal4) m *= 5;
    var L = logOf(base) + logOf(m) + buffLog('flower');
    /* 花の種 lifts the flower REWARD side (not the bloom supply);
       the 花 harvest passive covers the whole flower category —
       the reward here, and the bloom supply in bloomAt.
       vine2 (beta.14): the flower-family repeatable quests'
       layered accumulation joins this same flower channel, as a
       log add beside the 花 harvest passive's factor */
    return bnMulNum(bnMulNum(bnMulNum(finishProd(L), seedMult('flower')), passiveMult('flower')), Math.pow(10, vine2LayerLog('flower')));
  }
  /* Two-stage price curve for the five capped upgrades
     （上限突破・参）: up to Lv.75 the raw price follows the normal
     curve; past Lv.75 the log-price climbs steeply instead, on a
     per-upgrade slope calibrated so the raw Lv.100 price lands at
     log 241 for every one of the five. The Lv.100 milestone
     blessing — priced at that raw cost x10, log 242 — is then the
     bottleneck of the climb, and the summit is paced to about
     e245 of standard progression: before the critical zone
     (e250) can inflate anything. Milestone prices share this
     same raw curve (see msCost), so the two never drift apart. */
  var SURGE_START = 75, SURGE_END = 100, SURGE_END_LOG = 241;
  function upgRawLogAt(def, level){
    var lg = Math.log10(def.base), gr = Math.log10(def.growth);
    if(!def.max4 || level <= SURGE_START) return lg + level * gr;
    var atStart = lg + SURGE_START * gr;
    return atStart + (level - SURGE_START) * (SURGE_END_LOG - atStart) / (SURGE_END - SURGE_START);
  }
  function upgCostAt(def, level){
    return bnFromLog10(upgRawLogAt(def, level) + Math.log10(upgPriceMult()));
  }
  function upgCost(def){ return upgCostAt(def, state.lv[def.id]); }
  /* Bulk buying for regular upgrades — unlocked only after the first
     ascension (stats.ascensions >= 1, which never resets except on a
     hard reset). Before that, purchases are strictly one level at a time
     and the bulk selector stays hidden. */
  /* β cheat override: same arrangement as onceBulkUnlocked /
     hiveBulkUnlocked — the beta cheat vault can hold this gate open
     without performing an ascension (no ascension count is granted).
     Inert wherever the cheat block does not exist. */
  function bulkUnlocked(){
    return !!(state.stats && state.stats.ascensions > 0) ||
      (typeof __betaCheatUnlocks !== 'undefined' && !!__betaCheatUnlocks.upgradeBulk);
  }
  /* calcBulk memo (v3.6.2): the 'max' scan below is O(levels
     afforded) with several BigNumber ops per level, and between
     refreshShop and afterValuesMap it was re-run twice per
     upgrade on every 250ms tick — in a rich late-game 'max' state
     the cost profile showed it as the largest single source of
     per-tick BigNumber churn. The memo never changes a result.
     For fixed (level, mode, cap, price multiplier) the scan's
     answer depends on the dew balance only through which
     interval it falls in — [cost(n), cost(n+1)) — so a cached
     entry is reused only while the current dew still falls in
     that same interval; any crossing (dew growing past the next
     level's price, a purchase spending dew back below the cached
     total) falls through to the original scan, which recomputes
     the identical answer. Fixed-count modes do not depend on dew
     at all, so their entries key on the inputs alone. The cached
     BN is shared, never mutated (every BN op copies its inputs),
     exactly like the production cache's results. */
  var bulkCache = {};
  function calcBulk(def){
    var lv = state.lv[def.id];
    var em0 = effMax(def);
    var remaining = em0 ? Math.max(0, em0 - lv) : Infinity;
    if(remaining <= 0) return { n:0, cost:BN_ZERO };
    if(!bulkUnlocked()) return { n:1, cost:upgCost(def) };
    var mode = state.settings.bulkMode;
    var pk = upgPriceMult();
    var c = bulkCache[def.id];
    if(c && c.lv === lv && c.mode === mode && c.remaining === remaining && c.pk === pk){
      if(mode !== 'max') return { n:c.n, cost:c.cost };
      if(bnCmp(state.dew, c.cost) >= 0 && (c.nextCost === null || bnCmp(state.dew, c.nextCost) < 0)){
        return { n:c.n, cost:c.cost };
      }
    }
    if(mode === 'max'){
      var n = 0, total = BN_ZERO;
      while(n < remaining && n < 10000){
        var cc = upgCostAt(def, lv + n);
        if(bnCmp(state.dew, bnAdd(total, cc)) < 0) break;
        total = bnAdd(total, cc); n++;
      }
      if(n === 0) return { n:1, cost:upgCost(def) };
      var nextCost = (n < remaining && n < 10000) ? bnAdd(total, upgCostAt(def, lv + n)) : null;
      bulkCache[def.id] = { lv:lv, mode:mode, remaining:remaining, pk:pk, n:n, cost:total, nextCost:nextCost };
      return { n:n, cost:total };
    }
    var want = Number(mode) || 1;
    var nn = Math.min(want, remaining);
    var tot = BN_ZERO;
    for(var i = 0; i < nn; i++) tot = bnAdd(tot, upgCostAt(def, lv + i));
    bulkCache[def.id] = { lv:lv, mode:mode, remaining:remaining, pk:pk, n:nn, cost:tot, nextCost:null };
    return { n:nn, cost:tot };
  }
  /* Ascension requirement: FIXED at 100,000,000 dew produced in the
     current run, every time (design decision 2026-11-23). It never
     scales with the number of ascensions and takes no discount; the
     wall lives in the core economy and the trees instead. The old
     escalating formula 10^(8 + n(n+3)/2) was a genre habit that
     outran production and was retired. */
  function ascRequirement(){ return ASC_REQ_BN; }
  /* capAsc marks a "cap ascension": the pre-break forced ascension
     at the old ceiling, OR — after the limit break — a voluntary
     first ascension performed while the run is over the ceiling. */
  function coreGainMult(capAsc){
    var m = 1;
    if(state.mtree){
      if(state.mtree.m_core1) m *= 1.5;
      if(state.mtree.m_core2) m *= 2;
    }
    return m;
  }
  function capAscensionNow(){
    return !!state.limitBroken && bnCmp(state.run.dew, CAP_BN) >= 0;
  }
  /* Core yield — BEST-RECORD system (design decision 2026-11-24,
     replacing the old per-run logarithmic payout). A run's deepest
     reach L is the log10 of its cumulative production (run.dew only
     ever grows within a run, so its current log IS the run's max
     log). The record value of that reach is F(L) = floor(((L-2)/3)^2)
     — a quadratic curve calibrated so the first-layer tree total
     (5,613 cores) is fully earned around e238, just before the
     e240-ish practical limit ahead of the second ascension. An
     ascension pays only the part of F(L) that exceeds the lifetime
     cores already earned (stats.totalCores, carried over unchanged
     from saves made under the old system): deepening your own record
     is the only way record cores grow, and a shallow run pays none.
     The flower bonus (min(8, floor(flowers/250))) is unchanged: a
     small per-run addition on top of the record payout. The standing
     core multipliers (還元の環／大環)
     still scale the combined payout as their nodes describe. There
     is no minimum guarantee anymore — with no record update and no
     flower bonus, an ascension honestly pays 0 cores. */
  function coreRecordValue(L){
    if(L === -Infinity || !(L > 2)) return 0;
    var t = (L - 2) / 3;
    return Math.floor(t * t);
  }
  function flowerCoreBonus(){
    return Math.min(8, Math.floor((state.run.flowers || 0) / 250));
  }
  function coreBreakdown(capAsc){
    var L = bnLog10(state.run.dew);
    var recordValue = coreRecordValue(L);
    var already = state.stats.totalCores || 0;
    var record = Math.max(0, recordValue - already);
    var flowers = flowerCoreBonus();
    var mult = coreGainMult(capAsc);
    var total = Math.floor((record + flowers) * mult);
    return { L:L, recordValue:recordValue, already:already, record:record, flowers:flowers, mult:mult, total:total };
  }
  function pendingCores(capAsc){
    return coreBreakdown(capAsc).total;
  }
  /* Shared compact forecast for the ascension tab and the confirm
     modal: the expected total first, then the breakdown (record
     update from the run's deepest reach, flower bonus, and the
     standing multiplier row when it is not ×1 so the total adds
     up), then a small muted detail line carrying the reach /
     record-value context. The payout math itself lives in
     coreBreakdown above and is unchanged — this is display only. */
  function coreForecastHTML(bd){
    var reach = bd.L === -Infinity ? 'e0' : 'e' + Math.floor(bd.L);
    var multTxt = String(Math.round(bd.mult * 100) / 100);
    var h = '<span class="core-breakdown">';
    h += '<span class="cb-total">獲得予定の核の花：<b>+' + fmt(bd.total) + '</b></span>';
    h += '<span class="cb-label">内訳</span>';
    h += '<span class="cb-row">最大しずく量：+' + fmt(bd.record) + (bd.record > 0 ? '' : '（記録更新なし）') + '</span>';
    h += '<span class="cb-row">花ボーナス：+' + fmt(bd.flowers) + '</span>';
    if(bd.mult !== 1) h += '<span class="cb-row">倍率 ×' + multTxt + '</span>';
    h += '<span class="cb-detail"><span class="cb-detail-label">さらなる詳細：</span>';
    if(bd.record > 0){
      h += '到達 ' + reach + '。記録値は累計 ' + fmt(bd.already) + ' 核 → ' + fmt(bd.recordValue) + ' 核に伸びて、記録更新で +' + fmt(bd.record) + ' 核。';
    }else{
      h += '到達 ' + reach + '（記録値 ' + fmt(bd.recordValue) + ' 核）。累計 ' + fmt(bd.already) + ' 核に届いていないので、記録は更新されないわ。';
    }
    h += '</span></span>';
    return h;
  }
  /* Ascension interval (cooldown): after any ascension, the next
     one cannot be performed until the interval has passed. Under
     the best-record system a fresh run starts shallow, so record
     cores cannot be re-earned until the record is beaten — but
     permanent boosts (trees, the second layer, offered honey) can
     push a fresh run back over the requirement almost immediately
     (and the flower bonus is per-run), so the interval is what
     actually breaks the chain. It starts at 10
     minutes — long enough that chained ascensions cannot farm
     cores — and the second layer's 還帰の調律 line shortens it in
     stages (10 -> 7 -> 4 -> 2 minutes). lastAscAt is part of the
     save, so reloading does not dodge the interval. The forced
     ascension at the old ceiling is involuntary and still fires,
     and it also restarts the clock. */
  function ascCooldownMs(){
    if(state.mtree){
      if(state.mtree.m_cd3) return 2 * 60 * 1000;
      if(state.mtree.m_cd2) return 4 * 60 * 1000;
      if(state.mtree.m_cd1) return 7 * 60 * 1000;
    }
    return 10 * 60 * 1000;
  }
  function ascCooldownLeft(){ return Math.max(0, ascCooldownMs() - (Date.now() - (state.lastAscAt || 0))); }
  function ascRequirementMet(){ return bnCmp(state.run.dew, ascRequirement()) >= 0; }
  function canAscend(){ return ascRequirementMet() && ascCooldownLeft() <= 0; }
  function offlineRate(){ return state.tree.timewalk ? 1.0 : (state.tree.sleep ? 0.75 : 0.5); }
  function offlineCapSec(){
    var hours = (state.tree.timewalk2 ? 72 : state.tree.timewalk ? 24 : 8) * 3600;
    if(state.mtree && state.mtree.m_off1) hours *= 2;
    /* dig equipment (STAGE 3): the offcap property of equipped
       items adds its seconds on top (despite the local's name,
       the value here is already in seconds) */
    if(state.dig) hours += digOffcapSec();
    return hours;
  }

