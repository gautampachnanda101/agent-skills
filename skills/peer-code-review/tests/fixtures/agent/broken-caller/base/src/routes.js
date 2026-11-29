import { findUser, NotFound } from './users.js';

export function getUser(db, req, res) {
  try {
    const user = findUser(db, req.params.id);
    res.status(200).json({ id: user.id, name: user.name });
  } catch (error) {
    if (error instanceof NotFound) return res.status(404).end();
    throw error;
  }
}
