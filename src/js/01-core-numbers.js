  /* ================= cost measurement hooks (v3.4.1) =================
     Support for the debug page's 計算コスト section. Two gated
     hooks live in the hot paths and NOTHING else in the game
     changes:
     - BigNumber counters: bn() counts generations and the main
       operators count calls, but ONLY while COST_ON is true. The
       flag is a plain boolean read from localStorage key
       'muse-clicker-cost-measure' at boot (and kept in step via
       the storage event), so with the flag off — the normal play
       state — each call pays exactly one boolean check and the
       counters are never touched.
     - COST_DRYRUN / COST_DRY_STEPS: the offline dry run on the
       debug page runs applyOffline against a cloned state inside
       a probe instance (see the cost API near the end of this
       file); the step counter increments only while a dry run
       is active, and saveGame is suppressed for its duration.
     PROBE_MODE marks a game instance loaded by the debug page in
     a hidden iframe (…#costprobe): such an instance NEVER writes
     the save keys (saveGame is a no-op), so measuring can never
     disturb the player's real save. */
  var COST_MEASURE_KEY = 'muse-clicker-beta-cost-measure';
  var COST_ON = false;
  try{ COST_ON = localStorage.getItem(COST_MEASURE_KEY) === 'on'; }catch(e){}
  var COST = { bnGen: 0, bnOps: 0 };
  var COST_DRYRUN = false;
  var COST_DRY_STEPS = 0;
  var PROBE_MODE = false;
  try{ PROBE_MODE = /costprobe/.test(String(location.hash || '') + String(location.search || '')); }catch(e){}

  /* ================= BigNumber: one-level mantissa + exponent ====
     Economy values are plain objects { m, e } meaning m x 10^e, with
     the mantissa normalised to [1, 10) (zero is { m:0, e:0 }). The
     mantissa is a double (~15 significant digits; display rounds to
     the top 2-3 digits), the exponent is a plain integer, so values
     sail far past the old double ceiling of ~1.8e308. There is
     deliberately NO second-level exponent (no "ee" notation): one
     level is the design's ceiling. Old saves stored plain doubles;
     toBN() converts them losslessly, so currencies carry over at
     equal value. */
  function bn(m, e){
    if(COST_ON) COST.bnGen++;
    if(m == null || isNaN(m) || !isFinite(m) || m === 0) return { m:0, e:0 };
    e = Math.floor(e || 0);
    var shift = Math.floor(Math.log10(Math.abs(m)));
    var mm = m / Math.pow(10, shift);
    mm = Math.round(mm * 1e12) / 1e12; /* shake off log-space dust (14.999999 -> 15) */
    if(mm >= 10){ mm /= 10; shift += 1; }
    return { m: mm, e: e + shift };
  }
  function bnFromNumber(n){
    if(COST_ON) COST.bnOps++;
    if(n == null || isNaN(n) || !isFinite(n) || n === 0) return { m:0, e:0 };
    return bn(n, 0);
  }
  function bnFromLog10(L){
    if(COST_ON) COST.bnOps++;
    if(L == null || isNaN(L) || L === -Infinity) return { m:0, e:0 };
    if(L === Infinity) L = 1e12;
    var e = Math.floor(L);
    return bn(Math.pow(10, L - e), e);
  }
  function toBN(x){
    if(COST_ON) COST.bnOps++;
    if(x && typeof x === 'object' && typeof x.m === 'number') return bn(x.m, x.e);
    return bnFromNumber(x);
  }
  function bnLog10(b){
    if(COST_ON) COST.bnOps++;
    b = toBN(b);
    if(!b.m) return -Infinity;
    return b.e + Math.log10(b.m);
  }
  function bnAdd(a, b){
    if(COST_ON) COST.bnOps++;
    a = toBN(a); b = toBN(b);
    if(!a.m) return b;
    if(!b.m) return a;
    var d = a.e - b.e;
    if(d > 16) return a;
    if(d < -16) return b;
    if(d >= 0) return bn(a.m + b.m / Math.pow(10, d), a.e);
    return bn(b.m + a.m / Math.pow(10, -d), b.e);
  }
  function bnSub(a, b){
    if(COST_ON) COST.bnOps++;
    a = toBN(a); b = toBN(b);
    if(bnCmp(a, b) <= 0) return { m:0, e:0 };
    var d = a.e - b.e;
    if(d > 16) return a;
    return bn(a.m - b.m / Math.pow(10, d), a.e);
  }
  function bnMulNum(a, k){
    if(COST_ON) COST.bnOps++;
    a = toBN(a);
    if(!a.m || k == null || isNaN(k) || k <= 0) return { m:0, e:0 };
    return bnFromLog10(bnLog10(a) + Math.log10(k));
  }
  function bnCmp(a, b){
    if(COST_ON) COST.bnOps++;
    a = toBN(a); b = toBN(b);
    if(!a.m && !b.m) return 0;
    if(!a.m) return -1;
    if(!b.m) return 1;
    if(a.e !== b.e) return a.e < b.e ? -1 : 1;
    if(a.m === b.m) return 0;
    return a.m < b.m ? -1 : 1;
  }
  var BN_ZERO = { m:0, e:0 };
  /* The old double ceiling, kept as a named place in the world: while
     the forest is uncontrolled, a run whose production reaches this
     value is swallowed by disordered nature (forced ascension). */
  var CAP_BN = bnFromNumber(1.7976931348623157e308);
  var CAP_LOG = bnLog10(CAP_BN); /* ~308.2547 */
  var CRIT_LOG = 250; /* critical zone starts at e250 of run production */
  var ASC_REQ_BN = { m:1, e:8 }; /* ascension requirement: fixed 100,000,000 every run */

  /* ================= number formatting =================
     Accepts BigNumber objects (and plain numbers, converted). Beyond
     the named 和風 units it falls back to exponent form, so display
     survives any magnitude the one-level BigNumber can hold. */
  var JA_UNITS = ['','万','億','兆','京','垓','秭','穣','溝','澗','正','載','極','恒河沙','阿僧祇','那由他','不可思議','無量大数'];
  function fmt(n){
    var b = toBN(n);
    if(!b.m) return '0';
    if(b.e < 4 && b.e > -5){
      var small = b.m * Math.pow(10, b.e);
      return Math.floor(small).toLocaleString('ja-JP');
    }
    var mTxt = (Math.round(b.m * 100) / 100).toFixed(2);
    if(state && state.settings.notation === 'sci') return mTxt + 'e' + b.e;
    var idx = Math.floor(b.e / 4);
    if(idx >= JA_UNITS.length || idx < 0) return mTxt + 'e' + b.e;
    var v = b.m * Math.pow(10, b.e - idx * 4);
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + JA_UNITS[idx];
  }
  function fmtInt(n){ return fmt(n); }
  function fmtTime(sec){
    sec = Math.floor(sec);
    var d = Math.floor(sec/86400), h = Math.floor(sec%86400/3600), m = Math.floor(sec%3600/60), s = sec%60;
    if(d > 0) return d + '日 ' + h + '時間';
    if(h > 0) return h + '時間 ' + m + '分';
    if(m > 0) return m + '分 ' + s + '秒';
    return s + '秒';
  }

