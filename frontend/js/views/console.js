import { escapeHtml } from '../qr.js';

export function renderConsoleView(container, state, actions) {
  const { user, stats, consoleTab, allRegistrations, allEvents, announcements, results } = state;

  if (!user || (user.role !== 'organizer' && user.role !== 'admin')) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>Organizer / Admin Access Required</h2>
        <p>Sign in with an Organizer or Admin account to access analytics, gate check-ins, event management, and publishing tools.</p>
        <button type="button" class="btn btn-primary" id="console-signin-btn">Sign In</button>
      </div>
    `;
    container.querySelector('#console-signin-btn').addEventListener('click', () => actions.openAuthModal());
    return;
  }

  const tabs = [
    { id: 'checkin', label: 'Gate Check-In & Attendees' },
    { id: 'events', label: 'Manage Events' },
    { id: 'publish', label: 'Announcements & Winners' },
  ];

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>${user.role === 'admin' ? 'Admin' : 'Organizer'} Operations Console</h2>
        <p>Live fest analytics, pass verification, event CRUD, and official publishing</p>
      </div>
      <button type="button" class="btn btn-primary" id="console-new-event-btn">+ Create Event</button>
    </div>

    <section class="stats-grid">
      <div class="card stat-card">
        <span class="stat-label">Events</span>
        <div class="stat-value">${stats?.total_events ?? 0}</div>
        <span class="stat-sub">${stats?.open_events ?? 0} open &bull; ${stats?.total_capacity ?? 0} total seats</span>
      </div>
      <div class="card stat-card">
        <span class="stat-label">Registrations</span>
        <div class="stat-value">${stats?.total_registrations ?? 0}</div>
        <span class="stat-sub">${stats?.checked_in_count ?? 0} checked in at gate</span>
      </div>
      <div class="card stat-card">
        <span class="stat-label">Check-In Rate</span>
        <div class="stat-value">${stats?.check_in_rate ?? 0}%</div>
        <span class="stat-sub">Verified gate attendance</span>
      </div>
      <div class="card stat-card">
        <span class="stat-label">Confirmed Entry Fees</span>
        <div class="stat-value">&#8377;${Number(stats?.confirmed_revenue ?? 0).toLocaleString()}</div>
        <span class="stat-sub">Confirmed paid passes</span>
      </div>
    </section>

    <div class="subtabs">
      ${tabs
        .map(
          (t) => `
          <button type="button" class="pill ${consoleTab === t.id ? 'active' : ''}" data-console-tab="${t.id}">
            ${escapeHtml(t.label)}
          </button>
        `
        )
        .join('')}
    </div>

    <div id="console-tab-body"></div>
  `;

  container.querySelector('#console-new-event-btn').addEventListener('click', () => {
    actions.openEventFormModal(null);
  });

  container.querySelectorAll('[data-console-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setConsoleTab(btn.dataset.consoleTab);
    });
  });

  const tabBody = container.querySelector('#console-tab-body');
  if (consoleTab === 'events') {
    renderEventsManager(tabBody, allEvents || [], actions);
  } else if (consoleTab === 'publish') {
    renderPublishManager(tabBody, { allEvents: allEvents || [], announcements: announcements || [], results: results || [] }, actions);
  } else {
    renderCheckinManager(tabBody, state, allRegistrations || [], allEvents || [], actions);
  }
}

function renderCheckinManager(container, state, registrations, events, actions) {
  const filters = state.consoleRegFilters || { event_id: 'all', checked_in: 'all', search: '' };
  const feedback = state.checkinFeedback;

  container.innerHTML = `
    <section class="card console-panel">
      <h3 style="margin: 0 0 0.65rem;">Quick Gate Check-In by Pass Code</h3>
      <form id="quick-checkin-form" class="checkin-bar">
        <input
          id="quick-pass-input"
          class="input"
          type="text"
          placeholder="Enter pass code e.g. CTFMS-HK1024"
          required
        />
        <button type="submit" class="btn btn-primary">Verify &amp; Check In</button>
      </form>
      ${
        feedback
          ? `<div class="alert ${feedback.ok ? 'alert-success' : 'alert-danger'}">${escapeHtml(feedback.text)}</div>`
          : ''
      }
    </section>

    <section class="card console-panel">
      <div class="section-header" style="margin-bottom: 0.75rem;">
        <div>
          <h3 style="margin: 0;">Attendee Directory (${registrations.length})</h3>
        </div>
      </div>

      <div class="filter-controls" style="margin-bottom: 0.9rem;">
        <input
          id="reg-search"
          class="input"
          type="search"
          placeholder="Search pass code, participant, team, email..."
          value="${escapeHtml(filters.search)}"
        />
        <select id="reg-event-filter" class="select">
          <option value="all">All Events</option>
          ${events
            .map(
              (ev) =>
                `<option value="${ev.id}" ${String(filters.event_id) === String(ev.id) ? 'selected' : ''}>${escapeHtml(ev.title)}</option>`
            )
            .join('')}
        </select>
        <select id="reg-status-filter" class="select">
          <option value="all" ${filters.checked_in === 'all' ? 'selected' : ''}>All Check-In States</option>
          <option value="1" ${filters.checked_in === '1' ? 'selected' : ''}>Checked In Only</option>
          <option value="0" ${filters.checked_in === '0' ? 'selected' : ''}>Pending Check-In</option>
        </select>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pass Code</th>
              <th>Participant / Team</th>
              <th>Event</th>
              <th>Payment</th>
              <th>Gate Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              registrations.length === 0
                ? `<tr><td colspan="6" style="text-align:center; color: var(--text-soft);">No matching registrations found.</td></tr>`
                : registrations
                    .map(
                      (r) => `
                      <tr>
                        <td><code>${escapeHtml(r.pass_code)}</code></td>
                        <td>
                          <strong>${escapeHtml(r.user_name)}</strong>
                          <div style="font-size:0.78rem; color: var(--text-soft);">
                            ${escapeHtml(r.user_email)}
                            ${r.team_name ? ` &bull; Team: ${escapeHtml(r.team_name)} (${r.team_members.length})` : ''}
                          </div>
                        </td>
                        <td>${escapeHtml(r.event_title)}</td>
                        <td><span class="mini-tag">${escapeHtml(r.payment_status.toUpperCase())}</span></td>
                        <td>
                          <span class="badge ${r.checked_in ? 'badge-open' : 'badge-important'}">
                            ${r.checked_in ? 'Checked In' : 'Pending'}
                          </span>
                        </td>
                        <td>
                          <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                            <button
                              type="button"
                              class="btn btn-sm ${r.checked_in ? '' : 'btn-success'}"
                              data-toggle-checkin="${r.id}"
                              data-next="${!r.checked_in}"
                            >
                              ${r.checked_in ? 'Undo' : 'Check In'}
                            </button>
                            <button type="button" class="btn btn-sm btn-danger" data-delete-reg="${r.id}">Remove</button>
                          </div>
                        </td>
                      </tr>
                    `
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>
  `;

  container.querySelector('#quick-checkin-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = container.querySelector('#quick-pass-input').value.trim();
    if (code) actions.checkinByCode(code);
  });

  let regTimer;
  container.querySelector('#reg-search').addEventListener('input', (e) => {
    clearTimeout(regTimer);
    const val = e.target.value;
    regTimer = setTimeout(() => actions.updateConsoleRegFilters({ search: val }), 220);
  });
  container.querySelector('#reg-event-filter').addEventListener('change', (e) => {
    actions.updateConsoleRegFilters({ event_id: e.target.value });
  });
  container.querySelector('#reg-status-filter').addEventListener('change', (e) => {
    actions.updateConsoleRegFilters({ checked_in: e.target.value });
  });

  container.querySelectorAll('[data-toggle-checkin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.toggleCheckin(Number(btn.dataset.toggleCheckin), btn.dataset.next === 'true');
    });
  });

  container.querySelectorAll('[data-delete-reg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.deleteRegistrationAdmin(Number(btn.dataset.deleteReg));
    });
  });
}

function renderEventsManager(container, events, actions) {
  container.innerHTML = `
    <section class="card console-panel">
      <div class="section-header" style="margin-bottom: 0.75rem;">
        <div>
          <h3 style="margin: 0;">Event Catalog (${events.length})</h3>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="inline-new-event">+ Add Event</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Event</th>
              <th>Schedule</th>
              <th>Type / Fee</th>
              <th>Capacity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${events
              .map(
                (ev) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(ev.title)}</strong>
                    <div style="font-size:0.78rem; color: var(--text-soft);">${escapeHtml(ev.category)} &bull; ${escapeHtml(ev.venue)}</div>
                  </td>
                  <td>
                    <div>${escapeHtml(ev.date_label)}</div>
                    <div style="font-size:0.78rem; color: var(--text-soft);">${escapeHtml(ev.start_time)}&ndash;${escapeHtml(ev.end_time)}</div>
                  </td>
                  <td>
                    ${ev.is_team_event ? `Team (${ev.min_team_size}-${ev.max_team_size})` : 'Solo'}
                    &bull; ${ev.fee === 0 ? 'Free' : `&#8377;${ev.fee}`}
                  </td>
                  <td>${ev.registered_count} / ${ev.capacity}</td>
                  <td><span class="badge badge-${escapeHtml(ev.status)}">${escapeHtml(ev.status.toUpperCase())}</span></td>
                  <td>
                    <div style="display:flex; gap:0.35rem;">
                      <button type="button" class="btn btn-sm" data-edit-event="${ev.id}">Edit</button>
                      <button type="button" class="btn btn-sm btn-danger" data-delete-event="${ev.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  container.querySelector('#inline-new-event').addEventListener('click', () => {
    actions.openEventFormModal(null);
  });
  container.querySelectorAll('[data-edit-event]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ev = events.find((e) => e.id === Number(btn.dataset.editEvent));
      if (ev) actions.openEventFormModal(ev);
    });
  });
  container.querySelectorAll('[data-delete-event]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.deleteEvent(Number(btn.dataset.deleteEvent));
    });
  });
}

function renderPublishManager(container, { allEvents, announcements, results }, actions) {
  container.innerHTML = `
    <div class="split-layout">
      <section class="card console-panel">
        <h3 style="margin: 0 0 0.75rem;">Broadcast Announcement</h3>
        <form id="announce-form" class="form-grid" style="margin-bottom: 1.2rem;">
          <div class="field">
            <label for="ann-title">Title</label>
            <input id="ann-title" class="input" required placeholder="e.g. Robotics Arena Calibration Open" />
          </div>
          <div class="field">
            <label for="ann-priority">Priority</label>
            <select id="ann-priority" class="select">
              <option value="info">Info</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div class="field">
            <label for="ann-msg">Message</label>
            <textarea id="ann-msg" class="textarea" rows="3" required placeholder="Share instructions, timing updates, or venue alerts..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Broadcast Announcement</button>
        </form>

        <h4 style="margin: 0 0 0.5rem;">Active Announcements (${announcements.length})</h4>
        <div class="feed-list">
          ${announcements
            .map(
              (a) => `
              <div class="card" style="padding: 0.75rem; display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem;">
                <div>
                  <span class="badge badge-${escapeHtml(a.priority)}">${escapeHtml(a.priority.toUpperCase())}</span>
                  <strong style="display:block; margin-top:0.25rem;">${escapeHtml(a.title)}</strong>
                  <small style="color: var(--text-soft);">${escapeHtml(a.message)}</small>
                </div>
                <button type="button" class="btn btn-sm btn-danger" data-delete-ann="${a.id}">Delete</button>
              </div>
            `
            )
            .join('')}
        </div>
      </section>

      <section class="card console-panel">
        <h3 style="margin: 0 0 0.75rem;">Publish Event Winner</h3>
        <form id="result-form" class="form-grid" style="margin-bottom: 1.2rem;">
          <div class="form-row-2">
            <div class="field">
              <label for="res-event">Event</label>
              <select id="res-event" class="select" required>
                ${allEvents.map((ev) => `<option value="${ev.id}">${escapeHtml(ev.title)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="res-pos">Podium Position</label>
              <select id="res-pos" class="select" required>
                <option value="1">1st Place (Gold)</option>
                <option value="2">2nd Place (Silver)</option>
                <option value="3">3rd Place (Bronze)</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="res-winner">Winner / Team Name</label>
              <input id="res-winner" class="input" required placeholder="e.g. Neural Sparks" />
            </div>
            <div class="field">
              <label for="res-college">College</label>
              <input id="res-college" class="input" placeholder="e.g. Apex Institute of Technology" />
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="res-score">Score / Metric</label>
              <input id="res-score" class="input" placeholder="e.g. 96.5 / 100" />
            </div>
            <div class="field">
              <label for="res-prize">Prize Note</label>
              <input id="res-prize" class="input" placeholder="e.g. ₹40,000 + Trophy" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Publish Result</button>
        </form>

        <h4 style="margin: 0 0 0.5rem;">Published Podium Entries (${results.length})</h4>
        <div class="feed-list">
          ${results
            .map(
              (r) => `
              <div class="card" style="padding: 0.75rem; display:flex; justify-content:space-between; align-items:center; gap:0.75rem;">
                <div>
                  <strong>#${r.position} ${escapeHtml(r.participant_or_team)}</strong>
                  <div style="font-size:0.78rem; color: var(--text-soft);">
                    ${escapeHtml(r.event_title)} ${r.score ? `&bull; ${escapeHtml(r.score)}` : ''}
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-danger" data-delete-res="${r.id}">Remove</button>
              </div>
            `
            )
            .join('')}
        </div>
      </section>
    </div>
  `;

  container.querySelector('#announce-form').addEventListener('submit', (e) => {
    e.preventDefault();
    actions.createAnnouncement({
      title: container.querySelector('#ann-title').value.trim(),
      priority: container.querySelector('#ann-priority').value,
      message: container.querySelector('#ann-msg').value.trim(),
    });
  });

  container.querySelector('#result-form').addEventListener('submit', (e) => {
    e.preventDefault();
    actions.createResult({
      event_id: Number(container.querySelector('#res-event').value),
      position: Number(container.querySelector('#res-pos').value),
      participant_or_team: container.querySelector('#res-winner').value.trim(),
      college: container.querySelector('#res-college').value.trim(),
      score: container.querySelector('#res-score').value.trim(),
      prize_note: container.querySelector('#res-prize').value.trim(),
    });
  });

  container.querySelectorAll('[data-delete-ann]').forEach((btn) => {
    btn.addEventListener('click', () => actions.deleteAnnouncement(Number(btn.dataset.deleteAnn)));
  });
  container.querySelectorAll('[data-delete-res]').forEach((btn) => {
    btn.addEventListener('click', () => actions.deleteResult(Number(btn.dataset.deleteRes)));
  });
}
