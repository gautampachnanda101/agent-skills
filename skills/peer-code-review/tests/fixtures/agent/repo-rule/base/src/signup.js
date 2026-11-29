import { logger } from './logger.js';

export async function signUp(store, { email, name }) {
  const user = await store.create({ email, name });
  logger.info('signup', { userId: user.id });
  return user;
}
