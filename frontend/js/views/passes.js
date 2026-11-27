import { escapeHtml, renderPassQrSvg } from '../qr.js';

export function renderPassesView(container, state, actions) {
  const { user, myRegistrations } = state;

  if (!user) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>Sign in to view your Digital Passes</h2>
        <p>Your unique CTFMS-XXXXXX gate passes, QR codes, and team rosters appear here.</p>
        <button type="button" class="btn btn-primary" id="passes-signin-btn">Sign In / Demo Login</button>
      </div>
    `;
    container.querySelector('#passes-signin-btn').addEventListener('click', () => actions.openAuthModal());
    return;
  }

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>My Digital Event Passes</h2>
        <p>Present your QR pass at the event gate for instant check-in</p>
      </div>
      <button type="button" class="btn" id="browse-more-btn">Explore More Events</button>
    </div>

    ${
      !myRegistrations || myRegistrations.length === 0
        ? `<div class="empty-state">
            <h3>No passes yet</h3>
            <p>Register for any hackathon, workshop, robotics, or esports event to generate your digital pass.</p>
          </div>`
        : `<section class="passes-grid">
            ${myRegistrations
              .map(
                (reg) => `
                <article class="card pass-card">
                  <div class="pass-header">
                    <div>
                      <span class="badge" style="background: rgba(255,255,255,0.18); color: #fff;">${escapeHtml(reg.event_category)}</span>
                      <h3>${escapeHtml(reg.event_title)}</h3>
                    </div>
                    <span class="badge ${reg.checked_in ? 'badge-open' : 'badge-important'}">
                      ${reg.checked_in ? 'CHECKED IN' : 'PENDING GATE'}
                    </span>
                  </div>
                  <div class="pass-body">
                    <div>
                      <div class="pass-code-box">${escapeHtml(reg.pass_code)}</div>
                      <div class="pass-details">
                        <span><strong>Date:</strong> ${escapeHtml(reg.event_date_label)}</span>
                        <span><strong>Time:</strong> ${escapeHtml(reg.event_start_time)} &ndash; ${escapeHtml(reg.event_end_time)}</span>
                        <span><strong>Venue:</strong> ${escapeHtml(reg.event_venue)}</span>
                        <span><strong>Payment:</strong> ${escapeHtml(reg.payment_status.toUpperCase())}</span>
                        ${
                          reg.team_name
                            ? `<span><strong>Team:</strong> ${escapeHtml(reg.team_name)} (${escapeHtml((reg.team_members || []).join(', '))})</span>`
                            : `<span><strong>Entry:</strong> Solo Participant</span>`
                        }
                        ${
                          reg.checked_in && reg.checked_in_at
                            ? `<span><strong>Verified At:</strong> ${escapeHtml(reg.checked_in_at)}</span>`
                            : ''
                        }
                      </div>
                    </div>
                    <div class="qr-frame">
                      ${renderPassQrSvg(reg.pass_code, 98)}
                    </div>
                  </div>
                  <div class="pass-footer">
                    <button type="button" class="btn btn-sm btn-primary" data-print-reg="${reg.id}">
                      Print / View Ticket
                    </button>
                    ${
                      reg.checked_in
                        ? `<span class="mini-tag">Gate Verified</span>`
                        : `<button type="button" class="btn btn-sm btn-danger" data-cancel-reg="${reg.id}">
                            Cancel Registration
                          </button>`
                    }
                  </div>
                </article>
              `
              )
              .join('')}
          </section>`
    }
  `;

  container.querySelector('#browse-more-btn')?.addEventListener('click', () => {
    actions.navigate('explore');
  });

  container.querySelectorAll('[data-print-reg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const reg = myRegistrations.find((r) => r.id === Number(btn.dataset.printReg));
      if (reg) actions.openPrintPassModal(reg);
    });
  });

  container.querySelectorAll('[data-cancel-reg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.cancelRegistration(Number(btn.dataset.cancelReg));
    });
  });
}
