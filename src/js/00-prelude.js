(function(){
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
  var $ = function(id){ return document.getElementById(id); };
  var frame = $('frame'), svg = $('vineSvg'), particles = $('particles');
  var lineEl = $('museLine');
  /* The stage title used to sit in the header pill row; the header
     counters (stage title, core count, achievement progress) were
     removed by request — each lives on in its proper screen (the
     stage list in 統計, cores in 自然転輪/ツリー, progress in 実績).
     Stage logic still tracks the current stage for lines and the
     stats list, so writes go to a detached node instead. */
  var stageNameEl = document.createElement('span');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

