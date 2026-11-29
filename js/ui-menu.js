/* ui-menu.js (v3.9-10) — classic menu bar on wide screens; a single ☰ menu on phones with the same items.
   File: Print, Share (PDF of the current view), Auto-save settings, Save current settings.
   View: Row size (Compact / Expanded), Theme (Dark, Light, Alternating white/gray, Alternating black/gray),
         Interface (scroll-to-top button), Hidden rows.
   v3.9-8: File is first; Filters and Columns are a submenu at the top of View (desktop menu bar and phone ☰), tap to open.
   The active filter count shows on "Filters (n)" inside View, and View turns teal while any filter is on.
   "Settings" = the View choices (row size, theme, columns, scroll-to-top button) — never catalog data.
   v1.5.7: phone sections (and View groups) are collapsed by default and open as an accordion.
   v1.5.8: visual restyle only. To reorder: SECTION_ORDER (top-level), viewGroups() (View subgroups), SUBS (Filters/Columns).
   v1.5.9: on phones the ☰ menu is a fixed overlay under the header; page content does not shift. */
(function (G) {
  'use strict';
  const { $, esc } = U;
  const WIDE = window.matchMedia('(min-width: 700px)');
  let open = '', sub = '', sec = '';
  const theme = () => Store.prefs.theme || (Store.prefs.dark === false ? 'light' : 'dark');
  const rowSize = () => Store.prefs.rowSize || 'compact';
  const mark = (on, label) => (on ? '✓ ' : '') + label;
  function items() {
    const auto = Store.prefs.autoSettings !== false;
    return {
      file: [['print', 'Print'], ['share', 'Share (PDF)…'], ['sep'], ['autoset', mark(auto, 'Auto-save settings')],
        ['saveset', 'Save current settings' + (!auto && Store.settingsUnsaved() ? ' •' : '')]],
      edit: [['add', '+ Add item'], ['hide', 'Hide selected'], ['selAll', 'Select all visible'], ['selClear', 'Clear selection'], ['sep'], ['fixes', 'My Fixes']],
      help: [['help', 'How to use'], ['about', 'About']]
    };
  }
  function viewGroups() {
    return [
      { key: 'row', title: 'Row size', items: [['row-compact', mark(rowSize() === 'compact', 'Compact')], ['row-big', mark(rowSize() === 'big', 'Expanded')]] },
      { key: 'theme', title: 'Theme', items: [['theme-dark', mark(theme() === 'dark', 'Dark')], ['theme-light', mark(theme() === 'light', 'Light')],
        ['theme-alt', mark(theme() === 'alt', 'Alternating: white / gray, black text')], ['theme-altdark', mark(theme() === 'altdark', 'Alternating: black / gray, white text')]] },
      { key: 'interface', title: 'Interface', items: [['fab', mark(Store.prefs.fab !== false, 'Scroll-to-top button')]] }
    ];
  }
  const SECTION_ORDER = ['file', 'edit', 'view', 'help'];
  const titles = { file: 'File', edit: 'Edit', view: 'View', help: 'Help' };
  const SUBS = { filters: 'Filters', columns: 'Columns' };
  const PANELS = { filters: () => SheetUI.filtersHtml(), columns: () => SheetUI.colsHtml() };
  const label = k => k === 'filters' && SheetUI.nFilters() ? 'Filters (' + SheetUI.nFilters() + ')' : (titles[k] || SUBS[k] || k);
  const actBtns = list => list.map(it => {
    if (it[0] === 'sep') return '<div class="msep"></div>';
    const on = /^✓ /.test(it[1]);
    const label = on ? it[1].slice(2) : it[1];
    return `<button type="button" class="mi" data-act="${it[0]}" role="menuitem"><span class="mi-mark" aria-hidden="true">${on ? '✓' : ''}</span><span class="mi-label">${esc(label)}</span></button>`;
  }).join('');
  function subBlock(k, title, inner) {
    const on = sub === k;
    const extra = k === 'filters' && SheetUI.nFilters() ? ' on' : '';
    return `<div class="msec msec-sub${on ? ' open' : ''}" data-sub-wrap="${k}"><button type="button" class="msec-h msub${extra}" data-sub="${k}" aria-expanded="${on}" aria-controls="msub-${k}"><span>${esc(title)}</span><span class="chev" aria-hidden="true">▾</span></button><div class="msec-b" id="msub-${k}" role="region"><div class="msec-in">${inner}</div></div></div>`;
  }
  function viewHtml() {
    const filtersCols = Object.keys(SUBS).map(k => subBlock(k, label(k), `<div class="msubp" data-for="${k}">${PANELS[k]()}</div>`)).join('');
    const groups = viewGroups().map(g => subBlock(g.key, g.title, actBtns(g.items))).join('');
    return filtersCols + groups + actBtns([['hidden', 'Hidden rows']]);
  }
  function panelHtml(key) { return key === 'view' ? viewHtml() : actBtns(items()[key]); }
  function sectionHtml(k) {
    const expanded = sec === k;
    return `<div class="msec${expanded ? ' open' : ''}" data-msec-wrap="${k}"><button type="button" class="msec-h" data-msec="${k}" aria-expanded="${expanded}" aria-controls="msec-${k}"><span>${esc(titles[k])}</span><span class="chev" aria-hidden="true">▾</span></button><div class="msec-b" id="msec-${k}" role="region"><div class="msec-in"><div class="msec-card">${panelHtml(k)}</div></div></div></div>`;
  }
  function applyExpand() {
    const root = $('#menuRoot'); if (!root) return;
    root.querySelectorAll('[data-msec-wrap]').forEach(el => {
      const on = el.dataset.msecWrap === sec;
      el.classList.toggle('open', on);
      const b = el.querySelector('[data-msec]'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    root.querySelectorAll('[data-sub-wrap]').forEach(el => {
      const on = el.dataset.subWrap === sub;
      el.classList.toggle('open', on);
      const b = el.querySelector('[data-sub]'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  }
  let closeTimer = 0;
  const prefersReduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function placePhoneMenu() {
    const header = document.querySelector('header');
    if (!header) return;
    const top = Math.round(header.getBoundingClientRect().bottom);
    document.documentElement.style.setProperty('--td-menu-top', top + 'px');
  }
  function ensureBackdrop() {
    let el = document.getElementById('menuBackdrop');
    if (!el) {
      el = document.createElement('div');
      el.id = 'menuBackdrop';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
      el.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); close(); });
    }
    return el;
  }
  function setPhoneOverlay(on) {
    const html = document.documentElement;
    const backdrop = ensureBackdrop();
    html.classList.toggle('td-menu-lock', on);
    if (on) {
      placePhoneMenu();
      backdrop.classList.add('open');
    } else {
      backdrop.classList.remove('open');
      html.style.removeProperty('--td-menu-top');
    }
  }
  function render() {
    const root = $('#menuRoot'), btn = $('#mBtn'), wide = WIDE.matches;
    const keepScroll = root.querySelector('.mdrop, .msubp, .msec-in'), st = keepScroll ? keepScroll.scrollTop : 0, rst = root.scrollTop;
    if (btn) { btn.hidden = wide; if (wide) btn.setAttribute('aria-expanded', 'false'); }
    if (wide) {
      if (open === 'phone') { open = ''; sec = ''; }
      clearTimeout(closeTimer);
      setPhoneOverlay(false);
      root.className = 'wide' + (open ? ' open' : '');
      root.innerHTML = '<div class="mtop">' + SECTION_ORDER.map(k => `<button type="button" class="mt${open === k ? ' open' : ''}${k === 'view' && SheetUI.nFilters() ? ' on' : ''}" data-mtop="${k}" aria-haspopup="true" aria-expanded="${open === k}">${esc(label(k))}<span class="chev" aria-hidden="true">▾</span></button>`).join('') + '</div>' +
        (open ? `<div class="mdrop${open === 'view' && (sub === 'filters' || sub === 'columns') ? ' mdrop-sub' : ''}" role="menu" data-for="${open}">${panelHtml(open)}</div>` : '');
      if (open) {
        const b = root.querySelector(`[data-mtop="${open}"]`), d = root.querySelector('.mdrop');
        if (b && d) { d.style.left = Math.max(0, Math.min(b.offsetLeft, root.clientWidth - d.offsetWidth - 4)) + 'px'; d.scrollTop = st; }
      }
    } else {
      const show = open === 'phone';
      const alreadyOpen = show && root.classList.contains('open');
      if (btn) btn.setAttribute('aria-expanded', show ? 'true' : 'false');
      if (show) {
        const animateIn = !alreadyOpen && !prefersReduced();
        root.className = 'phone' + (animateIn ? ' is-prep' : ' open');
        root.innerHTML = SECTION_ORDER.map(sectionHtml).join('');
        placePhoneMenu();
        root.scrollTop = rst;
        setPhoneOverlay(true);
        if (animateIn) { root.offsetHeight; root.classList.remove('is-prep'); root.classList.add('open'); }
      } else {
        root.className = 'phone';
        root.innerHTML = '';
        setPhoneOverlay(false);
      }
    }
  }
  function close() {
    if (!open) return;
    const root = $('#menuRoot');
    const phone = open === 'phone' && !WIDE.matches && root && root.classList.contains('open') && !prefersReduced();
    open = ''; sub = ''; sec = '';
    if (phone) {
      if ($('#mBtn')) $('#mBtn').setAttribute('aria-expanded', 'false');
      root.classList.remove('open');
      root.classList.add('is-closing');
      const backdrop = document.getElementById('menuBackdrop');
      if (backdrop) backdrop.classList.remove('open');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => { root.classList.remove('is-closing'); setPhoneOverlay(false); render(); }, 180);
      return;
    }
    render();
  }
  function openPanel(k) { if (WIDE.matches) { open = 'view'; } else { open = 'phone'; sec = 'view'; } sub = k; render(); const p = $('#menuRoot [data-for="' + k + '"]'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest' }); }
  function toggleTop(k) { open = (open === k) ? '' : k; sub = ''; render(); }
  function toggleSec(k) {
    sec = (sec === k) ? '' : k;
    if (sec !== 'view') sub = '';
    if ($('#menuRoot') && $('#menuRoot').querySelector('[data-msec-wrap]')) applyExpand(); else render();
  }
  function toggleSub(k) {
    sub = (sub === k) ? '' : k;
    if ($('#menuRoot') && $('#menuRoot').querySelector('[data-sub-wrap="' + k + '"]')) applyExpand(); else render();
  }
  async function act(k) {
    close();
    if (k === 'print') return SheetUI.printView();
    if (k === 'share') return PDF.shareView();
    if (k === 'autoset') return Store.setAutoSettings(Store.prefs.autoSettings === false);
    if (k === 'saveset') { await Store.saveSettings(); document.body.dataset.settingsSaved = (+document.body.dataset.settingsSaved || 0) + 1; return; }
    if (k === 'add') return SheetUI.promptAdd();
    if (k === 'hide') return SheetUI.hideSelected();
    if (k === 'selAll') { App.show('reference'); return SheetUI.selectAll(); }
    if (k === 'selClear') return SheetUI.clearSel();
    if (k === 'fixes') { App.show('data'); return FixesUI.open(); }
    if (/^theme-/.test(k)) { await Store.setPref('theme', k.split('-')[1]); return; }
    if (/^row-/.test(k)) { await Store.setPref('rowSize', k.split('-')[1]); return; }
    if (k === 'fab') { await Store.setPref('fab', Store.prefs.fab === false); return; }
    if (k === 'hidden') { App.show('data'); return DataUI.openHidden(); }
    if (k === 'help') return DataUI.openHelp();
    if (k === 'about') return U.dialog("Tool Dude", '<p>Version 1.4.4. Offline key reference and in-stock lookup.</p>', [{ label: 'Close', value: true }]);
  }
  function init() {
    $('#mBtn').onclick = e => { e.stopPropagation(); if (open === 'phone') close(); else { clearTimeout(closeTimer); open = 'phone'; render(); } };
    window.addEventListener('resize', () => { if (open === 'phone' || document.documentElement.classList.contains('td-menu-lock')) placePhoneMenu(); });
    document.addEventListener('touchmove', ev => {
      if (!document.documentElement.classList.contains('td-menu-lock')) return;
      const path = ev.composedPath ? ev.composedPath() : [];
      if (path.some(n => n && n.id === 'menuRoot')) return;
      ev.preventDefault();
    }, { passive: false });
    $('#menuRoot').addEventListener('click', e => {
      const t = e.target.closest('[data-mtop]'); if (t) { e.stopPropagation(); toggleTop(t.dataset.mtop); return; }
      const sh = e.target.closest('[data-msec]'); if (sh) { e.stopPropagation(); toggleSec(sh.dataset.msec); return; }
      const s = e.target.closest('[data-sub]'); if (s) { e.stopPropagation(); const k = s.dataset.sub;
        if (k === 'filters' || k === 'columns') { try { App.show('reference'); } catch (err) { console.warn('sheet redraw failed', err); } }
        toggleSub(k); return; } // v3.9-10: a sheet error can't block the submenu
      const a = e.target.closest('[data-act]'); if (a) { e.stopPropagation(); act(a.dataset.act); }
    });
    // composedPath: a chip tap re-draws the drop-down, so e.target may already be detached when this runs
    document.addEventListener('click', e => { if (!open) return; const path = e.composedPath ? e.composedPath() : [];
      if (path.some(n => n && (n.id === 'menuRoot' || n.id === 'mBtn')) || (e.target.closest && e.target.closest('#menuRoot, #mBtn, dialog'))) return; close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close(); } });
    WIDE.addEventListener('change', () => { open = ''; sub = ''; sec = ''; render(); });
    render();
  }
  G.MenuUI = { init, render, close, openPanel, isOpen: () => !!open, get state() { return { open, sub, sec }; } };
})(window);
