export interface Order {
    id: string;
    userId: string;
    type: 'market' | 'limit' | 'sniper';
    tokenIn: string;
    tokenOut: string;
    amountIn: number;
    slippage: number;
    status: OrderStatus;
    dexUsed?: 'raydium' | 'meteora' | null;
    executedPrice?: number;
    transactionHash?: string;
    errorReason?: string;
    createdAt: Date;
    updatedAt: Date;
}
export type OrderStatus = 'pending' | 'routing' | 'building' | 'submitted' | 'confirmed' | 'failed';
export interface OrderRequest {
    type: 'market' | 'limit' | 'sniper';
    tokenIn: string;
    tokenOut: string;
    amountIn: number;
    slippage: number;
    limitPrice?: number;
    userId: string;
}
export interface Quote {
    price: number;
    fee: number;
    dex: 'raydium' | 'meteora';
    estimatedOutput: number;
}
export interface ExecutionResult {
    success: boolean;
    transactionHash: string;
    executedPrice: number;
    timestamp: Date;
}
//# sourceMappingURL=order.d.ts.map