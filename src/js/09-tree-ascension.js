  /* ================= ascension & tree ================= */
  function treeTotalCost(){
    var sum = 0;
    for(var tid in TREE) sum += TREE[tid].cost;
    return sum;
  }
  function renderAscInfo(){
    $('ascCores').textContent = fmt(state.cores);
    var tsEl = $('treeSummary');
    if(tsEl){
      var ownedN = 0, totalN = 0;
      for(var tid in TREE){ totalN++; if(state.tree[tid]) ownedN++; }
      tsEl.textContent = 'ツリー解放状況：' + ownedN + ' / ' + totalN + ' ノード（総コスト ' + fmt(treeTotalCost()) + ' 核）・所持している森の核 ' + fmt(state.cores) + ' 個';
    }
    var tscEl = $('tsCores');
    if(tscEl) tscEl.textContent = '森の核 ' + fmt(state.cores) + ' 個';
    var bd = coreBreakdown(capAscensionNow());
    var pend = bd.total;
    var req = ascRequirement();
    var info = '';
    if(canAscend()){
      info = coreForecastHTML(bd);
    }else{
      var pct = Math.min(100, bnLog10(state.run.dew) === -Infinity ? 0 : Math.pow(10, bnLog10(state.run.dew) - 8) * 100);
      info = '自然転輪には、この周回で <b>1億（' + fmt(req) + '）しずく</b> の生産が必要よ（現在：' + fmt(state.run.dew) + ' ／ ' + fmt(req) + '、' + pct.toFixed(1) + '%）。' + coreForecastHTML(bd);
    }
    if(!state.limitBroken && bnLog10(state.run.dew) >= 200){
      if(capRevealed()){
        info += '<br>……それと、森のざわめきが強くなってきてる。生産が <b>e250</b> を超えると臨界が始まって、森は止まらなくなるわ。<b>旧き天井（約1.8e308）</b>に届いた周回は、無秩序の自然に呑まれて強制自然転輪になるの。核は通常の計算で得られるし、カンストのたびに謎の通貨も手に入るわ。';
      }else{
        info += '<br>……それと、森のざわめきが、少しずつ強くなってきてる気がするの。うまく言えないけど……気のせいかもしれないわ。';
      }
    }
    if(state.limitBroken){
      info += '<br><b>原初回帰済み</b>：無秩序の自然はもう制御下よ。天井を超えて、どこまでも生産を伸ばせるわ。';
      var mysPend = pendingMystery();
      if(mysPend > 0){
        info += '<br>この周回は旧き天井を超えているわ。今自然転輪すると、超えた分に応じて <b>原初の核 +' + fmt(mysPend) + '</b> も得られるの（天井を10桁超えるごとに +1 増えて、「混沌の実り」などの +1 も乗るわ）。';
      }else{
        info += '<br>原初の核の供給は止まらないわ：旧き天井（約1.8e308）を超えた状態で自然転輪すると、超えた分に応じて原初の核も得られるの。';
      }
    }
    var cdLeft = ascCooldownLeft();
    if(cdLeft > 0){
      var cdSec = Math.ceil(cdLeft / 1000);
      var cdTxt = Math.floor(cdSec / 60) + '分' + (cdSec % 60) + '秒';
      info += '<br><b>自然転輪の間隔</b>：儀式のあとは森が落ち着くまで待つ時間があるの。次の自然転輪まで <b>あと ' + cdTxt + '</b>（間隔は ' + Math.round(ascCooldownMs() / 60000) + '分' + (state.limitBroken ? '・第二層の「還帰の調律」で短縮できるわ' : '') + '）。';
    }
    if(ceilingHoldActive() && bnCmp(state.run.dew, CAP_BN) >= 0){
      info += '<br>……森は旧き天井に届いて、静かに止まっているわ。これ以上は、もう伸びない。けれど、恵みの中に、まだ手を伸ばせる何かが残っていたはず。あれが、この止まった森を動かす鍵なのかもしれない。';
    }
    var infoNamed = named(info);
    setHtmlIf($('ascInfo'), infoNamed);
    $('ascendBtn').disabled = !canAscend();
    renderEvTree();
    renderMystery();
    renderPtreeCard();
  }
  function renderAsc(){ renderAscInfo(); renderTree(); }

  /* ---- List-style trees (ceiling / mystery): rendered as
     shop-like rows inside the ascension tab. Signature guards keep
     the 250ms refresh loop from churning the DOM. ---- */
  function treeRowHTML(n, opts){
    var owned = opts.owned;
    var locked = !owned && !n.req.every(function(r){ return opts.ownedMap[r]; });
    var afford = opts.balance >= n.cost;
    var name = opts.hideInfo ? '？？？' : named(n.name);
    var desc = opts.hideInfo ? '効果は分からない。名も、力も、まだ伏せられている。' : named(n.desc);
    var costTxt = opts.currencyLabel + ' ' + n.cost;
    var btnTxt = owned ? '解放済み' : locked ? '前提が未解放' : (costTxt + ' で解放');
    /* Bulk unlock replaces the plain unlock button: while
       prerequisites are missing, the row's one button IS the
       chain purchase (see buyTreeChain) — same place, same look,
       it just walks the whole road instead of one step. */
    var chainPlan = null;
    if(!owned && locked && opts.byId && !opts.hideInfo){
      var plan = treeChainPlan(opts.byId, opts.ownedMap, n.id, opts.revealedFn || null);
      if(plan.chain.length > 1 && !plan.blocked) chainPlan = plan;
    }
    /* A chain is all-or-nothing: if the hand cannot cover the
       chain's TOTAL, the bulk purchase cannot happen at all —
       the button says 購入できない and stays disabled (no
       part-way buying), and the row's icon greys out. */
    var chainShort = !!(chainPlan && opts.balance < chainPlan.total);
    var btnLabel = owned ? '解放済み' : (chainPlan ? (chainShort ? '購入できない' : '前提込みで解放') : '解放する');
    var btnCost = owned ? '' : (chainPlan ? (chainPlan.chain.length + ' ノード・合計 ' + opts.currencyLabel + ' ' + chainPlan.total + (chainShort ? '（あと ' + (chainPlan.total - opts.balance) + ' 個足りない）' : '')) : btnTxt);
    var btnDisabled = owned || (chainPlan ? chainShort : (locked || !afford));
    var cannot = !owned && (chainPlan ? chainShort : (locked || !afford));
    return { locked: locked, afford: afford, cannot: cannot, action: chainPlan ? 'chain' : 'buy', html:
      '<div class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="#2e7d4f" stroke-width="1.8"/><path d="M12 6.5l1.7 3.4 3.8.6-2.7 2.7.6 3.8L12 15.4 8.6 17l.6-3.8-2.7-2.7 3.8-.6z" fill="#57b87e"/></svg></div>' +
      '<div class="body"><div class="name">' + name + (owned ? '<span class="owned">解放済み</span>' : '') + (opts.isNew ? '<span class="newtag">新規</span>' : '') + '</div>' +
      '<div class="desc">' + desc + '</div></div>' +
      '<div class="btncol"><button type="button" class="buy-main"' + (btnDisabled ? ' disabled' : '') + '>' + btnLabel + '<span class="cost">' + btnCost + '</span></button></div>' };
  }
  function renderListTree(boxId, defs, ownedMap, balance, currencyLabel, hideAll, onBuy, sigExtra, newsPrefix, chainOpts){
    var box = $(boxId);
    if(!box) return;
    var sig = sigExtra + '|' + balance + '|' + defs.map(function(n){ return (ownedMap[n.id] ? '1' : '0') + (newsPrefix && state.news && state.news[newsPrefix + n.id] ? 'N' : ''); }).join('');
    if(box.getAttribute('data-sig') === sig) return;
    box.setAttribute('data-sig', sig);
    box.innerHTML = '';
    defs.forEach(function(n){
      var hide = hideAll || (n.hideUntilReveal && !state.limitBroken);
      var r = treeRowHTML(n, { owned: !!ownedMap[n.id], ownedMap: ownedMap, balance: balance, currencyLabel: currencyLabel, hideInfo: hide, isNew: !!(newsPrefix && state.news && state.news[newsPrefix + n.id]), byId: chainOpts ? chainOpts.byId : null, revealedFn: chainOpts ? chainOpts.revealed : null });
      var row = document.createElement('div');
      row.className = 'upg' + (ownedMap[n.id] ? ' done' : '') + (r.cannot ? ' cannotbuy' : '');
      row.innerHTML = r.html;
      var btn = row.querySelector('button.buy-main');
      if(r.action === 'chain' && chainOpts && chainOpts.onChainBuy) btn.addEventListener('click', function(){ chainOpts.onChainBuy(n); });
      else btn.addEventListener('click', function(){ onBuy(n); });
      rowHelpTap(row, btn, 'help-ceiling');
      box.appendChild(row);
    });
  }
  function buyListNode(ownedMap, n, pay, toastName){
    if(ownedMap[n.id]) return;
    if(!n.req.every(function(r){ return ownedMap[r]; })) return;
    if(!pay(n)) return;
    ownedMap[n.id] = true;
    announceUnlock('tree', toastName || n.name);
    fanfare();
    refresh();
    saveGame(true);
  }
  /* ---- Chain purchase （前提込みのまとめ買い）— a regular feature,
     not a cheat. Trees are permanent, so they survive ascensions;
     what repeats every run is not re-buying the tree but growing
     INTO it: a player who wants a deep node otherwise clicks the
     whole prerequisite chain one node at a time. One tap on
     「前提込みで解放」 buys the target together with every
     prerequisite it still needs, root-first in dependency order.
     It is all-or-nothing: if the hand cannot cover the chain's
     total, the bulk purchase cannot happen at all (the button
     shows 購入できない, disabled, with a greyed-out icon) —
     there is no part-way buying. Unrevealed nodes are never
     bought (a hidden branch stays hidden), exactly as if the
     player were clicking through by hand. Shared by all three
     trees; each caller supplies its defs, owned map, reveal check
     and payment. ---- */
  function treeChainOrder(byId, targetId){
    var order = [], seen = {};
    (function visit(id){
      if(seen[id]) return;
      seen[id] = 1;
      var n = byId[id];
      if(!n) return;
      n.req.forEach(visit);
      order.push(n);
    })(targetId);
    return order;
  }
  /* The still-unowned part of the chain to targetId, its total
     cost, and whether any link is still unrevealed (blocked). */
  function treeChainPlan(byId, ownedMap, targetId, revealedFn){
    var chain = treeChainOrder(byId, targetId).filter(function(n){ return !ownedMap[n.id]; });
    var total = 0;
    chain.forEach(function(n){ total += n.cost; });
    var blocked = !!revealedFn && chain.some(function(n){ return !revealedFn(n); });
    return { chain: chain, total: total, blocked: blocked };
  }
  /* ---- Bulk-unlock confirmation: one tap on a chain purchase
     can spend a whole road of currency at once, so unless the
     player has turned the confirmation off in the settings, a
     modal spells out the road first (target, node count, total
     cost). Single-node unlocks never ask. A chain whose total
     exceeds the hand never reaches this gate — it cannot be
     bought at all. ---- */
  var pendingChainBuy = null;
  function gateChainBuy(name, plan, balance, currencyLabel, run){
    if(plan.total > balance) return;
    if(!state.settings || state.settings.chainConfirm === false){ run(); return; }
    pendingChainBuy = run;
    var txt = '前提のノードも含めて、<b>' + name + '</b> まで <b>' + plan.chain.length + ' ノード</b>をまとめて解放するわ。<br>合計で <b>' + currencyLabel + ' ' + fmt(plan.total) + ' 個</b>を使うの。';
    $('chainConfirmText').innerHTML = txt;
    $('chainModal').classList.add('open');
  }
  $('chainCancel').addEventListener('click', function(){ pendingChainBuy = null; $('chainModal').classList.remove('open'); });
  $('chainConfirm').addEventListener('click', function(){
    var f = pendingChainBuy; pendingChainBuy = null;
    $('chainModal').classList.remove('open');
    if(f) f();
  });
  function buyTreeChain(byId, ownedMap, target, opts){
    if(!target || ownedMap[target.id]) return 0;
    var plan = treeChainPlan(byId, ownedMap, target.id, opts.revealed);
    if(plan.blocked || !plan.chain.length) return 0;
    /* All-or-nothing guard: when the caller supplies the current
       balance, a chain whose total exceeds it buys nothing at
       all — never a part-way prefix of the road. */
    if(typeof opts.balance === 'number' && plan.total > opts.balance) return 0;
    var bought = 0;
    for(var i = 0; i < plan.chain.length; i++){
      var n = plan.chain[i];
      if(!n.req.every(function(r){ return ownedMap[r]; })) break;
      if(!opts.pay(n)) break;
      ownedMap[n.id] = true;
      bought++;
    }
    if(!bought) return 0;
    var reached = !!ownedMap[target.id];
    if(opts.say) opts.say(bought, reached);
    toast(reached
      ? '前提込みで <b>' + (opts.nameOf ? opts.nameOf(target) : target.name) + '</b> まで ' + bought + ' ノードを解放したわ'
      : '<b>' + bought + ' ノード</b>を解放したわ（' + (opts.nameOf ? opts.nameOf(target) : target.name) + ' までは通貨が届かなかった）');
    fanfare();
    refresh();
    saveGame(true);
    return bought;
  }
  /* Event branch （兆し）: the nodes are ordinary ascension-tree
     nodes now (state.tree, bought through the radial map like the
     fruit-garden branch). state.evtree is only read so saves from
     the old separate list-tree keep their purchases; migrateTree
     folds them into state.tree on load. */
  function evOwned(id){ return !!(state.tree[id] || (state.evtree && state.evtree[id])); }
  function renderEvTree(){
    var sum = $('evTreeSummary');
    if(!sum) return;
    var ownedN = EVTREE.filter(function(n){ return evOwned(n.id); }).length;
    setTxtIf(sum, '「兆し」の枝（大樹のイベント分岐）：' + ownedN + ' / ' + EVTREE.length + ' ノード解放・現在のイベント：間隔 ×' + evIntervalMult().toFixed(2) + '・効果の強さ +' + Math.round((evPowMult() - 1) * 100) + '%・持続時間 +' + Math.round((evTimeMult() - 1) * 100) + '%・フラワーフィーバー ' + feverMult() + '倍（解放は上のツリー画面から）');
  }
  /* Mystery tree (mystery currency; hidden until the first cap) */
  function renderMystery(){
    var card = $('mysteryCard');
    if(!card) return;
    var show = (state.stats.caps || 0) > 0 || (state.mystery || 0) > 0 || state.limitBroken;
    card.style.display = show ? '' : 'none';
    if(!show) return;
    notifyNew('mys:card', state.limitBroken ? '原初掌握' : '謎の追加ツリー');
    setTxtIf($('mysteryTitle'), state.limitBroken ? '原初掌握（第二層）' : '謎の追加ツリー');
    setHtmlIf($('mysteryNote'), state.limitBroken
      ? '謎の通貨の名は <b>原初の核</b>。無秩序の自然を御す力そのものよ。これは原初回帰の層——森の核とは別の通貨系で、天井の先の進行と、第一層への還元を支えるわ。所持：<b>原初の核 ' + fmt(state.mystery || 0) + ' 個</b>'
      : 'カンストのたびに手に入る、正体不明の通貨 <b>？？？（所持 ' + fmt(state.mystery || 0) + ' 個）</b> で開くツリーよ。名前も効果も伏せられたまま。最初の枝は 10 個で開けるけれど……何が起きるかは、私にも分からない。信じて開けるしかないわ。');
    var defs = state.limitBroken ? MTREE : MTREE.slice(0, 1).map(function(n){
      return { id:n.id, name:'？？？', cost:n.cost, req:[], desc:'？？？', hideUntilReveal:true };
    });
    renderListTree('mysteryList', defs, state.mtree, state.mystery || 0, state.limitBroken ? '原初の核' : '？？？', !state.limitBroken, function(n){
      var real = MTREE_BY_ID[n.id];
      buyListNode(state.mtree, real, function(nn){
        if((state.mystery || 0) < nn.cost) return false;
        state.mystery -= nn.cost;
        say(state.limitBroken ? '原初掌握「' + nn.name + '」が開いたわ。' : '……開いてしまったわね。何かが、森の奥で目覚めた気がする。でも、まだ何も起きない。……次にカンストした時、何かが分かるのかもしれない。');
        return true;
      }, state.limitBroken ? null : '？？？');
    }, 'mys' + (state.limitBroken ? 'B' : 'H'), 'mys:', {
      byId: MTREE_BY_ID,
      revealed: null,
      onChainBuy: function(n){
        if(!state.limitBroken) return;
        var real = MTREE_BY_ID[n.id];
        var plan = treeChainPlan(MTREE_BY_ID, state.mtree, real.id, null);
        if(plan.blocked || plan.chain.length < 2) return;
        gateChainBuy(real.name, plan, state.mystery || 0, '原初の核', function(){
          buyTreeChain(MTREE_BY_ID, state.mtree, real, {
            balance: state.mystery || 0,
            revealed: null,
            pay: function(nn){
              if((state.mystery || 0) < nn.cost) return false;
              state.mystery -= nn.cost;
              return true;
            },
            say: function(count, reached){
              say(reached
                ? '原初掌握が、前提から一気に ' + count + ' つ開いたわ。原初の力が、森に満ちていく……。'
                : '原初掌握を ' + count + ' つ開いたわ。「' + real.name + '」までは、まだ原初の核が届かないみたい。');
            }
          });
        });
      }
    });
  }
  /* ---- Primal mastery tree （原初掌握）: the fog map ----
     A second radial map in the root tree's style, wrapped in 靄.
     The panel exists ONLY after the discovery
     (stats.primalDiscovered): before that, the card stays
     display:none and nothing anywhere names it.
     Visibility rules (2026-11-29):
     - Until the entry （限界突破） is bought, only the entry node
       is drawn; the rest of the map is fog, no silhouettes.
     - After that, visibility is measured from the LIFETIME total
       (stats.mysteryTotal), never the balance, so spending can
       never shrink the view: each node's cheapest prerequisite
       path cost (its own cost included) defines the frontier,
       and a node is visible when it lies within graph distance 3
       of a frontier node or an owned node.
     - A visible node whose prerequisites are not all owned is a
       silhouette: shape and links only — its name, effect and
       cost appear NOWHERE in the DOM.
     - A node whose prerequisites are met shows everything and
       can be bought, exactly like the root tree. */
  function ptreeDiscovered(){ return !!(state.stats && state.stats.primalDiscovered); }
  function ptreeOwned(id){ return !!(state.ptree && state.ptree[id]); }
  function ptreeEntryOwned(){ return ptreeOwned('ptree_entry'); }
  function ptreeCurrencyLabel(){ return ptreeEntryOwned() ? '原初の核' : '？？？'; }
  function ptreeFxText(n){
    var parts = [];
    if(n.log) parts.push('生産対数 +' + n.log);
    if(n.mult) parts.push('全生産 ×' + n.mult);
    return parts.join('・');
  }
  /* Cheapest prerequisite path from the entry, own cost included:
     a node's reqs are AND-gates for buying, but the fog measures
     the cheapest road that reaches it. */
  function ptreePathCost(id){
    var memo = {};
    function cost(nid){
      if(memo[nid] != null) return memo[nid];
      var n = PTREE_BY_ID[nid];
      if(!n) return Infinity;
      var base = 0;
      if(n.req.length){
        base = Infinity;
        n.req.forEach(function(r){ var c = cost(r); if(c < base) base = c; });
      }
      memo[nid] = n.cost + base;
      return memo[nid];
    }
    return cost(id);
  }
  function ptreeNeighbors(id){
    var out = [];
    var n = PTREE_BY_ID[id];
    if(n) n.req.forEach(function(r){ out.push(r); });
    PTREE.forEach(function(m){ if(m.req.indexOf(id) >= 0) out.push(m.id); });
    return out;
  }
  function ptreeVisibleSet(){
    var vis = {};
    if(!ptreeEntryOwned()){ vis['ptree_entry'] = 1; return vis; }
    var total = (state.stats && state.stats.mysteryTotal) || 0;
    var dist = {}, queue = [];
    PTREE.forEach(function(n){
      if(ptreeOwned(n.id) || ptreePathCost(n.id) <= total){ dist[n.id] = 0; queue.push(n.id); }
    });
    while(queue.length){
      var cur = queue.shift();
      if(dist[cur] >= 3) continue;
      ptreeNeighbors(cur).forEach(function(nb){
        if(dist[nb] == null){ dist[nb] = dist[cur] + 1; queue.push(nb); }
      });
    }
    for(var id in dist) vis[id] = 1;
    return vis;
  }
  function ptreeDispState(n){
    if(ptreeOwned(n.id)) return 'owned';
    if(!n.req.every(function(r){ return ptreeOwned(r); })) return 'fogged';
    return (state.mystery || 0) >= n.cost ? 'ready' : 'short';
  }
  function renderPtreeCard(){
    var card = $('ptreeCard');
    if(!card) return;
    var show = ptreeDiscovered();
    card.style.display = show ? '' : 'none';
    if(!show) return;
    var title = ptreeEntryOwned() ? '原初掌握' : '？？？';
    notifyNew('ptree:card', title);
    if($('ptreeTitle').textContent !== title) $('ptreeTitle').textContent = title;
    var sc = $('ptreeScreen');
    if(sc) sc.setAttribute('aria-label', title);
    if($('ptreeScreenTitle').textContent !== title) $('ptreeScreenTitle').textContent = title;
    var label = ptreeCurrencyLabel();
    $('ptreeNote').innerHTML = ptreeEntryOwned()
      ? '靄の向こうに広がるツリー。所持：<b>' + label + ' ' + fmt(state.mystery || 0) + ' 個</b>'
      : '……いつから、ここにあったのだろう。靄の中で、何かがひとつだけ、うっすらと見える。所持：<b>' + label + ' ' + fmt(state.mystery || 0) + ' 個</b>';
    $('ptreeCores').textContent = label + ' ' + fmt(state.mystery || 0) + ' 個';
  }
  var selectedPtree = null;
  var lastPtreeSig = '';
  function renderPtree(){
    if(!ptreeDiscovered()) return;
    var vis = ptreeVisibleSet();
    var sigParts = [String(state.mystery || 0), String((state.stats && state.stats.mysteryTotal) || 0), String(selectedPtree || ''), ptreeEntryOwned() ? 'B' : 'H'];
    PTREE.forEach(function(n){ sigParts.push(n.id + (ptreeOwned(n.id) ? ':1' : ':0') + (vis[n.id] ? 'v' : '')); });
    var sig = sigParts.join('|');
    var nodesBox = $('ptreeNodes');
    if(!nodesBox) return;
    if(sig === lastPtreeSig && nodesBox.children.length){ updatePtreeDetail(); return; }
    lastPtreeSig = sig;
    renderPtreeCard();
    $('ptreeFog').classList.toggle('dense', !ptreeEntryOwned());
    if(!selectedPtree || !PTREE_BY_ID[selectedPtree] || !vis[selectedPtree]){
      selectedPtree = 'ptree_entry';
      for(var i = 0; i < PTREE.length; i++){
        var cand = PTREE[i];
        if(vis[cand.id] && !ptreeOwned(cand.id) && ptreeDispState(cand) !== 'fogged'){ selectedPtree = cand.id; break; }
      }
    }
    var links = $('ptreeLinks');
    links.innerHTML = '';
    PTREE.forEach(function(n){
      if(!vis[n.id]) return;
      n.req.forEach(function(r){
        if(!vis[r]) return;
        var a = PTREE_POS[n.id], b = PTREE_POS[r];
        if(!a || !b) return;
        var line = document.createElementNS(SVGNS, 'line');
        line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
        line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
        if(ptreeOwned(n.id) && ptreeOwned(r)) line.setAttribute('class', 'on');
        else if(ptreeOwned(r)) line.setAttribute('class', 'avail');
        links.appendChild(line);
      });
    });
    nodesBox.innerHTML = '';
    PTREE.forEach(function(n){
      if(!vis[n.id]) return;
      var p = PTREE_POS[n.id];
      if(!p) return;
      var st = ptreeDispState(n);
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-id', n.id);
      b.style.left = p.x + 'px';
      b.style.top = p.y + 'px';
      var g = document.createElement('span');
      g.className = 'tglyph';
      if(st === 'fogged'){
        /* silhouette: shape only — no name, no label, nothing
           about the node enters the DOM */
        b.className = 'tnode fogged' + (n.id === selectedPtree ? ' sel' : '');
        b.setAttribute('aria-label', '靄の向こうの何か');
        b.appendChild(g);
      }else{
        b.className = 'tnode ' + st + (n.id === 'ptree_entry' ? ' key' : '') + (n.id === selectedPtree ? ' sel' : '');
        b.setAttribute('aria-label', n.name);
        g.textContent = PTREE_GLYPH[n.id] || '✦';
        var l = document.createElement('span');
        l.className = 'tlabel'; l.textContent = n.name;
        b.appendChild(g); b.appendChild(l);
      }
      (function(id){ b.addEventListener('click', function(){
        if(ptreeSuppressClick){
          ptreeSuppressClick = false;
          if(Date.now() - ptreeDragEndAt < 350) return;
        }
        selectPtreeNode(id);
      }); })(n.id);
      nodesBox.appendChild(b);
    });
    updatePtreeDetail();
  }
  function selectPtreeNode(id){
    if(!PTREE_BY_ID[id]) return;
    selectedPtree = id;
    var nodes = $('ptreeNodes');
    if(nodes){
      for(var i = 0; i < nodes.children.length; i++){
        nodes.children[i].classList.toggle('sel', nodes.children[i].getAttribute('data-id') === id);
      }
    }
    updatePtreeDetail();
  }
  function updatePtreeDetail(){
    var n = selectedPtree ? PTREE_BY_ID[selectedPtree] : null;
    if(!n) return;
    var glyph = $('ptdGlyph'), nameEl = $('ptdName'), costEl = $('ptdCost'),
        descEl = $('ptdDesc'), reqEl = $('ptdReq'), btn = $('ptreeBuyBtn');
    if(ptreeDispState(n) === 'fogged'){
      glyph.textContent = '？';
      glyph.classList.add('cannot');
      nameEl.textContent = '靄の向こうに、何かある';
      costEl.style.display = 'none';
      descEl.style.display = 'none';
      reqEl.style.display = 'none';
      btn.style.display = 'none';
      return;
    }
    glyph.textContent = PTREE_GLYPH[n.id] || '✦';
    glyph.classList.remove('cannot');
    costEl.style.display = '';
    descEl.style.display = '';
    reqEl.style.display = '';
    btn.style.display = '';
    nameEl.textContent = named(n.name);
    var label = ptreeCurrencyLabel();
    costEl.textContent = '価格：' + label + ' ' + n.cost + ' 個（所持 ' + fmt(state.mystery || 0) + ' 個）';
    var fx = ptreeFxText(n);
    descEl.textContent = named(n.desc) + (fx ? '（効果：' + fx + '）' : '');
    if(!n.req.length){
      reqEl.innerHTML = '前提ノード：なし';
    }else{
      reqEl.innerHTML = '前提ノード：' + n.req.map(function(r){
        return '<b>' + named(PTREE_BY_ID[r].name) + '</b>' + (ptreeOwned(r) ? '（解放済み）' : '（未解放）');
      }).join(' ・ ');
    }
    btn.classList.remove('done');
    var st = ptreeDispState(n);
    if(st === 'owned'){ btn.textContent = '解放済み'; btn.disabled = true; btn.classList.add('done'); glyph.classList.remove('cannot'); }
    else if(st === 'ready'){ btn.textContent = label + ' ' + n.cost + ' で解放する'; btn.disabled = false; glyph.classList.remove('cannot'); }
    else { btn.textContent = '購入できない（' + label + ' ' + n.cost + '・あと ' + (n.cost - (state.mystery || 0)) + ' 個足りない）'; btn.disabled = true; glyph.classList.add('cannot'); }
  }
  $('ptreeBuyBtn').addEventListener('click', function(){
    var n = selectedPtree ? PTREE_BY_ID[selectedPtree] : null;
    if(n) buyPtreeNode(n);
  });
  function buyPtreeNode(n){
    if(!state.ptree) state.ptree = {};
    if(state.ptree[n.id]) return;
    if(!n.req.every(function(r){ return state.ptree[r]; })) return;
    if((state.mystery || 0) < n.cost) return;
    state.mystery -= n.cost;
    state.ptree[n.id] = true;
    if(n.id === 'ptree_entry'){
      /* the limit break itself: the existing flag is the single
         source of truth, so the post-e250 blessing seal (which
         reads !state.limitBroken) lifts with this purchase */
      state.limitBroken = true;
      critCharge = 0;
      critT = 0;
      frame.classList.remove('critical'); frame.classList.remove('crit-warm'); frame.classList.remove('crit-hot');
      document.body.classList.remove('critical-mode'); document.body.classList.remove('crit-warm-mode'); document.body.classList.remove('crit-hot-mode');
      say('……開いてしまったわね。もう、戻れない場所よ。でも——靄の向こうが、少しだけ見えるようになった。');
      toast('<b>限界突破</b>');
    }else{
      say('原初掌握「' + n.name + '」が開いたわ。');
      announceUnlock('tree', n.name);
    }
    fanfare();
    refresh();
    saveGame(true);
  }
  /* ---- ptree screen: pan & zoom, the root tree's wiring in
     miniature (1200x1200 world, same drag dead-zone rules so a
     tap never turns into a pan) ---- */
  var ptreePan = { x:0, y:0, s:0.6 };
  var ptreeSuppressClick = false;
  var ptreeDragEndAt = 0;
  var ptreeViewEl = $('ptreeView'), ptreeWorldEl = $('ptreeWorld');
  function applyPtreeTransform(){
    if(ptreeWorldEl) ptreeWorldEl.style.transform = 'translate(' + ptreePan.x + 'px,' + ptreePan.y + 'px) scale(' + ptreePan.s + ')';
  }
  function clampPtreePan(){
    if(!ptreeViewEl) return;
    var vw = ptreeViewEl.clientWidth, vh = ptreeViewEl.clientHeight;
    if(!vw || !vh) return;
    var w = 1200 * ptreePan.s, m = 120;
    if(w <= vw) ptreePan.x = (vw - w) / 2;
    else ptreePan.x = Math.min(m, Math.max(vw - w - m, ptreePan.x));
    if(w <= vh) ptreePan.y = (vh - w) / 2;
    else ptreePan.y = Math.min(m, Math.max(vh - w - m, ptreePan.y));
  }
  function centerPtreeOn(cx, cy){
    if(!ptreeViewEl) return;
    ptreePan.x = ptreeViewEl.clientWidth / 2 - cx * ptreePan.s;
    ptreePan.y = ptreeViewEl.clientHeight / 2 - cy * ptreePan.s;
    clampPtreePan(); applyPtreeTransform();
  }
  function zoomPtree(f){
    if(!ptreeViewEl) return;
    var vw = ptreeViewEl.clientWidth, vh = ptreeViewEl.clientHeight;
    var wx = (vw / 2 - ptreePan.x) / ptreePan.s, wy = (vh / 2 - ptreePan.y) / ptreePan.s;
    ptreePan.s = Math.min(1.4, Math.max(0.3, ptreePan.s * f));
    ptreePan.x = vw / 2 - wx * ptreePan.s;
    ptreePan.y = vh / 2 - wy * ptreePan.s;
    clampPtreePan(); applyPtreeTransform();
  }
  function openPtree(){
    if(!ptreeDiscovered()) return;
    var sc = $('ptreeScreen');
    if(!sc) return;
    clearNewsAt('ptree');
    sc.classList.add('open');
    document.body.style.overflow = 'hidden';
    renderPtree();
    ptreePan.s = Math.max(0.4, Math.min(0.75, ptreeViewEl.clientWidth / 800));
    var ep = PTREE_POS.ptree_entry;
    centerPtreeOn(ep.x, ep.y);
  }
  function closePtree(){
    var sc = $('ptreeScreen');
    if(!sc || !sc.classList.contains('open')) return;
    sc.classList.remove('open');
    document.body.style.overflow = '';
  }
  if(ptreeViewEl){
    var pdrag = null;
    ptreeViewEl.addEventListener('pointerdown', function(e){
      ptreeSuppressClick = false;
      pdrag = { x:e.clientX, y:e.clientY, px:ptreePan.x, py:ptreePan.y, moved:0, active:false };
    });
    ptreeViewEl.addEventListener('pointermove', function(e){
      if(!pdrag) return;
      var dx = e.clientX - pdrag.x, dy = e.clientY - pdrag.y;
      pdrag.moved = Math.max(pdrag.moved, Math.abs(dx) + Math.abs(dy));
      if(!pdrag.active){
        if(pdrag.moved <= 8) return;
        pdrag.active = true;
        pdrag.x = e.clientX; pdrag.y = e.clientY;
        pdrag.px = ptreePan.x; pdrag.py = ptreePan.y;
        ptreeViewEl.classList.add('grabbing');
        try{ ptreeViewEl.setPointerCapture(e.pointerId); }catch(err){}
        return;
      }
      ptreePan.x = pdrag.px + (e.clientX - pdrag.x);
      ptreePan.y = pdrag.py + (e.clientY - pdrag.y);
      clampPtreePan(); applyPtreeTransform();
    });
    var endPtreeDrag = function(){
      if(pdrag && pdrag.active && pdrag.moved > 8){
        ptreeSuppressClick = true;
        ptreeDragEndAt = Date.now();
        setTimeout(function(){ ptreeSuppressClick = false; }, 350);
      }
      pdrag = null;
      ptreeViewEl.classList.remove('grabbing');
    };
    ptreeViewEl.addEventListener('pointerup', endPtreeDrag);
    ptreeViewEl.addEventListener('pointercancel', endPtreeDrag);
    ptreeViewEl.addEventListener('click', function(e){
      if(!ptreeSuppressClick) return;
      ptreeSuppressClick = false;
      if(Date.now() - ptreeDragEndAt < 350) e.stopPropagation();
    }, true);
    ptreeViewEl.addEventListener('wheel', function(e){ e.preventDefault(); zoomPtree(e.deltaY < 0 ? 1.12 : 0.9); }, { passive:false });
  }
  var ptreeOpenBtn = $('ptreeOpen');
  if(ptreeOpenBtn) ptreeOpenBtn.addEventListener('click', openPtree);
  var ptreeCloseBtn = $('ptreeClose');
  if(ptreeCloseBtn) ptreeCloseBtn.addEventListener('click', closePtree);
  var ptzInBtn = $('ptzIn'); if(ptzInBtn) ptzInBtn.addEventListener('click', function(){ zoomPtree(1.25); });
  var ptzOutBtn = $('ptzOut'); if(ptzOutBtn) ptzOutBtn.addEventListener('click', function(){ zoomPtree(0.8); });
  var ptzCenterBtn = $('ptzCenter'); if(ptzCenterBtn) ptzCenterBtn.addEventListener('click', function(){ var ep = PTREE_POS.ptree_entry; centerPtreeOn(ep.x, ep.y); });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape') closePtree();
  });
  /* ---- Radial map tree: nodes sit at fixed coordinates, joined by
     SVG lines to their prerequisites. Tapping a node selects it; the
     detail panel at the bottom of the full-screen tree view shows its
     description, requirements and the purchase button. ---- */
  /* Radial map: the root sits at the centre of a 2400x2400 world and
     eight branches radiate outward — N all-production (with the
     exponent vine curling off it), NE tap, E auto, SE flowers,
     S offline, SW upgrade discount, W blessing discount, NW run-start.
     The world is shown in a full-screen overlay and panned by drag /
     swipe (see the pan & zoom wiring below renderTree).
     Layout pass (legibility): each branch keeps its own fan of the
     map so chains can be followed without untangling crossings —
     the 連動 twig runs north of the tap ray instead of through the
     fruit garden, the fruit sub-branches fan inside the wedge
     between the auto ray and the flower ray (birds ride its far
     south-east edge), the 兆し sub-branches run as three parallel
     columns (出現確率／倍率／効果時間) that no longer cross the
     offline column or the discount ray, 土壌 leaves the time column
     to the south-east, and the exponent vine arcs smoothly over the
     NW instead of zig-zagging. The only crossings left are the
     古木の心核 bridge lines themselves: heartwood takes two parents
     (tap + flower) and feeds both discount chains, so a few of its
     lines must cross the spokes between — they all share the one
     hub node, which keeps them easy to trace. The entwined-root
     mood is carried by the faint decorative root curves behind the
     links (svg.troots), not by the connection lines. Only node
     coordinates changed here: ids, names, costs, effects and req
     chains are exactly as before, so existing saves are untouched. */
  var TREE_POS = {
    root:{x:1200,y:1200},
    heartwood:{x:1050,y:800}, crown:{x:1100,y:550}, canopy:{x:1100,y:320},
    exp1:{x:880,y:620}, exp2:{x:760,y:430}, exp3:{x:680,y:250},
    finger:{x:1469,y:931}, finger2:{x:1695,y:705}, finger3:{x:1907,y:493},
    spiritbond:{x:1580,y:1200}, spirit2:{x:1900,y:1200}, spirit3:{x:2200,y:1200},
    eternal:{x:1469,y:1469}, eternal2:{x:1695,y:1695}, eternal3:{x:1907,y:1907},
    sleep:{x:1200,y:1580}, timewalk:{x:1200,y:1900}, timewalk2:{x:1200,y:2200},
    bargain1:{x:931,y:1469}, bargain2:{x:705,y:1695}, bargain3:{x:493,y:1907},
    gift1:{x:820,y:1200}, gift2:{x:500,y:1200}, gift3:{x:200,y:1200},
    herald:{x:931,y:931}, herald2:{x:705,y:705}, herald3:{x:493,y:493},
    canopy2:{x:1100,y:100}, exp4:{x:520,y:150}, exp5:{x:350,y:210}, exp6:{x:210,y:120},
    finger4:{x:2121,y:279}, spirit4:{x:2330,y:1200}, eternal4:{x:2121,y:2121}, herald4:{x:279,y:279},
    fr_garden:{x:1680,y:1330}, fr_plot1:{x:1930,y:1470}, fr_plot2:{x:2170,y:1560},
    fr_boost1:{x:1800,y:1560}, fr_boost2:{x:1930,y:1750},
    fr_cycle1:{x:1920,y:1300}, fr_long1:{x:2130,y:1380}, fr_yield1:{x:2300,y:1300},
    fr_exp1:{x:2060,y:1620}, fr_exp2:{x:2240,y:1830},
    link1:{x:1620,y:600}, link2:{x:1800,y:450}, link3:{x:1980,y:310}, link4:{x:2140,y:180},
    ev_root:{x:1030,y:1560},
    ev_pow1:{x:900,y:1820}, ev_pow2:{x:870,y:2030}, ev_pow3:{x:850,y:2240}, ev_alra:{x:730,y:1990},
    ev_fever1:{x:1020,y:1900}, ev_fever2:{x:1010,y:2020}, ev_fever3:{x:1000,y:2140},
    ev_time1:{x:1100,y:1760}, ev_time2:{x:1120,y:1980}, ev_time3:{x:1120,y:2160},
    ev_freq1:{x:800,y:1740}, ev_freq2:{x:640,y:1900}, ev_freq3:{x:520,y:2080},
    ev_luck:{x:900,y:2348},
    so_home:{x:1480,y:2240}, so_deep1:{x:1740,y:2300}, so_deep2:{x:2020,y:2220}, so_fruit:{x:1620,y:2080},
    so_deep3:{x:2220,y:2080}, so_deep4:{x:2100,y:1900}, so_deep5:{x:1900,y:1980},
    bd_home:{x:2330,y:2050}, bd_carry:{x:2340,y:1820}, bd_song:{x:2130,y:2240},
    vn_home:{x:1400,y:430}, vn_bind:{x:1680,y:300}, vn_deep:{x:1960,y:170}, vn_exp:{x:1470,y:590},
    g_pre1:{x:1240,y:2340}, g_pre2:{x:1520,y:2352}, g_mult0:{x:1660,y:2352}, g_mult1:{x:1800,y:2352}, g_mult2:{x:2060,y:2330}, g_mult3:{x:2280,y:2290}
  };
  var TREE_GLYPH = { root:'根', finger:'指', finger2:'絡', finger3:'千', spiritbond:'精', spirit2:'都', spirit3:'穹', herald:'迎', herald2:'双', herald3:'覚', eternal:'花', eternal2:'園', eternal3:'輪', sleep:'眠', timewalk:'時', timewalk2:'劫', heartwood:'心', bargain1:'交', gift1:'恵', bargain2:'金', gift2:'祝', bargain3:'淵', gift3:'星', crown:'冠', canopy:'宇', exp1:'数', exp2:'式', exp3:'天', canopy2:'頂', exp4:'果', exp5:'律', exp6:'芯', fr_exp1:'芽', fr_exp2:'樹', finger4:'神', spirit4:'郷', eternal4:'永', herald4:'暁', fr_garden:'園', fr_plot1:'区', fr_plot2:'拡', fr_boost1:'実', fr_boost2:'穣', fr_cycle1:'早', fr_long1:'久', fr_yield1:'結', link1:'連', link2:'蔓', link3:'環', link4:'極', ev_root:'兆', ev_pow1:'増', ev_pow2:'強', ev_pow3:'力', ev_alra:'誘', ev_fever1:'熱', ev_fever2:'炎', ev_fever3:'舞', ev_time1:'延', ev_time2:'伸', ev_time3:'悠', ev_freq1:'径', ev_freq2:'廊', ev_freq3:'風', ev_luck:'運', so_home:'土', so_deep1:'肥', so_deep2:'沃', so_deep3:'耕', so_deep4:'淵', so_deep5:'核', so_fruit:'壌', bd_home:'鳥', bd_carry:'翼', bd_song:'囀', vn_home:'蔦', vn_bind:'束', vn_deep:'源', vn_exp:'網', g_pre1:'畝', g_pre2:'苗', g_mult0:'滋', g_mult1:'潤', g_mult2:'満', g_mult3:'盛' };
  /* ---- Node icons (display only): each node gets a simple pictogram
     for its EFFECT category (tree = 全生産, ripple = タップ, wisp = 自動,
     flower = 花, chart = 指数, ...) and a branch colour (--bc, see the
     .br-* classes) for its BRANCH, so the map reads at a glance.
     Icons never touch costs, effects, requirements or saves — where
     an id has no icon, the old kanji glyph is used as before. ---- */
  var TREE_ICON_PATHS = {
    tree:'<circle cx="12" cy="7.5" r="4"/><path d="M12 11.5V21M12 16.5c-1.8.3-3.2 1.2-4.2 2.7M12 16.5c1.8.3 3.2 1.2 4.2 2.7M5.5 21h13"/>',
    chart:'<path d="M4 4v16h16"/><path d="M7.5 15.5 11 11l2.5 2L18 8"/><path d="M14.8 8H18v3.2"/>',
    tap:'<circle cx="12" cy="14.5" r="2.1" fill="currentColor" stroke="none"/><path d="M7.2 10.2a6.8 6.8 0 0 1 9.6 0"/><path d="M4.6 6.9a10.4 10.4 0 0 1 14.8 0"/>',
    link:'<path d="M10 13.2a4.2 4.2 0 0 0 6 .4l2.8-2.8a4.24 4.24 0 1 0-6-6L11.2 6.4"/><path d="M14 10.8a4.2 4.2 0 0 0-6-.4l-2.8 2.8a4.24 4.24 0 1 0 6 6l1.6-1.6"/>',
    spirit:'<path d="M12 3.2c.6 3.4 5.2 6.3 5.2 10.3a5.2 5.2 0 0 1-10.4 0c0-1.9.8-3.4 1.9-4.9.5 1 1.2 1.7 2.1 2.1-.3-2.9.1-5.5 1.2-7.7Z"/><path d="M9.6 14.8a2.4 2.4 0 0 0 2.4 2.6"/>',
    flower:'<circle cx="12" cy="7.7" r="2.9"/><circle cx="16.1" cy="10.7" r="2.9"/><circle cx="14.5" cy="15.5" r="2.9"/><circle cx="9.5" cy="15.5" r="2.9"/><circle cx="7.9" cy="10.7" r="2.9"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    fruit:'<path d="M12 7.4c-1.2-1.5-3.9-1.7-5.4-.3-1.8 1.7-1.7 5.1-.6 8.1 1 2.9 2.7 5.3 4.2 5.3 1 0 1.3-.4 1.8-.4s.8.4 1.8.4c1.5 0 3.2-2.4 4.2-5.3 1.1-3 1.2-6.4-.6-8.1-1.5-1.4-4.2-1.2-5.4.3Z"/><path d="M12 7.4c0-2 .9-3.3 2.8-4"/><path d="M13.2 4.8c1-1 2.5-1.3 3.9-1-.3 1.4-1.2 2.5-2.6 2.9"/>',
    grid:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M12 4v16M4 12h16"/>',
    sprout:'<path d="M12 21v-7"/><path d="M12 14c0-3-2.2-4.8-5.5-4.8 0 3.3 2 5 5.5 4.8Z"/><path d="M12 11.5c0-2.8 1.9-4.4 4.8-4.4 0 2.9-1.7 4.5-4.8 4.4Z"/>',
    cycle:'<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6.1"/><path d="M21 3.2v4.6h-4.6"/>',
    extend:'<path d="M3.5 12h17"/><path d="M7 7.5 3.5 12 7 16.5"/><path d="m17 7.5 3.5 4.5L17 16.5"/><path d="M9.5 9.5v5M14.5 9.5v5"/>',
    seeds:'<circle cx="8.6" cy="15" r="3"/><circle cx="15.4" cy="15" r="3"/><circle cx="12" cy="9.6" r="3"/><path d="M12 6.6c0-1.8 1-3 2.6-3.6"/>',
    moon:'<path d="M20 13.8A8.2 8.2 0 1 1 10.2 4 6.6 6.6 0 0 0 20 13.8Z"/>',
    hourglass:'<path d="M7 3.5h10M7 20.5h10"/><path d="M8 3.5h8L12 12 8 3.5Z"/><path d="M8 20.5h8L12 12 8 20.5Z"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
    layers:'<path d="M12 3.8 21 8.6 12 13.4 3 8.6Z"/><path d="m4.9 12.4 7.1 3.8 7.1-3.8"/><path d="m4.9 16.2 7.1 3.8 7.1-3.8"/>',
    bird:'<path d="M3.5 16.8c1.2.3 2.4.3 3.6 0-1.5-1.4-2.3-3.4-2.2-5.6C5 7.3 8 4.3 11.9 4.1c1.9-.1 3.7.6 5 1.9.9-.2 1.8-.6 2.6-1.2-.3 1.1-.9 2.1-1.8 2.9.2 4.4-1.8 8.2-5.2 10.2-2.8 1.6-6.2 1.7-9 .9Z"/><path d="M8 13.5c1.8-2.6 4.4-4 7.4-4.2-1 2.9-3.2 4.6-6.1 5"/><circle cx="13.8" cy="8.2" r="1" fill="currentColor" stroke="none"/>',
    feather:'<path d="M20 4.2C13.5 4.4 6.8 8.6 4.9 15L3.5 20.4 8.9 19C15.3 17.1 19.5 10.7 20 4.2Z"/><path d="M16.5 8 6 18.5"/>',
    note:'<path d="M9.5 18.3V6.8L19.5 5v11"/><circle cx="7" cy="18.3" r="2.6"/><circle cx="17" cy="16" r="2.6"/>',
    vine:'<path d="M6 21c0-6.5 2.5-12 8-14.5a4.6 4.6 0 1 1 5 4.5 3.4 3.4 0 1 0-3.7-3.2"/><path d="M6 21c-2-.8-3.2-2.6-3.3-4.8 2.1.2 3.7 1.6 4.2 3.7"/>',
    bundle:'<path d="M8.5 3.5v17M12 3.5v17M15.5 3.5v17"/><path d="M5 10.5c2.3 1.2 4.6 1.8 7 1.8s4.7-.6 7-1.8"/><path d="M5 14.8c2.3 1.2 4.6 1.8 7 1.8s4.7-.6 7-1.8"/>',
    swirl:'<circle cx="12" cy="12" r="8.5"/><path d="M12 12c1.8-2.7 5-3.4 7.5-2.3M12 12c-1.8 2.7-5 3.4-7.5 2.3"/>',
    furrow:'<path d="M3 20.5h18"/><path d="M5.5 20.5a3.2 3.2 0 0 1 6.4 0M9.1 20.5a3.2 3.2 0 0 1 6.4 0M12.7 20.5a3.2 3.2 0 0 1 6.4 0"/>',
    mult:'<circle cx="12" cy="12" r="8.5"/><path d="m9.3 9.3 5.4 5.4M14.7 9.3l-5.4 5.4"/>',
    tag:'<path d="M3.5 3.5H11l9.5 9.5-7.5 7.5L3.5 11Z"/><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/>',
    gift:'<path d="M4 11.5h16V21H4Z"/><path d="M3 7h18v4.5H3Z"/><path d="M12 7v14"/><path d="M12 7c-1.5 0-5-.2-5-2.1 0-1.5 1.6-2.1 2.9-1.3C11.3 4.5 12 7 12 7Zm0 0c1.5 0 5 .2 5-2.1 0-1.5-1.6-2.1-2.9-1.3C12.7 4.5 12 7 12 7Z"/>',
    sunrise:'<path d="M6.5 17.5a5.5 5.5 0 0 1 11 0"/><path d="M2.5 17.5h19M5 21h14"/><path d="M12 6.5V3.8M5.9 9.4 4.3 7.8M18.1 9.4l1.6-1.6"/>',
    seed:'<ellipse cx="12" cy="14.5" rx="5" ry="6"/><path d="M12 8.5c0-2.4 1.2-4 3.4-4.7M12 8.5c-.2-1.8-1.2-3-2.9-3.6"/>',
    chevrons:'<path d="m5.5 13.5 6.5-6 6.5 6"/><path d="m5.5 19.5 6.5-6 6.5 6"/>',
    flame:'<path d="M12 3c.8 3.2 4.8 5.9 4.8 10a4.8 4.8 0 0 1-9.6 0c0-1.7.7-3.1 1.7-4.4.4.9 1 1.6 1.9 2C10.4 8.4 10.9 5.4 12 3Z"/><path d="M12 17.6c.3.8.8 1.4 1.2 2 .4.6.8 1.1.8 1.8"/>',
    wind:'<path d="M9.6 4.6A2 2 0 1 1 11 8H2.5"/><path d="M17.7 7.7A2.5 2.5 0 1 1 19.5 12H2.5"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2.5"/>',
    star:'<path d="M12 3.5 13.8 10 20.5 12 13.8 14 12 20.5 10.2 14 3.5 12 10.2 10Z"/>'
  };
  var TREE_ICON = {
    root:'tree', heartwood:'tree', crown:'tree', canopy:'tree', canopy2:'tree',
    exp1:'chart', exp2:'chart', exp3:'chart', exp4:'chart', exp5:'chart', exp6:'chart',
    finger:'tap', finger2:'tap', finger3:'tap', finger4:'tap',
    link1:'link', link2:'link', link3:'link', link4:'link',
    spiritbond:'spirit', spirit2:'spirit', spirit3:'spirit', spirit4:'spirit',
    herald:'sunrise', herald2:'sunrise', herald3:'sunrise', herald4:'sunrise',
    eternal:'flower', eternal2:'flower', eternal3:'flower', eternal4:'flower',
    sleep:'moon', timewalk:'hourglass', timewalk2:'hourglass',
    bargain1:'tag', bargain2:'tag', bargain3:'tag',
    gift1:'gift', gift2:'gift', gift3:'gift',
    fr_garden:'fruit', fr_plot1:'grid', fr_plot2:'grid',
    fr_boost1:'sprout', fr_boost2:'sprout', fr_cycle1:'cycle', fr_long1:'extend',
    fr_yield1:'seeds', fr_exp1:'chart', fr_exp2:'chart',
    ev_root:'seed', ev_pow1:'chevrons', ev_pow2:'chevrons', ev_pow3:'chevrons',
    ev_alra:'flower', ev_fever1:'flame', ev_fever2:'flame', ev_fever3:'flame',
    ev_time1:'clock', ev_time2:'clock', ev_time3:'clock',
    ev_freq1:'wind', ev_freq2:'wind', ev_freq3:'wind', ev_luck:'star',
    so_home:'layers', so_deep1:'layers', so_deep2:'layers', so_deep3:'layers',
    so_deep4:'layers', so_deep5:'layers', so_fruit:'seeds',
    bd_home:'bird', bd_carry:'feather', bd_song:'note',
    vn_home:'vine', vn_bind:'bundle', vn_deep:'swirl', vn_exp:'chart',
    g_pre1:'furrow', g_pre2:'cycle', g_mult0:'mult', g_mult1:'mult', g_mult2:'mult', g_mult3:'mult'
  };
  /* Keystone nodes: the root spine — the tree's milestones. */
  var TREE_KEY = { root:1, heartwood:1, crown:1, canopy:1, canopy2:1 };
  function treeBranchOf(id){
    if(id === 'root' || id === 'heartwood' || id === 'crown' || id === 'canopy' || id === 'canopy2') return 'prod';
    if(/^exp\d/.test(id)) return 'exp';
    if(id.indexOf('finger') === 0) return 'tap';
    if(id.indexOf('link') === 0) return 'link';
    if(id.indexOf('spirit') === 0) return 'auto';
    if(id.indexOf('eternal') === 0) return 'flower';
    if(id.indexOf('fr_') === 0) return 'fruit';
    if(id.indexOf('bd_') === 0) return 'bird';
    if(id.indexOf('vn_') === 0) return 'vine';
    if(id.indexOf('so_') === 0) return 'soil';
    if(id.indexOf('g_') === 0) return 'grove';
    if(id.indexOf('sleep') === 0 || id.indexOf('timewalk') === 0) return 'time';
    if(id.indexOf('bargain') === 0) return 'bargain';
    if(id.indexOf('gift') === 0) return 'gift';
    if(id.indexOf('herald') === 0) return 'herald';
    if(id.indexOf('ev_') === 0) return 'ev';
    return 'prod';
  }
  function treeGlyphHTML(id){
    var name = TREE_ICON[id], p = name && TREE_ICON_PATHS[name];
    if(!p) return TREE_GLYPH[id] || '✦';
    return '<svg class="ticon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }
  /* The fruit-garden branch sprouts only once the forest's lifetime
     production reaches the e100 band. */
  function nodeRevealed(n){
    if(n.revealLog != null) return bnLog10(state.stats.totalDew) >= n.revealLog;
    if(!n.revealBand) return true;
    return bnLog10(state.stats.totalDew) >= 100;
  }
  var selectedNode = null;
  function treeNodeState(n){
    if(state.tree[n.id]) return 'owned';
    if(!n.req.every(function(r){ return state.tree[r]; })) return 'locked';
    return state.cores >= n.cost ? 'ready' : 'short';
  }
  /* Every transitive prerequisite of a node — the road a bulk
     unlock would walk. While the node is selected these blink
     along with it (the .preblink class), owned or not. */
  function treeAncestorSet(id){
    var set = {}, stack = (TREE[id] ? TREE[id].req.slice() : []);
    while(stack.length){
      var r = stack.pop();
      if(set[r]) continue;
      set[r] = 1;
      if(TREE[r]) TREE[r].req.forEach(function(x){ stack.push(x); });
    }
    return set;
  }
  function selectTreeNode(id){
    if(!TREE[id]) return;
    selectedNode = id;
    var nodes = $('treeNodes');
    if(nodes){
      var pre = treeAncestorSet(id);
      for(var i = 0; i < nodes.children.length; i++){
        var cid = nodes.children[i].getAttribute('data-id');
        nodes.children[i].classList.toggle('sel', cid === id);
        nodes.children[i].classList.toggle('preblink', !!pre[cid]);
      }
      /* The chain's links blink too: a link belongs to the road
         when both of its ends sit on the selected node's chain
         (the node itself plus every transitive prerequisite). */
      var links = $('treeLinks');
      if(links){
        var chain = {}; chain[id] = 1;
        for(var pk in pre) chain[pk] = 1;
        for(var j = 0; j < links.children.length; j++){
          var ch = links.children[j].getAttribute('data-child');
          var pa = links.children[j].getAttribute('data-parent');
          links.children[j].classList.toggle('preblink', !!(ch && pa && chain[ch] && chain[pa]));
        }
      }
    }
    updateTreeDetail();
  }
  function updateTreeDetail(){
    var n = selectedNode ? TREE[selectedNode] : null;
    if(!n) return;
    var tdg = $('tdGlyph');
    setHtmlIf(tdg, treeGlyphHTML(n.id));
    tdg.className = 'td-glyph br-' + treeBranchOf(n.id);
    setTxt($('tdName'), n.name);
    setTxt($('tdCost'), '価格：森の核 ' + n.cost + ' 個（所持 ' + fmt(state.cores) + ' 個）');
    setTxt($('tdDesc'), n.desc);
    var reqEl = $('tdReq');
    if(!n.req.length){
      setHtmlIf(reqEl, '前提ノード：なし（ツリーの起点）');
    }else{
      setHtmlIf(reqEl, '前提ノード：' + n.req.map(function(r){
        return '<b>' + named(TREE[r].name) + '</b>' + (state.tree[r] ? '（解放済み）' : '（未解放）');
      }).join(' ・ '));
    }
    /* One unlock button only: while prerequisites are missing,
       the button itself becomes the bulk unlock — it buys the
       whole road to this node, prerequisites included (see
       buyNodeChain). There is no separate chain button any more.
       The bulk unlock is all-or-nothing: while the cores on hand
       cannot cover the chain's total, the button shows
       購入できない and stays disabled, and the detail glyph
       greys out like the node's icon on the map. */
    var btn = $('treeBuyBtn');
    btn.classList.remove('done');
    var st = treeNodeState(n);
    if(st === 'owned'){ btn.textContent = '解放済み'; btn.disabled = true; btn.classList.add('done'); tdg.classList.remove('cannot'); }
    else if(st === 'ready'){ btn.textContent = '核 ' + n.cost + ' で解放する'; btn.disabled = false; tdg.classList.remove('cannot'); }
    else if(st === 'short'){ btn.textContent = '購入できない（核 ' + n.cost + ' ・あと ' + (n.cost - state.cores) + ' 個足りない）'; btn.disabled = true; tdg.classList.add('cannot'); }
    else{
      var plan = treeChainPlan(TREE, state.tree, n.id, function(x){ return nodeRevealed(x); });
      if(plan.chain.length > 1 && !plan.blocked){
        if(state.cores >= plan.total){
          btn.textContent = '前提込みでここまで解放（' + plan.chain.length + ' ノード・合計 ' + plan.total + ' 核）';
          btn.disabled = false;
          tdg.classList.remove('cannot');
        } else {
          btn.textContent = '購入できない（前提込み ' + plan.chain.length + ' ノード・合計 ' + plan.total + ' 核・あと ' + (plan.total - state.cores) + ' 個足りない）';
          btn.disabled = true;
          tdg.classList.add('cannot');
        }
      } else { btn.textContent = 'まだ根が届かない（前提ノードが未解放）'; btn.disabled = true; tdg.classList.add('cannot'); }
    }
  }
  $('treeBuyBtn').addEventListener('click', function(){
    var n = selectedNode ? TREE[selectedNode] : null;
    if(!n) return;
    if(treeNodeState(n) === 'locked') buyNodeChain(n);
    else buyNode(n);
  });
  var lastTreeSig = '';
  function renderTree(){
    /* All nodes are always rendered (even before the first ascension).
       The signature guard skips the DOM rebuild when nothing relevant
       changed, so the 250ms refresh loop never churns the buttons. */
    var sigParts = [String(state.cores), String(selectedNode || '')];
    TREE_ROWS.forEach(function(rd){ rd.forEach(function(n){
      sigParts.push(n.id + (state.tree[n.id] ? ':1' : ':0') + (n.req.every(function(r){ return state.tree[r]; }) ? 'r' : '') + (state.cores >= n.cost ? 'c' : '') + (nodeRevealed(n) ? 'v' : 'h') + (state.news && state.news['tree:' + n.id] ? 'n' : ''));
    }); });
    var sig = sigParts.join('|');
    var nodesBox = $('treeNodes');
    if(sig === lastTreeSig && nodesBox && nodesBox.children.length){ updateTreeDetail(); return; }
    lastTreeSig = sig;
    if(!selectedNode || !TREE[selectedNode]){
      var flat = [];
      TREE_ROWS.forEach(function(rd){ rd.forEach(function(n){ flat.push(n); }); });
      var pick = null;
      for(var i = 0; i < flat.length; i++){ if(nodeRevealed(flat[i]) && treeNodeState(flat[i]) === 'ready'){ pick = flat[i]; break; } }
      if(!pick){ for(var j = 0; j < flat.length; j++){ if(nodeRevealed(flat[j]) && !state.tree[flat[j].id]){ pick = flat[j]; break; } } }
      selectedNode = pick ? pick.id : 'root';
    }
    var links = $('treeLinks');
    links.innerHTML = '';
    /* The selected node's chain (itself + all prerequisites):
       links with both ends on this set blink along with the
       nodes, so the bulk-unlock road reads as one pulsing path. */
    var chainSet = {};
    if(selectedNode){
      chainSet[selectedNode] = 1;
      var ancSet = treeAncestorSet(selectedNode);
      for(var ak in ancSet) chainSet[ak] = 1;
    }
    TREE_ROWS.forEach(function(rd){ rd.forEach(function(n){
      if(!nodeRevealed(n)) return;
      n.req.forEach(function(r){
        if(!nodeRevealed(TREE[r])) return;
        var a = TREE_POS[n.id], b = TREE_POS[r];
        if(!a || !b) return;
        var line = document.createElementNS(SVGNS, 'line');
        line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
        line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
        line.setAttribute('data-child', n.id);
        line.setAttribute('data-parent', r);
        var cls = '';
        if(state.tree[n.id] && state.tree[r]) cls = 'on';
        else if(state.tree[r]) cls = 'avail';
        if(chainSet[n.id] && chainSet[r]) cls = (cls ? cls + ' ' : '') + 'preblink';
        if(cls) line.setAttribute('class', cls);
        links.appendChild(line);
      });
    }); });
    /* Terminal nodes (branch tips): ids no other node lists as a
       prerequisite. Computed from the same req data the map already
       uses, so the emphasis follows the tree's real shape. */
    var hasChild = {};
    TREE_ROWS.forEach(function(rd){ rd.forEach(function(n){
      n.req.forEach(function(r){ hasChild[r] = 1; });
    }); });
    /* Display state: a still-locked node whose whole remaining
       road fits in the cores on hand is shown exactly like a
       ready node — it IS unlockable, in one bulk tap. The road
       is priced per node (its own unowned closure), so the
       affordable prefix of a long chain lights up node by node
       while the far end stays locked-looking. The selected
       node's prerequisites carry .preblink and pulse with it. */
    var preSet = selectedNode ? treeAncestorSet(selectedNode) : {};
    nodesBox.innerHTML = '';
    TREE_ROWS.forEach(function(rd){ rd.forEach(function(n){
      if(!nodeRevealed(n)) return;
      var p = TREE_POS[n.id];
      if(!p) return;
      var isNewNode = !!(state.news && state.news['tree:' + n.id]);
      var dispState = treeNodeState(n);
      if(dispState === 'locked'){
        var cplan = treeChainPlan(TREE, state.tree, n.id, function(x){ return nodeRevealed(x); });
        if(!cplan.blocked && cplan.total <= state.cores) dispState = 'ready';
      }
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tnode ' + dispState + ' br-' + treeBranchOf(n.id)
        + (TREE_KEY[n.id] ? ' key' : (!hasChild[n.id] ? ' term' : ''))
        + (n.id === selectedNode ? ' sel' : '') + (preSet[n.id] ? ' preblink' : '') + (isNewNode ? ' isnew' : '');
      b.setAttribute('data-id', n.id);
      b.setAttribute('aria-label', n.name);
      b.style.left = p.x + 'px';
      b.style.top = p.y + 'px';
      var g = document.createElement('span');
      g.className = 'tglyph'; g.innerHTML = treeGlyphHTML(n.id);
      var l = document.createElement('span');
      l.className = 'tlabel'; l.textContent = n.name + (isNewNode ? '・新規' : '');
      b.appendChild(g); b.appendChild(l);
      (function(id){ b.addEventListener('click', function(){
        /* Swallow only the click that belongs to a drag that just
           ended (it fires within a few ms of pointerup). A stale
           flag — left behind when a drag ended on empty ground and
           no node click ever arrived to consume it — must not eat
           this click: that leak made the first tap after any pan
           (and, with a mouse, effectively every tap) do nothing. */
        if(treeSuppressClick){
          treeSuppressClick = false;
          if(Date.now() - treeDragEndAt < 350) return;
        }
        selectTreeNode(id);
      }); })(n.id);
      nodesBox.appendChild(b);
    }); });
    updateTreeDetail();
  }
  /* ---- full-screen tree screen: pan by drag / swipe, zoom by
     buttons or wheel. The world is 2400x2400; the transform keeps a
     plain translate + scale so node taps still land where they look. */
  var treePan = { x:0, y:0, s:0.5 };
  var treeSuppressClick = false;
  var treeDragEndAt = 0;
  var treeViewEl = $('treeView'), treeWorldEl = $('treeWorld');
  function applyTreeTransform(){
    if(treeWorldEl) treeWorldEl.style.transform = 'translate(' + treePan.x + 'px,' + treePan.y + 'px) scale(' + treePan.s + ')';
  }
  function clampTreePan(){
    if(!treeViewEl) return;
    var vw = treeViewEl.clientWidth, vh = treeViewEl.clientHeight;
    if(!vw || !vh) return;
    var w = 2400 * treePan.s, m = 160;
    if(w <= vw) treePan.x = (vw - w) / 2;
    else treePan.x = Math.min(m, Math.max(vw - w - m, treePan.x));
    if(w <= vh) treePan.y = (vh - w) / 2;
    else treePan.y = Math.min(m, Math.max(vh - w - m, treePan.y));
  }
  function centerTreeOn(cx, cy){
    if(!treeViewEl) return;
    treePan.x = treeViewEl.clientWidth / 2 - cx * treePan.s;
    treePan.y = treeViewEl.clientHeight / 2 - cy * treePan.s;
    clampTreePan(); applyTreeTransform();
  }
  function zoomTree(f){
    if(!treeViewEl) return;
    var vw = treeViewEl.clientWidth, vh = treeViewEl.clientHeight;
    var wx = (vw / 2 - treePan.x) / treePan.s, wy = (vh / 2 - treePan.y) / treePan.s;
    treePan.s = Math.min(1.3, Math.max(0.28, treePan.s * f));
    treePan.x = vw / 2 - wx * treePan.s;
    treePan.y = vh / 2 - wy * treePan.s;
    clampTreePan(); applyTreeTransform();
  }
  function openTree(){
    var sc = $('treeScreen');
    if(!sc) return;
    clearNewsAt('tree');
    sc.classList.add('open');
    document.body.style.overflow = 'hidden';
    renderTree();
    /* start from the root at a scale that shows the first ring */
    treePan.s = Math.max(0.34, Math.min(0.62, treeViewEl.clientWidth / 1500));
    centerTreeOn(1200, 1200);
  }
  function closeTree(){
    var sc = $('treeScreen');
    if(!sc) return;
    sc.classList.remove('open');
    document.body.style.overflow = '';
  }
  if(treeViewEl){
    var drag = null;
    treeViewEl.addEventListener('pointerdown', function(e){
      /* A new press starts a new gesture: never let a suppression
         flag left over from an earlier drag leak into this one. */
      treeSuppressClick = false;
      drag = { x:e.clientX, y:e.clientY, px:treePan.x, py:treePan.y, moved:0, active:false };
    });
    treeViewEl.addEventListener('pointermove', function(e){
      if(!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      if(!drag.active){
        /* Dead zone: until the press has clearly become a drag,
           do not pan and do not capture the pointer. Panning from
           the first pixel shifted the node out from under a mouse
           cursor mid-click (so pointerup landed off the button and
           no click ever reached it), and capturing the pointer to
           the view on pointerdown retargeted the following click
           to the view itself — together they made mouse clicks on
           nodes silently vanish, while touch taps (coarser pointer
           position, click dispatched to the tap target) survived. */
        if(drag.moved <= 8) return;
        drag.active = true;
        drag.x = e.clientX; drag.y = e.clientY;
        drag.px = treePan.x; drag.py = treePan.y;
        treeViewEl.classList.add('grabbing');
        try{ treeViewEl.setPointerCapture(e.pointerId); }catch(err){}
        return;
      }
      treePan.x = drag.px + (e.clientX - drag.x);
      treePan.y = drag.py + (e.clientY - drag.y);
      clampTreePan(); applyTreeTransform();
    });
    var endDrag = function(){
      if(drag && drag.active && drag.moved > 8){
        treeSuppressClick = true;
        treeDragEndAt = Date.now();
        /* If no click follows this drag (it ended on empty ground,
           or the browser retargeted the click to the view), the
           flag expires on its own instead of eating the next tap. */
        setTimeout(function(){ treeSuppressClick = false; }, 350);
      }
      drag = null;
      treeViewEl.classList.remove('grabbing');
    };
    treeViewEl.addEventListener('pointerup', endDrag);
    treeViewEl.addEventListener('pointercancel', endDrag);
    /* Consume a post-drag click at the view level (capture phase,
       before it can reach a node) and clear the flag there, so the
       suppression is spent by the drag's own click sequence even
       when that click is retargeted to the view by pointer capture. */
    treeViewEl.addEventListener('click', function(e){
      if(!treeSuppressClick) return;
      treeSuppressClick = false;
      if(Date.now() - treeDragEndAt < 350) e.stopPropagation();
    }, true);
    treeViewEl.addEventListener('wheel', function(e){ e.preventDefault(); zoomTree(e.deltaY < 0 ? 1.12 : 0.9); }, { passive:false });
  }
  var treeOpenBtn = $('treeOpen');
  if(treeOpenBtn) treeOpenBtn.addEventListener('click', openTree);
  var treeCloseBtn = $('treeClose');
  if(treeCloseBtn) treeCloseBtn.addEventListener('click', closeTree);
  var tzInBtn = $('tzIn'); if(tzInBtn) tzInBtn.addEventListener('click', function(){ zoomTree(1.25); });
  var tzOutBtn = $('tzOut'); if(tzOutBtn) tzOutBtn.addEventListener('click', function(){ zoomTree(0.8); });
  var tzCenterBtn = $('tzCenter'); if(tzCenterBtn) tzCenterBtn.addEventListener('click', function(){ centerTreeOn(1200, 1200); });
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    var cm = $('chainModal');
    if(cm && cm.classList.contains('open')){ pendingChainBuy = null; cm.classList.remove('open'); return; }
    closeTree();
  });
  function buyNode(n){
    if(state.tree[n.id]) return;
    if(!n.req.every(function(r){ return state.tree[r]; })) return;
    if(state.cores < n.cost) return;
    state.cores -= n.cost;
    state.tree[n.id] = true;
    say('根の力「' + n.name + '」が開いたわ。大樹の力が、森に満ちていく……。');
    announceUnlock('tree', n.name);
    fanfare();
    refresh();
  }
  /* Chain purchase for the radial tree: the selected node plus
     every prerequisite it still needs — all-or-nothing, only
     when the cores on hand cover the chain's total.
     It sits behind the bulk-unlock confirmation gate. */
  function buyNodeChain(target){
    var plan = treeChainPlan(TREE, state.tree, target.id, function(x){ return nodeRevealed(x); });
    if(plan.blocked || plan.chain.length < 2) return;
    gateChainBuy(target.name, plan, state.cores, '森の核', function(){
      buyTreeChain(TREE, state.tree, target, {
        balance: state.cores,
        revealed: function(x){ return nodeRevealed(x); },
        pay: function(nn){
          if(state.cores < nn.cost) return false;
          state.cores -= nn.cost;
          return true;
        },
        say: function(count, reached){
          say(reached
            ? '前提をたどって「' + target.name + '」まで、根が一気に伸びたわ。' + count + ' つの力が開いたの。'
            : count + ' つの力まで根が伸びたわ。「' + target.name + '」までは、まだ核が届かないみたい。');
        }
      });
    });
  }
  function doAscend(forced){
    /* A voluntary ascension re-verifies eligibility at execution
       time — per-run requirement AND the ascension interval — so a
       stale confirmation or a double activation can never chain a
       second ritual out of the run that was just returned. The
       forced ascension (the old ceiling swallowing a run) is
       involuntary and bypasses both checks. */
    if(!forced && !canAscend()) return;
    var capAsc = !!forced || capAscensionNow();
    var pend = pendingCores(capAsc);
    /* Post-break 原初の核： a voluntary ascension over the ceiling
       pays pendingMystery() and counts as a cap for stats and
       achievements. The forced path pays nothing here — doCap has
       already granted its mystery currency before calling in. */
    var mysGain = forced ? 0 : pendingMystery();
    var isFirstAscension = state.stats.ascensions === 0;
    state.cores += pend;
    state.stats.totalCores += pend;
    state.stats.ascensions++;
    if(mysGain > 0){
      state.mystery = (state.mystery || 0) + mysGain;
      state.stats.mysteryTotal = (state.stats.mysteryTotal || 0) + mysGain;
      state.stats.caps = (state.stats.caps || 0) + 1;
    }
    state.lastAscAt = Date.now();
    /* prestige reset: run-scoped progress only */
    state.dew = BN_ZERO; state.flowers = 0; state.clicks = 0; state.segments = 0;
    state.lv = { power:0, spirit:0, bloom:0, crystal:0, roots:0, dewpot:0, starspirit:0, mycelium:0, sunres:0 };
    /* 先駆けの精霊 line: a fresh run starts with 森の精霊 already
       levelled, so auto production (and offline gains) run from the
       first moment of the run. */
    if(state.tree.herald4){ state.lv.spirit = 8; state.lv.power = 5; }
    else if(state.tree.herald3){ state.lv.spirit = 5; state.lv.power = 3; }
    else if(state.tree.herald2) state.lv.spirit = 3;
    else if(state.tree.herald) state.lv.spirit = 1;
    state.once = {};
    state.ms = {};
    onceVersion++; msVersion++; /* aggregate caches: both sets reset */
    /* bees are first-ascension reset targets: hives, bees, pools and
       honey return to the forest. What persists is the permanent
       side — the lifetime offered total, the swarm fields, and the
       lifetime pollinated total (which keeps widening the bloom
       stream in the next run via bloomMult). The allocation ratio
       needs no handling here at all: it lives in state.beeCfg,
       outside this reset target, so it is kept structurally. */
    if(state.bee){
      var bOff = state.bee.offered || 0, bFld = state.bee.fields || {}, bSw = state.bee.swarms || 0, bLife = state.bee.lifePollinated || 0;
      state.bee = defaultBee();
      state.bee.offered = bOff; state.bee.fields = bFld; state.bee.swarms = bSw; state.bee.lifePollinated = bLife;
    }
    /* soil persists ONLY once 土壌の常駐 is owned; until then the
       time wall restarts with each run, like the other layers */
    if(state.soil && !(state.tree && state.tree.so_home)) state.soil = defaultSoil();
    /* Blessing-lifted cap does NOT persist: blessings are per-run
       (state.once was just cleared above), so depth grown into the
       blessing margin (e.g. 40 steps under a 35-step tree cap) is
       clamped back to the tree-only cap here. Re-buying the
       blessings in the new run lifts the cap again and the soil
       resumes growing. The harvest passive's extra steps are a
       separate frame added on top of the depth (soilBoostLog) and
       are NOT clamped. */
    if(state.soil && state.tree && state.tree.so_home){
      var treeCap = soilTreeCap();
      if(soilLevel() > treeCap){
        state.soil.level = treeCap;
        state.soil.frac = 0;
      }
    }
    /* birds: flock, song and groves return to the forest; the
       lifetime carried total persists (the permanent side) */
    if(state.bird){
      var bdCarried = state.bird.carried || 0;
      state.bird = defaultBird();
      state.bird.carried = bdCarried;
    }
    /* vines: this run's web unwinds; the lifetime woven total persists.
       beta.18: the peak (high-water mark) also persists across the
       reset, raised to the web's final reach if that was higher, so
       the return acceleration can pull the new run back up to it. */
    if(state.vine){
      var vnWoven = state.vine.woven || 0;
      var vnPeak = Math.max(state.vine.peak || 0, state.vine.web || 0);
      state.vine = defaultVine();
      state.vine.woven = vnWoven;
      state.vine.peak = vnPeak;
    }
    /* seeds are per-run equipment: stock and plantings return to the
       forest (plots bought with cores are infrastructure and stay).
       Exception (v3.6.0, stage 1): while 結実の恵み is owned, the
       BASE seed stock carries over the rotation — plantings still
       return to the forest. Exception (v3.6.3): a planted
       SPECIALIZED株 hands its seed back to the specialized stock
       as it returns (below, before the plantings are cleared),
       instead of vanishing with the garden — a specialized seed
       is a six-hour craft, so the rotation must not eat the
       planted ones and force a re-craft every cycle. Base plants
       return nothing, as before, and the bird phase's jobs /
       levels / passives are untouched by ascension as before. */
    if(state.fruit){
      /* 植え継ぎの格上げ (beta.31): once the 植え継ぎ achievement
         is unlocked (gardenReplantUnlocked) AND at least one株 is
         planted, the plantings themselves survive the turn of the
         wheel — plants is left completely untouched (each株's
         m / u / r / f / tp stay absolute timestamps and simply
         keep running through the usual settlement / freeze
         machinery), and nextAt / kind / started are untouched
         too, so the garden counts as never having closed
         (started stays up, so checkFruitActive's opening
         announcement does not fire again on the next run).
         clearedAt is set to 0 instead — the garden is not empty,
         matching how an un-cleared garden is recorded. The
         specialized-seed return below is SKIPPED in that case:
         the株 stay planted, so handing their seeds back as well
         would pay the same seed out twice（二重取り）. The
         lastLayout memory update and the base-seed rule
         (fr_yield1 keeps the stock) run exactly as before.
         Without the achievement — or with an empty garden — the
         reset is exactly the beta.30 behaviour: specialized
         seeds returned, plantings cleared, nextAt re-armed,
         kind = null, clearedAt = now, started = false. */
      var keepPlants = gardenReplantUnlocked() && !!(state.fruit.plants && state.fruit.plants.length);
      if(!keepPlants && state.fruit.plants) state.fruit.plants.forEach(function(p){ if(p && p.sp) addSpStock(p.t, 1); });
      if(!(state.tree && state.tree.fr_yield1)) state.fruit.stock = emptySeedStock();
      /* 植え継ぎの記憶 (beta.30): just before the plantings are
         cleared, remember the layout of the株 still alive at the
         turn of the wheel (p.u > now, the same "alive" definition
         renderGarden uses), so the 植え継ぎ achievement's
         「前回の構成で植える」 can restore it in the next run.
         A garden with nothing alive never overwrites the memory
         — an empty rotation keeps the last real layout. The
         forced ascension comes through this same path, so it is
         covered too. */
      var aliveLayout = (state.fruit.plants || []).filter(function(p){ return p && p.u > Date.now(); });
      if(aliveLayout.length) state.fruit.lastLayout = aliveLayout.map(function(p){ return { t: p.t, sp: p.sp ? 1 : 0 }; });
      if(keepPlants){
        state.fruit.clearedAt = 0;
      }else{
        state.fruit.plants = []; state.fruit.nextAt = Date.now() + beeTimerDurationMs(fruitCycleMs()); state.fruit.kind = null; state.fruit.clearedAt = Date.now(); state.fruit.started = false;
      }
    }
    state.run = { dew: BN_ZERO, flowers: 0 };
    critCharge = 0;
    critT = 0;
    runZone = 0;
    activeBuffs = [];
    showAlraunePortrait(false); /* buffs cleared: the portrait state flips back here */
    tendrils = []; sinceFlower = 0; lastStageIdx = 0;
    svg.innerHTML = '';
    frame.classList.remove('grown');
    frame.classList.remove('critical'); frame.classList.remove('crit-warm'); frame.classList.remove('crit-hot');
    document.body.classList.remove('critical-mode'); document.body.classList.remove('crit-warm-mode'); document.body.classList.remove('crit-hot-mode');
    stageNameEl.textContent = stages[0].name;
    if(forced){
      sayPriority('……ごめんね、{PlayerName}。呑まれちゃった。でも大丈夫、核は残ったし、謎の通貨も手に入ったわ。また一緒に育てましょ。');
      toast('強制自然転輪 <b>森の核 +' + fmt(pend) + '</b>／謎の通貨を獲得');
    }else{
      sayPriority('自然転輪……森が光に還っていくわ。でも大丈夫、核と年輪は残ってる。ここから、もっと大きな森に育てましょ。');
      toast('自然転輪完了 <b>森の核 +' + fmt(pend) + '</b>' + (mysGain > 0 ? '／カンスト超えで <b>原初の核 +' + fmt(mysGain) + '</b>' : ''));
    }
    if(isFirstAscension) toast('通常強化の <b>纏め買い</b> が解放されたわ（強化タブ）');
    fanfare();
    checkAchievements();
    renderStageList();
    refresh();
    /* 転輪後の自動植え付け (beta.32): refresh() just opened the
       garden for the new run (checkFruitActive latched started),
       so the per-plot config plants its designated seeds into
       the still-empty plots at once — plots whose株 survived
       the turn (beta.31) are occupied and skipped. Reported
       once, here: what was planted, and what the stock could
       not cover. */
    var apR = autoPlantConfigured(Date.now());
    if(apR){
      renderFruit();
      if(apR.planted > 0){
        toast('自動植え直し <b>' + plantedByText(apR.plantedBy) + '</b> を植えたわ' + (Object.keys(apR.missed).length ? '（' + missedText(apR.missed) + 'は在庫がなくて植えられなかった）' : ''));
      }else if(Object.keys(apR.missed).length){
        toast('自動植え直し：' + missedText(apR.missed) + 'は在庫がなくて植えられなかったわ');
      }
    }
    saveGame(true);
  }
  /* ---- The ceiling: cap, forced ascension, limit break ----
     When an uncontrolled run's production reaches the old ceiling
     (CAP_BN ~ 1.8e308), disordered nature swallows the forest: the
     run ends in a forced ascension (cores by the usual formula) and
     grants mystery currency. If the mystery tree's first node has
     been opened, the same moment becomes the limit break instead:
     control is gained, the currency is named 原初の核， the second
     tree is revealed, and the run continues past the ceiling. */
  var capInProgress = false;
  var storyCb = null;
  function showStory(title, html, cb){
    $('storyTitle').textContent = named(title);
    $('storyText').innerHTML = named(html);
    storyCb = cb || null;
    $('storyModal').classList.add('open');
  }
  $('storyClose').addEventListener('click', function(){
    $('storyModal').classList.remove('open');
    var cb = storyCb; storyCb = null;
    if(cb) cb();
  });
  /* Flat "+1 per cap" bonus, shared by BOTH 原初の核 supply
     routes: 混沌の実り (second layer). Before the limit break it
     adds to the cap grant in doCap; after the break it adds to the
     over-cap ascension grant in pendingMystery. */
  function mysteryBonusFlat(){
    var g = 0;
    if(state.mtree && state.mtree.m_mys) g += 1;
    return g;
  }
  function mysteryGainOnCap(){
    return 1 + mysteryBonusFlat();
  }
  /* Post-break supply (design intent): the 原初の核 supply does NOT
     stop at the limit break. Forced ascensions no longer happen, so
     instead a voluntary first ascension performed while the run is
     over the old ceiling pays out — and the further past the
     ceiling the run went, the more it pays: 1 at the ceiling
     itself, +1 for every full 10 orders of magnitude beyond it,
     plus the flat per-cap bonuses above. Under the ceiling (or
     before the break) it pays nothing. */
  function pendingMystery(){
    if(!state.limitBroken) return 0;
    var L = bnLog10(state.run.dew);
    if(L === -Infinity || L < CAP_LOG) return 0;
    return 1 + Math.floor((L - CAP_LOG) / 10) + mysteryBonusFlat();
  }
  function doCap(){
    if(capInProgress || state.limitBroken) return;
    /* the ceiling hold: without the primal discovery there is no
       cap event at all — the run just stops at the ceiling (see
       ceilingHoldActive / gainDew) */
    if(!(state.stats && state.stats.primalBought)) return;
    /* the primal discovery: a forced ascension reached with
       原初の恵み in hand is the moment the forest is found out.
       From here on the ？？？ panel exists (see renderPtreeCard). */
    state.stats.primalDiscovered = true;
    capInProgress = true;
    /* Grant-once (beta.6, same shape as the main build's fix):
       the cap count and the mystery currency are granted HERE, on
       entry, but the cores and the run reset only happen when the
       story modal is closed (doAscend(true) in the callback
       below). capInProgress alone cannot guard a reload: it lives
       only in memory, so a page reloaded with the modal still
       open re-entered doCap on its first tick and granted again —
       once per reload. The grant therefore rides on a PERSISTED
       per-run flag: state.run.capGranted is set in the same
       breath as the grant and saved immediately, so the grant,
       the mark and the save are one indivisible step. Re-entry
       with the flag standing still re-shows the story modal
       (run.dew is still at the ceiling), and closing it runs the
       forced ascension exactly once; the run reset in doAscend
       then clears the flag with the rest of the run. `gain` is
       still computed unconditionally so the modal copy reads the
       same on a re-show as it did on the first pass. A save
       written before the flag existed simply has it unset —
       treated as not yet granted, no migration. */
    var gain = mysteryGainOnCap();
    if(!state.run.capGranted){
      state.stats.caps = (state.stats.caps || 0) + 1;
      state.mystery = (state.mystery || 0) + gain;
      state.stats.mysteryTotal = (state.stats.mysteryTotal || 0) + gain;
      state.run.capGranted = true;
      saveGame(true);
    }
    checkAchievements();
    if(state.mtree && state.mtree.m_seed){
      /* limit break — the second ascension */
      state.limitBroken = true;
      critCharge = 0;
      critT = 0;
      frame.classList.remove('critical'); frame.classList.remove('crit-warm'); frame.classList.remove('crit-hot');
      document.body.classList.remove('critical-mode'); document.body.classList.remove('crit-warm-mode'); document.body.classList.remove('crit-hot-mode');
      capInProgress = false;
      fanfare();
      showStory('原初回帰',
        '森が天井に届き、無秩序の自然があふれ出した、その瞬間——{PlayerName}の手が、謎の力に触れた。<br>荒ぶる森が、すっと静まる。呑まれるはずだった森は、御す力を得たのだった。<br><br>謎の通貨の名が分かる：<b>「原初の核」</b>。原初掌握の全容が開かれ、<b>原初回帰</b>の層に届いた証になる。<br>もう森が天井で終わることはない。生産は旧き天井を超えて、どこまでも伸びていく。',
        function(){ sayPriority('掴んだわ……！ 無秩序の自然を、御す力を。もう森に呑まれることはないの。{PlayerName}、見てて。ここから先は、誰も見たことのない森よ。'); });
      toast('<b>原初回帰</b>：謎の通貨は「原初の核」だった');
      refresh();
      saveGame(true);
      return;
    }
    var pend = pendingCores(true);
    showStory('無秩序の自然',
      '生産が旧き天井（約1.8e308）に達した。森は制御を失って荒ぶり、蔦と花と光が渦になって——{PlayerName}とミューを、呑み込んだ。<br><br>この周回はここで終わり、<b>強制自然転輪</b>になる。森の核は通常の計算で <b>+' + fmt(pend) + '</b> 得られるわ。<br>そして、呑まれた森の奥から、正体不明の通貨が <b>' + gain + ' 個</b> こぼれ落ちてきた……。',
      function(){ capInProgress = false; doAscend(true); });
    refresh();
    saveGame(true);
  }
  $('ascendBtn').addEventListener('click', function(){
    if(!canAscend()) return;
    var mysPendC = pendingMystery();
    var bdM = coreBreakdown(capAscensionNow());
    var mysTxt = mysPendC > 0 ? '<br>カンスト超えの実りとして <b>原初の核 +' + fmt(mysPendC) + '</b> も得られるわ。' : '';
    $('ascConfirmText').innerHTML = 'しずく・花・通常強化・一度きりの恵みを還すわ。' + coreForecastHTML(bdM) + mysTxt + '<br>実績とツリーは残るから、安心してちょうだい。';
    $('ascModal').classList.add('open');
  });
  $('ascCancel').addEventListener('click', function(){ $('ascModal').classList.remove('open'); });
  $('ascConfirm').addEventListener('click', function(){ $('ascModal').classList.remove('open'); doAscend(); });

