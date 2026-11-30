  /* ================= fruit & seeds ================================
     A quiet, resident boost layer with a management element.
     - ONE global harvest timer: when it completes, a fruit
       ripens. The seed yield is 1 + soil bonus + pollination
       bonus, multiplied by the fruitfulness nodes (x1.3 each) —
       the number of growing plants no longer feeds it. Plants
       supply seeds through a separate channel instead: a株
       whose life ends returns 1-3 seeds of its own type.
     - Harvested seeds go to a PER-TYPE stock. Seeds are
       equipment-like: the player picks WHICH type to plant into a
       free plot （区画）; plots start at 3 and grow to a max of 8
       (+1 each from the 到達 achievements at e125/e175/e225 and
       +1 each from the tree's 区画の拡張Ⅰ・Ⅱ — see fruitSlots).
       A planted株 can also be pulled up at will
       （間引き — the seed is not returned) on top of the ascension
       reset.
     - EIGHT seed types: 全増加 (all production) plus seven
       element seeds. Seeds stack ADDITIVELY within an element
       (factor = 1 + bonus x count, never compounding per plant);
       different elements still multiply into total production
       through their own channels.
     - TWO-PHASE株 lifecycle: a planted株 first MATURES (no
       production at all), then enters its PRODUCTION phase —
       the株's boost applies only there — and ripens a fruit of
       its own type every 15 minutes. The production phase lasts
       1 hour (久遠の株 doubles it); maturation time is NOT part
       of that span. Maturation length follows the soil depth at
       planting time: minutes = 30 x 1.5^((35 - soil steps)/10),
       anchored at 30 minutes for 35 steps, with no floor.
       A株 holds at most ONE ripe fruit: while one waits, the
       ripening timer keeps being consumed (neglect is loss),
       but the株's boost stays in force. Harvesting a株 fruit
       by hand earns HARVEST PASSIVE points for that fruit's
       type: exactly base 5pt x the orchard multiplier G at that
       moment (fixed for base and specialized株 alike, and for
       the hourly time supply) — added to a per-type LIFETIME
       total (never reset by natural rotation, never re-valued
       when G later grows). The randomly ripened garden fruit
       is a separate, extra supply: its harvest also grants a
       little passive for a randomly drawn type, wavering only
       gently (x0.8-x1.2) around the same base.
       Each type's passive multiplies its whole category by
       10^(k x pt) with a per-type k as a separate frame (土 uses
       its compressed extra-steps form instead) — see passiveMult and its
       application sites across the production code.
     - Timers: taps shorten the global harvest timer, every
       maturing株's maturation timer AND every producing株's
       ripening timer by the same rule (a player's tap =
       1 second off the remainder, uncapped). The bees help
       differently: each timer's DURATION is discounted at
       its start by the swarm (duration = base / (1 + 2N/(N+K)),
       K = 2,000 仮置き, divisor capped at 3 — see
       beeTimerDivisor), and a running timer keeps the length
       fixed at its start, so a tap's absolute second weighs
       more against the pre-shrunk remainder. Only a
       producing株's production END never moves with taps.
     - The garden fruit's harvest （園の果実， harvestFruit) pays
       dew as well as seeds: 60 seconds' worth of the current
       per-second production at the harvest moment (falling
       back to 5 taps' worth when there is no auto production),
       so a normal harvest is never seeds-only. It also grants
       the gentle random passive described above — an extra
       supply slot, not a jackpot. */
  /* The garden opens two ways: the e100-band one-time blessing
     果実園の恵み opens it for the current run only; the ascension
     tree's fruit branch （果実園） makes it permanent and carries
     its upgrades (plots, per-plant boost, cycle, maturation, yield).
     Seeds — stock and plantings alike — are per-run equipment and
     reset at every first-layer ascension; the branch stays. */
  function fruitUnlocked(){ return !!(state.tree.fr_garden || (state.once && state.once.fruitgarden)); }
  /* The garden's one-time unlock line, latched exactly like the
     other layers' check*Active (bee / soil / bird / vine): the
     first refresh that finds the garden unlocked sets
     state.fruit.started — a field the save carries, so reloads
     and revisits never replay it — and says the line once, as a
     priority line so tap spam cannot wash it away. Ascension
     unlatches it again with the rest of the garden's per-run
     state (see doAscend), matching how the bee / bird / vine
     latches reset each run. */
  function checkFruitActive(){
    if(!state.fruit) return;
    if(fruitUnlocked() && !state.fruit.started){
      state.fruit.started = true;
      notifyNew('fruit', '果実園');
      sayPriority('果実園が開けたわ、{PlayerName}。実った果実から種を収穫して、また植える——森に循環が生まれたの。収穫の手間が、実りの近道になるわ。');
    }
  }
  function fruitCycleMs(){ return Math.round(15 * 60 * 1000 * (state.tree.fr_cycle1 ? 0.7 : 1) * (state.tree.g_pre2 ? 0.85 : 1)); }
  /* Production-phase length: the株's lifespan proper. Base 1
     hour, doubled by 久遠の株， stretched +25% by 果樹園の畝.
     Maturation time is NOT included in this span. */
  function productionDurationMs(){ return 3600 * 1000 * (state.tree.fr_long1 ? 2 : 1) * (state.tree.g_pre1 ? 1.25 : 1); }
  /* Maturation length, from the soil depth at planting time:
     minutes = 30 x 1.5^((35 - soil steps) / 10) — 30 minutes at
     35 steps, shorter the deeper the soil runs, no floor. The
     working curve is deliberately kept in this one place so it
     can be retuned later. The depth here is the EFFECTIVE level
     (soilEffectiveLevel: normal steps + the 土 passive's extra
     steps, v3.4.0). The passive's TIME side still divides this
     length by its factor 10^(0.0001 x pt) as a separate frame —
     the two are not the same effect applied twice. */
  function maturationMs(){
    var steps = (typeof soilEffectiveLevel === 'function') ? soilEffectiveLevel() : 0;
    var base = 30 * Math.pow(1.5, (35 - steps) / 10) * 60 * 1000;
    var tMult = (typeof soilPassiveTimeMult === 'function') ? soilPassiveTimeMult() : 1;
    /* vine2 (beta.16): the soil family's thin-and-wide time
       channel divides this length too — the same factor that
       speeds soil growth in soilSync */
    if(typeof vine2ChanMult === 'function') tMult *= vine2ChanMult('soil', 'time');
    /* the 土 SPECIALIZED passive shortens maturation as its own
       multiplicative frame, separate from both the tap pull and
       the soil passive's time side above */
    var spDiv = (typeof spSoilMaturationDiv === 'function') ? spSoilMaturationDiv() : 1;
    return Math.round(base / ((tMult > 0 ? tMult : 1) * spDiv));
  }
  /* Tap pull on maturation — the SAME rule as the global harvest
     timer above, applied to every株 still maturing: a player's
     tap pulls maturation 1 second earlier. The bees do NOT
     pull here — their help was already baked into the span at
     planting, as the duration discount of beeTimerDurationMs.
     The株's whole schedule slides with m — u and r shift
     by the same amount, so the production length and the
     ripening cadence (r = m + cycle) stay exactly as planted;
     only the wait shrinks. Clamped per株 at now, so a株 lands
     exactly on mature, never in the past. A株 already in
     production is NOT touched here — its ripening timer is
     pulled by shortenRipening below instead. */
  function shortenMaturation(ms, now){
    if(!(ms > 0) || !state.fruit || !state.fruit.plants) return;
    state.fruit.plants.forEach(function(p){
      if(p.m == null || p.m <= now) return;
      var d = Math.min(ms, p.m - now);
      p.m -= d; p.u -= d; p.r -= d;
    });
  }
  /* Tap pull on ripening （実り） — the SAME rule as the global
     harvest timer and the maturation pull (a player's tap =
     1 second off the remainder, uncapped; the bees never pull
     here — each cycle's span was discounted at its start by
     beeTimerDurationMs), now applied to
     every株 already in its PRODUCTION phase: only the next
     ripening moment r moves earlier; the production end u
     never moves, so the株's lifespan is untouched. Clamped
     at now, so a hard-tapped株 ripens on the next settle at
     the latest. A株 already holding a ripe fruit is skipped:
     its next cycle is not consumed early — the player
     harvests the waiting fruit first. Maturing株 are handled
     by shortenMaturation above (their r slides with m/u). */
  function shortenRipening(ms, now){
    if(!(ms > 0) || !state.fruit || !state.fruit.plants) return;
    state.fruit.plants.forEach(function(p){
      if(p.m == null || p.m > now || p.u <= now) return;
      if(p.f) return;
      if(p.r == null || p.r <= now) return;
      p.r = Math.max(now, p.r - ms);
    });
  }

  function plantMult(){ return (state.tree.fr_boost2 ? 1.5 : (state.tree.fr_boost1 ? 1.35 : 1.2)) + (state.tree.so_fruit ? 0.1 : 0); }
  /* Plot count — max 8, complete well before the ceiling (e308):
     base 3 when the garden opens, +1 each from the 到達
     achievements at e125 / e175 / e225 (granted as achievement
     rewards, re-granted retroactively from maxRunLog on load),
     +1 each from the tree's 区画の拡張Ⅰ・Ⅱ. MIGRATION FLOOR:
     fruit.plots records the count the OLD formula had granted
     when the save was first loaded under this schedule (see
     migratePlotFloor); the count never drops below it, so an
     existing garden can never lose a plot in the move. */
  function fruitSlots(){
    var n = 3;
    if(state.ach && state.ach.reach_t125) n += 1;
    if(state.ach && state.ach.reach_t175) n += 1;
    if(state.ach && state.ach.reach_t225) n += 1;
    if(state.tree.fr_plot1) n += 1;
    if(state.tree.fr_plot2) n += 1;
    var floor = state.fruit ? Math.floor(Number(state.fruit.plots) || 0) : 0;
    if(floor > n) n = floor;
    return Math.min(8, n);
  }
  /* ---- the eight seed types ------------------------------------
     bonus = the per-plant ADDITIVE bonus: an element's factor is
     1 + bonus x (plants of that type), so the first plant of a
     type multiplies its element by (1 + bonus) — the table's
     初期倍率. 'all' is the exception: its per-plant bonus is
     plantMult() - 1, so the tree's 株ブースト nodes keep raising
     it exactly as they raised the old single-kind plant boost.
     Each type also owns the fruit that grows on a plot planted
     with it: a unique look per type, drawn with the same SVG
     fruit kit as the decorative kinds below. */
  var SEED_TYPES = [
    { id:'all', name:'全増加の種', fruitName:'全増加の実', short:'全増加', target:'全生産', bonus:0.2,
      desc:'全生産が 1株ごとに加算で増える（基本 +20%／株）',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 20c-3-4-9-6-14-4C10 19 7 28 9 37c2 10 8 19 13 19 3 0 5-2 10-2s7 2 10 2c5 0 11-9 13-19 2-9-1-18-9-21-5-2-11 0-14 4z" fill="#e9b949"/><path d="M32 20c0-5 2-9 6-11" stroke="#7a4a21" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M38 9c6-3 12-1 14 1-2 5-8 8-14 6z" fill="#3f9e4d"/><path d="M32 30l1.8 3.7 4.1.6-3 2.9.7 4.1L32 39.4l-3.6 1.9.7-4.1-3-2.9 4.1-.6z" fill="#fff3c4"/></svg>' },
    { id:'tsuru', name:'つるの種', fruitName:'つるの実', short:'つる', target:'タップ生産', bonus:2.0,
      desc:'タップ生産（連動分も含む全体）が 1株で ×3.0、加算で重なる',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 18c3 0 5 2 6 6 1 3 1 5 3 8 3 5 6 8 6 13 0 8-7 13-15 13S17 53 17 45c0-5 3-8 6-13 2-3 2-5 3-8 1-4 3-6 6-6z" fill="#57b87e"/><path d="M32 18c0-4 1-7 4-10" stroke="#2e7d4f" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M36 9c4-4 10-4 12 0 1 3-2 6-5 5-3 0-4-3-2-5" fill="none" stroke="#2e7d4f" stroke-width="3" stroke-linecap="round"/><ellipse cx="25" cy="42" rx="4" ry="7" fill="#ffffff" opacity=".4"/></svg>' },
    { id:'spirit', name:'精霊の種', fruitName:'精霊の実', short:'精霊', target:'自動生産', bonus:1.5,
      desc:'自動生産の系統全体が 1株で ×2.5、加算で重なる',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="37" r="20" fill="#5b8fd6"/><path d="M32 17c5-5 12-6 15-4-1 5-6 9-12 9z" fill="#3f9e4d"/><path d="M24 30l1.2 2.6 2.8.4-2 2 .5 2.8L24 36.4l-2.5 1.4.5-2.8-2-2 2.8-.4z" fill="#eaf3ff"/><path d="M41 40l.9 1.9 2.1.3-1.5 1.5.3 2.1-1.8-1-1.8 1 .3-2.1-1.5-1.5 2.1-.3z" fill="#eaf3ff"/><ellipse cx="24" cy="30" rx="4" ry="6" fill="#ffffff" opacity=".3"/></svg>' },
    { id:'flower', name:'花の種', fruitName:'花の実', short:'花', target:'花のごほうび', bonus:2.0,
      desc:'花のごほうび（報酬側）が 1株で ×3.0、加算で重なる',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 58C20 48 12 38 12 28c0-8 6-13 13-13 3 0 5 1 7 3 2-2 4-3 7-3 7 0 13 5 13 13 0 10-8 20-20 30z" fill="#e58bb1"/><g fill="#f7c6dd"><ellipse cx="20" cy="14" rx="4.4" ry="6.4" transform="rotate(-28 20 14)"/><ellipse cx="32" cy="10" rx="4.4" ry="6.4"/><ellipse cx="44" cy="14" rx="4.4" ry="6.4" transform="rotate(28 44 14)"/></g><circle cx="32" cy="15" r="3.4" fill="#c9a227"/><ellipse cx="23" cy="30" rx="4" ry="6" fill="#ffffff" opacity=".35"/></svg>' },
    { id:'bee', name:'蜂の種', fruitName:'蜂の実', short:'蜂', target:'採蜜量', bonus:1.0,
      desc:'採蜜で得る蜂蜜が 1株で ×2.0、加算で重なる（蜜の加護の伸びが速くなる）',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 12c11 10 18 19 18 28a18 16 0 1 1-36 0c0-9 7-18 18-28z" fill="#e8a33d"/><path d="M17 36a34 30 0 0 0 30 0M19 46a30 26 0 0 0 26 0" stroke="#8a5a13" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M33 11c1-4 4-7 8-8 1 4-2 8-6 9z" fill="#3f9e4d"/><ellipse cx="24" cy="30" rx="3.6" ry="5.4" fill="#ffffff" opacity=".35"/></svg>' },
    { id:'soil', name:'土の種', fruitName:'土の実', short:'土', target:'土壌の成長速度', bonus:0.5,
      desc:'土壌の成長速度が 1株で +50%、加算で重なる',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 20c3 0 5 2 6 6 1 3 1 5 3 8 3 5 6 8 6 13 0 8-7 13-15 13S17 53 17 45c0-5 3-8 6-13 2-3 2-5 3-8 1-4 3-6 6-6z" fill="#8a6d3b"/><path d="M32 20c0-6 0-9 0-13" stroke="#5d4520" stroke-width="3.5" stroke-linecap="round"/><path d="M32 12C28 6 22 5 18 7c1 5 6 8 11 7z" fill="#57b87e"/><path d="M32 10c3-5 9-6 13-4-1 5-6 8-11 7z" fill="#3f9e4d"/><g fill="#6d5327"><circle cx="26" cy="40" r="1.8"/><circle cx="38" cy="48" r="1.8"/><circle cx="30" cy="52" r="1.5"/></g></svg>' },
    { id:'bird', name:'鳥の種', fruitName:'鳥の実', short:'鳥', target:'鳥の働き', bonus:1.5,
      desc:'鳥の働き（さえずりの蓄積と種運び）が 1株で ×2.5、加算で重なる',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="36" r="21" fill="#7ec3e8"/><path d="M32 15c6-5 13-5 16-3-1 5-7 9-13 8z" fill="#3f9e4d"/><path d="M18 38c6-8 16-11 24-8-2 3-5 5-8 6 3 0 6 1 8 3-8 4-18 3-24-1z" fill="#ffffff" opacity=".75"/><circle cx="40" cy="30" r="2" fill="#1d4e6b"/><ellipse cx="23" cy="27" rx="4" ry="6" fill="#ffffff" opacity=".35"/></svg>' },
    { id:'tsuta', name:'蔦の種', fruitName:'蔦の実', short:'蔦', target:'蔦の自前生産', bonus:1.5,
      desc:'巡る蔦の自前の生産が 1株で ×2.5、加算で重なる',
      svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M34 12c0-3 2-6 5-7" stroke="#4a2a7a" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M39 5c6-2 11 0 13 2-2 4-7 6-13 5z" fill="#3f9e4d"/><path d="M14 14c-3 4-2 9 2 11 3 1 6-1 6-4" fill="none" stroke="#4a2a7a" stroke-width="3" stroke-linecap="round"/><g fill="#6a3fb5"><circle cx="22" cy="24" r="7"/><circle cx="36" cy="22" r="7"/><circle cx="48" cy="26" r="6.5"/><circle cx="28" cy="35" r="7"/><circle cx="42" cy="35" r="7"/><circle cx="35" cy="46" r="7"/><circle cx="34" cy="56" r="6"/></g><g fill="#ffffff" opacity=".35"><circle cx="19" cy="21" r="2.2"/><circle cx="33" cy="19" r="2.2"/><circle cx="25" cy="32" r="2.2"/><circle cx="32" cy="43" r="2.2"/></g></svg>' }
  ];
  var SEED_BY_ID = {};
  SEED_TYPES.forEach(function(d){ SEED_BY_ID[d.id] = d; });
  function seedDef(id){ return SEED_BY_ID[id] || SEED_BY_ID.all; }
  /* Specialized variant of a type's artwork: the type's own fruit
     (so the eight types stay distinct) framed by a gold double
     ring with two four-point sparkles — the mark of a specialized
     seed,株 or fruit. Derived from def.svg by string insertion
     just before the closing tag and cached on the def; a def
     whose svg has no closing tag is returned unchanged. */
  function spSvgOf(def){
    if(def.spSvg) return def.spSvg;
    var deco = '<circle cx="32" cy="32" r="29.5" fill="none" stroke="#e9b949" stroke-width="3"/>' +
      '<circle cx="32" cy="32" r="26" fill="none" stroke="#fff3c4" stroke-width="1.2" opacity=".8"/>' +
      '<path d="M52 6l1.6 4.4L58 12l-4.4 1.6L52 18l-1.6-4.4L46 12l4.4-1.6z" fill="#f4c95d"/>' +
      '<path d="M12 46l1.2 3.3 3.3 1.2-3.3 1.2L12 55l-1.2-3.3-3.3-1.2 3.3-1.2z" fill="#fff3c4"/>';
    def.spSvg = def.svg.indexOf('</svg>') >= 0 ? def.svg.replace('</svg>', deco + '</svg>') : def.svg;
    return def.spSvg;
  }
  /* ---- typed stock ---- */
  function seedStockCount(id){
    if(!state.fruit || !state.fruit.stock || typeof state.fruit.stock !== 'object') return 0;
    return Math.max(0, Math.floor(Number(state.fruit.stock[id]) || 0));
  }
  function seedStockTotal(){
    var n = 0;
    SEED_TYPE_IDS.forEach(function(id){ n += seedStockCount(id); });
    return n;
  }
  function addSeedStock(id, n){
    if(!state.fruit) return;
    if(!state.fruit.stock || typeof state.fruit.stock !== 'object') state.fruit.stock = emptySeedStock();
    state.fruit.stock[id] = seedStockCount(id) + n;
  }
  /* ---- growing plants, by type (garden plots + bird groves) ----
     A garden株 counts only during its PRODUCTION phase
     (m <= now < u): the maturation phase produces nothing. The
     birds' distant groves keep their single-phase life and count
     for their whole span, as before. */
  function seedCountOf(id, now){
    var n = 0;
    /* specialized （特化型） plants (p.sp) are NOT counted here:
       they are tallied separately by spSeedCountOf and lift
       their channel through the specialized bonus instead, so
       a specialized株 never inflates the BASE株 count. */
    if(state.fruit && state.fruit.plants) state.fruit.plants.forEach(function(p){ if(p.t === id && !p.sp && p.m <= now && p.u > now) n++; });
    if(state.bird && state.bird.groves) state.bird.groves.forEach(function(g){ if(g.t === id && g.u > now) n++; });
    return n;
  }
  /* Specialized株 count: garden plots only (the birds' distant
     groves never grow specialized seeds), production phase only
     — the same occupancy rule as base株. */
  function spSeedCountOf(id, now){
    var n = 0;
    if(state.fruit && state.fruit.plants) state.fruit.plants.forEach(function(p){ if(p.t === id && p.sp && p.m <= now && p.u > now) n++; });
    return n;
  }
  /* Orchard multiplier G: one factor on the BONUS part of every
     planted seed, grown through the tree's orchard branch off the
     soil limb (GROVE_ROWS). G starts at 1 and tops out at 3. */
  function orchardG(){
    if(!state.tree) return 1;
    if(state.tree.g_mult3) return 3;
    if(state.tree.g_mult2) return 2;
    if(state.tree.g_mult1) return 1.5;
    if(state.tree.g_mult0) return 1.25;
    return 1;
  }
  /* The additive stacking rule: factor = 1 + bonus x G x count.
     For 'all', the bonus is the tree-raised plantMult() - 1.
     Applying G here covers all eight types at once, because every
     channel reads its seed factor through seedMult — tap / auto /
     flower totals, honey gathering, bird work, the vine's own
     production, and the soil growth speed （土の種： the speed
     factor's bonus part grows with G exactly like the rest). */
  function seedMult(id){
    var now = Date.now();
    var c = seedCountOf(id, now);
    var G = orchardG();
    if(id === 'all'){
      /* 全増加の特化株はここには一切数えない（指数の源泉として
         expBoost 側で働く）。基本株の実効 bonus は plantMult の
         項に品種改良の加算分を足したもの。 */
      if(c <= 0) return 1;
      return 1 + ((plantMult() - 1) + varietyBonusAdd('all')) * G * c;
    }
    var m = 1;
    /* 基本株：実効 bonus ＝ bonus_base ＋ 0.7 × ln(1＋品種レベル)。
       旧 varietyMult の末尾乗算は二重適用になるため廃止し、
       この加算方式に一本化した（鳥フェーズ本実装）。 */
    if(c > 0) m = 1 + effBonusOf(id) * G * c;
    /* 特化株：基本型とは別の専用株数で数え、特化 bonus を同じ
       加算の枠に足す。適用先の絞りは、この seedMult をどの
       チャネルが読むかで決まる——花は花のごほうび（flowerBonus
       のみ。開花量には seedMult を読ませない）、蜂は採蜜
       （beeWork の蜂蜜側のみが seedMult('bee') を読む）、土は
       成長速度（soilSync のみ）、蔦は自前分（vineBoostLog の
       自前項のみに効く）、鳥は
       さえずり・運搬（birdWork の実効のみ）——いずれも骨格
       時点で読み手がその範囲に限られていたことを利用する。 */
    var sc = spSeedCountOf(id, now);
    if(sc > 0) m += spBonusOf(id) * G * sc;
    return m;
  }
  /* ---- harvest passives （収穫パッシブ） -------------------------
     Per-type lifetime points, earned by hand-harvesting a
     ripe株 fruit — each hand-picked fruit adds exactly
     PASSIVE_BASE_PT x G (the orchard multiplier at that
     moment), fixed for base株 and for specialized株 (into
     their own pool) alike — and, through the time-based
     supply, by producing株 once per production hour at
     exactly the same fixed rate (see settlePassiveTicks).
     The garden fruit's harvest adds a third, small source:
     a randomly drawn type's passive, gently wavering
     x0.8-x1.2 around the base (see rollGardenFruitPassive).
     Points already banked are never re-valued when G grows —
     later harvests simply add at the new, thicker rate. The
     passive's own factor is a SEPARATE multiplicative frame,
     10^(k x pt) with a PER-TYPE coefficient k (PASSIVE_K below),
     applied across the type's whole category at each channel's
     computation site: 'all' folds into finishProd as a log
     addition, つる/精霊/花 multiply their channel totals
     (flower also widens the bloom supply), 蜂 multiplies
     capacity, work rates, auto-clicks and the bee boost log,
     鳥 multiplies chirping / carrying and the bird boost log,
     蔦 multiplies the web's growth, its own log weight and the
     network amplification share. The factor is recomputed from
     the banked pt and the CURRENT k on every read, so retuning
     k revalues existing totals without touching the save.
     土 is the exception — it has NO power-side multiplier:
       - power side (compressed): extra soil steps
         = 2.0 x log10(1 + pt/50). Since v3.4.0 these form the
         EFFECTIVE soil level together with the normal depth
         (soilEffectiveLevel = soilLevel + extra steps; it may
         exceed the normal cap), and every effect-side reader —
         the soil boost log ((normal + extra) x 1.1, see
         soilBoostLog), the maturation curve and the harvest
         seed bonus — reads that one value. Time growth and the
         soil achievement metric still read the normal level
         alone. passiveLog('soil') must NEVER be added to the
         soil boost log.
       - time side: PASSIVE_K.soil (0.0001) is the TIME factor
         only — passiveMult('soil') = 10^(0.0001 x pt) speeds
         soil growth (multiplied in soilSync) and shortens
         maturation (divided in maturationMs).
     Passives are stored at the save's top level and survive
     natural rotation; only a hard reset clears them. */
  var PASSIVE_BASE_PT = 5;
  var PASSIVE_K = { all:0.0025, tsuru:0.0030, spirit:0.0020, flower:0.0008, bee:0.0008, soil:0.0001, bird:0.0008, tsuta:0.0008 };
  function passiveK(id){ var k = PASSIVE_K[id]; return (typeof k === 'number' && isFinite(k)) ? k : 0; }
  function passivePt(id){
    if(!state.passive || typeof state.passive !== 'object') return 0;
    var v = Number(state.passive[id]);
    return (isFinite(v) && v > 0) ? v : 0;
  }
  function passiveLog(id){ return passivePt(id) * passiveK(id); }
  function passiveMult(id){ return Math.pow(10, passiveLog(id)); }
  /* 土 passive, power side: compressed extra steps, the passive's
     half of the effective soil level (see soilEffectiveLevel).
     Grows without bound but only logarithmically —
     pt 30 -> +0.41 steps, pt 1000000 -> +8.60 steps. */
  function soilPassiveExtraSteps(){
    var pt = passivePt('soil');
    return pt > 0 ? 2.0 * Math.log10(1 + pt / 50) : 0;
  }
  /* 土 passive, time side: the factor for soil growth speed
     (multiplied) and maturation length (divided). Same value as
     passiveMult('soil'); named separately so the soil wiring
     reads as time-side only. */
  function soilPassiveTimeMult(){ return Math.pow(10, passivePt('soil') * PASSIVE_K.soil); }
  function fmtPt(v){
    var r = Math.round(v * 10) / 10;
    return (r % 1 === 0) ? String(Math.round(r)) : r.toFixed(1);
  }
  /* Display form for a harvest passive's factor. Plain fmt()
     floors anything under 10000 to an integer, which made every
     young passive read as "×1" no matter how much pt had been
     banked. Show decimals instead: three places while the
     factor is under 1.1 (where the differences worth reading
     live), two places at or above it; truly large factors fall
     back to fmt() so the string stays short. Display only —
     the factor itself is passiveMult(), unchanged. */
  function fmtPassiveMult(id){
    var m = passiveMult(id);
    if(isFinite(m) && m < 1000) return m < 1.1 ? m.toFixed(3) : m.toFixed(2);
    return fmt(bnFromLog10(passiveLog(id)));
  }
  function seedCompositionKey(now){
    /* v3.6.2: one pass over the plants and groves counts every
       type at once (the old form re-walked both lists once per
       type — eight walks for the same eight numbers, on every
       production fingerprint). The per-type counts are exactly
       seedCountOf's: base plants in their production span plus
       living groves, specialized plants excluded. */
    var counts = { all:0, tsuru:0, spirit:0, flower:0, bee:0, soil:0, bird:0, tsuta:0 };
    if(state.fruit && state.fruit.plants) state.fruit.plants.forEach(function(p){ if(!p.sp && p.m <= now && p.u > now && counts[p.t] !== undefined) counts[p.t]++; });
    if(state.bird && state.bird.groves) state.bird.groves.forEach(function(g){ if(g.u > now && counts[g.t] !== undefined) counts[g.t]++; });
    return SEED_TYPE_IDS.map(function(id){ return counts[id]; }).join(',');
  }
  /* ---- which types can drop -------------------------------------
     全増加 is always half of every draw. The other half splits
     EVENLY among the element types unlocked at that moment: the
     five base elements from the garden's opening, 鳥 joining when
     the birds unlock (e150 band), 蔦 when the vines unlock (e200
     band). A locked element's seed never appears. */
  function seedPoolTypes(){
    var pool = ['tsuru','spirit','flower','bee','soil'];
    if(typeof birdUnlocked === 'function' && birdUnlocked()) pool.push('bird');
    if(typeof vineUnlocked === 'function' && vineUnlocked()) pool.push('tsuta');
    return pool;
  }
  function rollSeedType(){
    if(Math.random() < 0.5) return 'all';
    var pool = seedPoolTypes();
    return pool[Math.floor(Math.random() * pool.length)];
  }
  /* UI visibility mirrors the draw pool: a locked element's seed
     is not shown anywhere — no stock row, no plant button — the
     same treatment as locked achievement groups staying off their
     screen. 鳥の種 joins the list only when the birds unlock
     (e150 band), 蔦の種 only when the vines unlock (e200 band). */
  function seedTypeVisible(def){
    if(def.id === 'bird') return typeof birdUnlocked === 'function' && birdUnlocked();
    if(def.id === 'tsuta') return typeof vineUnlocked === 'function' && vineUnlocked();
    return true;
  }
  function activePlants(now){
    if(!state.fruit || !state.fruit.plants) return 0;
    return state.fruit.plants.filter(function(p){ return p.u > now; }).length;
  }
  function plantBoostLog(){
    /* Only 全増加の種 feeds the all-production layer log now (the
       other types lift their own channels where those channels are
       computed). Distant groves of the 'all' kind count too — the
       seed-spread IS a harvest expansion (see the bird layer). */
    /* vine2 (beta.14): the seed-family repeatable quests'
       accumulation adds into this planted-stock (seed) layer
       aggregate — the same channel the seed stock itself feeds */
    return Math.log10(seedMult('all')) + vine2LayerLog('seed');
  }
  /* Fruit-garden plants plus the birds' distant groves. */
  function totalPlants(now){
    return activePlants(now) + activeGroves(now);
  }
  function fruitReady(){
    return state.fruit && state.fruit.nextAt > 0 && Date.now() >= state.fruit.nextAt;
  }
  /* Fruit varieties: pure decoration. Each ripening rolls one kind
     at random and its picture hangs on the main screen until it is
     harvested (see renderFruitOrb); the kind never changes the
     yield, the timer or the seeds — variety is looks only. The
     rolled kind is kept in state.fruit.kind so the same fruit is
     still hanging there after a reload; saves from before kinds
     existed simply have no kind and roll one on first sight. */
  var FRUIT_KINDS = [
    { id:'apple', name:'りんご', svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 20c-3-4-9-6-14-4C10 19 7 28 9 37c2 10 8 19 13 19 3 0 5-2 10-2s7 2 10 2c5 0 11-9 13-19 2-9-1-18-9-21-5-2-11 0-14 4z" fill="#e23b2e"/><path d="M32 20c0-5 2-9 6-11" stroke="#7a4a21" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M38 9c6-3 12-1 14 1-2 5-8 8-14 6z" fill="#3f9e4d"/><ellipse cx="21" cy="32" rx="5" ry="8" fill="#ffffff" opacity=".35"/></svg>' },
    { id:'pear', name:'洋なし', svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 18c3 0 5 2 6 6 1 3 1 5 3 8 3 5 6 8 6 13 0 8-7 13-15 13S17 53 17 45c0-5 3-8 6-13 2-3 2-5 3-8 1-4 3-6 6-6z" fill="#a9cf4d"/><path d="M32 18c0-4 1-7 4-10" stroke="#7a4a21" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M36 8c6-2 11 0 13 2-2 4-7 7-13 5z" fill="#3f9e4d"/><ellipse cx="25" cy="42" rx="4" ry="7" fill="#ffffff" opacity=".4"/></svg>' },
    { id:'peach', name:'桃', svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 14c11 0 21 9 21 21 0 13-10 21-21 21S11 48 11 35c0-12 10-21 21-21z" fill="#ffb59d"/><path d="M32 16c-3 8-3 30 1 40" stroke="#e2795b" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="42" cy="38" rx="7" ry="9" fill="#ff8f7a" opacity=".55"/><path d="M33 13c1-4 4-7 8-8 1 4-2 8-6 9z" fill="#3f9e4d"/><ellipse cx="21" cy="28" rx="4" ry="6" fill="#ffffff" opacity=".45"/></svg>' },
    { id:'grapes', name:'ぶどう', svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M34 12c0-3 2-6 5-7" stroke="#7a4a21" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M39 5c6-2 11 0 13 2-2 4-7 6-13 5z" fill="#3f9e4d"/><g fill="#7d4fc9"><circle cx="22" cy="24" r="7"/><circle cx="36" cy="22" r="7"/><circle cx="48" cy="26" r="6.5"/><circle cx="28" cy="35" r="7"/><circle cx="42" cy="35" r="7"/><circle cx="35" cy="46" r="7"/><circle cx="34" cy="56" r="6"/></g><g fill="#ffffff" opacity=".35"><circle cx="19" cy="21" r="2.2"/><circle cx="33" cy="19" r="2.2"/><circle cx="25" cy="32" r="2.2"/><circle cx="32" cy="43" r="2.2"/></g></svg>' },
    { id:'orange', name:'みかん', svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="36" r="21" fill="#f59b23"/><path d="M32 15c6-5 13-5 16-3-1 5-7 9-13 8z" fill="#3f9e4d"/><circle cx="32" cy="15" r="2.6" fill="#c77414"/><g fill="#e07f13"><circle cx="22" cy="30" r="1.6"/><circle cx="40" cy="42" r="1.6"/><circle cx="27" cy="46" r="1.6"/><circle cx="43" cy="28" r="1.6"/></g><ellipse cx="23" cy="28" rx="4.5" ry="6.5" fill="#ffffff" opacity=".3"/></svg>' },
    { id:'strawberry', name:'いちご', svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 58C20 48 12 38 12 28c0-8 6-13 13-13 3 0 5 1 7 3 2-2 4-3 7-3 7 0 13 5 13 13 0 10-8 20-20 30z" fill="#e83e4e"/><path d="M14 15c6 1 11 0 18-2 7 2 12 3 18 2-2 6-7 9-18 9S16 21 14 15z" fill="#3f9e4d"/><path d="M32 13c0-3 1-5 3-7" stroke="#3f9e4d" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#ffe3a3"><ellipse cx="24" cy="31" rx="1.5" ry="2.4"/><ellipse cx="40" cy="31" rx="1.5" ry="2.4"/><ellipse cx="32" cy="39" rx="1.5" ry="2.4"/><ellipse cx="25" cy="45" rx="1.5" ry="2.4"/><ellipse cx="39" cy="45" rx="1.5" ry="2.4"/><ellipse cx="32" cy="51" rx="1.4" ry="2.2"/></g></svg>' }
  ];
  var FRUIT_KIND_BY_ID = {};
  FRUIT_KINDS.forEach(function(k){ FRUIT_KIND_BY_ID[k.id] = k; });
  var lastFruitOrbKind = '__none__';
  function renderFruitOrb(){
    var orb = $('fruitOrb');
    if(!orb) return;
    if(!fruitUnlocked()){
      orb.style.display = 'none';
      lastFruitOrbKind = '__none__';
      return;
    }
    /* A ripe株 fruit takes the orb first: it is the株's own
       typed fruit, and tapping harvests THAT株 (earning its
       harvest passive). Only when no株 fruit waits does the
       orb show the garden's decorative seed fruit, as before. */
    var ri = firstRipePlantIdx(Date.now());
    if(ri >= 0){
      var rp = state.fruit.plants[ri];
      var rkey = 'plant:' + rp.t + (rp.sp ? ':sp' : '');
      if(lastFruitOrbKind !== rkey){
        lastFruitOrbKind = rkey;
        var rd = seedDef(rp.t);
        orb.innerHTML = (rp.sp ? spSvgOf(rd) : rd.svg) + '<span class="fruit-orb-name">' + rd.fruitName + '・収穫</span>';
        orb.setAttribute('aria-label', rd.fruitName + 'が実っている。タップで収穫する');
      }
      orb.style.display = '';
      return;
    }
    if(!fruitReady()){
      orb.style.display = 'none';
      lastFruitOrbKind = '__none__';
      return;
    }
    if(!state.fruit.kind || !FRUIT_KIND_BY_ID[state.fruit.kind]){
      state.fruit.kind = FRUIT_KINDS[Math.floor(Math.random() * FRUIT_KINDS.length)].id;
    }
    if(lastFruitOrbKind !== state.fruit.kind){
      lastFruitOrbKind = state.fruit.kind;
      var k = FRUIT_KIND_BY_ID[state.fruit.kind];
      orb.innerHTML = k.svg + '<span class="fruit-orb-name">' + k.name + '・収穫</span>';
      orb.setAttribute('aria-label', k.name + 'が実っている。タップで収穫する');
    }
    orb.style.display = '';
  }
  /* Harvest yield: the plant-count term is GONE. The base is
     1 + soil bonus + pollination bonus, and 実りを育む土
     MULTIPLIES that sum by 1.3 instead of adding a flat seed;
     the product is floored and at least 1 seed is guaranteed.
     （結実の恵み's multiplier is not stacked here — it is the
     single ×2 frame applied to the finished count, see
     seedGainBoosted.) Pollination stock is spent on the
     PRE-multiplier bonus count only. Plants feed the garden
     through a separate channel now: a株 whose life ends
     returns seeds of its own type (see expireGardenPlants). */
  var POLL_FLOWERS_PER_SEED = 400;  /* pollination bonus: +1 seed per 400 flowers */
  var POLL_SEED_BONUS_CAP = 2;
  function pollSeedBonus(){
    if(!beeUnlocked()) return 0;
    return Math.min(POLL_SEED_BONUS_CAP, Math.floor((state.bee.pollinated || 0) / POLL_FLOWERS_PER_SEED));
  }
  function seedYieldMult(){
    var m = 1;
    /* 結実の恵み used to multiply here too (×1.3, harvest
       only); since v3.6.3 its multiplier lives solely in the
       single frame below (seedGainBoosted) — see there. */
    if(state.tree.so_fruit) m *= 1.3;
    return m;
  }
  /* 結実の恵み's seed multiplier, consolidated (v3.6.3): the
     node used to carry TWO stacked frames — a harvest-only
     ×1.3 inside seedYieldMult above and, since v3.6.0, this
     frame's ×1.5 on harvest and return gains alike (a product
     of ≈1.95 on harvests). They are now ONE frame: while the
     node is owned, every seed gained by HARVEST or RETURN is
     multiplied by 2, floored, applied once to each path's
     finished base count — the garden fruit's harvest, a株's
     end-of-life return (1-3) and the birds' distant-grove
     return. Deliberately NOT applied to the birds' breeding
     output (a production job, not a harvest/return) nor to
     any consumption (crafting material, direct improvement).
     Without the node this is the identity, so unowned
     behaviour is exactly as before. */
  var SEED_GAIN_BOOST = 2;
  function seedGainBoosted(n){
    /* vine2 (beta.16): the seed family's thin-and-wide gain
       channel multiplies inside this same single frame, beside
       結実の恵み's x2 — still floored, still harvest / return
       gains only, still never on breeding output or consumption.
       With neither factor live this stays the identity. */
    var m = (state.tree && state.tree.fr_yield1) ? SEED_GAIN_BOOST : 1;
    m *= vine2ChanMult('seed', 'gain');
    if(m === 1) return n;
    return Math.floor(n * m);
  }
  function seedYieldBase(fb){ return 1 + soilSeedBonus() + fb; }
  function seedYield(){
    return seedGainBoosted(Math.max(1, Math.floor(seedYieldBase(pollSeedBonus()) * seedYieldMult())));
  }
  /* The garden fruit's dew: a normal harvest must never feel
     seeds-only, so the fruit also carries dew — 60 seconds'
     worth of the CURRENT per-second production, valued at the
     harvest moment like every other banked gain (never
     re-valued later). With no auto production at all, it
     falls back to 5 taps' worth of the current tap gain, so
     the fruit still pays something tangible. The dew itself
     is deterministic (no roll); the harvest's randomness is
     the seeds' typed draw and the gentle random passive grant
     beside it (see rollGardenFruitPassive) — and nothing
     specialized ever comes out of this harvest. */
  function fruitHarvestDew(){
    var ps = perSecond();
    if(bnCmp(ps, BN_ZERO) > 0) return bnMulNum(ps, 60);
    return bnMulNum(clickGain(), 5);
  }
  function harvestFruit(){
    if(!fruitReady()) return;
    var now = Date.now();
    /* 受粉→実り: pollinated flowers feed the harvest — every 400
       pollinated flowers become one extra seed, up to +2. The
       stock spent is the pre-multiplier bonus count. */
    var fb = pollSeedBonus();
    if(fb > 0) state.bee.pollinated -= fb * POLL_FLOWERS_PER_SEED;
    var mult = seedYieldMult();
    var gain = seedGainBoosted(Math.max(1, Math.floor(seedYieldBase(fb) * mult)));
    /* Every seed's TYPE is drawn on its own: half 全増加， the rest
       split evenly among the currently unlocked element types.
       The ripe fruit's decorative look never hints at the draw —
       the 5-minute fruit and the seeds inside it are unrelated. */
    var got = {};
    for(var i = 0; i < gain; i++){
      var t = rollSeedType();
      addSeedStock(t, 1);
      got[t] = (got[t] || 0) + 1;
    }
    var gotTxt = SEED_TYPES.filter(function(d){ return got[d.id]; }).map(function(d){ return d.name + ' ×' + got[d.id]; }).join('・');
    var dewGain = fruitHarvestDew();
    gainDew(dewGain);
    /* Extra supply: this randomly ripened fruit also carries a
       little harvest passive for a randomly drawn type (gentle
       x0.8-x1.2 around the unit price — see rollGardenFruitPassive).
       Normal passive only; specialized never appears here. */
    var rp = rollGardenFruitPassive();
    if(!state.passive || typeof state.passive !== 'object') state.passive = emptySeedStock();
    state.passive[rp.id] = passivePt(rp.id) + rp.gain;
    var rpDef = seedDef(rp.id);
    lastGardenSig = null;
    /* the next cycle's timer starts here, so it takes the
       bees' duration discount in force now (beeTimerDivisor) */
    state.fruit.nextAt = now + beeTimerDurationMs(fruitCycleMs());
    state.fruit.kind = null; /* the next ripening rolls a fresh kind */
    state.stats.fruits = (state.stats.fruits || 0) + 1;
    say('果実を収穫したわ。種が ' + gain + ' 個取れたの（' + gotTxt + '）。それに、実りのしずくも ' + fmt(dewGain) + ' 滴こぼれたわ。添え物の実りとして、' + rpDef.short + 'の収穫パッシブも +' + fmtPt(rp.gain) + 'pt 入ったわ（累計 ' + fmtPt(passivePt(rp.id)) + 'pt）。' + (fb > 0 ? '受粉した花の力が、実りを後押ししたわ。' : '') + 'ストックから種類を選んで、空いた区画に植えてちょうだい。');
    toast('果実を収穫 <b>種 +' + gain + '</b>（' + gotTxt + '）・<b>しずく +' + fmt(dewGain) + '</b>・<b>' + rpDef.short + 'パッシブ +' + fmtPt(rp.gain) + 'pt</b>');
    chime();
    /* the seeds just paid out may cover configured empty plots:
       plant them at once (silent — the panel note carries it) */
    autoPlantConfigured(now);
    renderFruit();
    refresh();
    saveGame(true);
  }
  /* ---- 株の実り終え: a finished株 gives its seeds back --------
     When a garden株 reaches the end of its life (its maturation
     timer runs out), it returns 1-3 seeds of its OWN type to the
     stock — a supply channel separate from the harvest. Thinning
     （間引き） returns nothing, and the birds' distant groves
     keep their own fixed return of 2 per grove. Expiry is
     settled centrally here so the online tick, planting,
     thinning and the load path (which covers株 that finished
     while the player was away) all share one rule. */
  var lastPlantReturnNote = '';
  var bootPlantReturn = null;
  var bootPassiveTickGain = null;
  var bootSpPassiveTickGain = null;
  /* Auto-replant （植え継ぎの掌握， the second tree's early node,
     beta.32): the player configures EACH plot in advance —
     state.replantCfg holds, per plot, a seed type (normal or
     specialized) and an on/off check, on the permanent side of
     the save where the ascension reset never reaches. It fires
     at two moments: when a garden株's life ends and frees its
     plot, that plot's designated seed is planted in its place
     (see expireGardenPlants below); and when the garden opens
     after an ascension, every still-empty configured plot is
     planted at once (see autoPlantConfigured) — a plot whose株
     survived the turn of the wheel is never planted into.
     Stock permitting only, both times. An expiry-replanted株's
     clock starts at the moment the old株 ended, so a long
     absence settles whole generations honestly (bounded: at
     most REPLANT_MAX_CHAIN generations per settle). */
  var REPLANT_MAX_CHAIN = 24;
  function replantCfgAt(i){
    if(!state.replantCfg || !Array.isArray(state.replantCfg)) return null;
    var e = state.replantCfg[i];
    return (e && typeof e === 'object') ? e : null;
  }
  function replantCfgHasOn(cfg){
    if(!Array.isArray(cfg)) return false;
    for(var i = 0; i < cfg.length; i++){
      var e = cfg[i];
      if(e && typeof e === 'object' && e.on && seedTypeKnown(e.t)) return true;
    }
    return false;
  }
  function replantAnyOn(){ return replantCfgHasOn(state.replantCfg); }
  function replantActive(){
    return !!(state.mtree && state.mtree.m_replant && replantAnyOn());
  }
  function makePlant(typeId, startAt){
    /* the bees' time-reduction discount is fixed at this
       timer's start: the maturation span and the first
       ripening span are divided by beeTimerDivisor() as of
       planting. The production span itself is NOT discounted
       — it is the株's lifespan, not a waiting timer. */
    var m = startAt + beeTimerDurationMs(maturationMs());
    /* tp: hourly time-supply ticks already paid — a fresh株
       (hand-planted or auto-replanted) always starts at 0 and
       never inherits the previous generation's count */
    return { t: typeId, m: m, u: m + productionDurationMs(), r: m + beeTimerDurationMs(fruitCycleMs()), f: 0, tp: 0 };
  }
  /* ---- 時間経過のパッシブ回収: hourly supply from producing株 --
     A株 in its production phase earns, once per hour of
     production, exactly one FIXED unit of passive pt for its
     type: PASSIVE_BASE_PT x the orchard multiplier at the
     moment of payment. No roll ever applies here — the time
     supply always pays this fixed base unit, exactly like the
     株 hand harvest; only the garden fruit's extra supply
     wavers, and only gently.
     Points banked earlier are never re-valued. It stacks ON TOP
     of hand harvesting — the fruit, its ripening and its hand
     harvest are all untouched. Tick k of a株 falls at
     m + k x 1 hour (k = 1, 2, ...); a tick is payable while
     m + k x 3600s <= min(now, u), so a tick landing exactly on
     the production end u IS paid (the株 produced that full
     hour). Maturation time never counts: before m no tick can
     be due. p.tp counts the ticks already paid, and only the
     difference (due - paid) is ever paid out, so the online
     loop, the boot settle and the offline settle may run in any
     order, any number of times, without double paying. If u is
     pulled earlier after some ticks were paid (maturation taps
     shift m/u/r together), due simply stops exceeding tp —
     nothing is ever clawed back. Online payment is silent: no
     toast, no line — only the garden panel's passive numbers
     move. While the offline process is OFF, the boot freezes
     every anchor (freezeOffline), so the ticks slide later
     together with m/u and nothing is supplied for the frozen
     span. */
  var PASSIVE_TICK_MS = 3600 * 1000;
  function passiveTicksDue(p, at){
    if(!p || p.m == null || !(p.m > 0)) return 0;
    var cap = Math.min(at, p.u);
    if(cap < p.m + PASSIVE_TICK_MS) return 0;
    return Math.floor((cap - p.m) / PASSIVE_TICK_MS);
  }
  /* By-type pt paid by settlePassiveTicks since the last drain.
     The boot path drains it into the offline report; the live
     loop drains and discards it (online supply is silent). The
     specialized pool keeps its own accumulator beside it. */
  var passiveTickAcc = null;
  var spPassiveTickAcc = null;
  function drainPassiveTickGain(){
    var g = passiveTickAcc;
    passiveTickAcc = null;
    return g;
  }
  function drainSpPassiveTickGain(){
    var g = spPassiveTickAcc;
    spPassiveTickAcc = null;
    return g;
  }
  function passiveTickTotal(g){
    if(!g) return 0;
    var s = 0;
    for(var k in g){ var v = Number(g[k]); if(isFinite(v) && v > 0) s += v; }
    return s;
  }
  function settlePassiveTicks(now){
    if(!state.fruit || !state.fruit.plants || !state.fruit.plants.length) return;
    var G = orchardG();
    state.fruit.plants.forEach(function(p){
      if(p.tp == null || !isFinite(Number(p.tp)) || Number(p.tp) < 0){
        /* a株 without a usable counter (a save from before the
           supply existed, reached without sanitize): start from
           the ticks already due — the past is never paid */
        p.tp = passiveTicksDue(p, now);
        return;
      }
      var due = passiveTicksDue(p, now);
      var paid = Math.floor(Number(p.tp)) || 0;
      if(due <= paid) return;
      p.tp = due;
      /* the unit price is shared: 基礎5pt × G × the variety
         sub-connection (1 + 0.25 × ln(1＋BL of that type)). A
         specialized株 pays the same unit price into its type's
         SPECIALIZED pool instead of the base pool. */
      var pt = (due - paid) * PASSIVE_BASE_PT * G * passiveSubMult(p.t) * vine2ChanMult('seed', 'passive');
      if(!(pt > 0)) return;
      if(p.sp){
        addSpPassive(p.t, pt);
        if(!spPassiveTickAcc) spPassiveTickAcc = {};
        spPassiveTickAcc[p.t] = (spPassiveTickAcc[p.t] || 0) + pt;
        return;
      }
      if(!state.passive || typeof state.passive !== 'object') state.passive = emptySeedStock();
      state.passive[p.t] = passivePt(p.t) + pt;
      if(!passiveTickAcc) passiveTickAcc = {};
      passiveTickAcc[p.t] = (passiveTickAcc[p.t] || 0) + pt;
    });
  }
  function expireGardenPlants(now){
    if(!state.fruit || !state.fruit.plants || !state.fruit.plants.length) return null;
    var total = null;
    for(var chain = 0; chain <= REPLANT_MAX_CHAIN; chain++){
      /* time-based passive supply settles BEFORE any株 of this
         generation is removed: every株 is first paid all its
         unpaid hourly ticks (capped at its own production end
         u), and only then do expiry, seed return and replanting
         proceed. A replanted株 starts at tp = 0 (see makePlant)
         and is settled on its own m/u by the next pass of this
         loop, exactly like the株 it replaced. */
      settlePassiveTicks(now);
      var alive = [], done = [];
      /* each finished株 keeps its index from BEFORE this split:
         the per-plot replant config is addressed by that index */
      state.fruit.plants.forEach(function(p, idx){ if(p.u > now) alive.push(p); else done.push({ p: p, idx: idx }); });
      if(!done.length) break;
      state.fruit.plants = alive;
      var byType = {}, seeds = 0, spReturned = 0;
      done.forEach(function(d){
        var p = d.p;
        if(p.sp){
          /* a specialized株 returns its own specialized seed —
             never base-type seeds */
          addSpStock(p.t, 1);
          spReturned++;
          return;
        }
        var n = seedGainBoosted(1 + Math.floor(Math.random() * 3));
        addSeedStock(p.t, n);
        byType[p.t] = (byType[p.t] || 0) + n;
        seeds += n;
      });
      if(!total) total = { plants: 0, seeds: 0, byType: {}, replanted: 0, replantedBy: {}, spReturned: 0 };
      total.plants += done.length;
      total.seeds += seeds;
      total.spReturned += spReturned;
      SEED_TYPE_IDS.forEach(function(id){ if(byType[id]) total.byType[id] = (total.byType[id] || 0) + byType[id]; });
      /* auto-replant: each freed plot is replanted with ITS OWN
         configured seed (replantCfgAt of the plot's pre-split
         index), stock permitting — a specialized setting draws
         on the specialized stock, a normal one on the normal
         stock; a plot whose config is off, unset or out of
         stock simply stays empty. A replanted株 whose own life
         already ended inside this same absence is expired by
         the next loop pass, exactly like the株 it replaced. */
      if(replantActive()){
        var planted = 0;
        done.forEach(function(d){
          var cfg = replantCfgAt(d.idx);
          if(!cfg || !cfg.on || !seedTypeKnown(cfg.t)) return;
          if(state.fruit.plants.length >= fruitSlots()) return;
          if(cfg.sp){ if(spStockCount(cfg.t) <= 0) return; }
          else if(seedStockCount(cfg.t) <= 0) return;
          if(cfg.sp) addSpStock(cfg.t, -1); else addSeedStock(cfg.t, -1);
          var pl = makePlant(cfg.t, d.p.u);
          if(cfg.sp) pl.sp = 1;
          state.fruit.plants.push(pl);
          var key = cfg.t + (cfg.sp ? ':s' : '');
          total.replantedBy[key] = (total.replantedBy[key] || 0) + 1;
          planted++;
        });
        total.replanted += planted;
        if(!planted) break;
      }else break;
    }
    /* record the emptying honestly: a garden whose last株 ended
       (or was replanted past) is a legitimate state, so the
       fruit backup follows it; a garden that still grows clears
       any older record */
    if(total){
      if(state.fruit.plants.length) state.fruit.clearedAt = 0;
      else state.fruit.clearedAt = now;
    }
    return total;
  }
  function plantReturnText(r){
    var parts = SEED_TYPES.filter(function(d){ return r.byType[d.id]; }).map(function(d){ return d.name + ' ×' + r.byType[d.id]; }).join('・');
    var txt = '実りを終えた株 ' + r.plants + ' 株から種が戻ってきたわ' + (parts ? '（' + parts + '）' : '');
    if(r.spReturned) txt += '・特化型の種が ' + r.spReturned + ' 個戻ってきたわ';
    return txt + (r.replanted ? '・空いた区画に ' + plantedByText(r.replantedBy) + '、自動で植え直したわ' : '');
  }
  function settleExpiredPlants(now, loud){
    var r = expireGardenPlants(now);
    if(!r) return null;
    lastPlantReturnNote = plantReturnText(r);
    lastGardenSig = null; /* the garden panel picks the note up at once */
    if(loud) toast('株が実りを終えた <b>種 +' + r.seeds + '</b> 戻ってきたわ');
    return r;
  }
  /* ---- 株の実り: ripening settle + hand harvest -----------------
     During the production phase each株 ripens on its own
     fruitCycleMs cadence. When a ripening moment passes, the株
     holds a fruit if it holds none; the timer is consumed either
     way, so cycles that pass while a fruit waits (or while the
     player is away) are simply lost — neglect is loss, online
     and offline alike, because the settle is pure timestamp
     arithmetic capped at the production end. Harvesting the
     fruit is by hand only (the main-screen fruit and the garden
     panel share harvestPlantFruit) — offline time ripens fruit
     but never harvests it. The passive POINTS have a second
     source, though: the hourly time-based supply pays producing
     株 online and offline alike (see settlePassiveTicks); the
     fruit itself is still never auto-harvested. */
  function settlePlantFruits(now){
    if(!state.fruit || !state.fruit.plants) return;
    /* each new ripening cycle starts as the previous one
       completes, so it takes the bees' duration discount in
       force at that start (see beeTimerDivisor) */
    var cycle = beeTimerDurationMs(fruitCycleMs());
    if(!(cycle > 0)) return;
    state.fruit.plants.forEach(function(p){
      if(p.m == null || p.u <= p.m) return;
      var cap = Math.min(now, p.u);
      var guard = 0;
      while(p.r <= cap && guard < 10000){
        if(!p.f) p.f = 1;
        p.r += cycle;
        guard++;
      }
      if(p.r <= now && p.u > now){
        /* the production phase is still running but the stored
           next-ripening fell behind the cap loop (long absence):
           skip the consumed cycles in one step */
        var skip = Math.floor((now - p.r) / cycle) + 1;
        p.r += skip * cycle;
      }
    });
  }
  function ripePlantCount(now){
    if(!state.fruit || !state.fruit.plants) return 0;
    var n = 0;
    state.fruit.plants.forEach(function(p){ if(p.f && p.u > now) n++; });
    return n;
  }
  function firstRipePlantIdx(now){
    if(!state.fruit || !state.fruit.plants) return -1;
    for(var i = 0; i < state.fruit.plants.length; i++){
      var p = state.fruit.plants[i];
      if(p.f && p.u > now) return i;
    }
    return -1;
  }
  /* Hand-harvest one株's ripe fruit: the fruit leaves the株
     (its ripening cadence is untouched — the next fruit still
     arrives on schedule) and its type banks passive points at
     the CURRENT orchard multiplier. Points banked earlier are
     never re-valued. This harvest is FIXED: base and
     specialized株 alike bank exactly the unit price
     (基礎5pt × G × the variety sub-connection), with no roll.
     The randomness lives on the garden fruit instead (see
     harvestFruit / rollGardenFruitPassive). */
  function harvestPlantFruit(idx){
    if(!state.fruit || !state.fruit.plants) return;
    var now = Date.now();
    settlePlantFruits(now);
    settleExpiredPlants(now, false);
    var p = state.fruit.plants[idx];
    if(!p || !p.f || p.u <= now) { renderFruit(); return; }
    p.f = 0;
    var gain = passiveHarvestGain(p.t);
    var subNote = passiveSubMult(p.t) > 1 ? ' × 品種改良の副接続 ' + passiveSubMult(p.t).toFixed(2) : '';
    if(p.sp){
      addSpPassive(p.t, gain);
    }else{
      if(!state.passive || typeof state.passive !== 'object') state.passive = emptySeedStock();
      state.passive[p.t] = passivePt(p.t) + gain;
    }
    state.stats.fruits = (state.stats.fruits || 0) + 1;
    var def = seedDef(p.t);
    lastGardenSig = null;
    if(p.sp){
      say(def.fruitName + '（特化型）を収穫したわ。特化パッシブに +' + fmtPt(gain) + 'pt。' + def.short + 'の特化パッシブは累計 ' + fmtPt(spPassivePt(p.t)) + 'pt・' + spPassiveEffectText(p.t) + ' よ。');
      toast(def.fruitName + '（特化型）を収穫 <b>特化パッシブ +' + fmtPt(gain) + 'pt</b>（累計 ' + fmtPt(spPassivePt(p.t)) + 'pt）');
    }else if(p.t === 'soil'){
      say(def.fruitName + 'を収穫したわ。' + def.short + 'の収穫パッシブに +' + fmtPt(gain) + 'pt。' + def.short + 'のパッシブは累計 ' + fmtPt(passivePt(p.t)) + 'pt・土壌の実効段数への追加 +' + soilPassiveExtraSteps().toFixed(2) + ' 段・時間側の倍率 ×' + fmtPassiveMult('soil') + ' よ。');
      toast(def.fruitName + 'を収穫 <b>' + def.short + 'パッシブ +' + fmtPt(gain) + 'pt</b>（累計 ' + fmtPt(passivePt(p.t)) + 'pt）');
    }else{
      say(def.fruitName + 'を収穫したわ。' + def.short + 'の収穫パッシブに +' + fmtPt(gain) + 'pt。' + def.short + 'のパッシブは累計 ' + fmtPt(passivePt(p.t)) + 'pt・倍率 ×' + fmtPassiveMult(p.t) + ' よ。');
      toast(def.fruitName + 'を収穫 <b>' + def.short + 'パッシブ +' + fmtPt(gain) + 'pt</b>（累計 ' + fmtPt(passivePt(p.t)) + 'pt）');
    }
    chime();
    renderFruit();
    refresh();
    saveGame(true);
  }
  /* Planting is a CHOICE now: one seed of the picked type leaves
     the stock and grows in a free plot. The株 first matures
     (maturationMs, from the soil depth right now), then produces
     for productionDurationMs. */
  function plantSeed(typeId){
    if(!state.fruit || !seedTypeKnown(typeId)) return;
    var now = Date.now();
    settleExpiredPlants(now, false);
    if(!state.fruit.plants) state.fruit.plants = [];
    if(seedStockCount(typeId) <= 0) return;
    if(state.fruit.plants.length >= fruitSlots()) return;
    addSeedStock(typeId, -1);
    state.fruit.plants.push(makePlant(typeId, now));
    state.fruit.clearedAt = 0;
    var def = seedDef(typeId);
    say(def.name + 'を植えたわ。まずは成熟の時間——' + fmtTime(beeTimerDurationMs(maturationMs()) / 1000) + 'ほど静かに育って、それから' + def.target + 'を押し上げながら実り始めるわ。');
    toast(def.name + 'を植えた <b>区画 ' + state.fruit.plants.length + ' / ' + fruitSlots() + '</b>（成熟まで ' + fmtTime(beeTimerDurationMs(maturationMs()) / 1000) + '・全体の寿命 ' + fmtTime((beeTimerDurationMs(maturationMs()) + productionDurationMs()) / 1000) + '）');
    chime();
    renderFruit();
    refresh();
    saveGame(true);
  }
  function spSeedName(typeId){ return '特化型の' + seedDef(typeId).name; }
  /* Planting a specialized （特化型） seed: same plot, same
     lifecycle clocks as a base seed (it goes through makePlant),
     but the plant carries the sp flag. It is tallied apart from
     base株 (spSeedCountOf) and lifts its channel through the
     specialized bonus in seedMult — 全増加's specialized株 feed
     the production exponent instead — its fruit and its hourly
     ticks bank into the SPECIALIZED passive pool, and at the
     end of its life it returns its own specialized seed instead
     of base seeds. */
  function plantSpecialSeed(typeId){
    if(!state.fruit || !seedTypeKnown(typeId)) return;
    var now = Date.now();
    settleExpiredPlants(now, false);
    if(!state.fruit.plants) state.fruit.plants = [];
    if(spStockCount(typeId) <= 0) return;
    if(state.fruit.plants.length >= fruitSlots()) return;
    addSpStock(typeId, -1);
    var pl = makePlant(typeId, now);
    pl.sp = 1;
    state.fruit.plants.push(pl);
    state.fruit.clearedAt = 0;
    var def = seedDef(typeId);
    say(spSeedName(typeId) + 'を植えたわ。鳥たちが遠方で仕上げてきた種よ——まずは成熟の時間、静かに育つのを見守りましょ。');
    toast(spSeedName(typeId) + 'を植えた <b>区画 ' + state.fruit.plants.length + ' / ' + fruitSlots() + '</b>（成熟まで ' + fmtTime(beeTimerDurationMs(maturationMs()) / 1000) + '・全体の寿命 ' + fmtTime((beeTimerDurationMs(maturationMs()) + productionDurationMs()) / 1000) + '）');
    chime();
    renderFruit();
    refresh();
    saveGame(true);
  }
  /* 前回の構成で植える (beta.30): the 植え継ぎ achievement's
     one-shot restore. Replays the layout remembered at the last
     ascension (state.fruit.lastLayout) through the same core as
     plantSeed / plantSpecialSeed — settle expired株 once, then
     per entry: stock check, plot check, stock -1, makePlant,
     clearedAt = 0 — but quietly: entries the stock or the free
     plots cannot cover are skipped, so only what is possible
     gets planted, and the batch reports ONCE at the end (no
     per-株 say / toast / chime). This is a manual restore and a
     different feature from the automatic 植え継ぎの掌握 replant
     (state.replantCfg), which keeps its own per-plot settings
     and fires on its own two timings: when a株's life ends, and
     when the garden opens after an ascension. */
  function plantLastLayout(){
    if(!state.fruit || !gardenReplantUnlocked()) return;
    var layout = state.fruit.lastLayout || [];
    if(!layout.length) return;
    var now = Date.now();
    settleExpiredPlants(now, false);
    if(!state.fruit.plants) state.fruit.plants = [];
    var planted = 0, skipped = 0;
    layout.forEach(function(e){
      if(!e || !seedTypeKnown(e.t)){ skipped++; return; }
      if(e.sp){
        if(spStockCount(e.t) <= 0){ skipped++; return; }
        if(state.fruit.plants.length >= fruitSlots()){ skipped++; return; }
        addSpStock(e.t, -1);
        var pl = makePlant(e.t, now);
        pl.sp = 1;
        state.fruit.plants.push(pl);
      }else{
        if(seedStockCount(e.t) <= 0){ skipped++; return; }
        if(state.fruit.plants.length >= fruitSlots()){ skipped++; return; }
        addSeedStock(e.t, -1);
        state.fruit.plants.push(makePlant(e.t, now));
      }
      planted++;
    });
    if(planted > 0){
      state.fruit.clearedAt = 0;
      say('前回の構成を思い出して、' + planted + ' 株を植え直したわ。' + (skipped > 0 ? '在庫や区画の都合で、' + skipped + ' 株は植えられなかったわ。' : '覚えていた構成は、全部植えられたわ。'));
      toast('前回の構成で植えた <b>' + planted + ' 株</b>' + (skipped > 0 ? '（' + skipped + ' 株は植えられなかった）' : ''));
      chime();
    }else{
      say('前回の構成で植え直そうとしたけれど、今は種の在庫も空き区画も足りないみたい。');
      toast('前回の構成では <b>1株も植えられなかった</b>（在庫・区画不足）');
    }
    renderFruit();
    refresh();
    saveGame(true);
  }
  /* ---- per-type tallies as text: '種ID' keys are the normal
     seed, '種ID:s' the specialized one (特化型の○○の種） ---- */
  function plantedByText(by){
    if(!by) return '';
    var parts = [];
    SEED_TYPES.forEach(function(def){
      if(by[def.id]) parts.push(def.name + ' ×' + by[def.id]);
      if(by[def.id + ':s']) parts.push(spSeedName(def.id) + ' ×' + by[def.id + ':s']);
    });
    return parts.join('・');
  }
  function missedText(missed){
    if(!missed) return '';
    var parts = [];
    SEED_TYPES.forEach(function(def){
      if(missed[def.id]) parts.push(def.name);
      if(missed[def.id + ':s']) parts.push(spSeedName(def.id));
    });
    return parts.join('・');
  }
  /* ---- 転輪後の自動植え付け (beta.32): the second firing of
     the per-plot auto-replant config. When the garden stands
     open (state.fruit.started) with configured plots still
     empty, each empty plot whose config is on receives its
     designated seed from stock — called when the garden opens
     after an ascension (doAscend), after a garden-fruit harvest
     pays seeds out (harvestFruit), and silently beside the
     expiry settles (the per-second loop, the boot settle),
     where it only ever updates the panel note below. Plot i is
     occupied exactly while i < the plantings' length: a plot
     whose株 survived the turn of the wheel (beta.31) is
     therefore NEVER planted into. Returns null when nothing
     was attempted; otherwise { plantedBy, planted, missed },
     both tallies keyed '種ID' / '種ID:s', missed holding the
     configured plots the stock could not cover. */
  var lastAutoPlantNote = '';
  function autoPlantConfigured(now){
    if(!(state.mtree && state.mtree.m_replant)) return null;
    if(!fruitUnlocked()) return null;
    if(!state.fruit || !state.fruit.started) return null;
    if(!replantAnyOn()) return null;
    if(!state.fruit.plants) state.fruit.plants = [];
    var occupied = state.fruit.plants.length;
    var plantedBy = {}, planted = 0, missed = {};
    var slots = fruitSlots();
    for(var i = 0; i < slots; i++){
      if(i < occupied) continue; /* a株 stands here — never double-plant */
      var cfg = replantCfgAt(i);
      if(!cfg || !cfg.on || !seedTypeKnown(cfg.t)) continue;
      var key = cfg.t + (cfg.sp ? ':s' : '');
      if(cfg.sp){ if(spStockCount(cfg.t) <= 0){ missed[key] = (missed[key] || 0) + 1; continue; } }
      else if(seedStockCount(cfg.t) <= 0){ missed[key] = (missed[key] || 0) + 1; continue; }
      if(cfg.sp) addSpStock(cfg.t, -1); else addSeedStock(cfg.t, -1);
      var pl = makePlant(cfg.t, now);
      if(cfg.sp) pl.sp = 1;
      state.fruit.plants.push(pl);
      plantedBy[key] = (plantedBy[key] || 0) + 1;
      planted++;
    }
    if(!planted && !Object.keys(missed).length) return null;
    if(planted > 0){
      state.fruit.clearedAt = 0;
      /* the panel note moves only when something was actually
         planted; a missed-only pass leaves the last note be */
      lastAutoPlantNote = '自動植え直し：' + plantedByText(plantedBy) + ' を植えたわ' +
        (Object.keys(missed).length ? '（' + missedText(missed) + 'は在庫がなくて植えられなかった）' : '');
    }
    return { plantedBy: plantedBy, planted: planted, missed: missed };
  }
  /* 間引き: pull a growing株 up at will, freeing its plot. The
     seed is NOT returned — thinning is the release valve next to
     the ascension reset, for re-composing the garden by hand. */
  function thinPlant(idx){
    if(!state.fruit || !state.fruit.plants) return;
    var now = Date.now();
    settleExpiredPlants(now, false);
    var alive = state.fruit.plants.slice();
    if(idx < 0 || idx >= alive.length) return;
    var removed = alive[idx];
    state.fruit.plants = alive.filter(function(p, i){ return i !== idx; });
    if(!state.fruit.plants.length) state.fruit.clearedAt = Date.now();
    var def = seedDef(removed.t);
    say(def.fruitName + 'の株を間引いたわ。区画が空いたから、別の種を植えられるわよ。');
    toast(def.name + 'の株を間引いた（種は戻らないわ）');
    renderFruit();
    refresh();
    saveGame(true);
  }
  function renderFruit(force){
    var box = $('fruitBox');
    if(box) box.style.display = fruitUnlocked() ? '' : 'none';
    if(!fruitUnlocked()){ var orb0 = $('fruitOrb'); if(orb0) orb0.style.display = 'none'; var gm0 = $('gardenManage'); if(gm0) gm0.innerHTML = ''; return; }
    var status = $('fruitStatus'), hBtn = $('fruitHarvest'), pBtn = $('fruitPlant');
    if(!status) return;
    if(state.fruit && !state.fruit.nextAt) state.fruit.nextAt = Date.now() + beeTimerDurationMs(fruitCycleMs());
    var now = Date.now();
    var plants = activePlants(now);
    var stock = seedStockTotal();
    var tp = totalPlants(now), gv = activeGroves(now);
    var ripeN = ripePlantCount(now);
    var info = '区画 ' + plants + ' / ' + fruitSlots() + (gv > 0 ? '＋遠方の株 ' + gv : '') + (ripeN > 0 ? '・収穫待ちの実 ' + ripeN + ' 個' : '') + '・種の在庫 ' + stock + ' 個・果樹園倍率 ×' + orchardG().toFixed(2) + (beeUnlocked() ? '・受粉した花 ' + fmt(Math.floor(state.bee.pollinated || 0)) + ' 輪' : '');
    if(fruitReady()){
      var fbR = pollSeedBonus();
      var sbR = soilSeedBonus();
      var mR = seedYieldMult();
      var bd = '基礎 1' + (sbR > 0 ? '＋土の実り ' + sbR : '') + (fbR > 0 ? '＋受粉 ' + fbR : '') + (mR > 1 ? '・恵み ×' + mR.toFixed(2) : '');
      status.textContent = '✿ 果実が実ったわ！ 収穫で種 +' + seedYield() + '（' + bd + '）・しずく +' + fmt(fruitHarvestDew()) + '。' + info;
      if(hBtn){ hBtn.style.display = ''; hBtn.textContent = '収穫する（種 +' + seedYield() + '・しずく +' + fmt(fruitHarvestDew()) + '）'; }
    }else{
      var remain = Math.max(0, Math.ceil(((state.fruit ? state.fruit.nextAt : now) - now) / 1000));
      status.textContent = '✿ 次の果実まで あと ' + Math.floor(remain / 60) + ':' + String(remain % 60).padStart(2, '0') + '（タップで短縮）・' + info;
      if(hBtn) hBtn.style.display = 'none';
    }
    /* the old one-button planting is gone: types are picked in the
       stock list below (renderGarden) */
    if(pBtn) pBtn.style.display = 'none';
    renderFruitOrb();
    renderGarden(force);
  }
  /* The garden management block inside the 果実園 pane: per-type
     stock with plant buttons, the plot grid (each plot shows the
     fruit unique to its seed, its remaining time and a 間引き
     button), and the birds' distant groves. Rebuilt only when its
     signature changes — remaining times are bucketed to minutes
     so the once-a-second renderFruit does not churn the DOM. */
  var lastGardenSig = null;
  /* which plot's auto-replant seed picker is expanded in the
     garden panel (-1 = none); part of renderGarden's signature */
  var replantEditIdx = -1;
  /* ---- vacant-plot seed-pick modal: tapping a vacant plot opens
     #plantModal (markup beside the other modals), listing every
     visible type that still has stock, with its count. Picking one
     closes the modal and plants through the very same plantSeed()
     as the stock list's 植える buttons (plots are fungible, so the
     seed fills a free plot). The list is rebuilt on every open, so
     it always reflects the current stock; when nothing is in stock
     the modal shows the empty note instead. Cancel is the close
     button or a tap on the dimmed wrap outside the modal. ---- */
  function openPlantModal(){
    var list = $('plantModalList');
    if(!list) return;
    list.innerHTML = '';
    var anyStock = false;
    SEED_TYPES.forEach(function(def){
      if(!seedTypeVisible(def)) return;
      var n = seedStockCount(def.id);
      if(n <= 0) return;
      anyStock = true;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'plant-opt';
      b.setAttribute('aria-label', def.name + 'を空き区画に植える');
      var sic = document.createElement('span'); sic.setAttribute('aria-hidden', 'true'); sic.innerHTML = def.svg;
      var stx = document.createElement('span'); stx.textContent = def.name;
      var cnt = document.createElement('span'); cnt.className = 'po-count'; cnt.textContent = '× ' + n;
      b.appendChild(sic); b.appendChild(stx); b.appendChild(cnt);
      b.addEventListener('click', function(){ closePlantModal(); plantSeed(def.id); });
      list.appendChild(b);
    });
    /* specialized seeds are plantable from the same pick list */
    SEED_TYPES.forEach(function(def){
      if(!seedTypeVisible(def)) return;
      var n = spStockCount(def.id);
      if(n <= 0) return;
      anyStock = true;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'plant-opt';
      b.setAttribute('aria-label', spSeedName(def.id) + 'を空き区画に植える');
      var sic = document.createElement('span'); sic.setAttribute('aria-hidden', 'true'); sic.innerHTML = spSvgOf(def);
      var stx = document.createElement('span'); stx.textContent = spSeedName(def.id);
      var cnt = document.createElement('span'); cnt.className = 'po-count'; cnt.textContent = '× ' + n;
      b.appendChild(sic); b.appendChild(stx); b.appendChild(cnt);
      b.addEventListener('click', function(){ closePlantModal(); plantSpecialSeed(def.id); });
      list.appendChild(b);
    });
    $('plantModalEmpty').hidden = anyStock;
    list.style.display = anyStock ? '' : 'none';
    $('plantModal').classList.add('open');
  }
  function closePlantModal(){
    var m = $('plantModal');
    if(m) m.classList.remove('open');
  }
  var plantModalEl = $('plantModal');
  if(plantModalEl){
    $('plantModalClose').addEventListener('click', closePlantModal);
    plantModalEl.addEventListener('click', function(ev){ if(ev.target === plantModalEl) closePlantModal(); });
  }
  function renderGarden(force){
    var box = $('gardenManage');
    if(!box || !fruitUnlocked()) return;
    if(!force && !paneOpen('fruit')) return;
    var now = Date.now();
    var alive = (state.fruit.plants || []).filter(function(p){ return p.u > now; });
    var groves = (state.bird && state.bird.groves ? state.bird.groves : []).filter(function(g){ return g.u > now; });
    var sig = seedStockTotal() + '|' + SEED_TYPE_IDS.map(function(id){ return seedStockCount(id); }).join(',') + '|' +
      alive.map(function(p){ return p.t + (p.sp ? 's' : '') + ':' + Math.floor(p.m / 60000) + ':' + Math.floor(p.u / 60000) + ':' + Math.floor(p.r / 60000) + ':' + (p.f ? 1 : 0); }).join(',') + '|' +
      groves.map(function(g){ return g.t + Math.floor(g.u / 60000); }).join(',') + '|' + fruitSlots() + '|' + orchardG() + '|' + plantMult() + '|' + lastPlantReturnNote + '|' +
      SEED_TYPE_IDS.map(function(id){ return Math.floor(passivePt(id) * 10); }).join(',') + '|' +
      SEED_TYPE_IDS.map(function(id){ return Math.floor(spPassivePt(id) * 10); }).join(',') + '|' +
      (state.replantCfg || []).map(function(e){ return e ? (e.t || '-') + (e.sp ? 's' : '') + (e.on ? '1' : '0') : '.'; }).join(',') + '|' + replantEditIdx + '|' + lastAutoPlantNote + '|' + (state.mtree && state.mtree.m_replant ? 'R' : '') + '|' +
      (birdUnlocked() ? 'B' : '') + (vineUnlocked() ? 'V' : '') + '|' +
      SEED_TYPE_IDS.map(function(id){ return spStockCount(id); }).join(',') + '|' +
      SEED_TYPE_IDS.map(function(id){ return varietyLevel(id); }).join(',') + '|' +
      (state.fruit.lastLayout || []).map(function(e){ return e.t + (e.sp ? 's' : ''); }).join(',') + '|' + (gardenReplantUnlocked() ? 'U' : '');
    if(sig === lastGardenSig && box.children.length) return;
    lastGardenSig = sig;
    box.innerHTML = '';
    var full = alive.length >= fruitSlots();
    var G = orchardG();
    var gLine = document.createElement('div');
    gLine.className = 'grove-line';
    gLine.textContent = '果樹園倍率：×' + G.toFixed(2) + '——植えた種すべての効果（ボーナス部分）にかかる倍率で、収穫パッシブの獲得量（1個につき基礎 ' + PASSIVE_BASE_PT + 'pt × 果樹園倍率）にも乗るわ。' + (G >= 3 ? '最終段まで育ったわ。' : '根の力ツリーで、土壌の枝から伸びる果樹園倍率の枝を育てると上がっていくの。');
    box.appendChild(gLine);
    if(lastPlantReturnNote){
      var prn = document.createElement('div');
      prn.className = 'grove-line';
      prn.textContent = lastPlantReturnNote;
      box.appendChild(prn);
    }
    if(lastAutoPlantNote){
      var apn = document.createElement('div');
      apn.className = 'grove-line';
      apn.textContent = lastAutoPlantNote;
      box.appendChild(apn);
    }
    /* ---- harvest passives: per-type lifetime pt + current factor */
    var ph = document.createElement('h3');
    ph.textContent = '収穫パッシブ（種類別・生涯累計）';
    box.appendChild(ph);
    var pIntro = document.createElement('div');
    pIntro.className = 'grove-line';
    pIntro.textContent = '株の実を手で収穫するたび、その種類に ' + PASSIVE_BASE_PT + 'pt × 果樹園倍率 × 品種改良の副接続 が固定で積み上がるわ。それとは別に、園の果実の収穫では追加供給として、ランダムに選ばれた種類の通常パッシブが基準の0.8〜1.2倍の穏やかな範囲で付くわ（特化型の種や特化パッシブはここからは出ないわ）。自然転輪でも消えず、後から果樹園倍率が上がっても積んだ分はそのまま。効きは別枠の乗算で、その種類に関わる要素全部にかかるの。倍率は種類ごとの係数 k で 10^(k×pt)——全増加 k＝0.0025／精霊 k＝0.0020／つる k＝0.0030／花・蜂・鳥・蔦 k＝0.0008。土だけは形が違って、力の側は追加段数 2.0×log10(1＋pt/50)、時間の側は 10^(0.0001×pt) で効くわ。生産中の株は、1時間ごとに基準どおり固定で収穫1回分（' + PASSIVE_BASE_PT + 'pt × 果樹園倍率）のパッシブを自動で得るわ。手で収穫した分とは別に積み上がるの。';
    box.appendChild(pIntro);
    var pBox = document.createElement('div');
    pBox.className = 'seed-stock';
    SEED_TYPES.forEach(function(def){
      if(!seedTypeVisible(def)) return;
      var pt = passivePt(def.id);
      var row = document.createElement('div');
      row.className = 'seed-row' + (pt <= 0 ? ' empty' : '');
      var ic = document.createElement('span'); ic.className = 'sic'; ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = def.svg;
      var body = document.createElement('div'); body.className = 'sbody';
      var nm = document.createElement('div'); nm.className = 'sname';
      nm.textContent = def.short + 'のパッシブ';
      var cnt = document.createElement('span'); cnt.className = 'scount'; cnt.textContent = fmtPt(pt) + ' pt';
      nm.appendChild(cnt);
      var ds = document.createElement('div'); ds.className = 'sdesc';
      if(def.id === 'soil'){
        ds.textContent = '土壌の実効段数への追加 +' + soilPassiveExtraSteps().toFixed(2) + ' 段（2.0×log10(1＋pt/50)・実効段数＝通常段数＋この追加で、生産・成熟・収穫の種ボーナスに効くわ）・時間側の倍率 ×' + fmtPassiveMult('soil') + '（10^(0.0001×pt)・成長速度は乗算／成熟時間は除算）';
      }else{
        ds.textContent = def.target + 'まわり全部への倍率 ×' + fmtPassiveMult(def.id) + '（10^(' + passiveK(def.id).toFixed(4) + '×pt)）';
      }
      body.appendChild(nm); body.appendChild(ds);
      row.appendChild(ic); row.appendChild(body);
      pBox.appendChild(row);
    });
    box.appendChild(pBox);
    /* ---- specialized passives: the bird-phase pool beside the
       base one, same lifetime rules, per-type unique effects
       shown at their CURRENT effective values ---- */
    var spH = null, spIntro = null, spBox = null;
    if(typeof birdUnlocked === 'function' && birdUnlocked()){
      spH = document.createElement('h3');
      spH.textContent = '特化パッシブ（種類別・生涯累計）';
      box.appendChild(spH);
      spIntro = document.createElement('div');
      spIntro.className = 'grove-line';
      spIntro.textContent = '特化型の株の実を収穫すると、その種類の特化パッシブに ' + PASSIVE_BASE_PT + 'pt × 果樹園倍率 × 品種改良の副接続 が積み上がるわ（生産中の特化株も1時間ごとに同じ単価を供給）。基本パッシブとは別枠で、効きは種類ごとに固有——全増加は生産指数への Δe、つるはタップ系、精霊はオフライン生産だけ、花は開花の供給側、蜂は採蜜、土は成熟時間、鳥は増殖の間隔、蔦は自前蓄積の速度に効くの。';
      box.appendChild(spIntro);
      spBox = document.createElement('div');
      spBox.className = 'seed-stock';
      SEED_TYPES.forEach(function(def){
        if(!seedTypeVisible(def)) return;
        var pt = spPassivePt(def.id);
        var row = document.createElement('div');
        row.className = 'seed-row' + (pt <= 0 ? ' empty' : '');
        var ic = document.createElement('span'); ic.className = 'sic'; ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = spSvgOf(def);
        var body = document.createElement('div'); body.className = 'sbody';
        var nm = document.createElement('div'); nm.className = 'sname';
        nm.textContent = def.short + 'の特化パッシブ';
        var cnt = document.createElement('span'); cnt.className = 'scount'; cnt.textContent = fmtPt(pt) + ' pt';
        nm.appendChild(cnt);
        var ds = document.createElement('div'); ds.className = 'sdesc';
        ds.textContent = spPassiveEffectText(def.id);
        body.appendChild(nm); body.appendChild(ds);
        row.appendChild(ic); row.appendChild(body);
        spBox.appendChild(row);
      });
      box.appendChild(spBox);
    }
    /* ---- auto-replant per-plot config （植え継ぎの掌握, beta.32):
       one row per plot — an on/off check, the plot's current
       designation, and a 変更 button that expands the seed
       picker inside the row. Every change saves at once and
       re-renders, the same manners as the old single pick. ---- */
    var rh = null, rIntro = null, rList = null;
    if(state.mtree && state.mtree.m_replant){
      rh = document.createElement('h3');
      rh.textContent = '自動植え直し（植え継ぎの掌握）';
      box.appendChild(rh);
      rIntro = document.createElement('div');
      rIntro.className = 'grove-line';
      rIntro.textContent = '区画ごとに、自動で植える種を決めておけるわ。チェックを入れた区画には、転輪後に園が開いたときと、株が寿命を終えて空いたときに、指定した種を在庫から自動で植えるの（在庫がある間だけ）。転輪で株が残った区画には、植え足さないわ。';
      box.appendChild(rIntro);
      rList = document.createElement('div');
      rList.className = 'seed-stock';
      for(var pi = 0; pi < fruitSlots(); pi++){
        (function(i){
          var cfg = replantCfgAt(i);
          var row = document.createElement('div');
          row.className = 'seed-row';
          var chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.checked = !!(cfg && cfg.on);
          chk.style.cssText = 'flex:0 0 auto;width:17px;height:17px;accent-color:var(--emerald);cursor:pointer;';
          chk.setAttribute('aria-label', '区画 ' + (i + 1) + ' の自動植え直しを有効にする');
          chk.addEventListener('change', function(){
            if(!Array.isArray(state.replantCfg)) state.replantCfg = defaultReplantCfg();
            var cur = replantCfgAt(i);
            if(cur) cur.on = chk.checked;
            else state.replantCfg[i] = { t: null, sp: 0, on: chk.checked };
            lastGardenSig = null;
            renderFruit();
            saveGame(true);
          });
          var rBody = document.createElement('div');
          rBody.className = 'sbody';
          var rNm = document.createElement('div');
          rNm.className = 'sname';
          rNm.textContent = '区画 ' + (i + 1);
          var rDs = document.createElement('div');
          rDs.className = 'sdesc';
          rDs.textContent = (cfg && seedTypeKnown(cfg.t)) ? seedDef(cfg.t).name + (cfg.sp ? '（特化型）' : '') : '指定なし';
          rBody.appendChild(rNm); rBody.appendChild(rDs);
          var chBtn = document.createElement('button');
          chBtn.type = 'button';
          chBtn.textContent = '変更';
          chBtn.setAttribute('aria-label', '区画 ' + (i + 1) + ' に自動で植える種を変更する');
          chBtn.addEventListener('click', function(){
            replantEditIdx = (replantEditIdx === i) ? -1 : i;
            lastGardenSig = null;
            renderFruit();
          });
          row.appendChild(chk); row.appendChild(rBody); row.appendChild(chBtn);
          rList.appendChild(row);
          if(replantEditIdx === i){
            var mkPick = function(label, val, sp){
              var b = document.createElement('button');
              b.type = 'button';
              b.textContent = label;
              var cur2 = replantCfgAt(i);
              if(val === null){ if(!(cur2 && seedTypeKnown(cur2.t))) b.className = 'active'; }
              else if(cur2 && cur2.t === val && (cur2.sp ? 1 : 0) === sp) b.className = 'active';
              b.addEventListener('click', function(){
                if(!Array.isArray(state.replantCfg)) state.replantCfg = defaultReplantCfg();
                if(val === null){
                  state.replantCfg[i] = null;
                }else{
                  var prev = replantCfgAt(i);
                  state.replantCfg[i] = { t: val, sp: sp, on: prev ? !!prev.on : true };
                }
                replantEditIdx = -1;
                lastGardenSig = null;
                renderFruit();
                saveGame(true);
              });
              return b;
            };
            var pickRow = document.createElement('div');
            pickRow.className = 'subtabs';
            pickRow.style.marginBottom = '0';
            pickRow.appendChild(mkPick('指定なし', null, 0));
            SEED_TYPES.forEach(function(def){
              if(!seedTypeVisible(def)) return;
              pickRow.appendChild(mkPick(def.name, def.id, 0));
            });
            rList.appendChild(pickRow);
            if(birdUnlocked()){
              var pickSpRow = document.createElement('div');
              pickSpRow.className = 'subtabs';
              pickSpRow.style.marginBottom = '0';
              SEED_TYPES.forEach(function(def){
                if(!seedTypeVisible(def)) return;
                pickSpRow.appendChild(mkPick('特化型の' + def.name, def.id, 1));
              });
              rList.appendChild(pickSpRow);
            }
          }
        })(pi);
      }
      box.appendChild(rList);
    }
    /* ---- 前回の構成で植える (beta.30, 植え継ぎ achievement):
       shown ONLY once gardenReplantUnlocked(). Deliberately a
       separate block from the automatic replant above: that one
       re-plants a designated type whenever a株's life ends; this
       one restores, by hand and in one press, the layout the
       garden had when the wheel last turned (state.fruit.
       lastLayout), as far as the current stock and free plots
       allow. The line breaks the remembered layout down per type
       (specialized株 marked as such) and the button carries the
       count that can actually be planted right now; when nothing
       can be planted it is disabled. */
    var llH = null, llLine = null, llRow = null;
    if(gardenReplantUnlocked()){
      var layout = state.fruit.lastLayout || [];
      llH = document.createElement('h3');
      llH.textContent = '前回の構成で植える（植え継ぎ）';
      box.appendChild(llH);
      llLine = document.createElement('div');
      llLine.className = 'grove-line';
      var byKey = {}, keyOrder = [];
      layout.forEach(function(e){
        if(!e || !seedTypeKnown(e.t)) return;
        var k = e.t + (e.sp ? ':s' : '');
        if(!byKey[k]){ byKey[k] = { t: e.t, sp: e.sp ? 1 : 0, n: 0 }; keyOrder.push(k); }
        byKey[k].n++;
      });
      var freePlots = fruitSlots() - alive.length;
      var simStock = {}, simSp = {}, plantable = 0;
      SEED_TYPE_IDS.forEach(function(id){ simStock[id] = seedStockCount(id); simSp[id] = spStockCount(id); });
      layout.forEach(function(e){
        if(!e || !seedTypeKnown(e.t)) return;
        if(freePlots <= 0) return;
        if(e.sp){ if(simSp[e.t] <= 0) return; simSp[e.t]--; }
        else{ if(simStock[e.t] <= 0) return; simStock[e.t]--; }
        freePlots--; plantable++;
      });
      if(!layout.length){
        llLine.textContent = 'まだ覚えている構成はないわ。転輪のときに植わっていた株の構成を、森が覚えていてくれるの。';
      }else{
        var llParts = keyOrder.map(function(k){
          var g = byKey[k];
          return seedDef(g.t).name + (g.sp ? '（特化型）' : '') + ' ×' + g.n;
        }).join('・');
        llLine.textContent = '前回の構成：' + llParts + '——転輪のときに覚えた植え付けよ。種の在庫の範囲で、一括で植え直せるわ（寿命を終えた株を自動で植え直す「自動植え直し」とは別の、手で押す植え継ぎよ）。';
      }
      box.appendChild(llLine);
      llRow = document.createElement('div');
      llRow.className = 'subtabs';
      llRow.style.marginBottom = '0';
      var llBtn = document.createElement('button');
      llBtn.type = 'button';
      llBtn.textContent = '前回の構成で植える（' + plantable + ' 株）';
      llBtn.disabled = plantable <= 0;
      llBtn.setAttribute('aria-label', '前回の構成で植える');
      llBtn.addEventListener('click', function(){ plantLastLayout(); });
      llRow.appendChild(llBtn);
      box.appendChild(llRow);
    }
    var h1 = document.createElement('h3');
    h1.textContent = '種のストック（種類を選んで植える）';
    box.appendChild(h1);
    var stockBox = document.createElement('div');
    stockBox.className = 'seed-stock';
    SEED_TYPES.forEach(function(def){
      if(!seedTypeVisible(def)) return;
      var n = seedStockCount(def.id);
      var row = document.createElement('div');
      row.className = 'seed-row' + (n <= 0 ? ' empty' : '');
      var ic = document.createElement('span'); ic.className = 'sic'; ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = def.svg;
      var body = document.createElement('div'); body.className = 'sbody';
      var nm = document.createElement('div'); nm.className = 'sname';
      nm.textContent = def.name;
      var cnt = document.createElement('span'); cnt.className = 'scount'; cnt.textContent = '× ' + n;
      nm.appendChild(cnt);
      var ds = document.createElement('div'); ds.className = 'sdesc';
      if(def.id === 'all'){
        /* 全増加の種だけは固定の基本値ではなく現在の実効値を出す:
           1株あたりの増分 = (株ブースト plantMult − 1) × 果樹園倍率 G。
           表示専用で、倍率そのものは seedMult('all') の従来式のまま。 */
        var pmNow = plantMult();
        var perPct = Math.round((pmNow - 1) * G * 1000) / 10;
        ds.textContent = '全生産が 1株ごとに +' + perPct + '%（株ブースト×' + (Math.round(pmNow * 100) / 100) + '・果樹園倍率×' + (Math.round(G * 100) / 100) + '）';
      }else{
        ds.textContent = def.desc + (G > 1 ? '（果樹園倍率 ×' + G + ' がボーナスにかかっているわ）' : '');
      }
      body.appendChild(nm); body.appendChild(ds);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = full ? '区画が満杯' : '植える';
      btn.disabled = n <= 0 || full;
      btn.setAttribute('aria-label', def.name + 'を空き区画に植える');
      btn.addEventListener('click', function(){ plantSeed(def.id); });
      row.appendChild(ic); row.appendChild(body); row.appendChild(btn);
      stockBox.appendChild(row);
    });
    /* specialized （特化型） seed stock: one row per type, planted
       through plantSpecialSeed into the same plots */
    SEED_TYPES.forEach(function(def){
      if(!seedTypeVisible(def)) return;
      var n = spStockCount(def.id);
      if(n <= 0) return;
      var row = document.createElement('div');
      row.className = 'seed-row' + (n <= 0 ? ' empty' : '');
      var ic = document.createElement('span'); ic.className = 'sic'; ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = spSvgOf(def);
      var body = document.createElement('div'); body.className = 'sbody';
      var nm = document.createElement('div'); nm.className = 'sname';
      nm.textContent = spSeedName(def.id);
      var cnt = document.createElement('span'); cnt.className = 'scount'; cnt.textContent = '× ' + n;
      nm.appendChild(cnt);
      var ds = document.createElement('div'); ds.className = 'sdesc';
      ds.textContent = def.id === 'all'
        ? '鳥たちが仕上げてきた特化型。植えると生産指数の源泉になるわ（Δe ＝ 0.0018×ln(1＋品種Lv) × 株数/(株数＋2)・今の植株分 +' + spDeltaEPlants().toFixed(4) + '）。実りを終えると特化型の種が戻ってくるわ。'
        : '鳥たちが仕上げてきた特化型。植えると ' + def.target + ' へ特化ボーナス +' + spBonusOf(def.id).toFixed(2) + '／株（ルーツの品種Lvで伸びる）で効くわ。実りを終えると特化型の種が戻ってくるわ。';
      body.appendChild(nm); body.appendChild(ds);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = full ? '区画が満杯' : '植える';
      btn.disabled = n <= 0 || full;
      btn.setAttribute('aria-label', spSeedName(def.id) + 'を空き区画に植える');
      btn.addEventListener('click', function(){ plantSpecialSeed(def.id); });
      row.appendChild(ic); row.appendChild(body); row.appendChild(btn);
      stockBox.appendChild(row);
    });
    box.appendChild(stockBox);
    var h2 = document.createElement('h3');
    h2.textContent = '区画（' + alive.length + ' / ' + fruitSlots() + '）';
    box.appendChild(h2);
    var grid = document.createElement('div');
    grid.className = 'plot-grid';
    alive.forEach(function(p, idx){
      var def = seedDef(p.t);
      var cell = document.createElement('div');
      cell.className = 'plot-cell';
      var pic = document.createElement('span'); pic.setAttribute('aria-hidden', 'true'); pic.innerHTML = p.sp ? spSvgOf(def) : def.svg;
      var nm = document.createElement('div'); nm.className = 'pname'; nm.textContent = def.fruitName + (p.sp ? '（特化）' : '');
      var inf = document.createElement('div'); inf.className = 'pinfo';
      if(p.sp){
        if(now < p.m){
          inf.textContent = '成熟中（まだ生産しない）・成熟まで あと ' + fmtTime(Math.max(0, (p.m - now) / 1000)) + '（タップで短縮）・全体の残り あと ' + fmtTime(Math.max(0, (p.u - now) / 1000));
        }else if(p.f){
          inf.textContent = '収穫待ち・特化型の株（' + (p.t === 'all' ? '生産指数の源泉 Δe +' + spDeltaEPlants().toFixed(4) : def.target + 'への特化ボーナス +' + spBonusOf(p.t).toFixed(2) + '／株') + '）・生産の残り あと ' + fmtTime(Math.max(0, (p.u - now) / 1000));
        }else{
          inf.textContent = '生産中・特化型の株（' + (p.t === 'all' ? '生産指数の源泉 Δe +' + spDeltaEPlants().toFixed(4) : def.target + 'への特化ボーナス +' + spBonusOf(p.t).toFixed(2) + '／株') + '）・次の実りまで あと ' + fmtTime(Math.max(0, (p.r - now) / 1000)) + '・生産の残り あと ' + fmtTime(Math.max(0, (p.u - now) / 1000));
        }
      }else if(now < p.m){
        inf.textContent = '成熟中（まだ生産しない）・成熟まで あと ' + fmtTime(Math.max(0, (p.m - now) / 1000)) + '（タップで短縮）・全体の残り あと ' + fmtTime(Math.max(0, (p.u - now) / 1000));
      }else if(p.f){
        inf.textContent = '収穫待ち・' + def.target + ' ×' + seedMult(p.t).toFixed(2) + '（この種類の合計）・生産の残り あと ' + fmtTime(Math.max(0, (p.u - now) / 1000));
      }else{
        inf.textContent = '生産中・' + def.target + ' ×' + seedMult(p.t).toFixed(2) + '（この種類の合計）・次の実りまで あと ' + fmtTime(Math.max(0, (p.r - now) / 1000)) + '・生産の残り あと ' + fmtTime(Math.max(0, (p.u - now) / 1000));
      }
      cell.appendChild(pic); cell.appendChild(nm); cell.appendChild(inf);
      if(p.f && now >= p.m){
        var hv = document.createElement('button');
        hv.type = 'button'; hv.className = 'harv'; hv.textContent = '収穫する（' + def.short + (p.sp ? '特化' : '') + ' +' + fmtPt(passiveHarvestGain(p.t)) + 'pt）';
        hv.setAttribute('aria-label', def.fruitName + 'を収穫する');
        hv.addEventListener('click', function(){ harvestPlantFruit(idx); });
        cell.appendChild(hv);
      }
      var th = document.createElement('button');
      th.type = 'button'; th.className = 'thin'; th.textContent = '間引く';
      th.setAttribute('aria-label', def.fruitName + 'の株を間引く');
      th.addEventListener('click', function(){ thinPlant(idx); });
      cell.appendChild(th);
      grid.appendChild(cell);
    });
    for(var e = alive.length; e < fruitSlots(); e++){
      var vac = document.createElement('div');
      vac.className = 'plot-cell vacant pickable';
      vac.setAttribute('role', 'button');
      vac.setAttribute('tabindex', '0');
      vac.setAttribute('aria-label', '空き区画：タップで植える種を選ぶ');
      var vacT = document.createElement('div'); vacT.textContent = '空き区画';
      var vacH = document.createElement('div'); vacH.className = 'pick-hint'; vacH.textContent = 'タップで種を選んで植える';
      vac.appendChild(vacT); vac.appendChild(vacH);
      vac.addEventListener('click', openPlantModal);
      vac.addEventListener('keydown', function(ev){ if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); openPlantModal(); } });
      grid.appendChild(vac);
    }
    box.appendChild(grid);
    if(groves.length){
      var gl = document.createElement('div');
      gl.className = 'grove-line';
      var byType = {};
      groves.forEach(function(g){ byType[g.t] = (byType[g.t] || 0) + 1; });
      var parts = SEED_TYPES.filter(function(d){ return byType[d.id]; }).map(function(d){ return d.fruitName + ' ×' + byType[d.id]; }).join('・');
      gl.textContent = '遠方の株（鳥が運んだ種）：' + parts + '——成熟すると、運んだ種と同じ種類が ' + seedGainBoosted(groveReturnCount()) + ' 個ずつ戻ってくるわ。';
      box.appendChild(gl);
    }
    /* ---- section order in the pane: ① the field (plot heading,
       grid, distant groves) at the very top, ② the seed stock,
       ③ the other controls (auto-replant), and ④ the harvest
       passives — reference-only information — at the very bottom,
       with the 果樹園倍率 note just above them. Opening the garden
       now lands straight on the field and its harvest buttons
       instead of the passive list pushing every operation down.
       The blocks above are still built in their historical order;
       re-appending each root here relocates it into this final
       order (appendChild moves a node already in the tree). The
       displayed content and the update behaviour are unchanged. */
    box.appendChild(h2); box.appendChild(grid);
    if(groves.length) box.appendChild(gl);
    if(lastPlantReturnNote) box.appendChild(prn);
    if(lastAutoPlantNote) box.appendChild(apn);
    box.appendChild(h1); box.appendChild(stockBox);
    if(state.mtree && state.mtree.m_replant){ box.appendChild(rh); box.appendChild(rIntro); box.appendChild(rList); }
    if(llH){ box.appendChild(llH); box.appendChild(llLine); box.appendChild(llRow); }
    box.appendChild(gLine);
    box.appendChild(ph); box.appendChild(pIntro); box.appendChild(pBox);
    if(spH){ box.appendChild(spH); box.appendChild(spIntro); box.appendChild(spBox); }
  }
  var fruitBtn = $('fruitHarvest');
  if(fruitBtn) fruitBtn.addEventListener('click', harvestFruit);
  /* Main-screen harvest: the ripe fruit hangs in the frame (see
     renderFruitOrb); tapping it is the same harvestFruit() as the
     panel button. pointerdown is stopped so the tap does not also
     count as a clicker tap on the frame, mirroring the event orbs. */
  var fruitOrbBtn = $('fruitOrb');
  if(fruitOrbBtn){
    fruitOrbBtn.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
    fruitOrbBtn.addEventListener('click', function(){
      /* the orb serves株 fruit first (harvest passive), then the
         garden's seed fruit — the same priority renderFruitOrb
         draws by */
      var ri = firstRipePlantIdx(Date.now());
      if(ri >= 0) harvestPlantFruit(ri);
      else harvestFruit();
    });
  }
  /* (the old fruitPlant button is retired — planting picks a type
     in the stock list rendered by renderGarden) */

