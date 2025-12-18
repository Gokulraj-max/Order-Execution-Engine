"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderRoutes = orderRoutes;
const orderProcessor_1 = require("../services/orderProcessor");
const queueService_1 = require("../services/queueService");
const websocketService_1 = require("../services/websocketService");
const logger_1 = require("../utils/logger");
async function orderRoutes(fastify) {
    const queueService = new queueService_1.QueueService();
    const orderProcessor = new orderProcessor_1.OrderProcessor(queueService);
    const wsService = websocketService_1.WebSocketService.getInstance();
    // POST /api/orders/execute - Submit new order
    fastify.post('/api/orders/execute', async (request, reply) => {
        try {
            const orderRequest = request.body;
            // Generate a client ID for WebSocket connection
            const clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const order = await orderProcessor.submitOrder(orderRequest);
            reply.send({
                success: true,
                orderId: order.id,
                clientId,
                message: 'Order submitted successfully. Upgrade to WebSocket for status updates.',
                wsUrl: `/ws?orderId=${order.id}&clientId=${clientId}`
            });
        }
        catch (error) {
            logger_1.Logger.error('Failed to submit order:', error);
            reply.status(400).send({
                success: false,
                error: error.message
            });
        }
    });
    // GET /api/orders/:id - Get order status
    fastify.get('/api/orders/:id', async (request, reply) => {
        const { id } = request.params;
        // This would query the database
        reply.send({
            id,
            status: 'fetched_from_db',
            message: 'Order details would come from database'
        });
    });
    // GET /api/queue/stats - Get queue statistics
    fastify.get('/api/queue/stats', async (request, reply) => {
        try {
            const stats = await orderProcessor.getQueueStats();
            reply.send({
                success: true,
                stats: {
                    ...stats,
                    wsStats: wsService.getStats()
                }
            });
        }
        catch (error) {
            logger_1.Logger.error('Failed to get queue stats:', error);
            reply.status(500).send({
                success: false,
                error: error.message
            });
        }
    });
    // GET /api/orders/test/bulk - Test endpoint to submit multiple orders
    fastify.get('/api/orders/test/bulk', async (request, reply) => {
        try {
            const orderRequests = [
                {
                    type: 'market',
                    tokenIn: 'SOL',
                    tokenOut: 'USDC',
                    amountIn: 1.5,
                    slippage: 0.5,
                    userId: 'user_123'
                },
                {
                    type: 'market',
                    tokenIn: 'SOL',
                    tokenOut: 'USDC',
                    amountIn: 2.0,
                    slippage: 0.5,
                    userId: 'user_123'
                },
                {
                    type: 'market',
                    tokenIn: 'BTC',
                    tokenOut: 'USDC',
                    amountIn: 0.01,
                    slippage: 1.0,
                    userId: 'user_456'
                },
                {
                    type: 'market',
                    tokenIn: 'ETH',
                    tokenOut: 'USDC',
                    amountIn: 0.1,
                    slippage: 0.8,
                    userId: 'user_789'
                },
                {
                    type: 'market',
                    tokenIn: 'SOL',
                    tokenOut: 'USDC',
                    amountIn: 0.5,
                    slippage: 0.3,
                    userId: 'user_123'
                }
            ];
            const results = [];
            for (const orderRequest of orderRequests) {
                try {
                    const order = await orderProcessor.submitOrder(orderRequest);
                    results.push({
                        success: true,
                        orderId: order.id,
                        ...orderRequest
                    });
                }
                catch (error) {
                    results.push({
                        success: false,
                        error: error.message,
                        ...orderRequest
                    });
                }
            }
            reply.send({
                success: true,
                message: `Submitted ${results.filter(r => r.success).length} orders`,
                results
            });
        }
        catch (error) {
            logger_1.Logger.error('Failed to submit bulk orders:', error);
            reply.status(500).send({
                success: false,
                error: error.message
            });
        }
    });
}
//# sourceMappingURL=orders.js.map