import { apiRequest, getStoredToken, setStoredToken } from './api.js';
import { escapeHtml } from './qr.js';
import {
  showAuthModal,
  showEventDetailModal,
  showEventFormModal,
  showPrintPassModal,
  showRegisterModal,
} from './modals.js';
import { renderExploreView } from './views/explore.js';
import { renderScheduleView } from './views/schedule.js';
import { renderPassesView } from './views/passes.js';
import { renderLeaderboardView } from './views/leaderboard.js';
import { renderConsoleView } from './views/console.js';

const state = {
  view: 'explore',
  user: null,
  overview: null,
  allEvents: [],
  events: [],
  categories: [],
  filters: {
    search: '',
    day: 'all',
    status: 'all',
    category: 'all',
  },
  scheduleDays: [],
  announcements: [],
  myRegistrations: [],
  results: [],
  resultsGrouped: [],
  stats: null,
  consoleTab: 'checkin',
  consoleRegFilters: { event_id: 'all', checked_in: 'all', search: '' },
  allRegistrations: [],
  checkinFeedback: null,
};

function showToast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

function isPrivileged() {
  return state.user && (state.user.role === 'organizer' || state.user.role === 'admin');
}

async function fetchPublicData() {
  const params = new URLSearchParams();
  if (state.filters.category !== 'all') params.set('category', state.filters.category);
  if (state.filters.day !== 'all') params.set('day', state.filters.day);
  if (state.filters.status !== 'all') params.set('status', state.filters.status);
  if (state.filters.search.trim()) params.set('search', state.filters.search.trim());

  const [overview, eventsRes, allEventsRes, scheduleRes, annRes, resultsRes] = await Promise.all([
    apiRequest('/api/overview'),
    apiRequest(`/api/events?${params.toString()}`),
    apiRequest('/api/events'),
    apiRequest('/api/schedule'),
    apiRequest('/api/announcements'),
    apiRequest('/api/results'),
  ]);

  state.overview = overview;
  state.events = eventsRes.events;
  state.categories = eventsRes.categories;
  state.allEvents = allEventsRes.events;
  state.scheduleDays = scheduleRes.days;
  state.announcements = annRes.announcements;
  state.results = resultsRes.results;
  state.resultsGrouped = resultsRes.grouped;
}

async function fetchEventsOnly() {
  const params = new URLSearchParams();
  if (state.filters.category !== 'all') params.set('category', state.filters.category);
  if (state.filters.day !== 'all') params.set('day', state.filters.day);
  if (state.filters.status !== 'all') params.set('status', state.filters.status);
  if (state.filters.search.trim()) params.set('search', state.filters.search.trim());

  const res = await apiRequest(`/api/events?${params.toString()}`);
  state.events = res.events;
  state.categories = res.categories;
}

async function fetchUserData() {
  if (!state.user) {
    state.myRegistrations = [];
    state.stats = null;
    state.allRegistrations = [];
    return;
  }

  const myRes = await apiRequest('/api/registrations/my');
  state.myRegistrations = myRes.registrations;

  if (isPrivileged()) {
    await fetchConsoleData();
  }
}

async function fetchConsoleData() {
  if (!isPrivileged()) return;
  const regParams = new URLSearchParams();
  if (state.consoleRegFilters.event_id !== 'all') regParams.set('event_id', state.consoleRegFilters.event_id);
  if (state.consoleRegFilters.checked_in !== 'all') regParams.set('checked_in', state.consoleRegFilters.checked_in);
  if (state.consoleRegFilters.search.trim()) regParams.set('search', state.consoleRegFilters.search.trim());

  const [stats, regsRes] = await Promise.all([
    apiRequest('/api/stats'),
    apiRequest(`/api/registrations?${regParams.toString()}`),
  ]);
  state.stats = stats;
  state.allRegistrations = regsRes.registrations;
}

async function refreshAll() {
  await Promise.all([fetchPublicData(), fetchUserData()]);
  render();
}

function renderNav() {
  const nav = document.getElementById('nav-tabs');
  const tabs = [
    { id: 'explore', label: 'Explore Events' },
    { id: 'schedule', label: 'Schedule & Feed' },
    { id: 'passes', label: 'My Passes', badge: state.user ? state.myRegistrations.length : null },
    { id: 'leaderboard', label: 'Leaderboard' },
  ];
  if (isPrivileged()) {
    tabs.push({ id: 'console', label: 'Console' });
  }

  nav.innerHTML = tabs
    .map(
      (t) => `
      <button type="button" class="nav-tab ${state.view === t.id ? 'active' : ''}" data-nav="${t.id}">
        <span>${escapeHtml(t.label)}</span>
        ${t.badge !== null && t.badge !== undefined ? `<span class="nav-badge">${t.badge}</span>` : ''}
      </button>
    `
    )
    .join('');

  nav.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => actions.navigate(btn.dataset.nav));
  });
}

function renderAuthControls() {
  const el = document.getElementById('auth-controls');
  if (!state.user) {
    el.innerHTML = `<button type="button" class="btn btn-primary" id="header-signin-btn">Sign In</button>`;
    el.querySelector('#header-signin-btn').addEventListener('click', () => actions.openAuthModal());
    return;
  }

  el.innerHTML = `
    <div class="user-pill">
      <span>${escapeHtml(state.user.name)}</span>
      <span class="role-chip ${escapeHtml(state.user.role)}">${escapeHtml(state.user.role)}</span>
    </div>
    <button type="button" class="btn btn-sm" id="header-logout-btn">Sign Out</button>
  `;
  el.querySelector('#header-logout-btn').addEventListener('click', () => actions.logout());
}

function renderMain() {
  const main = document.getElementById('main-content');
  if (state.view === 'schedule') {
    renderScheduleView(main, state, actions);
  } else if (state.view === 'passes') {
    renderPassesView(main, state, actions);
  } else if (state.view === 'leaderboard') {
    renderLeaderboardView(main, state, actions);
  } else if (state.view === 'console') {
    renderConsoleView(main, state, actions);
  } else {
    renderExploreView(main, state, actions);
  }
}

function render() {
  renderNav();
  renderAuthControls();
  renderMain();
}

const actions = {
  navigate(viewId) {
    state.view = viewId;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async updateFilter(patch) {
    Object.assign(state.filters, patch);
    await fetchEventsOnly();
    render();
  },

  openAuthModal() {
    showAuthModal({
      onLogin: async (creds) => {
        const res = await apiRequest('/api/auth/login', { method: 'POST', body: creds });
        setStoredToken(res.token);
        state.user = res.user;
        await refreshAll();
        showToast(`Welcome back, ${res.user.name}!`, 'success');
      },
      onRegister: async (payload) => {
        const res = await apiRequest('/api/auth/register', { method: 'POST', body: payload });
        setStoredToken(res.token);
        state.user = res.user;
        await refreshAll();
        showToast(`Account created! Welcome, ${res.user.name}.`, 'success');
      },
    });
  },

  logout() {
    setStoredToken('');
    state.user = null;
    state.myRegistrations = [];
    state.stats = null;
    state.allRegistrations = [];
    if (state.view === 'console') state.view = 'explore';
    render();
    showToast('Signed out.');
  },

  openEventDetail(eventId) {
    const ev = state.events.find((e) => e.id === eventId) || state.allEvents.find((e) => e.id === eventId);
    if (!ev) return;
    const isRegistered = state.myRegistrations.some((r) => r.event_id === ev.id);
    showEventDetailModal(ev, {
      isRegistered,
      onOpenRegister: (eventObj) => actions.openRegisterModal(eventObj.id),
    });
  },

  openRegisterModal(eventId) {
    if (!state.user) {
      showToast('Please sign in to register for events.');
      actions.openAuthModal();
      return;
    }
    const ev = state.events.find((e) => e.id === eventId) || state.allEvents.find((e) => e.id === eventId);
    if (!ev) return;

    showRegisterModal(ev, state.user, async (payload) => {
      const res = await apiRequest('/api/registrations', { method: 'POST', body: payload });
      await refreshAll();
      showToast(`Pass ${res.registration.pass_code} issued!`, 'success');
    });
  },

  openPrintPassModal(reg) {
    showPrintPassModal(reg);
  },

  async cancelRegistration(regId) {
    if (!confirm('Cancel this event registration and release your seat?')) return;
    try {
      await apiRequest(`/api/registrations/${regId}`, { method: 'DELETE' });
      await refreshAll();
      showToast('Registration cancelled.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  setConsoleTab(tab) {
    state.consoleTab = tab;
    render();
  },

  async updateConsoleRegFilters(patch) {
    Object.assign(state.consoleRegFilters, patch);
    await fetchConsoleData();
    render();
  },

  async checkinByCode(passCode) {
    try {
      const res = await apiRequest('/api/registrations/checkin-by-code', {
        method: 'POST',
        body: { pass_code: passCode },
      });
      state.checkinFeedback = { ok: true, text: res.message };
      await fetchConsoleData();
      render();
      showToast(res.message, 'success');
    } catch (err) {
      state.checkinFeedback = { ok: false, text: err.message };
      render();
      showToast(err.message, 'error');
    }
  },

  async toggleCheckin(regId, nextState) {
    try {
      await apiRequest(`/api/registrations/${regId}/checkin`, {
        method: 'PATCH',
        body: { checked_in: nextState },
      });
      await fetchConsoleData();
      render();
      showToast(nextState ? 'Participant checked in.' : 'Check-in reverted.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async deleteRegistrationAdmin(regId) {
    if (!confirm('Remove this registration record?')) return;
    try {
      await apiRequest(`/api/registrations/${regId}`, { method: 'DELETE' });
      await refreshAll();
      showToast('Registration removed.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  openEventFormModal(existingEvent) {
    showEventFormModal(existingEvent, async (payload, eventId) => {
      if (eventId) {
        await apiRequest(`/api/events/${eventId}`, { method: 'PUT', body: payload });
        showToast('Event updated.', 'success');
      } else {
        await apiRequest('/api/events', { method: 'POST', body: payload });
        showToast('Event created.', 'success');
      }
      await refreshAll();
    });
  },

  async deleteEvent(eventId) {
    if (!confirm('Delete this event and all its registrations/results?')) return;
    try {
      await apiRequest(`/api/events/${eventId}`, { method: 'DELETE' });
      await refreshAll();
      showToast('Event deleted.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async createAnnouncement(payload) {
    try {
      await apiRequest('/api/announcements', { method: 'POST', body: payload });
      await refreshAll();
      showToast('Announcement broadcasted!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async deleteAnnouncement(id) {
    try {
      await apiRequest(`/api/announcements/${id}`, { method: 'DELETE' });
      await refreshAll();
      showToast('Announcement removed.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async createResult(payload) {
    try {
      await apiRequest('/api/results', { method: 'POST', body: payload });
      await refreshAll();
      showToast('Winner published to Leaderboard!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async deleteResult(id) {
    try {
      await apiRequest(`/api/results/${id}`, { method: 'DELETE' });
      await refreshAll();
      showToast('Result entry removed.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },
};

async function init() {
  document.getElementById('brand-btn').addEventListener('click', () => actions.navigate('explore'));

  const token = getStoredToken();
  if (token) {
    try {
      const me = await apiRequest('/api/auth/me');
      state.user = me.user;
    } catch {
      setStoredToken('');
      state.user = null;
    }
  }

  try {
    await refreshAll();
  } catch (err) {
    document.getElementById('main-content').innerHTML = `
      <div class="alert alert-danger">Failed to load portal data: ${escapeHtml(err.message)}</div>
    `;
  }
}

init();
