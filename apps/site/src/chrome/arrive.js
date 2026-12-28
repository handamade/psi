/* global document, history, location, matchMedia, requestAnimationFrame, URLSearchParams, window */
// The arriving half of the crossing between the three sites (D235). Runs first in <head>, before
// anything that could read or send the address: it takes what another site put after the #, removes
// it, and opens this page covered. crossing.css draws the cover. The agreement is in the spec.
(function () {
  var root = document.documentElement;
  var values = new URLSearchParams(location.hash.slice(1));
  if (!values.has("from")) return;
  history.replaceState(history.state, "", location.href.split("#")[0]);

  var from = values.get("from");
  var cover = values.get("cover") || "";
  if ((from !== "portfolio" && from !== "lab") || !/^[0-9a-f]{6}$/.test(cover)) return;
  if (matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)").matches) return;

  root.style.setProperty("--site-cover", "#" + cover);
  root.dataset.siteCover = "whole";

  // Where the cover goes: the mark under this site's name, or the Menu button, which holds the
  // names on a narrow page. Whichever is on the page.
  function mark() {
    var all = document.querySelectorAll("[data-site-mark]");
    for (var i = 0; i < all.length; i++) {
      var box = all[i].getBoundingClientRect();
      if (box.width > 0) return box;
    }
    return null;
  }
  // Not in the page's first, busiest frames: two calm ones in a row, or half a second of trying.
  var first = 0;
  var last = 0;
  var calm = 0;
  function uncover(now) {
    first = first || now;
    calm = last && now - last < 34 ? calm + 1 : 0;
    last = now;
    var box = mark();
    var ready = box || document.readyState !== "loading";
    if (!ready || (calm < 2 && now - first < 500)) return requestAnimationFrame(uncover);
    var wide = root.clientWidth;
    var high = window.innerHeight;
    root.style.setProperty("--site-mark-x", (box ? box.left : wide) + "px");
    root.style.setProperty("--site-mark-y", (box ? box.bottom - 2 : 0) + "px");
    root.style.setProperty("--site-mark-w", String(box ? box.width / wide : 0));
    root.style.setProperty("--site-mark-h", String(2 / high));
    root.dataset.siteCover = "going";
  }
  requestAnimationFrame(uncover);

  root.addEventListener("animationend", function gone(event) {
    if (event.animationName !== "site-uncover") return;
    root.removeEventListener("animationend", gone);
    delete root.dataset.siteCover;
    ["--site-cover", "--site-mark-x", "--site-mark-y", "--site-mark-w", "--site-mark-h"].forEach(function (name) {
      root.style.removeProperty(name);
    });
  });
})();
