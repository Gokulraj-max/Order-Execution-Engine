import { Quote } from '../models/order';
export declare class MockDexRouter {
    private basePrices;
    constructor();
    private getBasePrice;
    getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote>;
    getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote>;
    getBestQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote>;
    executeSwap(dex: 'raydium' | 'meteora', order: any): Promise<any>;
}
//# sourceMappingURL=dexRouter.d.ts.map