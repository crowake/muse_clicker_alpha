  /* ================= vines （巡る蔦） ============================
     The e200 band's layer: the plant kingdom's main act, and the
     source of Muse's own power — the vine itself. Two-stage
     unlock like the other layers: the e200-band blessing 根源の
     蔦の恵み for the run; the tree node 巡る蔦 (off the crown)
     makes it permanent. The web （巡り） grows from the OTHER
     layers' development this run — bloomed flowers, the pollinated
     stock, the chirping stock, growing plants (garden + groves) —
     so the more of the forest is alive, the faster the vine
     spreads. Its lift is the web's own log weight plus the
     lifetime woven weight. (The former network amplification — a
     share of the other layers' combined log lift added again —
     was retired in the e200 redesign STAGE 1: the vine now grows
     on its own and is allocated to quests; see the vine2 section.)
     The per-run web resets at ascension; the lifetime woven total
     persists and lifts production even in runs where the vine is
     closed. */
  var VINE_RATE = 0.25;             /* web per second per network point */
  var VINE_WEB_LOG = 2.5;           /* the web's own log weight */
  var VINE_WOVEN_LOG = 1.0;         /* lifetime woven weight */
  var VINE_AMP = 0.15;              /* retired: former network amplification share (kept only so old references read 0-effect; vineBoostLog no longer uses it) */
  function vineUnlocked(){ return !!((state.tree && state.tree.vn_home) || (state.once && state.once.vineroot)); }
  /* Network points: how much living forest the vine has to climb.
     Each source contributes on a log scale (stocks) or directly
     (plants), so every layer feeds the web and none dominates. */
  function vinePoints(){
    var p = 0;
    p += Math.log10(1 + (state.flowers || 0));
    if(state.bee) p += Math.log10(1 + (state.bee.pollinated || 0));
    if(state.bird) p += Math.log10(1 + (state.bird.song || 0));
    p += totalPlants(Date.now());
    return p;
  }
  function vineRate(){
    if(!vineUnlocked()) return 0;
    return VINE_RATE * vinePoints() * (state.tree.vn_deep ? 2 : 1);
  }
  /* beta.18 return acceleration （復帰加速）: below the remembered
     peak, the web additionally regrows at (peak − web) × N per
     second. N is a plain rate: base 0.005/s, doubled by the tree
     node 束ねる蔦 (vn_bind), and scaled by (1 + vine2.retPow)
     from the 深く根を張る repeatables. Never throws on a missing
     or broken vine2. */
  function vineReturnN(){
    var n = 0.005;
    if(state.tree && state.tree.vn_bind) n *= 2;
    try{
      var v2 = state.vine2;
      if(v2 && typeof v2 === 'object'){
        var rp = Number(v2.retPow);
        if(isFinite(rp) && rp > 0) n *= (1 + rp);
      }
    }catch(e){}
    return n;
  }
  function vineGrow(dt){
    var v = state.vine;
    if(!v) return;
    /* the 蔦 harvest passive frames the vine category: the web
       itself spreads faster by its factor. The 蔦 SPECIALIZED
       passive speeds the vine's OWN accumulation (web and the
       lifetime woven alike — this one accumulation feeds both)
       as a separate frame. */
    var g = vineRate() * passiveMult('tsuta') * spTsutaSpeedMult() * dt;
    if(g > 0){ v.web = (v.web || 0) + g; v.woven = (v.woven || 0) + g; }
    /* beta.18: track the high-water mark, then apply the return
       bonus to the WEB ONLY. The bonus must never land in woven:
       woven counts only the base growth, so the lifetime total
       and the peak stay different things. The bonus also never
       pushes the peak up. Online only, like the base growth
       (offline settlement never calls vineGrow). */
    if((v.web || 0) > (v.peak || 0)) v.peak = v.web;
    if((v.web || 0) < (v.peak || 0) && dt > 0){
      var bonus = (v.peak - v.web) * vineReturnN() * dt;
      if(bonus > 0) v.web = v.web + bonus;
    }
  }
  function vineBoostLog(othersLog){
    /* othersLog is accepted for signature compatibility with the
       debug breakdown, but the vine no longer amplifies the other
       layers: the amplification term was retired in the e200
       redesign (STAGE 1). What remains is the vine's own weight —
       the lifetime woven term (always) and, while unlocked, the
       web's own term with the 蔦の種 multiplier and the 蔦 harvest
       passive's log. */
    if(!state.vine) return digPropLogSum('vinelog');
    var L = 0;
    /* dig equipment (STAGE 3): equipped vinelog properties add
       into the vine's own log weight */
    L += digPropLogSum('vinelog');
    var wv = state.vine.woven || 0;
    if(wv > 0) L += VINE_WOVEN_LOG * Math.log10(1 + wv);
    if(vineUnlocked()){
      var w = state.vine.web || 0;
      if(w > 0) L += VINE_WEB_LOG * Math.log10(1 + w) + Math.log10(seedMult('tsuta')) + passiveLog('tsuta');
    }
    return L;
  }
  function checkVineActive(){
    if(!state.vine) return;
    if(vineUnlocked() && !state.vine.started){
      state.vine.started = true;
      notifyNew('vine', '巡る蔦');
      sayPriority('{PlayerName}、感じて……？ 私の蔦が、森全体に巡り始めたわ。これから蔦は伸び続けて、伸びた分だけ私の手が増えていく。どこへ手を伸ばすかは、{PlayerName}が決めてちょうだい。これが、私の力の根源よ。');
    }
  }
  /* ================= vine2: 巡る蔦フェーズ基盤 (STAGE 1, β) ======
     The redesigned vine phase (e200 redesign, STAGE 1 foundation).
     The network amplification is retired: the vine no longer takes
     a share of the other layers. Instead the vine itself GROWS —
     timer growth plus fixed quest rewards, both permanent — and
     its total length becomes a count of strands the player
     ALLOCATES to quests. Quests are data-driven (VINE_QUESTS):
     a 15-quest main chain (the first five are the tutorial;
     MQ13-MQ15 and the cycle capstone are STAGE 4), 57
     repeatable quests in three directions plus the cycle
     capstone (STAGE 2 / 4) and eighteen
     one-time quests. A pooled random event (STAGE 2) also rides
     the tick while the phase is live. Growth
     milestones offer skill choices (VINE_SKILLS); unchosen skills
     return in later choices. Every permanent buff folds into the
     EXISTING safe aggregates only: production log-adds and
     all-production multipliers go through prodLogBoost() keyed on
     vine2 ownership/accumulation, growth/quest multipliers stay
     inside this system. vine2 is a permanent layer: ascension
     (natural or forced) never resets it. */
  var VINE2_BASE_RATE = 0.05; /* m per second, provisional */
  /* Repeat cooldown: REMOVED in beta.11 (user decision
     2026-11-29). Repeatables no longer rest after a completion;
     the one-completion-per-tick cap with overflow discarded is
     the only brake on refiring. The legacy cd field on quest
     states is still carried (always 0 after sanitize) purely so
     old saves keep their shape — nothing reads it any more. */
  var VINE2_MILESTONES = [30, 100, 300, 800, 2000, 4500, 10000, 22000, 45000, 90000, 160000, 300000];
  var VINE_SKILLS = [
    { id:'sk_sprout', name:'肥沃な芽', desc:'生産 ×1.5' },
    { id:'sk_sun', name:'朝日の蔦', desc:'生産 ×1,000' },
    { id:'sk_swift', name:'速やかな蔓', desc:'蔦の成長速度 ×2' },
    { id:'sk_hands', name:'蔦の手先', desc:'クエスト進行速度 ×1.5' },
    { id:'sk_offline', name:'眠りの根', desc:'オフライン成長速度 ×2' },
    { id:'sk_bloom', name:'巡りの花', desc:'生産 ×1,000,000' },
    { id:'sk_tide', name:'満ちる園', desc:'生産 ×2' },
    { id:'sk_weave', name:'編み目', desc:'クエスト進行速度 ×2' },
    { id:'sk_event', name:'兆しの蔦', desc:'兆しの力 +10（取得時）' },
    { id:'sk_eternal', name:'常盤の蔦', desc:'蔦の成長速度 ×3' },
    { id:'sk_star', name:'星を掴む蔓', desc:'生産 ×1,000,000,000,000' },
    { id:'sk_world', name:'世界を巡る', desc:'生産 ×3' }
  ];
  var VINE_SKILL_BY_ID = {};
  VINE_SKILLS.forEach(function(s){ VINE_SKILL_BY_ID[s.id] = s; });
  /* Quest definitions (all numbers provisional, STAGE 1;
     MQ13-MQ15 and the cycle capstone added in STAGE 4):
     reqType 'work' advances by the strands a quest's ratio share
     apportions to it; 'grow' completes
     when the total vine length reaches req. reward fields:
     growth (m, permanent), envLog (production log-add, accumulated),
     selfPow (growth-rate accumulation), eventPower, parallel
     (parallel-slot bonus), flag (one-time oqFlags key), equipSlot
     (permanent equipment slot, STAGE 3), cycleLog / cycleTurn
     (the closed cycle's blessing, STAGE 4). A quest may also carry
     gateQuest: it stays hidden and unstartable until that quest
     is done. */
  var VINE_QUESTS = [
    { id:'mq1', kind:'main', reqType:'grow', name:'最初の蔓', req:20, reward:{ growth:90 },
      desc:'蔦は、放っておいても少しずつ伸びていく。まずは総延長が 20m に届くのを見届けて。' },
    { id:'mq2', kind:'main', reqType:'work', name:'手を伸ばす', req:35000, reward:{ growth:180 }, prev:'mq1',
      desc:'伸びた蔦は「本数」として数えられる。本数は進行中の仕事へ「重み」で配られるの。重みを大きくした仕事ほど受け取る本数が増えて、その分だけ速く進むわ。' },
    { id:'mq3', kind:'main', reqType:'work', name:'巡りの仕事', req:130000, reward:{ growth:300 }, prev:'mq2',
      desc:'本数が増えれば、仕事はもっと速く回る。巡りの感触を掴んで。' },
    { id:'mq4', kind:'main', reqType:'work', name:'実りの兆し', req:300000, reward:{ growth:500 }, prev:'mq3',
      desc:'蔦が育つ節目ごとに、新しい力を選べるようになる。大きな実りを運んできて。' },
    { id:'mq5', kind:'main', reqType:'work', name:'チュートリアル卒業', req:600000, reward:{ growth:800, parallel:2 }, prev:'mq4',
      desc:'一人前の巡らせ手になるための、最後の仕上げ。新しい依頼も開くわ。' },
    { id:'mq6', kind:'main', reqType:'work', name:'気配の輪郭', req:4500000, reward:{ growth:1200, parallel:2, envLog:1 }, prev:'mq5',
      desc:'最初から感じていた気配は、蔦が伸びる先で少しだけ輪郭を持ち始めた。静かに、確かに、そこにある。' },
    { id:'mq7', kind:'main', reqType:'work', name:'静かな異常', req:10000000, reward:{ growth:1800 }, prev:'mq6',
      desc:'蔦の巡る先々で、ほんの少しだけ森の様子が違う。騒ぎ立てるようなものじゃない。でも、確かに違う。' },
    { id:'mq8', kind:'main', reqType:'work', name:'辿る手', req:20000000, reward:{ growth:2600, parallel:2 }, prev:'mq7',
      desc:'気配は逃げない。近づいても遠ざからない。ただ、蔦の届く先でずっと待っているみたい。' },
    { id:'mq9', kind:'main', reqType:'work', name:'深い巡り', req:700000000, reward:{ growth:2000, envLog:2 }, prev:'mq8',
      desc:'深く巡るほど、気配は濃くなる。森の全部が、同じ方向を向いて静まり返っている気がする。' },
    { id:'mq10', kind:'main', reqType:'work', name:'近づく影', req:1100000000, reward:{ growth:3000, parallel:2 }, prev:'mq9',
      desc:'もう遠くない。蔦の先端が震えるのは、怖いからじゃない。何かに、触れかけているから。' },
    { id:'mq11', kind:'main', reqType:'work', name:'あと一歩の静けさ', req:1400000000, reward:{ growth:4500, envLog:3 }, prev:'mq10',
      desc:'森が息を潜めている。最初から感じていた気配は、今はもうすぐそこにある。' },
    { id:'mq12', kind:'main', reqType:'work', name:'巡りの果て', req:1800000000, reward:{ growth:7000, parallel:1, envLog:4 }, prev:'mq11',
      desc:'蔦はまだ伸びる。この先で待つものに届くまで、あと少し——巡りは続いていく。' },
    /* ---- STAGE 4: the deepest reach (MQ13-MQ15) ----
       The spine follows the presence the vines have felt since
       the phase began. MQ15 is where the roots close the food
       chain into a cycle: what falls returns, and the forest
       becomes one wheel. Its reward opens the permanent cycle
       accumulation (cycleLog / cycleTurns) and the capstone
       repeatable below. The story stops at approach — the
       presence is close now, beyond doubt — and nothing here
       anticipates the discovery itself. */
    { id:'mq13', kind:'main', reqType:'work', name:'間近な気配', req:2500000000, reward:{ growth:12000, envLog:5 }, prev:'mq12',
      desc:'蔦と根が広がるにつれて、最初から感じていた気配のありかは、もう曖昧なものじゃなくなってきた。逃げも隠れもしない。ただ、ずっとそこに在り続けている。' },
    { id:'mq14', kind:'main', reqType:'work', name:'根の到達', req:3500000000, reward:{ growth:16000, envLog:6, equipSlot:1 }, prev:'mq13',
      desc:'根が、気配のすぐ近くまで届いた。土の下で何かが静かに息づいていて、根の先がかすかに震える。もう、触れようと思えば触れられる距離よ。' },
    { id:'mq15', kind:'main', reqType:'work', name:'輪が閉じる', req:5000000000, reward:{ growth:24000, cycleLog:10, cycleTurn:1 }, prev:'mq14',
      desc:'根が森のいちばん深いところまで届いて、落ちたものが還る道がつながった。葉が落ち、実が落ち、それが土に還って次の命を養う——森がひとつの輪になる。……そして気配はもう間近で、疑いようがない。' },
    /* ---- STAGE 4: the capstone repeatable ----
       Unlocked only once MQ15 has closed the wheel (gateQuest).
       Like every repeatable its requirement never changes; each
       completion turns the wheel once more — cycleTurns +1 and
       a small FIXED cycleLog add. Additive only, never a
       compounding multiplier. */
    { id:'cycle1', kind:'repeat', reqType:'work', dir:'cycle', fam:'輪', name:'輪を回す', req:20000000000, reward:{ growth:50, cycleLog:1, cycleTurn:1 }, gateQuest:'mq15',
      desc:'閉じた輪は、回し続けてこそ輪であり続ける。落ちたものを還し続けていく。' },
    /* ---- repeatable quests (STAGE 2 full set: 52 since the
       beta.21 questPow merge folded 節を増やして手を増やす into
       風を掴んで速く巡る; the cycle capstone above is separate) ----
       Direction -> family -> tier. The six STAGE 1 quests keep
       their ids, requirements and rewards as the tier 1/2 of each
       direction's lead family; every other family shares the
       300/900/2700/8100 ladder, and within a new family the main
       reward per unit of work rises monotonically with tier.
       Requirements and rewards never change with completions. */
    { id:'env1', kind:'repeat', reqType:'work', dir:'env', layer:'flower', fam:'花壇巡り', tier:1, name:'花壇巡りⅠ', req:750000, reward:{ growth:100, envLog:0.02 },
      desc:'花壇から花壇へ、蔦を巡らせて花の様子を見て回る。' },
    { id:'env2', kind:'repeat', reqType:'work', dir:'env', layer:'flower', fam:'花壇巡り', tier:2, name:'花壇巡りⅡ', req:25000000, reward:{ growth:500, envLog:0.08 },
      desc:'庭じゅうの花壇を大きく巡る手入れ。' },
    { id:'env3', kind:'repeat', reqType:'work', dir:'env', layer:'flower', fam:'花壇巡り', tier:3, name:'花壇巡りⅢ', req:300000000, reward:{ growth:2500, envLog:0.35 },
      desc:'花壇の隅々まで蔦を行き渡らせ、土と光の巡りを整える。' },
    { id:'env4', kind:'repeat', reqType:'work', dir:'env', layer:'flower', fam:'花壇巡り', tier:4, name:'花壇巡りⅣ', req:2500000000, reward:{ growth:10000, envLog:1.5 },
      desc:'花壇という花壇を一つの庭として結ぶ大巡り。' },
    { id:'envb1', kind:'repeat', reqType:'work', dir:'env', layer:'bee', fam:'蜂の巣房に絡む', tier:1, name:'蜂の巣房に絡むⅠ', req:750000, reward:{ growth:60, envLog:0.012 },
      desc:'蜂の巣房にそっと蔦を絡め、巣のまわりの花を増やす。' },
    { id:'envb2', kind:'repeat', reqType:'work', dir:'env', layer:'bee', fam:'蜂の巣房に絡む', tier:2, name:'蜂の巣房に絡むⅡ', req:25000000, reward:{ growth:300, envLog:0.05 },
      desc:'巣房のまわりに花の通り道を編む。' },
    { id:'envb3', kind:'repeat', reqType:'work', dir:'env', layer:'bee', fam:'蜂の巣房に絡む', tier:3, name:'蜂の巣房に絡むⅢ', req:300000000, reward:{ growth:1500, envLog:0.22 },
      desc:'蜂たちの出入りを邪魔しないよう、蔦の絡ませ方を工夫する。' },
    { id:'envb4', kind:'repeat', reqType:'work', dir:'env', layer:'bee', fam:'蜂の巣房に絡む', tier:4, name:'蜂の巣房に絡むⅣ', req:2500000000, reward:{ growth:6000, envLog:0.9 },
      desc:'巣と花壇を蔦で結び、蜂の巡回路を庭の隅々まで広げる。' },
    { id:'envt1', kind:'repeat', reqType:'work', dir:'env', layer:'bird', fam:'鳥の止まり木を編む', tier:1, name:'鳥の止まり木を編むⅠ', req:750000, reward:{ growth:60, envLog:0.012 },
      desc:'鳥が休めるよう、枝に蔦を編んで小さな止まり木を作る。' },
    { id:'envt2', kind:'repeat', reqType:'work', dir:'env', layer:'bird', fam:'鳥の止まり木を編む', tier:2, name:'鳥の止まり木を編むⅡ', req:25000000, reward:{ growth:300, envLog:0.05 },
      desc:'止まり木同士を蔦でつなぎ、鳥の休憩所を増やす。' },
    { id:'envt3', kind:'repeat', reqType:'work', dir:'env', layer:'bird', fam:'鳥の止まり木を編む', tier:3, name:'鳥の止まり木を編むⅢ', req:300000000, reward:{ growth:1500, envLog:0.22 },
      desc:'高い枝にも止まり木を編み、さえずりの届く範囲を広げる。' },
    { id:'envt4', kind:'repeat', reqType:'work', dir:'env', layer:'bird', fam:'鳥の止まり木を編む', tier:4, name:'鳥の止まり木を編むⅣ', req:2500000000, reward:{ growth:6000, envLog:0.9 },
      desc:'森の木々を止まり木の連なりで結ぶ大仕事。' },
    { id:'envs1', kind:'repeat', reqType:'work', dir:'env', layer:'seed', fam:'種の眠る土を撫でる', tier:1, name:'種の眠る土を撫でるⅠ', req:750000, reward:{ growth:60, envLog:0.012 },
      desc:'種の眠る土を、蔦の先でそっと撫でて起こさないよう整える。' },
    { id:'envs2', kind:'repeat', reqType:'work', dir:'env', layer:'seed', fam:'種の眠る土を撫でる', tier:2, name:'種の眠る土を撫でるⅡ', req:25000000, reward:{ growth:300, envLog:0.05 },
      desc:'眠る種の並びに沿って、水の通り道を撫でつける。' },
    { id:'envs3', kind:'repeat', reqType:'work', dir:'env', layer:'seed', fam:'種の眠る土を撫でる', tier:3, name:'種の眠る土を撫でるⅢ', req:300000000, reward:{ growth:1500, envLog:0.22 },
      desc:'深い土の眠りを妨げず、表面だけを丁寧に撫で整える。' },
    { id:'envs4', kind:'repeat', reqType:'work', dir:'env', layer:'seed', fam:'種の眠る土を撫でる', tier:4, name:'種の眠る土を撫でるⅣ', req:2500000000, reward:{ growth:6000, envLog:0.9 },
      desc:'種の眠る土全体を一枚の布のように撫で通す。' },
    { id:'envm1', kind:'repeat', reqType:'work', dir:'env', layer:'soil', fam:'菌糸の網と結ぶ', tier:1, name:'菌糸の網と結ぶⅠ', req:750000, reward:{ growth:60, envLog:0.012 },
      desc:'土の中で広がる菌糸の網に、蔦の先をそっと結ぶ。' },
    { id:'envm2', kind:'repeat', reqType:'work', dir:'env', layer:'soil', fam:'菌糸の網と結ぶ', tier:2, name:'菌糸の網と結ぶⅡ', req:25000000, reward:{ growth:300, envLog:0.05 },
      desc:'菌糸の網の結び目を増やし、土の恵みの行き来を助ける。' },
    { id:'envm3', kind:'repeat', reqType:'work', dir:'env', layer:'soil', fam:'菌糸の網と結ぶ', tier:3, name:'菌糸の網と結ぶⅢ', req:300000000, reward:{ growth:1500, envLog:0.22 },
      desc:'網の遠くまで蔦を届かせ、結び目を丁寧に増やしていく。' },
    { id:'envm4', kind:'repeat', reqType:'work', dir:'env', layer:'soil', fam:'菌糸の網と結ぶ', tier:4, name:'菌糸の網と結ぶⅣ', req:2500000000, reward:{ growth:6000, envLog:0.9 },
      desc:'菌糸の網と蔦の巡りを一つの大きな輪に結ぶ。' },
    { id:'self1', kind:'repeat', reqType:'work', dir:'self', fam:'幹を太らせる', tier:1, name:'幹を太らせるⅠ', req:750000, reward:{ growth:100, selfPow:0.0002 },
      desc:'幹に蔦を巻き重ね、少しずつ太らせていく。' },
    { id:'self2', kind:'repeat', reqType:'work', dir:'self', fam:'幹を太らせる', tier:2, name:'幹を太らせるⅡ', req:25000000, reward:{ growth:500, selfPow:0.0006 },
      desc:'幹の周りを何重にも巡らせ、芯から太らせる大きな仕事。' },
    { id:'self3', kind:'repeat', reqType:'work', dir:'self', fam:'幹を太らせる', tier:3, name:'幹を太らせるⅢ', req:300000000, reward:{ growth:2500, selfPow:0.002 },
      desc:'幹の年輪に沿うように蔦を巡らせ、太さを底上げする。' },
    { id:'self4', kind:'repeat', reqType:'work', dir:'self', fam:'幹を太らせる', tier:4, name:'幹を太らせるⅣ', req:2500000000, reward:{ growth:10000, selfPow:0.005 },
      desc:'幹全体を巡りの力で包み、大樹の風格まで太らせる。' },
    { id:'selfs1', kind:'repeat', reqType:'work', dir:'self', fam:'陽だまりへ伸びる', tier:1, name:'陽だまりへ伸びるⅠ', req:750000, reward:{ growth:60, rewardPow:0.0001 },
      desc:'光の差す方へ、先端を少しずつ伸ばしていく。' },
    { id:'selfs2', kind:'repeat', reqType:'work', dir:'self', fam:'陽だまりへ伸びる', tier:2, name:'陽だまりへ伸びるⅡ', req:25000000, reward:{ growth:300, rewardPow:0.0003 },
      desc:'陽だまりの移ろいに合わせて、伸びる方向を細かく直す。' },
    { id:'selfs3', kind:'repeat', reqType:'work', dir:'self', fam:'陽だまりへ伸びる', tier:3, name:'陽だまりへ伸びるⅢ', req:300000000, reward:{ growth:1500, rewardPow:0.001 },
      desc:'枝葉の隙間を縫って、一番明るい場所まで届かせる。' },
    { id:'selfs4', kind:'repeat', reqType:'work', dir:'self', fam:'陽だまりへ伸びる', tier:4, name:'陽だまりへ伸びるⅣ', req:2500000000, reward:{ growth:6000, rewardPow:0.003 },
      desc:'森一番の陽だまりまで蔦を伸ばしきる。' },
    { id:'selfr1', kind:'repeat', reqType:'work', dir:'self', fam:'深く根を張る', tier:1, name:'深く根を張るⅠ', req:750000, reward:{ growth:60, retPow:0.0001 },
      desc:'土の浅いところに、細い根をそっと張る。' },
    { id:'selfr2', kind:'repeat', reqType:'work', dir:'self', fam:'深く根を張る', tier:2, name:'深く根を張るⅡ', req:25000000, reward:{ growth:300, retPow:0.0003 },
      desc:'根を一層深くまで届かせ、水の気配を掴む。' },
    { id:'selfr3', kind:'repeat', reqType:'work', dir:'self', fam:'深く根を張る', tier:3, name:'深く根を張るⅢ', req:300000000, reward:{ growth:1500, retPow:0.001 },
      desc:'岩の隙間を避けながら、根をさらに深く張り巡らせる。' },
    { id:'selfr4', kind:'repeat', reqType:'work', dir:'self', fam:'深く根を張る', tier:4, name:'深く根を張るⅣ', req:2500000000, reward:{ growth:6000, retPow:0.003 },
      desc:'届く限りの深さまで根を張り、揺るがない土台を作る。' },
    { id:'selfw1', kind:'repeat', reqType:'work', dir:'self', fam:'風を掴んで速く巡る', tier:1, name:'風を掴んで速く巡るⅠ', req:750000, reward:{ growth:60, questPow:0.0001 },
      desc:'そよ風の流れを掴んで、巡りの足取りを軽くする。' },
    { id:'selfw2', kind:'repeat', reqType:'work', dir:'self', fam:'風を掴んで速く巡る', tier:2, name:'風を掴んで速く巡るⅡ', req:25000000, reward:{ growth:300, questPow:0.0003 },
      desc:'風の通り道に沿って蔦を這わせ、巡りを速める。' },
    { id:'selfw3', kind:'repeat', reqType:'work', dir:'self', fam:'風を掴んで速く巡る', tier:3, name:'風を掴んで速く巡るⅢ', req:300000000, reward:{ growth:1500, questPow:0.001 },
      desc:'強い風の日も流れを読み、巡りの速さを保ち続ける。' },
    { id:'selfw4', kind:'repeat', reqType:'work', dir:'self', fam:'風を掴んで速く巡る', tier:4, name:'風を掴んで速く巡るⅣ', req:2500000000, reward:{ growth:6000, questPow:0.003 },
      desc:'風そのものと一緒に庭を一周するような巡り方を掴む。' },
    { id:'evt1', kind:'repeat', reqType:'work', dir:'evt', fam:'気配を集める', tier:1, name:'気配を集めるⅠ', req:750000, reward:{ growth:100, eventPower:1, evtBoost:{ sign:0.01 } },
      desc:'森のあちこちの小さな気配を、蔦の先で集めてくる。' },
    { id:'evt2', kind:'repeat', reqType:'work', dir:'evt', fam:'気配を集める', tier:2, name:'気配を集めるⅡ', req:25000000, reward:{ growth:500, eventPower:2, evtBoost:{ sign:0.02 } },
      desc:'集めた気配を束ねて、出来事の起こりやすい場所を作る。' },
    { id:'evt3', kind:'repeat', reqType:'work', dir:'evt', fam:'気配を集める', tier:3, name:'気配を集めるⅢ', req:300000000, reward:{ growth:2500, eventPower:6, evtBoost:{ sign:0.06 } },
      desc:'気配の集まる場所と場所を蔦で結び、大きな流れにする。' },
    { id:'evt4', kind:'repeat', reqType:'work', dir:'evt', fam:'気配を集める', tier:4, name:'気配を集めるⅣ', req:2500000000, reward:{ growth:10000, eventPower:20, evtBoost:{ sign:0.20 } },
      desc:'森じゅうの気配を一つの巡りに集約する。' },
    { id:'evtf1', kind:'repeat', reqType:'work', dir:'evt', fam:'花の香りを運ぶ', tier:1, name:'花の香りを運ぶⅠ', req:750000, reward:{ growth:60, eventPower:1, evtBoost:{ bloom:0.01 } },
      desc:'咲いた花の香りを、蔦伝いに隣の花壇まで運ぶ。' },
    { id:'evtf2', kind:'repeat', reqType:'work', dir:'evt', fam:'花の香りを運ぶ', tier:2, name:'花の香りを運ぶⅡ', req:25000000, reward:{ growth:300, eventPower:1, evtBoost:{ bloom:0.01 } },
      desc:'香りの運び方を工夫して、遠くの花まで届ける。' },
    { id:'evtf3', kind:'repeat', reqType:'work', dir:'evt', fam:'花の香りを運ぶ', tier:3, name:'花の香りを運ぶⅢ', req:300000000, reward:{ growth:1500, eventPower:3, evtBoost:{ bloom:0.03 } },
      desc:'季節の花の香りを混ぜ合わせ、庭の空気を変えていく。' },
    { id:'evtf4', kind:'repeat', reqType:'work', dir:'evt', fam:'花の香りを運ぶ', tier:4, name:'花の香りを運ぶⅣ', req:2500000000, reward:{ growth:6000, eventPower:8, evtBoost:{ bloom:0.08 } },
      desc:'庭じゅうに香りの巡りを作り、出来事を呼び込みやすくする。' },
    { id:'evts1', kind:'repeat', reqType:'work', dir:'evt', fam:'鳥の歌を集める', tier:1, name:'鳥の歌を集めるⅠ', req:750000, reward:{ growth:60, eventPower:1, evtBoost:{ song:0.01 } },
      desc:'朝のさえずりを聞き取り、歌のありかを覚えていく。' },
    { id:'evts2', kind:'repeat', reqType:'work', dir:'evt', fam:'鳥の歌を集める', tier:2, name:'鳥の歌を集めるⅡ', req:25000000, reward:{ growth:300, eventPower:1, evtBoost:{ song:0.01 } },
      desc:'鳥たちの歌い交わしに蔦を添わせ、歌の集まる枝を作る。' },
    { id:'evts3', kind:'repeat', reqType:'work', dir:'evt', fam:'鳥の歌を集める', tier:3, name:'鳥の歌を集めるⅢ', req:300000000, reward:{ growth:1500, eventPower:3, evtBoost:{ song:0.03 } },
      desc:'遠くの森の歌まで聞き分け、集める歌の種類を増やす。' },
    { id:'evts4', kind:'repeat', reqType:'work', dir:'evt', fam:'鳥の歌を集める', tier:4, name:'鳥の歌を集めるⅣ', req:2500000000, reward:{ growth:6000, eventPower:8, evtBoost:{ song:0.08 } },
      desc:'森の歌を一つの合唱のように集めきる。' },
    { id:'evtd1', kind:'repeat', reqType:'work', dir:'evt', fam:'露の雫を溜める', tier:1, name:'露の雫を溜めるⅠ', req:750000, reward:{ growth:60, eventPower:1, evtBoost:{ dew:0.01 } },
      desc:'葉の上の朝露を、蔦の窪みに少しずつ溜める。' },
    { id:'evtd2', kind:'repeat', reqType:'work', dir:'evt', fam:'露の雫を溜める', tier:2, name:'露の雫を溜めるⅡ', req:25000000, reward:{ growth:300, eventPower:1, evtBoost:{ dew:0.01 } },
      desc:'露の溜まる窪みを増やし、朝の恵みを逃さない。' },
    { id:'evtd3', kind:'repeat', reqType:'work', dir:'evt', fam:'露の雫を溜める', tier:3, name:'露の雫を溜めるⅢ', req:300000000, reward:{ growth:1500, eventPower:3, evtBoost:{ dew:0.03 } },
      desc:'溜めた露を巡りの途中で分け合い、乾いた場所を潤す。' },
    { id:'evtd4', kind:'repeat', reqType:'work', dir:'evt', fam:'露の雫を溜める', tier:4, name:'露の雫を溜めるⅣ', req:2500000000, reward:{ growth:6000, eventPower:8, evtBoost:{ dew:0.08 } },
      desc:'露の雫で小さな池ほどの潤いを溜めきる。' },
    /* ---- one-time quests (oq1-oq3 from STAGE 1, oq4-oq13 STAGE 2) ---- */
    { id:'oq1', kind:'once', reqType:'work', name:'根の気配', req:45000000, reward:{ growth:4000, flag:'records' },
      desc:'土の下から、かすかな気配がする。' },
    { id:'oq2', kind:'once', reqType:'work', name:'深い呼吸', req:75000000, reward:{ growth:5000, flag:'oq2' },
      desc:'森全体で深く息を吸うような仕事。' },
    { id:'oq3', kind:'once', reqType:'work', name:'初めての結び目', req:120000000, reward:{ growth:6000, flag:'oq3' },
      desc:'蔦と蔦を結ぶ、初めての結び目。' },
    { id:'oq4', kind:'once', reqType:'work', name:'庭の息づかい', req:180000000, reward:{ growth:10000, envLog:3 },
      desc:'庭全体の息づかいに耳を澄まし、巡りの調子を整える。' },
    { id:'oq5', kind:'once', reqType:'work', name:'風の通り道', req:270000000, reward:{ growth:7500, questPow:0.3 },
      desc:'庭を抜ける風の通り道を見つけ、巡りの流れに組み込む。' },
    { id:'oq6', kind:'once', reqType:'work', name:'新しい芽吹き', req:375000000, reward:{ growth:0, skillChoice:1 },
      desc:'巡りの果てで、新しい芽が吹いた。' },
    { id:'oq7', kind:'once', reqType:'work', name:'幹の年輪', req:525000000, reward:{ growth:10000, selfPow:0.15 },
      desc:'大樹の年輪をなぞるように蔦を巡らせ、歳月の力を分けてもらう。' },
    { id:'oq8', kind:'once', reqType:'work', name:'兆しの泉', req:750000000, reward:{ growth:10000, eventPower:25 },
      desc:'兆しの集まる泉を見つけ、巡りに組み込む。' },
    { id:'oq9', kind:'once', reqType:'work', name:'森の抱擁', req:1050000000, reward:{ growth:12500, flag:'oq9' },
      desc:'森全体を抱くように大きく巡る。' },
    { id:'oq10', kind:'once', reqType:'work', name:'太い幹の夢', req:1500000000, reward:{ growth:20000, selfPow:0.1 },
      desc:'いつか大樹になる夢を見ながら、幹へ力を送り続ける。' },
    { id:'oq11', kind:'once', reqType:'work', name:'実りの輪', req:2000000000, reward:{ growth:15000, envLog:6 },
      desc:'実りの季節に、庭じゅうを一つの輪で結ぶ。' },
    { id:'oq12', kind:'once', reqType:'work', name:'編み目の極み', req:2700000000, reward:{ growth:20000, questPow:0.5 },
      desc:'編み目の一つひとつに無駄のない、究極の巡り方を仕上げる。' },
    { id:'oq13', kind:'once', reqType:'work', name:'大樹の心', req:3750000000, reward:{ growth:37500, flag:'oq13' },
      desc:'大樹の心に触れるまで巡り続ける、長い長い仕事。' },
    /* ---- STAGE 3: roots / excavation / equipment unlocks ----
       oq14 opens excavation (depth tier 1); oq15 / oq16 deepen
       it (gated on the previous depth flag); oq17 / oq18 each add
       one equipment slot via the equipSlot reward. */
    { id:'oq14', kind:'once', reqType:'work', name:'根を伸ばす', req:600000000, reward:{ growth:15000, flag:'roots' },
      desc:'蔦だけでなく、根も伸ばしていく。' },
    { id:'oq15', kind:'once', reqType:'work', name:'深みへ', req:1350000000, reward:{ growth:20000, flag:'depth2' }, gateFlag:'roots',
      desc:'根をさらに深い層へ届かせる。' },
    { id:'oq16', kind:'once', reqType:'work', name:'さらに深く', req:3000000000, reward:{ growth:30000, flag:'depth3' }, gateFlag:'depth2',
      desc:'根の届く一番深いところまで。' },
    { id:'oq17', kind:'once', reqType:'work', name:'身に着ける', req:900000000, reward:{ equipSlot:1, growth:7500 },
      desc:'掘り出した琥珀や化石を身に着ける工夫をする。' },
    { id:'oq18', kind:'once', reqType:'work', name:'籠を編む', req:2250000000, reward:{ equipSlot:1, growth:12500 },
      desc:'蔦で小さな籠を編み、身に着ける装備をもう一つ運べるようにする。' }
  ];
  var VINE_QUEST_BY_ID = {};
  VINE_QUESTS.forEach(function(q){ VINE_QUEST_BY_ID[q.id] = q; });
  function vine2(){ if(!state.vine2) state.vine2 = defaultVine2(); return state.vine2; }
  /* beta.15 family frames: the thirteen repeatable families
     (VINE2_FAM_DEFS, defined beside the sanitizer) each render
     and run as ONE frame. The frame state — vine2.frames[fam]
     = { on, tier, w } — is authoritative: the frame is checked
     or not, exactly one load (tier) is selected, and the
     frame's weight apportions strands to the SELECTED tier's
     quest alone; the other tiers of the family never advance
     while unselected, and their prog / count stay frozen until
     their load is chosen again. Switching the load is free,
     instant and resets nothing. The per-tier quest states keep
     prog / count (and a legacy w that only the save migration
     reads); the selected tier's state mirrors the frame —
     st 'prog' and on exactly while the frame is checked — so
     completion handling stays the ordinary per-quest path. */
  var VINE2_FAMILIES = [];
  var VINE2_FAM_BY_QUEST = {};
  VINE2_FAM_DEFS.forEach(function(fd){
    var fam = { fam: fd.fam, dir: null, tiers: {}, ids: fd.ids.slice() };
    fd.ids.forEach(function(qid, i){
      var q = VINE_QUEST_BY_ID[qid];
      if(q){ fam.tiers[i + 1] = q; if(!fam.dir) fam.dir = q.dir; VINE2_FAM_BY_QUEST[qid] = fam; }
    });
    VINE2_FAMILIES.push(fam);
  });
  var VINE2_FAM_BY_NAME = {};
  VINE2_FAMILIES.forEach(function(f){ VINE2_FAM_BY_NAME[f.fam] = f; });
  function vine2FrameDefFor(q){ return (q && q.kind === 'repeat') ? (VINE2_FAM_BY_QUEST[q.id] || null) : null; }
  function vine2FrameState(fam){
    var v2 = vine2();
    if(!v2.frames || typeof v2.frames !== 'object') v2.frames = {};
    var fr = v2.frames[fam];
    if(!fr || typeof fr !== 'object'){
      fr = { on:false, tier:1, w:1 };
      v2.frames[fam] = fr;
    }
    if(typeof fr.on !== 'boolean') fr.on = !!fr.on;
    var t = Math.floor(Number(fr.tier) || 0);
    fr.tier = (t >= 1 && t <= 4) ? t : 1;
    var w = Math.round(Number(fr.w) || 0);
    fr.w = (isFinite(w) && w >= 1) ? w : 1;
    return fr;
  }
  function vine2FrameQuest(famDef){
    var fr = vine2FrameState(famDef.fam);
    return famDef.tiers[fr.tier] || famDef.tiers[1] || null;
  }
  /* Unified activity test: for a framed repeatable, the quest
     advances only while its frame is checked AND its tier is
     the selected load (its state then reads st 'prog'); every
     other quest keeps the plain checkbox test. */
  function vine2QuestActive(q){
    var s = vine2().quests && vine2().quests[q.id];
    var fd = vine2FrameDefFor(q);
    if(fd){
      var fr = vine2FrameState(fd.fam);
      return !!(fr.on && fr.tier === q.tier && s && s.st === 'prog');
    }
    return vine2Participating(s);
  }
  function vine2QuestWeight(q){
    var fd = vine2FrameDefFor(q);
    if(fd) return vine2FrameState(fd.fam).w;
    var s = vine2().quests && vine2().quests[q.id];
    return Math.max(1, Math.round((s && s.w) || 1));
  }
  /* Mirror a frame onto its tier states: the selected tier is
     in progress and flagged on exactly while the frame is
     checked; every other tier is flagged off (its st, prog and
     count are left exactly as they are). */
  function vine2FrameSync(famDef){
    var fr = vine2FrameState(famDef.fam);
    famDef.ids.forEach(function(qid, i){
      var v2 = vine2();
      if(!v2.quests) v2.quests = {};
      var s = v2.quests[qid];
      if(i + 1 === fr.tier){
        if(fr.on){
          if(!s){ s = { st:'avail', prog:0, w:1, on:false, count:0, cd:0, autoTried:false }; v2.quests[qid] = s; }
          s.st = 'prog';
          s.on = true;
        }else if(s){
          s.on = false;
        }
      }else if(s){
        s.on = false;
      }
    });
  }
  function vine2FrameCanCheck(famDef){
    var fr = vine2FrameState(famDef.fam);
    if(fr.on) return true;
    if(!vine2SideUnlocked()) return false;
    return vine2ProgCount() < vine2ParallelMax();
  }
  function vine2FrameSetChecked(fam, on){
    var famDef = VINE2_FAM_BY_NAME[fam];
    if(!famDef) return false;
    var fr = vine2FrameState(famDef.fam);
    if(on){
      if(fr.on) return true;
      if(!vine2FrameCanCheck(famDef)) return false;
      fr.on = true;
    }else{
      fr.on = false;
    }
    vine2FrameSync(famDef);
    return fr.on === !!on;
  }
  /* Load switching: free, instant, anytime; a locked load
     cannot be newly selected (a load that BECAME selected via
     save migration while locked simply stays selected and the
     frame waits, per the beta.11 rule). Nothing resets: the
     newly selected tier resumes from its kept prog. */
  function vine2FrameSetTier(fam, tier){
    var famDef = VINE2_FAM_BY_NAME[fam];
    if(!famDef) return false;
    var t = Math.floor(Number(tier) || 0);
    if(t < 1 || t > 4) return false;
    var fr = vine2FrameState(famDef.fam);
    if(t === fr.tier) return true;
    var q = famDef.tiers[t];
    if(!q || vine2TierLocked(q)) return false;
    fr.tier = t;
    vine2FrameSync(famDef);
    return true;
  }
  function vine2FrameAlloc(fam, delta){
    var famDef = VINE2_FAM_BY_NAME[fam];
    if(!famDef) return;
    var fr = vine2FrameState(famDef.fam);
    if(!fr.on) return;
    /* a locked selected load takes no weight changes either */
    var q = vine2FrameQuest(famDef);
    if(q && vine2TierLocked(q)) return;
    var next = fr.w + Math.round(Number(delta) || 0);
    if(next < 1) next = 1;
    fr.w = next;
  }
  /* beta.14 layered environment accumulation: vine2.layerLog
     holds one permanent log-add per layer, banked by the
     environment-family repeatable quests (see vine2CompleteQuest).
     Each layer's own aggregate reads its slice through this one
     accessor — beeBoostLog / birdBoostLog / soilBoostLog add
     theirs inside their layer aggregate, plantBoostLog (the
     planted-stock aggregate the seed stock feeds) adds the seed
     slice, and the flower slice multiplies the flower reward at
     the same site as the 花 harvest passive — so a family's
     bonus lifts only its own layer's contribution. Missing or
     broken state reads as 0 and never throws. */
  function vine2LayerLog(key){
    var v2 = state.vine2;
    if(!v2 || !v2.layerLog || typeof v2.layerLog !== 'object') return 0;
    var v = Number(v2.layerLog[key]);
    return (isFinite(v) && v > 0) ? v : 0;
  }
  /* beta.16 thin-and-wide channels: vine2.chan[layer][id] holds
     each non-production channel's permanent accumulation, banked
     by vine2ApplyEnvReward and read at the layer's existing
     aggregation points through these two accessors (the raw
     additive value, and the (1 + acc) factor the 'mult' / 'add'
     sites use). Missing or broken state reads as 0 / x1 and
     never throws — the same contract as vine2LayerLog. */
  function vine2Chan(layer, id){
    var v2 = state.vine2;
    if(!v2 || !v2.chan || typeof v2.chan !== 'object') return 0;
    var lc = v2.chan[layer];
    if(!lc || typeof lc !== 'object') return 0;
    var v = Number(lc[id]);
    return (isFinite(v) && v > 0) ? v : 0;
  }
  function vine2ChanMult(layer, id){ return 1 + vine2Chan(layer, id); }
  /* beta.19: evtBoost holds the named-event boosts banked by the
     event-direction repeatable families （気配を集める -> sign,
     花の香りを運ぶ -> bloom, 鳥の歌を集める -> song, 露の雫を溜める
     -> dew). Read through this accessor everywhere: a missing or
     broken vine2 / evtBoost reads as 0 and never throws — the
     main game's bonusGain calls it on saves where the vine phase
     may not even be unlocked yet. */
  function vine2EvtBoost(key){
    var v2 = state.vine2;
    if(!v2 || !v2.evtBoost || typeof v2.evtBoost !== 'object') return 0;
    var v = Number(v2.evtBoost[key]);
    return (isFinite(v) && v > 0) ? v : 0;
  }
  /* The channel accumulations as one fingerprint segment: the
     soil steps channel feeds production (via the effective
     level), so a completion that banks channels must invalidate
     the production cache like a layerLog change does. */
  function vine2ChanSig(){
    var parts = [];
    for(var lk in VINE2_CHAN_DEFS){
      VINE2_CHAN_DEFS[lk].forEach(function(cd){ parts.push(vine2Chan(lk, cd.id)); });
    }
    return parts.join(',');
  }
  /* One environment-family completion, spread thin and wide:
     the quest's ladder total (reward.envLog, unchanged from
     beta.14) is divided into equal log-space shares across the
     layer's channels — production plus every channel in
     VINE2_CHAN_DEFS for that layer. The production share banks
     into layerLog as before; each other channel banks its share
     converted into that channel's own unit (see the defs table
     comment). The per-completion total stays the ladder value,
     so the family's overall worth is unchanged from beta.14 —
     only its spread across the layer is new. */
  function vine2ApplyEnvReward(layer, total){
    var v2 = vine2();
    var defs = VINE2_CHAN_DEFS[layer] || [];
    var n = 1 + defs.length;
    var share = total / n;
    if(!v2.layerLog || typeof v2.layerLog !== 'object') v2.layerLog = { flower:0, bee:0, bird:0, seed:0, soil:0 };
    v2.layerLog[layer] = (Number(v2.layerLog[layer]) || 0) + share;
    if(!v2.chan || typeof v2.chan !== 'object') v2.chan = defaultVine2().chan;
    if(!v2.chan[layer] || typeof v2.chan[layer] !== 'object') v2.chan[layer] = {};
    defs.forEach(function(cd){
      var inc = (cd.kind === 'steps') ? share / SOIL_LOG_PER_STEP : Math.pow(10, share) - 1;
      v2.chan[layer][cd.id] = (Number(v2.chan[layer][cd.id]) || 0) + inc;
    });
  }
  /* beta.14 quest-section collapse: vine2.collapsed maps a
     section key to true while collapsed; a missing key means
     expanded (the default). Purely visual — the tick, the
     weights and quest progress never read this map, so a quest
     checked inside a collapsed section keeps advancing. */
  function vine2Collapsed(key){ var c = vine2().collapsed; return !!(c && typeof c === 'object' && c[key]); }
  function vine2ToggleCollapsed(key){
    var v2 = vine2();
    if(!v2.collapsed || typeof v2.collapsed !== 'object') v2.collapsed = {};
    if(v2.collapsed[key]) delete v2.collapsed[key]; else v2.collapsed[key] = true;
    return !!v2.collapsed[key];
  }
  function v2SectionHead(key, label, style){
    var open = !vine2Collapsed(key);
    return '<button type="button" data-v2act="collapse" data-v2key="' + key + '" aria-expanded="' + (open ? 'true' : 'false') + '" style="display:block;width:100%;text-align:left;font-family:inherit;background:none;border:none;padding:0;cursor:pointer;' + style + '">' + (open ? '▾ ' : '▸ ') + label + '</button>';
  }
  /* The tap-grown vine length lives in state.segments (節 count,
     1 節 = 0.03 m, shown as segments × 0.03 m). segments resets at
     ascension, so vine2 banks the length into tapBank as it grows:
     the banked total never decreases, and the strand count derived
     from it never drops across ascensions. */
  function vine2TapSync(){
    var v2 = vine2();
    var seg = state.segments || 0;
    var last = (typeof v2.lastSeg === 'number' && isFinite(v2.lastSeg)) ? v2.lastSeg : seg;
    if(seg > last) v2.tapBank = (v2.tapBank || 0) + (seg - last) * 0.03;
    v2.lastSeg = seg;
  }
  function vine2Total(){ var v2 = vine2(); return (v2.tapBank || 0) + (v2.growth || 0); }
  function vine2Strands(){ return Math.floor(vine2Total()); }
  function vine2GrowthRate(offline){
    if(!vineUnlocked()) return 0;
    var v2 = vine2();
    var m = 1;
    if(state.tree && state.tree.vn_deep) m *= 2;
    if(v2.skills){
      if(v2.skills.sk_swift) m *= 2;
      if(v2.skills.sk_eternal) m *= 3;
      if(offline && v2.skills.sk_offline) m *= 2;
    }
    m *= 1 + (v2.selfPow || 0);
    m *= vine2EvtBuffMult('growth');
    /* dig equipment (STAGE 3): equipped growth properties fold
       in multiplicatively, the same style as the event buff */
    m *= digGrowthMult();
    return VINE2_BASE_RATE * m;
  }
  /* STAGE 2 random-event timed buff: vine2.evtBuff holds a single
     { kind, mult, until } (a new buff replaces the old). Each rate
     function folds its own kind in only while the deadline lives. */
  function vine2EvtBuffMult(kind){
    var b = vine2().evtBuff;
    if(b && b.kind === kind && b.until > Date.now() && b.mult > 1) return b.mult;
    return 1;
  }
  function vine2QuestMult(){
    var v2 = vine2();
    var m = 1;
    if(state.tree && state.tree.vn_bind) m *= 2;
    if(v2.skills){
      if(v2.skills.sk_hands) m *= 1.5;
      if(v2.skills.sk_weave) m *= 2;
    }
    if(v2.oqFlags && v2.oqFlags.oq3) m *= 1.5;
    m *= 1 + (v2.questPow || 0);
    m *= vine2EvtBuffMult('quest');
    /* dig equipment (STAGE 3): equipped quest properties fold
       in multiplicatively */
    m *= digQuestMult();
    return m;
  }
  function vine2ParallelMax(){ return 1 + (vine2().parallelBonus || 0); }
  function vine2QuestState(id){
    var v2 = vine2();
    if(!v2.quests) v2.quests = {};
    if(!v2.quests[id]) v2.quests[id] = { st:'avail', prog:0, w:1, on:false, count:0, cd:0, autoTried:false };
    return v2.quests[id];
  }
  /* Checkbox participation (STAGE 4 revision): a quest occupies
     a parallel slot only while it is CHECKED (st 'prog' + on).
     Unchecking pauses it — prog is kept — and frees the slot at
     once; re-checking resumes from the kept prog. The parallel
     limit therefore counts checks, not starts. */
  function vine2Participating(s){ return !!(s && s.st === 'prog' && s.on); }
  function vine2ProgCount(){
    var n = 0;
    /* beta.15: a checked frame occupies exactly ONE parallel
       slot, like one quest did before; its unselected tiers
       never count. Main / once / cycle quests count themselves
       as before. */
    VINE2_FAMILIES.forEach(function(f){ if(vine2FrameState(f.fam).on) n++; });
    VINE_QUESTS.forEach(function(q){
      if(vine2FrameDefFor(q)) return;
      var s = vine2().quests && vine2().quests[q.id];
      if(vine2Participating(s)) n++;
    });
    return n;
  }
  /* Weight allocation (beta.13, replacing the STAGE 4 ratio /
     percentage split): each checked quest carries an integer
     weight (w, minimum 1; a quest's first check starts it at
     1). The strand total is apportioned by share — w / (sum of
     w over the checked quests) — so weights 1:1:2:10 split the
     strands 1/14, 1/14, 2/14, 10/14, a quest's speed stays
     linear in the strands it actually receives, and the split
     follows the total automatically as the total grows. The
     weight is kept while a quest is unchecked and comes back
     when it is checked again. Nothing checked means no strands
     flow anywhere: growth only. */
  function vine2WeightTotal(){
    var n = 0;
    /* beta.15: weights live on the frames now — a checked frame
       contributes its frame weight once (its selected tier
       receives the whole share); non-framed quests contribute
       their own weight as before. */
    VINE_QUESTS.forEach(function(q){ if(vine2QuestActive(q)) n += vine2QuestWeight(q); });
    VINE2_FAMILIES.forEach(function(f){
      var fr = vine2FrameState(f.fam);
      if(fr.on){
        var q = vine2FrameQuest(f);
        if(!q || !vine2QuestActive(q)) n += fr.w;
      }
    });
    return n;
  }
  function vine2QuestStrands(id){
    var q = VINE_QUEST_BY_ID[id];
    if(!q || !vine2QuestActive(q)) return 0;
    var tot = vine2WeightTotal();
    if(!(tot > 0)) return 0;
    return vine2Strands() * vine2QuestWeight(q) / tot;
  }
  function vine2CurrentMain(){
    for(var i = 0; i < VINE_QUESTS.length; i++){
      var q = VINE_QUESTS[i];
      if(q.kind !== 'main') continue;
      var s = vine2QuestState(q.id);
      if(s.st !== 'done') return q;
    }
    return null;
  }
  function vine2SideUnlocked(){ var s = vine2().quests && vine2().quests.mq5; return !!(s && s.st === 'done'); }
  function vine2QuestVisible(q){
    if(q.kind === 'main') return vine2CurrentMain() === q;
    if(!vine2SideUnlocked()) return false;
    /* STAGE 3: a quest may gate on a one-time flag (the depth
       chain oq15 / oq16 stay hidden until the previous depth
       flag stands) */
    if(q.gateFlag && !(vine2().oqFlags && vine2().oqFlags[q.gateFlag])) return false;
    /* STAGE 4: a quest may gate on another quest's completion
       (the cycle capstone stays hidden until MQ15 closes the
       wheel) */
    if(q.gateQuest && vine2QuestState(q.gateQuest).st !== 'done') return false;
    return true;
  }
  /* Repeat tier gates (beta.11): the higher tiers of every
     repeatable family open as the spine advances — tier II at
     mq7, tier III at mq9, tier IV at mq11 — so the tier that
     fits the player's current reach is the one on offer. Tier I
     is open from the phase's start, and the tierless cycle
     capstone keeps its own mq15 gateQuest. While a tier is
     locked its quests cannot be checked or allocated and their
     prog does not advance; any prog/count already recorded on
     them is kept untouched and resumes when the tier opens. */
  var VINE2_TIER_GATE = { 2:'mq7', 3:'mq9', 4:'mq11' };
  function vine2TierGateQuest(q){ return (q && q.kind === 'repeat' && q.tier) ? (VINE2_TIER_GATE[q.tier] || null) : null; }
  function vine2TierLocked(q){
    var g = vine2TierGateQuest(q);
    return !!(g && vine2QuestState(g).st !== 'done');
  }
  function vine2CanStart(q){
    /* beta.15: framed repeatables start through their frame,
       never as individual tier quests */
    if(vine2FrameDefFor(q)) return false;
    var s = vine2QuestState(q.id);
    if(s.st === 'done') return false;
    if(vine2Participating(s)) return false;
    if(vine2TierLocked(q)) return false;
    if(q.prev){ var p = vine2QuestState(q.prev); if(p.st !== 'done') return false; }
    if(q.gateFlag && !(vine2().oqFlags && vine2().oqFlags[q.gateFlag])) return false;
    if(q.gateQuest && vine2QuestState(q.gateQuest).st !== 'done') return false;
    if(q.kind !== 'main' && !vine2SideUnlocked()) return false;
    return vine2ProgCount() < vine2ParallelMax();
  }
  /* Checking a quest starts it (from 'avail') or resumes it
     (from a paused 'prog'); unchecking pauses it in place. */
  function vine2StartQuest(id){
    var q = VINE_QUEST_BY_ID[id];
    if(!q) return false;
    /* beta.15: starting a framed tier quest means selecting
       that tier as the frame's load and checking the frame */
    var fd = vine2FrameDefFor(q);
    if(fd){
      if(vine2TierLocked(q)) return false;
      vine2FrameSetTier(fd.fam, q.tier);
      return vine2FrameSetChecked(fd.fam, true);
    }
    if(!vine2CanStart(q)) return false;
    var s = vine2QuestState(id);
    s.st = 'prog';
    s.on = true;
    return true;
  }
  function vine2SetChecked(id, on){
    var q = VINE_QUEST_BY_ID[id];
    if(!q) return false;
    /* beta.15: checking a framed tier quest checks its frame
       (selecting that tier first when checking on); unchecking
       any tier of a family unchecks the frame */
    var fd = vine2FrameDefFor(q);
    if(fd){
      if(!on) return vine2FrameSetChecked(fd.fam, false);
      if(vine2TierLocked(q)) return false;
      vine2FrameSetTier(fd.fam, q.tier);
      return vine2FrameSetChecked(fd.fam, true);
    }
    var s = vine2QuestState(id);
    if(!on){
      if(s.st !== 'prog') return false;
      s.on = false;
      return true;
    }
    return vine2StartQuest(id);
  }
  /* Main-quest auto-check (beta.11): a ONE-TIME service at the
     moment a main quest becomes available — when the previous
     main completes (vine2CompleteQuest calls this), and for mq1
     when the phase begins (the tick calls this). If a parallel
     slot is free at that moment, the quest checks itself in;
     either way the attempt is spent for good — autoTried is
     persisted on the quest state — so from then on the main is
     an ordinary player-controlled checkbox: unchecking pauses
     it with its prog kept, and no tick, reload or freed slot
     ever re-checks it. If no slot is free at that moment, the
     quest stays available and unchecked, like any other quest,
     and a slot freeing later does not check it either. */
  function vine2TryAutoCheckMain(){
    var cur = vine2CurrentMain();
    if(!cur) return;
    var s = vine2QuestState(cur.id);
    if(s.st !== 'avail' || s.autoTried) return;
    s.autoTried = true;
    if(vine2CanStart(cur)){ s.st = 'prog'; s.on = true; }
  }
  function vine2Alloc(id, delta){
    /* beta.15: the weight lives on the frame — allocating via a
       tier quest id adjusts the frame weight, and only while
       that tier is the selected load */
    var q0 = VINE_QUEST_BY_ID[id];
    var fd0 = vine2FrameDefFor(q0);
    if(fd0){
      if(q0 && vine2FrameState(fd0.fam).tier === q0.tier) vine2FrameAlloc(fd0.fam, delta);
      return;
    }
    /* a locked repeat tier takes no weight changes either */
    if(vine2TierLocked(VINE_QUEST_BY_ID[id])) return;
    var s = vine2QuestState(id);
    if(!vine2Participating(s)) return;
    /* delta steps the integer weight (±1 / ±10 buttons); the
       weight never drops below its minimum of 1 */
    var next = Math.max(1, Math.round(s.w || 1)) + Math.round(Number(delta) || 0);
    if(next < 1) next = 1;
    s.w = next;
  }
  function vine2CheckMilestones(){
    var v2 = vine2();
    if(v2.pendingSkill) return;
    var hit = v2.milestonesHit || 0;
    if(hit >= VINE2_MILESTONES.length) return;
    if((v2.growth || 0) < VINE2_MILESTONES[hit]) return;
    var choices = [];
    for(var i = 0; i < VINE_SKILLS.length && choices.length < 3; i++){
      if(!v2.skills || !v2.skills[VINE_SKILLS[i].id]) choices.push(VINE_SKILLS[i].id);
    }
    if(choices.length) v2.pendingSkill = choices;
  }
  function vine2ChooseSkill(id){
    var v2 = vine2();
    var fromMilestone = !!(v2.pendingSkill && v2.pendingSkill.indexOf(id) >= 0);
    var fromBonus = !fromMilestone && !!(v2.bonusSkill && v2.bonusSkill.indexOf(id) >= 0);
    if(!fromMilestone && !fromBonus) return false;
    if(!v2.skills) v2.skills = {};
    v2.skills[id] = true;
    if(id === 'sk_event') v2.eventPower = (v2.eventPower || 0) + 10;
    if(fromMilestone){
      v2.milestonesHit = (v2.milestonesHit || 0) + 1;
      v2.pendingSkill = null;
    }else{
      v2.bonusSkill = null;
    }
    vine2CheckMilestones();
    return true;
  }
  /* oq6's reward: offer one skill choice right away. The choice
     rides the same UI as milestone choices but lives in
     bonusSkill, so it never consumes a milestone slot. When no
     unowned skill remains, it pays growth instead. */
  function vine2GrantSkillChoice(){
    var v2 = vine2();
    var choices = [];
    for(var i = 0; i < VINE_SKILLS.length && choices.length < 3; i++){
      if(!v2.skills || !v2.skills[VINE_SKILLS[i].id]) choices.push(VINE_SKILLS[i].id);
    }
    if(!choices.length){ v2.growth = (v2.growth || 0) + 500; return 'growth'; }
    v2.bonusSkill = choices;
    return 'choice';
  }
  /* ---- tick-scoped toast batching (STAGE 4 revision) ----
     Quest completions and dig finds that land inside one tick
     (or one offline settlement) are collected and flushed as a
     single summary toast, so a mass-completion tick can never
     flood the screen. A lone completion/find keeps its usual
     individual toast, and anything raised outside a batch keeps
     the existing behaviour untouched. */
  var v2BatchDepth = 0, v2BatchQuests = null, v2BatchFinds = 0, v2BatchFindHtml = '';
  function v2BatchBegin(){ if(v2BatchDepth === 0){ v2BatchQuests = []; v2BatchFinds = 0; v2BatchFindHtml = ''; } v2BatchDepth++; }
  function v2QuestToastHtml(x){ return 'クエスト達成 <b>' + x.name + '</b>' + (x.growth ? '（蔦の成長 +' + x.growth + 'm）' : '') + (x.cycleLog ? '（輪の恵み 生産対数 +' + x.cycleLog + '）' : ''); }
  function v2BatchEnd(){
    if(v2BatchDepth > 0) v2BatchDepth--;
    if(v2BatchDepth > 0 || !v2BatchQuests) return;
    var qs = v2BatchQuests, finds = v2BatchFinds, findHtml = v2BatchFindHtml;
    v2BatchQuests = null; v2BatchFinds = 0; v2BatchFindHtml = '';
    if(qs.length === 1) toast(v2QuestToastHtml(qs[0]));
    else if(qs.length > 1){
      var gSum = 0, cSum = 0;
      qs.forEach(function(x){ gSum += x.growth || 0; cSum += x.cycleLog || 0; });
      toast('<b>クエストを ' + qs.length + ' つ達成</b>' + (gSum ? '（蔦の成長 +' + gSum + 'm）' : '') + (cSum ? '（輪の恵み 生産対数 +' + cSum + '）' : ''));
    }
    if(finds === 1) toast(findHtml);
    else if(finds > 1) toast('<b>発掘で ' + finds + ' 件の発見</b>があったわ');
  }
  function v2QuestNotify(q, r){
    if(v2BatchDepth > 0 && v2BatchQuests){ v2BatchQuests.push({ name: q.name, growth: r.growth || 0, cycleLog: r.cycleLog || 0 }); return; }
    toast(v2QuestToastHtml({ name: q.name, growth: r.growth || 0, cycleLog: r.cycleLog || 0 }));
  }
  function v2FindNotify(html){
    if(v2BatchDepth > 0 && v2BatchQuests){ v2BatchFinds++; v2BatchFindHtml = html; return; }
    toast(html);
  }
  /* beta.19 (PROVISIONAL): the repeat-quest reward multiplier.
     陽だまりへ伸びる banks the raw stack into vine2.rewardPow;
     the EFFECTIVE multiplier is soft-capped: with x = rewardPow,
     eff = 1 + x / (1 + x / CAP), so eff starts out equal to the
     raw 1 + x, then bends over and approaches 1 + CAP without
     ever reaching past it. The cap is what makes it safe for the
     multiplier to also scale rewardPow's own stack (and every
     other repeatable's stack): the self-reference saturates
     instead of diverging. CAP is a provisional tuning constant. */
  var VINE2_REWARD_CAP = 10; /* PROVISIONAL */
  function vine2RewardMult(){
    var v2 = state.vine2;
    var x = v2 ? Number(v2.rewardPow) : 0;
    if(!(isFinite(x) && x > 0)) return 1;
    return 1 + x / (1 + x / VINE2_REWARD_CAP);
  }
  function vine2CompleteQuest(q){
    var v2 = vine2();
    var s = vine2QuestState(q.id);
    var r = q.reward || {};
    /* beta.19: on a REPEATABLE completion (the cycle capstone
       excluded — it is a capstone, not a repeatable earner), the
       reward multiplier scales every numeric part of the reward
       — the growth grant and every banked stack alike — computed
       from the rewardPow held BEFORE this completion banks its
       own share. Main and one-time quests never see it (rm = 1,
       and x1 multiplication is exact, so their rewards stay
       bit-for-bit the defined values). Non-numeric rewards
       (parallel / flag / equipSlot / skillChoice) are never
       scaled; no repeatable carries them anyway. */
    var rm = (q.kind === 'repeat' && q.dir !== 'cycle') ? vine2RewardMult() : 1;
    if(r.growth) v2.growth = (v2.growth || 0) + r.growth * rm;
    /* beta.14: an environment-family repeatable (q.layer set)
       banks its envLog ladder into that family's OWN layer
       accumulation instead of the generic pool. Every other
       envLog reward (main quests, one-time quests) keeps the
       generic pool exactly as before, and what older saves
       already banked in the generic pool is never moved.
       beta.16: the family's own share is now spread thin and
       wide across the layer's channels (vine2ApplyEnvReward) —
       production keeps only its equal share of the ladder. */
    if(r.envLog){
      if(q.layer) vine2ApplyEnvReward(q.layer, r.envLog * rm);
      else v2.envLog = (v2.envLog || 0) + r.envLog * rm;
    }
    if(r.selfPow) v2.selfPow = (v2.selfPow || 0) + r.selfPow * rm;
    if(r.questPow) v2.questPow = (v2.questPow || 0) + r.questPow * rm;
    /* beta.18: 深く根を張る banks into retPow — the relative
       stack on the old vine's return-acceleration rate N
       (vineReturnN reads it as a (1 + retPow) factor). vine2 is
       permanent, so retPow never resets at ascension. */
    if(r.retPow) v2.retPow = (v2.retPow || 0) + r.retPow * rm;
    /* beta.19: 陽だまりへ伸びる banks into rewardPow — the raw
       stack behind vine2RewardMult(). Its own share is scaled by
       rm like every other stack; the soft cap keeps that safe. */
    if(r.rewardPow) v2.rewardPow = (v2.rewardPow || 0) + r.rewardPow * rm;
    if(r.eventPower) v2.eventPower = (v2.eventPower || 0) + r.eventPower * rm;
    /* beta.19: the event-direction families also bank their
       matching named-event boost (evtBoost) alongside eventPower
       — a repeatable stack like any other, so rm scales it too. */
    if(r.evtBoost && typeof r.evtBoost === 'object'){
      if(!v2.evtBoost || typeof v2.evtBoost !== 'object') v2.evtBoost = { dew:0, bloom:0, song:0, sign:0 };
      ['dew','bloom','song','sign'].forEach(function(k){
        var amt = Number(r.evtBoost[k]);
        if(isFinite(amt) && amt) v2.evtBoost[k] = (Number(v2.evtBoost[k]) || 0) + amt * rm;
      });
    }
    /* STAGE 4: the cycle's blessing — a plain additive log
       accumulation plus a count of how many times the wheel has
       closed / turned. Nothing here scales with anything (the
       capstone is dir 'cycle', so rm is always 1 for it). */
    if(r.cycleLog) v2.cycleLog = (v2.cycleLog || 0) + r.cycleLog * rm;
    if(r.cycleTurn) v2.cycleTurns = (v2.cycleTurns || 0) + r.cycleTurn;
    if(r.skillChoice) vine2GrantSkillChoice();
    if(r.parallel) v2.parallelBonus = (v2.parallelBonus || 0) + r.parallel;
    /* STAGE 3: equipSlot rewards add a permanent equipment slot
       into the dig state's bonus (the dig accessor creates the
       state on a save that somehow lacks it) */
    if(r.equipSlot){ var dg = dig(); dg.slotsBonus = (dg.slotsBonus || 0) + r.equipSlot; }
    if(r.flag){ if(!v2.oqFlags) v2.oqFlags = {}; v2.oqFlags[r.flag] = true; }
    if(q.kind === 'repeat'){
      s.count = (s.count || 0) + 1;
      s.prog = 0;
      /* a repeatable quest stays in progress and starts its next
         round at once; its requirement and reward never change.
         No rest is imposed (the beta.10 cooldown was removed in
         beta.11): the next tick already advances the new round. */
      s.cd = 0;
    }else{
      s.st = 'done';
      /* the weight (s.w) is left untouched: it is the quest's
         own persistent value, never reset by completion */
      s.on = false;
      s.prog = q.req;
    }
    vine2CheckMilestones();
    v2QuestNotify(q, r);
    /* beta.11: completing a main makes the next main available —
       that unlock moment gets its single auto-check attempt now,
       while the slot state is exactly what the completion left */
    if(q.kind === 'main') vine2TryAutoCheckMain();
    /* STAGE 4: MQ15 closes the phase — the wheel is shut and the
       presence the vines have followed all along is, at last,
       right there. The discovery itself is not staged here. */
    if(q.id === 'mq15') sayPriority('……近い。{PlayerName}、輪は閉じたわ。落ちたものが還る道がつながって、森がひとつの輪になったの。そして——気配が、すぐそこにある。もう疑いようがないくらい、すぐそこに。');
  }
  /* ================= vine2 random events (STAGE 2) ======
     A pooled random event fires while the vine phase is live.
     The pool grows with vine2.eventPower (the event-direction
     repeatable quests feed it): instant dew gains are always in,
     growth bursts join at 10, timed buffs at 30; at 80 the
     interval shrinks and instant gains grow, at 200 the interval
     shrinks further and bursts/buffs strengthen. The timer is
     TICK-DRIVEN and capped at 1 second of event time per tick
     call, so a hidden or sleeping tab can never bank event time
     (the main loop already clamps dt, and offline settlement
     never calls this — events simply do not fire offline). */
  var VINE2_EVT_LINES = {
    instant: [
      'あら、雫がひとしずく……じゃなくて、たくさん降ってきたわ。花たちが受け止めてくれたのね。',
      '葉の窪みに溜まっていた雫が、一斉にこぼれ落ちたわ。いい巡りの日ね。',
      '蜂たちが運んできたのかしら、雫の贈り物よ。ありがたく受け取って。'
    ],
    burst: [
      '蔦が嬉しそうに伸びたわ。陽の当たり方がちょうど良かったのね。',
      '見て、蔦の先がぐんぐん進んでいく。今日は伸びる日みたい。',
      '根の方から力が湧いてきたみたい。蔦が一気に伸びたわ。'
    ],
    buff: [
      '森の空気が澄んで、巡りが軽くなった気がするわ。しばらく調子がいいはず。',
      '花の香りが庭いっぱいに広がったわ。この追い風、しばらく続くわよ。',
      '鳥の歌が重なって、庭全体のリズムが揃ったわ。今のうちに進めましょ。'
    ],
    /* beta.19: the named events — small, recognisable faces for
       the event families' boosts to land on. Each is a weak
       (PROVISIONAL ~10%) version of an existing event kind. */
    dew: [
      '葉先で光っていた露の雫が、ぽたりと落ちて恵みになったわ。',
      '朝露みたいな小さな雫の恵みよ。ささやかだけど、確かな巡りね。'
    ],
    song: [
      '鳥の歌が聞こえるわ。蔦もつられて、少しだけ伸びたみたい。',
      'さえずりに合わせて、蔦の先が小さく踊ったわ。'
    ],
    bloom: [
      '花の香りがふわりと漂ってきたわ。庭の巡りが、しばらく少しだけ軽くなるはず。',
      'どこかの花が開いたのね。甘い香りが、そっと背中を押してくれるわ。'
    ],
    sign: [
      '気配が、ほんの少しだけ濃くなった気がするわ。……ほら、小さな恵みも連れてきた。',
      '兆しが静かに瞬いたわ。次の出来事が、少しだけ楽しみになるね。'
    ]
  };
  var VINE2_EVT_BUFF_LABEL = { prod:'生産の勢い', growth:'成長の勢い', quest:'巡りの追い風' };
  function vine2EvtIntervalMult(){
    var ep = vine2().eventPower || 0;
    var m = 1;
    if(ep >= 200) m = 0.6;
    else if(ep >= 80) m = 0.75;
    /* dig equipment (STAGE 3, coef retuned in STAGE 4): each
       equipped evtfreq property shortens the interval by
       1 / (1 + 0.01 x level) */
    m *= digEvtMult();
    return m;
  }
  function vine2EvtPool(){
    var ep = vine2().eventPower || 0;
    var pool = [{ kind:'instant', w:5 }];
    if(ep >= 10){
      pool.push({ kind:'burst', w:3 });
      /* beta.19: the named events join at the same threshold as
         burst, weight 2 each (PROVISIONAL). The existing kinds'
         weights, thresholds and the interval are unchanged. */
      pool.push({ kind:'dew', w:2 }, { kind:'song', w:2 }, { kind:'bloom', w:2 }, { kind:'sign', w:2 });
    }
    if(ep >= 30) pool.push({ kind:'buff', w:3 });
    return pool;
  }
  function vine2EvtRollNext(){ return (120 + Math.random() * 240) * vine2EvtIntervalMult(); }
  function vine2FireEvent(kind){
    var v2 = vine2();
    var ep = v2.eventPower || 0;
    var hi = ep >= 200;
    var res = { kind: kind };
    var text = '';
    if(kind === 'instant'){
      var secs = 180, mult = ep >= 80 ? 1.5 : 1;
      /* beta.19: evtBoost.dew scales this payout too (the same
         (1 + dew) factor as the main game's bonusGain) — the
         payout only, never perSecond() itself. The eventPower
         thresholds (x1.5 at 80) are unchanged. */
      var dewF = 1 + vine2EvtBoost('dew');
      var amt = bnMulNum(perSecond(), secs * mult * dewF);
      gainDew(amt);
      res.gainLog10 = bnLog10(amt);
      res.seconds = secs; res.mult = mult; res.dewBoost = dewF - 1;
      text = '雫の恵み：' + secs + '秒分の雫が降り注いだ' + (mult > 1 ? '（×' + mult + '）' : '');
    }else if(kind === 'dew' || kind === 'song' || kind === 'bloom' || kind === 'sign'){
      /* beta.19 named events (all numbers PROVISIONAL): each is
         a ~10%-strength face of an existing kind, lifted by its
         own family's boost and by sign's general factor
         (1 + evtBoost.sign), which reaches all three others. */
      var signF = 1 + vine2EvtBoost('sign');
      if(kind === 'dew'){
        var damt = bnMulNum(perSecond(), 180 * 0.1 * (1 + vine2EvtBoost('dew')) * signF);
        gainDew(damt);
        res.gainLog10 = bnLog10(damt);
        text = '露の雫：小さな雫の恵みが降り注いだ';
      }else if(kind === 'song'){
        var sadd = vine2GrowthRate(false) * 300 * 0.1 * (1 + vine2EvtBoost('song')) * signF;
        v2.growth = (v2.growth || 0) + sadd;
        res.added = sadd;
        text = '鳥の歌：蔦が歌に合わせて伸びた（+' + (Math.round(sadd * 10) / 10) + 'm）';
      }else if(kind === 'bloom'){
        var bmult = 1 + 0.1 * (1 + vine2EvtBoost('bloom')) * signF;
        v2.evtBuff = { kind:'prod', mult: bmult, until: Date.now() + 120 * 1000 };
        res.buff = { kind:'prod', mult: bmult, dur: 120 };
        text = '花の香り：生産の勢い ×' + (Math.round(bmult * 100) / 100) + '（120秒）';
      }else{
        /* sign: a small blessing on the spot — a dew-mini or a
           song-mini at the same ~10% grade (its own family's
           boost applies; the sign general factor does not stack
           onto itself). sign's lasting role is the general
           factor above. */
        if(Math.random() < 0.5){
          var samt = bnMulNum(perSecond(), 180 * 0.1 * (1 + vine2EvtBoost('dew')));
          gainDew(samt);
          res.gainLog10 = bnLog10(samt);
          text = '気配の兆し：小さな雫の恵みが降り注いだ';
        }else{
          var sgadd = vine2GrowthRate(false) * 300 * 0.1 * (1 + vine2EvtBoost('song'));
          v2.growth = (v2.growth || 0) + sgadd;
          res.added = sgadd;
          text = '気配の兆し：蔦がかすかに伸びた（+' + (Math.round(sgadd * 10) / 10) + 'm）';
        }
      }
    }else if(kind === 'burst'){
      var bsecs = hi ? 600 : 300;
      var add = vine2GrowthRate(false) * bsecs;
      v2.growth = (v2.growth || 0) + add;
      res.added = add; res.seconds = bsecs;
      text = '蔦の急成長：蔦がぐんと伸びた（+' + (Math.round(add * 10) / 10) + 'm）';
    }else{
      kind = 'buff';
      res.kind = 'buff';
      var specs = [
        { kind:'prod', mult: hi ? 3 : 2, dur: 120 },
        { kind:'growth', mult: hi ? 4 : 3, dur: 180 },
        { kind:'quest', mult: hi ? 3 : 2, dur: 180 }
      ];
      var sp = specs[Math.floor(Math.random() * specs.length)];
      var dur = hi ? Math.round(sp.dur * 1.5) : sp.dur;
      v2.evtBuff = { kind: sp.kind, mult: sp.mult, until: Date.now() + dur * 1000 };
      res.buff = { kind: sp.kind, mult: sp.mult, dur: dur };
      text = '時限バフ：' + VINE2_EVT_BUFF_LABEL[sp.kind] + ' ×' + sp.mult + '（' + dur + '秒）';
    }
    if(!Array.isArray(v2.evtHistory)) v2.evtHistory = [];
    v2.evtHistory.unshift({ kind: kind, text: text });
    if(v2.evtHistory.length > 5) v2.evtHistory.length = 5;
    toast('出来事 <b>' + text + '</b>');
    say(pickLine(VINE2_EVT_LINES[kind] || VINE2_EVT_LINES.instant));
    vine2Sig = '';
    return res;
  }
  function vine2EvtTick(dt){
    var v2 = vine2();
    if(!(v2.evtNext > 0)) v2.evtNext = vine2EvtRollNext();
    v2.evtTimer = (v2.evtTimer || 0) + Math.min(dt, 1);
    if(v2.evtTimer >= v2.evtNext){
      v2.evtTimer = 0;
      v2.evtNext = vine2EvtRollNext();
      var pool = vine2EvtPool(), tot = 0, i;
      for(i = 0; i < pool.length; i++) tot += pool[i].w;
      var roll = Math.random() * tot, kind = pool[0].kind;
      for(i = 0; i < pool.length; i++){ roll -= pool[i].w; if(roll <= 0){ kind = pool[i].kind; break; } }
      vine2FireEvent(kind);
    }
  }
  function vine2Tick(dt){
    if(!vineUnlocked() || !(dt > 0)) return;
    var v2 = vine2();
    v2BatchBegin();
    vine2TapSync();
    /* the current main quest's one-time auto-check attempt
       (beta.11): fires only at the moment the quest becomes
       available — this call covers mq1 at the phase's start;
       later mains are attempted by vine2CompleteQuest at their
       unlock moment. autoTried makes every later call a no-op,
       so a main the player unchecked is never re-checked. */
    vine2TryAutoCheckMain();
    v2.growth = (v2.growth || 0) + vine2GrowthRate(false) * dt;
    var qm = vine2QuestMult();
    for(var i = 0; i < VINE_QUESTS.length; i++){
      var q = VINE_QUESTS[i];
      var s = v2.quests && v2.quests[q.id];
      /* beta.15: for framed repeatables this is true only for
         the frame's selected load — the family's other tiers
         stay frozen with their prog kept, however long the
         frame runs on another load */
      if(!vine2QuestActive(q)) continue;
      /* a repeatable whose tier is still locked by main-quest
         progress does not advance at all (its check state, ratio,
         prog and count stay exactly as they are until it opens) */
      if(vine2TierLocked(q)) continue;
      if(q.reqType === 'grow'){
        if(vine2Total() >= q.req) vine2CompleteQuest(q);
      }else{
        var effStrands = vine2QuestStrands(q.id);
        if(effStrands > 0) s.prog = (s.prog || 0) + effStrands * dt * qm;
        if(s.prog >= q.req){
          /* At most ONE completion per quest per tick, for every
             quest kind. Any overflow past the requirement is
             discarded (vine2CompleteQuest resets a repeatable's
             prog to 0) and never carried into the next round:
             the old carry-over let one huge tick refire a
             low-tier repeatable thousands of times, and its
             growth rewards compounded the strand total within
             the same tick — a runaway feedback loop. */
          vine2CompleteQuest(q);
        }
      }
    }
    /* weight shares are computed from the live strand total on
       every tick, so there is no stored allocation to clamp when
       the total changes — the split simply follows it */
    vine2EvtTick(dt);
    /* STAGE 3: the roots survey the soil while the phase is live */
    digTick(dt);
    vine2CheckMilestones();
    v2BatchEnd();
  }
  function vine2OfflineGrow(sec){
    if(!vineUnlocked() || !(sec > 0)) return;
    var v2 = vine2();
    /* the whole offline settlement is ONE batching unit, and it
       never advances work quests at all — only growth and the
       excavation accrue — so no repeatable can complete more
       than the single grow-type completion here */
    v2BatchBegin();
    vine2TapSync();
    v2.growth = (v2.growth || 0) + vine2GrowthRate(true) * sec;
    /* STAGE 3: excavation also surveys offline, over the same
       capped span the caller already applied (provisional) */
    digSurveyAccrue(sec);
    VINE_QUESTS.forEach(function(q){
      if(q.reqType !== 'grow') return;
      var s = v2.quests && v2.quests[q.id];
      if(s && vine2QuestActive(q) && vine2Total() >= q.req) vine2CompleteQuest(q);
    });
    vine2CheckMilestones();
    v2BatchEnd();
  }
  function vine2DoneCount(){
    var n = 0, qs = vine2().quests || {};
    for(var id in qs){ if(!qs[id]) continue; n += (qs[id].count || 0); if(qs[id].st === 'done') n += 1; }
    return n;
  }
  /* ---- vine2 panel rendering (inside the vine card) ---- */
  var vine2Sig = '';
  /* beta.25: full-rebuild throttle for this panel. The sig check
     in renderVine2 still decides WHAT changed; this timestamp
     decides WHEN the automatic path (the 250ms refresh loop) may
     act on it — at most one full rebuild per 1000ms. A throttled
     skip deliberately leaves vine2Sig stale, so the next allowed
     pass rebuilds from the latest state. Renders driven by the
     player's own actions (the vine card's data-v2act controls,
     opening the vine panel) pass force through renderVine and
     rebuild immediately, exactly as before. Display only: no
     game value, progression or save shape changes. */
  var vine2LastBuildAt = 0;
  /* beta.20: display-only number shaping for the vine2 panel.
     Below 10000 the historical rendering is kept exactly (one
     decimal for lengths / progress, plain integers for counts);
     at 10000 and above the value goes through the game's own
     fmt(), so a growing digit count can no longer stretch the
     string and re-wrap the line it sits on. No game value,
     rounding of state, or behaviour changes — display only. */
  function v2Num(x){ x = Number(x) || 0; return Math.abs(x) >= 10000 ? fmt(x) : String(Math.floor(x * 10) / 10); }
  function v2Int(x){ x = Number(x) || 0; return Math.abs(x) >= 10000 ? fmt(x) : String(Math.floor(x)); }
  /* beta.37: the quest card's reward line is GENERATED from the
     quest's reward data (the definition values, before any
     repeat-reward multiplier — the same convention the old card
     used for its growth figure), so every reward component has
     exactly one plain-text home and the flavour desc no longer
     carries effect sentences. Display only: nothing here feeds
     back into rewards, progression or unlocks. */
  function v2Pct(x){ return String(Math.round((Number(x) || 0) * 10000) / 100); }
  function v2Dec(x){ return String(Math.round((Number(x) || 0) * 1000) / 1000); }
  var VINE2_LAYER_NAME = { flower:'花', bee:'蜂', bird:'鳥', seed:'種', soil:'土壌' };
  var VINE2_FLAG_REWARD = {
    records:'「巡りの記録」が開く',
    oq2:'生産対数 +8',
    oq3:'クエスト進行倍率 ×1.5',
    oq9:'全生産 ×2',
    oq13:'生産対数 +10',
    roots:'発掘が開く（土壌タブ・深さ1）',
    depth2:'発掘の深さ2が開く',
    depth3:'発掘の深さ3が開く'
  };
  var VINE2_EVTBOOST_NAME = { sign:'兆し全般の強化', bloom:'花の香りの恵みの強化', song:'鳥の歌の恵みの強化', dew:'雫ボーナスの強化' };
  function vine2RewardText(q){
    var r = (q && q.reward) || {};
    var parts = [];
    if(r.growth) parts.push('成長 +' + v2Int(r.growth) + 'm');
    if(r.envLog){
      if(q.layer) parts.push((VINE2_LAYER_NAME[q.layer] || q.layer) + 'の環境の積み上げ +' + v2Dec(r.envLog));
      else parts.push('生産対数 +' + v2Dec(r.envLog));
    }
    if(r.selfPow) parts.push('成長倍率 +' + v2Pct(r.selfPow) + '%');
    if(r.questPow) parts.push('クエスト進行倍率 +' + v2Pct(r.questPow) + '%');
    if(r.retPow) parts.push('復帰加速 +' + v2Pct(r.retPow) + '%');
    if(r.rewardPow) parts.push('繰り返し報酬倍率 +' + v2Pct(r.rewardPow) + '%');
    if(r.eventPower) parts.push('兆しの力 +' + r.eventPower);
    if(r.evtBoost && typeof r.evtBoost === 'object'){
      ['sign','bloom','song','dew'].forEach(function(k){
        var amt = Number(r.evtBoost[k]);
        if(isFinite(amt) && amt) parts.push((VINE2_EVTBOOST_NAME[k] || k) + ' +' + v2Pct(amt) + '%');
      });
    }
    if(r.cycleLog) parts.push('輪の恵み（生産対数 +' + v2Dec(r.cycleLog) + '）');
    if(r.cycleTurn) parts.push('輪の回数 +' + r.cycleTurn);
    if(r.parallel) parts.push('並列枠 +' + r.parallel);
    if(r.equipSlot) parts.push('装備枠 +' + r.equipSlot);
    if(r.skillChoice) parts.push('スキルを1つ選んで取得（未所持がなければ成長 +500m）');
    if(r.flag && VINE2_FLAG_REWARD[r.flag]) parts.push(VINE2_FLAG_REWARD[r.flag]);
    return parts.join(' ・ ');
  }
  /* beta.25: per-tick completion state, judged arithmetically
     (never by counting consecutive ticks). A work-type
     repeatable whose inflow over ONE tick — effective strands
     (vine2QuestStrands, the same value the panel displays) ×
     quest multiplier (vine2QuestMult) × the 0.25s tick — already
     covers its whole requirement is guaranteed to complete on
     every tick: vine2Tick grants at most one completion per
     quest per tick and discards the overflow, so the quest's
     prog is reset before it can ever be read and the plain
     x / req readout plus the 0→100% bar only flicker. The
     boundary (inflow exactly == req) counts as completing (>=).
     Such quests render through a dedicated, structurally stable
     branch in vine2QuestRow / vine2FrameRow: a fixed full bar
     and a steady line, no progress readout; the completion
     count still shows and refreshes on the throttled rebuild
     cadence. Display only — nothing here feeds back into
     progression, rewards or counts. */
  function vine2PerTickDone(q){
    if(!q || q.kind !== 'repeat' || q.reqType !== 'work' || !(q.req > 0)) return false;
    if(vine2TierLocked(q) || !vine2QuestActive(q)) return false;
    return vine2QuestStrands(q.id) * vine2QuestMult() * 0.25 >= q.req;
  }
  function vine2QuestRow(q){
    var s = vine2QuestState(q.id);
    var total = vine2Total();
    var cur = q.reqType === 'grow' ? Math.min(total, q.req) : Math.min(s.prog || 0, q.req);
    var pct = q.req > 0 ? Math.max(0, Math.min(100, cur / q.req * 100)) : 0;
    /* beta.11 tier gate: a locked repeat tier renders greyed,
       with its unlock condition and no controls at all */
    var tierGate = vine2TierGateQuest(q);
    var tierLocked = !!tierGate && vine2QuestState(tierGate).st !== 'done';
    /* beta.25: dedicated rendering while this quest completes
       on every tick (see vine2PerTickDone) */
    var perTick = !tierLocked && vine2PerTickDone(q);
    /* Checkbox participation (beta.13 layout): the box sits at
       the head of the row, before the quest name, with no text
       label — the box itself carries the meaning. It IS the
       parallel-slot membership: checked = participating (slot
       used, weight applies); unchecked on a started quest =
       paused, with its prog and weight kept. A locked tier and
       a finished quest render the same box in the same place,
       disabled. */
    var checkHtml = '<input type="checkbox" data-v2act="check" data-v2id="' + q.id + '"' + (vine2Participating(s) ? ' checked' : '') + ((tierLocked || s.st === 'done') ? ' disabled' : '') + ' aria-label="クエストを進める" style="flex:0 0 auto;width:17px;height:17px;margin-top:2px;accent-color:var(--emerald);cursor:pointer;">';
    /* beta.37 card structure: an upper flex row (checkbox, body,
       weight controls) and full-width fixed lines under it —
       progress, reward, bar — each on its own line, so a growing
       digit count can neither clip the reward nor shift what
       sits below. The paused label moved into the body text: as
       a non-shrinking side column it starved .sbody down to a
       one-character column. Display only. */
    var paused = !tierLocked && s.st === 'prog' && q.reqType === 'work' && !vine2Participating(s);
    var h = '<div class="seed-row" style="display:block;' + (tierLocked ? 'opacity:.55;' : '') + '">'
      + '<div style="display:flex;gap:10px;align-items:flex-start;">' + checkHtml + '<div class="sbody">'
      + '<div class="sname">' + q.name
      + (q.kind === 'repeat' && s.count ? '<span class="scount">達成 ' + s.count + ' 回</span>' : '')
      + (s.st === 'done' ? '<span class="scount">達成済み</span>' : '')
      + '</div><div class="sdesc">' + q.desc + '</div>'
      + (tierLocked ? '<div class="sdesc">メインクエスト『' + (VINE_QUEST_BY_ID[tierGate] ? VINE_QUEST_BY_ID[tierGate].name : tierGate) + '』達成で解放</div>' : '')
      + (paused ? '<div class="sdesc" style="margin-top:2px;">一時停止中（進みは保持されているわ）</div>' : '')
      + '</div>';
    if(tierLocked){
      /* no weight controls while the tier is locked (the head
         checkbox above is rendered disabled) */
    }else if(s.st === 'prog' && q.reqType === 'work' && vine2Participating(s)){
      /* beta.37: the weight column renders only while the quest
         participates; while paused there is no side column at
         all (the paused label sits in the body text above) */
      h += '<div style="flex:0 0 auto;display:flex;flex-direction:column;gap:6px;align-items:center;">'
        + '<div style="font-size:12.5px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;">重み <span>' + Math.max(1, Math.round(s.w || 1)) + '</span>（約 ' + v2Int(vine2QuestStrands(q.id)) + ' 本）</div>'
        + '<div style="display:flex;gap:4px;">'
        + '<button type="button" data-v2act="alloc" data-v2id="' + q.id + '" data-v2d="-10" style="font-family:inherit;font-weight:700;border:1px solid var(--card-line);background:var(--bg);color:var(--ink);border-radius:8px;padding:6px 8px;cursor:pointer;">-10</button>'
        + '<button type="button" data-v2act="alloc" data-v2id="' + q.id + '" data-v2d="-1" style="font-family:inherit;font-weight:700;border:1px solid var(--card-line);background:var(--bg);color:var(--ink);border-radius:8px;padding:6px 8px;cursor:pointer;">-1</button>'
        + '<button type="button" data-v2act="alloc" data-v2id="' + q.id + '" data-v2d="1" style="font-family:inherit;font-weight:700;border:none;background:var(--emerald);color:#fff;border-radius:8px;padding:6px 8px;cursor:pointer;">+1</button>'
        + '<button type="button" data-v2act="alloc" data-v2id="' + q.id + '" data-v2d="10" style="font-family:inherit;font-weight:700;border:none;background:var(--emerald);color:#fff;border-radius:8px;padding:6px 8px;cursor:pointer;">+10</button>'
        + '</div>'
        + '</div>';
    }
    h += '</div>'
      + (perTick
        ? '<div class="sdesc v2prog">毎tick達成中</div>'
        : '<div class="sdesc v2prog">進み：' + (q.reqType === 'grow' ? v2Num(total) + ' m / ' + v2Num(q.req) + ' m（総延長）' : v2Num(s.prog || 0) + ' / ' + v2Num(q.req)) + '</div>')
      + '<div class="sdesc v2reward">報酬：' + vine2RewardText(q) + '</div>'
      + (perTick
        ? '<div class="bee-bar" style="margin-top:6px;"><div style="width:100%;background:var(--emerald);"></div></div>'
        : '<div class="bee-bar" style="margin-top:6px;"><div style="width:' + pct.toFixed(1) + '%;background:var(--emerald);"></div></div>')
      + '</div>';
    return h;
  }
  /* beta.15: one frame per repeatable family. The header row
     carries the parallel checkbox at its head (the family's
     name first, no text label — the beta.13 layout rule) and
     the family's collapse toggle; the body shows ONLY the
     selected load's quest: its name, desc, requirement,
     progress bar, completion count and reward, exactly the
     information a quest row carried. Under it sit the load
     selector (I / II / III / IV — a locked load is disabled
     and its unlock condition is spelled out beneath) and,
     while the frame is checked, the frame's weight controls.
     Switching the load is free and resets nothing: each tier
     keeps its own prog / count and resumes where it left off. */
  var VINE2_TIER_LABELS = ['Ⅰ','Ⅱ','Ⅲ','Ⅳ'];
  function vine2FrameRow(famDef){
    var fr = vine2FrameState(famDef.fam);
    var q = vine2FrameQuest(famDef);
    if(!q) return '';
    var s = vine2QuestState(q.id);
    var fkey = 'rep:' + famDef.dir + ':' + famDef.fam;
    var open = !vine2Collapsed(fkey);
    var tierGate = vine2TierGateQuest(q);
    var tierLocked = !!tierGate && vine2QuestState(tierGate).st !== 'done';
    var cur = Math.min(s.prog || 0, q.req);
    var pct = q.req > 0 ? Math.max(0, Math.min(100, cur / q.req * 100)) : 0;
    /* beta.25: dedicated rendering while the selected load
       completes on every tick (see vine2PerTickDone) */
    var perTick = !tierLocked && vine2PerTickDone(q);
    var checkHtml = '<input type="checkbox" data-v2act="fcheck" data-v2fam="' + famDef.fam + '"' + (fr.on ? ' checked' : '') + ' aria-label="クエストを進める" style="flex:0 0 auto;width:17px;height:17px;margin-top:2px;accent-color:var(--emerald);cursor:pointer;">';
    var h = '<div class="seed-row" style="align-items:flex-start;flex-wrap:wrap;' + (tierLocked && fr.on ? 'opacity:.55;' : '') + '">'
      + '<div style="display:flex;align-items:flex-start;gap:8px;width:100%;">' + checkHtml
      + '<div class="sname" style="flex:1 1 auto;">' + famDef.fam + '</div>'
      + '<button type="button" data-v2act="collapse" data-v2key="' + fkey + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-label="開閉" style="flex:0 0 auto;font-family:inherit;background:none;border:none;padding:0 2px;cursor:pointer;color:var(--ink-soft);font-weight:700;font-size:12.5px;">' + (open ? '▾' : '▸') + '</button>'
      + '</div>';
    if(open){
      h += '<div class="sbody" style="flex:1 1 100%;">'
        + '<div class="sname">' + q.name
        + (s.count ? '<span class="scount">達成 ' + s.count + ' 回</span>' : '')
        + '</div><div class="sdesc">' + q.desc + '</div>'
        + (tierLocked ? '<div class="sdesc">メインクエスト『' + (VINE_QUEST_BY_ID[tierGate] ? VINE_QUEST_BY_ID[tierGate].name : tierGate) + '』達成で解放</div>' : '')
        + (perTick
          ? '<div class="sdesc v2prog">毎tick達成中</div>'
          : '<div class="sdesc v2prog">進み：' + v2Num(s.prog || 0) + ' / ' + v2Num(q.req) + '</div>')
        + '<div class="sdesc v2reward">報酬：' + vine2RewardText(q) + '</div>'
        + (perTick
          ? '<div class="bee-bar" style="margin-top:6px;"><div style="width:100%;background:var(--emerald);"></div></div>'
          : '<div class="bee-bar" style="margin-top:6px;"><div style="width:' + pct.toFixed(1) + '%;background:var(--emerald);"></div></div>')
        + '<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-top:8px;"><span style="font-size:12.5px;font-weight:700;">負荷</span>';
      for(var t = 1; t <= 4; t++){
        var tq = famDef.tiers[t];
        if(!tq) continue;
        var tLocked = vine2TierLocked(tq);
        var sel = (fr.tier === t);
        h += '<button type="button" data-v2act="ftier" data-v2fam="' + famDef.fam + '" data-v2tier="' + t + '"' + (tLocked ? ' disabled' : '') + ' aria-pressed="' + (sel ? 'true' : 'false') + '" style="font-family:inherit;font-weight:700;border-radius:8px;padding:6px 10px;cursor:pointer;' + (sel ? 'border:none;background:var(--emerald);color:#fff;' : 'border:1px solid var(--card-line);background:var(--bg);color:var(--ink);') + (tLocked ? 'opacity:.55;cursor:default;' : '') + '">' + VINE2_TIER_LABELS[t - 1] + '</button>';
      }
      h += '</div>';
      /* beta.18: the per-tier unlock conditions are no longer
         repeated on every family frame — they are stated once,
         commonly, at the head of the repeatables section in
         renderVine2. What stays here is only the state display:
         the selected tier's own locked line above and the tier
         buttons' disabled state. */
      /* beta.37: the paused label lives inside the body text,
         right after the load selector (it used to be a flex
         item beside .sbody, where it squeezed the text) */
      if(!fr.on && s.st === 'prog') h += '<div class="sdesc" style="margin-top:6px;">一時停止中（進みは保持されているわ）</div>';
      h += '</div>';
      if(fr.on && !tierLocked){
        h += '<div style="flex:0 0 auto;display:flex;flex-direction:column;gap:6px;align-items:center;">'
          + '<div style="font-size:12.5px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;">重み <span>' + fr.w + '</span>（約 ' + v2Int(vine2QuestStrands(q.id)) + ' 本）</div>'
          + '<div style="display:flex;gap:4px;">'
          + '<button type="button" data-v2act="falloc" data-v2fam="' + famDef.fam + '" data-v2d="-10" style="font-family:inherit;font-weight:700;border:1px solid var(--card-line);background:var(--bg);color:var(--ink);border-radius:8px;padding:6px 8px;cursor:pointer;">-10</button>'
          + '<button type="button" data-v2act="falloc" data-v2fam="' + famDef.fam + '" data-v2d="-1" style="font-family:inherit;font-weight:700;border:1px solid var(--card-line);background:var(--bg);color:var(--ink);border-radius:8px;padding:6px 8px;cursor:pointer;">-1</button>'
          + '<button type="button" data-v2act="falloc" data-v2fam="' + famDef.fam + '" data-v2d="1" style="font-family:inherit;font-weight:700;border:none;background:var(--emerald);color:#fff;border-radius:8px;padding:6px 8px;cursor:pointer;">+1</button>'
          + '<button type="button" data-v2act="falloc" data-v2fam="' + famDef.fam + '" data-v2d="10" style="font-family:inherit;font-weight:700;border:none;background:var(--emerald);color:#fff;border-radius:8px;padding:6px 8px;cursor:pointer;">+10</button>'
          + '</div></div>';
      }
    }
    h += '</div>';
    return h;
  }
  /* beta.16 running list （実行中）: a compact strip at the head
     of the vine panel collecting everything currently checked —
     the main quest, the repeatable frames, one-time quests and
     the cycle capstone — one slim row each: checkbox, name and
     the integer weight with its steppers. No descriptions, no
     progress bars, no reward text, and no load (tier) selector:
     load switching stays on the frame rows in the body. The
     strip renders the SAME single state through the SAME
     data-v2act controls as the body rows, so an adjustment on
     either side is the same adjustment and both reflect it on
     the next render — there is no second store to drift. It is
     independent of the collapsible sections (always at the
     panel head) and is omitted entirely while nothing is
     checked. A 'grow'-type quest (mq1) takes no weight in the
     body either, so its strip row is checkbox and name only. */
  function vine2RunRow(label, checkAttrs, allocAttrs, w){
    var btn = 'font-family:inherit;font-weight:700;border-radius:7px;padding:3px 7px;cursor:pointer;font-size:12px;';
    var h = '<div style="display:flex;align-items:center;gap:7px;padding:3px 0;">'
      + '<input type="checkbox" ' + checkAttrs + ' checked aria-label="クエストを進める" style="flex:0 0 auto;width:16px;height:16px;accent-color:var(--emerald);cursor:pointer;">'
      + '<div style="flex:1 1 auto;font-size:13px;font-weight:700;min-width:0;">' + label + '</div>';
    if(allocAttrs){
      h += '<div style="flex:0 0 auto;font-size:12px;font-weight:700;">重み ' + w + '</div>'
        + '<div style="flex:0 0 auto;display:flex;gap:3px;">'
        + '<button type="button" ' + allocAttrs + ' data-v2d="-10" style="' + btn + 'border:1px solid var(--card-line);background:var(--bg);color:var(--ink);">-10</button>'
        + '<button type="button" ' + allocAttrs + ' data-v2d="-1" style="' + btn + 'border:1px solid var(--card-line);background:var(--bg);color:var(--ink);">-1</button>'
        + '<button type="button" ' + allocAttrs + ' data-v2d="1" style="' + btn + 'border:none;background:var(--emerald);color:#fff;">+1</button>'
        + '<button type="button" ' + allocAttrs + ' data-v2d="10" style="' + btn + 'border:none;background:var(--emerald);color:#fff;">+10</button>'
        + '</div>';
    }
    return h + '</div>';
  }
  function vine2RunList(){
    var rows = '';
    VINE_QUESTS.forEach(function(q){
      if(q.kind !== 'main' || !vine2QuestActive(q)) return;
      rows += vine2RunRow(q.name, 'data-v2act="check" data-v2id="' + q.id + '"', q.reqType === 'work' ? 'data-v2act="alloc" data-v2id="' + q.id + '"' : null, vine2QuestWeight(q));
    });
    VINE2_FAMILIES.forEach(function(famDef){
      var fr = vine2FrameState(famDef.fam);
      if(!fr.on) return;
      var q = vine2FrameQuest(famDef);
      if(!q) return;
      rows += vine2RunRow(q.name, 'data-v2act="fcheck" data-v2fam="' + famDef.fam + '"', 'data-v2act="falloc" data-v2fam="' + famDef.fam + '"', fr.w);
    });
    VINE_QUESTS.forEach(function(q){
      if(q.kind === 'main' || vine2FrameDefFor(q) || !vine2QuestActive(q)) return;
      rows += vine2RunRow(q.name, 'data-v2act="check" data-v2id="' + q.id + '"', q.reqType === 'work' ? 'data-v2act="alloc" data-v2id="' + q.id + '"' : null, vine2QuestWeight(q));
    });
    if(!rows) return '';
    return '<div style="margin-bottom:10px;"><div style="font-weight:700;font-size:13px;color:var(--emerald-deep);margin-bottom:2px;">実行中</div>' + rows + '</div>';
  }
  function renderVine2(force){
    var box = $('vine2Box');
    if(!box) return;
    if(!vineUnlocked()){ box.style.display = 'none'; vine2Sig = ''; vine2LastBuildAt = 0; return; }
    box.style.display = '';
    var v2 = vine2();
    vine2TapSync();
    var total = vine2Total(), strands = vine2Strands(), wT = vine2WeightTotal();
    var main = vine2CurrentMain();
    var sigParts = [Math.floor(total * 20), strands, wT, v2.eventPower || 0, Math.round((v2.rewardPow || 0) * 1e6), Math.floor((v2.growth || 0) * 20),
      Math.round((v2.cycleLog || 0) * 100), v2.cycleTurns || 0,
      v2.milestonesHit || 0, (v2.pendingSkill || []).join(','), (v2.bonusSkill || []).join(','), vine2ProgCount(), vine2ParallelMax(),
      main ? main.id : 'none', vine2SideUnlocked() ? 1 : 0, Math.round((v2.questPow || 0) * 1000),
      v2.evtBuff ? (v2.evtBuff.kind + ':' + v2.evtBuff.mult + ':' + Math.max(0, Math.ceil((v2.evtBuff.until - Date.now()) / 1000))) : 'nobuff',
      (v2.evtHistory || []).map(function(hx){ return hx.text; }).join('~'), Math.floor(v2.evtTimer || 0), Math.floor(v2.evtNext || 0)];
    VINE_QUESTS.forEach(function(q){
      var s = v2.quests && v2.quests[q.id];
      if(s) sigParts.push(q.id + ':' + s.st + ':' + Math.floor((s.prog || 0)) + ':' + (s.w || 1) + ':' + (s.on ? 1 : 0) + ':' + (s.count || 0) + ':' + Math.ceil(s.cd || 0));
    });
    var sk = v2.skills || {};
    VINE_SKILLS.forEach(function(s2){ if(sk[s2.id]) sigParts.push(s2.id); });
    sigParts.push('frm:' + VINE2_FAMILIES.map(function(f){ var fr = vine2FrameState(f.fam); return (fr.on ? 1 : 0) + '.' + fr.tier + '.' + fr.w; }).join(','));
    sigParts.push('col:' + Object.keys(v2.collapsed || {}).filter(function(k){ return v2.collapsed[k]; }).sort().join(','));
    sigParts.push('lay:' + [vine2LayerLog('flower'), vine2LayerLog('bee'), vine2LayerLog('bird'), vine2LayerLog('seed'), vine2LayerLog('soil')].join(','));
    var sig = sigParts.join('|');
    if(sig === vine2Sig) return;
    /* beta.25: the automatic path rebuilds at most once per
       second — a changed sig inside the window is skipped
       WITHOUT updating vine2Sig, so the next allowed pass still
       rebuilds from the latest state. A forced render (player
       action, via renderVine(true)) ignores the window. */
    if(!force && vine2LastBuildAt && Date.now() - vine2LastBuildAt < 1000) return;
    vine2Sig = sig;
    vine2LastBuildAt = Date.now();
    var h = '';
    h += '<div style="border-top:1px dashed var(--card-line);margin-top:12px;padding-top:12px;">'
      + '<h3 style="font-family:\'Kaisei Decol\',serif;font-size:16px;margin:0 0 6px;color:var(--emerald-deep);">蔦の巡り（重みの割り振りとクエスト）</h3>'
      + '<p class="note v2sum" style="margin-bottom:8px;">総延長 <b>' + v2Num(total) + ' m</b>（本数 <b>' + v2Int(strands) + ' 本</b>／配分中 ' + v2Int(wT > 0 ? strands : 0) + ' 本・未配分 ' + v2Int(wT > 0 ? 0 : strands) + ' 本）・成長速度 ' + (Math.round(vine2GrowthRate(false) * 1000) / 1000) + ' m/秒・兆しの力 ' + (v2.eventPower || 0) + ((v2.rewardPow || 0) > 0 ? '・繰り返し報酬 ×' + (Math.round(vine2RewardMult() * 100) / 100) : '') + '・並列枠 ' + vine2ProgCount() + ' / ' + vine2ParallelMax() + '</p>'
      + '<p class="note" style="margin-bottom:8px;">チェックしたクエストだけが並列枠を使って本数を受け取るわ。詳しくはヘルプへ。</p>';
    h += vine2RunList();
    /* beta.20: the buff line keeps its slot even while no buff is
       active (invisible placeholder), so a buff starting or expiring
       no longer pushes everything below it up or down. */
    if(v2.evtBuff && v2.evtBuff.until > Date.now()){
      h += '<p class="note v2evt" style="margin-bottom:8px;">出来事の追い風：<b>' + (VINE2_EVT_BUFF_LABEL[v2.evtBuff.kind] || 'バフ') + ' ×' + v2.evtBuff.mult + '</b>（あと約 ' + Math.max(0, Math.ceil((v2.evtBuff.until - Date.now()) / 1000)) + ' 秒）</p>';
    }else{
      h += '<p class="note v2evt off" style="margin-bottom:8px;" aria-hidden="true">　</p>';
    }
    if(v2.pendingSkill && v2.pendingSkill.length){
      h += '<div style="border:1.5px solid var(--gold-bright);border-radius:12px;padding:10px 12px;margin-bottom:10px;">'
        + '<div style="font-weight:700;margin-bottom:4px;">蔦が育ったわ。新しい力を1つ選んで。</div>'
        + '<div style="display:flex;flex-direction:column;gap:6px;">';
      v2.pendingSkill.forEach(function(id){
        var sd = VINE_SKILL_BY_ID[id];
        if(sd) h += '<button type="button" data-v2act="skill" data-v2id="' + id + '" style="font-family:inherit;text-align:left;font-size:13.5px;font-weight:700;padding:9px 12px;border-radius:10px;border:1px solid var(--card-line);background:var(--bg);color:var(--ink);cursor:pointer;">' + sd.name + ' <span style="color:var(--gold);font-weight:700;">' + sd.desc + '</span></button>';
      });
      h += '</div></div>';
    }
    if(v2.bonusSkill && v2.bonusSkill.length){
      h += '<div style="border:1.5px solid var(--gold-bright);border-radius:12px;padding:10px 12px;margin-bottom:10px;">'
        + '<div style="font-weight:700;margin-bottom:4px;">新しい芽吹きの力よ。1つ選んで。</div>'
        + '<div style="display:flex;flex-direction:column;gap:6px;">';
      v2.bonusSkill.forEach(function(id){
        var sd = VINE_SKILL_BY_ID[id];
        if(sd) h += '<button type="button" data-v2act="skill" data-v2id="' + id + '" style="font-family:inherit;text-align:left;font-size:13.5px;font-weight:700;padding:9px 12px;border-radius:10px;border:1px solid var(--card-line);background:var(--bg);color:var(--ink);cursor:pointer;">' + sd.name + ' <span style="color:var(--gold);font-weight:700;">' + sd.desc + '</span></button>';
      });
      h += '</div></div>';
    }
    h += v2SectionHead('main', 'メインクエスト', 'font-weight:700;font-size:13px;color:var(--ink-soft);margin-bottom:6px;');
    if(!vine2Collapsed('main')){
      if(main){
        h += vine2QuestRow(main);
      }else{
        h += '<p class="note">メインクエストは今のところ全部達成したわ。……気配の先は、また新しい巡りで。</p>';
      }
    }
    if(vine2SideUnlocked()){
      if(vine2ProgCount() >= vine2ParallelMax()) h += '<p class="note" style="margin-top:8px;">並列枠がいっぱいよ（' + vine2ParallelMax() + ' 件まで同時進行）。どれかのチェックを外すか達成すると、また入れられるわ。</p>';
      h += '<div style="font-weight:700;font-size:13px;color:var(--ink-soft);margin:12px 0 6px;">繰り返しクエスト</div>';
      /* beta.18: the load (tier) unlock conditions, stated once
         for every family — gate quest names are pulled from the
         quest definitions so they can never drift from the data */
      h += '<p class="note" style="margin-bottom:8px;">負荷Ⅱはメインクエスト『' + (VINE_QUEST_BY_ID[VINE2_TIER_GATE[2]] ? VINE_QUEST_BY_ID[VINE2_TIER_GATE[2]].name : '') + '』、Ⅲは『' + (VINE_QUEST_BY_ID[VINE2_TIER_GATE[3]] ? VINE_QUEST_BY_ID[VINE2_TIER_GATE[3]].name : '') + '』、Ⅳは『' + (VINE_QUEST_BY_ID[VINE2_TIER_GATE[4]] ? VINE_QUEST_BY_ID[VINE2_TIER_GATE[4]].name : '') + '』達成で解放（全カテゴリ共通）</p>';
      /* direction -> family -> tier, family name as the heading */
      var V2_DIRS = [['env','環境バフ系'], ['self','蔦の力系'], ['evt','イベント強化系']];
      V2_DIRS.forEach(function(dpair){
        h += '<div style="font-weight:700;font-size:13px;color:var(--emerald-deep);margin:10px 0 4px;">' + dpair[1] + '</div>';
        /* beta.15: one frame per family — the frame itself is
           the family's row (its header carries the family name
           and the collapse toggle under the same key as before) */
        VINE2_FAMILIES.forEach(function(famDef){ if(famDef.dir === dpair[0]) h += vine2FrameRow(famDef); });
      });
      /* STAGE 4: the cycle capstone appears under its own
         heading once MQ15 has closed the wheel (before that it
         is neither shown nor startable) */
      var cycRows = '';
      VINE_QUESTS.forEach(function(q){ if(q.kind === 'repeat' && q.dir === 'cycle' && vine2QuestVisible(q)) cycRows += vine2QuestRow(q); });
      if(cycRows){
        h += v2SectionHead('cycle', '循環（閉じた輪）', 'font-weight:700;font-size:13px;color:var(--emerald-deep);margin:10px 0 4px;');
        if(!vine2Collapsed('cycle')) h += '<p class="note" style="margin-bottom:6px;">輪の恵み <b>+' + (Math.round((v2.cycleLog || 0) * 10) / 10) + '</b>（生産対数）・輪が閉じた回数 <b>' + (v2.cycleTurns || 0) + ' 回</b>。輪を回すたび、恵みが少しずつ積み上がるわ。</p>' + cycRows;
      }
      h += v2SectionHead('once', '一回限りクエスト', 'font-weight:700;font-size:13px;color:var(--ink-soft);margin:12px 0 6px;');
      if(!vine2Collapsed('once')) VINE_QUESTS.forEach(function(q){ if(q.kind === 'once' && vine2QuestState(q.id).st !== 'done' && vine2QuestVisible(q)) h += vine2QuestRow(q); });
    }
    if(v2.evtHistory && v2.evtHistory.length){
      h += '<div style="font-weight:700;font-size:13px;color:var(--ink-soft);margin:12px 0 6px;">最近の出来事</div>'
        + '<p class="note">' + v2.evtHistory.map(function(hx){ return hx.text; }).join('<br>') + '</p>';
    }
    var ownedSkills = VINE_SKILLS.filter(function(s3){ return sk[s3.id]; });
    if(ownedSkills.length){
      h += '<div style="font-weight:700;font-size:13px;color:var(--ink-soft);margin:12px 0 6px;">所持スキル</div>'
        + '<p class="note">' + ownedSkills.map(function(s3){ return s3.name + '（' + s3.desc + '）'; }).join(' ・ ') + '</p>';
    }
    if(v2.oqFlags && v2.oqFlags.records){
      h += '<div style="font-weight:700;font-size:13px;color:var(--ink-soft);margin:12px 0 6px;">巡りの記録</div>'
        + '<p class="note">総延長 ' + v2Num(total) + ' m ・ 総成長 ' + v2Num(v2.growth || 0) + ' m ・ 達成クエスト数 ' + vine2DoneCount() + ' ・ 兆しの力 ' + (v2.eventPower || 0) + ' ・ 環境の積み上げ（生産対数）+' + (Math.round((v2.envLog || 0) * 10) / 10)
        + ((vine2LayerLog('flower') + vine2LayerLog('bee') + vine2LayerLog('bird') + vine2LayerLog('seed') + vine2LayerLog('soil')) > 0 ? ' ・ 層別の積み上げ（生産対数）花 +' + (Math.round(vine2LayerLog('flower') * 1000) / 1000) + '／蜂 +' + (Math.round(vine2LayerLog('bee') * 1000) / 1000) + '／鳥 +' + (Math.round(vine2LayerLog('bird') * 1000) / 1000) + '／種 +' + (Math.round(vine2LayerLog('seed') * 1000) / 1000) + '／土壌 +' + (Math.round(vine2LayerLog('soil') * 1000) / 1000) : '')
        + ((v2.cycleTurns || 0) > 0 ? ' ・ 輪の恵み：輪は ' + v2.cycleTurns + ' 回まわり、生産対数 +' + (Math.round((v2.cycleLog || 0) * 10) / 10) : '') + '</p>';
    }
    h += '</div>';
    box.innerHTML = h;
  }
  /* β verification hook (same pattern as window.__MUSE_COST__):
     lets the headless harness drive and read the vine2 system. */
  window.__VINE2__ = {
    state: function(){ return state; },
    vine2: function(){ return vine2(); },
    tick: vine2Tick,
    total: vine2Total,
    strands: vine2Strands,
    growthRate: vine2GrowthRate,
    questMult: vine2QuestMult,
    /* beta.18: the old vine's return acceleration, exposed for
       the headless harness */
    returnN: vineReturnN,
    vineGrow: vineGrow,
    /* beta.19: the reward multiplier and the named-event boosts,
       exposed for the headless harness */
    rewardMult: vine2RewardMult,
    rewardCap: VINE2_REWARD_CAP,
    evtBoost: function(){ var b = vine2().evtBoost || {}; return { dew: b.dew || 0, bloom: b.bloom || 0, song: b.song || 0, sign: b.sign || 0 }; },
    evtBoostVal: vine2EvtBoost,
    bonusGainLog: function(pct, seconds){ return Math.round(bnLog10(bonusGain(pct, seconds)) * 1e6) / 1e6; },
    parallelMax: vine2ParallelMax,
    start: vine2StartQuest,
    alloc: vine2Alloc,
    weightTotal: vine2WeightTotal,
    questStrands: vine2QuestStrands,
    setChecked: vine2SetChecked,
    tierLocked: function(id){ return vine2TierLocked(VINE_QUEST_BY_ID[id]); },
    tierGate: function(id){ return vine2TierGateQuest(VINE_QUEST_BY_ID[id]); },
    participating: function(id){ return vine2Participating(vine2QuestState(id)); },
    checkedCount: vine2ProgCount,
    choose: vine2ChooseSkill,
    checkMilestones: vine2CheckMilestones,
    offlineGrow: vine2OfflineGrow,
    forceEvent: function(kind){ return vine2FireEvent(kind); },
    eventInfo: function(){
      var v2 = vine2();
      var b = v2.evtBuff;
      return {
        eventPower: v2.eventPower || 0,
        pool: vine2EvtPool(),
        intervalMult: vine2EvtIntervalMult(),
        nextIn: (v2.evtNext > 0) ? Math.max(0, v2.evtNext - (v2.evtTimer || 0)) : null,
        active: (b && b.until > Date.now()) ? { kind: b.kind, mult: b.mult, remainSec: Math.max(0, (b.until - Date.now()) / 1000) } : null,
        history: (v2.evtHistory || []).slice()
      };
    },
    questDef: function(id){ return VINE_QUEST_BY_ID[id] || null; },
    quests: VINE_QUEST_BY_ID,
    questList: VINE_QUESTS,
    cycle: function(){ var v2 = vine2(); return { log: v2.cycleLog || 0, turns: v2.cycleTurns || 0 }; },
    skills: VINE_SKILLS,
    milestones: VINE2_MILESTONES,
    vineBoostLog: vineBoostLog,
    prodLogBoost: prodLogBoost,
    perSecondLog: function(){ return bnLog10(perSecond()); },
    /* beta.14: layered environment accumulation and the collapse
       state, exposed for the headless harness */
    layerLog: function(){ var v2 = vine2(); var L = (v2.layerLog && typeof v2.layerLog === 'object') ? v2.layerLog : {}; return { flower: L.flower || 0, bee: L.bee || 0, bird: L.bird || 0, seed: L.seed || 0, soil: L.soil || 0 }; },
    layerLogs: function(){ return { flower: vine2LayerLog('flower'), seedPlant: plantBoostLog(), bee: beeBoostLog(), bird: birdBoostLog(), soil: soilBoostLog(), flowerBonusLog: Math.round(bnLog10(flowerBonus()) * 1e6) / 1e6, perSecondLog: Math.round(bnLog10(perSecond()) * 1e6) / 1e6 }; },
    complete: function(id){ var q = VINE_QUEST_BY_ID[id]; if(q) vine2CompleteQuest(q); },
    isCollapsed: function(key){ return vine2Collapsed(key); },
    toggleCollapsed: function(key){ return vine2ToggleCollapsed(key); },
    /* beta.16: thin-and-wide channels — the defs, the banked
       accumulations, and one measurable readout per channel
       (each computed through the channel's real aggregation
       point, so the harness measures the game, not the table) */
    chanDefs: VINE2_CHAN_DEFS,
    chan: function(){ var v2 = vine2(); return (v2.chan && typeof v2.chan === 'object') ? v2.chan : {}; },
    chanVal: function(layer, id){ return vine2Chan(layer, id); },
    chanMult: function(layer, id){ return vine2ChanMult(layer, id); },
    chanFx: function(){
      var st = state;
      return {
        flower: { prodLog: vine2LayerLog('flower'), bloomMult: vine2ChanMult('flower', 'bloom'), flowerBonusLog: Math.round(bnLog10(flowerBonus()) * 1e6) / 1e6 },
        bee: { prodLog: beeBoostLog(), growMult: vine2ChanMult('bee', 'grow'), pollMult: vine2ChanMult('bee', 'poll'), honeyMult: vine2ChanMult('bee', 'honey'), honeyBuff: honeyBuffMult(), honeyOffline: honeyOfflineMult(), hives: st.bee ? (st.bee.hives || 0) : null, beeCap: (typeof beeCap === 'function' && st.bee) ? beeCap() : null },
        bird: { prodLog: birdBoostLog(), workMult: vine2ChanMult('bird', 'work'), breedSecAll: breedIntervalSec('all'), craftEff: craftEffMult(), improveEff: improveEffMult(), jobBirds: (typeof birdIndividualCount === 'function') ? birdIndividualCount() : null },
        seed: { prodLog: plantBoostLog(), gain100: seedGainBoosted(100), gainBig: seedGainBoosted(100000), passiveGainAll: passiveHarvestGain('all') },
        soil: { prodLog: soilBoostLog(), effLevel: soilEffectiveLevel(), timeMult: soilPassiveTimeMult() * vine2ChanMult('soil', 'time'), maturationMs: maturationMs() }
      };
    },
    beeWork: beeWork,
    beeGrow: beeGrow,
    birdWork: birdWork,
    /* beta.15: family frames, exposed for the headless harness */
    families: VINE2_FAMILIES.map(function(f){ return { fam: f.fam, dir: f.dir, ids: f.ids.slice() }; }),
    frames: function(){ var v2 = vine2(); return (v2.frames && typeof v2.frames === 'object') ? v2.frames : {}; },
    frameState: function(fam){ return vine2FrameState(fam); },
    frameQuest: function(fam){ var f = VINE2_FAM_BY_NAME[fam]; return f ? vine2FrameQuest(f) : null; },
    setFrameChecked: vine2FrameSetChecked,
    setFrameTier: vine2FrameSetTier,
    frameAlloc: vine2FrameAlloc,
    active: function(id){ var q = VINE_QUEST_BY_ID[id]; return q ? vine2QuestActive(q) : false; }
  };

