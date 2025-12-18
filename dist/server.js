"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const fastify_1 = __importDefault(require("fastify"));
const websocket_1 = __importDefault(require("@fastify/websocket"));
const cors_1 = __importDefault(require("@fastify/cors"));
const static_1 = __importDefault(require("@fastify/static"));
const path_1 = __importDefault(require("path"));
const orders_1 = require("./routes/orders");
const websocket_2 = require("./routes/websocket");
const database_1 = require("./models/database");
const logger_1 = require("./utils/logger");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const app = (0, fastify_1.default)({
    logger: process.env.NODE_ENV === 'development'
});
exports.app = app;
// Register plugins
app.register(cors_1.default, {
    origin: '*',
    methods: ['GET', 'POST']
});
app.register(websocket_1.default);
// Serve frontend
app.register(static_1.default, {
    root: path_1.default.join(__dirname, 'frontend'),
    prefix: '/'
});
// Register routes
app.register(orders_1.orderRoutes);
app.register(websocket_2.websocketRoutes);
// Health check endpoint
app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date() };
});
// Start server
const start = async () => {
    try {
        // Initialize database
        await (0, database_1.initializeDatabase)();
        const port = parseInt(process.env.PORT || '3000');
        await app.listen({ port, host: '0.0.0.0' });
        logger_1.Logger.info(`Server running on http://localhost:${port}`);
        logger_1.Logger.info('API Endpoints:');
        logger_1.Logger.info('  POST /api/orders/execute - Submit order');
        logger_1.Logger.info('  GET  /api/orders/:id - Get order status');
        logger_1.Logger.info('  GET  /api/queue/stats - Get queue statistics');
        logger_1.Logger.info('  GET  /api/orders/test/bulk - Test bulk orders');
        logger_1.Logger.info('  GET  /ws?orderId=<id>&clientId=<id> - WebSocket connection');
        logger_1.Logger.info('  GET  /health - Health check');
    }
    catch (err) {
        app.log.error(err);
        process.exit(1);
    }
};
start();
// Graceful shutdown
process.on('SIGTERM', async () => {
    logger_1.Logger.info('SIGTERM received. Shutting down gracefully...');
    await app.close();
    process.exit(0);
});
process.on('SIGINT', async () => {
    logger_1.Logger.info('SIGINT received. Shutting down gracefully...');
    await app.close();
    process.exit(0);
});
//# sourceMappingURL=server.js.map