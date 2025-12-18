import { MockDexRouter } from '../../src/services/dexRouter';
import { sleep } from '../../src/utils/helpers';

describe('MockDexRouter', () => {
  let router: MockDexRouter;

  beforeEach(() => {
    router = new MockDexRouter();
  });

  test('should get Raydium quote', async () => {
    const quote = await router.getRaydiumQuote('SOL', 'USDC', 1);
    
    expect(quote).toHaveProperty('price');
    expect(quote).toHaveProperty('fee', 0.003);
    expect(quote).toHaveProperty('dex', 'raydium');
    expect(quote).toHaveProperty('estimatedOutput');
    expect(typeof quote.price).toBe('number');
    expect(quote.price).toBeGreaterThan(0);
  });

  test('should get Meteora quote', async () => {
    const quote = await router.getMeteoraQuote('SOL', 'USDC', 1);
    
    expect(quote).toHaveProperty('price');
    expect(quote).toHaveProperty('fee', 0.002);
    expect(quote).toHaveProperty('dex', 'meteora');
    expect(quote).toHaveProperty('estimatedOutput');
    expect(typeof quote.price).toBe('number');
    expect(quote.price).toBeGreaterThan(0);
  });

  test('should get best quote', async () => {
    const bestQuote = await router.getBestQuote('SOL', 'USDC', 1);
    
    expect(bestQuote).toHaveProperty('dex');
    expect(['raydium', 'meteora']).toContain(bestQuote.dex);
    expect(bestQuote).toHaveProperty('estimatedOutput');
    expect(bestQuote.estimatedOutput).toBeGreaterThan(0);
  });

  test('should execute swap', async () => {
    const order = {
      id: 'test-order',
      bestQuote: {
        price: 100,
        fee: 0.003,
        dex: 'raydium' as const,
        estimatedOutput: 99.7
      }
    };

    const startTime = Date.now();
    const result = await router.executeSwap('raydium', order);
    const endTime = Date.now();
    
    expect(result).toHaveProperty('txHash');
    expect(result).toHaveProperty('executedPrice');
    expect(result).toHaveProperty('timestamp');
    expect(result.txHash).toContain('mock_tx_raydium');
    expect(typeof result.executedPrice).toBe('number');
    expect(result.executedPrice).toBeGreaterThan(0);
    
    // Should take at least 2 seconds (simulated execution time)
    expect(endTime - startTime).toBeGreaterThanOrEqual(1900);
  });
});