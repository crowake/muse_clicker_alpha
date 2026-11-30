  /* ================= stats ================= */
  function fmtMult(m){
    var r = Math.round(m * 100) / 100;
    if(Math.abs(r) >= 10000) return '×' + fmt(r);
    return '×' + (r % 1 === 0 ? String(r) : r.toFixed(2).replace(/0$/, ''));
  }
  function onceOwnedNow(){
    var n = 0;
    ONCE.forEach(function(def){ if(state.once[def.id]) n++; });
    return n;
  }
  var lastOnceStatsSig = null;
  function renderOnceStats(){
    var box = $('onceStatsList');
    if(!box) return;
    var owned = ONCE.filter(function(def){ return state.once[def.id]; });
    var ownedMs = MILESTONES.filter(function(def){ return state.ms[def.id]; });
    var sig = owned.map(function(def){ return def.id; }).join(',') + '|' + ownedMs.map(function(def){ return def.id; }).join(',') + '|' + (capRevealed() ? 'R' : 'H');
    if(sig === lastOnceStatsSig && box.children.length) return;
    lastOnceStatsSig = sig;
    box.innerHTML = '';
    if(!owned.length && !ownedMs.length){
      var p = document.createElement('p');
      p.className = 'note';
      p.style.margin = '0';
      p.textContent = 'まだ受けていないわ。強化タブの「一度きりの恵み」から受けられるの。';
      box.appendChild(p);
      return;
    }
    owned.forEach(function(def){
      var row = document.createElement('div');
      row.className = 'upg done';
      row.innerHTML =
        '<div class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="#c9a227" stroke-width="1.8"/><path d="M12 6.5l1.7 3.4 3.8.6-2.7 2.7.6 3.8L12 15.4 8.6 17l.6-3.8-2.7-2.7 3.8-.6z" fill="#e9b949"/></svg></div>' +
        '<div class="body"><div class="name">' + onceName(def) + '<span class="owned">恵み中</span></div>' +
        '<div class="desc">' + (onceMasked(def) ? '名も、力も、まだ伏せられている。' : fxText(def) + '（価格 ' + fmt(onceCost(def)) + ' しずく）') + '</div></div>';
      row.innerHTML = named(row.innerHTML);
      rowHelpTap(row, null, 'help-once');
      box.appendChild(row);
    });
    ownedMs.forEach(function(def){
      var row = document.createElement('div');
      row.className = 'upg done';
      row.innerHTML =
        '<div class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#a87f14" stroke-width="1.8" stroke-linecap="round"><path d="M12 21c0-6 1-10 5-14"/><path d="M12 13C9 13 6.5 11 6 7.5 9.5 7.5 12 9.5 12 13Z" fill="#c9a227" stroke="none"/><path d="M13 8c.3-3 2-5 5-5.5C18 6 16.5 8 13 8Z" fill="#e9b949" stroke="none"/></svg></div>' +
        '<div class="body"><div class="name">' + def.name + '<span class="owned">恵み中</span></div>' +
        '<div class="desc">' + UPG_BY_ID[def.upg].name + 'の生産 ×' + def.mult + '（Lv.' + def.need + ' 到達の節目の恵み・価格 ' + fmt(msCost(def)) + ' しずく）</div></div>';
      row.innerHTML = named(row.innerHTML);
      rowHelpTap(row, null, 'help-once');
      box.appendChild(row);
    });
  }
  var statsRowCache = null;
  function renderStats(){
    var rows = [
      ['総クリック数', fmt(state.stats.totalClicks)],
      ['総生産量（累計しずく）', fmt(state.stats.totalDew)],
      ['この周回の生産量', fmt(state.run.dew)],
      ['咲かせた花（累計）', fmt(state.stats.totalFlowers)],
      ['プレイ時間', fmtTime(state.stats.playSeconds)],
      ['自然転輪回数', fmt(state.stats.ascensions)],
      ['獲得した森の核（累計）', fmt(state.stats.totalCores)],
      ['所持している森の核', fmt(state.cores)],
      ['購入した通常強化（累計）', fmt(state.stats.upgradesBought)],
      ['受けた一度きりの恵み（この周回）', onceOwnedNow() + ' / ' + ONCE.length + ' 種'],
      ['一度きりの恵み 購入回数（累計）', fmt(state.stats.onceBought || 0) + ' 回'],
      ['一度きりの恵み（最大同時・周回）', fmt(state.stats.maxOnceOwned) + ' 種'],
      ['恵みの倍率（タップ／自動／花）', fmtMult(onceMult('click')) + ' ／ ' + fmtMult(onceMult('auto')) + ' ／ ' + fmtMult(onceMult('flower'))],
      ['生産指数ブースト（指数への加算）', expBoost() > 0 ? ('指数 + ' + expBoost().toFixed(3) + '（ツリー +' + treeExpBoost().toFixed(3) + ' ／ 恵み +' + onceExpBoost().toFixed(3) + ((state.stats && state.stats.primalDiscovered) ? ' ／ 第二層 +' + mtreeExpBoost().toFixed(3) : '') + '）— 生産量は 生産量^(1＋指数) で計算') : ('なし（ツリーの指数ノード／指数の恵み' + ((state.stats && state.stats.primalDiscovered) ? '／第二層' : '') + 'で増える）')],
      ['自然転輪必要量', 'この周回で1億しずく生産（毎回固定・割引なし）'],
      ['上限突破（到達実績の報酬）', capBreakTier() >= 3 ? '参まで獲得済み（上限は第3段・全生産 ×125）' : capBreakTier() >= 2 ? '弐まで獲得済み（上限は第2段・全生産 ×25／参は e125 到達実績の報酬）' : capBreakTier() >= 1 ? '獲得済み（上限は第1段・全生産 ×5／弐は e50 到達実績の報酬）' : '未獲得（e17 到達実績の報酬で解放）'],
      ['この周回の最高到達（生産の指数）', 'e' + Math.floor(state.stats.maxRunLog || 0) + (capRevealed() ? '（旧き天井は e308）' : '')],
      ['ランダムイベント遭遇', fmt(state.stats.eventsSeen || 0) + ' 回（うちアルラウネ ' + fmt(state.stats.alrauneSeen || 0) + ' 回）'],
      ['収穫した果実', fmt(state.stats.fruits || 0) + ' 回（種の在庫 ' + seedStockTotal() + ' 個・区画 ' + activePlants(Date.now()) + ' / ' + fruitSlots() + '・全増加の株で全生産 ×' + seedMult('all').toFixed(2) + '）'],
      ['ツリー割引（通常強化の価格）', upgPriceMult() >= 1 ? 'なし' : '×' + upgPriceMult() + '（' + Math.round((1 - upgPriceMult()) * 100) + '%引き）'],
      ['ツリー割引（恵みの価格）', oncePriceMult() >= 1 ? 'なし' : '×' + oncePriceMult() + '（' + Math.round((1 - oncePriceMult()) * 100) + '%引き）'],
      ['節目の恵みの倍率', UPGRADES.map(function(u){ return u.name + ' ' + fmtMult(msMult(u.id)); }).join(' ／ ')],
      ['実績達成数', achCount() + ' / ' + ACHS.length],
      ['1タップの実り', fmt(clickGain())],
      ['タップ連動（毎秒の自動生産の割合）', tapPct() > 0 ? ('+' + Math.round(tapPct() * 100) + '%（ツリー +' + Math.round(treeTapPct() * 100) + '% ／ 恵み +' + Math.round(onceTapPct() * 100) + '%）— タップで毎秒生産の割合も得る。フラワーフィーバーは連動分も含めたタップ全体にかかる') : 'なし（ツリーの連動の枝／連動の恵みで増える）'],
      ['毎秒の生産', fmt(perSecond()) + ' / 秒'],
      ['花のごほうび', fmt(flowerBonus()) + ' しずく / 輪']
    ];
    /* Ceiling-related records join the table only after the first
       forced ascension has actually happened. */
    if(capRevealed()){
      rows.splice(16, 0,
        ['カンスト回数（旧き天井到達）', fmt(state.stats.caps || 0) + ' 回'],
        ['原初回帰', state.limitBroken ? '達成——天井を超えて生産できる' : '未達'],
        [state.limitBroken ? '原初の核（累計獲得）' : '謎の通貨（累計獲得）', fmt(state.stats.mysteryTotal || 0) + ' 個（所持 ' + fmt(state.mystery || 0) + ' 個）']);
    }
    /* Bee records join once the garden has ever been opened or any
       honey has ever been offered (the permanent side). */
    if(state.bee && (beeUnlocked() || (state.bee.offered || 0) > 0 || beeFieldCount() > 0)){
      syncBeeAlloc();
      var ba = state.bee.alloc || { gather:0, pollinate:0, auto:0 };
      var bp2 = beeAllocPct();
      var oLog2 = (state.bee.offered || 0) > 0 ? 1.55 * Math.log10(1 + state.bee.offered) : 0;
      rows.push(
        ['ミツバチ（巣・蜂の数）', (state.bee.hives || 1) + ' 巣／' + fmt(Math.floor(state.bee.bees || 0)) + ' 匹（受け入れ容量 ' + fmt(beeEffCap()) + ' 匹）'],
        ['仕事の配分（割合）', '採蜜 ' + (bp2.gather || 0) + '%（' + fmt(ba.gather || 0) + ' 匹）・受粉 ' + (bp2.pollinate || 0) + '%（' + fmt(ba.pollinate || 0) + ' 匹）・オートクリック ' + (bp2.auto || 0) + '%（' + fmt(ba.auto || 0) + ' 匹）'],
        ['受粉した花', fmt(Math.floor(state.bee.pollinated || 0)) + ' 輪（未受粉 ' + fmt(Math.floor(state.bee.unpollinated || 0)) + ' 輪）'],
        ['蜂蜜／捧げた累計', fmt(Math.floor(state.bee.honey || 0)) + ' 個／' + fmt(Math.floor(state.bee.offered || 0)) + ' 個（常駐ブースト 全生産 ×' + fmt(bnFromLog10(oLog2)) + '）'],
        ['分蜂・分野', fmt(state.bee.swarms || 0) + ' 回／分野 ' + beeFieldCount() + ' / ' + BEE_FIELDS.length]
      );
    }
    /* Soil records join once the layer has ever been opened. */
    if(state.soil && (soilUnlocked() || soilLevel() > 0)){
      var sExtra = soilPassiveExtraSteps();
      rows.push(
        ['土壌の深さ', soilLevel() + ' / ' + soilCap() + ' 段（時間の経過でのみ育つ・全生産 ×' + fmt(bnFromLog10(soilBoostLog())) + '／収穫の種ボーナス +' + soilSeedBonus() + '）' + (sExtra > 0 ? '・通常 ' + soilLevel() + ' 段 ＋ 土パッシブ ' + sExtra.toFixed(2) + ' 段 ＝ 実効 ' + soilEffectiveLevel().toFixed(2) + ' 段' : '') + ((state.tree && state.tree.so_home) ? '・常駐化済み' : '')]
      );
    }
    /* Bird records join once the flock has ever gathered or any
       seed has ever been carried (the permanent side). */
    if(state.bird && (birdUnlocked() || (state.bird.carried || 0) > 0)){
      var bgLog = (state.bird.song || 0) > 0 ? BIRD_SONG_LOG * Math.log10(1 + state.bird.song) * (state.tree.bd_song ? 1.5 : 1) : 0;
      rows.push(
        ['鳥たち（群れ・遠方の株）', fmt(Math.floor(state.bird.birds || 0)) + ' 羽（受け入れ ' + fmt(birdCap()) + ' 羽）／遠方の株 ' + activeGroves(Date.now()) + ' / ' + groveCap()],
        ['さえずりの蓄積', fmt(Math.floor(state.bird.song || 0)) + '（全生産 ×' + fmt(bnFromLog10(bgLog)) + '）'],
        ['生涯で運んだ種', fmt(Math.floor(state.bird.carried || 0)) + ' 個（常駐ブースト 全生産 ×' + fmt(bnFromLog10((state.bird.carried || 0) > 0 ? BIRD_CARRIED_LOG * Math.log10(1 + state.bird.carried) : 0)) + '）']
      );
    }
    /* Vine records join once the web has ever spread or any vine
       has ever been woven (the permanent side). */
    if(state.vine && (vineUnlocked() || (state.vine.woven || 0) > 0)){
      var vwLog = (state.vine.web || 0) > 0 ? VINE_WEB_LOG * Math.log10(1 + state.vine.web) : 0;
      rows.push(
        ['蔦の巡り（この周回）', fmt(Math.floor(state.vine.web || 0)) + '（全生産 ×' + fmt(bnFromLog10(vwLog)) + '）'],
        ['生涯で巡らせた蔦', fmt(Math.floor(state.vine.woven || 0)) + '（常駐ブースト 全生産 ×' + fmt(bnFromLog10((state.vine.woven || 0) > 0 ? VINE_WOVEN_LOG * Math.log10(1 + state.vine.woven) : 0)) + '）'],
        ['蔦の総延長（新システム）', (Math.floor(vine2Total() * 10) / 10) + ' m（本数 ' + vine2Strands() + ' 本／成長 ' + (Math.floor((vine2().growth || 0) * 10) / 10) + ' m・兆しの力 ' + (vine2().eventPower || 0) + '）']
      );
    }
    var tb = $('statTable');
    var statsKey = rows.map(function(r){ return r[0]; }).join('|');
    if(!statsRowCache || statsRowCache.key !== statsKey || tb.children.length !== rows.length){
      tb.innerHTML = '';
      statsRowCache = { key: statsKey, cells: [] };
      rows.forEach(function(r){
        var tr = document.createElement('tr');
        var th = document.createElement('th'); th.textContent = named(r[0]);
        var td = document.createElement('td'); td.textContent = named(r[1]);
        tr.appendChild(th); tr.appendChild(td);
        tb.appendChild(tr);
        statsRowCache.cells.push(td);
      });
    }else{
      rows.forEach(function(r, i){ setTxt(statsRowCache.cells[i], r[1]); });
    }
    renderOnceStats();
    renderNewsLog();
  }

  /* The help tab's ceiling section obeys the same spoiler gate as
     everything else: neutral placeholder until the first cap, the
     real explanation (filled in from JS, never in the static page)
     afterwards. */
  function renderHelp(force){
    if(!force && !$('page-help').classList.contains('active')) return;
    /* STAGE 4: the closed-cycle paragraph in the 巡る蔦 section
       exists only for a forest whose wheel has actually closed
       (MQ15 done); before that it is not shown at all. */
    var cycP = $('helpVineCycle');
    if(cycP) cycP.style.display = (state.vine2 && ((state.vine2.cycleTurns || 0) > 0 || (state.vine2.quests && state.vine2.quests.mq15 && state.vine2.quests.mq15.st === 'done'))) ? '' : 'none';
    var locked = $('helpCeilLocked'), body = $('helpCeilBody'), title = $('helpCeilTitle');
    if(!locked || !body) return;
    var rev = capRevealed();
    /* Every 原初掌握／第二層 mention in the help — the stray
       fragments in the other sections (gateCap), the node names
       (gateL2) and this ceiling section's revealed title/body —
       is gated on the primal discovery itself
       (stats.primalDiscovered), not on capRevealed() alone: a
       save can carry caps from before the discovery existed (a
       cap reached without 原初の恵み）, and for such a player the
       mention's very existence is the spoiler, so before the
       discovery nothing is shown at all. In the current flow the
       discovery is set by the first qualifying cap, so a
       discovered player sees exactly what capRevealed() used to
       show; gateL2 node names additionally wait for the limit
       break itself. General explanations that progression needs
       (the ungated bodies of these sections) are untouched. */
    var disc = !!(state.stats && state.stats.primalDiscovered);
    var ceilRev = rev && disc;
    document.querySelectorAll('.gateCap').forEach(function(el){ el.style.display = disc ? '' : 'none'; });
    document.querySelectorAll('.gateL2').forEach(function(el){ el.style.display = (state.limitBroken && disc) ? '' : 'none'; });
    if(title) title.textContent = ceilRev ? '原初掌握・原初回帰・原初の核' : '？？？';
    locked.style.display = ceilRev ? 'none' : '';
    body.style.display = ceilRev ? '' : 'none';
    if(ceilRev && !body.getAttribute('data-filled')){
      body.setAttribute('data-filled', '1');
      body.innerHTML = named(
        '<div class="help-word"><button type="button" class="help-word-head" aria-expanded="false">臨界と強制自然転輪</button><div class="help-word-body"><p class="note">生産が <b>e250</b> を超えると臨界が始まって、森は止まらなくなるわ。生産が<b>旧き天井（約1.8e308）</b>に届いた周回は、無秩序の自然に呑まれて<b>強制自然転輪</b>になるの。核は通常の計算で得られるし、カンストのたびに謎の通貨も手に入るわ。</p></div></div>' +
        '<div class="help-word"><button type="button" class="help-word-head" aria-expanded="false">原初回帰（限界突破）</button><div class="help-word-body"><p class="note">謎の追加ツリーの最初の枝を開けた状態でカンストすると<b>原初回帰（限界突破）</b>：謎の通貨の名は「原初の核」と判明し、原初掌握が開かれて、天井を超えてどこまでも生産を伸ばせるようになるわ。第二層は、天井の先の進行と、第一層への還元（核の増加など）を支えるの。</p></div></div>' +
        '<div class="help-word"><button type="button" class="help-word-head" aria-expanded="false">原初回帰後の原初の核</button><div class="help-word-body"><p class="note"><b>原初回帰後の原初の核</b>：供給は止まらないわ。突破後は強制自然転輪が起きない代わりに、旧き天井を超えた状態で自然転輪を行うと、その周回の実りとして原初の核が得られるの。得られる数は超えた分で増えて、ちょうど天井で 1 個、そこから天井を10桁超えるごとに +1。「混沌の実り」の +1 も、この獲得にそのまま乗るわ。</p></div></div>');
    }
  }

  /* ================= refresh ================= */
  function refresh(){
    $('stDew').textContent = fmt(state.dew);
    $('stPerSec').textContent = fmt(perSecond());
    $('stPerClick').textContent = fmt(clickGain());
    $('stFlowers').textContent = fmt(state.flowers);
    $('stVine').textContent = (state.segments * 0.03).toFixed(1) + ' m';
    $('stClicks').textContent = fmt(state.clicks);
    $('spiritBadge').classList.toggle('on', state.lv.spirit > 0);
    refreshShop();
    renderAscInfo();
    checkBeeActive();
    renderBee();
    checkSoilActive();
    renderSoil();
    checkFruitActive();
    checkBirdActive();
    renderBird();
    checkVineActive();
    renderVine();
    /* The tree (a full-screen overlay) and the stats page are only
       rebuilt while they are actually on screen — rebuilding hidden
       pages four times a second was pure waste. Both are rendered
       on open instead (openTree and switchTab call them directly),
       so what the player sees is unchanged. */
    if($('treeScreen').classList.contains('open')) renderTree();
    if($('ptreeScreen').classList.contains('open')) renderPtree();
    if($('page-stats').classList.contains('active')) renderStats();
    renderHelp();
    if(fruitUnlocked()) notifyNew('fruit', '果実園');
    if(TREE.fr_garden && nodeRevealed(TREE.fr_garden)) notifyNew('tree:fr_garden', '果実園の枝（ツリー）');
    if(TREE.so_home && nodeRevealed(TREE.so_home)) notifyNew('tree:so_home', '土壌の枝（ツリー）');
    if(TREE.bd_home && nodeRevealed(TREE.bd_home)) notifyNew('tree:bd_home', '鳥たちの枝（ツリー）');
    if(TREE.vn_home && nodeRevealed(TREE.vn_home)) notifyNew('tree:vn_home', '巡る蔦の枝（ツリー）');
    renderNewsBadges();
    syncTaskbar();
  }

  /* Rapid tapping used to run the full checkAchievements()+refresh()
     pass inside every pointerdown. That pass (shop, every layer
     card, ascension info, achievement metrics) costs more than
     the interval between taps on a phone, so pointerdown handlers
     queued up faster than they drained: the screen froze while
     tapping, then the backlog flushed in a rush when the finger
     stopped — every queued tap's effects bursting out at once.
     The tap's own bookkeeping (dew, vines, sound, particles) still
     happens synchronously per tap; only the UI/achievement pass is
     coalesced to at most one run per animation frame, which the
     eye cannot distinguish from instant. */
  var tapRefreshQueued = false;
  function queueTapRefresh(){
    if(tapRefreshQueued) return;
    tapRefreshQueued = true;
    requestAnimationFrame(function(){
      tapRefreshQueued = false;
      checkAchievements();
      refresh();
    });
  }
  /* The frame's rect is read on every tap to place particles, and
     each read forced a synchronous layout flush right after the
     tap's SVG mutations. The frame only moves on resize or scroll,
     so cache the rect and invalidate on those. */
  var frameRectCache = null;
  function frameRect(){
    if(!frameRectCache) frameRectCache = frame.getBoundingClientRect();
    return frameRectCache;
  }
  window.addEventListener('resize', function(){ frameRectCache = null; });
  window.addEventListener('scroll', function(){ frameRectCache = null; }, true);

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

  /* ================= wiki （図鑑） =================
     Every list below is generated from the live definitions at the
     moment the tab opens — UPGRADES, ONCE, MILESTONES, ACHS, TREE,
     CEILTREE, MTREE — so the wiki can never drift from the game:
     rebalance a definition and the list (and the CSV exports, which
     are built from the same rows) follow on the next open. The
     growth curve is the base scenario only: all nine regular
     upgrades levelled together, milestone doublings included, no
     one-time blessings / trees / achievements / production exponent
     — with the player's current position plotted on top from the
     live perSecond(), so the gap between the curve and the dot is
     exactly what those other systems add. */
  var wikiOwnedOnly = false;
  var ACH_CAT_BY_ID = {};
  ACH_CATS.forEach(function(c){ ACH_CAT_BY_ID[c.id] = c; });
  var BONUS_LABEL = { all:'全生産', click:'タップ', auto:'自動生産', flower:'花' };
  function wEsc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function sciOfLog(L){
    if(!isFinite(L)) return '0';
    var e = Math.floor(L), m = Math.pow(10, L - e);
    return (Math.round(m * 100) / 100) + 'e' + e;
  }
  function onceLogOf(def){ return def.costLog != null ? def.costLog : Math.log10(def.cost); }
  function msLogOf(def){
    var u = UPG_BY_ID[def.upg];
    return upgRawLogAt(u, def.need) + 1;
  }
  function wRow(name, meta, desc, owned, stateLabel){
    return '<div class="wrow" data-owned="' + (owned ? '1' : '0') + '"><div class="wbody">'
      + '<div class="wname">' + wEsc(name) + '<span class="wstate' + (owned ? ' on' : '') + '">' + wEsc(stateLabel) + '</span></div>'
      + (meta ? '<div class="wmeta">' + wEsc(meta) + '</div>' : '')
      + (desc ? '<div class="wdesc">' + wEsc(desc) + '</div>' : '')
      + '</div></div>';
  }
  function wSection(title, count, note, rowsHtml){
    return '<div class="wiki-sec"><h3>' + wEsc(title) + '<span class="wcnt">' + count + '</span></h3>'
      + (note ? '<p class="note">' + wEsc(note) + '</p>' : '') + rowsHtml + '</div>';
  }
  function achNeedText(a){
    if(a.cat === 'dew') return '条件：累計生産が 10^' + a.threshold + ' しずくに到達';
    if(a.cat === 'reach') return '条件：周回の生産が e' + a.threshold + ' に到達';
    return '条件：' + fmtInt(a.threshold) + ' ' + a.unit;
  }
  function achBonusText(a){
    var parts = [];
    if(a.logBonus) parts.push('全生産の対数 +' + a.logBonus + '（全生産 ×10）');
    else if(a.bonus && a.bonus.pct) parts.push((BONUS_LABEL[a.bonus.type] || a.bonus.type) + ' +' + a.bonus.pct + '%');
    if(a.reward) parts.push(a.reward);
    return parts.join(' ・ ');
  }
  function treeRowsFlat(){
    var seen = {}, out = [];
    TREE_ROWS.forEach(function(r){ r.forEach(function(n){ if(!seen[n.id]){ seen[n.id] = 1; out.push(n); } }); });
    return out;
  }
  function renderWiki(){
    var host = $('wikiBody');
    if(!host) return;
    var html = '';
    /* 通常強化 */
    html += wSection('通常強化', UPGRADES.length + ' 種', '何度でも育てられる強化。価格はレベルごとに価格倍率ずつ上がる（割引・節目の倍化は含まない素の定義値）。ただし上限ありの5種は Lv.75 を過ぎると価格が急騰する二段式で、Lv.100 の素価格は全種とも約10^241 しずくに揃う。', UPGRADES.map(function(u){
      var cap = u.max ? ('上限 Lv.' + u.max + (u.max2 ? ' → ' + u.max2 : '') + (u.max3 ? ' → ' + u.max3 : '') + (u.max4 ? ' → ' + u.max4 : '') + (u.max2 ? '（上限突破で拡張）' : '')) : '上限なし';
      var meta = '素価格 ' + fmt(u.base) + ' しずく ・ 価格倍率 ×' + u.growth + '／Lv ・ ' + cap + (u.late ? ' ・ 根の力「大樹の根源」で解放' : '');
      return wRow(u.name, meta, u.desc, (state.lv[u.id] || 0) > 0, '現在 Lv.' + (state.lv[u.id] || 0));
    }).join(''));
    /* 一度きりの恵み */
    var onceSorted = ONCE.slice().sort(function(a, b){ return onceLogOf(a) - onceLogOf(b); });
    html += wSection('一度きりの恵み', ONCE.length + ' 種', '周回ごとに一度だけ受けられる加護。価格は素価格（恵みの割引前）。', onceSorted.map(function(def){
      var price = def.costLog != null ? ('10^' + def.costLog) : fmt(def.cost);
      return wRow(def.name, '価格 ' + price + ' しずく ・ ' + fxText(def), def.desc, !!state.once[def.id], state.once[def.id] ? '受けた' : '未入手');
    }).join(''));
    /* 節目の恵み */
    html += wSection('節目の恵み', MILESTONES.length + ' 種', '通常強化が節目のレベルに達すると現れる恵み。価格は到達レベルの素価格 ×10。', MILESTONES.map(function(def){
      var u = UPG_BY_ID[def.upg];
      var owned = !!(state.ms && state.ms[def.id]);
      var reached = (state.lv[def.upg] || 0) >= def.need;
      var meta = '対象：' + u.name + ' Lv.' + def.need + ' 到達 ・ 価格 約' + sciOfLog(msLogOf(def)) + ' しずく ・ 効果：' + u.name + 'の生産 ×' + def.mult;
      return wRow(def.name, meta, msDesc(def), owned, owned ? '受けた' : (reached ? '到達済み・未入手' : '未到達'));
    }).join(''));
    /* 実績（カテゴリ別） */
    ACH_CATS.forEach(function(cat){
      var rows = ACHS.filter(function(a){ return a.cat === cat.id; });
      html += wSection('実績 ― ' + cat.label, rows.length + ' 種', 'ボーナスはカテゴリ共通：' + (cat.logBonus ? '全生産の対数 +' + cat.logBonus + '（1段ごと）' : (BONUS_LABEL[cat.bonus.type] || cat.bonus.type) + ' +' + cat.bonus.pct + '%（1段ごと）') + '。実績は自然転輪しても消えない。', rows.map(function(a){
        var meta = achNeedText(a);
        var bt = achBonusText(a);
        if(bt) meta += ' ・ ' + bt;
        return wRow(a.name, meta, '', !!state.ach[a.id], state.ach[a.id] ? '達成' : '未達成');
      }).join(''));
    });
    /* 根の力 */
    var flat = treeRowsFlat();
    html += wSection('根の力（大樹ツリー）', flat.length + ' ノード', '森の核で解放する永続の力。「兆し」の枝・果実園の枝・層の枝も含む全ノード。', flat.map(function(n){
      var req = (n.req && n.req.length) ? n.req.map(function(r){ return TREE[r] ? TREE[r].name : r; }).join(' ／ ') : 'なし';
      return wRow(n.name, 'コスト 森の核 ' + n.cost + ' 個 ・ 前提：' + req, n.desc, !!state.tree[n.id], state.tree[n.id] ? '解放済み' : '未解放');
    }).join(''));
    /* 天井ツリー */
    html += wSection('天井ツリー', CEILTREE.length + ' ノード', '森が旧き天井へ近づくと姿を見せる枝。コストは森の核。', CEILTREE.map(function(n){
      var req = (n.req && n.req.length) ? n.req.map(function(r){ return CEILTREE_BY_ID[r] ? CEILTREE_BY_ID[r].name : r; }).join(' ／ ') : 'なし';
      var owned = !!(state.ceiltree && state.ceiltree[n.id]);
      return wRow(n.name, 'コスト 森の核 ' + n.cost + ' 個 ・ 前提：' + req + ' ・ 出現条件：' + n.revealText, n.desc, owned, owned ? '解放済み' : '未解放');
    }).join(''));
    /* 原初掌握： the second-layer catalog is itself a spoiler —
       before the primal discovery (stats.primalDiscovered) the
       section does not exist in the wiki at all, not even as a
       title. (The abolished 天井ツリー catalog above is the known
       exception and stays as-is.) */
    if(state.stats && state.stats.primalDiscovered){
      html += wSection('原初掌握（第二層ツリー）', MTREE.length + ' ノード', '上限突破の先にある第二層。コストは第二層の通貨。', MTREE.map(function(n){
        var req = (n.req && n.req.length) ? n.req.map(function(r){ return MTREE_BY_ID[r] ? MTREE_BY_ID[r].name : r; }).join(' ／ ') : 'なし';
        var owned = !!(state.mtree && state.mtree[n.id]);
        return wRow(n.name, 'コスト ' + n.cost + ' 個 ・ 前提：' + req, n.desc, owned, owned ? '解放済み' : '未解放');
      }).join(''));
    }
    host.innerHTML = named(html);
    applyWikiFilter();
    renderGrowthChart();
    renderPriceChart();
    renderTreeChart();
  }
  function applyWikiFilter(){
    var input = $('wikiSearch');
    var q = input ? input.value.trim() : '';
    document.querySelectorAll('#wikiBody .wrow').forEach(function(r){
      var okQ = !q || r.textContent.indexOf(q) !== -1;
      var okO = !wikiOwnedOnly || r.getAttribute('data-owned') === '1';
      r.style.display = (okQ && okO) ? '' : 'none';
    });
    document.querySelectorAll('#wikiBody .wiki-sec').forEach(function(sec){
      var any = false;
      sec.querySelectorAll('.wrow').forEach(function(r){ if(r.style.display !== 'none') any = true; });
      sec.style.display = any ? '' : 'none';
    });
  }
  /* ---- growth curve: base scenario, computed in log space ---- */
  var WIKI_LEVELS = [1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000];
  function wikiMsMultAt(upgId, L){
    var m = 1;
    MS_TABLE.forEach(function(t){
      if(t.upg !== upgId) return;
      t.steps.forEach(function(s){ if(L >= s[0]) m *= 2; });
    });
    return m;
  }
  function wikiGrowthPoints(){
    return WIKI_LEVELS.map(function(L){
      var logs = [];
      UPGRADES.forEach(function(u){
        var n = Math.min(L, u.max || Infinity);
        if(n <= 0) return;
        logs.push(Math.log10(u.base) + n * Math.log10(u.growth) - Math.log10(u.growth - 1) + Math.log10(1 - Math.pow(u.growth, -n)));
      });
      var mx = Math.max.apply(null, logs), sum = 0;
      logs.forEach(function(x){ sum += Math.pow(10, x - mx); });
      var lv = function(id){ return Math.min(L, UPG_BY_ID[id].max || Infinity); };
      var base = lv('spirit') * wikiMsMultAt('spirit', lv('spirit')) + lv('starspirit') * 8 * wikiMsMultAt('starspirit', lv('starspirit'));
      var psLog = -Infinity;
      if(base > 0){
        var pct = 1 + lv('roots') * 0.25 * wikiMsMultAt('roots', lv('roots')) + lv('mycelium') * 0.12 * wikiMsMultAt('mycelium', lv('mycelium'));
        var all = (1 + lv('crystal') * 0.20 * wikiMsMultAt('crystal', lv('crystal'))) * (1 + lv('sunres') * 0.15 * wikiMsMultAt('sunres', lv('sunres')));
        psLog = Math.log10(base) + Math.log10(pct) + Math.log10(all);
      }
      return { L: L, costLog: mx + Math.log10(sum), psLog: psLog };
    }).filter(function(p){ return isFinite(p.psLog); });
  }
  function renderGrowthChart(){
    var host = $('growthChart');
    if(!host) return;
    var pts = wikiGrowthPoints();
    var curX = bnLog10(state.stats.totalDew); if(curX === -Infinity) curX = 0;
    var curY = bnLog10(perSecond()); if(curY === -Infinity) curY = 0;
    var Wd = 660, Ht = 380, pl = 48, pr = 16, pTop = 18, pb = 36;
    var xMax = Math.max(60, Math.ceil((Math.max(pts[pts.length - 1].costLog, curX) + 10) / 50) * 50);
    var yStep = 50;
    var yMax = Math.max(20, Math.ceil((Math.max(pts[pts.length - 1].psLog, curY) + 5) / yStep) * yStep);
    if(yMax <= 100) yStep = 20;
    var X = function(v){ return pl + (v / xMax) * (Wd - pl - pr); };
    var Y = function(v){ return Ht - pb - (v / yMax) * (Ht - pTop - pb); };
    var s = '<svg class="wiki-chart" viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="雫の成長曲線：横軸は累計投資しずくの桁、縦軸は毎秒生産の桁">';
    for(var gx = 0; gx <= xMax; gx += 50){
      s += '<line class="grid" x1="' + X(gx) + '" y1="' + pTop + '" x2="' + X(gx) + '" y2="' + (Ht - pb) + '"/>';
      s += '<text class="axis" x="' + X(gx) + '" y="' + (Ht - pb + 18) + '" text-anchor="middle">e' + gx + '</text>';
    }
    for(var gy = 0; gy <= yMax; gy += yStep){
      s += '<line class="grid" x1="' + pl + '" y1="' + Y(gy) + '" x2="' + (Wd - pr) + '" y2="' + Y(gy) + '"/>';
      s += '<text class="axis" x="' + (pl - 6) + '" y="' + (Y(gy) + 4) + '" text-anchor="end">e' + gy + '</text>';
    }
    s += '<text class="axis" x="' + ((pl + Wd - pr) / 2) + '" y="' + (Ht - 4) + '" text-anchor="middle">累計投資しずく（桁）</text>';
    s += '<text class="axis" x="14" y="' + ((pTop + Ht - pb) / 2) + '" text-anchor="middle" transform="rotate(-90 14 ' + ((pTop + Ht - pb) / 2) + ')">毎秒生産（桁）</text>';
    var d = pts.map(function(p, i){ return (i ? 'L' : 'M') + X(p.costLog).toFixed(1) + ' ' + Y(p.psLog).toFixed(1); }).join(' ');
    s += '<path class="curve" d="' + d + '"/>';
    pts.forEach(function(p){
      if([10, 50, 200, 1000].indexOf(p.L) === -1) return;
      s += '<circle cx="' + X(p.costLog) + '" cy="' + Y(p.psLog) + '" r="3" fill="var(--emerald)"/>';
      s += '<text class="ptlab" x="' + (X(p.costLog) + 6) + '" y="' + (Y(p.psLog) - 6) + '">全強化 Lv.' + p.L + '</text>';
    });
    s += '<circle class="cdot" cx="' + X(curX) + '" cy="' + Y(curY) + '" r="6"/>';
    var labX = Math.min(X(curX) + 10, Wd - 130), labAnchor = 'start';
    s += '<text class="clab" x="' + labX + '" y="' + Math.max(Y(curY) - 10, 14) + '" text-anchor="' + labAnchor + '">今の' + playerName() + '（e' + curX.toFixed(1) + ' ／ 毎秒 e' + curY.toFixed(1) + '）</text>';
    s += '</svg>';
    host.innerHTML = s;
    var cap = $('growthCaption');
    if(cap) cap.textContent = '今の' + playerName() + '：生涯の累計生産 ' + sciOfLog(curX) + ' しずく ・ 現在の毎秒生産 ' + fmt(perSecond()) + ' しずく。素の曲線の到達点（全強化 Lv.1000 そろい）は累計投資 約' + sciOfLog(pts[pts.length - 1].costLog) + ' しずくで毎秒 約' + sciOfLog(pts[pts.length - 1].psLog) + ' しずく——その先は恵み・ツリー・実績・生産指数が運ぶ領域よ。';
  }
  /* ---- blessing price curve: price digit (log10) in price order ---- */
  function renderPriceChart(){
    var host = $('priceChart');
    if(!host) return;
    var once = ONCE.map(function(def){ return onceLogOf(def); }).sort(function(a, b){ return a - b; });
    var ms = MILESTONES.map(function(def){ return msLogOf(def); }).sort(function(a, b){ return a - b; });
    var Wd = 660, Ht = 340, pl = 48, pr = 16, pTop = 18, pb = 36;
    var xMax = Math.max(once.length, ms.length);
    var yTop = Math.max(once[once.length - 1], ms[ms.length - 1]);
    var yMax = Math.max(50, Math.ceil((yTop + 10) / 50) * 50);
    var X = function(v){ return pl + (v / xMax) * (Wd - pl - pr); };
    var Y = function(v){ return Ht - pb - (v / yMax) * (Ht - pTop - pb); };
    var s = '<svg class="wiki-chart" viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="恵みの価格の推移：横軸は価格順の通し番号、縦軸は価格の桁">';
    for(var gy = 0; gy <= yMax; gy += 50){
      s += '<line class="grid" x1="' + pl + '" y1="' + Y(gy) + '" x2="' + (Wd - pr) + '" y2="' + Y(gy) + '"/>';
      s += '<text class="axis" x="' + (pl - 6) + '" y="' + (Y(gy) + 4) + '" text-anchor="end">e' + gy + '</text>';
    }
    for(var gx = 0; gx <= xMax; gx += 20){
      s += '<line class="grid" x1="' + X(gx) + '" y1="' + pTop + '" x2="' + X(gx) + '" y2="' + (Ht - pb) + '"/>';
      s += '<text class="axis" x="' + X(gx) + '" y="' + (Ht - pb + 18) + '" text-anchor="middle">' + gx + '</text>';
    }
    s += '<text class="axis" x="' + ((pl + Wd - pr) / 2) + '" y="' + (Ht - 4) + '" text-anchor="middle">価格順の通し番号</text>';
    s += '<text class="axis" x="14" y="' + ((pTop + Ht - pb) / 2) + '" text-anchor="middle" transform="rotate(-90 14 ' + ((pTop + Ht - pb) / 2) + ')">価格（桁）</text>';
    var d = once.map(function(v, i){ return (i ? 'L' : 'M') + X(i + 1).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
    s += '<path class="curve" d="' + d + '"/>';
    ms.forEach(function(v, i){
      s += '<circle class="mdot" cx="' + X(i + 1).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="2.6"/>';
    });
    s += '<text class="ptlab" x="' + (X(once.length) - 4) + '" y="' + (Y(once[once.length - 1]) - 8) + '" text-anchor="end">一度きりの恵み ' + once.length + '種（最高 e' + Math.round(once[once.length - 1]) + '）</text>';
    s += '<text class="ptlab" x="' + (X(ms.length) - 4) + '" y="' + (Y(ms[ms.length - 1]) + 16) + '" text-anchor="end">節目の恵み ' + ms.length + '種（最高 e' + Math.round(ms[ms.length - 1]) + '）</text>';
    s += '</svg>';
    host.innerHTML = s;
    var cap = $('priceCaption');
    if(cap) cap.textContent = '一度きりの恵みは ' + sciOfLog(once[0]) + ' しずくから ' + sciOfLog(once[once.length - 1]) + ' しずくまで、節目の恵みは ' + sciOfLog(ms[0]) + ' から ' + sciOfLog(ms[ms.length - 1]) + ' しずくまで分布しているわ。中央値（' + Math.ceil(once.length / 2) + ' 番目）は ' + sciOfLog(once[Math.floor(once.length / 2)]) + ' しずくよ。';
  }
  /* ---- tree cumulative cost: cores spent unlocking cheapest-first ---- */
  function renderTreeChart(){
    var host = $('treeChart');
    if(!host) return;
    var flat = treeRowsFlat();
    var sorted = flat.slice().sort(function(a, b){ return a.cost - b.cost; });
    var total = 0, ownedCost = 0;
    var pts = sorted.map(function(n, i){
      total += n.cost;
      if(state.tree[n.id]) ownedCost += n.cost;
      return { n: i + 1, cum: total };
    });
    var ownedCount = flat.filter(function(n){ return !!state.tree[n.id]; }).length;
    var Wd = 660, Ht = 320, pl = 56, pr = 16, pTop = 18, pb = 36;
    var xMax = pts.length;
    var yMax = Math.ceil(total / 1000) * 1000;
    var yStep = yMax > 4000 ? 1000 : 500;
    var X = function(v){ return pl + (v / xMax) * (Wd - pl - pr); };
    var Y = function(v){ return Ht - pb - (v / yMax) * (Ht - pTop - pb); };
    var s = '<svg class="wiki-chart" viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="ツリーの累積コスト：横軸は解放ノード数、縦軸は森の核の累積コスト">';
    for(var gy = 0; gy <= yMax; gy += yStep){
      s += '<line class="grid" x1="' + pl + '" y1="' + Y(gy) + '" x2="' + (Wd - pr) + '" y2="' + Y(gy) + '"/>';
      s += '<text class="axis" x="' + (pl - 6) + '" y="' + (Y(gy) + 4) + '" text-anchor="end">' + gy.toLocaleString('ja-JP') + '</text>';
    }
    for(var gx = 0; gx <= xMax; gx += 20){
      s += '<line class="grid" x1="' + X(gx) + '" y1="' + pTop + '" x2="' + X(gx) + '" y2="' + (Ht - pb) + '"/>';
      s += '<text class="axis" x="' + X(gx) + '" y="' + (Ht - pb + 18) + '" text-anchor="middle">' + gx + '</text>';
    }
    s += '<text class="axis" x="' + ((pl + Wd - pr) / 2) + '" y="' + (Ht - 4) + '" text-anchor="middle">解放ノード数（安い順）</text>';
    s += '<text class="axis" x="14" y="' + ((pTop + Ht - pb) / 2) + '" text-anchor="middle" transform="rotate(-90 14 ' + ((pTop + Ht - pb) / 2) + ')">累積コスト（森の核）</text>';
    var d = pts.map(function(p, i){ return (i ? 'L' : 'M') + X(p.n).toFixed(1) + ' ' + Y(p.cum).toFixed(1); }).join(' ');
    s += '<path class="curve-gold" d="' + d + '"/>';
    s += '<circle class="cdot" cx="' + X(ownedCount) + '" cy="' + Y(ownedCost) + '" r="6"/>';
    var labX = Math.min(X(ownedCount) + 10, Wd - 190);
    s += '<text class="clab" x="' + labX + '" y="' + Math.max(Y(ownedCost) - 10, 14) + '">今の' + playerName() + '（' + ownedCount + ' ノード ／ ' + ownedCost.toLocaleString('ja-JP') + ' 個分）</text>';
    s += '<text class="ptlab" x="' + (X(xMax) - 4) + '" y="' + (Y(total) - 8) + '" text-anchor="end">全 ' + xMax + ' ノード ＝ ' + total.toLocaleString('ja-JP') + ' 個</text>';
    s += '</svg>';
    host.innerHTML = s;
    var cap = $('treeCaption');
    if(cap) cap.textContent = '根の力は全 ' + xMax + ' ノードで合計 ' + total.toLocaleString('ja-JP') + ' 個の森の核が必要よ。今の' + playerName() + 'は ' + ownedCount + ' ノード解放済みで、使った核は ' + ownedCost.toLocaleString('ja-JP') + ' 個分（全体の ' + (total ? Math.round(ownedCost / total * 1000) / 10 : 0) + '%）。一番高いノードは ' + sorted[sorted.length - 1].name + '（' + sorted[sorted.length - 1].cost + ' 個）よ。';
  }
  (function initWiki(){
    var search = $('wikiSearch');
    if(search) search.addEventListener('input', applyWikiFilter);
    var bAll = $('wikiShowAll'), bOwn = $('wikiShowOwned');
    if(bAll) bAll.addEventListener('click', function(){ wikiOwnedOnly = false; bAll.classList.add('active'); if(bOwn) bOwn.classList.remove('active'); applyWikiFilter(); });
    if(bOwn) bOwn.addEventListener('click', function(){ wikiOwnedOnly = true; bOwn.classList.add('active'); if(bAll) bAll.classList.remove('active'); applyWikiFilter(); });
  })();

  /* ================= tabs & help navigation ================= */
  function switchTab(name){
    document.querySelectorAll('.tabs button').forEach(function(x){
      x.classList.toggle('active', x.getAttribute('data-tab') === name);
    });
    document.querySelectorAll('.tabpage').forEach(function(p){ p.classList.remove('active'); });
    var page = $('page-' + name);
    if(page) page.classList.add('active');
    /* Opening a tab means the player has seen its items: that
       category's 新規 badges clear (the log entry stays). */
    if(name === 'shop') clearNews(SHOP_NEWS_PREFIXES);
    if(name === 'asc') clearNews(ASC_NEWS_PREFIXES);
    if(name === 'ach') renderAchievements();
    if(name === 'wiki') renderWiki();
    if(name === 'asc') renderTree();
    if(name === 'stats') renderStats();
  }
  document.querySelectorAll('.tabs button').forEach(function(b){
    b.addEventListener('click', function(){ switchTab(b.getAttribute('data-tab')); });
  });

  /* ================= taskbar & panel drawer =================
     The menu is a taskbar pinned to the bottom of the screen: its
     items （購入・蜂・土壌・果実園・鳥・蔦・自然転輪） are always
     visible, like a desktop taskbar. There are no move links
     anymore — tapping an item slides a drawer in from the right
     holding that item's OPERATION PANEL ITSELF, and the operation
     completes inside the drawer while the main tap screen stays
     underneath. Tapping outside the drawer (the backdrop), its
     close button, or the open item again closes it and returns
     to the tap screen. The taskbar itself is never hidden: the
     drawer and backdrop stop above it.
     The panels are the original DOM nodes with their original
     ids, listeners and render functions — this section only moves
     them into the drawer panes at startup, so every number and
     behaviour is unchanged; only where a panel lives and how it
     opens has changed. The old long-scroll tab pages for the shop
     and ascension are emptied by the move and removed.
     Layer items mirror the layer cards — shown only while that
     layer is unlocked, using the same predicates the cards
     themselves use, so a still-hidden layer is never named here.
     syncTaskbar() runs inside refresh() behind a signature guard,
     so the per-frame refresh costs nothing while no unlock state
     changes. */
  (function relocatePanels(){
    function moveInto(el, parent){ if(el && parent) parent.appendChild(el); }
    moveInto($('shopUpgrades'), $('pane-shop'));
    moveInto($('shopOnce'), $('pane-shop'));
    moveInto($('beeCard'), $('pane-bee'));
    moveInto($('soilCard'), $('pane-soil'));
    moveInto($('fruitBox'), $('fruitPaneSlot'));
    moveInto($('birdCard'), $('pane-bird'));
    moveInto($('vineCard'), $('pane-vine'));
    var ascPage = $('page-asc'), paneAsc = $('pane-asc');
    if(ascPage && paneAsc){ while(ascPage.firstChild) paneAsc.appendChild(ascPage.firstChild); }
    var shopPage = $('page-shop');
    if(shopPage && shopPage.parentNode) shopPage.parentNode.removeChild(shopPage);
    if(ascPage && ascPage.parentNode) ascPage.parentNode.removeChild(ascPage);
  })();
  var taskSig = null;
  var openPanelKey = null;
  function syncTaskbar(){
    var b = beeUnlocked(), s = soilUnlocked(), f = fruitUnlocked(), d = birdUnlocked(), v = vineUnlocked();
    var sig = (b?1:0) + '|' + (s?1:0) + '|' + (f?1:0) + '|' + (d?1:0) + '|' + (v?1:0);
    if(sig === taskSig) return;
    taskSig = sig;
    $('taskBee').style.display = b ? '' : 'none';
    $('taskSoil').style.display = s ? '' : 'none';
    $('taskFruit').style.display = f ? '' : 'none';
    $('taskBird').style.display = d ? '' : 'none';
    $('taskVine').style.display = v ? '' : 'none';
    /* if the open pane belongs to a layer that just locked again
       (e.g. an ascension returned it to the forest), close up */
    var unlocked = { bee:b, soil:s, fruit:f, bird:d, vine:v };
    if(openPanelKey && unlocked.hasOwnProperty(openPanelKey) && !unlocked[openPanelKey]) closePanelDrawer();
  }
  var panelDrawerEl = $('panelDrawer');
  var panelBackdropEl = $('panelBackdrop');
  var panelTitleEl = $('panelDrawerTitle');
  var panelBodyEl = $('panelDrawerBody');
  function openPanel(key){
    if(!panelDrawerEl) return;
    if(openPanelKey === key && panelDrawerEl.classList.contains('open')){ closePanelDrawer(); return; }
    openPanelKey = key;
    document.querySelectorAll('.drawer-pane').forEach(function(p){ p.classList.toggle('active', p.id === 'pane-' + key); });
    document.querySelectorAll('.task-btn').forEach(function(btn){
      var on = btn.getAttribute('data-panel') === key;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    var pane = $('pane-' + key);
    if(pane && panelTitleEl) panelTitleEl.textContent = pane.getAttribute('data-title') || '';
    if(panelBodyEl) panelBodyEl.scrollTop = 0;
    panelDrawerEl.classList.add('open');
    panelDrawerEl.setAttribute('aria-hidden', 'false');
    if(panelBackdropEl){ panelBackdropEl.classList.add('open'); panelBackdropEl.setAttribute('aria-hidden', 'false'); }
    document.body.style.overflow = 'hidden';
    /* opening a panel means the player has seen its items: that
       category's 新規 badges clear (the log entry stays), the
       same rule the old tabs applied */
    if(key === 'shop') clearNews(SHOP_NEWS_PREFIXES);
    if(key === 'asc'){ clearNews(ASC_NEWS_PREFIXES); renderTree(); }
    if(key === 'bee') clearNewsAt('panel:bee');
    if(key === 'soil'){ clearNewsAt('panel:soil'); renderSoil(true); }
    if(key === 'fruit'){ clearNewsAt('panel:fruit'); renderFruit(true); }
    if(key === 'bird'){ clearNewsAt('panel:bird'); renderBird(true); }
    if(key === 'vine'){ clearNewsAt('panel:vine'); renderVine(true); }
  }
  function closePanelDrawer(){
    if(!panelDrawerEl) return;
    openPanelKey = null;
    panelDrawerEl.classList.remove('open');
    panelDrawerEl.setAttribute('aria-hidden', 'true');
    if(panelBackdropEl){ panelBackdropEl.classList.remove('open'); panelBackdropEl.setAttribute('aria-hidden', 'true'); }
    document.querySelectorAll('.task-btn').forEach(function(btn){
      btn.classList.remove('active');
      btn.setAttribute('aria-expanded', 'false');
    });
    var treeSc = $('treeScreen');
    if(!(treeSc && treeSc.classList.contains('open'))) document.body.style.overflow = '';
  }
  document.querySelectorAll('.task-btn').forEach(function(btn){
    btn.addEventListener('click', function(){ openPanel(btn.getAttribute('data-panel')); });
  });
  var panelCloseEl = $('panelDrawerClose');
  if(panelCloseEl) panelCloseEl.addEventListener('click', function(){ closePanelDrawer(); });
  if(panelBackdropEl) panelBackdropEl.addEventListener('click', function(){ closePanelDrawer(); });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && panelDrawerEl && panelDrawerEl.classList.contains('open')) closePanelDrawer();
  });
  /* the full-screen tree opens from inside the ascension pane:
     hand the screen over to it instead of stacking the drawer */
  var treeOpenEl = $('treeOpen');
  if(treeOpenEl) treeOpenEl.addEventListener('click', function(){ closePanelDrawer(); });

  /* ---- Explanation popup: the (?) buttons and the tappable items
     wired below open the matching help section as a modal, right
     where the player is — no jump to the help tab, so the open
     panel, the active tab and every scroll position survive. The
     popup's text is cloned live from the help tab's own sections,
     so it can never drift from the help page; the gated sections
     keep their spoiler gates because the clone copies whatever the
     help tab itself would show (renderHelp runs first). The wrap
     is the usual .modal-wrap, layered above the
     drawer and the tree screen, so while the popup is up nothing
     behind it can be tapped; closing it hands control straight
     back. Display and navigation only — no numbers, no saves. ---- */
  function stripCloneIds(node){
    if(node.removeAttribute) node.removeAttribute('id');
    Array.prototype.forEach.call(node.children || [], stripCloneIds);
  }
  function openHelpPopup(anchorId){
    var sec = $(anchorId);
    var popup = $('helpPopup');
    if(!sec || !popup) return;
    /* beta.40: renderHelp runs for every section now, not just the
       ceiling/vine — the gates (gateCap/gateL2 fragments, the vine
       cycle word, the ceiling body) live on inline display set by
       renderHelp, and the clone must copy exactly the gated state
       the help tab itself would show. */
    renderHelp(true);
    var titleEl = sec.querySelector('h2');
    $('helpPopupTitle').textContent = titleEl ? titleEl.textContent : 'ヘルプ';
    var body = $('helpPopupBody');
    body.innerHTML = '';
    var catBody = sec.querySelector('.help-cat-body');
    Array.prototype.forEach.call(catBody ? catBody.children : sec.children, function(ch){
      if(ch.tagName === 'H2') return;
      var clone = ch.cloneNode(true);
      stripCloneIds(clone);
      body.appendChild(clone);
    });
    /* beta.40: inside the popup every word starts expanded — the
       same full read the old popup gave when it showed the whole
       section at once. Each word head still toggles in place (the
       delegated accordion listener below covers the clones, and
       the JS-filled ceiling words too). A gated word keeps its
       inline display:none through the clone, so expansion here
       can never unfold a spoiler into view. */
    body.querySelectorAll('.help-word').forEach(function(w){
      w.classList.add('open');
      w.classList.remove('s-open');
      var wh = w.querySelector('.help-word-head');
      if(wh) wh.setAttribute('aria-expanded', 'true');
    });
    /* Help text goes through the same {PlayerName} substitution as
       every other screen (the help tab's own static text is rendered
       from these same sections). */
    body.innerHTML = named(body.innerHTML);
    var modalEl = popup.querySelector('.modal');
    if(modalEl) modalEl.scrollTop = 0;
    popup.classList.add('open');
  }
  function closeHelpPopup(){
    var popup = $('helpPopup');
    if(popup) popup.classList.remove('open');
  }
  /* Rows whose explanation already lives in a help section open
     that section's popup when tapped anywhere except their action
     button (the button keeps its own job).
     Purchase-tab rows pass { noRowTap:true } (v3.6.6): their help
     opens ONLY from the section's dedicated (?) button, never from
     a row tap — row taps during a buying spree kept opening the
     explanation by accident, even with the v3.6.1 purchase-area
     guard below, so the row wiring itself is skipped for them.
     Their purchase buttons are untouched and keep their own job. */
  function rowHelpTap(row, btn, anchorId, opts){
    if(!row) return;
    if(opts && opts.noRowTap) return;
    row.classList.add('has-help');
    var bodyEl = row.querySelector('.body');
    if(bodyEl){
      bodyEl.setAttribute('role', 'button');
      bodyEl.setAttribute('tabindex', '0');
      bodyEl.addEventListener('keydown', function(e){
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openHelpPopup(anchorId); }
      });
    }
    /* Purchase-area taps must never open this popup (v3.6.1).
       The old guard only recognised a tap whose event target sat
       inside the button — but a tap that means "buy" often is not
       one: a button that just turned disabled (dew ran short
       mid-spree) swallows its own click, so the tap lands on the
       row itself; a press that slips a few px off the button, or
       starts on it while a refresh shifts it (the 強化後 line
       toggling underneath), has its click retargeted to the row
       the same way. Every one of those opened the explanation
       instead of buying, even on a plain tap. So the row now
       remembers where the press began, and the click is tested
       three ways — its target chain, its landing point, and the
       press that produced it — against the button and a small
       margin around it (the slip zone: the row's gap and edge).
       A purchase-area tap is swallowed here; the button's own
       click handler is untouched, so buying works exactly as
       before. Taps on the text body still open the popup, as
       does the dedicated (?) button. (Purchase-tab rows no
       longer reach this wiring at all — see noRowTap above.) */
    var pressBtnAt = 0, pressBtnNear = false;
    function hitsBtn(t){
      while(t && t !== row){ if(btn && t === btn) return true; t = t.parentNode; }
      return false;
    }
    function nearBtn(x, y){
      if(!btn || typeof x !== 'number' || typeof y !== 'number') return false;
      var r = btn.getBoundingClientRect();
      if(!r.width && !r.height) return false;
      var m = 16;
      return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
    }
    if(btn){
      row.addEventListener('pointerdown', function(e){
        pressBtnAt = Date.now();
        pressBtnNear = hitsBtn(e.target) || nearBtn(e.clientX, e.clientY);
      });
    }
    row.addEventListener('click', function(e){
      var fromBtn = hitsBtn(e.target) || nearBtn(e.clientX, e.clientY) ||
        (pressBtnNear && (Date.now() - pressBtnAt) < 1500);
      pressBtnNear = false;
      if(fromBtn) return;
      openHelpPopup(anchorId);
    });
  }
  document.querySelectorAll('.helpbtn').forEach(function(b){
    b.addEventListener('click', function(e){
      e.stopPropagation();
      openHelpPopup(b.getAttribute('data-help'));
    });
  });
  /* beta.40: help accordion toggles. One delegated listener, so
     the words renderHelp fills into the ceiling section later and
     the clones inside the explanation popup toggle exactly like
     the static ones. Toggling only flips the .open class and
     aria-expanded — the state lives in the live DOM alone and is
     never written to the save. A gated element's inline
     display:none is untouched by this, so a spoiler stays hidden
     no matter which classes its word or section carries. */
  document.addEventListener('click', function(e){
    var t = e.target;
    if(!t || !t.closest) return;
    var catHead = t.closest('.help-cat-head');
    if(catHead){
      var sec = catHead.closest('.helpsec');
      if(sec) catHead.setAttribute('aria-expanded', sec.classList.toggle('open') ? 'true' : 'false');
      return;
    }
    var wordHead = t.closest('.help-word-head');
    if(wordHead){
      var w = wordHead.closest('.help-word');
      if(w) wordHead.setAttribute('aria-expanded', w.classList.toggle('open') ? 'true' : 'false');
    }
  });
  var helpPopupEl = $('helpPopup');
  if(helpPopupEl){
    $('helpPopupClose').addEventListener('click', closeHelpPopup);
    helpPopupEl.addEventListener('click', function(ev){ if(ev.target === helpPopupEl) closeHelpPopup(); });
  }
  /* Escape closes the popup before the drawer underneath sees it
     (capture phase, so the drawer's own Escape handler never runs
     while a popup is up). */
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && helpPopupEl && helpPopupEl.classList.contains('open')){
      e.stopPropagation();
      closeHelpPopup();
    }
  }, true);
  /* HUD stat tiles that have a matching help section (the layered
     systems: 受粉した花・土壌の深さ・さえずりの蓄積） open its
     popup. The plain resource tiles have no help text of their own
     and stay display-only. */
  document.querySelectorAll('.stat[data-help]').forEach(function(t){
    t.addEventListener('click', function(){ openHelpPopup(t.getAttribute('data-help')); });
    t.addEventListener('keydown', function(e){
      if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openHelpPopup(t.getAttribute('data-help')); }
    });
  });
  /* Achievement rows and the received-blessings list hold no
     buttons of their own, so a tap anywhere on them opens the
     matching section's popup. */
  var achListEl = $('achList');
  if(achListEl) achListEl.addEventListener('click', function(){ openHelpPopup('help-ach'); });

  /* ---- Help search: the wiki's pattern — one input, the sections
     filtered by whether their text contains the keyword, and an
     empty state when nothing matches. ---- */
  function applyHelpFilter(){
    var input = $('helpSearch');
    var q = input ? input.value.trim() : '';
    var any = false;
    document.querySelectorAll('#page-help .helpsec').forEach(function(sec){
      var ok = !q || sec.textContent.indexOf(q) !== -1;
      sec.style.display = ok ? '' : 'none';
      if(ok) any = true;
      /* beta.40: while a term is present, a matching category is
         shown expanded and, inside it, every word whose text
         contains the term is shown expanded — via the search-only
         .s-open class, kept apart from the player's own .open
         toggles. Clearing the term strips .s-open everywhere and
         the player's own open state returns exactly as it was.
         Gated elements keep renderHelp's inline display:none,
         which wins over .s-open, so a search can never unfold a
         spoiler either. */
      sec.classList.toggle('s-open', !!q && ok);
      sec.querySelectorAll('.help-word').forEach(function(w){
        w.classList.toggle('s-open', !!q && ok && w.textContent.indexOf(q) !== -1);
      });
    });
    var empty = $('helpSearchEmpty');
    if(empty){
      empty.style.display = (q && !any) ? '' : 'none';
      var term = $('helpSearchTerm');
      if(term) term.textContent = q;
    }
  }
  (function initHelpSearch(){
    var s = $('helpSearch');
    if(s) s.addEventListener('input', applyHelpFilter);
  })();
  var newsClearBtn = $('newsClearBtn');
  if(newsClearBtn) newsClearBtn.addEventListener('click', function(){
    ensureNews();
    state.news = {};
    renderNewsBadges();
    refresh();
    saveGame(true);
  });
  var fruitBoxEl = $('fruitBox');
  if(fruitBoxEl) fruitBoxEl.addEventListener('click', function(){ clearNewsAt('fruitbox'); });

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
    verEl.textContent = '森のミューズ クリッカー β v' + GAME_VERSION;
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

