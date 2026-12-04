/* install.js — calm Install Tool Dude button (Chrome/Edge one-tap) and a short iOS guide.
   Listens for beforeinstallprompt as soon as this file runs, so the event is not missed.
   v1.5.10: ?install (including ?install=1) focus mode shows a centered overlay on non-iOS. */
(function () {
  var deferred = null;
  var IOS_DISMISS = "td-ios-guide-dismissed";
  var BAR_DISMISS = "td-install-bar-dismissed";
  var focusSkipped = false;
  var waitExpired = false;
  var readyTimer = 0;

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    if (readyTimer) { clearTimeout(readyTimer); readyTimer = 0; }
    render();
  });

  window.addEventListener("appinstalled", function () {
    deferred = null;
    hideAll();
    store("td-installed");
    clearInstallParam();
  });

  function isInstalled() {
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    if (navigator.standalone === true) return true;
    return false;
  }

  function wantsInstall() {
    try { return new URLSearchParams(location.search).has("install"); }
    catch (e) { return /(?:^|[?&])install(?:&|=|$)/.test(location.search || ""); }
  }

  function isIos() {
    var ua = navigator.userAgent || "";
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true;
    return false;
  }

  function stored(key) {
    try { return localStorage.getItem(key) === "1"; }
    catch (e) { return false; }
  }

  function store(key) {
    try { localStorage.setItem(key, "1"); }
    catch (e) {}
  }

  function $(id) { return document.getElementById(id); }

  function clearInstallParam() {
    try {
      var url = new URL(location.href);
      if (!url.searchParams.has("install")) return;
      url.searchParams.delete("install");
      var search = url.searchParams.toString();
      history.replaceState({}, "", url.pathname + (search ? "?" + search : "") + url.hash);
    } catch (e) {}
  }

  function hideOverlay() {
    var ov = $("tdInstallOverlay");
    if (!ov) return;
    ov.classList.remove("is-on");
    ov.hidden = true;
  }

  function showOverlay() {
    var ov = $("tdInstallOverlay");
    if (!ov) return;
    ov.hidden = false;
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () { ov.classList.add("is-on"); });
    } else {
      ov.classList.add("is-on");
    }
  }

  function hideAll() {
    if ($("tdInstall")) $("tdInstall").hidden = true;
    if ($("tdIosGuide")) $("tdIosGuide").hidden = true;
    hideOverlay();
  }

  function kebabSvg() {
    return '<svg class="td-kebab-icon" width="12" height="20" viewBox="0 0 12 20" aria-hidden="true" focusable="false">' +
      '<circle cx="6" cy="3.2" r="2" fill="currentColor"/>' +
      '<circle cx="6" cy="10" r="2" fill="currentColor"/>' +
      '<circle cx="6" cy="16.8" r="2" fill="currentColor"/>' +
      "</svg>";
  }

  function shareSvg() {
    return '<svg class="td-share-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path fill="currentColor" d="M8 1.2l2.8 2.8-.9.9L8.6 3.6V10H7.4V3.6L6.1 4.9l-.9-.9L8 1.2z"/>' +
      '<path fill="currentColor" d="M3.5 6.2h2V7.4h-2v6.2h7v-6.2h-2V6.2h2c.8 0 1.5.7 1.5 1.5v5.9c0 .8-.7 1.5-1.5 1.5h-7c-.8 0-1.5-.7-1.5-1.5V7.7c0-.8.7-1.5 1.5-1.5z"/>' +
      "</svg>";
  }

  function ensureUi() {
    if ($("tdInstallRoot")) return;
    var host = document.createElement("div");
    host.id = "tdInstallRoot";
    host.innerHTML =
      '<div id="tdInstall" class="td-install" hidden>' +
        '<div class="td-install-row">' +
          '<button type="button" id="tdInstallBtn" class="td-install-btn">Install Tool Dude</button>' +
          '<button type="button" id="tdInstallClose" class="td-install-close" aria-label="Close">Close</button>' +
        "</div>" +
        '<p id="tdInstallNote" class="td-install-note" hidden>If you use Chrome or Edge, tap Install Tool Dude when it appears, or use the install icon in the address bar.</p>' +
      "</div>" +
      '<div id="tdIosGuide" class="td-ios-guide" hidden>' +
        '<p class="td-ios-title">Install Tool Dude</p>' +
        "<ol>" +
          "<li>Tap the Share icon " + shareSvg() + "</li>" +
          "<li>Tap Add to Home Screen</li>" +
        "</ol>" +
        '<button type="button" id="tdIosDismiss" class="td-install-close">Close</button>' +
      "</div>" +
      '<div id="tdInstallOverlay" class="td-install-overlay" hidden>' +
        '<div class="td-install-card" role="dialog" aria-label="Install Tool Dude">' +
          '<button type="button" id="tdInstallOverlayBtn" class="td-install-overlay-btn">Install Tool Dude</button>' +
          '<p id="tdInstallOverlayHint" class="td-install-overlay-hint" hidden>Open Chrome\'s menu (' + kebabSvg() + ') and tap Install app.</p>' +
          '<button type="button" id="tdInstallOverlaySkip" class="td-install-overlay-skip">Not now</button>' +
        "</div>" +
      "</div>";

    var header = document.querySelector("header");
    if (header && header.parentNode) header.parentNode.insertBefore(host, header.nextSibling);
    else if (document.body) document.body.insertBefore(host, document.body.firstChild);

    $("tdInstallBtn").addEventListener("click", onInstallClick);
    $("tdInstallOverlayBtn").addEventListener("click", onInstallClick);
    $("tdInstallClose").addEventListener("click", function () {
      store(BAR_DISMISS);
      $("tdInstall").hidden = true;
    });
    $("tdIosDismiss").addEventListener("click", function () {
      store(IOS_DISMISS);
      $("tdIosGuide").hidden = true;
    });
    $("tdInstallOverlaySkip").addEventListener("click", function () {
      focusSkipped = true;
      hideOverlay();
    });
  }

  function onInstallClick() {
    if (!deferred || typeof deferred.prompt !== "function") return;
    var ev = deferred;
    deferred = null;
    ev.prompt();
    var choice = ev.userChoice;
    if (choice && typeof choice.then === "function") {
      choice.then(function (res) {
        if (res && res.outcome === "accepted") clearInstallParam();
        else waitExpired = true;
        render();
      }).catch(function () { waitExpired = true; render(); });
    } else {
      render();
    }
  }

  function startReadyTimer() {
    if (waitExpired || readyTimer || deferred) return;
    readyTimer = setTimeout(function () {
      readyTimer = 0;
      waitExpired = true;
      render();
    }, 4000);
  }

  function renderFocusOverlay() {
    var oBtn = $("tdInstallOverlayBtn");
    var hint = $("tdInstallOverlayHint");
    showOverlay();
    if (deferred) {
      oBtn.textContent = "Install Tool Dude";
      oBtn.classList.remove("is-wait");
      oBtn.disabled = false;
      hint.hidden = true;
    } else {
      oBtn.textContent = "Getting ready…";
      oBtn.classList.add("is-wait");
      oBtn.disabled = true;
      hint.hidden = !waitExpired;
      startReadyTimer();
    }
  }

  function render() {
    if (!document.body) return;
    ensureUi();
    if (isInstalled()) { hideAll(); return; }

    var focus = wantsInstall();
    var bar = $("tdInstall");
    var guide = $("tdIosGuide");
    var btn = $("tdInstallBtn");
    var note = $("tdInstallNote");
    var close = $("tdInstallClose");
    bar.classList.toggle("td-install-focus", focus);
    guide.classList.toggle("td-install-focus", focus);

    if (isIos()) {
      bar.hidden = true;
      hideOverlay();
      guide.hidden = !focus && stored(IOS_DISMISS);
      return;
    }

    guide.hidden = true;

    if (focus) {
      bar.hidden = true;
      if (focusSkipped) { hideOverlay(); return; }
      renderFocusOverlay();
      return;
    }

    hideOverlay();
    if (deferred) {
      if (stored(BAR_DISMISS)) { bar.hidden = true; return; }
      bar.hidden = false;
      btn.hidden = false;
      close.hidden = false;
      note.hidden = true;
      return;
    }
    bar.hidden = true;
  }

  if (isInstalled()) store("td-installed");

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
