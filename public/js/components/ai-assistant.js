/**
 * WheelMart AI Assistant.
 *
 * A lightweight, self-contained assistant that answers questions and performs
 * real actions on the site (navigating, filtering, scrolling, opening the
 * image viewer). It is rules-based — see js/data/assistant-intents.js — and is
 * NOT connected to ChatGPT, Gemini or any external AI service.
 *
 * To teach it new answers, edit assistant-intents.js only; this file is the
 * chat interface and never needs changing.
 */

(function () {
  'use strict';

  const utils = WM.utils;
  const intents = WM.assistantIntents;

  const STORAGE_KEY = 'wm_assistant_history';
  const TYPING_MIN = 450;
  const TYPING_MAX = 900;

  let panel = null;
  let messagesEl = null;
  let inputEl = null;
  let isOpen = false;
  /** Cached category slug -> id map, fetched once per session. */
  let categoryMap = null;

  const prefersReducedMotion = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Session history ──────────────────────────────────────── */

  function loadHistory() {
    try {
      return JSON.parse(window.sessionStorage.getItem(STORAGE_KEY)) || [];
    } catch (error) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      // Keep the transcript bounded so storage never grows without limit.
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-40)));
    } catch (error) {
      /* Storage unavailable (private mode) — the chat still works in-memory. */
    }
  }

  function recordMessage(from, text) {
    const history = loadHistory();
    history.push({ from, text, at: Date.now() });
    saveHistory(history);
  }

  /* ── Rendering ────────────────────────────────────────────── */

  function formatTime(timestamp) {
    return new Date(timestamp).toLocaleTimeString('en-PK', {
      hour: '2-digit', minute: '2-digit'
    });
  }

  /** Adds a message bubble. `text` supports newlines, never raw HTML. */
  function addMessage(from, text, timestamp, options) {
    const settings = options || {};
    const row = utils.el('div', 'wm-chat__msg wm-chat__msg--' + from);

    const bubble = utils.el('div', 'wm-chat__bubble');
    // textContent + CSS white-space keeps line breaks without HTML injection.
    bubble.textContent = text;

    const time = utils.el('span', 'wm-chat__time', formatTime(timestamp || Date.now()));

    row.append(bubble, time);
    messagesEl.appendChild(row);

    if (settings.store !== false) recordMessage(from, text);
    scrollToBottom();
    return row;
  }

  function scrollToBottom() {
    window.requestAnimationFrame(() => {
      messagesEl.scrollTo({
        top: messagesEl.scrollHeight,
        behavior: prefersReducedMotion ? 'auto' : 'smooth'
      });
    });
  }

  /** Shows the animated typing indicator; returns a remover. */
  function showTyping() {
    const row = utils.el('div', 'wm-chat__msg wm-chat__msg--bot wm-chat__typing-row');
    const bubble = utils.el('div', 'wm-chat__bubble wm-chat__typing');
    bubble.setAttribute('aria-label', 'Assistant is typing');
    bubble.innerHTML = '<span></span><span></span><span></span>';
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollToBottom();
    return () => row.remove();
  }

  /** Renders the quick-action buttons under the welcome message. */
  function addQuickActions() {
    const wrap = utils.el('div', 'wm-chat__quick');
    intents.QUICK_ACTIONS.forEach((action) => {
      const button = utils.el('button', 'wm-chat__chip', action.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        wrap.remove();
        handleUserMessage(action.message);
      });
      wrap.appendChild(button);
    });
    messagesEl.appendChild(wrap);
    scrollToBottom();
  }

  /* ── Intent context helpers ───────────────────────────────── */

  /** Loads categories once so slug-based filters use real ids. */
  async function getCategoryMap() {
    if (categoryMap) return categoryMap;
    categoryMap = {};
    try {
      const response = await WM.api.get('/api/categories');
      (response.data || []).forEach((category) => {
        categoryMap[category.slug] = category.id;
      });
    } catch (error) {
      /* Fall back to an unfiltered vehicles page. */
    }
    return categoryMap;
  }

  const ctx = {
    say: (text) => addMessage('bot', text),

    go: (url) => {
      // Small delay so the visitor can read the reply before the page changes.
      window.setTimeout(() => { window.location.href = url; }, 700);
    },

    categoryUrl: (slug) => {
      const id = categoryMap && categoryMap[slug];
      return id ? 'vehicles.html?category=' + id : 'vehicles.html';
    },

    /** Scrolls to a selector on this page; returns false when absent. */
    scrollTo: (selector) => {
      const target = document.querySelector(selector);
      if (!target) return false;
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
      return true;
    },

    /** Scrolls if the section is on this page, otherwise navigates to it. */
    scrollOrGo: (selector, url) => {
      if (!ctx.scrollTo(selector)) ctx.go(url);
    },

    openLightbox: () => {
      const image = document.querySelector('.gallery__img');
      if (image) {
        image.click();
      } else {
        addMessage('bot', 'Open any vehicle first, then I can zoom into its photos for you.');
      }
    },

    /** Lists the lowest-priced vehicles currently listed. */
    showBudgetVehicles: async () => {
      try {
        const response = await WM.api.get('/api/vehicles?limit=50');
        const vehicles = (response.data.vehicles || [])
          .slice()
          .sort((a, b) => Number(a.price) - Number(b.price))
          .slice(0, 3);

        if (!vehicles.length) {
          addMessage('bot', 'There are no vehicles listed right now — please check back soon.');
          return;
        }

        const lines = vehicles.map(
          (v) => '• ' + v.title + ' — ' + utils.formatPKR(v.price)
        );
        addMessage('bot', 'Here are our most affordable vehicles right now:\n\n'
          + lines.join('\n') + '\n\nOpening the full list so you can compare…');
        ctx.go('vehicles.html');
      } catch (error) {
        addMessage('bot', 'I could not load prices just now. Opening the vehicles page instead…');
        ctx.go('vehicles.html');
      }
    }
  };

  /* ── Conversation ─────────────────────────────────────────── */

  async function handleUserMessage(text) {
    const message = String(text).trim();
    if (!message) return;

    addMessage('user', message);
    inputEl.value = '';

    await getCategoryMap();

    const stopTyping = showTyping();
    const delay = prefersReducedMotion
      ? 0
      : TYPING_MIN + Math.random() * (TYPING_MAX - TYPING_MIN);

    window.setTimeout(async () => {
      stopTyping();

      const intent = intents.match(message);

      if (!intent) {
        addMessage('bot', intents.FALLBACK);
        return;
      }

      if (intent.reply) {
        addMessage('bot', typeof intent.reply === 'function' ? intent.reply(ctx) : intent.reply);
      }
      if (intent.action) {
        try {
          await intent.action(ctx);
        } catch (error) {
          addMessage('bot', 'Sorry, I could not do that just now.');
        }
      }
    }, delay);
  }

  /* ── Panel ────────────────────────────────────────────────── */

  function openPanel() {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    // Next frame so the CSS transition runs from the closed state.
    window.requestAnimationFrame(() => panel.classList.add('is-open'));
    document.querySelector('.wm-fab').setAttribute('aria-expanded', 'true');
    inputEl.focus();
    scrollToBottom();
  }

  function closePanel() {
    if (!isOpen) return;
    isOpen = false;
    panel.classList.remove('is-open');
    document.querySelector('.wm-fab').setAttribute('aria-expanded', 'false');
    document.querySelector('.wm-fab').focus();
    window.setTimeout(() => { if (!isOpen) panel.hidden = true; }, 220);
  }

  function buildPanel() {
    panel = utils.el('section', 'wm-chat');
    panel.id = 'wmAssistant';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'WheelMart AI Assistant');

    // ── Header ──
    const header = utils.el('header', 'wm-chat__head');

    const identity = utils.el('div', 'wm-chat__identity');
    const avatar = utils.el('span', 'wm-chat__avatar');
    avatar.textContent = '🤖';
    avatar.setAttribute('aria-hidden', 'true');

    const titles = utils.el('div');
    titles.append(
      utils.el('h3', '', 'WheelMart AI Assistant'),
      utils.el('p', 'wm-chat__status', 'Online')
    );
    identity.append(avatar, titles);

    const controls = utils.el('div', 'wm-chat__controls');

    const minimise = utils.el('button', 'wm-chat__ctrl', '—');
    minimise.type = 'button';
    minimise.title = 'Minimise';
    minimise.setAttribute('aria-label', 'Minimise assistant');
    minimise.addEventListener('click', closePanel);

    const close = utils.el('button', 'wm-chat__ctrl', '✕');
    close.type = 'button';
    close.title = 'Close';
    close.setAttribute('aria-label', 'Close assistant');
    close.addEventListener('click', () => {
      closePanel();
      // Closing clears the transcript; minimising keeps it.
      try { window.sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      messagesEl.innerHTML = '';
      renderWelcome();
    });

    controls.append(minimise, close);
    header.append(identity, controls);

    // ── Messages ──
    messagesEl = utils.el('div', 'wm-chat__msgs');
    messagesEl.setAttribute('role', 'log');
    messagesEl.setAttribute('aria-live', 'polite');

    // ── Composer ──
    const composer = utils.el('form', 'wm-chat__composer');
    composer.noValidate = true;

    inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'wm-chat__input';
    inputEl.placeholder = 'Ask me anything…';
    inputEl.maxLength = 200;
    inputEl.autocomplete = 'off';
    inputEl.setAttribute('aria-label', 'Type your message');

    const send = utils.el('button', 'wm-chat__send');
    send.type = 'submit';
    send.setAttribute('aria-label', 'Send message');
    send.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>';

    // Enter submits (the form's native behaviour).
    composer.addEventListener('submit', (event) => {
      event.preventDefault();
      handleUserMessage(inputEl.value);
    });

    composer.append(inputEl, send);
    panel.append(header, messagesEl, composer);
    document.body.appendChild(panel);
  }

  function renderWelcome() {
    addMessage(
      'bot',
      '👋 Welcome to WheelMart!\n\n'
      + "I'm your virtual assistant. I can help you browse vehicles, answer questions, "
      + 'search inventory, and guide you around the website.\n\nHow can I help you today?',
      Date.now(),
      { store: false }
    );
    addQuickActions();
  }

  /** Replays this session's transcript, or shows the welcome message. */
  function restore() {
    const history = loadHistory();
    if (!history.length) {
      renderWelcome();
      return;
    }
    history.forEach((entry) => addMessage(entry.from, entry.text, entry.at, { store: false }));
  }

  function buildButton() {
    const fab = utils.el('button', 'wm-fab');
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Open the WheelMart AI Assistant');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-controls', 'wmAssistant');
    fab.innerHTML =
      '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<rect x="4" y="7.5" width="16" height="12" rx="3.5"/>'
      + '<path d="M12 3.2v4.3M9.5 3.2h5"/>'
      + '<circle cx="9" cy="13" r="1.35" fill="currentColor" stroke="none"/>'
      + '<circle cx="15" cy="13" r="1.35" fill="currentColor" stroke="none"/>'
      + '<path d="M9.5 16.6h5"/><path d="M2 12v3M22 12v3"/></svg>';

    fab.addEventListener('click', () => (isOpen ? closePanel() : openPanel()));
    document.body.appendChild(fab);
  }

  function init() {
    // The assistant is for visitors, not the admin panel.
    if (window.location.pathname.indexOf('/admin/') !== -1) return;
    if (!intents) return;

    buildButton();
    buildPanel();
    restore();

    // ESC closes the panel from anywhere.
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen) closePanel();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
