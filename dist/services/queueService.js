"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.QueueService = void 0;
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const logger_1 = require("../utils/logger");
const dexRouter_1 = require("./dexRouter");
const database_1 = require("../models/database");
const websocketService_1 = require("./websocketService");
const connection = new ioredis_1.default({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    maxRetriesPerRequest: null
});
class QueueService {
    constructor() {
        this.activeWorkers = new Set();
        this.orderQueue = new bullmq_1.Queue('order-execution', { connection });
        this.dexRouter = new dexRouter_1.MockDexRouter();
        this.wsService = websocketService_1.WebSocketService.getInstance();
        this.initializeWorker();
    }
    initializeWorker() {
        // Create a worker that processes up to 10 concurrent jobs
        const worker = new bullmq_1.Worker('order-execution', async (job) => {
            await this.processOrder(job);
        }, {
            connection,
            concurrency: 10, // Process up to 10 orders concurrently
            limiter: {
                max: 100, // Max 100 jobs per minute
                duration: 60000
            }
        });
        worker.on('completed', (job) => {
            logger_1.Logger.info(`Job ${job.id} completed successfully`);
            this.activeWorkers.delete(job.id);
        });
        worker.on('failed', (job, err) => {
            logger_1.Logger.error(`Job ${job?.id} failed:`, err);
            if (job) {
                this.activeWorkers.delete(job.id);
            }
        });
        worker.on('error', (err) => {
            logger_1.Logger.error('Worker error:', err);
        });
    }
    async addOrder(order) {
        // Add order to queue with retry configuration
        await this.orderQueue.add('execute-order', order, {
            jobId: order.id,
            attempts: 3, // Max 3 retry attempts
            backoff: {
                type: 'exponential',
                delay: 1000 // Start with 1 second delay
            },
            removeOnComplete: true,
            removeOnFail: 50 // Keep last 50 failed jobs
        });
        logger_1.Logger.info(`Order ${order.id} added to queue`);
    }
    async processOrder(job) {
        const order = job.data;
        this.activeWorkers.add(order.id);
        try {
            // Update status: pending → routing
            await this.updateOrderAndBroadcast(order.id, 'routing');
            await job.updateProgress(20);
            // Get best quote from DEXes
            const bestQuote = await this.dexRouter.getBestQuote(order.tokenIn, order.tokenOut, order.amountIn);
            await job.updateProgress(40);
            // Update status: routing → building
            await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);
            await job.updateProgress(60);
            // Execute swap with retry logic
            let executionResult;
            let attempts = 0;
            const maxAttempts = 3;
            while (attempts < maxAttempts) {
                try {
                    executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
                        ...order,
                        bestQuote
                    });
                    break;
                }
                catch (error) {
                    attempts++;
                    if (attempts === maxAttempts) {
                        throw new Error(`Failed after ${maxAttempts} attempts: ${error}`);
                    }
                    // Exponential backoff
                    await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
                }
            }
            await job.updateProgress(80);
            if (!executionResult) {
                throw new Error('Execution failed');
            }
            // Update status: building → submitted
            await this.updateOrderAndBroadcast(order.id, 'submitted', bestQuote.dex, executionResult.executedPrice, executionResult.txHash);
            // Simulate confirmation delay
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Update status: submitted → confirmed
            await this.updateOrderAndBroadcast(order.id, 'confirmed', bestQuote.dex, executionResult.executedPrice, executionResult.txHash);
            await job.updateProgress(100);
            logger_1.Logger.info(`Order ${order.id} processed successfully`);
        }
        catch (error) {
            logger_1.Logger.error(`Failed to process order ${order.id}:`, error);
            await this.updateOrderAndBroadcast(order.id, 'failed', undefined, undefined, undefined, error.message);
            throw error;
        }
        finally {
            this.activeWorkers.delete(order.id);
        }
    }
    async updateOrderAndBroadcast(orderId, status, dexUsed, executedPrice, transactionHash, errorReason) {
        // Update database
        await (0, database_1.updateOrderStatus)(orderId, status, dexUsed, executedPrice, transactionHash, errorReason);
        // Broadcast to WebSocket clients
        this.wsService.broadcastToOrder(orderId, {
            orderId,
            status,
            dexUsed,
            executedPrice,
            transactionHash,
            errorReason,
            timestamp: new Date()
        });
        logger_1.Logger.info(`Order ${orderId} status updated to ${status}`);
    }
    async getQueueStats() {
        const [waiting, active, completed, failed] = await Promise.all([
            this.orderQueue.getWaitingCount(),
            this.orderQueue.getActiveCount(),
            this.orderQueue.getCompletedCount(),
            this.orderQueue.getFailedCount()
        ]);
        return {
            waiting,
            active,
            completed,
            failed,
            activeWorkers: Array.from(this.activeWorkers)
        };
    }
    async cleanup() {
        await this.orderQueue.close();
        await connection.quit();
    }
}
exports.QueueService = QueueService;
//# sourceMappingURL=queueService.js.map