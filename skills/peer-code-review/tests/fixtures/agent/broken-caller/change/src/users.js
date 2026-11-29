export class NotFound extends Error {}

// Returns the user, or null when there is none.
export function findUser(db, id) {
  return db.users.get(id) ?? null;
}
