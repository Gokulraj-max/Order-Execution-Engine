"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockDexRouter = void 0;
const logger_1 = require("../utils/logger");
const helpers_1 = require("../utils/helpers");
class MockDexRouter {
    constructor() {
        this.basePrices = new Map();
        // Initialize with some base prices for common tokens
        this.basePrices.set('SOL/USDC', 100);
        this.basePrices.set('BTC/USDC', 50000);
        this.basePrices.set('ETH/USDC', 3000);
    }
    getBasePrice(pair) {
        return this.basePrices.get(pair) || 1;
    }
    async getRaydiumQuote(tokenIn, tokenOut, amount) {
        await (0, helpers_1.sleep)(200 + Math.random() * 100); // Simulate network delay
        const pair = `${tokenIn}/${tokenOut}`;
        const basePrice = this.getBasePrice(pair);
        // Add 2-5% variance
        const price = basePrice * (0.98 + Math.random() * 0.04);
        const fee = 0.003; // 0.3% fee
        return {
            price,
            fee,
            dex: 'raydium',
            estimatedOutput: (0, helpers_1.calculateEstimatedOutput)(amount, price, fee)
        };
    }
    async getMeteoraQuote(tokenIn, tokenOut, amount) {
        await (0, helpers_1.sleep)(200 + Math.random() * 100); // Simulate network delay
        const pair = `${tokenIn}/${tokenOut}`;
        const basePrice = this.getBasePrice(pair);
        // Add 2-5% variance, slightly different from Raydium
        const price = basePrice * (0.97 + Math.random() * 0.05);
        const fee = 0.002; // 0.2% fee
        return {
            price,
            fee,
            dex: 'meteora',
            estimatedOutput: (0, helpers_1.calculateEstimatedOutput)(amount, price, fee)
        };
    }
    async getBestQuote(tokenIn, tokenOut, amount) {
        logger_1.Logger.info(`Fetching quotes for ${amount} ${tokenIn} -> ${tokenOut}`);
        const [raydiumQuote, meteoraQuote] = await Promise.all([
            this.getRaydiumQuote(tokenIn, tokenOut, amount),
            this.getMeteoraQuote(tokenIn, tokenOut, amount)
        ]);
        logger_1.Logger.info('Raydium quote:', {
            price: raydiumQuote.price,
            estimatedOutput: raydiumQuote.estimatedOutput
        });
        logger_1.Logger.info('Meteora quote:', {
            price: meteoraQuote.price,
            estimatedOutput: meteoraQuote.estimatedOutput
        });
        // Choose the quote with better output (higher is better for selling tokenIn)
        const bestQuote = raydiumQuote.estimatedOutput > meteoraQuote.estimatedOutput
            ? raydiumQuote
            : meteoraQuote;
        logger_1.Logger.info(`Selected ${bestQuote.dex} for execution`, {
            price: bestQuote.price,
            estimatedOutput: bestQuote.estimatedOutput
        });
        return bestQuote;
    }
    async executeSwap(dex, order) {
        logger_1.Logger.info(`Executing swap on ${dex} for order ${order.id}`);
        // Simulate 2-3 second execution time
        await (0, helpers_1.sleep)(2000 + Math.random() * 1000);
        // Simulate execution with some slippage
        const executedPrice = order.bestQuote.price * (0.995 + Math.random() * 0.01);
        return {
            txHash: `mock_tx_${dex}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            executedPrice,
            timestamp: new Date()
        };
    }
}
exports.MockDexRouter = MockDexRouter;
//# sourceMappingURL=dexRouter.js.map