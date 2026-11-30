"use strict";
  var state = defaultState();

  /* ---- save integrity guard ------------------------------------
     Every save carries a revision number (state.rev, +1 per write)
     and its write time (state.savedAt). This page remembers the
     revision it loaded and last wrote; before writing, saveGame
     peeks at the stored save, and if the stored one is NEWER than
     anything this page has seen — a second screen (an old build
     left open across an update, a duplicate tab, a preview beside
     the real page) saved after this page loaded — then THIS page
     is the stale one: it stops saving altogether and says so,
     instead of silently rolling the newer forest back with its
     own whole-state autosave (the reported bug: freshly planted
     株 vanished on reload while the seed stock looked untouched
     in the stale screen). The savedAt half of the check also
     catches writers too old to carry a revision number. A
     deliberate restore (import / hard reset) re-baselines the
     guard, so it never blocks the player from intentionally
     replacing the save. */
  var saveRev = 0;      /* revision this page loaded / last wrote */
  var saveStamp = 0;    /* savedAt of that same write */
  var saveStale = false;
  var saveFailTold = false;
  function peekStoredSave(){
    try{
      var raw = localStorage.getItem(SAVE_KEY);
      if(!raw) return null;
      var d = JSON.parse(raw);
      if(!d || typeof d !== 'object') return null;
      return { rev: (typeof d.rev === 'number' && isFinite(d.rev)) ? d.rev : -1, savedAt: (typeof d.savedAt === 'number' && isFinite(d.savedAt)) ? d.savedAt : 0 };
    }catch(e){ return null; }
  }
  function noteSaveStale(){
    setSaveMsg('別の画面で新しい保存が進んでいたから、この画面からの保存は止めたわ。最新の森で遊ぶなら、この画面を再読み込みしてね。');
    toast('<b>保存を止めたわ</b> 別の画面の方が新しい森みたい。この画面は古い状態だから、再読み込みして最新で遊んでね。');
    say('{PlayerName}、別の画面で森が新しく育ってるみたい。この画面は古い状態だから、保存は止めておいたわ。再読み込みすると最新の森に戻れるわ。');
  }
  function noteSaveFailed(){
    setSaveMsg('保存に失敗しちゃった……書き出しテキストで控えておいてね。');
    if(!saveFailTold){
      saveFailTold = true;
      toast('<b>保存に失敗したわ</b> 端末に書き込めなかったみたい。設定の書き出しテキストで控えを取っておいてね。');
    }
  }
  function saveGame(silent){
    /* Cost-measurement probe instances and offline dry runs never
       write: the probe is a throwaway copy of the forest, and the
       dry run settles a clone (see the cost API). */
    if(PROBE_MODE || COST_DRYRUN) return;
    if(saveStale){
      if(!silent) setSaveMsg('この画面は古い状態だから、保存は止めたままよ。最新の森で遊ぶなら再読み込みしてね。');
      return;
    }
    var stored = peekStoredSave();
    if(stored && (stored.rev > saveRev || stored.savedAt > saveStamp)){
      saveStale = true;
      noteSaveStale();
      return;
    }
    try{
      state.rev = saveRev + 1;
      state.savedAt = Date.now();
      if(state.bee) syncBeeAlloc();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      /* read-back verification: what is stored must be the save
         just written — a silent short write must never pass for
         a successful save */
      var back = peekStoredSave();
      if(!back || back.rev !== state.rev || back.savedAt !== state.savedAt) throw new Error('verify');
      saveRev = state.rev;
      saveStamp = state.savedAt;
      saveFailTold = false;
      /* the bee garden's dedicated backup copy, kept in step with
         every save so loadGame can reconcile a lost garden */
      try{
        localStorage.setItem(BEE_SAVE_KEY, JSON.stringify({ bee: state.bee, beeCfg: state.beeCfg, beesBlessing: !!(state.once && state.once.bees), savedAt: state.savedAt }));
      }catch(e2){}
      /* the fruit garden's dedicated backup copy, same pattern:
         the garden itself, the lifetime harvest passives and the
         per-plot auto-replant config, reconciled in loadGame. One guard on
         top: a save whose plantings are empty must not wipe the
         backup's plantings when nothing in this page ever
         emptied the field — that is exactly how the reported
         update-reload loss became permanent (the reloaded page
         autosaved its plant-less state over both copies within
         seconds). In that case the backup keeps the plantings
         it already holds (stock / passives / pick still update
         from the live state), so the next load can graft them
         back. A legitimate clear records fruit.clearedAt (see
         sanitizeFruit), which lets the empty garden overwrite
         the backup as usual. */
      try{
        var fruitToSave = state.fruit;
        if(state.fruit && (!state.fruit.plants || !state.fruit.plants.length)){
          var prevFruitRaw = localStorage.getItem(FRUIT_SAVE_KEY);
          if(prevFruitRaw){
            var prevBp = JSON.parse(prevFruitRaw);
            var prevBf = prevBp && prevBp.fruit ? sanitizeFruit(prevBp.fruit) : null;
            var prevAt = prevBp && typeof prevBp.savedAt === 'number' && isFinite(prevBp.savedAt) ? prevBp.savedAt : 0;
            var clearOk = !!(state.fruit.clearedAt && state.fruit.clearedAt >= prevAt - 1000);
            if(prevBf && prevBf.plants && prevBf.plants.length && !clearOk){
              fruitToSave = {};
              for(var fk in state.fruit) fruitToSave[fk] = state.fruit[fk];
              fruitToSave.plants = prevBf.plants;
            }
          }
        }
        localStorage.setItem(FRUIT_SAVE_KEY, JSON.stringify({ fruit: fruitToSave, passive: state.passive, replantCfg: state.replantCfg, ascensions: state.stats ? (Number(state.stats.ascensions) || 0) : 0, savedAt: state.savedAt }));
      }catch(e4){}
      /* the bird phase's dedicated backup copy, same pattern:
         the jobs live only in the main save, and the reported
         update-reload loss dropped exactly them — the craft's
         consumed materials stayed consumed in the main save
         while the job itself was gone, a one-way loss. A page
         that somehow came up jobless must not make that loss
         permanent by overwriting this copy too, so while this
         page's flock stands jobless and nothing in it ever
         deliberately changed the jobs (the setters stamp
         bphase.jobsTouchedAt), a stored backup that still
         holds working birds keeps its jobs in the backup. Only
         the jobs are protected; every other bird-phase field
         still writes from the live state. loadGame reconciles
         from this copy — see reconcileBPhaseBackup. */
      try{
        var bpToSave = state.bphase;
        if(state.bphase && !bphaseHasActiveJobs(state.bphase)){
          var prevBirdRaw = localStorage.getItem(BIRD_SAVE_KEY);
          if(prevBirdRaw){
            var prevBpJ = JSON.parse(prevBirdRaw);
            var prevBPhase = prevBpJ && prevBpJ.bphase ? sanitizeBPhase(prevBpJ.bphase) : null;
            var prevBirdAt = prevBpJ && typeof prevBpJ.savedAt === 'number' && isFinite(prevBpJ.savedAt) ? prevBpJ.savedAt : 0;
            var jobsTouched = Number(state.bphase.jobsTouchedAt) || 0;
            var jobClearOk = jobsTouched > 0 && jobsTouched >= prevBirdAt - 1000;
            if(prevBPhase && bphaseHasActiveJobs(prevBPhase) && !jobClearOk){
              bpToSave = {};
              for(var bk in state.bphase) bpToSave[bk] = state.bphase[bk];
              bpToSave.jobs = prevBPhase.jobs;
            }
          }
        }
        localStorage.setItem(BIRD_SAVE_KEY, JSON.stringify({ bphase: bpToSave, savedAt: state.savedAt }));
      }catch(e5){}
      if(!silent) setSaveMsg('保存したわ。' + new Date().toLocaleTimeString('ja-JP') + ' 時点の森よ。');
    }catch(e){ noteSaveFailed(); }
  }
  /* Old saves hold plain doubles for the economy fields; convert them
     to BigNumber at equal value (achievements, stats, tree purchases
     and settings carry over untouched). */
  function normalizeSave(d){
    d.dew = toBN(d.dew);
    if(d.run) d.run.dew = toBN(d.run.dew);
    if(d.stats) d.stats.totalDew = toBN(d.stats.totalDew);
    return d;
  }
  /* The single normalization pipeline for a loaded save, shared
     by loadGame (this device's own save) and importText (a save
     brought in from outside). reconcileBackups says whether the
     dedicated per-garden backups may be reconciled into the
     result. It is true ONLY for loadGame: those backups belong to
     the save on this device that is about to be replaced, so
     grafting them back onto it restores what that save itself
     lost. A save imported from text is foreign — grafting this
     device's backups onto it would resurrect state the imported
     save never had (restoreFromText stamps clearedAt /
     jobsTouchedAt on the same premise), so importText passes
     false and the reconciles are skipped entirely. */
  function normalizeLoadedData(data, reconcileBackups){
    var d = defaultState();
    for(var k in d){ if(data[k] !== undefined) d[k] = data[k]; }
    /* deep-merge nested objects so older saves don't lose new fields */
    ['lv','once','ms','tree','evtree','ceiltree','mtree','ptree','ach','news','newsSeen','run','stats','settings'].forEach(function(key){
      var merged = defaultState()[key];
      var src = data[key] || {};
      for(var kk in src) merged[kk] = src[kk];
      d[key] = merged;
    });
    /* settings are validated against SETTINGS_SCHEMA here, in
       the one pipeline, so a loaded save and an imported save
       get exactly the same fix-ups (these used to be a hand-
       written block at boot that the import path never re-ran) */
    d.settings = sanitizeSettings(d.settings);
    /* the fruit garden goes through its sanitizer too: it is
       where pre-typing saves are migrated (stock and plantings
       become 全増加の種， effects and remaining times kept) */
    d.fruit = sanitizeFruit(data.fruit);
    d.passive = sanitizePassive(data.passive);
    d.replantCfg = sanitizeReplantCfg(data.replantCfg, data.replant);
    /* the bee garden is merged through its sanitizer instead: the
       nested alloc / fields objects are deep-copied and every
       number coerced, so no saved field can be lost to a shallow
       merge or a stale nested shape. The job-split percentages
       ride separately in d.beeCfg (sanitizeBeeCfg migrates them
       out of their legacy in-garden homes) */
    /* achievement IDs: convert any legacy index IDs to the stable
       string IDs (one-time, lossless — see LEGACY_ACH_MAP) */
    d.ach = migrateAchIds(d.ach);
    d.bee = sanitizeBee(data.bee);
    d.beeCfg = sanitizeBeeCfg(data.beeCfg, data.bee);
    if(reconcileBackups){
      reconcileBeeBackup(d);
      reconcileFruitBackup(d);
    }
    d.soil = sanitizeSoil(data.soil);
    d.bird = sanitizeBird(data.bird);
    d.bphase = sanitizeBPhase(data.bphase);
    if(reconcileBackups) reconcileBPhaseBackup(d);
    d.vine = sanitizeVine(data.vine);
    d.vine2 = sanitizeVine2(data.vine2, d.segments);
    d.dig = sanitizeDig(data.dig, d);
    migratePlotFloor(d);
    migrateCeilAbolition(d);
    migratePrimalDiscovery(d);
    sanitizeCapGranted(d);
    d.offlineReport = sanitizeOfflineReport(data.offlineReport);
    return normalizeSave(d);
  }
  function loadGame(){
    try{
      var raw = localStorage.getItem(SAVE_KEY);
      if(!raw) return null;
      var data = JSON.parse(raw);
      if(!data || typeof data !== 'object') return null;
      var d = normalizeLoadedData(data, true);
      /* the save guard's baseline: this page now owns the revision
         it just loaded, and may only overwrite saves up to it */
      saveRev = (typeof d.rev === 'number' && isFinite(d.rev)) ? d.rev : 0;
      saveStamp = (typeof d.savedAt === 'number' && isFinite(d.savedAt)) ? d.savedAt : 0;
      return d;
    }catch(e){ return null; }
  }
  /* If the main save's bee garden came back pristine while the
     dedicated bee backup still holds a garden in progress, the main
     save lost the garden on its own (the reported bug): restore the
     garden — and its unlock blessing — from the backup. A garden
     that was legitimately reset (ascension / hard reset) rewrites
     or removes the backup at the same moment, so this only ever
     fires on a genuine loss. */
  function reconcileBeeBackup(d){
    try{
      var raw = localStorage.getItem(BEE_SAVE_KEY);
      if(!raw) return;
      var bp = JSON.parse(raw);
      if(!bp || !bp.bee) return;
      var bb = sanitizeBee(bp.bee);
      if(beeIsPristine(d.bee) && !beeIsPristine(bb)){
        d.bee = bb;
        /* the job split rides with the backup too (its own beeCfg,
           or the legacy allocPct inside its bee): a garden restored
           from here keeps the player's split with it */
        if(bp.beeCfg || (bp.bee && bp.bee.allocPct)) d.beeCfg = sanitizeBeeCfg(bp.beeCfg, bp.bee);
        if(bp.beesBlessing && d.once && !d.once.bees) d.once.bees = true;
      }
    }catch(e){}
  }
  function fruitIsPristine(f){
    if(!f) return true;
    if(f.plants && f.plants.length > 0) return false;
    if(f.stock && typeof f.stock === 'object'){
      for(var i = 0; i < SEED_TYPE_IDS.length; i++){ if((Number(f.stock[SEED_TYPE_IDS[i]]) || 0) > 0) return false; }
    }else if((Number(f.stock) || 0) > 0) return false;
    return true;
  }
  /* The fruit garden's mirror of reconcileBeeBackup — restored
     PER COMPONENT, not only when the whole garden came back
     pristine. The reported loss (update-time reload) emptied
     ONLY the plantings: the main save loaded with every plot
     vacant while the seed stock, passives and everything else
     were intact, so the old whole-garden-pristine condition
     never fired and nothing came back. Now: if the main save
     has no plantings while the backup still holds some, the
     backup's plantings are grafted back onto the main garden
     (the main stock / passives stay authoritative — they are
     the parts that survived). The same split applies to the
     stock. Two guards keep legitimate clears safe:
       - fruit.clearedAt: a garden emptied by an in-page act
         (ascension, thinning, natural expiry, restore) records
         the moment; a clear recorded at or after the backup's
         write means the empty field is intentional.
       - ascension count: backups written from now on carry the
         ascension total; if the main save has ascended MORE
         times than the backup knew, the garden was reset after
         the backup and its plantings stay in the forest.
     The harvest passives and the per-plot auto-replant config
     ride along as before: lifetime totals that only ever grow,
     and a persistent setting. */
  function reconcileFruitBackup(d){
    try{
      var raw = localStorage.getItem(FRUIT_SAVE_KEY);
      if(!raw) return;
      var bp = JSON.parse(raw);
      if(!bp) return;
      if(bp.fruit){
        var bf = sanitizeFruit(bp.fruit);
        var bpAt = (typeof bp.savedAt === 'number' && isFinite(bp.savedAt)) ? bp.savedAt : 0;
        var clearedLegit = !!(d.fruit && d.fruit.clearedAt && d.fruit.clearedAt >= bpAt - 1000);
        var ascAfter = (typeof bp.ascensions === 'number' && d.stats && (Number(d.stats.ascensions) || 0) > bp.ascensions);
        if(!clearedLegit && !ascAfter){
          if((!d.fruit.plants || !d.fruit.plants.length) && bf.plants && bf.plants.length){
            d.fruit.plants = bf.plants;
            if(bf.nextAt > 0 && (!d.fruit.nextAt || d.fruit.nextAt <= 0)) d.fruit.nextAt = bf.nextAt;
          }
          if(d.fruit && typeof d.fruit.stock === 'object'){
            var mainStock = 0, bpStock = 0;
            SEED_TYPE_IDS.forEach(function(id){ mainStock += Number(d.fruit.stock[id]) || 0; bpStock += Number(bf.stock[id]) || 0; });
            if(mainStock <= 0 && bpStock > 0) d.fruit.stock = bf.stock;
          }
        }
      }
      if(bp.passive){
        var bpv = sanitizePassive(bp.passive);
        var mainTotal = 0, bpTotal = 0;
        SEED_TYPE_IDS.forEach(function(id){ mainTotal += (d.passive && d.passive[id]) || 0; bpTotal += bpv[id] || 0; });
        if(mainTotal <= 0 && bpTotal > 0) d.passive = bpv;
      }
      /* the per-plot config comes back only when the main save
         holds no config at all (every plot null) while the backup
         still holds one — the backup's own legacy single pick, if
         that is all it has, migrates through the same sanitizer */
      if(!replantCfgHasEntry(d.replantCfg)){
        var bcfg = sanitizeReplantCfg(bp.replantCfg, bp.replant);
        if(replantCfgHasEntry(bcfg)) d.replantCfg = bcfg;
      }
    }catch(e){}
  }
  /* Does this bird-phase state have any bird actually working?
     The job backup protects exactly this: a flock with a breed /
     craft job assigned. */
  function bphaseHasActiveJobs(p){
    if(!p || !Array.isArray(p.jobs)) return false;
    for(var i = 0; i < p.jobs.length; i++){
      var j = p.jobs[i];
      if(j && (j.job === 'breed' || j.job === 'craft')) return true;
    }
    return false;
  }
  /* The bird jobs' mirror of reconcileFruitBackup. The reported
     loss (update-time reload): the main save came back with the
     flock jobless while the craft's consumed materials stayed
     consumed — the job state alone had been dropped somewhere on
     the way, and every later autosave then agreed with the loss.
     If the main save's flock has no working bird while the
     dedicated bird backup still holds working birds, the
     backup's jobs are grafted back; the rest of the bird phase
     (variety levels, specialized stock, passives) stays with the
     main save, which is the part that survived. One guard keeps
     a deliberate all-idle flock safe: every in-page job change
     stamps bphase.jobsTouchedAt, and a stamp at or after the
     backup's write means the jobless flock is the player's own
     doing, so nothing is grafted. A hard reset removes the
     backup together with the main save, and a deliberate restore
     stamps the marker in restoreFromText, so neither can
     resurrect jobs the player meant to leave behind. */
  function reconcileBPhaseBackup(d){
    try{
      if(!d.bphase || bphaseHasActiveJobs(d.bphase)) return;
      var raw = localStorage.getItem(BIRD_SAVE_KEY);
      if(!raw) return;
      var bp = JSON.parse(raw);
      if(!bp || !bp.bphase) return;
      var bb = sanitizeBPhase(bp.bphase);
      if(!bphaseHasActiveJobs(bb)) return;
      var bpAt = (typeof bp.savedAt === 'number' && isFinite(bp.savedAt)) ? bp.savedAt : 0;
      var touched = Number(d.bphase.jobsTouchedAt) || 0;
      if(touched > 0 && touched >= bpAt - 1000) return;
      d.bphase.jobs = bb.jobs;
    }catch(e){}
  }
  function exportText(){
    var json = JSON.stringify(state);
    return 'MUSECLICKER3.' + btoa(unescape(encodeURIComponent(json)));
  }
  function importText(txt){
    txt = (txt || '').trim();
    if(txt.indexOf('MUSECLICKER3.') === 0) txt = txt.slice('MUSECLICKER3.'.length);
    var json = decodeURIComponent(escape(atob(txt.replace(/\s+/g,''))));
    var data = JSON.parse(json);
    if(!data || (typeof data.dew !== 'number' && !(data.dew && typeof data.dew.m === 'number'))) throw new Error('bad');
    return normalizeLoadedData(data, false);
  }
  function setSaveMsg(t){ var el = $('saveMsg'); if(el) el.textContent = named(t); }

