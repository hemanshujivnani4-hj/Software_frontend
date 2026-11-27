import { escapeHtml } from '../qr.js';

const MEDALS = {
  1: '&#129351; 1st Place',
  2: '&#129352; 2nd Place',
  3: '&#129353; 3rd Place',
};

export function renderLeaderboardView(container, state) {
  const { resultsGrouped } = state;

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>Winners &amp; Leaderboard</h2>
        <p>Official podium standings published by event judges and organizers</p>
      </div>
    </div>

    ${
      !resultsGrouped || resultsGrouped.length === 0
        ? `<div class="empty-state">
            <h3>No results published yet</h3>
            <p>Check back once competitions conclude for official 1st, 2nd, and 3rd place podiums.</p>
          </div>`
        : resultsGrouped
            .map((group) => {
              const sortedPodium = [...group.podium].sort((a, b) => a.position - b.position);
              return `
                <section class="card leaderboard-event">
                  <div class="section-header" style="margin-bottom: 0.4rem;">
                    <div>
                      <span class="badge badge-category">${escapeHtml(group.event_category)}</span>
                      <h3 style="margin: 0.35rem 0 0;">${escapeHtml(group.event_title)}</h3>
                    </div>
                    <div style="text-align: right;">
                      <span class="mini-tag">${escapeHtml(group.event_date_label)}</span>
                      ${group.event_prize_pool ? `<span class="mini-tag">&#127942; ${escapeHtml(group.event_prize_pool)}</span>` : ''}
                    </div>
                  </div>
                  <div class="podium-grid">
                    ${sortedPodium
                      .map(
                        (entry) => `
                        <div class="podium-card pos-${entry.position}">
                          <div class="podium-rank">${MEDALS[entry.position] || `#${entry.position}`}</div>
                          <div class="podium-name">${escapeHtml(entry.participant_or_team)}</div>
                          <div class="podium-college">${escapeHtml(entry.college || 'Participating Campus')}</div>
                          ${entry.score ? `<span class="podium-score">${escapeHtml(entry.score)}</span>` : ''}
                          ${entry.prize_note ? `<div class="podium-prize">${escapeHtml(entry.prize_note)}</div>` : ''}
                        </div>
                      `
                      )
                      .join('')}
                  </div>
                </section>
              `;
            })
            .join('')
    }
  `;
}
