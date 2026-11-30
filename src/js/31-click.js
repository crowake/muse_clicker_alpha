"use strict";
  /* ================= click action ================= */
  function doClick(clientX, clientY){
    state.clicks++;
    state.stats.totalClicks++;
    /* taps shorten the garden fruit timer (1 tap = 1 second) and,
       by the very same rule, the maturation timer of every株
       still maturing AND the ripening timer of every株 already
       producing — so a tapping session makes株 fruits ripen in
       quick succession, ready to harvest by hand */
    if(fruitUnlocked() && state.fruit){
      var tapNow = Date.now();
      if(state.fruit.nextAt > tapNow) state.fruit.nextAt = Math.max(tapNow, state.fruit.nextAt - 1000);
      shortenMaturation(1000, tapNow);
      shortenRipening(1000, tapNow);
      settlePlantFruits(tapNow);
    }
    gainDew(clickGain());
    growStep(); growStep();
    pluck();
    frame.classList.add('grown');
    var rect = frameRect();
    var cx = (clientX != null ? clientX - rect.left : rect.width/2);
    var cy = (clientY != null ? clientY - rect.top : rect.height/2);
    burst(cx, cy, 4, rect.width);
    floatPlus(cx, cy, '+' + fmt(clickGain()));
    if(state.clicks % 25 === 0){
      for(var i = 0; i < 3; i++) bloomAt(40 + Math.random()*(W-80), 90 + Math.random()*(H-160), true);
      burst(rect.width/2, rect.height/2, 16, rect.width);
      sayTap('大開花よ、{PlayerName}！ 見て、この花の雨……綺麗でしょ。');
    }else if(state.clicks % 12 === 0){
      if(critActive()) sayTap(critLine());
      else if(state.limitBroken && Math.random() < 0.45) sayTap(pickLine(controlLines));
      else sayTap(randomLines[Math.floor(Math.random()*randomLines.length)]);
    }
    queueTapRefresh();
  }
  frame.addEventListener('pointerdown', function(e){
    frame.classList.add('pressed');
    /* The ONLY call site of eggObserveTap: a real manual tap event.
       Bee auto-clicks and keyboard taps never pass through here. */
    eggObserveTap(Date.now());
    doClick(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', function(){ frame.classList.remove('pressed'); });
  frame.addEventListener('keydown', function(e){
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); doClick(null, null); }
  });

