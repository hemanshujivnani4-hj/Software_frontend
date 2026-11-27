import { escapeHtml } from '../qr.js';

export function renderExploreView(container, state, actions) {
  const { overview, events, categories, filters, myRegistrations } = state;
  const registeredEventIds = new Set((myRegistrations || []).map((r) => r.event_id));
  const uniqueDays = Array.from(new Set((state.allEvents || events).map((e) => e.day_number))).sort(
    (a, b) => a - b
  );

  const catList = ['All', ...(categories || [])];

  container.innerHTML = `
    <section class="hero">
      <div>
        <span class="hero-eyebrow">TechFest &rsquo;26 &bull; Nov 27&ndash;29 &bull; Apex Institute of Technology</span>
        <h1>Build, Compete &amp; Ship at CollegeTech Fest</h1>
        <p>
          Explore hackathons, autonomous robotics, cloud workshops, esports tournaments, and coding challenges.
          Grab instant digital passes with scannable gate QR codes.
        </p>
      </div>
      <div class="hero-stats">
        <div class="hero-stat">
          <span class="value">${overview?.total_events ?? events.length}</span>
          <span class="label">Total Events</span>
        </div>
        <div class="hero-stat">
          <span class="value">${overview?.open_events ?? 0}</span>
          <span class="label">Open for Registration</span>
        </div>
        <div class="hero-stat">
          <span class="value">${overview?.total_registrations ?? 0}</span>
          <span class="label">Passes Issued</span>
        </div>
        <div class="hero-stat">
          <span class="value">${overview?.total_days ?? 3} Days</span>
          <span class="label">Festival Schedule</span>
        </div>
      </div>
    </section>

    <section class="filter-bar">
      <div class="filter-controls">
        <input
          id="filter-search"
          class="input"
          type="search"
          placeholder="Search events, venues, or topics..."
          value="${escapeHtml(filters.search)}"
        />
        <select id="filter-day" class="select" aria-label="Filter by day">
          <option value="all" ${filters.day === 'all' ? 'selected' : ''}>All Fest Days</option>
          ${uniqueDays
            .map(
              (d) =>
                `<option value="${d}" ${String(filters.day) === String(d) ? 'selected' : ''}>Day ${d}</option>`
            )
            .join('')}
        </select>
        <select id="filter-status" class="select" aria-label="Filter by status">
          <option value="all" ${filters.status === 'all' ? 'selected' : ''}>All Statuses</option>
          <option value="open" ${filters.status === 'open' ? 'selected' : ''}>Open Only</option>
          <option value="completed" ${filters.status === 'completed' ? 'selected' : ''}>Completed</option>
          <option value="closed" ${filters.status === 'closed' ? 'selected' : ''}>Closed</option>
        </select>
      </div>
      <div class="category-pills" role="group" aria-label="Category filter">
        ${catList
          .map((cat) => {
            const val = cat === 'All' ? 'all' : cat;
            const active = filters.category.toLowerCase() === val.toLowerCase();
            return `<button type="button" class="pill ${active ? 'active' : ''}" data-category="${escapeHtml(val)}">${escapeHtml(cat)}</button>`;
          })
          .join('')}
      </div>
    </section>

    ${
      events.length === 0
        ? `<div class="empty-state">
            <h3>No events match your filters</h3>
            <p>Try clearing your search query or selecting &ldquo;All&rdquo; categories.</p>
          </div>`
        : `<section class="events-grid">
            ${events.map((ev) => renderEventCard(ev, registeredEventIds.has(ev.id))).join('')}
          </section>`
    }
  `;

  const searchInput = container.querySelector('#filter-search');
  let searchTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const val = e.target.value;
    searchTimer = setTimeout(() => actions.updateFilter({ search: val }), 220);
  });

  container.querySelector('#filter-day').addEventListener('change', (e) => {
    actions.updateFilter({ day: e.target.value });
  });

  container.querySelector('#filter-status').addEventListener('change', (e) => {
    actions.updateFilter({ status: e.target.value });
  });

  container.querySelectorAll('.pill[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.updateFilter({ category: btn.dataset.category });
    });
  });

  container.querySelectorAll('[data-detail-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.openEventDetail(Number(btn.dataset.detailId));
    });
  });

  container.querySelectorAll('[data-register-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.openRegisterModal(Number(btn.dataset.registerId));
    });
  });
}

function renderEventCard(ev, isRegistered) {
  const fillPct = ev.capacity > 0 ? Math.min(100, Math.round((ev.registered_count / ev.capacity) * 100)) : 0;
  const fillClass = fillPct >= 100 ? 'full' : fillPct >= 75 ? 'warn' : '';
  const isFull = ev.seats_left <= 0;

  let ctaHtml = '';
  if (isRegistered) {
    ctaHtml = `<button type="button" class="btn btn-success" disabled>Registered &check;</button>`;
  } else if (ev.status !== 'open') {
    ctaHtml = `<button type="button" class="btn" disabled>${escapeHtml(ev.status.toUpperCase())}</button>`;
  } else if (isFull) {
    ctaHtml = `<button type="button" class="btn" disabled>Sold Out</button>`;
  } else {
    ctaHtml = `<button type="button" class="btn btn-primary" data-register-id="${ev.id}">Register</button>`;
  }

  return `
    <article class="card event-card">
      <div class="event-card-top">
        <span class="badge badge-category">${escapeHtml(ev.category)}</span>
        <span class="badge badge-${escapeHtml(ev.status)}">${escapeHtml(ev.status.toUpperCase())}</span>
      </div>
      <h3 class="event-title">${escapeHtml(ev.title)}</h3>
      <p class="event-desc">${escapeHtml(ev.description)}</p>
      <div class="event-meta">
        <span>&#128197; ${escapeHtml(ev.date_label)} &bull; ${escapeHtml(ev.start_time)}&ndash;${escapeHtml(ev.end_time)}</span>
        <span>&#128205; ${escapeHtml(ev.venue)}</span>
      </div>
      <div class="event-tags">
        <span class="mini-tag">${ev.is_team_event ? `Team (${ev.min_team_size}&ndash;${ev.max_team_size})` : 'Solo Entry'}</span>
        <span class="mini-tag">${ev.fee === 0 ? 'Free Entry' : `Fee: &#8377;${ev.fee}`}</span>
        ${ev.prize_pool ? `<span class="mini-tag">&#127942; ${escapeHtml(ev.prize_pool)}</span>` : ''}
      </div>
      <div class="capacity-wrap">
        <div class="capacity-row">
          <span>${ev.registered_count} / ${ev.capacity} filled</span>
          <span>${ev.seats_left} seats left</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${fillClass}" style="width: ${fillPct}%"></div>
        </div>
      </div>
      <div class="event-actions">
        <button type="button" class="btn" data-detail-id="${ev.id}">Details</button>
        ${ctaHtml}
      </div>
    </article>
  `;
}
