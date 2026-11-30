"use strict";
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

