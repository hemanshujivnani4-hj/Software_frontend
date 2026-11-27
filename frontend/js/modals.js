import { escapeHtml, renderPassQrSvg } from './qr.js';

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

function openModalShell(title, bodyHtml, { large = false } = {}) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal ${large ? 'modal-lg' : ''}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${escapeHtml(title)}</h3>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body" id="modal-body-content">${bodyHtml}</div>
      </div>
    </div>
  `;

  root.querySelector('#modal-close-btn').addEventListener('click', closeModal);
  root.querySelector('#modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  return root.querySelector('#modal-body-content');
}

export function showAuthModal({ onLogin, onRegister }) {
  let mode = 'login';

  function render() {
    const body = openModalShell(mode === 'login' ? 'Sign In to CTFMS' : 'Create Student Account', `
      <div class="subtabs" style="margin-bottom: 1rem;">
        <button type="button" class="pill ${mode === 'login' ? 'active' : ''}" id="tab-login">Sign In</button>
        <button type="button" class="pill ${mode === 'register' ? 'active' : ''}" id="tab-register">Sign Up (Student)</button>
      </div>
      <div id="auth-error"></div>

      ${
        mode === 'login'
          ? `
          <form id="login-form" class="form-grid">
            <div class="field">
              <label for="login-email">Email</label>
              <input id="login-email" class="input" type="email" required placeholder="you@college.edu" />
            </div>
            <div class="field">
              <label for="login-password">Password</label>
              <input id="login-password" class="input" type="password" required placeholder="Enter password" />
            </div>
            <button type="submit" class="btn btn-primary">Sign In</button>
          </form>

          <div class="demo-box">
            <div class="demo-box-title">1-Click Demo Login</div>
            <div class="demo-buttons">
              <button type="button" class="demo-btn" data-demo-email="student@ctfms.edu">
                <strong>Student</strong>
                <small>student@ctfms.edu</small>
              </button>
              <button type="button" class="demo-btn" data-demo-email="organizer@ctfms.edu">
                <strong>Organizer</strong>
                <small>organizer@ctfms.edu</small>
              </button>
              <button type="button" class="demo-btn" data-demo-email="admin@ctfms.edu">
                <strong>Admin</strong>
                <small>admin@ctfms.edu</small>
              </button>
            </div>
          </div>
          `
          : `
          <form id="register-form" class="form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="reg-name">Full Name</label>
                <input id="reg-name" class="input" required placeholder="e.g. Aarav Joshi" />
              </div>
              <div class="field">
                <label for="reg-email">College Email</label>
                <input id="reg-email" class="input" type="email" required placeholder="aarav@college.edu" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="reg-pass">Password (min 6 chars)</label>
                <input id="reg-pass" class="input" type="password" minlength="6" required />
              </div>
              <div class="field">
                <label for="reg-phone">Phone</label>
                <input id="reg-phone" class="input" placeholder="+91-98..." />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="reg-college">College</label>
                <input id="reg-college" class="input" placeholder="Apex Institute of Technology" />
              </div>
              <div class="field">
                <label for="reg-dept">Department</label>
                <input id="reg-dept" class="input" placeholder="Computer Science" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Create Student Account</button>
          </form>
          `
      }
    `);

    body.querySelector('#tab-login').addEventListener('click', () => {
      mode = 'login';
      render();
    });
    body.querySelector('#tab-register').addEventListener('click', () => {
      mode = 'register';
      render();
    });

    const showErr = (msg) => {
      body.querySelector('#auth-error').innerHTML = `<div class="alert alert-danger">${escapeHtml(msg)}</div>`;
    };

    if (mode === 'login') {
      body.querySelector('#login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await onLogin({
            email: body.querySelector('#login-email').value.trim(),
            password: body.querySelector('#login-password').value,
          });
          closeModal();
        } catch (err) {
          showErr(err.message);
        }
      });

      body.querySelectorAll('[data-demo-email]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await onLogin({
              email: btn.dataset.demoEmail,
              password: 'DemoPass123!',
            });
            closeModal();
          } catch (err) {
            showErr(err.message);
          }
        });
      });
    } else {
      body.querySelector('#register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await onRegister({
            name: body.querySelector('#reg-name').value.trim(),
            email: body.querySelector('#reg-email').value.trim(),
            password: body.querySelector('#reg-pass').value,
            phone: body.querySelector('#reg-phone').value.trim(),
            college: body.querySelector('#reg-college').value.trim(),
            department: body.querySelector('#reg-dept').value.trim(),
          });
          closeModal();
        } catch (err) {
          showErr(err.message);
        }
      });
    }
  }

  render();
}

export function showEventDetailModal(event, { isRegistered, onOpenRegister }) {
  const body = openModalShell(event.title, `
    <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.8rem;">
      <span class="badge badge-category">${escapeHtml(event.category)}</span>
      <span class="badge badge-${escapeHtml(event.status)}">${escapeHtml(event.status.toUpperCase())}</span>
      <span class="mini-tag">${event.is_team_event ? `Team (${event.min_team_size}&ndash;${event.max_team_size} members)` : 'Solo Entry'}</span>
      <span class="mini-tag">${event.fee === 0 ? 'Free' : `Fee: &#8377;${event.fee}`}</span>
      ${event.prize_pool ? `<span class="mini-tag">&#127942; ${escapeHtml(event.prize_pool)}</span>` : ''}
    </div>

    <p style="margin-top:0;">${escapeHtml(event.description)}</p>

    <div class="card" style="padding: 0.9rem; background: var(--surface-alt); margin-bottom: 0.9rem;">
      <div class="event-meta" style="margin-bottom:0;">
        <span><strong>Schedule:</strong> ${escapeHtml(event.date_label)} &bull; ${escapeHtml(event.start_time)} &ndash; ${escapeHtml(event.end_time)}</span>
        <span><strong>Venue:</strong> ${escapeHtml(event.venue)}</span>
        <span><strong>Seats:</strong> ${event.registered_count} / ${event.capacity} (${event.seats_left} remaining)</span>
        <span><strong>Coordinator:</strong> ${escapeHtml(event.coordinator_name || 'Fest Desk')} ${event.coordinator_contact ? `(${escapeHtml(event.coordinator_contact)})` : ''}</span>
      </div>
    </div>

    ${
      event.rules
        ? `<div style="margin-bottom: 1rem;">
            <strong style="display:block; margin-bottom:0.25rem;">Rules &amp; Guidelines</strong>
            <p style="margin:0; font-size:0.88rem; color: var(--text-muted);">${escapeHtml(event.rules)}</p>
          </div>`
        : ''
    }

    <div style="display:flex; justify-content:flex-end; gap:0.6rem;">
      <button type="button" class="btn" id="detail-close-btn">Close</button>
      ${
        isRegistered
          ? `<button type="button" class="btn btn-success" disabled>Already Registered</button>`
          : event.status === 'open' && event.seats_left > 0
            ? `<button type="button" class="btn btn-primary" id="detail-register-btn">Proceed to Register</button>`
            : ''
      }
    </div>
  `);

  body.querySelector('#detail-close-btn').addEventListener('click', closeModal);
  body.querySelector('#detail-register-btn')?.addEventListener('click', () => {
    closeModal();
    onOpenRegister(event);
  });
}

export function showRegisterModal(event, user, onSubmit) {
  const members = [user.name];
  while (event.is_team_event && members.length < event.min_team_size) {
    members.push('');
  }

  function render() {
    const body = openModalShell(`Register: ${event.title}`, `
      <div id="reg-modal-error"></div>
      <div class="alert alert-info">
        <strong>${escapeHtml(event.date_label)}</strong> (${escapeHtml(event.start_time)}&ndash;${escapeHtml(event.end_time)}) at ${escapeHtml(event.venue)}<br/>
        Entry Fee: <strong>${event.fee === 0 ? 'Free' : `&#8377;${event.fee}`}</strong>
      </div>
      <form id="event-reg-form" class="form-grid">
        ${
          event.is_team_event
            ? `
            <div class="field">
              <label for="team-name-input">Team Name</label>
              <input id="team-name-input" class="input" required placeholder="e.g. Quantum Builders" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.35rem;">
                <label style="font-size:0.82rem; font-weight:600; color: var(--text-muted);">
                  Team Members (${event.min_team_size}&ndash;${event.max_team_size} required)
                </label>
                ${
                  members.length < event.max_team_size
                    ? `<button type="button" class="btn btn-sm" id="add-member-btn">+ Add Member</button>`
                    : ''
                }
              </div>
              <div id="members-list" class="form-grid" style="gap:0.5rem;">
                ${members
                  .map(
                    (m, idx) => `
                    <div style="display:flex; gap:0.45rem;">
                      <input class="input member-input" data-idx="${idx}" required value="${escapeHtml(m)}" placeholder="Member ${idx + 1} full name" />
                      ${
                        members.length > event.min_team_size
                          ? `<button type="button" class="btn btn-sm btn-danger" data-remove-idx="${idx}">Remove</button>`
                          : ''
                      }
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>
            `
            : `
            <div class="card" style="padding: 0.85rem; background: var(--surface-alt);">
              <div><strong>Participant:</strong> ${escapeHtml(user.name)}</div>
              <div style="font-size:0.85rem; color: var(--text-soft);">${escapeHtml(user.email)} &bull; ${escapeHtml(user.college || 'Student')}</div>
            </div>
            `
        }
        <button type="submit" class="btn btn-primary">Confirm Registration &amp; Generate Pass</button>
      </form>
    `);

    const syncInputs = () => {
      body.querySelectorAll('.member-input').forEach((inp) => {
        members[Number(inp.dataset.idx)] = inp.value;
      });
    };

    body.querySelector('#add-member-btn')?.addEventListener('click', () => {
      syncInputs();
      if (members.length < event.max_team_size) {
        members.push('');
        render();
      }
    });

    body.querySelectorAll('[data-remove-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncInputs();
        members.splice(Number(btn.dataset.removeIdx), 1);
        render();
      });
    });

    body.querySelector('#event-reg-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        if (event.is_team_event) {
          syncInputs();
          await onSubmit({
            event_id: event.id,
            team_name: body.querySelector('#team-name-input').value.trim(),
            team_members: members.map((m) => m.trim()).filter(Boolean),
          });
        } else {
          await onSubmit({ event_id: event.id });
        }
        closeModal();
      } catch (err) {
        body.querySelector('#reg-modal-error').innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
      }
    });
  }

  render();
}

export function showPrintPassModal(reg) {
  const body = openModalShell('Print-Ready Digital Pass', `
    <div class="print-ticket">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; border-bottom:2px dashed #cbd5e1; padding-bottom:1rem; margin-bottom:1rem;">
        <div>
          <small style="text-transform:uppercase; font-weight:700; color:#4f46e5;">CollegeTech Fest Management System</small>
          <h2 style="margin:0.2rem 0 0.25rem;">${escapeHtml(reg.event_title)}</h2>
          <span class="badge badge-category">${escapeHtml(reg.event_category)}</span>
        </div>
        <div class="qr-frame">${renderPassQrSvg(reg.pass_code, 110)}</div>
      </div>
      <div class="form-row-2" style="margin-bottom:0.9rem;">
        <div>
          <div style="font-size:0.78rem; color: var(--text-soft);">PASS CODE</div>
          <div class="pass-code-box" style="margin:0.2rem 0 0;">${escapeHtml(reg.pass_code)}</div>
        </div>
        <div>
          <div style="font-size:0.78rem; color: var(--text-soft);">PARTICIPANT</div>
          <strong>${escapeHtml(reg.user_name)}</strong>
          <div style="font-size:0.82rem; color: var(--text-soft);">${escapeHtml(reg.user_college || reg.user_email)}</div>
        </div>
      </div>
      <div class="pass-details">
        <span><strong>Schedule:</strong> ${escapeHtml(reg.event_date_label)} &bull; ${escapeHtml(reg.event_start_time)}&ndash;${escapeHtml(reg.event_end_time)}</span>
        <span><strong>Venue:</strong> ${escapeHtml(reg.event_venue)}</span>
        <span><strong>Payment Status:</strong> ${escapeHtml(reg.payment_status.toUpperCase())}</span>
        ${
          reg.team_name
            ? `<span><strong>Team (${escapeHtml(reg.team_name)}):</strong> ${escapeHtml((reg.team_members || []).join(', '))}</span>`
            : ''
        }
      </div>
    </div>
    <div class="no-print" style="display:flex; justify-content:flex-end; gap:0.6rem; margin-top:1rem;">
      <button type="button" class="btn" id="print-close-btn">Close</button>
      <button type="button" class="btn btn-primary" id="print-now-btn">Print Pass</button>
    </div>
  `);

  body.querySelector('#print-close-btn').addEventListener('click', closeModal);
  body.querySelector('#print-now-btn').addEventListener('click', () => window.print());
}

export function showEventFormModal(existingEvent, onSave) {
  const ev = existingEvent || {
    title: '',
    category: 'Hackathon',
    description: '',
    rules: '',
    day_number: 1,
    date_label: 'Day 1 • Fri, Nov 27',
    start_time: '10:00',
    end_time: '13:00',
    venue: '',
    is_team_event: false,
    min_team_size: 2,
    max_team_size: 4,
    capacity: 40,
    fee: 0,
    prize_pool: '',
    coordinator_name: '',
    coordinator_contact: '',
    status: 'open',
  };

  const body = openModalShell(existingEvent ? `Edit Event: ${ev.title}` : 'Create New Event', `
    <div id="event-form-error"></div>
    <form id="event-crud-form" class="form-grid">
      <div class="form-row-2">
        <div class="field">
          <label for="ev-title">Title</label>
          <input id="ev-title" class="input" required value="${escapeHtml(ev.title)}" />
        </div>
        <div class="field">
          <label for="ev-category">Category</label>
          <input id="ev-category" class="input" required value="${escapeHtml(ev.category)}" placeholder="Hackathon, Robotics, Workshop..." />
        </div>
      </div>
      <div class="field">
        <label for="ev-desc">Description</label>
        <textarea id="ev-desc" class="textarea" rows="2" required>${escapeHtml(ev.description)}</textarea>
      </div>
      <div class="field">
        <label for="ev-rules">Rules</label>
        <textarea id="ev-rules" class="textarea" rows="2">${escapeHtml(ev.rules)}</textarea>
      </div>
      <div class="form-row-3">
        <div class="field">
          <label for="ev-day">Day #</label>
          <input id="ev-day" class="input" type="number" min="1" required value="${ev.day_number}" />
        </div>
        <div class="field">
          <label for="ev-date-label">Date Label</label>
          <input id="ev-date-label" class="input" required value="${escapeHtml(ev.date_label)}" />
        </div>
        <div class="field">
          <label for="ev-venue">Venue</label>
          <input id="ev-venue" class="input" required value="${escapeHtml(ev.venue)}" />
        </div>
      </div>
      <div class="form-row-3">
        <div class="field">
          <label for="ev-start">Start Time</label>
          <input id="ev-start" class="input" required value="${escapeHtml(ev.start_time)}" />
        </div>
        <div class="field">
          <label for="ev-end">End Time</label>
          <input id="ev-end" class="input" required value="${escapeHtml(ev.end_time)}" />
        </div>
        <div class="field">
          <label for="ev-status">Status</label>
          <select id="ev-status" class="select">
            <option value="open" ${ev.status === 'open' ? 'selected' : ''}>Open</option>
            <option value="closed" ${ev.status === 'closed' ? 'selected' : ''}>Closed</option>
            <option value="completed" ${ev.status === 'completed' ? 'selected' : ''}>Completed</option>
            <option value="draft" ${ev.status === 'draft' ? 'selected' : ''}>Draft</option>
          </select>
        </div>
      </div>
      <div class="form-row-3">
        <div class="field">
          <label for="ev-cap">Capacity</label>
          <input id="ev-cap" class="input" type="number" min="1" required value="${ev.capacity}" />
        </div>
        <div class="field">
          <label for="ev-fee">Entry Fee (&#8377;)</label>
          <input id="ev-fee" class="input" type="number" min="0" required value="${ev.fee}" />
        </div>
        <div class="field">
          <label for="ev-prize">Prize Pool</label>
          <input id="ev-prize" class="input" value="${escapeHtml(ev.prize_pool)}" />
        </div>
      </div>
      <div class="form-row-3">
        <div class="field">
          <label for="ev-team-toggle">Participation</label>
          <select id="ev-team-toggle" class="select">
            <option value="0" ${!ev.is_team_event ? 'selected' : ''}>Solo Event</option>
            <option value="1" ${ev.is_team_event ? 'selected' : ''}>Team Event</option>
          </select>
        </div>
        <div class="field">
          <label for="ev-min-team">Min Team Size</label>
          <input id="ev-min-team" class="input" type="number" min="1" value="${ev.min_team_size}" />
        </div>
        <div class="field">
          <label for="ev-max-team">Max Team Size</label>
          <input id="ev-max-team" class="input" type="number" min="1" value="${ev.max_team_size}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="field">
          <label for="ev-coord-name">Coordinator Name</label>
          <input id="ev-coord-name" class="input" value="${escapeHtml(ev.coordinator_name)}" />
        </div>
        <div class="field">
          <label for="ev-coord-contact">Coordinator Contact</label>
          <input id="ev-coord-contact" class="input" value="${escapeHtml(ev.coordinator_contact)}" />
        </div>
      </div>
      <button type="submit" class="btn btn-primary">${existingEvent ? 'Save Changes' : 'Create Event'}</button>
    </form>
  `, { large: true });

  body.querySelector('#event-crud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const isTeam = body.querySelector('#ev-team-toggle').value === '1';
    const payload = {
      title: body.querySelector('#ev-title').value.trim(),
      category: body.querySelector('#ev-category').value.trim(),
      description: body.querySelector('#ev-desc').value.trim(),
      rules: body.querySelector('#ev-rules').value.trim(),
      day_number: Number(body.querySelector('#ev-day').value),
      date_label: body.querySelector('#ev-date-label').value.trim(),
      start_time: body.querySelector('#ev-start').value.trim(),
      end_time: body.querySelector('#ev-end').value.trim(),
      venue: body.querySelector('#ev-venue').value.trim(),
      status: body.querySelector('#ev-status').value,
      capacity: Number(body.querySelector('#ev-cap').value),
      fee: Number(body.querySelector('#ev-fee').value),
      prize_pool: body.querySelector('#ev-prize').value.trim(),
      is_team_event: isTeam,
      min_team_size: isTeam ? Number(body.querySelector('#ev-min-team').value) : 1,
      max_team_size: isTeam ? Number(body.querySelector('#ev-max-team').value) : 1,
      coordinator_name: body.querySelector('#ev-coord-name').value.trim(),
      coordinator_contact: body.querySelector('#ev-coord-contact').value.trim(),
    };
    try {
      await onSave(payload, existingEvent?.id || null);
      closeModal();
    } catch (err) {
      body.querySelector('#event-form-error').innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
    }
  });
}
