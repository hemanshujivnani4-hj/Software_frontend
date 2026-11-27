import { escapeHtml } from '../qr.js';

export function renderScheduleView(container, state, actions) {
  const { scheduleDays, announcements } = state;

  container.innerHTML = `
    <div class="split-layout">
      <section>
        <div class="section-header">
          <div>
            <h2>Festival Schedule</h2>
            <p>Day-by-day timeline across arenas, labs, and auditoriums</p>
          </div>
        </div>
        ${
          !scheduleDays || scheduleDays.length === 0
            ? `<div class="empty-state">No scheduled events published yet.</div>`
            : scheduleDays
                .map(
                  (day) => `
                  <div class="day-group">
                    <div class="day-banner">
                      <strong>${escapeHtml(day.date_label)}</strong>
                      <span class="badge badge-category">${day.events.length} events</span>
                    </div>
                    <div class="timeline-list">
                      ${day.events
                        .map(
                          (ev) => `
                          <div class="timeline-item">
                            <div class="timeline-time">${escapeHtml(ev.start_time)} &ndash; ${escapeHtml(ev.end_time)}</div>
                            <div class="timeline-body">
                              <h4>${escapeHtml(ev.title)}</h4>
                              <div class="timeline-sub">
                                <span class="badge badge-category">${escapeHtml(ev.category)}</span>
                                &nbsp;&bull;&nbsp; ${escapeHtml(ev.venue)}
                                &nbsp;&bull;&nbsp; ${ev.seats_left} seats left
                              </div>
                            </div>
                            <button type="button" class="btn btn-sm" data-detail-id="${ev.id}">View</button>
                          </div>
                        `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                )
                .join('')
        }
      </section>

      <aside>
        <div class="section-header">
          <div>
            <h2>Official Announcements</h2>
            <p>Live updates from fest coordinators</p>
          </div>
        </div>
        <div class="feed-list">
          ${
            !announcements || announcements.length === 0
              ? `<div class="empty-state">No announcements posted yet.</div>`
              : announcements
                  .map(
                    (a) => `
                    <article class="card announcement-card">
                      <div class="announcement-top">
                        <span class="badge badge-${escapeHtml(a.priority)}">${escapeHtml(a.priority.toUpperCase())}</span>
                        <span class="announcement-meta">${escapeHtml(a.created_at)}</span>
                      </div>
                      <h4>${escapeHtml(a.title)}</h4>
                      <p>${escapeHtml(a.message)}</p>
                      <div class="announcement-meta">
                        Posted by ${escapeHtml(a.author_name || 'Fest Desk')} (${escapeHtml(a.author_role || 'organizer')})
                      </div>
                    </article>
                  `
                  )
                  .join('')
          }
        </div>
      </aside>
    </div>
  `;

  container.querySelectorAll('[data-detail-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.openEventDetail(Number(btn.dataset.detailId));
    });
  });
}
