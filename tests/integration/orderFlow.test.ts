import request from 'supertest';
import { app } from '../../src/server';
import { pool } from '../../src/models/database';

describe('Order Flow Integration', () => {
  beforeAll(async () => {
    // Ensure database is ready
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    await pool.end();
  });

  test('POST /api/orders/execute should submit order', async () => {
    const orderData = {
      type: 'market' as const,
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 1.5,
      slippage: 0.5,
      userId: 'test_user_123'
    };

    const response = await request(app.server)
      .post('/api/orders/execute')
      .send(orderData);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('orderId');
    expect(response.body).toHaveProperty('clientId');
    expect(response.body).toHaveProperty('wsUrl');
  });

  test('GET /api/queue/stats should return queue statistics', async () => {
    const response = await request(app.server)
      .get('/api/queue/stats');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('success', true);
    expect(response.body.stats).toHaveProperty('waiting');
    expect(response.body.stats).toHaveProperty('active');
    expect(response.body.stats).toHaveProperty('completed');
    expect(response.body.stats).toHaveProperty('failed');
  });

  test('GET /api/orders/test/bulk should submit multiple orders', async () => {
    const response = await request(app.server)
      .get('/api/orders/test/bulk');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('results');
    expect(Array.isArray(response.body.results)).toBe(true);
    expect(response.body.results.length).toBe(5);
  });

  test('POST /api/orders/execute should validate input', async () => {
    const invalidOrderData = {
      type: 'market',
      tokenIn: '',
      tokenOut: '',
      amountIn: -1,
      slippage: -1,
      userId: ''
    };

    const response = await request(app.server)
      .post('/api/orders/execute')
      .send(invalidOrderData);

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('success', false);
    expect(response.body).toHaveProperty('error');
  });
});