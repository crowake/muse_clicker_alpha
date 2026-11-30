"use strict";
  /* ===== ALPHA-WARNING (α専用・β昇格時にこのファイルごと除去) =====
     警告帯の表示制御。閉じる操作の状態はメモリ内のみで保持し、
     セーブデータには一切書き込まない。 */
  (function(){
    var bar = document.getElementById('alphaWarning');
    if(!bar) return;
    var closeBtn = document.getElementById('alphaWarningClose');
    if(closeBtn){
      closeBtn.addEventListener('click', function(){
        bar.style.display = 'none';
      });
    }
  })();
