export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function generateMockTxHash(): string {
  return `mock_tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function calculateEstimatedOutput(amountIn: number, price: number, fee: number): number {
  return amountIn * price * (1 - fee);
}