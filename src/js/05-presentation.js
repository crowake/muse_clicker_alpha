  /* ================= portrait loading with auto-retry ================= */
  var portrait = frame.querySelector('img.portrait');
  var imgLoading = $('imgLoading'), imgLoadingText = $('imgLoadingText');
  var IMG_SRC = 'assets/muse.webp', ALRAUNE_SRC = 'assets/alraune.webp?v=2', IMG_MAX_RETRIES = 4, imgAttempt = 0, imgDone = false;
  function portraitReady(){
    if(imgDone) return;
    imgDone = true;
    frame.classList.add('ready');
    /* if an alraune swap was requested before the main portrait
       finished loading, apply it now that the image is ready
       (alrauneShown is declared later in this scope; it is only
       ever true after the whole script has run). Cache check:
       touch src only when it differs from the desired image. */
    if(alrauneShown && portrait.getAttribute('src') !== ALRAUNE_SRC) portrait.src = ALRAUNE_SRC;
  }
  function portraitFailed(){
    if(imgDone) return;
    if(imgAttempt >= IMG_MAX_RETRIES){
      imgLoading.classList.add('failed');
      imgLoadingText.textContent = '読み込みに時間がかかっているみたい。';
      return;
    }
    var delay = 600 * Math.pow(2, imgAttempt);
    imgAttempt++;
    setTimeout(tryPortrait, delay);
  }
  function tryPortrait(){
    var probe = new Image();
    probe.onload = function(){
      if(alrauneShown){ if(portrait.getAttribute('src') !== ALRAUNE_SRC) portrait.src = ALRAUNE_SRC; }
      else portrait.src = probe.src;
      portraitReady();
    };
    probe.onerror = portraitFailed;
    probe.src = IMG_SRC + '?retry=' + imgAttempt;
  }
  if(portrait.complete && portrait.naturalWidth > 0) portraitReady();
  else if(portrait.complete && portrait.naturalWidth === 0) portraitFailed();
  else { portrait.addEventListener('load', portraitReady); portrait.addEventListener('error', portraitFailed); }
  $('imgRetry').addEventListener('pointerdown', function(e){ e.stopPropagation(); });
  $('imgRetry').addEventListener('click', function(){
    imgLoading.classList.remove('failed');
    imgLoadingText.textContent = '森を読み込んでいます…';
    imgAttempt = 0; tryPortrait();
  });

  /* ================= sound =================
     Load-time (and any burst) sounds must never stack into a
     clipping blast. The guards, in order:
       1. The AudioContext is created and resumed ONLY on a real user
          gesture. Sounds attempted before the first tap are dropped,
          never queued — a suspended context freezes currentTime, so
          tones scheduled during load used to pile onto the same
          instant and all fire at once when the context finally ran.
       2. sfxBootMute is on throughout initialisation (including the
          offline-progress simulation): progress made while away is
          reported by the offline modal, silently, not by a burst of
          chimes and fanfares for every flower and achievement it
          produced. It is lifted at the end of init below.
       3. When the context first unlocks, every sound the load (or
          the pre-unlock ticks) "would have played" is DISCARDED,
          never replayed: markUnlocked() resets the ambient throttle
          clocks, and AMBIENT sounds — bloom chimes and achievement
          fanfares, everything the game plays on its own rather than
          in direct answer to a tap — stay muted for a settle window
          of a few seconds after the unlock. The cluster that used
          to greet the first tap (a backlog fanfare + the idle
          garden's chimes + the tap itself, all in one instant) can
          no longer form; only the tap's own pluck plays.
       4. Ambient sounds share one gate on top of their own limits:
          at least 500ms between any two of them, chimes at most
          once a second, fanfares at most once every two seconds,
          however busy the garden gets.
       5. Every tone runs through one master gain + a hard
          compressor ceiling, simultaneous voices are capped, and
          a hidden (background) page is always silent. */
  var actx = null, masterIn = null, audioUnlocked = false;
  var sfxBootMute = true;
  var sfxUnlockedAt = 0;
  var AMBIENT_SETTLE_MS = 3000;
  var lastChimeAt = 0, lastFanfareAt = 0, lastAmbientAt = 0, lastPluckAt = 0;
  var activeVoices = 0, MAX_VOICES = 6;
  function ensureCtx(){
    if(actx) return actx;
    try{
      actx = new (window.AudioContext || window.webkitAudioContext)();
      var comp = actx.createDynamicsCompressor();
      comp.threshold.value = -24; comp.knee.value = 12; comp.ratio.value = 20;
      comp.attack.value = 0.002; comp.release.value = 0.3;
      comp.connect(actx.destination);
      masterIn = actx.createGain();
      masterIn.gain.value = 0.45;
      masterIn.connect(comp);
    }catch(e){ actx = null; masterIn = null; }
    return actx;
  }
  function markUnlocked(){
    if(!actx || actx.state !== 'running') return;
    var first = !audioUnlocked;
    audioUnlocked = true;
    if(first){
      sfxUnlockedAt = Date.now();
      /* discard, never replay: reset the ambient clocks so the
         settle window starts clean and nothing "reserved" during
         loading can fire as a cluster now */
      lastChimeAt = sfxUnlockedAt;
      lastFanfareAt = sfxUnlockedAt;
      lastAmbientAt = sfxUnlockedAt;
    }
  }
  function unlockAudio(){
    if(!ensureCtx()) return;
    if(actx.state === 'suspended'){
      var p = actx.resume();
      if(p && p.then) p.then(markUnlocked);
      markUnlocked();
    }else{
      markUnlocked();
    }
  }
  /* capture phase, so the unlocking gesture lands before the game's
     own pointerdown handler and that first tap's pluck still plays */
  window.addEventListener('pointerdown', unlockAudio, true);
  window.addEventListener('keydown', unlockAudio, true);
  window.addEventListener('touchend', unlockAudio, true);
  function tone(freq, t0, dur, vol, type){
    if(!state.settings.sound) return;
    if(sfxBootMute || !actx || !masterIn) return;
    if(document.hidden) return;
    if(actx.state === 'running' && !audioUnlocked) markUnlocked();
    if(!audioUnlocked || actx.state !== 'running') return;
    if(activeVoices >= MAX_VOICES) return;
    try{
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      var now = actx.currentTime + t0;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(masterIn);
      activeVoices++;
      o.onended = function(){ activeVoices = Math.max(0, activeVoices - 1); };
      o.start(now); o.stop(now + dur + 0.05);
    }catch(e){}
  }
  var penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  /* The tap sound stays immediate and per-tap, with only a 50ms
     floor so a doubled event (pointerdown + key repeat, etc.) can
     never machine-gun two plucks into the same instant. */
  function pluck(){
    var nowMs = Date.now();
    if(nowMs - lastPluckAt < 50) return;
    lastPluckAt = nowMs;
    tone(penta[Math.floor(Math.random()*penta.length)], 0, 0.35, 0.06, 'triangle');
  }
  /* Ambient gate shared by chime and fanfare: nothing ambient plays
     during the post-unlock settle window, and no two ambient sounds
     start within 500ms of each other. Attempts that arrive while
     the gate is shut are dropped, not queued. */
  function ambientReady(nowMs){
    if(!sfxUnlockedAt) return false;
    if(nowMs - sfxUnlockedAt < AMBIENT_SETTLE_MS) return false;
    if(nowMs - lastAmbientAt < 500) return false;
    return true;
  }
  /* The bloom chime is rate-limited: bee auto-taps (and spirit
     growth) can bloom several flowers inside a single 250ms tick,
     and a busy garden blooms on its own several times a second —
     an unbroken stream of chimes reads as a blast, so at most one
     chime a second ever sounds. */
  function chime(){
    var nowMs = Date.now();
    if(nowMs - lastChimeAt < 1000) return;
    if(!ambientReady(nowMs)) return;
    lastChimeAt = nowMs;
    lastAmbientAt = nowMs;
    tone(1318.5, 0, 0.5, 0.05, 'sine'); tone(1760.0, 0.09, 0.6, 0.04, 'sine');
  }
  /* The fanfare is rate-limited too, and callers that unlock several
     things at once (above all checkAchievements, which can grant a
     whole ladder of achievements in a single pass after offline
     progress or a version update) play it ONCE per batch — one
     fanfare per achievement stacked 4 oscillators apiece, and a
     dozen simultaneous fanfares are exactly the load-time blast
     this guards against. */
  function fanfare(){
    var nowMs = Date.now();
    if(nowMs - lastFanfareAt < 2000) return;
    if(!ambientReady(nowMs)) return;
    lastFanfareAt = nowMs;
    lastAmbientAt = nowMs;
    tone(523.25,0,0.4,0.05,'triangle'); tone(659.25,0.12,0.4,0.05,'triangle'); tone(783.99,0.24,0.55,0.05,'triangle'); tone(1046.5,0.36,0.7,0.05,'sine');
  }

  /* ================= toast & lines ================= */
  /* A toast dismisses itself after settings.toastMs, or at once
     when tapped (the stack itself stays pointer-events:none, so
     only an actual toast swallows the tap). settings.toastLines
     clamps long texts; settings.toastPos moves the whole stack
     via applyToastPos(). At most three toasts show at once. */
  function toast(html){
    var box = $('toasts');
    var t = document.createElement('div');
    t.className = 'toast'; t.innerHTML = named(html);
    var st = (typeof state !== 'undefined' && state && state.settings) ? state.settings : null;
    var lines = st ? (Number(st.toastLines) || 0) : 0;
    if(lines > 0){
      t.style.display = '-webkit-box';
      t.style.setProperty('-webkit-box-orient', 'vertical');
      t.style.setProperty('-webkit-line-clamp', String(lines));
      t.style.overflow = 'hidden';
    }
    var dismiss = function(){
      if(t.__gone) return;
      t.__gone = true;
      if(t.__timer) clearTimeout(t.__timer);
      t.style.opacity = '0'; t.style.transition = 'opacity .4s';
      setTimeout(function(){ t.remove(); }, 420);
    };
    t.addEventListener('click', dismiss);
    box.appendChild(t);
    var ms = st ? Number(st.toastMs) : NaN;
    if([1500, 3400, 6000, 10000].indexOf(ms) < 0) ms = 3400;
    t.__timer = setTimeout(dismiss, ms);
    while(box.children.length > 3) box.removeChild(box.firstChild);
  }
  function applyToastPos(){
    var box = $('toasts');
    if(!box) return;
    var pos = (typeof state !== 'undefined' && state && state.settings) ? state.settings.toastPos : 'bottom';
    box.classList.toggle('pos-top', pos === 'top');
    box.classList.toggle('pos-center', pos === 'center');
  }

  /* ================= new-element notices =================
     A discovery is announced three ways at once: the toast (which
     fades), a persistent 新規 badge on the item itself and a count
     badge on its tab (which stay until the player looks), and an
     entry in the 発見の記録 log in the stats tab (which stays for
     good). state.newsSeen remembers every key ever announced, so a
     per-run element that returns after an ascension is announced
     only the first time it ever appears. */
  function ensureNews(){
    if(!state.news) state.news = {};
    if(!state.newsSeen) state.newsSeen = {};
    if(!state.newsLog) state.newsLog = [];
  }
  function notifyNew(key, label){
    ensureNews();
    if(state.newsSeen[key]) return;
    state.newsSeen[key] = 1;
    state.news[key] = label;
    state.newsLog.unshift({ label: label, at: Date.now() });
    if(state.newsLog.length > 40) state.newsLog.length = 40;
    toast('新しい要素 <b>' + label + '</b> が現れたわ');
    renderNewsBadges();
  }
  /* Unlock announcements share one wording, assembled only here.
     Unlike a discovery (notifyNew), an unlock registers no badge
     and no log entry — it has always been toast-only, and stays so. */
  function announceUnlock(kind, name, bonusTxt){
    if(kind === 'ach') toast('実績解放 <b>' + name + '</b>（' + bonusTxt + '）');
    else toast('ツリー解放 <b>' + name + '</b>');
  }
  /* 新しいキー系統はここに1行足す。所属タブ（shop/asc）・消去ポイント
     （clear）・旧セーブ既読化の seed を1行に揃えることで、消去先のない
     キーは定義時点で生まれない。タブの集合と消去ポイントの解決は
     この表から生成する。 */
  var NEWS_REGISTRY = [
    { p: 'once:', shop: true, seed: function(){ var ks = []; ONCE.forEach(function(def){ if(state.once[def.id] || onceIsVisible(def)) ks.push('once:' + def.id); }); return ks; } },
    { p: 'ms:', shop: true, seed: function(){ var ks = []; MILESTONES.forEach(function(def){ if(state.ms[def.id] || state.lv[def.upg] >= def.need) ks.push('ms:' + def.id); }); return ks; } },
    { p: 'upg:', shop: true, seed: function(){ var ks = []; UPGRADES.forEach(function(def){ if(def.late && state.tree.root) ks.push('upg:' + def.id); }); return ks; } },
    { p: 'bulk', shop: true, seed: function(){ return bulkUnlocked() ? ['bulk'] : []; } },
    { p: 'oncebulk', shop: true, seed: function(){ return state.ach.asc_t5 ? ['oncebulk'] : []; } },
    { p: 'hivebulk', shop: true, seed: function(){ return state.ach.hive_t1000 ? ['hivebulk'] : []; } },
    { p: 'capbreak:', shop: true, seed: function(){ var ks = []; if(state.ach.reach_t17) ks.push('capbreak:1'); if(state.ach.reach_t50) ks.push('capbreak:2'); if(state.ach.reach_t125) ks.push('capbreak:3'); return ks; } },
    { p: 'bee', shop: true, clear: ['panel:bee', 'card:bee'], seed: function(){ var ks = []; if(state.bee && state.bee.fields) BEE_FIELDS.forEach(function(f){ if(state.bee.fields[f.id]) ks.push('bee:' + f.id); }); return ks; } },
    { p: 'soil', shop: true, clear: ['panel:soil', 'card:soil'], seed: function(){ return soilUnlocked() ? ['soil'] : []; } },
    { p: 'bird', shop: true, clear: ['panel:bird', 'card:bird'], seed: function(){ var ks = []; if(birdUnlocked()) ks.push('bird'); if(state.bird && (state.bird.carried || 0) >= 1) ks.push('bird:grove'); return ks; } },
    { p: 'vine', shop: true, clear: ['panel:vine', 'card:vine'], seed: function(){ return vineUnlocked() ? ['vine'] : []; } },
    { p: 'fruit', shop: true, clear: ['panel:fruit', 'fruitbox'], seed: function(){ return fruitUnlocked() ? ['fruit'] : []; } },
    { p: 'plot:', clear: ['panel:fruit', 'fruitbox'], seed: function(){ var ks = []; if(state.ach.reach_t125) ks.push('plot:reach_t125'); if(state.ach.reach_t175) ks.push('plot:reach_t175'); if(state.ach.reach_t225) ks.push('plot:reach_t225'); return ks; } },
    { p: 'tree:', asc: true, clear: ['tree'], seed: function(){ var ks = []; ['fr_garden', 'so_home', 'bd_home', 'vn_home'].forEach(function(id){ if(TREE[id] && nodeRevealed(TREE[id])) ks.push('tree:' + id); }); return ks; } },
    { p: 'ceil:', asc: true, seed: function(){ var ks = []; if(capRevealed()) CEILTREE.forEach(function(n){ if(n.reveal(state)) ks.push('ceil:' + n.id); }); return ks; } },
    { p: 'mys:', asc: true, seed: function(){ return capRevealed() ? ['mys:card'] : []; } },
    { p: 'ptree:', clear: ['ptree'], seed: function(){ return ptreeDiscovered() ? ['ptree:card'] : []; } }
  ];
  var SHOP_NEWS_PREFIXES = NEWS_REGISTRY.filter(function(r){ return r.shop; }).map(function(r){ return r.p; });
  var ASC_NEWS_PREFIXES = NEWS_REGISTRY.filter(function(r){ return r.asc; }).map(function(r){ return r.p; });
  function newsPrefixesFor(point){
    var out = [];
    NEWS_REGISTRY.forEach(function(r){ if(r.clear && r.clear.indexOf(point) >= 0) out.push(r.p); });
    return out;
  }
  function clearNewsAt(point){ clearNews(newsPrefixesFor(point)); }
  function newsCountBy(prefixes){
    ensureNews();
    var n = 0;
    for(var k in state.news){
      for(var i = 0; i < prefixes.length; i++){
        if(k.indexOf(prefixes[i]) === 0){ n++; break; }
      }
    }
    return n;
  }
  function setNewsCnt(id, n){
    var el = $(id);
    if(!el) return;
    if(el.getAttribute('data-n') === String(n)) return;
    el.setAttribute('data-n', String(n));
    el.textContent = n > 0 ? ('新規 ' + n) : '';
    el.classList.toggle('on', n > 0);
  }
  function renderNewsBadges(){
    ensureNews();
    setNewsCnt('newsCntShop', newsCountBy(SHOP_NEWS_PREFIXES));
    setNewsCnt('newsCntAsc', newsCountBy(ASC_NEWS_PREFIXES));
    var total = 0;
    for(var k in state.news) total++;
    setNewsCnt('newsCntStats', total);
    var fn = $('fruitNew');
    if(fn) fn.style.display = state.news['fruit'] ? '' : 'none';
  }
  function clearNews(prefixes){
    ensureNews();
    var changed = false;
    for(var k in state.news){
      for(var i = 0; i < prefixes.length; i++){
        if(k.indexOf(prefixes[i]) === 0){ delete state.news[k]; changed = true; break; }
      }
    }
    if(changed) renderNewsBadges();
    return changed;
  }
  function renderNewsLog(){
    var ul = $('newsLogList');
    if(!ul) return;
    ensureNews();
    var sig = state.newsLog.length + '|' + (state.newsLog[0] ? state.newsLog[0].at : 0) + '|' + (state.newsLog[0] ? state.newsLog[0].label : '');
    if(ul.getAttribute('data-sig') === sig) return;
    ul.setAttribute('data-sig', sig);
    ul.innerHTML = '';
    if(!state.newsLog.length){
      var li0 = document.createElement('li');
      li0.textContent = 'まだ記録はないわ。新しい要素が現れると、ここに残るの。';
      ul.appendChild(li0);
      return;
    }
    state.newsLog.forEach(function(en){
      var li = document.createElement('li');
      var b = document.createElement('b');
      b.textContent = named(en.label);
      li.appendChild(b);
      var sp = document.createElement('span');
      sp.className = 'ntime';
      var d = new Date(en.at);
      sp.textContent = d.toLocaleDateString('ja-JP') + ' ' + d.toLocaleTimeString('ja-JP', { hour:'2-digit', minute:'2-digit' });
      li.appendChild(sp);
      ul.appendChild(li);
    });
  }
  /* Returning forests (saves from before the notice system) get
     their already-visible elements marked as seen, silently — no
     flood of stale "new" badges on the first load. */
  function seedNewsSeen(){
    ensureNews();
    NEWS_REGISTRY.forEach(function(row){
      row.seed().forEach(function(k){ state.newsSeen[k] = 1; });
    });
  }
  function playerName(){ return (state.settings.playerName || 'あなた'); }
  /* Every player-facing line refers to the player with the token
     {PlayerName}; named() swaps in the player's chosen name (default
     あなた) at render time. This is the ONE substitution mechanism:
     say()/sayPriority(), toast(), the story modal, the help popup,
     achievements, the wiki, stats and every other render path route
     their text through named() (directly, or via a sink that applies
     it), so no screen can leak the raw token — or the legacy
     placeholder あけ, which named() still accepts so text stored by
     older builds renders the same way. */
  function named(t){ return String(t).split('{PlayerName}').join(playerName()).split('あけ').join(playerName()); }
  function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  var lastSayAt = 0;
  /* Priority hold for trigger lines （トリガー系セリフの優先保持）:
     a line shown through sayPriority() — layer unlocks, stage and
     achievement milestones, ascension / cap lines, progress-zone
     advances — holds the bubble for SAY_PRIORITY_HOLD_MS. While
     the hold lasts, ordinary say() lines (tap lines, ambient
     rotation, action feedback) are dropped instead of overwriting
     it, so a milestone line can no longer be washed away by tap
     spam before it is read. A new priority line always replaces
     the held one and restarts the hold, so trigger lines keep
     their existing last-wins ordering among themselves. Blocked
     lines do not touch lastSayAt: the bubble never changed. */
  var SAY_PRIORITY_HOLD_MS = 6000;
  var sayLockUntil = 0;
  /* The bubble's current line, kept in its raw (placeholder) form so
     applyPlayerName() can re-render it when the name changes. The
     boot greeting is the initial value, matching the static HTML —
     so even a line that never passed through say() (a fresh forest's
     first greeting) picks up the player's name. */
  var lineRaw = '水晶玉に触れてごらん。{PlayerName}の指先で、森が目覚めるわ。';
  function renderLine(){ lineEl.textContent = named(lineRaw); }
  function say(text){
    var now = Date.now();
    if(now < sayLockUntil) return;
    /* While the hidden tap-speed egg is active, every ordinary
       line is drawn from its pool instead. Priority lines never
       pass through here (sayPriority writes the bubble itself),
       so trigger lines still interrupt, and once their hold ends
       the next ordinary line is an egg line again. */
    if(eggActive) text = pickLine(EGG_LINES);
    lastSayAt = now;
    lineRaw = String(text);
    renderLine();
  }
  function sayPriority(text){
    var now = Date.now();
    lastSayAt = now;
    sayLockUntil = now + SAY_PRIORITY_HOLD_MS;
    lineRaw = String(text);
    renderLine();
  }
  /* Tap-line throttle （連打中のセリフ切り替わり抑制）: doClick
     asks for a line every 12 / 25 taps, which at rapid-fire speeds
     (a 50 ms auto-clicker lands 20 taps a second) would repaint
     the bubble several times a second — no line stays up long
     enough to read. Tap lines therefore only land once the line
     currently on screen has had SAY_TAP_MIN_MS to be read; the
     taps in between stay silent. The gate reads lastSayAt, which
     say()/sayPriority() stamp on every real change, so a fresh
     action or trigger line also earns its reading time before a
     tap line may follow it. While the tap-speed egg is active
     this is what paces its lines too: they still rotate at
     random, but at most once per SAY_TAP_MIN_MS. */
  var SAY_TAP_MIN_MS = 3000;
  function sayTap(text){
    if(Date.now() - lastSayAt < SAY_TAP_MIN_MS) return;
    say(text);
  }

  /* ---- hidden easter egg: superhuman manual tap speed ----
     Watches ONLY real manual taps: eggObserveTap() is called from
     the frame's pointerdown handler and nowhere else, so bee
     auto-clicks (settled arithmetically in beeAutoTap, never routed
     through doClick) and every other internal caller can never be
     counted. The observation is side-effect free — it never touches
     the tap's production path, it only timestamps the event.
     Trigger: the rolling 1-second window of manual taps stays
     above EGG_RATE for EGG_SUSTAIN_MS continuously. EGG_RATE sits
     in the gap no hand can cross but a tool clears without trying:
     the fastest human tapping tops out around 10–12 a second,
     while a 50 ms-interval auto-clicker holds a steady 20 — field
     testing at exactly that pace fired the old 25 threshold only
     marginally, so the bar now sits at 15 with a shorter sustain. While active, say() draws from
     EGG_LINES (see say()); sayPriority() lines still interrupt.
     When the rate stays at or below the threshold for EGG_CALM_MS,
     the egg ends and one settling line is shown (through
     sayPriority, once any trigger hold has expired, exactly once).
     Purely transient: nothing here is saved, and nothing about it
     appears in achievements, stats, help or the wiki. */
  var EGG_LINES = [
    'えっ……なに、その指……速すぎるわ……',
    'あっ、ちょっと……そんなに連打されたら……',
    'んっ……ま、待って……ついていけない……',
    'あっ……あっ……そんな激しくされたら、私……',
    'んっ……だめ……水晶玉が、震えて……',
    'はぁ……っ……指、止めて……止めなくても、いいけど……',
    '……っあ……森の奥まで、響いてる……',
    'もう……っ……限界……そんなにされたら、壊れちゃう……',
    'あっ……んっ……{PlayerName}の指、意地悪……'
  ];
  var EGG_SETTLE_LINE = 'はぁ……はぁ……やっと、落ち着いた……。……少し、名残惜しいかも。';
  var EGG_RATE = 15;          /* taps per second that must be exceeded: above any hand (~12 max), below a 50 ms auto-clicker (20) */
  var EGG_SUSTAIN_MS = 1000;  /* time above the rate before it fires */
  var EGG_CALM_MS = 1500;     /* time at/below the rate before it settles */
  var eggTapTimes = [];
  var eggHotSince = 0;
  var eggActive = false;
  var eggCalmSince = 0;
  var eggSettlePending = false;
  function eggObserveTap(now){
    eggTapTimes.push(now);
    while(eggTapTimes.length && eggTapTimes[0] <= now - 1000) eggTapTimes.shift();
    if(eggActive) return;
    if(eggTapTimes.length > EGG_RATE){
      if(!eggHotSince) eggHotSince = now;
      else if(now - eggHotSince >= EGG_SUSTAIN_MS){
        eggActive = true;
        eggSettlePending = false;
        say(pickLine(EGG_LINES));
      }
    }else{
      eggHotSince = 0;
    }
  }
  function eggTick(now){
    while(eggTapTimes.length && eggTapTimes[0] <= now - 1000) eggTapTimes.shift();
    if(eggActive){
      if(eggTapTimes.length > EGG_RATE){
        eggCalmSince = 0;
      }else if(!eggCalmSince){
        eggCalmSince = now;
      }else if(now - eggCalmSince >= EGG_CALM_MS){
        eggActive = false;
        eggCalmSince = 0;
        eggHotSince = 0;
        eggSettlePending = true;
      }
    }else if(eggTapTimes.length <= EGG_RATE){
      eggHotSince = 0;
    }
    if(eggSettlePending && now >= sayLockUntil){
      eggSettlePending = false;
      sayPriority(EGG_SETTLE_LINE);
    }
  }

  /* ---- Muse's lines follow the run's progress: early / growth /
     deep / unease as the ceiling nears / desperate inside the
     critical zone / after the limit break, when she has control. */
  var growthLines = [
    '森が育ってきたわね。しずくの流れが、小川みたいになってきた。',
    'いい実り……。{PlayerName}の森、ぐんぐん大きくなってるわ。',
    '精霊たちも張り切ってるの。この調子でいきましょ。'
  ];
  var deepLines = [
    'すごい……森の密度が、もう別物よ。{PlayerName}の森、どこまで育つのかしら。',
    'しずくの音が、雨みたいに聞こえるわ。豊かな森ね。',
    '森の奥が、ときどきざわつくの。……気のせいかしら。'
  ];
  var uneaseLines = [
    '……ん？ 今、蔦の伸び方、少しだけ速くなかった？ ……気のせいかしら。',
    'しずくの音が、さっきより近い気がするの。でも、まだ穏やかよ。',
    '森が、ほんの少し急いでるみたい。……まあ、{PlayerName}が育ててくれてるからよね。'
  ];
  var criticalLines = [
    '{PlayerName}、聞いて……！ 森が、私の言うことを聞かなくなってきてるの……！',
    'ねえ{PlayerName}、そばにいて……！ 何か大きなことが、起きそうなの……！',
    '蔦が止まらないの。ねえ{PlayerName}、見てて……私、まだここにいるから……！',
    '怖くない、怖くないけど……この森、私にも御しきれない……！',
    'しずくが、滝みたいに……！ {PlayerName}、手を離さないで……！'
  ];
  /* Critical stage 1 (timer just started): her voice shakes a
     little, but she still believes she can keep up. */
  var critLinesEarly = [
    '……あれ。蔦が、私の思ったより先まで伸びてる。……もう一度、声をかけてみるわ。',
    'ねえ{PlayerName}、少しだけ様子が違うの。まだ大丈夫——だと思うけど、見てて？',
    'しずくの流れが速くなってきた……。ん、まだ追いつけるわ。'
  ];
  /* Critical stage 2 (timer well in): clearly alarmed, asking
     the player to stay close — but still fighting to hold the forest. */
  var critLinesMid = [
    '{PlayerName}、蔦が止まらなくなってきてる……！ 私の声、届きにくくなってるの……！',
    '速い、速すぎるわ……！ ねえ{PlayerName}、そばにいて。森が荒れてきてる……！',
    'しずくが溢れて……！ {PlayerName}、離れないで。私、まだ抑えようとしてるから……！'
  ];
  /* Critical stage from the zone's single timer critT: 0 outside
     the zone, then 1 / 2 / 3 purely by elapsed time since entry
     (stage 2 at CRIT_STAGE2_T, stage 3 at CRIT_STAGE3_T). Both the
     warning lines and the frame演出 read this one stage, so voice
     and visuals always escalate together, on the one clock. */
  function critStage(){
    if(!critActive()) return 0;
    if(critT < CRIT_STAGE2_T) return 1;
    if(critT < CRIT_STAGE3_T) return 2;
    return 3;
  }
  function critLine(){
    var st = critStage();
    /* Stage 0 means the zone is not active — above all, the primal
       gift not yet bought — so no critical line may come out of
       here at all: fall back to the faint-unease pool instead. */
    if(st === 0) return pickLine(uneaseLines);
    if(st === 1) return pickLine(critLinesEarly);
    if(st === 2) return pickLine(critLinesMid);
    return pickLine(criticalLines);
  }

  var controlLines = [
    'ふふ、今の私たちは森の法則の外側にいるの。どこまでも行けるわよ、{PlayerName}。',
    '無秩序の自然は、もう私たちの味方よ。呑まれる心配なんて、ないわ。',
    '天井の先の景色……悪くないでしょ？ {PlayerName}と一緒なら、もっと遠くまで。'
  ];
  function pickLine(arr){ return arr[Math.floor(Math.random() * arr.length)]; }

