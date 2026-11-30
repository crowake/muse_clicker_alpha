"use strict";
  /* ================= settings ================= */
  function renderSettings(){
    $('notationJa').classList.toggle('active', state.settings.notation === 'ja');
    $('notationSci').classList.toggle('active', state.settings.notation === 'sci');
    $('soundOn').classList.toggle('active', !!state.settings.sound);
    $('soundOff').classList.toggle('active', !state.settings.sound);
    $('fxOn').classList.toggle('active', !!state.settings.fx);
    $('fxOff').classList.toggle('active', !state.settings.fx);
    $('offlineOn').classList.toggle('active', state.settings.offlineEnabled !== false);
    $('offlineOff').classList.toggle('active', state.settings.offlineEnabled === false);
    $('chainConfirmOn').classList.toggle('active', state.settings.chainConfirm !== false);
    $('chainConfirmOff').classList.toggle('active', state.settings.chainConfirm === false);
    var tl = Number(state.settings.toastLines) || 0;
    $('toastLines0').classList.toggle('active', tl === 0);
    $('toastLines1').classList.toggle('active', tl === 1);
    $('toastLines2').classList.toggle('active', tl === 2);
    $('toastLines3').classList.toggle('active', tl === 3);
    $('toastLines4').classList.toggle('active', tl === 4);
    $('toastPosBottom').classList.toggle('active', state.settings.toastPos !== 'top' && state.settings.toastPos !== 'center');
    $('toastPosTop').classList.toggle('active', state.settings.toastPos === 'top');
    $('toastPosCenter').classList.toggle('active', state.settings.toastPos === 'center');
    var tm = Number(state.settings.toastMs);
    $('toastMs1500').classList.toggle('active', tm === 1500);
    $('toastMs3400').classList.toggle('active', tm === 3400);
    $('toastMs6000').classList.toggle('active', tm === 6000);
    $('toastMs10000').classList.toggle('active', tm === 10000);
    var ni = $('nameInput');
    if(ni && document.activeElement !== ni) ni.value = playerName();
  }
  $('notationJa').addEventListener('click', function(){ state.settings.notation = 'ja'; renderSettings(); refresh(); saveGame(true); });
  $('notationSci').addEventListener('click', function(){ state.settings.notation = 'sci'; renderSettings(); refresh(); saveGame(true); });
  $('soundOn').addEventListener('click', function(){ state.settings.sound = true; renderSettings(); pluck(); saveGame(true); });
  $('soundOff').addEventListener('click', function(){ state.settings.sound = false; renderSettings(); saveGame(true); });
  $('fxOn').addEventListener('click', function(){ state.settings.fx = true; renderSettings(); saveGame(true); });
  $('fxOff').addEventListener('click', function(){ state.settings.fx = false; renderSettings(); saveGame(true); });
  $('offlineOn').addEventListener('click', function(){ state.settings.offlineEnabled = true; renderSettings(); saveGame(true); });
  $('offlineOff').addEventListener('click', function(){ state.settings.offlineEnabled = false; renderSettings(); saveGame(true); });
  $('chainConfirmOn').addEventListener('click', function(){ state.settings.chainConfirm = true; renderSettings(); saveGame(true); });
  $('chainConfirmOff').addEventListener('click', function(){ state.settings.chainConfirm = false; renderSettings(); saveGame(true); });
  $('toastLines0').addEventListener('click', function(){ state.settings.toastLines = 0; renderSettings(); saveGame(true); });
  $('toastLines1').addEventListener('click', function(){ state.settings.toastLines = 1; renderSettings(); saveGame(true); });
  $('toastLines2').addEventListener('click', function(){ state.settings.toastLines = 2; renderSettings(); saveGame(true); });
  $('toastLines3').addEventListener('click', function(){ state.settings.toastLines = 3; renderSettings(); saveGame(true); });
  $('toastLines4').addEventListener('click', function(){ state.settings.toastLines = 4; renderSettings(); saveGame(true); });
  $('toastPosBottom').addEventListener('click', function(){ state.settings.toastPos = 'bottom'; renderSettings(); applyToastPos(); saveGame(true); });
  $('toastPosTop').addEventListener('click', function(){ state.settings.toastPos = 'top'; renderSettings(); applyToastPos(); saveGame(true); });
  $('toastPosCenter').addEventListener('click', function(){ state.settings.toastPos = 'center'; renderSettings(); applyToastPos(); saveGame(true); });
  $('toastMs1500').addEventListener('click', function(){ state.settings.toastMs = 1500; renderSettings(); saveGame(true); });
  $('toastMs3400').addEventListener('click', function(){ state.settings.toastMs = 3400; renderSettings(); saveGame(true); });
  $('toastMs6000').addEventListener('click', function(){ state.settings.toastMs = 6000; renderSettings(); saveGame(true); });
  $('toastMs10000').addEventListener('click', function(){ state.settings.toastMs = 10000; renderSettings(); saveGame(true); });
  /* Build/version caption: three quick taps on it open the debug page.
     The caption reads as plain build info; whether the debug console
     shows is decided by the debug page's own enabled/disabled gate. */
  (function(){
    var verEl = $('buildVer');
    if(!verEl) return;
    verEl.textContent = '森のミューズ クリッカー' + (LINE_MARK ? ' ' + LINE_MARK : '') + ' v' + GAME_VERSION;
    var taps = 0, tapTimer = null;
    verEl.addEventListener('click', function(){
      taps++;
      if(tapTimer) clearTimeout(tapTimer);
      tapTimer = setTimeout(function(){ taps = 0; }, 1200);
      if(taps >= 3){
        taps = 0;
        if(tapTimer) clearTimeout(tapTimer);
        location.assign('assets/debug.html');
      }
    });
  })();
  $('nameApply').addEventListener('click', function(){
    var v = $('nameInput').value.trim().slice(0, 12);
    if(!v){ setSaveMsg('名前が空っぽよ。何か入れてちょうだい。'); return; }
    state.settings.playerName = v;
    applyPlayerName();
    say('ふふ、' + v + '。いい響き。森のみんなにも教えてあげるわね。');
    setSaveMsg('プレイヤー名を「' + v + '」にしたわ。');
    saveGame(true);
  });
  function applyPlayerName(){
    var sub = document.querySelector('header.top p');
    if(sub) sub.textContent = '水晶玉に触れるたび、蔦が伸びて花が咲く。' + playerName() + 'の指先で森を育てるゲーム。';
    document.querySelector('footer').textContent = '25タップごとに「大開花」が起きるわ。森は' + playerName() + 'が離れている間も、静かに育ち続けるの。';
    /* The bubble's current line and the static notes marked
       data-named are rendered outside say(), so they are re-rendered
       here from their raw placeholder form — once at boot (this is
       what names the fresh forest's first greeting) and again on
       every rename. */
    renderLine();
    var namedEls = document.querySelectorAll('[data-named]');
    for(var i = 0; i < namedEls.length; i++){
      var el = namedEls[i];
      if(el.__rawNamed === undefined) el.__rawNamed = el.innerHTML;
      el.innerHTML = named(el.__rawNamed);
    }
  }

