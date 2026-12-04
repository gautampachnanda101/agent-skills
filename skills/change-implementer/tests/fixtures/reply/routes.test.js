const request = require('supertest');
const app = require('../src/app');
const query = require('../src/query');

jest.mock('../src/query');

test('GET /report answers 204 when there are no rows', async () => {
  query.countRows.mockResolvedValue(0);
  const res = await request(app).get('/report');
  expect(res.status).toBe(204);
});
