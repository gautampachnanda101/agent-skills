export class NotFound extends Error {}

// Returns the user, or throws NotFound.
export function findUser(db, id) {
  const user = db.users.get(id);
  if (!user) throw new NotFound(`user ${id}`);
  return user;
}
