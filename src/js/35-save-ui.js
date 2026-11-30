"use strict";
  /* ================= save UI ================= */
  $('exportBtn').addEventListener('click', function(){
    $('saveBox').value = exportText();
    setSaveMsg('書き出したわ。このテキストを控えておいてね。');
  });
  $('copyBtn').addEventListener('click', function(){
    if(!$('saveBox').value) $('saveBox').value = exportText();
    $('saveBox').select();
    var done = function(){ setSaveMsg('コピーしたわ。'); };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText($('saveBox').value).then(done, function(){ document.execCommand('copy'); done(); });
    }else{ document.execCommand('copy'); done(); }
  });
  $('downloadBtn').addEventListener('click', function(){
    var txt = exportText();
    $('saveBox').value = txt;
    var now = new Date();
    var pad = function(n){ return String(n).padStart(2, '0'); };
    var fname = 'muse-clicker-beta-save-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()) + '.txt';
    var blob = new Blob([txt], { type:'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
    setSaveMsg('ファイルで保存したわ（' + fname + '）。');
  });
  function restoreFromText(txt){
    try{
      state = importText(txt);
      clampRunAtCeiling();
      /* an imported garden with no plantings is the player's
         deliberate choice: record the clear so the fruit backup
         reconcile never grafts the previous garden back onto it */
      if(state.fruit && (!state.fruit.plants || !state.fruit.plants.length) && !state.fruit.clearedAt) state.fruit.clearedAt = Date.now();
      /* the same for the bird jobs: an imported flock with no
         working bird is the player's deliberate choice, so stamp
         the job-change marker — the bird backup reconcile must
         not graft the previous flock's jobs back onto it */
      if(state.bphase && !bphaseHasActiveJobs(state.bphase)) state.bphase.jobsTouchedAt = Date.now();
      /* a deliberate restore makes this page the authority again:
         re-baseline the save guard on the save being replaced, so
         the guard never blocks the player's own overwrite */
      var prevSave = peekStoredSave();
      saveRev = prevSave ? Math.max(0, prevSave.rev) : 0;
      saveStamp = prevSave ? prevSave.savedAt : 0;
      saveStale = false;
      migrateTree();
      /* state.settings needs no fix-up here: importText ran it
         through sanitizeSettings in the load pipeline */
      tendrils = []; sinceFlower = 0; lastStageIdx = 0;
      svg.innerHTML = '';
      frame.classList.remove('grown');
      saveGame(true);
      applyPlayerName();
      renderSettings();
      renderAchievements();
      renderStageList();
      checkStage();
      refresh();
      setSaveMsg('復元できたわ。おかえりなさい、' + playerName() + '。');
      say('おかえりなさい。森は' + playerName() + 'の帰りを待ってたわ。');
    }catch(e){
      setSaveMsg('読み込めなかったわ……テキストが壊れていないか確かめてね。');
    }
  }
  $('importBtn').addEventListener('click', function(){
    var txt = $('saveBox').value;
    if(!txt.trim()){ setSaveMsg('復元するテキストが入ってないわ。'); return; }
    restoreFromText(txt);
  });
  $('importFileBtn').addEventListener('click', function(){ $('saveFileInput').click(); });
  $('saveFileInput').addEventListener('change', function(){
    var f = this.files && this.files[0];
    this.value = '';
    if(!f) return;
    var reader = new FileReader();
    reader.onload = function(){
      var txt = String(reader.result || '');
      if(!txt.trim()){ setSaveMsg('ファイルが空だったわ。'); return; }
      $('saveBox').value = txt;
      restoreFromText(txt);
    };
    reader.onerror = function(){ setSaveMsg('ファイルを読み込めなかったわ……'); };
    reader.readAsText(f);
  });
  $('manualSaveBtn').addEventListener('click', function(){ saveGame(false); });
  $('hardResetBtn').addEventListener('click', function(){ $('resetModal').classList.add('open'); });
  $('resetCancel').addEventListener('click', function(){ $('resetModal').classList.remove('open'); });
  $('resetConfirm').addEventListener('click', function(){
    $('resetModal').classList.remove('open');
    var keepSettings = state.settings;
    state = defaultState();
    state.settings = keepSettings;
    saveRev = 0; saveStamp = 0; saveStale = false;
    try{ localStorage.removeItem(SAVE_KEY); localStorage.removeItem(BEE_SAVE_KEY); localStorage.removeItem(FRUIT_SAVE_KEY); localStorage.removeItem(BIRD_SAVE_KEY); }catch(e){}
    tendrils = []; sinceFlower = 0; lastStageIdx = 0;
    svg.innerHTML = '';
    frame.classList.remove('grown');
    stageNameEl.textContent = stages[0].name;
    say('森を最初から育て直すのね。いいわ、何度でも一緒に植えよう。');
    renderAchievements();
    renderStageList();
    renderSettings();
    refresh();
    saveGame(true);
  });

