// The last of a notebook's old copy's fixes (old/fixes.js, for Safari 12 on Starky's iPad mini 3): if the copy still
// trips, it says what on the page, since iOS 12 has no console to look in, so he can send a picture of it. Today's
// files never start in the copy (the switch in each index.html stops them), so only errors in old/ count.
(function () {
  var said = false;
  var say = function (why) {
    if (said || !document.body) return;
    said = true;
    var box = document.createElement('p');
    box.className = 'df-old-note';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;margin:0;padding:12px 14px;'
      + 'background:#fff;border:1px solid #1F1F1C;border-radius:10px;font:15px/1.4 -apple-system,sans-serif;color:#1F1F1C;visibility:visible';
    box.textContent = 'Documenting Fictions tripped on this iPad: ' + why;
    document.body.appendChild(box);
  };
  window.addEventListener('error', function (e) {
    if (String(e.filename || '').indexOf('/old/') >= 0) say((e.message || 'something in old/') + ' (' + String(e.filename).split('/').slice(-2).join('/') + ':' + e.lineno + ')');
  });
})();
