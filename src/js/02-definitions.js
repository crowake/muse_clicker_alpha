  /* ================= definitions ================= */
  /* Game version (semantic-versioning style): v3.(feature).(fix).
     The leading 3 is fixed to the current save generation (v3).
     Bump rules: a bug fix or copy tweak increments the LAST number
     only (e.g. 3.1.0 -> 3.1.1); a feature addition resets the last
     number to 0 and increments the MIDDLE number (e.g. 3.1.x -> 3.2.0).
     This constant is the ONLY place the version lives: the settings
     build caption and the definition snapshot for the debug page both
     read it from here, so a version bump touches this one line. */
  var GAME_VERSION = '3.6.6-beta.40';
  var UPGRADES = [
    { id:'power', name:'つるの力', desc:'1タップでもらえる花のしずくが +1 増える。', base:15, growth:1.7, max:0,
      icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#2e7d4f" stroke-width="1.8" stroke-linecap="round"><path d="M12 21c0-6 1-10 5-14"/><path d="M12 13C9 13 6.5 11 6 7.5 9.5 7.5 12 9.5 12 13Z" fill="#57b87e" stroke="none"/><path d="M13 8c.3-3 2-5 5-5.5C18 6 16.5 8 13 8Z" fill="#8fd6ab" stroke="none"/></svg>' },
    { id:'spirit', name:'森の精霊', desc:'精霊が毎秒しずくを集めて蔦を伸ばしてくれる（基本 毎秒+1 / Lv）。', base:50, growth:1.8, max:0,
      icon:'<img src="assets/spirit.gif" alt="">' },
    { id:'bloom', name:'大輪の花', desc:'花が咲きやすくなり、咲くたびのごほうびしずくも増える。', base:100, growth:2.2, max:10, max2:20, max3:35, max4:100,
      icon:'<svg viewBox="0 0 24 24" fill="none"><g fill="#e58bb1"><ellipse cx="12" cy="6.4" rx="2.6" ry="3.4"/><ellipse cx="17.6" cy="10.4" rx="2.6" ry="3.4" transform="rotate(72 17.6 10.4)"/><ellipse cx="15.4" cy="16.8" rx="2.6" ry="3.4" transform="rotate(144 15.4 16.8)"/><ellipse cx="8.6" cy="16.8" rx="2.6" ry="3.4" transform="rotate(216 8.6 16.8)"/><ellipse cx="6.4" cy="10.4" rx="2.6" ry="3.4" transform="rotate(288 6.4 10.4)"/></g><circle cx="12" cy="11.6" r="2.4" fill="#c9a227"/></svg>' },
    { id:'crystal', name:'水晶の共鳴', desc:'水晶玉が森全体と共鳴して、すべての生産が +20% / Lv される。', base:1000, growth:3.0, max:25, max2:40, max3:70, max4:100,
      icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#7a5fb5" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3l5 6-5 12L7 9z" fill="#cfc0ee"/><path d="M7 9h10M12 3v18" stroke="#7a5fb5"/></svg>' },
    { id:'roots', name:'根のネットワーク', desc:'深く張った根が精霊の働きを助け、自動生産が +25% / Lv される。', base:300, growth:2.5, max:25, max2:40, max3:70, max4:100,
      icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#2e7d4f" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v6"/><path d="M12 9c0 4-4 5-5 9M12 9c0 5 4 6 5 10M12 9v11"/></svg>' },
    { id:'dewpot', name:'露の収穫壺', desc:'夜露を逃さず溜める壺。1タップの実りがさらに +5 / Lv 増える。', base:2500, growth:2.0, max:0, late:true,
      icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a7ca5" stroke-width="1.8" stroke-linejoin="round"><path d="M8 3h8M9 3c0 3-3 4-3 8a6 6 0 0 0 12 0c0-4-3-5-3-8" fill="#bfe0f2"/><path d="M8.5 14a3.5 3.5 0 0 0 5 3" stroke="#3a7ca5"/></svg>' },
    { id:'starspirit', name:'星屑の精霊', desc:'星屑から生まれた上位の精霊。自動生産が +8 / Lv 増える。', base:20000, growth:2.1, max:0, late:true,
      icon:'<svg viewBox="0 0 24 24" fill="none"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="#a78bda"/><circle cx="18.5" cy="17.5" r="1.6" fill="#e9b949"/><circle cx="5.5" cy="18.5" r="1.2" fill="#74cc96"/></svg>' },
    { id:'mycelium', name:'菌糸の回路', desc:'森の底を巡る菌糸網が精霊の連携を高め、自動生産が +12% / Lv される。', base:50000, growth:2.8, max:25, max2:40, max3:70, max4:100, late:true,
      icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#8a6d3b" stroke-width="1.7" stroke-linecap="round"><circle cx="6" cy="6" r="2.2" fill="#d9c08a" stroke="none"/><circle cx="18" cy="8" r="2.2" fill="#d9c08a" stroke="none"/><circle cx="10" cy="17" r="2.2" fill="#d9c08a" stroke="none"/><circle cx="19" cy="19" r="1.8" fill="#d9c08a" stroke="none"/><path d="M8 7l8 1M7 8l2 7M16 10l-4 5M12 18h5"/></svg>' },
    { id:'sunres', name:'太陽の共鳴', desc:'太陽の光と水晶が共鳴し、すべての生産が +15% / Lv される。', base:200000, growth:3.0, max:25, max2:40, max3:70, max4:100, late:true,
      icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#c9862c" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.4" fill="#f6cf6b" stroke="none"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>' }
  ];
  /* One-time blessings: 83 kinds. Effects stack freely — several may
     boost the same channel, and every purchased one multiplies in.
     The first 18 climb to 100,000,000 (the first-ascension wall); the
     12 beyond it are priced by formula, not by a flat tenfold step:
     the m-th one past the wall (m = 1..12) costs 10^(8 + m(m+1)/2),
     i.e. 1e9, 1e11, 1e14, 1e18, 1e23, 1e29, 1e36, 1e44, 1e53, 1e63,
     1e74, 1e86. The jump itself grows every step (x100, x1000,
     x10000, ...), so the band is chased across many prestige loops,
     not broken through in one strong run. The literals below are that
     formula evaluated; the tree discount line cuts the paid price. */
  var ONCE = [
    { id:'dewdrop',   name:'朝露の杯',       cost:300,       mult:{click:2},         desc:'夜明けの露を集めた杯。この周回、指先の実りが増す。' },
    { id:'goldwater', name:'金のじょうろ',   cost:800,       mult:{click:2},         desc:'黄金のじょうろで水やりを。この周回、タップの実りが増す。' },
    { id:'honey',     name:'蜂蜜の壺',       cost:1500,      mult:{auto:2},          desc:'森の蜂たちが運ぶ甘い蜜。この周回、精霊たちの働きが増す。' },
    { id:'moon',      name:'月光の加護',     cost:3000,      mult:{auto:2},          desc:'月の光が森を見守る。この周回、精霊の自動生産が増す。' },
    { id:'tapdew',    name:'共鳴の雫',       cost:2500,      tapPct:0.01,            desc:'指先と水晶が共鳴する雫。この周回、タップで「毎秒の自動生産」の 1% も合わせて得られるようになる（タップ連動）。フラワーフィーバーは、この連動分も含めたタップ全体にかかる。' },
    { id:'rainbow',   name:'虹の種',         cost:6000,      mult:{all:2},           desc:'虹の根元に埋まっていた種。この周回、すべての生産が増す。' },
    { id:'stardust',  name:'星屑の肥料',     cost:12000,     mult:{flower:3},        desc:'砕けた星をまいた土壌。この周回、花のごほうびが増す。' },
    { id:'comet',     name:'彗星の尾羽',     cost:25000,     mult:{click:3},         desc:'彗星の尾から抜けた一枚。この周回、タップの実りが大きく増す。' },
    { id:'festival',  name:'蜂蜜酒の祝祭',   cost:50000,     mult:{all:2},           desc:'森じゅうが酔いしれる祝祭の夜。この周回、すべての生産が増す。' },
    { id:'aurora',    name:'極光のヴェール', cost:90000,     mult:{auto:3},          desc:'空を覆う光の帳。この周回、精霊の自動生産が大きく増す。' },
    { id:'sunfruit',  name:'太陽の果実',     cost:150000,    mult:{flower:3},        desc:'太陽を映して実る果実。この周回、花のごほうびが増す。' },
    { id:'tapring',   name:'連動の指輪',     cost:180000,    tapPct:0.01,            desc:'指先と森の生産を結ぶ指輪。この周回、タップ連動がさらに +1% 増える（毎秒の自動生産の +1% をタップでも得る）。' },
    { id:'heart',     name:'水晶の心',       cost:200000,    mult:{click:2, auto:2}, desc:'水晶玉の奥で脈打つ心。この周回、タップと自動生産が増す。' },
    { id:'deepseed',  name:'深海の種',       cost:400000,    mult:{all:2},           desc:'深い水底で眠っていた種。この周回、すべての生産が増す。' },
    { id:'oldtree',   name:'古木の祝福',     cost:1000000,   mult:{all:3},           desc:'千年生きた古木の加護。この周回、すべての生産が大きく増す。' },
    { id:'worldseed', name:'世界樹の種子',   cost:2500000,   mult:{click:5},         desc:'世界樹が落とした種子。この周回、タップの実りが跳ね上がる。' },
    { id:'starcore',  name:'星核の欠片',     cost:5000000,   mult:{auto:5},          desc:'星の核の欠片。この周回、精霊の自動生産が跳ね上がる。' },
    { id:'tapstar',   name:'星屑の連動',     cost:8000000,   tapPct:0.02,            desc:'星屑の瞬きと指先が同期する。この周回、タップ連動がさらに +2% 増える。' },
    { id:'expsprout', name:'指数の芽吹き',   cost:6000000,   exp:0.002,              desc:'小さな芽が、数の形そのものを変える。この周回、生産の指数に +0.002（生産量が 生産量^(1＋指数) で計算される）。' },
    { id:'eternalbloom', name:'永遠に咲く花', cost:12000000, mult:{flower:5},        desc:'決して散らない一輪。この周回、花のごほうびが跳ね上がる。' },
    { id:'museheart', name:'ミューズの心臓', cost:30000000,  mult:{all:3},           desc:'ミューの核の花と響き合う心臓。この周回、すべての生産が大きく増す。' },
    { id:'origin',    name:'森の起源',       cost:100000000, mult:{all:5},           desc:'森のはじまりそのもの。この周回、すべての生産が跳ね上がる。初回自然転輪（1億）と並ぶ、最初の森の到達点。' },
    /* 第二幕：1億の壁の先。ここからは価格が指数単位で跳ね上がる。
       1億で一度森を還し、核とツリーと実績で土台を固めてから周回で挑む帯。 */
    { id:'abyssdrop', name:'深淵の雫',       cost:1e9,    mult:{all:3},           desc:'1億の先、深淵から汲んだ一滴。この周回、すべての生産が大きく増す。' },
    { id:'mooncore',  name:'月核の実',       cost:1e11,   mult:{click:8},         desc:'月の核に実った果実。この周回、タップの実りが跳ね上がる。' },
    { id:'expmoon',   name:'指数の月光',     cost:1e11,   exp:0.003,              desc:'月光が指数の坂を照らす。この周回、生産の指数に +0.003（生産量が 生産量^(1＋指数) で計算される）。' },
    { id:'sunabyss',  name:'太陽の深種',     cost:1e14,  mult:{auto:8},          desc:'太陽の熱を閉じ込めた種。この周回、精霊の自動生産が跳ね上がる。' },
    { id:'galaxybloom', name:'銀河の花冠',   cost:1e18, mult:{all:4},           desc:'銀河を編んだ花冠。この周回、すべての生産が大きく増す。' },
    { id:'bees',      name:'ミツバチの恵み', costLog:20, bee:true,               desc:'花の香りに誘われて、ミツバチが森へ集まってくる。この周回、蜂の園が使えるようになる（蜂を仕事に割り振って、受粉した花と蜂蜜で森を育てる仕組み）。' },
    /* 土壌の解放（e50の帯）：上限突破・弐と並んで e50→e100 を支える相方。
       土は時間でしか育たないタイムウォールの層。常駐化はツリーの時の枝。 */
    { id:'soilbed',   name:'豊かな土の恵み', costLog:50, soil:true,              desc:'森の足もとの土が、静かに深くなり始める。この周回、土壌が育つようになる（土は時間の経過そのもので育ち、育った土は全生産と果実園の実りを底上げする）。根の力の時の枝の先を取れば、土壌は常駐化する。' },
    /* 花の供給倍率（e50〜e200の帯）：開花のたびに未受粉プールへ入る量への
       倍率。既存の flower 倍率（開花時のしずく報酬）とは別物で、生涯受粉の
       開花倍率 bloomMult と同じ適用点に乗算で重なる。 */
    { id:'bloomspring', name:'花の泉',       costLog:50, bloom:3,                desc:'森の奥で絶えず湧き続ける、花の泉。この周回、開花のたびに未受粉の花が増える量が増す。' },
    { id:'voidflower', name:'虚空に咲く花',  cost:1e23, mult:{flower:10},       desc:'何もない場所に咲く一輪。この周回、花のごほうびが跳ね上がる。' },
    { id:'timetree',  name:'時樹の年輪',     cost:1e29, mult:{all:5},           desc:'万年の時を刻んだ年輪。この周回、すべての生産が跳ね上がる。' },
    { id:'expring',   name:'指数の年輪',     cost:1e29, exp:0.004,              desc:'年輪の円が、指数の形に閉じる。この周回、生産の指数に +0.004（生産量が 生産量^(1＋指数) で計算される）。' },
    { id:'starforest', name:'星森の盟約',    cost:1e36, mult:{click:10, auto:10}, desc:'星と森が結んだ古い盟約。この周回、タップと自動生産が跳ね上がる。' },
    { id:'originring', name:'起源の環',      cost:1e44, mult:{all:5},          desc:'森の起源を輪にしたもの。この周回、すべての生産が跳ね上がる。' },
    { id:'cosmosheart', name:'宇宙樹の心臓', cost:1e53, mult:{all:8},          desc:'宇宙樹と響き合う心臓。この周回、すべての生産が大きく跳ね上がる。' },
    { id:'eternityseed2', name:'永劫の種子', cost:1e63, mult:{click:15, auto:15, flower:15}, desc:'永劫を眠る種子。この周回、あらゆる実りが跳ね上がる。' },
    { id:'worldheart', name:'世界そのものの心', cost:1e74, mult:{all:10},        desc:'世界そのものの鼓動。この周回、すべての生産が大きく跳ね上がる。' },
    { id:'mugencrown', name:'無量の花冠',   cost:1e86, mult:{all:15},        desc:'数え切れない花で編んだ冠。この周回、すべての生産が極まって跳ね上がる。' },
    /* 第三幕：壁の先の式の続き（m=13〜24）。価格は 10^(8 + m(m+1)/2) の
       対数で保持する（costLog）。m=24 は旧き天井そのもの 10^308。
       かつて m=25（10^333）を「天井の先」として置いていたが、カンスト
       （CAP_BN ≒ 1.8e308）を超える価格は残さない方針で、天井の先の種子は
       旧き天井の恵みと並ぶ 10^308 へ詰めた（はしごの終端はカンストまで）。 */
    { id:'abysscrown', name:'深淵の王冠',   costLog:99,  mult:{all:6},           desc:'深淵を戴く王冠。この周回、すべての生産が大きく増す。' },
    { id:'fruitgarden', name:'果実園の恵み', costLog:100, fruit:true,             desc:'森の奥に、果実の実る園が開く。この周回、果実と種の仕組みが使えるようになる（収穫は15分ごと、種は植えると長く生産を押し上げる）。根の力の果実園の枝を取れば、園は常駐化する。' },
    { id:'bloomtorrent', name:'花の奔流',    costLog:100, bloom:3,                desc:'花の香りを運ぶ、勢いづいた流れ。この周回、開花のたびに未受粉の花が増える量がさらに増す。' },
    /* 土壌上限上昇（e100〜e250の帯）：土の深さの上限をツリー側の上限へ
       加算する。上限が上がれば、深さが上限未満の間は既存の成長タイマー
       （5分/段）が自然に再開する。恵み自体は周回リセットされる。 */
    { id:'soilblack', name:'黒土の恵み',     costLog:100, soilUp:5,               desc:'幾重にも積もった、黒く肥えた土の恵み。この周回、土壌の深さの上限が増える——上限が上がれば、土はまた時間で深くなり始める。' },
    { id:'starheart2', name:'星屑の心臓',   costLog:113, mult:{click:20},        desc:'星屑で編まれた心臓。この周回、タップの実りが大きく跳ね上がる。' },
    { id:'expdrop',    name:'指数の雫',     costLog:113, exp:0.006,              desc:'雫の落下が指数の坂を滑る。この周回、生産の指数に +0.006。' },
    { id:'moonriver',  name:'月光の大河',   costLog:128, mult:{auto:20},         desc:'月光が大河になって森を潤す。この周回、精霊の自動生産が大きく跳ね上がる。' },
    { id:'sunwomb',    name:'太陽の胎内',   costLog:144, mult:{all:8},           desc:'太陽の胎内で育つ森。この周回、すべての生産が大きく増す。' },
    { id:'tapvoid',    name:'虚空の連動',   costLog:144, tapPct:0.03,            desc:'虚空を挟んで指先と森が同期する。この周回、タップ連動がさらに +3% 増える。' },
    /* 鳥たちの解放（e150の帯）：果実園（植物）の次に来る動物の層で、
       e150→e200 を運ぶ主役。常駐化はツリーの果実園の枝の先。 */
    { id:'birdflock', name:'鳥たちの恵み',  costLog:150, bird:true,              desc:'果実の実りに誘われて、鳥たちが森へ集まってくる。この周回、鳥たちが使えるようになる（鳥が果実園の種を遠くへ運んで遠方の株を植え、さえずりの蓄積が森を押し上げる仕組み）。根の力の果実園の枝の先を取れば、鳥たちは常駐化する。' },
    { id:'bloomfalls', name:'花の瀑布',     costLog:150, bloom:4,                desc:'花びらが滝になって降り注ぐ瀑布。この周回、開花のたびに未受粉の花が増える量が大きく増す。' },
    { id:'soildeep',  name:'深土の恵み',     costLog:150, soilUp:5,               desc:'誰の根も届かなかった深い土の恵み。この周回、土壌の深さの上限がさらに増える。' },
    /* 鳥フェーズの恵み（鳥帯）：群れを呼ぶ声は仕事を任せられる
       鳥を +1 羽（2つで +2 羽、実績の +3 羽と合わせて実質上限
       7 羽）。速翼／豊穣は増殖の強化の第2段で、実績の第1段と
       重なって効く。価格位置は鳥帯の価格式の並びに置く：
       群れⅠ e170帯、速翼 e186、豊穣 e193、群れⅡ e210帯。 */
    { id:'flockcall', name:'群れを呼ぶ声',   costLog:170, flock:1,                desc:'遠くの空へ届く、群れを呼ぶ声。この周回、仕事（増殖／特化型の作成）を任せられる鳥が +1 羽増える。' },
    { id:'breedswift', name:'速翼の恵み',    costLog:186, breedFast:true,         desc:'鳥たちの翼に速さの加護。この周回、増殖の刻みが 3分に1回 まで短くなる（実績の第1段と重なる・品種連動や特化パッシブの短縮とは別枠）。' },
    { id:'breedplenty', name:'豊穣の翼',     costLog:193, breedYield:true,        desc:'豊穣を運ぶ翼の加護。この周回、増殖で実る種が 1回に 3個 になる（実績の第1段と重なる）。' },
    { id:'flockcall2', name:'群れを呼ぶ声・弐', costLog:210, flock:1,             desc:'さらに遠く、高い空へ届く群れの呼び声。この周回、仕事を任せられる鳥がさらに +1 羽増える。' },
    { id:'voidgarden', name:'虚空の庭園',   costLog:161, mult:{flower:25},       desc:'虚空に浮かぶ庭園。この周回、花のごほうびが大きく跳ね上がる。' },
    { id:'genesisseed', name:'創世の種子',  costLog:179, mult:{all:10},          desc:'世界を創る種子。この周回、すべての生産が跳ね上がる。' },
    { id:'explimit',   name:'指数の果て',   costLog:198, exp:0.008,              desc:'指数の坂の果てに立つ標。この周回、生産の指数に +0.008。' },
    /* 蔦の解放（e200の帯）：ミューの力の根源である蔦そのものの層。
       蔦が自ら伸びて巡り、伸びた分が本数になってクエストへ
       割り振られる植物系の本命で、e200→e250（臨界）を運ぶ。
       常駐化はツリーの冠の枝の先。 */
    { id:'vineroot',  name:'根源の蔦の恵み', costLog:200, vine:true,              desc:'ミューの力の根源——蔦そのものが、森全体に巡り始める。この周回、巡る蔦が使えるようになる（蔦は時間とともに伸び、クエストを果たしても伸びる。伸びた長さが本数になり、進行中のクエストへ重みで配ると、受け取った本数だけ仕事が速く進む）。根の力の冠の枝の先を取れば、蔦は常駐化する。' },
    { id:'bloomsource', name:'花の源泉',    costLog:200, bloom:5,                desc:'森のすべての花が湧き出る源泉そのもの。この周回、開花のたびに未受粉の花が増える量が跳ね上がる。' },
    { id:'soilabyss', name:'地底の恵み',     costLog:200, soilUp:10,              desc:'地の底で静かに眠っていた土の恵み。この周回、土壌の深さの上限が大きく増える。' },
    { id:'twinworld',  name:'双子世界の盟約', costLog:218, mult:{all:12},        desc:'隣り合う世界と結んだ盟約。この周回、すべての生産が大きく跳ね上がる。' },
    { id:'starcrown2', name:'星冠の戴冠',   costLog:239, mult:{click:30, auto:30}, desc:'星の冠を戴く儀式。この周回、タップと自動生産が大きく跳ね上がる。' },
    { id:'soilcore',   name:'根源の土',     costLog:250, soilUp:10,              desc:'森の根が最後に辿り着く、大地の根源の土。この周回、土壌の深さの上限が大きく増える。' },
    /* 原初の恵み（β先行・原初の発見トリガー）：e250 の恵み。設計どおり
       割引は一切効かず（noDiscount）、効果は伏せられたまま（fxText は
       「？？？」を返す）。購入には根の力（大樹ツリー全85ノード）の
       コンプが必須で、未コンプのまま手を伸ばすと専用トーストで
       弾かれる（buyOnce のゲート）。一度受けると stats.primalBought
       で恒常保持され、二度と並ばない。受けた瞬間に原初の発見が
       始まる（βでは BetaCheat の異変タイマーへ __betaPrimalStart
       経由で接続する）。恵みの一括購入の対象外。表示条件：
       蔦のメインクエスト15『輪が閉じる』が完了するまで姿を
       現さない（primalQuestLocked が存在自体を伏せる）。 */
    { id:'primalgift', name:'原初の恵み',   costLog:250, primal:true, noDiscount:true, desc:'森の最も奥で、静かに脈打っている何か。手を伸ばすことは、できる。' },
    { id:'deepcrown',  name:'深淵の花冠',   costLog:261, mult:{all:15},          desc:'深淵の花で編んだ冠。この周回、すべての生産が極まって跳ね上がる。' },
    { id:'expstar',    name:'指数の星屑',   costLog:261, exp:0.010,              desc:'星屑のひと粒ひと粒が、指数の坂に積もる。この周回、生産の指数に +0.010。' },
    { id:'voidbloom2', name:'無の開花',     costLog:284, mult:{flower:40},       desc:'無から咲く花。この周回、花のごほうびが極まって跳ね上がる。' },
    { id:'tapbeyond',  name:'天井の先の連動', costLog:284, tapPct:0.03,          desc:'天井の先で、指先と森の鼓動が重なる。この周回、タップ連動がさらに +3% 増える。' },
    { id:'oldceiling', name:'旧き天井の恵み', costLog:308, mult:{all:20},        desc:'かつて森を呑んだ天井そのものの加護。この周回、すべての生産が極まって跳ね上がる。' },
    { id:'beyondseed', name:'天井の先の種子', costLog:308, mult:{all:25},        desc:'天井に届いた森で実る種子。この周回、すべての生産が極まって跳ね上がる。' },
    /* 第四幕：カンスト手前まで詰めた終幕。かつては式の続きで
       359 → 749 まで伸ばしていたが、カンスト（CAP_BN ≒ 1.8e308、
       対数で約308.25）を大きく超える価格は誰にも届かないため、
       既存のはしごの上限（10^284 の段）からカンストまでの範囲に
       詰め直した：10^292 から 10^304 まで、対数で +1（×10）ずつの
       密な段が続き、その先は旧き天井の恵み／天井の先の種子
       （ともに 10^308、カンスト未満）がはしごの終端になる。
       効果は既存の系統の延長のまま：全生産 ×30→×100、
       指数 +0.012→+0.016、タップ連動 +3%→+4%。
       伏せ条件は既存の恵みと同じパターンルール（名・説明に「天井」を
       含むものだけが初回天井到達まで伏せられる）に従う。 */
    { id:'eoncrown',   name:'久遠の花冠',   costLog:292, mult:{all:30},          desc:'久遠の時を咲き続けた花で編んだ冠。この周回、すべての生産が大きく跳ね上がる。' },
    { id:'seaseed',    name:'星海の種子',   costLog:293, mult:{click:40},        desc:'星の海に漂っていた種子。この周回、タップの実りが大きく跳ね上がる。' },
    { id:'expsea',     name:'指数の星海',   costLog:293, exp:0.012,              desc:'星海の広がりそのものが、指数の形をしている。この周回、生産の指数に +0.012。' },
    { id:'seariver',   name:'星海の大河',   costLog:294, mult:{auto:40},         desc:'星海が大河になって森を潤す。この周回、精霊の自動生産が大きく跳ね上がる。' },
    { id:'allheart',   name:'万象の心臓',   costLog:295, mult:{all:35},          desc:'万象の鼓動を束ねた心臓。この周回、すべての生産が大きく跳ね上がる。' },
    { id:'farlink',    name:'果ての連動',   costLog:296, tapPct:0.03,            desc:'世界の果てを挟んで、指先と森が同期する。この周回、タップ連動がさらに +3% 増える。' },
    { id:'farbloom',   name:'彼方の開花',   costLog:296, mult:{flower:50},       desc:'彼方の空に咲く花。この周回、花のごほうびが極まって跳ね上がる。' },
    { id:'infseed',    name:'無窮の種子',   costLog:297, mult:{all:40},          desc:'窮まりのない広がりを宿した種子。この周回、すべての生産が極まって跳ね上がる。' },
    { id:'staremperor', name:'星帝の戴冠',  costLog:298, mult:{click:50, auto:50}, desc:'星々の帝を戴く儀式。この周回、タップと自動生産が極まって跳ね上がる。' },
    { id:'primcrown',  name:'原初の花冠',   costLog:299, mult:{all:45},          desc:'原初の力で編まれた花冠。この周回、すべての生産が極まって跳ね上がる。' },
    { id:'expfar',     name:'指数の彼方',   costLog:299, exp:0.014,              desc:'指数の坂の彼方に立つ標。この周回、生産の指数に +0.014。' },
    { id:'abyssbloom2', name:'深淵の開花',  costLog:300, mult:{flower:60},       desc:'深淵の底で開く花。この周回、花のごほうびが極まって跳ね上がる。' },
    { id:'eonheart',   name:'久遠の心臓',   costLog:301, mult:{all:50},          desc:'久遠の時を刻み続ける心臓。この周回、すべての生産が極まって跳ね上がる。' },
    { id:'inflink',    name:'無窮の連動',   costLog:302, tapPct:0.04,            desc:'無窮の広がりの向こうで、指先と森の鼓動が重なる。この周回、タップ連動がさらに +4% 増える。' },
    { id:'expinf',     name:'指数の無窮',   costLog:302, exp:0.016,              desc:'指数の坂が、無窮の彼方まで続いていく。この周回、生産の指数に +0.016。' },
    { id:'genesistree', name:'創世の大樹',  costLog:303, mult:{all:60},          desc:'創世の記憶を宿す大樹の加護。この周回、すべての生産が極まって跳ね上がる。' },
    { id:'infiniteseed', name:'無限の種子', costLog:304, mult:{all:100},         desc:'森の歩みの果てに実る、無限を宿した種子。この周回、すべての生産が極まって大きく跳ね上がる。' }
  ];
  function fxText(def){
    var f = def.mult || {};
    var parts = [];
    if(def.primal) parts.push('？？？');
    if(def.exp) parts.push('生産指数 +' + def.exp.toFixed(3));
    if(def.tapPct) parts.push('タップ連動 +' + Math.round(def.tapPct * 100) + '%（毎秒の自動生産の割合をタップでも得る）');
    if(def.fruit) parts.push('果実園の解放（この周回）');
    if(def.bee) parts.push('蜂の園の解放（この周回）');
    if(def.soil) parts.push('土壌の解放（この周回）');
    if(def.bird) parts.push('鳥たちの解放（この周回）');
    if(def.vine) parts.push('巡る蔦の解放（この周回）');
    if(def.bloom) parts.push('未受粉の花が増える量 ×' + def.bloom);
    if(def.soilUp) parts.push('土壌の上限 +' + def.soilUp + '段');
    if(def.flock) parts.push('仕事を任せられる鳥 +' + def.flock + ' 羽');
    if(def.breedFast) parts.push('増殖の間隔が 3分 に短縮（第2段）');
    if(def.breedYield) parts.push('増殖の実りが 3個 に増加（第2段）');
    if(f.all) parts.push('全生産 ×' + f.all);
    if(f.click) parts.push('タップ ×' + f.click);
    if(f.auto) parts.push('自動生産 ×' + f.auto);
    if(f.flower) parts.push('花ボーナス ×' + f.flower);
    return parts.join('・');
  }
  /* Milestone blessings — Cookie-Clicker style one-time upgrades tied
     to a regular upgrade's level. When an upgrade reaches a landmark
     level, its dedicated blessing reveals itself in the shop; buying it
     multiplies THAT upgrade's own output by 2, and milestones stack
     multiplicatively, so per-level growth gets periodic jumps instead
     of staying a flat fixed value. Landmarks respect each upgrade's
     level cap (bloom 10, crystal/roots 25, power/spirit uncapped;
     the capped five gain further landmarks as cap breaks raise
     their caps — bloom 25/50/100 and crystal/roots/mycelium/sunres
     50/100 at the third break, 73 milestones in total).
     Per-run like the other one-time blessings: ascension returns them,
     purchased ones leave the shop and are listed in the stats tab.
     Price = the upgrade's raw (undiscounted) cost at the landmark
     level x10, then the blessing discount line applies on top. */
  var MS_TABLE = [
    { upg:'power',   steps:[[10,'絡み合う蔦'],[25,'天へ伸びる腕'],[50,'森を抱く蔓'],[100,'世界を巻く蔦'],[200,'天空に届く指'],[300,'星を絡める蔦'],[400,'月を抱く蔓'],[500,'天穹を這う蔦'],[600,'銀河を巻く蔓'],[700,'久遠に伸びる腕'],[800,'森羅を抱く蔦'],[900,'万象を巻く蔓'],[1000,'天の果てに届く指']] },
    { upg:'spirit',  steps:[[10,'精霊の小径'],[25,'精霊の集い'],[50,'精霊の円座'],[100,'精霊の王宮'],[200,'精霊の天蓋'],[300,'精霊の星宮'],[400,'精霊の大宮殿'],[500,'精霊の天楼'],[600,'精霊の銀河宮'],[700,'精霊の久遠殿'],[800,'精霊の森羅宮'],[900,'精霊の万象座'],[1000,'精霊の天上宮']] },
    { upg:'bloom',   steps:[[5,'花びらの重なり'],[10,'満開の極み'],[25,'花冠の連なり'],[50,'万花の天蓋'],[100,'大輪の極光']] },
    { upg:'crystal', steps:[[10,'水晶の倍音'],[25,'共鳴の極点'],[50,'水晶の共鳴環'],[100,'共鳴の天頂']] },
    { upg:'roots',   steps:[[10,'深根の結束'],[25,'大地の神経網'],[50,'深根の大樹網'],[100,'大地の根源網']] },
    { upg:'dewpot',  steps:[[10,'露の集積'],[25,'雫の貯水池'],[50,'露の大河'],[100,'夜露の海'],[200,'雫の星海'],[300,'露の銀河'],[400,'雫の天河'],[500,'露の星雲海'],[600,'雫の久遠河'],[700,'露の森羅海'],[800,'雫の万象河'],[900,'露の天淵'],[1000,'雫の宇宙海']] },
    { upg:'starspirit', steps:[[10,'星屑の輪'],[25,'星屑の集い'],[50,'星屑の円座'],[100,'星屑の王宮'],[200,'星屑の天蓋'],[300,'星屑の星宮'],[400,'星屑の大宮殿'],[500,'星屑の天楼'],[600,'星屑の銀河宮'],[700,'星屑の久遠殿'],[800,'星屑の森羅宮'],[900,'星屑の万象座'],[1000,'星屑の天上宮']] },
    { upg:'mycelium', steps:[[10,'菌糸の結束'],[25,'森底の神経網'],[50,'菌糸の大回路'],[100,'森底の根源網']] },
    { upg:'sunres',  steps:[[10,'太陽の倍音'],[25,'日輪の極点'],[50,'太陽の共鳴環'],[100,'日輪の天頂']] }
  ];
  var UPG_BY_ID = {};
  UPGRADES.forEach(function(d){ UPG_BY_ID[d.id] = d; });
  var MILESTONES = [];
  MS_TABLE.forEach(function(t){
    t.steps.forEach(function(s){
      MILESTONES.push({ id:'ms_' + t.upg + '_' + s[0], upg:t.upg, need:s[0], mult:2, name:s[1] });
    });
  });
  function msDesc(def){
    var u = UPG_BY_ID[def.upg];
    return named('「' + u.name + '」が Lv.' + def.need + ' に達した証の恵み。この周回、' + u.name + 'の生産が ' + def.mult + ' 倍になる。');
  }
  /* Tree costs are spread wide on purpose: the whole tree totals 5,613
     cores across 85 nodes (the 兆し event branch and the 土壌／鳥たち／
     巡る蔦 layer branches included), while a
     first ascension at the 100,000,000 wall yields only ~6 cores from
     dew (plus a few from flowers). One ascension buys the entrance and
     maybe one shallow node; the outer ends of each branch demand many
     loops (or a few very deep runs), so the tree opens up gradually
     across prestige runs. The map is radial: the root sits at the
     centre and branches radiate outward — N all-production, NE tap,
     E auto, SE flowers (with the fruit-garden branch), S offline,
     SW upgrade discount, W blessing discount, NW run-start support,
     and SSW the 兆し (random-event) branch. Rows below are tiers
     by distance from the root, not visual rows. */
  var TREE_ROWS = [
    [ { id:'root', name:'大樹の根源', cost:1, req:[], desc:'全生産 +50%。' } ],
    [ { id:'finger', name:'指先の恵み', cost:3, req:['root'], desc:'タップ ×2。' },
      { id:'spiritbond', name:'精霊の絆', cost:3, req:['root'], desc:'自動生産 ×2。' },
      { id:'herald', name:'先駆けの精霊', cost:2, req:['root'], desc:'周回開始時、森の精霊 Lv.1。さらに先駆けの加護：精霊の生産とつるのタップに常時 +0.3桁の底上げ。' },
      { id:'eternal', name:'永遠の花', cost:5, req:['root'], desc:'花ボーナス ×3。' },
      { id:'sleep', name:'眠りの森', cost:8, req:['root'], desc:'オフライン効率 50%→75%。' },
      { id:'bargain1', name:'交易の根', cost:12, req:['root'], desc:'通常強化の価格 ×0.5。' },
      { id:'gift1', name:'恵みの交易', cost:12, req:['root'], desc:'恵みの価格 ×0.5。' } ],
    [ { id:'finger2', name:'絡みつく指先', cost:15, req:['finger'], desc:'タップ ×3。' },
      { id:'spirit2', name:'精霊の都', cost:15, req:['spiritbond'], desc:'自動生産 ×3。' },
      { id:'herald2', name:'双子の先駆け', cost:18, req:['herald'], desc:'周回開始時、森の精霊 Lv.3。先駆けの加護が強まる：精霊の生産とつるのタップに常時 +0.7桁（累計）の底上げ。' },
      { id:'eternal2', name:'永遠の花園', cost:25, req:['eternal'], desc:'花ボーナス ×3。' },
      { id:'timewalk', name:'時渡りの蔦', cost:15, req:['sleep'], desc:'オフライン効率 100%・上限 24時間。' },
      { id:'heartwood', name:'古木の心核', cost:25, req:['finger','eternal'], desc:'全生産 ×3。' },
      { id:'bargain2', name:'黄金の交易網', cost:60, req:['bargain1','heartwood'], desc:'通常強化の価格 ×0.2（合計 ×0.1）。' },
      { id:'gift2', name:'祝福の市場', cost:60, req:['gift1','heartwood'], desc:'恵みの価格 ×0.2（合計 ×0.1）。' } ],
    [ { id:'finger3', name:'千手の蔦', cost:70, req:['finger2'], desc:'タップ ×5。' },
      { id:'spirit3', name:'精霊の天穹', cost:70, req:['spirit2'], desc:'自動生産 ×5。' },
      { id:'herald3', name:'大目覚めの森', cost:50, req:['herald2'], desc:'周回開始時、精霊 Lv.5＋つる Lv.3。先駆けの加護：精霊の生産とつるのタップに常時 +1.1桁（累計）の底上げ。' },
      { id:'eternal3', name:'不滅の花輪', cost:80, req:['eternal2'], desc:'花ボーナス ×5。' },
      { id:'timewalk2', name:'永劫の時渡り', cost:40, req:['timewalk'], desc:'オフライン上限 72時間。' },
      { id:'bargain3', name:'深淵の交易路', cost:120, req:['bargain2'], desc:'通常強化の価格 ×0.2（合計 ×0.02）。' },
      { id:'gift3', name:'星屑の市場', cost:120, req:['gift2'], desc:'恵みの価格 ×0.2（合計 ×0.02）。' },
      { id:'crown', name:'世界樹の冠', cost:120, req:['heartwood'], desc:'全生産 ×5。' },
      { id:'exp1', name:'指数の芽', cost:40, req:['heartwood'], desc:'生産指数 +0.003。' } ],
    [ { id:'canopy', name:'宇宙樹の天蓋', cost:180, req:['crown'], desc:'全生産 ×5。' },
      { id:'exp2', name:'指数の幹', cost:90, req:['exp1'], desc:'生産指数 +0.004（合計 +0.007）。' },
      { id:'exp3', name:'指数の天', cost:200, req:['exp2'], desc:'生産指数 +0.005（合計 +0.012）。' } ],
  [ { id:'canopy2', name:'世界樹の頂', cost:300, req:['canopy'], desc:'全生産 ×5。' },
      { id:'exp4', name:'指数の果て', cost:250, req:['exp3'], desc:'生産指数 +0.008（合計 +0.020）。' },
      { id:'exp5', name:'指数の律', cost:350, req:['exp4'], desc:'生産指数 +0.011（合計 +0.031）。' },
      { id:'exp6', name:'指数の芯', cost:550, req:['exp5'], desc:'生産指数 +0.016（合計 +0.047）。' },
      { id:'finger4', name:'神の指先', cost:200, req:['finger3'], desc:'タップ ×5。' },
      { id:'spirit4', name:'精霊の楽郷', cost:200, req:['spirit3'], desc:'自動生産 ×5。' },
      { id:'eternal4', name:'永遠の花冠', cost:220, req:['eternal3'], desc:'花ボーナス ×5。' },
      { id:'herald4', name:'暁の大目覚め', cost:120, req:['herald3'], desc:'周回開始時、精霊 Lv.8＋つる Lv.5。先駆けの加護：精霊の生産とつるのタップに常時 +1.6桁（累計）の底上げ。' } ],
  [ { id:'fr_garden', name:'果実園', cost:15, req:['eternal'], revealBand:true, desc:'果実園が常駐化する。' },
      { id:'fr_plot1', name:'区画の拡張Ⅰ', cost:8, req:['fr_garden'], revealBand:true, desc:'果実園の区画 +1。区画は基本3・到達実績（e125／e175／e225）で +3・この枝で +2、最大8まで広がる。' },
      { id:'fr_plot2', name:'区画の拡張Ⅱ', cost:15, req:['fr_plot1'], revealBand:true, desc:'果実園の区画 +1。区画は基本3・到達実績（e125／e175／e225）で +3・この枝で +2、最大8まで広がる。' },
      { id:'fr_boost1', name:'実りの加護', cost:15, req:['fr_garden'], revealBand:true, desc:'株ブースト ×1.2 → ×1.35。' },
      { id:'fr_boost2', name:'豊穣の加護', cost:40, req:['fr_boost1'], revealBand:true, desc:'株ブースト ×1.5。' },
      { id:'fr_cycle1', name:'早熟の園', cost:12, req:['fr_garden'], revealBand:true, desc:'収穫タイマー ×0.7（約10.5分ごと）。' },
      { id:'fr_long1', name:'久遠の株', cost:20, req:['fr_cycle1'], revealBand:true, desc:'株の生産フェーズの長さ 2 倍（1時間 → 2時間。成熟の時間は含まない）。' },
      { id:'fr_yield1', name:'結実の恵み', cost:30, req:['fr_cycle1'], revealBand:true, desc:'収穫・返却で得る種 ×2、基本種の在庫は自然転輪でも残る。' },
      { id:'fr_exp1', name:'指数の果実', cost:35, req:['fr_garden'], revealBand:true, desc:'生産指数 +0.003。' },
      { id:'fr_exp2', name:'指数の種子園', cost:90, req:['fr_exp1'], revealBand:true, desc:'生産指数 +0.004（合計 +0.007）。' } ],
  [ { id:'link1', name:'連動の芽', cost:5, req:['finger'], desc:'タップで毎秒生産の 1% も得る。' },
      { id:'link2', name:'連動の蔓', cost:25, req:['link1'], desc:'タップ連動 +1%（合計 2%）。' },
      { id:'link3', name:'連動の環', cost:90, req:['link2'], desc:'タップ連動 +2%（合計 4%）。' },
      { id:'link4', name:'連動の極み', cost:250, req:['link3'], desc:'タップ連動 +3%（合計 7%）。' } ]
  ];
  var TREE = {};
  TREE_ROWS.forEach(function(r){ r.forEach(function(n){ TREE[n.id] = n; }); });

  /* ---- Event nodes: NOT a separate tree. These nodes live inside
     the main ascension tree as the 「兆し」 branch sprouting from the
     root (see the merge into TREE_ROWS below), the same treatment as
     the fruit-garden branch. Priced like the main tree's second tier
     so the branch opens early. Three sub-branches grow out of one
     root: 倍率 (effect strength), 効果時間 (duration), 出現確率
     (spawn frequency). The fever ladder lives on the power branch:
     フラワーフィーバー starts at x77 and climbs 200 -> 450 -> 777. */
  var EVTREE = [
    { id:'ev_root', name:'兆しの種', cost:3, req:[], desc:'イベント間隔 ×0.9。' },
    { id:'ev_pow1', name:'実りの兆し', cost:5, req:['ev_root'], branch:'倍率', desc:'イベント効果 +50%。' },
    { id:'ev_pow2', name:'豊穣の兆し', cost:12, req:['ev_pow1'], branch:'倍率', desc:'イベント効果 +100%。' },
    { id:'ev_pow3', name:'天恵の兆し', cost:30, req:['ev_pow2'], branch:'倍率', desc:'イベント効果 +150%。' },
    { id:'ev_alra', name:'花の誘い', cost:10, req:['ev_pow1'], branch:'倍率', desc:'アルラウネ出現率 2 倍。' },
    { id:'ev_fever1', name:'フィーバーの芽', cost:10, req:['ev_pow1'], branch:'倍率', desc:'フィーバー 77倍 → 200倍。' },
    { id:'ev_fever2', name:'フィーバーの炎', cost:20, req:['ev_fever1'], branch:'倍率', desc:'フィーバー 200倍 → 450倍。' },
    { id:'ev_fever3', name:'フィーバーの極み', cost:40, req:['ev_fever2'], branch:'倍率', desc:'フィーバー 450倍 → 777倍。' },
    { id:'ev_time1', name:'長き兆し', cost:5, req:['ev_root'], branch:'効果時間', desc:'イベント持続 +50%。' },
    { id:'ev_time2', name:'永き兆し', cost:12, req:['ev_time1'], branch:'効果時間', desc:'イベント持続 +100%。' },
    { id:'ev_time3', name:'悠久の兆し', cost:30, req:['ev_time2'], branch:'効果時間', desc:'イベント持続 +200%。' },
    { id:'ev_freq1', name:'兆しの小径', cost:5, req:['ev_root'], branch:'出現確率', desc:'イベント間隔 ×0.8。' },
    { id:'ev_freq2', name:'兆しの回廊', cost:12, req:['ev_freq1'], branch:'出現確率', desc:'イベント間隔 ×0.7。' },
    { id:'ev_freq3', name:'兆しの天蓋', cost:30, req:['ev_freq2'], branch:'出現確率', desc:'イベント間隔 ×0.6。' },
    { id:'ev_luck', name:'幸運の天蓋', cost:50, req:['ev_pow3','ev_time3','ev_freq3'], desc:'イベント効果 +100%・間隔 ×0.8。' }
  ];
  var EVTREE_BY_ID = {};
  EVTREE.forEach(function(n){ EVTREE_BY_ID[n.id] = n; });
  /* Merge the event nodes into the ascension tree itself: they are
     appended to TREE_ROWS (so the radial map, the detail panel, the
     purchase flow and the tree totals all treat them as ordinary
     大樹 nodes) and registered in TREE. Node ids, names, costs,
     effects and requirement chains are exactly the ones above; the
     only structural change is that 兆しの種 gains 大樹の根源 as its
     prerequisite, so the branch visibly hangs off the root like
     every other branch — the fruit-garden branch sprouting from
     永遠の花 is the model. Purchases therefore land in state.tree
     (see evOwned / migrateTree for older saves). */
  var EV_ROW = EVTREE.map(function(n){
    return { id:n.id, name:n.name, cost:n.cost, branch:n.branch,
             req: n.id === 'ev_root' ? ['root'] : n.req.slice(), desc:n.desc };
  });
  TREE_ROWS.push(EV_ROW);
  EV_ROW.forEach(function(n){ TREE[n.id] = n; });

  /* ---- Layer branches: 土壌 / 鳥たち / 巡る蔦. Like the fruit-garden
     branch, these are ordinary 大樹 branches (not separate trees);
     each head node is the layer's 常駐化 (permanent unlock), the
     two-stage counterpart of its one-time blessing. They stay
     hidden until the forest's lifetime production reaches the
     layer's band (revealLog), mirroring the fruit branch's
     revealBand gate at e100. Soil hangs off the time branch
     （時渡りの蔦 — soil grows with time itself), birds off the
     fruit garden (they carry its seeds), vines off the crown
     (the all-production limb — the vine network lifts everything). */
  var LAYER_ROWS = [
    [ { id:'so_home', name:'土壌の常駐', cost:20, req:['timewalk'], revealLog:50, desc:'土壌が常駐化する（恵みによる周回ごとの解放が不要になり、自然転輪を跨いで土が残る）。' },
      { id:'so_deep1', name:'肥沃な大地', cost:25, req:['so_home'], revealLog:50, desc:'土壌の上限 +10段（合計 20段）。' },
      { id:'so_deep2', name:'沃土の深み', cost:40, req:['so_deep1'], revealLog:50, desc:'土壌の上限 +15段（合計 35段）。' },
      { id:'so_deep3', name:'深耕の大地', cost:70, req:['so_deep2'], revealLog:50, desc:'土壌の上限 +3段（合計 38段）。沃土のさらに下へ、根を耕し進める。' },
      { id:'so_deep4', name:'黒沃の深淵', cost:120, req:['so_deep3'], revealLog:50, desc:'土壌の上限 +3段（合計 41段）。黒く肥えた土が、深淵まで続いている。' },
      { id:'so_deep5', name:'大地の核', cost:200, req:['so_deep4'], revealLog:50, desc:'土壌の上限 +4段（合計 45段）。大地の核に届く深さ——土壌の枝の到達点。' },
      { id:'so_fruit', name:'実りを育む土', cost:30, req:['so_home'], revealLog:100, desc:'果実園の収穫で取れる種 ×1.3・株ブースト +0.1。深い土は、実りを育む。' } ],
    [ { id:'bd_home', name:'鳥たちの常駐', cost:40, req:['fr_garden'], revealLog:150, desc:'鳥たちが常駐化する（恵みによる周回ごとの解放が不要になる）。' },
      { id:'bd_carry', name:'遠運びの翼', cost:35, req:['bd_home'], revealLog:150, desc:'遠方の株の上限 4 → 8・種運びの速さ 2 倍。' },
      { id:'bd_song', name:'さえずりの共鳴', cost:45, req:['bd_home'], revealLog:150, desc:'さえずりの蓄積の効きが 1.5 倍になる。' } ],
    [ { id:'vn_home', name:'巡る蔦', cost:60, req:['crown'], revealLog:200, desc:'巡る蔦が常駐化する（恵みによる周回ごとの解放が不要になる）。' },
      { id:'vn_bind', name:'束ねる蔦', cost:50, req:['vn_home'], revealLog:200, desc:'蔓を束ねれば、一度に多くの仕事が進む。クエストの進行速度が 2 倍になる。あわせて、蔦が最大到達点まで戻る復帰加速も 2 倍になる。' },
      { id:'vn_deep', name:'根源の蔦', cost:80, req:['vn_bind'], revealLog:200, desc:'蔦の巡る速さが 2 倍になる。' },
      { id:'vn_exp', name:'指数の蔦', cost:90, req:['vn_home'], revealLog:200, desc:'生産指数 +0.005。' } ]
  ];
  LAYER_ROWS.forEach(function(r){ TREE_ROWS.push(r); r.forEach(function(n){ TREE[n.id] = n; }); });

  /* ---- Orchard multiplier (G) branch: sprouts from the soil
     branch head （土壌の常駐 — the soil limb that already feeds
     the fruit garden through 実りを育む土）. Two prerequisite
     nodes open the branch, then three stages lift G in steps:
     x1.5 -> x2.0 -> x3.0. G multiplies the BONUS part of every
     planted seed's effect (see seedMult / orchardG in the fruit
     section). The stages are reveal-gated to the e150 / e200 /
     e250 bands, pacing G to roughly x1.5 around e150, x2.0
     around e200 and x3.0 around e250 when bought on pace. No
     blessing-side G exists (held back by design). */
  var GROVE_ROWS = [
    [ { id:'g_pre1', name:'果樹園の畝', cost:10, req:['so_home'], revealLog:100, desc:'株の生産フェーズの長さ +25%。土壌の枝から果樹園へ伸びる、果樹園倍率の枝の入口。' },
      { id:'g_pre2', name:'根張りの畝', cost:15, req:['g_pre1'], revealLog:100, desc:'収穫タイマー ×0.85（実りが少し早まる）。果樹園倍率の枝が伸びていく。' },
      { id:'g_mult0', name:'果樹園倍率・小', cost:15, req:['g_pre2'], revealLog:125, desc:'果樹園倍率 ×1.25：植えた種すべての効果（ボーナス部分）が 1.25 倍になる。' },
      { id:'g_mult1', name:'果樹園倍率Ⅰ', cost:20, req:['g_mult0'], revealLog:150, desc:'果樹園倍率 ×1.5：植えた種すべての効果（ボーナス部分）が 1.5 倍になる。' },
      { id:'g_mult2', name:'果樹園倍率Ⅱ', cost:30, req:['g_mult1'], revealLog:200, desc:'果樹園倍率 ×2.0：植えた種すべての効果（ボーナス部分）が 2 倍になる。' },
      { id:'g_mult3', name:'果樹園倍率Ⅲ', cost:45, req:['g_mult2'], revealLog:250, desc:'果樹園倍率 ×3.0：植えた種すべての効果（ボーナス部分）が 3 倍になる。果樹園倍率の到達点。' } ]
  ];
  GROVE_ROWS.forEach(function(r){ TREE_ROWS.push(r); r.forEach(function(n){ TREE[n.id] = n; }); });

  /* ---- Ceiling tree: grows in as the run approaches the old ceiling.
     Nodes stay hidden until their reveal condition is met (deepest
     run production / cap count), so the tree itself is a progress
     marker. Priced in cores like the other first-layer trees. */
  var CEILTREE = [
    { id:'ceil1', name:'天井の兆し', cost:10, req:[], reveal:function(s){ return (s.stats.maxRunLog || 0) >= 100; }, revealText:'この周回の生産が e100 に届くと姿を見せる',
      desc:'臨界（e250〜）の加速が緩やかになる。呑まれるまでの猶予が伸びる。' },
    { id:'ceil2', name:'呑まれ耐性', cost:25, req:['ceil1'], reveal:function(s){ return (s.stats.maxRunLog || 0) >= 200; }, revealText:'この周回の生産が e200 に届くと姿を見せる',
      desc:'カンスト時の自然転輪で得る森の核が +25% 増える（天井を超えられるようになった後は、カンスト超えの自然転輪が対象）。' },
    { id:'ceil3', name:'臨界の実り', cost:40, req:['ceil2'], reveal:function(s){ return (s.stats.maxRunLog || 0) >= 250; }, revealText:'臨界（e250）に届くと姿を見せる',
      desc:'臨界の間、タップの実りが 3 倍になる。荒ぶる森でも指先は実らせる。' },
    { id:'ceil4', name:'天井の実り', cost:60, req:['ceil2'], reveal:function(s){ return (s.stats.caps || 0) >= 1; }, revealText:'初めてカンストすると姿を見せる',
      desc:'カンストのたびに得る謎の通貨が +1 増える。天井を超えられるようになった後は、カンスト超えの自然転輪でも発動する。' },
    { id:'ceil5', name:'天井踏破', cost:100, req:['ceil3','ceil4'], reveal:function(s){ return (s.stats.caps || 0) >= 3; }, revealText:'3回カンストすると姿を見せる',
      desc:'すべての生産 2 倍。天井に触れ続けた森の力。' },
    { id:'ceil6', name:'深淵の歩行', cost:150, req:['ceil5'], reveal:function(s){ return (s.stats.caps || 0) >= 5; }, revealText:'5回カンストすると姿を見せる',
      desc:'すべての生産が ×10^10 底上げされる。天井の先を歩く力。' }
  ];
  var CEILTREE_BY_ID = {};
  CEILTREE.forEach(function(n){ CEILTREE_BY_ID[n.id] = n; });

  /* ---- Mystery tree (second layer). Until the limit break, only
     the first node shows — name and effect hidden — and it can be
     opened with 10 mystery currency. After the break, the currency
     is revealed as 原初の核 and the whole tree becomes visible.
     Effects support post-ceiling progression: production beyond the
     cap, exponent growth, and returns into the first layer (cores). */
  var MTREE = [
    { id:'m_seed', name:'原初の芽', cost:10, req:[], desc:'すべての生産 ×3。謎の力の芽吹き。' },
    { id:'m_bee', name:'蜂の常駐', cost:5, req:['m_seed'], desc:'蜂の園が常駐化する（恵みによる周回ごとの解放が不要になる）。' },
    { id:'m_replant', name:'植え継ぎの掌握', cost:4, req:['m_seed'], desc:'果実園で自動植え直しが使えるようになる。区画ごとに種とオン／オフを指定しておくと、転輪後に園が開いたときと、区画の株が寿命を終えて空いたときに、指定した種を在庫から自動で植える（在庫がある場合のみ）。指定は果実園パネルから。' },
    { id:'m_prod1', name:'深淵の生産核', cost:3, req:['m_seed'], desc:'すべての生産 ×10^20。天井の先の生産を押し上げる。' },
    { id:'m_core1', name:'還元の環', cost:4, req:['m_seed'], desc:'自然転輪で得る森の核 +50%（第一層への還元）。' },
    { id:'m_cd1', name:'還帰の調律', cost:5, req:['m_core1'], desc:'自然転輪の間隔（クールダウン）が 10分 → 7分 に短縮される（第一層への還元）。' },
    { id:'m_cd2', name:'還帰の調律・改', cost:9, req:['m_cd1'], desc:'自然転輪の間隔が 7分 → 4分 に短縮される。' },
    { id:'m_cd3', name:'還帰の調律・極', cost:14, req:['m_cd2'], desc:'自然転輪の間隔が 4分 → 2分 に短縮される。還帰のリズムの到達点。' },
    { id:'m_exp1', name:'指数の種', cost:5, req:['m_prod1'], desc:'生産指数 +0.008。' },
    { id:'m_prod2', name:'無秩序の心臓', cost:8, req:['m_prod1'], desc:'すべての生産 ×10^60。' },
    { id:'m_off1', name:'永眠の庭', cost:6, req:['m_core1'], desc:'オフライン進行の上限時間が 2 倍になる（第一層への還元）。' },
    { id:'m_exp2', name:'指数の実', cost:12, req:['m_exp1'], desc:'生産指数 +0.015。' },
    { id:'m_exp3', name:'指数の核', cost:18, req:['m_exp2'], desc:'生産指数 +0.02（第二層の指数分は合計 +0.043）。原初の核に宿る、指数の芯。' },
    { id:'m_core2', name:'還元の大環', cost:10, req:['m_core1'], desc:'自然転輪で得る森の核が さらに ×2 になる。' },
    { id:'m_mys', name:'混沌の実り', cost:15, req:['m_prod2'], desc:'カンストのたびに得る原初の核が +1 増える。原初回帰後は、カンスト超えの自然転輪でも発動する。' },
    { id:'m_event1', name:'兆しの風', cost:8, req:['m_off1'], desc:'ランダムイベントが訪れやすくなり（間隔 ×2/3）、効果の強さ +50%。' },
    { id:'m_prod3', name:'原初の樹冠', cost:20, req:['m_prod2','m_exp2'], desc:'すべての生産 ×10^150。第二層の到達点。' }
  ];
  var MTREE_BY_ID = {};
  MTREE.forEach(function(n){ MTREE_BY_ID[n.id] = n; });

  /* ---- Primal mastery tree （原初掌握）: 2026-11-29 暫定骨格
     （内容は後で差し替える）。靄の仕組みの試作のためのスターター
     グラフで、入口（限界突破）以外のノード内容は暫定。
     The panel itself exists only after the primal discovery
     (stats.primalDiscovered: the first forced ascension with
     原初の恵み bought). Purchases pay the mystery currency
     (state.mystery); ownership lives in state.ptree and is never
     reset, like the root tree. Effects ride the existing safe
     paths only: `log` adds into prodLogBoost (log10 space) and
     `mult` folds into the same aggregate as log10(mult) — the
     way the mystery tree's all-production nodes already do.
     Buying the entry sets state.limitBroken, which is what
     unseals the post-e250 blessings (beta.3 seal). ---- */
  var PTREE = [
    { id:'ptree_entry', name:'限界突破', cost:10, req:[], desc:'この先は、もう戻れない場所。' },
    { id:'ptree_a1', name:'浅い夢', cost:5, req:['ptree_entry'], log:2, desc:'何かが、眠りながら育っている。' },
    { id:'ptree_b1', name:'脈の枝', cost:10, req:['ptree_entry'], mult:1.5, desc:'幹の奥で、遅い拍が枝へ伝わる。' },
    { id:'ptree_a2', name:'深い芽', cost:15, req:['ptree_a1'], log:4, desc:'光の届かない場所で、芽は下へ伸びる。' },
    { id:'ptree_b2', name:'拡がる影', cost:20, req:['ptree_b1'], mult:2, desc:'影は根より速く広がる。' },
    { id:'ptree_mid', name:'底の蕾', cost:30, req:['ptree_a2','ptree_b2'], log:6, desc:'まだ開くな、と森が言っている気がする。' },
    { id:'ptree_deep', name:'原初の心臓', cost:45, req:['ptree_mid'], mult:3, desc:'拍動は、もう止まらない。' }
  ];
  var PTREE_BY_ID = {};
  PTREE.forEach(function(n){ PTREE_BY_ID[n.id] = n; });
  /* Map layout, in the root tree's style: the entry sits low in a
     1200x1200 world and two small branches fan upward, joining at
     底の蕾 before the deepest node. */
  var PTREE_POS = {
    ptree_entry:{x:600,y:700},
    ptree_a1:{x:390,y:520}, ptree_b1:{x:810,y:520},
    ptree_a2:{x:230,y:320}, ptree_b2:{x:970,y:320},
    ptree_mid:{x:600,y:300},
    ptree_deep:{x:600,y:110}
  };
  var PTREE_GLYPH = { ptree_entry:'破', ptree_a1:'夢', ptree_b1:'脈', ptree_a2:'芽', ptree_b2:'影', ptree_mid:'蕾', ptree_deep:'心' };

  /* ---- achievements: 323 total, category ladders in unlock order.
     Each carries a real bonus: type all/click/auto/flower + pct%.
     IDs are STABLE STRINGS: cat + '_t' + threshold (e.g. reach_t17),
     never the array index — inserting a step mid-ladder cannot shift
     another achievement's ID, so unlocks and the 到達 cap-break
     gates (reach_t17 / reach_t50) survive ladder extensions.
     Saves written before this change hold legacy index IDs
     (cat + '_' + index); migrateAchIds below converts them once,
     on load / import, via LEGACY_ACH_MAP. ---- */
  var ACH_CATS = [
    { id:'click', label:'指先', medal:'✦', metric:function(s){ return s.stats.totalClicks; },
      steps:[1,50,100,250,500,1000,2500,5000,10000,25000,50000,100000,250000,500000,1000000,2500000,5000000,10000000,25000000,50000000,100000000,250000000,500000000,1000000000,2500000000,5000000000,10000000000,25000000000,50000000000,100000000000],
      names:['はじめの一触れ','指先の慣れ','森の顔なじみ','休みない指','蔦を呼ぶ手','千回の挨拶','森の常連','鼓動のリズム','万の指さき','絡まる運命','指先の達人','森と一心同体','十万の絆','伝説の庭師','森そのもの','二百五十万の鼓動','五百万の絆','千万の指さき','二千五百万の森羅','五千万の天蓋','一億の触れ合い','二億五千万の鼓動','五億の絆','十億の指さき','二十五億の森羅','五十億の天蓋','百億の触れ合い','二百五十億の鼓動','五百億の絆','千億の森'],
      bonus:{type:'click', pct:2}, unit:'タップ' },
    { id:'flower', label:'開花', medal:'❀', metric:function(s){ return s.stats.totalFlowers; },
      steps:[1,10,25,50,100,200,350,500,750,1000,1500,2500,4000,6000,10000,15000,25000,40000,60000,100000,150000,250000,400000,600000,1000000,1500000,2500000,4000000],
      names:['最初の一輪','小さな花壇','花ざかり','小径の彩り','百輪の庭','香りの森','花の絨毯','五百輪の祝祭','花吹雪','千輪万花','花の海','咲き誇る森','四千の花冠','花園の主','万花繚乱','花の星海','二万五千の祝祭','花の大河','六万輪の森羅','十万輪の極み','花の天蓋','二十五万輪の繚乱','四十万輪の祝祭','六十万輪の星海','百万輪の繚乱','百五十万輪の大河','二百五十万輪の森羅','四百万輪の極み'],
      bonus:{type:'flower', pct:3}, unit:'輪' },
    { id:'dew', label:'生産', medal:'💧', logMetric:true,
      metric:function(s){ var L = bnLog10(s.stats.totalDew); return L === -Infinity ? 0 : L; },
      steps:[2,3,4,5,6,7,8,9,10,12,14,16,18,21,24,30,40,50,60,80,100,125,150,175,200,225,250,275,308],
      names:['しずくの雫','小さな泉','潤う森','しずくの川','実りの兆し','百万の雫','森の宝庫','しずくの湖','億の恵み','実りの大河','兆の収穫','尽きない源泉','京の実り','天文学的庭園','無量の森','三十桁の実り','彼方の泉','五十桁の森','星海の実り','八十桁の庭','百桁の森','百二十五桁の泉','無辺の庭','百七十五桁の海','二百桁の主','二百二十五桁の冠','臨界の庭師','二百七十五桁の門','旧き天井に触れた者'],
      bonus:{type:'all', pct:1}, unit:'しずく（累計）' },
    { id:'upg', label:'育成', medal:'🌿', metric:function(s){ return s.stats.upgradesBought; },
      steps:[5,15,30,50,80,120,180,250,350,500,700,1000,1400,2000],
      names:['世話好き','育てる手','庭師の卵','森の管理人','丹精込めて','育成の達人','森の設計士','緑の建築家','大庭師','五百回の丹精','七百の芽吹き','千の育み','育成の森羅','二千回の大庭師'],
      bonus:{type:'all', pct:1}, unit:'回購入' },
    { id:'spirit', label:'精霊', medal:'🧚', metric:function(s){ return s.lv.spirit; },
      steps:[1,5,10,20,35,50,75,100,150,200,300,500,750,1000],
      names:['最初の精霊','精霊の輪','賑やかな森','精霊の群れ','森の大合唱','精霊の街','百の精霊','精霊の王国','星降る精霊郷','精霊の楽園','三百の精霊','五百の精霊郷','精霊の星海','千霊の天蓋'],
      bonus:{type:'auto', pct:2}, unit:'Lv（今の周回）' },
    { id:'power', label:'つる', medal:'🌱', metric:function(s){ return s.lv.power; },
      steps:[1,5,10,20,35,50,75,100,150,200,300,500,750,1000],
      names:['芽吹く力','伸びる蔦','絡む緑','蔦の腕','森の筋肉','天を衝く蔦','百の力','蔦の巨木','空を掴む蔦','世界を巻く蔦','三百の蔦','五百の力','蔦の天蓋','千の蔦の極み'],
      bonus:{type:'click', pct:2}, unit:'Lv（今の周回）' },
    { id:'once', label:'恵み', medal:'🎁', metric:function(s){ return s.stats.maxOnceOwned; },
      steps:[1,2,3,4,5,6,8,10,12,15,18,21,25,30,35,40,45,50,55,60,65,70,75],
      names:['最初の恵み','重なる加護','恵みの連鎖','祝祭の主','恵みを束ねる者','全ての恵み','恵みの重なり','十重の加護','恵みの束ね糸','恵みの花束','恵みの連環','恵みの大輪','恵みの泉','恵みの大河','恵みの森羅','恵みの天蓋','恵みの星屑','五十の恵み','恵みの連峰','恵みの円環','恵みの深淵','恵みの極み','恵みの全て'],
      bonus:{type:'all', pct:2}, unit:'種の恵み' },
    { id:'milestone', label:'節目', medal:'🌟', metric:function(s){ var n = 0; for(var k in s.ms){ if(s.ms[k]) n++; } return n; },
      steps:[1,3,5,8,12,16,20,24,27,30,35,40,45,50,55,60,62,65,68,70,73],
      names:['最初の節目','節目の連なり','五つの節目','節目の束','節目の花束','節目の連環','節目の大輪','節目の森羅','節目の極み','全ての節目','節目の円環','節目の天蓋','節目の星屑','五十の節目','節目の連峰','節目の深淵','節目の大環','節目の久遠','節目の星淵','七十の節目','節目の全て'],
      bonus:{type:'all', pct:2}, unit:'種の節目の恵み（この周回）' },
    { id:'asc', label:'自然転輪', medal:'🌳', metric:function(s){ return s.stats.ascensions; },
      steps:[1,2,3,5,8,12,20,30,50,75,100,150,200],
      names:['初めての還帰','巡る季節','三度の生まれ変わり','森の輪廻','八度の目覚め','年輪の刻み','二十の輪','永遠の循環','五十の輪','七十五の目覚め','百の輪廻','百五十の年輪','二百の循環'],
      rewards:[null,null,null,'報酬：恵みの一括購入が解放（全生産 +3%）',null,null,null,null,null,null,null,null,null],
      bonus:{type:'all', pct:3}, unit:'回' },
    { id:'core', label:'森の核', medal:'🌰', metric:function(s){ return s.stats.totalCores; },
      steps:[1,5,15,30,60,100,200,400,700,1200,2000,3000,4500,5598],
      names:['最初の核','核の貯蔵庫','実る心核','三十の心','核の鉱脈','百の核','核の山脈','世界樹の実り','核の大地','核の大河','核の星海','核の天蓋','核の森羅','大樹の全実り'],
      bonus:{type:'all', pct:2}, unit:'個（累計）' },
    { id:'time', label:'時間', medal:'⏳', metric:function(s){ return Math.floor(s.stats.playSeconds/60); },
      steps:[5,30,60,180,600,1440,4320,10080,20160,43200],
      names:['ひとときの森','腰を据えて','一時間の庭','森の住人','十時間の絆','一日の絆','三日の森','一週間の庭','二週間の住人','一月の森'],
      bonus:{type:'all', pct:2}, unit:'分プレイ' },
    { id:'event', label:'兆し', medal:'🔮', metric:function(s){ return s.stats.eventsSeen || 0; },
      steps:[1,5,15,30,60,120],
      names:['初めての兆し','兆しの常連','森の気まぐれ','兆しに愛されて','運命の庭','兆しの主'],
      bonus:{type:'all', pct:1}, unit:'回' },
    { id:'reach', label:'到達', medal:'🌄', logMetric:true,
      metric:function(s){ return s.stats.maxRunLog || 0; },
      steps:[17,50,100,125,150,175,200,225,250,308],
      names:['上限を押し上げた者','上限の彼方に立つ者','果実園に届く者','区画を拓く者','鳥の帯に届く者','畑を押し広げる者','蔦の帯に届く者','畑を完成させる者','臨界に立つ者','旧き天井に届く者'],
      rewards:['報酬：上限突破（上限拡張＋全生産 ×5）','報酬：上限突破・弐（上限拡張＋全生産 ×25）','到達の証','報酬：上限突破・参（上限拡張＋全生産 ×125）・果実園の区画 +1','到達の証','報酬：果実園の区画 +1','到達の証','報酬：果実園の区画 +1','到達の証','到達の証'],
      bonus:{type:'all', pct:0}, unit:'しずく（周回の最高生産）' },
    { id:'cap', label:'天井', medal:'🌋', metric:function(s){ return s.stats.caps || 0; },
      steps:[1,3,10,20,30,50,75,100],
      names:['初めての崩壊','三度の呑まれ','天井の常連','天井の住人','天井の番人','天井の主','天井の語り部','百度の崩壊'],
      bonus:{type:'all', pct:2}, unit:'回カンスト' },
    { id:'break', label:'原初回帰', medal:'🌌', metric:function(s){ return s.limitBroken ? 1 : 0; },
      steps:[1],
      names:['限界を超えた者'],
      bonus:{type:'all', pct:3}, unit:'回' },
    { id:'bee', label:'蜂', medal:'🐝', metric:function(s){ return Math.floor((s.bee && s.bee.offered) || 0); },
      steps:[100,1000,5000,10000,50000,100000,500000,1000000,5000000,10000000,50000000,100000000,500000000,1000000000],
      names:['初めての捧げ物','蜜の小川','蜜の泉','蜜の大河','蜜の湖','蜜の海','蜜の星海','百万の捧げ物','蜜の森羅','蜜の天蓋','五千万の蜜','一億の捧げ物','蜜の円環','十億の蜜の極み'],
      bonus:{type:'all', pct:2}, unit:'個（捧げた蜂蜜・累計）' },
    { id:'hive', label:'蜂群', medal:'🐝', metric:function(s){ return Math.floor((s.bee && s.bee.bees) || 0); },
      steps:[1000],
      names:['千匹の羽音'],
      rewards:['報酬：巣箱のまとめ買いが解放（全生産 +2%）'],
      bonus:{type:'all', pct:2}, unit:'匹（蜂の数・この周回）' },
    /* soil achievements deliberately keep the NORMAL (saved) level
       as the metric even after the v3.4.0 effective-level change:
       the ladder tops out at 75 steps, exactly soilCap()'s maximum,
       and the passive's extra steps must not inflate it. */
    { id:'soil', label:'土壌', medal:'🌍', metric:function(s){ return s.soil ? Math.floor(s.soil.level || 0) : 0; },
      steps:[1,3,5,8,12,16,20,25,30,35,40,45,50,55,65,75],
      names:['最初の土','三段の土','五段の深さ','八段の土壌','土の恵み','深まる大地','二十段の沃土','土壌の極み','三十段の深淵','大地の底','四十段の沃土','四十五段の深淵','五十段の大地','五十五段の底','六十五段の森羅','七十五段の極み'],
      bonus:{type:'all', pct:2}, unit:'段（土壌の深さ）' },
    { id:'bird', label:'鳥', medal:'🐦', metric:function(s){ return Math.floor((s.bird && s.bird.carried) || 0); },
      steps:[1,3,5,10,20,40,80,150,300],
      names:['最初の一粒','三粒の旅','五粒の便り','十粒の広がり','種の小径','種の大河','種の星屑','種の森羅','三百粒の世界'],
      rewards:[null,null,null,null,'報酬：仕事を任せられる鳥 +1羽','報酬：増殖の実りが 2個 に増加','報酬：仕事を任せられる鳥 +1羽・増殖の間隔が 4分 に短縮','報酬：仕事を任せられる鳥 +1羽・遠方の株の返却が 3個 に増加','報酬：遠方の株の返却が 4個 に増加'],
      bonus:{type:'all', pct:2}, unit:'個（運んだ種・累計）' },
    /* 改良：鳥フェーズの改良進捗の生涯累計（直接改良の消費＋
       作成経由の進捗。増殖の微増は数えない）が指標。報酬は
       3軸ローテーション——改良効率／増殖／作成効率が順に
       +5% ずつ、各軸 最大 +15%。効率の倍率は鳥フェーズ側の
       計算（improveEffMult 等）が実績の到達から直接読む。 */
    { id:'improve', label:'改良', medal:'🪴', metric:function(s){ return Math.floor((s.bphase && s.bphase.impTotal) || 0); },
      steps:[100,300,1000,3000,10000,30000,100000,300000,1000000],
      names:['改良のはじまり','品種の手入れ','改良の腕前','千の実りの工夫','改良の達人','品種の匠','十万の改良','改良の森羅','百万の品種改良'],
      rewards:['報酬：改良効率 +5%（直接・作成で得る改良pt ×1.05）','報酬：増殖 +5%（増殖の間隔が別枠で短縮）','報酬：作成効率 +5%（作成で得る改良pt の換算 ×1.05）','報酬：改良効率 累計+10%','報酬：増殖 累計+10%','報酬：作成効率 累計+10%','報酬：改良効率 累計+15%','報酬：増殖 累計+15%','報酬：作成効率 累計+15%'],
      bonus:{type:'all', pct:0}, unit:'pt（累計改良pt）' },
    { id:'vine', label:'巡る蔦', medal:'🍃', metric:function(s){ return Math.floor((s.vine && s.vine.woven) || 0); },
      steps:[100,500,1000,2500,5000,10000,25000,50000,100000,250000],
      names:['百の巡り','五百の巡り','千の巡り','蔦の小径','蔦の大河','万の巡り','蔦の森羅','五万の巡り','十万の巡り','蔦の天蓋'],
      bonus:{type:'all', pct:2}, unit:'（生涯で巡らせた蔦）' },
    { id:'fruit', label:'果実', medal:'🍎', metric:function(s){ return s.stats.fruits || 0; },
      steps:[1,10,25,50,100,200,400,700,1000],
      names:['最初の収穫','十度の実り','実りの小径','五十の収穫','百の実り','実りの大河','四百の収穫','実りの森羅','千の実り'],
      bonus:{type:'flower', pct:3}, unit:'回収穫' },
    /* 植え継ぎ (beta.30): a QoL unlock in the asc_t5 / hive_t1000
       mould — the reward is the feature itself, so the bonus stays
       pct:0 exactly like reach / improve, and production right
       after loading an old save is identical to before. The
       metric is the 巡る蔦 total length (vine2Total's tapBank +
       growth sum, a monotone lifetime figure) floored; the 4500
       threshold is VINE2_MILESTONES' 6th step, the midpoint of
       the skill-choice ladder (provisional).
       格上げ (beta.31): the unlock now also keeps the育成中の株
       themselves across an ascension (see the fruit block in
       doAscend) — the reward text and the grant announcement
       below say both halves. Condition, pct:0 and the total
       achievement count are unchanged. */
    { id:'replant', label:'植え継ぎ', medal:'🌼', metric:function(s){ var v2 = s.vine2 || {}; return Math.floor((v2.tapBank || 0) + (v2.growth || 0)); },
      steps:[4500],
      names:['巡りの植え継ぎ'],
      rewards:['報酬：果樹園で「前回の構成で植える」が解放（転輪時の植え付け構成を記憶し、在庫の範囲で一括で植え直せる）。さらに、転輪しても育成中の株がそのまま残る'],
      bonus:{type:'all', pct:0}, unit:'m（巡る蔦の総延長）' },
    /* 天井ツリー廃止（beta.3）に伴い ceiltree は数えない */
    { id:'tree', label:'ツリー', medal:'🌲', metric:function(s){ var n = 0; [s.tree, s.mtree, s.evtree].forEach(function(t){ if(t) for(var k in t){ if(t[k]) n++; } }); return n; },
      steps:[1,5,10,20,35,50,65,80,90,98],
      names:['最初の枝','五つの枝','十の枝ぶり','二十の枝','大樹の姿','半ばの樹冠','大樹の森羅','八十の枝','樹冠の極み','全ての枝'],
      bonus:{type:'all', pct:2}, unit:'ノード解放' },
    { id:'primal', label:'原初の核', medal:'💎', metric:function(s){ return s.stats.mysteryTotal || 0; },
      steps:[1,2,3,4,5,6,7,8,9,10],
      names:['世界の崩壊','崩壊再び','手がかりを求めて','何度でもやり直す','決して諦めない','見えてきた','手が届きそう','手応えを掴んだ','掌握の手掛かり','掌握'],
      rewards:['報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10）','報酬：全生産の対数 +1（全生産 ×10、全10段で合計 対数 +10＝全生産 ×100億）'],
      logBonus:1,
      bonus:{type:'all', pct:0}, unit:'個（原初の核・累計獲得）' }
  ];
  var ACHS = [];
  ACH_CATS.forEach(function(cat){
    cat.steps.forEach(function(th, i){
      ACHS.push({ id: cat.id + '_t' + th, cat: cat.id, name: cat.names[i], threshold: th,
                  bonus: cat.bonus, reward: cat.rewards ? cat.rewards[i] : null, logBonus: cat.logBonus || 0,
                  unit: cat.unit, metric: cat.metric, catLabel: cat.label, medal: cat.medal, logMetric: !!cat.logMetric });
    });
  });
  var ACH_BY_ID = {};
  ACHS.forEach(function(a){ ACH_BY_ID[a.id] = a; });
  /* One-time legacy migration: pre-string-ID saves keyed unlocks by
     array index (cat + '_' + i) over the ORIGINAL ladders below.
     LEGACY_ACH_MAP resolves each such key to the stable threshold
     ID of the same step, so every already-earned achievement —
     including the cap-break gates reach_0 -> reach_t17 and
     reach_1 -> reach_t50 — keeps its unlock under the new scheme.
     Legacy keys never contain '_t' and current IDs always do, so
     the two schemes can never be confused; unknown keys are dropped. */
  var LEGACY_ACH_STEPS = {
    click:[1,50,100,250,500,1000,2500,5000,10000,25000,50000,100000,250000,500000,1000000],
    flower:[1,10,25,50,100,200,350,500,750,1000,1500,2500,4000,6000,10000],
    dew:[2,3,4,5,6,7,8,9,10,12,14,16,18,21,24,40,60,100,150,200,250,308],
    upg:[5,15,30,50,80,120,180,250,350],
    spirit:[1,5,10,20,35,50,75,100,150,200],
    power:[1,5,10,20,35,50,75,100,150,200],
    once:[1,2,3,4,5,6],
    asc:[1,2,3,5,8,12,20,30],
    core:[1,5,15,30,60,100,200,400],
    time:[5,30,60,180,600],
    event:[1,5,15,30,60,120],
    reach:[17,50],
    cap:[1,3,10],
    break:[1]
  };
  var LEGACY_ACH_MAP = {};
  Object.keys(LEGACY_ACH_STEPS).forEach(function(cid){
    LEGACY_ACH_STEPS[cid].forEach(function(th, i){ LEGACY_ACH_MAP[cid + '_' + i] = cid + '_t' + th; });
  });
  function migrateAchIds(ach){
    if(!ach || typeof ach !== 'object') return {};
    var out = {}, k, nu;
    for(k in ach){
      if(!ach[k]) continue;
      if(ACH_BY_ID[k]) out[k] = true;
      else if((nu = LEGACY_ACH_MAP[k])) out[nu] = true;
      /* the final 森の核 step tracks the first-layer tree total,
         which was 6,085 -> 6,193 with the orchard branch and is now
         5,598 after the root-tree rebalance: an already-earned
         core_t6085 or core_t6193 carries over to core_t5598 */
      else if((k === 'core_t6085' || k === 'core_t6193') && ACH_BY_ID['core_t5598']) out['core_t5598'] = true;
    }
    return out;
  }

  var stages = [
    { at: 0,   name: '静かな芽吹き',     line: 'まだ小さな芽吹きね。{PlayerName}の指先が、森のはじまりなの。' },
    { at: 10,  name: '若葉の庭',         line: '若葉が広がってきたわ。いい調子、その調子。' },
    { at: 30,  name: '花ざかりの小径',   line: '見て、花ざかりの小径よ。{PlayerName}が歩くところに花が咲くのね。' },
    { at: 75,  name: '月光差す花園',     line: '月光に照らされて、花たちが光ってるわ。綺麗でしょ。' },
    { at: 150, name: '満開の森',         line: '満開の森……！ {PlayerName}が育ててくれたのね。ふふ、誇らしいわ。' }
  ];
  var randomLines = [
    'ふふ、くすぐったいわ。その指先、好きよ。',
    '蔦が{PlayerName}に絡みたがってるわ。もっと伸ばして？',
    '一輪、また一輪。森が{PlayerName}の色に染まっていくわね。',
    '水晶玉が喜んでるの。ほら、星が瞬いてるでしょ。',
    'その調子。私の森は、{PlayerName}のものよ。',
    '花の香りが濃くなってきたわ。深呼吸してごらん。',
    '蔦ってね、好きなものにほど巻き付くのよ。……何のことかしら。',
    'いいわ、そのリズム。森の鼓動みたい。'
  ];
  var flowerPalette = [
    ['#ffffff','#e8d9a0'], ['#ffd7e8','#e58bb1'], ['#e6dcff','#a78bda'],
    ['#fff3b0','#e0a91c'], ['#ffd9c2','#e8834f'], ['#d8f3dc','#57b87e']
  ];

