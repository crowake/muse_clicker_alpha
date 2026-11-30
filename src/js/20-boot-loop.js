  /* ================= init ================= */
  publishDefsSnapshot();
  BetaCheat.wire();
  var loadedSave = loadGame();
  if(loadedSave) state = loadedSave;
  migrateTree();
  if(!state.settings.playerName) state.settings.playerName = 'あなた';
  if(state.settings.bulkMode !== 'max' && [1,10,100].indexOf(Number(state.settings.bulkMode)) < 0) state.settings.bulkMode = 1;
  else if(state.settings.bulkMode !== 'max') state.settings.bulkMode = Number(state.settings.bulkMode);
  if(state.settings.breedPay !== 'sp' && state.settings.breedPay !== 'mix') state.settings.breedPay = 'base';
  if([0,1,2,3,4].indexOf(Number(state.settings.toastLines)) < 0) state.settings.toastLines = 0;
  else state.settings.toastLines = Number(state.settings.toastLines);
  if(['bottom','top','center'].indexOf(state.settings.toastPos) < 0) state.settings.toastPos = 'bottom';
  if([1500,3400,6000,10000].indexOf(Number(state.settings.toastMs)) < 0) state.settings.toastMs = 3400;
  else state.settings.toastMs = Number(state.settings.toastMs);
  applyToastPos();
  buildShop();
  buildBee();
  buildLayers();
  if(loadedSave) seedNewsSeen();
  applyPlayerName();
  renderSettings();
  renderAchievements();
  renderStageList();
  /* restore stage silently based on run flowers */
  (function(){
    var idx = 0;
    for(var i = 0; i < stages.length; i++){ if(state.run.flowers >= stages[i].at) idx = i; }
    lastStageIdx = idx;
    stageNameEl.textContent = stages[idx].name;
  })();
  refresh();
  /* fruit & events: initialise timers for new and returning forests.
     The garden is re-sanitized here as a final guarantee: whatever
     path the state arrived by, plants are { t, u } records and the
     stock is the per-type map before anything reads them. */
  state.fruit = sanitizeFruit(state.fruit);
  /* Offline process OFF: freeze the absence instead of settling
     it (see freezeOffline). The anchors shift before the boot
     settles below read them, and applyOffline is skipped
     entirely — the frozen state is saved in its place, which
     advances savedAt so the frozen span stays frozen forever. */
  var offlineFrozen = !!(loadedSave && state.settings && state.settings.offlineEnabled === false);
  if(offlineFrozen) freezeOffline(loadedSave);
  if(!state.fruit.nextAt) state.fruit.nextAt = Date.now() + beeTimerDurationMs(fruitCycleMs());
  /* Offline garden settle: ripening is settled first (fruits
     that ripened during the absence are held, one per株, and the
     cycles past them are consumed — but nothing is harvested,
     so no harvest passive is earned offline), then株 that
     reached the end of their life while the player was away
     return their seeds here, before anything else reads the
     garden; applyOffline folds the tally into its report. */
  settlePlantFruits(Date.now());
  bootPlantReturn = settleExpiredPlants(Date.now(), false);
  /* configured empty plots refill silently beside the boot
     settle too (the panel note is the only trace) */
  autoPlantConfigured(Date.now());
  /* the absence's time-based passive supply was paid inside
     that settle (before any株 was removed); keep the by-type
     tally for the offline report */
  bootPassiveTickGain = drainPassiveTickGain();
  bootSpPassiveTickGain = drainSpPassiveTickGain();
  runZone = zoneFor(bnLog10(state.run.dew));
  scheduleNextEvent(Date.now());
  renderFruit();
  renderBuffBar();
  if(offlineFrozen) saveGame(true);
  else applyOffline(loadedSave);
  /* the ceiling hold also normalises whatever the load / import /
     offline settle left above the old ceiling */
  clampRunAtCeiling();
  /* plants that reached the end of their life during the absence
     were settled silently above (the offline report carries the
     tally when one is owed) — say it out loud too, so an emptied
     畝 is never a silent surprise on load */
  if(bootPlantReturn && bootPlantReturn.plants > 0){
    toast('留守の間に株が実りを終えてた <b>' + bootPlantReturn.plants + ' 株</b>（種 +' + bootPlantReturn.seeds + ' 戻ってきたわ）');
  }
  if(loadedSave) say('おかえりなさい。森は' + playerName() + 'の帰りを待ってたわ。');
  checkAchievements();
  /* initialisation (incl. the offline simulation above) is done:
     sounds from here on are live play, so the boot mute lifts.
     Pre-gesture sounds are still dropped by the unlock gate in
     tone() until the player's first tap. */
  sfxBootMute = false;

  /* ================= main loop ================= */
  var lastTick = Date.now();
  var lastCritLineAt = 0, lastSecondAt = 0;
  setInterval(function(){
    var now = Date.now();
    var dt = (now - lastTick) / 1000;
    lastTick = now;
    if(dt > 5) dt = 5; /* tab was asleep: offline handler covers long gaps on reload */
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
    state.stats.playSeconds += dt;
    var dps = perSecond();
    if(bnCmp(dps, BN_ZERO) > 0){
      gainDew(bnMulNum(dps, dt));
      if(Math.random() < dt * Math.min(3, state.lv.spirit)) growStep();
    }
    /* ---- bees: natural growth, deterministic work on bloomed
       flowers, and the auto-click job ---- */
    if(beeUnlocked()){ beeGrow(dt); beeWork(dt); beeAutoTap(dt); checkSwarm(); }
    /* ---- soil (time itself), birds (gather / chirp / carry),
       vines (the web spreads over the other layers) ---- */
    soilSync();
    if(birdUnlocked()){ birdGrow(dt); birdWork(dt); bphaseWork(now); }
    if(vineUnlocked()) vineGrow(dt);
    vine2Tick(dt);
    /* ---- progress zones, critical runaway, the ceiling ---- */
    if(!state.limitBroken && !capInProgress){
      var z = zoneFor(bnLog10(state.run.dew));
      if(z > runZone){
        runZone = z;
        if(z === 1) sayPriority(pickLine(growthLines));
        else if(z === 2) sayPriority(pickLine(deepLines));
        else if(z === 3) sayPriority(pickLine(uneaseLines));
        /* Zone 4 is only a critical entry once the primal gift has
           been bought: before that, crossing e250 says nothing —
           critLine() would otherwise speak an early critical line
           even with critStage() at 0. The faint-unease flag lines
           stay with zone 3, exactly as before. */
        else if(z === 4){ if(critActive()) sayPriority(critLine()); }
      }
      if(critActive()){
        critCharge += dt * (0.30 + critCharge * 0.10);
        critT += dt; /* the zone's single clock: drives the warning演出 only */
        if(now - lastCritLineAt > 3500){ lastCritLineAt = now; say(critLine()); }
      }
      clampRunAtCeiling();
      if(state.stats && state.stats.primalBought && bnCmp(state.run.dew, CAP_BN) >= 0) doCap();
    }
    var cst = critStage();
    frame.classList.toggle('crit-warm', cst === 1);
    frame.classList.toggle('crit-hot', cst === 2);
    frame.classList.toggle('critical', cst === 3);
    document.body.classList.toggle('crit-warm-mode', cst === 1);
    document.body.classList.toggle('crit-hot-mode', cst === 2);
    document.body.classList.toggle('critical-mode', cst === 3);
    /* ---- ambient lines when the forest has been quiet ---- */
    if(!critActive() && now - lastSayAt > 22000 && Math.random() < 0.3){
      if(state.limitBroken) say(pickLine(controlLines));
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
    refresh();
    if(Math.floor(state.stats.playSeconds) % 30 === 0) checkAchievements();
  }, 250);
  setInterval(function(){ saveGame(true); }, 10000);
  window.addEventListener('beforeunload', function(){ saveGame(true); });
  document.addEventListener('visibilitychange', function(){ if(document.hidden) saveGame(true); });
  /* if another screen writes a newer save while this one is open,
     this screen is stale from that moment: flag it at once, so
     its next autosave is already stopped (saveGame double-checks
     before every write regardless) */
  window.addEventListener('storage', function(ev){
    if(saveStale || !ev || ev.key !== SAVE_KEY || !ev.newValue) return;
    try{
      var d = JSON.parse(ev.newValue);
      if(!d || typeof d !== 'object') return;
      var r = (typeof d.rev === 'number' && isFinite(d.rev)) ? d.rev : -1;
      var at = (typeof d.savedAt === 'number' && isFinite(d.savedAt)) ? d.savedAt : 0;
      if(r > saveRev || at > saveStamp){ saveStale = true; noteSaveStale(); }
    }catch(e){}
  });
})();
