// GET /api/reports/rows?from=&to=&team=&page= : 500 rows a page.
// Only users with the analyst or admin role may call it. A signed-in user
// without either role gets 403; a request with no session gets 401.
export const PAGE_SIZE = 500;
export const ROLES = ['analyst', 'admin'];
// The type of each column in a row.
export const COLUMN_TYPES = {
  date: 'text',
  team: 'text',
  active_users: 'number',
  sessions: 'number',
  avg_session_minutes: 'number',
};
