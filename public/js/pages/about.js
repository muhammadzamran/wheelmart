/**
 * WheelMart — About page.
 *
 * Renders the team section from the database (GET /api/team). Only active
 * members are returned by the API, already sorted by display order, so the
 * admin controls both who appears and in what sequence.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  /** Initials fallback when a member has no photo yet. */
  function initialsFor(name) {
    return name.split(' ').filter(Boolean)
      .map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  }

  /** Builds a labelled, clickable profile link. */
  function socialLink(url, label, svg) {
    const link = utils.el('a', 'team-card__social');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.title = label;
    link.setAttribute('aria-label', label);
    link.innerHTML = svg;
    return link;
  }

  const ICONS = {
    linkedin: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.4 2H3.6A1.6 1.6 0 0 0 2 3.6v16.8A1.6 1.6 0 0 0 3.6 22h16.8a1.6 1.6 0 0 0 1.6-1.6V3.6A1.6 1.6 0 0 0 20.4 2zM8.1 18.7H5.2V9.7h2.9v9zM6.6 8.5a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4zm12.1 10.2h-2.9v-4.4c0-1.1 0-2.4-1.5-2.4s-1.7 1.1-1.7 2.3v4.5H9.7v-9h2.8v1.2h.1a3.1 3.1 0 0 1 2.8-1.5c3 0 3.5 2 3.5 4.5v4.8z"/></svg>',
    github: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.8A10.4 10.4 0 0 0 8.7 22.1c.5.1.7-.2.7-.5v-1.9c-2.9.6-3.5-1.3-3.5-1.3-.5-1.2-1.1-1.5-1.1-1.5-1-.6.1-.6.1-.6 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.5 1.1 3.1.9.1-.7.4-1.1.7-1.4-2.3-.3-4.8-1.2-4.8-5.2 0-1.1.4-2 1.1-2.8-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 2.9 1.1a10 10 0 0 1 5.2 0c2-1.4 2.9-1.1 2.9-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.8 0 4-2.5 4.9-4.8 5.2.4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10.4 10.4 0 0 0 12 1.8z"/></svg>',
    email: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    phone: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .3 1.9.6 2.8a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.5 2.8.6a2 2 0 0 1 1.7 2z"/></svg>'
  };

  function buildCard(member) {
    const card = utils.el('article', 'team-card reveal');

    // ── Photo or initials ──
    const media = utils.el('div', 'team-card__media');
    if (member.photo) {
      const img = document.createElement('img');
      img.src = WM.config.API_BASE + member.photo;
      img.alt = member.name;
      img.loading = 'lazy';
      media.appendChild(img);
    } else {
      media.appendChild(utils.el('span', 'team-card__initials', initialsFor(member.name)));
    }

    const body = utils.el('div', 'team-card__body');
    body.append(
      utils.el('h3', '', member.name),
      utils.el('p', 'team-card__role', member.position)
    );

    if (member.bio) body.appendChild(utils.el('p', 'team-card__bio', member.bio));

    // ── Contact + profile links ──
    const socials = utils.el('div', 'team-card__socials');
    if (member.linkedin_url) {
      socials.appendChild(socialLink(member.linkedin_url, member.name + ' on LinkedIn', ICONS.linkedin));
    }
    if (member.github_url) {
      socials.appendChild(socialLink(member.github_url, member.name + ' on GitHub', ICONS.github));
    }
    if (member.email) {
      // Gmail compose works without a desktop mail client configured.
      socials.appendChild(socialLink(
        'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(member.email),
        'Email ' + member.name,
        ICONS.email
      ));
    }
    if (member.phone) {
      socials.appendChild(socialLink(
        'tel:' + member.phone.replace(/\s+/g, ''),
        'Call ' + member.name,
        ICONS.phone
      ));
    }
    if (socials.children.length) body.appendChild(socials);

    card.append(media, body);
    return card;
  }

  async function loadTeam() {
    const section = document.getElementById('teamSection');
    const grid = document.getElementById('teamGrid');
    if (!section || !grid) return;

    try {
      const response = await WM.api.get('/api/team');
      const team = response.data || [];

      // Nothing to show: leave the section hidden rather than render an
      // empty heading.
      if (!team.length) return;

      grid.innerHTML = '';
      team.forEach((member) => grid.appendChild(buildCard(member)));

      section.hidden = false;
      WM.ui.initReveals();
    } catch (error) {
      // The rest of the About page is static content and must still render,
      // so a failed team fetch simply leaves the section hidden.
    }
  }

  document.addEventListener('DOMContentLoaded', loadTeam);
})();
