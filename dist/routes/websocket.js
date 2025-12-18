"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.websocketRoutes = websocketRoutes;
const websocketService_1 = require("../services/websocketService");
const logger_1 = require("../utils/logger");
async function websocketRoutes(fastify) {
    const wsService = websocketService_1.WebSocketService.getInstance();
    fastify.get('/ws', { websocket: true }, (connection, req) => {
        const url = new URL(`http://localhost${req.url}`);
        const orderId = url.searchParams.get('orderId');
        const clientId = url.searchParams.get('clientId') || `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        if (!orderId) {
            connection.socket.send(JSON.stringify({
                type: 'error',
                message: 'orderId is required'
            }));
            connection.socket.close();
            return;
        }
        // Add client to WebSocket service
        wsService.addClient(clientId, connection.socket);
        // Subscribe to order updates
        wsService.subscribeToOrder(clientId, orderId);
        // Send initial connection confirmation
        connection.socket.send(JSON.stringify({
            type: 'connected',
            clientId,
            orderId,
            timestamp: new Date()
        }));
        logger_1.Logger.info(`WebSocket connected: client=${clientId}, order=${orderId}`);
        connection.socket.on('message', (message) => {
            try {
                const data = JSON.parse(message.toString());
                if (data.type === 'ping') {
                    connection.socket.send(JSON.stringify({
                        type: 'pong',
                        timestamp: new Date()
                    }));
                }
            }
            catch (error) {
                logger_1.Logger.error('Error processing WebSocket message:', error);
            }
        });
        connection.socket.on('close', () => {
            wsService.unsubscribeFromOrder(clientId, orderId);
            wsService.removeClient(clientId);
            logger_1.Logger.info(`WebSocket disconnected: client=${clientId}, order=${orderId}`);
        });
        connection.socket.on('error', (error) => {
            logger_1.Logger.error(`WebSocket error for client ${clientId}:`, error);
        });
    });
}
//# sourceMappingURL=websocket.js.map