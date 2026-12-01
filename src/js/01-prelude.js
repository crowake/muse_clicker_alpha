"use strict";
  var SVGNS = "http://www.w3.org/2000/svg";
  var W = 400, H = 520;
  var SAVE_KEY = "muse-clicker-beta-save-v1";
  /* The bee garden keeps a second, dedicated copy of its state under
     its own key, written on every save. If the main save ever comes
     back with the bee garden missing or reset while everything else
     survived (the reported bug), loadGame reconciles from this copy
     — see reconcileBeeBackup. Ascensions and hard resets rewrite or
     remove it together with the main save, so it can never resurrect
     a garden that was legitimately returned to the forest. */
  var BEE_SAVE_KEY = "muse-clicker-beta-bee-v1";
  /* The fruit garden keeps the same kind of dedicated backup:
     fruit state, harvest passives and the per-plot auto-replant config,
     written on every save and reconciled in loadGame — see
     reconcileFruitBackup. */
  var FRUIT_SAVE_KEY = "muse-clicker-beta-fruit-v1";
  /* The bird phase keeps the same kind of dedicated backup for
     its state (above all the jobs), written on every save and
     reconciled in loadGame — see reconcileBPhaseBackup. */
  var BIRD_SAVE_KEY = "muse-clicker-beta-bird-v1";
  /* beta.64 (C): the main save's previous generation, kept under
     its own key outside the save JSON. saveGame copies the stored
     main save here AFTER the new main write verifies, and loadGame
     falls back to it when the main save is unreadable — or when
     its revision is somehow older than this copy's, which means
     the main key was overwritten by something that is not its
     successor (the reported chain: a failed load started fresh
     and its autosave cemented the loss). Only one generation is
     kept, and only while both generations fit the size warning
     line: a copy of a multi-MB save would itself guarantee the
     quota failure it is meant to guard against. */
  var PREV_SAVE_KEY = "muse-clicker-beta-save-prev-v1";
  /* beta.64 (D): when the main save exists but cannot be read,
     its raw text is evacuated here BEFORE the fresh forest's
     autosave can overwrite the main key, so the original wording
     survives as evidence and a recovery path even when no
     previous generation exists. Written best-effort only. */
  var RAW_SAVE_KEY = "muse-clicker-beta-save-raw-v1";
  var $ = function(id){ return document.getElementById(id); };
  var frame = $('frame'), vineCanvas = $('vineCanvas'), spriteLayer = $('spriteLayer'), particles = $('particles');
  var lineEl = $('museLine');
  /* The stage title used to sit in the header pill row; the header
     counters (stage title, core count, achievement progress) were
     removed by request — each lives on in its proper screen (the
     stage list in 統計, cores in 自然転輪/ツリー, progress in 実績).
     Stage logic still tracks the current stage for lines and the
     stats list, so writes go to a detached node instead. */
  var stageNameEl = document.createElement('span');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

