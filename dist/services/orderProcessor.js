"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderProcessor = void 0;
const uuid_1 = require("uuid");
const database_1 = require("../models/database");
const logger_1 = require("../utils/logger");
class OrderProcessor {
    constructor(queueService) {
        this.queueService = queueService;
    }
    async submitOrder(orderRequest) {
        // Validate order
        this.validateOrder(orderRequest);
        // Create order object
        const order = {
            id: (0, uuid_1.v4)(),
            userId: orderRequest.userId,
            type: orderRequest.type,
            tokenIn: orderRequest.tokenIn,
            tokenOut: orderRequest.tokenOut,
            amountIn: orderRequest.amountIn,
            slippage: orderRequest.slippage,
            status: 'pending',
            createdAt: new Date(),
            updatedAt: new Date()
        };
        // Save to database
        await (0, database_1.saveOrder)(order);
        // Add to processing queue
        await this.queueService.addOrder(order);
        logger_1.Logger.info(`Order submitted: ${order.id}`);
        return order;
    }
    validateOrder(order) {
        if (!order.tokenIn || !order.tokenOut) {
            throw new Error('Token pair is required');
        }
        if (order.amountIn <= 0) {
            throw new Error('Amount must be greater than 0');
        }
        if (order.slippage < 0 || order.slippage > 100) {
            throw new Error('Slippage must be between 0 and 100');
        }
        // For market orders (our chosen type), no limit price is needed
        if (order.type === 'market') {
            if (order.limitPrice) {
                throw new Error('Market orders cannot have a limit price');
            }
        }
        // Note: For extending to other order types:
        // - Limit orders would require limitPrice validation
        // - Sniper orders would require launch/migration event validation
    }
    async getQueueStats() {
        return await this.queueService.getQueueStats();
    }
}
exports.OrderProcessor = OrderProcessor;
//# sourceMappingURL=orderProcessor.js.map