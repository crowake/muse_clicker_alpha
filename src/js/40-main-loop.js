"use strict";
  /* ================= main loop ================= */
  var lastTick = Date.now();
  var lastSecondAt = 0;
  setInterval(function(){
    var now = Date.now();
    /* beta.69: while the forced-ascension presentation is on
       screen, game time is stopped — the tick keeps only its dt
       anchor fresh and does nothing else: no production, no
       playSeconds, no passive settlement, no timers, no renders.
       The stopped span is handed to the absolute-time anchors
       when the presentation closes (capShiftAnchors in
       17-ceiling.js), so it never comes back as a dt jump, and
       the autosave (its own interval, below) keeps savedAt
       fresh through the freeze, so it never becomes an offline
       absence either. */
    if(capFrozen){ lastTick = now; return; }
    var gapStart = lastTick;
    var dt = (now - lastTick) / 1000;
    lastTick = now;
    /* alpha.166: a stall of RESUME_SETTLE_MIN_S (60s — the
       offline system's own minimum absence, see
       settleResumeGap in 36-offline.js) or more is not a
       tick at all: the span since the previous tick is
       handed to the offline settlement and this tick returns,
       exactly as the frozen tick above does, so the clamped
       grant below never pays for time inside a settled span.
       The frozen span never reaches this line — the
       capFrozen return refreshes lastTick every tick, so no
       gap accumulates while the presentation stands. The
       cost probe's dry run is synchronous and swaps state
       wholesale; the guard keeps this hook out of its span
       regardless. */
    if(dt >= RESUME_SETTLE_MIN_S && !COST_DRYRUN){ settleResumeGap(gapStart); return; }
    if(dt > 5) dt = 5; /* short stall (tab asleep, a long frame): a flat 5s, as before — long gaps are settled above, or on reload */
    /* alpha.185: both play clocks below wait for the first
       dew-making tap (playClockStarted, 06-state.js) — time
       spent sitting in front of an untouched save is not
       play time. Read once per tick, before either addition:
       the tap that starts the clocks lands between ticks, so
       the first counted tick is the one after it. */
    var clockOn = playClockStarted(state.stats);
    /* alpha.102: the real-time play clock takes the tick's dt
       HERE — after the asleep clamp, before the time-acceleration
       scaling below — so it counts wall-clock seconds at the
       keyboard even while the forest clock runs fast.
       playSeconds (added after the scaling) stays the game-time
       clock the 'time' achievement reads, unchanged. The frozen
       ticks above returned already, so the ceiling
       presentation's stopped span lands in neither clock. */
    if(clockOn) state.stats.realPlaySeconds = (state.stats.realPlaySeconds || 0) + dt;
    /* alpha.110: the ceiling re-arm clock (state.run.capArmT,
       accumulated in the ceiling block below) reads this same
       pre-scaling dt. The CD is a safety valve, so it must run
       on real time: fed the scaled dt, the cheat's acceleration
       would burn the 300s arm in 300/speed real seconds and
       the valve would stop meaning anything. */
    var dtReal = dt;
    /* β時間加速: while BetaCheat's speed is above ×1, the whole
       forest clock runs at that rate — the dt below is scaled
       for every dt-driven system, and every absolute-time
       anchor is pulled closer by the extra span before any
       system reads it this tick (see betaAdvanceAnchors), so
       production, soil digging, crop timers, jobs, buffs and
       the event schedule all flow at the same multiplier.
       At ×1 this branch never runs and behaviour is unchanged. */
    if(__betaTimeSpeed > 1 && dt > 0){
      betaAdvanceAnchors(dt * (__betaTimeSpeed - 1) * 1000);
      dt *= __betaTimeSpeed;
    }
    if(clockOn) state.stats.playSeconds += dt;
    var dps = perSecond();
    if(bnCmp(dps, BN_ZERO) > 0){
      gainDew(bnMulNum(dps, dt));
      if(Math.random() < dt * Math.min(3, state.lv.spirit)) growStep();
    }
    /* ---- bees: natural growth, deterministic work on bloomed
       flowers, and the auto-click job ---- */
    if(beeUnlocked()){ beeGrow(dt); beeWork(dt); beeAutoTap(dt); checkSwarm(); }
    /* alpha.217: no per-tick queen watch remains — the birth
       is judged with the reach achievements (checkAchievements,
       13-achievements.js), prompted at the record's own update
       point in gainDew. The periodic checkAchievements sweep
       below stays as a backstop. */
    /* ---- soil (time itself), birds (gather / chirp / carry),
       vines (the web spreads over the other layers) ---- */
    soilSync();
    humusSync();
    if(birdUnlocked()){ birdGrow(dt); birdWork(dt); bphaseWork(now); }
    if(vineUnlocked()) vineGrow(dt);
    vine2Tick(dt);
    /* alpha.231: 原初プロトタイプ（α限定 extras）の tick。
       extras の無いラインでは typeof ガードで素通りする。 */
    if(typeof primalProtoTick === 'function') primalProtoTick(dt);
    tickBloomGroves(dt); /* alpha.186: the bloom-grove count walk runs on game time (12-classic-layer.js) */
    evtOrchardTick(dt); /* alpha.160: 実りを急ぐ露's orchard pull (20-fruit-seeds.js) */
    /* ---- progress zones, the ceiling ---- */
    if(!state.limitBroken && !capInProgress){
      var z = zoneFor(bnLog10(state.run.dew));
      if(z > runZone){
        runZone = z;
        /* alpha.245: while a post-cap dialogue scene stands,
           the scene holds the bubble, so the zone-entry lines
           are held off — on a strong save the fresh run climbs
           back through the zones within seconds of the cap,
           and these would otherwise stomp the silence before
           the player's first action. The zone advance itself
           is unaffected; only the spoken line is skipped, and
           the entry lines resume with the next run that climbs
           without a scene standing.
           alpha.249 (Ake's ruling, option B of the first-time
           audit): the zone-entry lines speak in the register
           of noticing something for the first time, so they
           belong to the 0th era only — once the first forced
           ascension has happened (caps >= 1), Muse knows this
           feeling, and the band's voice is the cap era pool's
           alone. The gate is capEra() itself: this block only
           runs while the limit is unbroken, where era 0 is
           exactly caps === 0. As with the scene hold, the zone
           advance is unaffected; only the spoken line is
           skipped. After the limit break this whole block no
           longer runs, exactly as before. */
        if(!capDlgActive() && capEra() === 0){
          if(z === 1) sayPriority(pickLine(growthLines));
          else if(z === 2) sayPriority(pickLine(deepLines));
          else if(z === 3) sayPriority(pickLine(uneaseLines));
        }
        /* Zone 4 (e250+) has no entry line of its own since
           alpha.234 removed the critical staging; the faint-unease
           flag lines stay with zone 3, exactly as before. */
      }
      clampRunAtCeiling();
      /* alpha.99/100: accumulate the run's ceiling re-arm time
         and gate the cap on the CURRENT need — zero while the
         entry is still out of cumulative reach, CAP_REARM_S
         once it stands buyable (see capRearmNeed in
         17-ceiling.js). This block only runs while no cap
         presentation stands, and frozen ticks returned above,
         so the counter measures live play time only.
         alpha.110: the accumulation adds dtReal (the
         pre-scaling dt captured at the top of the tick), not
         the forest-clock dt — real time, per the safety-valve
         ruling above. */
      if(state.run) state.run.capArmT = Math.min(CAP_REARM_S, (Number(state.run.capArmT) || 0) + dtReal);
      if(state.stats && state.stats.primalBought && bnCmp(state.run.dew, CAP_BN) >= 0 && (state.run.capArmT || 0) >= capRearmNeed()) doCap();
    }
    /* alpha.246: the ceiling-approach darkening (17-ceiling.js)
       rides the seat the old critical frame staging used before
       alpha.234 — a per-tick presentation update just after the
       ceiling block. It runs unconditionally (not only inside
       the block above) so it also clears itself the moment the
       limit breaks or a cap presentation takes the screen; the
       function is a pure read of state and touches the DOM only
       when its quantized step changes. Frozen ticks returned at
       the top, so the cap scene's own dark is never disturbed. */
    updateCeilingDark();
    /* ---- ambient lines when the forest has been quiet ---- */
    if(now - lastSayAt > 22000 && Math.random() < 0.3){
      /* alpha.245: a standing post-cap dialogue scene holds
         the bubble (the silence, then its opening lines), so
         ambient lines stay out until the scene completes.
         After the first cap, the cap era's pool is the
         everyday ambient voice — the post-mastery pool
         included, which has the old controlLines folded into
         it. Before the first cap (era 0) the zone pools below
         are unchanged. Zone-ENTRY priority lines above stay
         progress triggers, with one exception: while a scene
         stands they are held off (see the ceiling block).
         alpha.248: the draw reads capEraPool() itself, so
         the discovered stage (gift bought, caps still 0)
         speaks its own pool here too, through the same seat
         as the eras; era 0 without discovery still falls
         through to the zone pools, unchanged. */
      if(capDlgActive()){ /* the scene holds the bubble */ }
      else if(capEraPool()) say(pickLine(capEraPool()));
      else if(runZone === 2) say(pickLine(deepLines));
      else if(runZone === 1) say(pickLine(growthLines));
    }
    /* ---- hidden tap-speed egg: settle / convergence bookkeeping ---- */
    eggTick(now);
    /* ---- random events: schedule, pity timer, orb expiry ---- */
    if(pendingOrb && now > orbExpiresAt){ removeOrb(); scheduleNextEvent(now); }
    if(!pendingOrb && !capInProgress && eventEligible()){
      if(now >= nextEventAt || now - lastEventSpawnAt >= EVENT_PITY_MS) spawnEvent();
    }
    /* ---- once-a-second renders ---- */
    if(now - lastSecondAt >= 1000){
      lastSecondAt = now;
      renderBuffBar();
      settlePlantFruits(now);
      settleExpiredPlants(now, true);
      autoPlantConfigured(now); /* silent: configured empty plots refill beside the expiry settle */
      drainPassiveTickGain(); /* online time supply is silent: the panel numbers are its only trace */
      drainSpPassiveTickGain();
      renderFruit();
    }
    /* beta.73: land the vine frame's queued visuals in one
       batch (see flushVineVisuals in 12-classic-layer.js) */
    flushVineVisuals();
    refresh();
    if(Math.floor(state.stats.playSeconds) % 30 === 0) checkAchievements();
  }, 250);
  /* beta.73: the autosave runs on a shifted phase — first run
     5.125s after boot, then every 10s — so its stringify lands
     between tick boundaries instead of stacking onto the same
     timer phase as the tick grid's one-second block (fruit
     settles + renders) and the ~30s achievement check. While a
     save failure stands, attempts also honour the 60s backoff
     (saveBackoffUntil in 07-save-load.js) instead of paying a
     full stringify + verify parse every 10 seconds for a save
     that cannot land. Manual saves, beforeunload and
     visibilitychange saves are gated by neither mechanism:
     they call saveGame directly, exactly as before. */
  setTimeout(function(){
    saveGame(true);
    setInterval(function(){
      if(Date.now() < saveBackoffUntil) return;
      saveGame(true);
    }, 10000);
  }, 5125);
  window.addEventListener('beforeunload', function(){ saveGame(true); });
  document.addEventListener('visibilitychange', function(){ if(document.hidden) saveGame(true); });
  /* alpha.165: the frame's paint has no such anchor — while the
     tab sat backgrounded, the browser may have discarded the
     portrait's decoded bitmap and/or the canvases' backing
     stores, and the incremental painters never redraw what they
     already painted (see portraitRecover in 10-presentation.js
     and recoverVineCanvas in 12-classic-layer.js). On return,
     check and restore. The checks are detection-gated, so an
     intact frame costs one readback and an img decode() probe.
     pageshow covers the bfcache restore, where visibility may
     never have toggled. */
  document.addEventListener('visibilitychange', function(){
    if(!document.hidden && typeof recoverFrameVisuals === 'function') recoverFrameVisuals();
  });
  window.addEventListener('pageshow', function(){
    if(typeof recoverFrameVisuals === 'function') recoverFrameVisuals();
  });
  /* if another screen writes a newer save while this one is open,
     this screen is stale from that moment: flag it at once, so
     its next autosave is already stopped (saveGame double-checks
     before every write regardless).
     alpha.104 (multitab probe): the judgement reads the save
     that is stored NOW (peekStoredSave), not the event payload.
     Events arrive in write order but are handled after the
     fact: when two screens land a write back to back, the
     surviving screen also receives the overwritten write's
     event, and judging that historical payload by the same-
     revision clause would flag the survivor too — the probe
     measured both screens latching stale with nobody left
     saving. What storage holds now is the only ordering that
     matters: if it is this screen's own write, the foreign
     write was already superseded; if it is not, this screen
     is the stale one. */
  window.addEventListener('storage', function(ev){
    if(saveStale || !ev || ev.key !== SAVE_KEY || !ev.newValue) return;
    var stored = peekStoredSave();
    if(stored && saveGuardTripped(stored.rev, stored.savedAt)){ saveStale = true; noteSaveStale(); }
  });
