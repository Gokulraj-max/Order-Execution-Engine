"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebSocketService = void 0;
const ws_1 = require("ws");
const logger_1 = require("../utils/logger");
class WebSocketService {
    constructor() {
        this.clients = new Map();
        this.orderConnections = new Map(); // orderId -> clientIds
    }
    static getInstance() {
        if (!WebSocketService.instance) {
            WebSocketService.instance = new WebSocketService();
        }
        return WebSocketService.instance;
    }
    addClient(clientId, ws) {
        this.clients.set(clientId, ws);
        logger_1.Logger.info(`Client ${clientId} connected. Total clients: ${this.clients.size}`);
        ws.on('close', () => {
            this.removeClient(clientId);
        });
    }
    removeClient(clientId) {
        this.clients.delete(clientId);
        // Remove from all order connections
        this.orderConnections.forEach((clientSet, orderId) => {
            clientSet.delete(clientId);
            if (clientSet.size === 0) {
                this.orderConnections.delete(orderId);
            }
        });
        logger_1.Logger.info(`Client ${clientId} disconnected. Total clients: ${this.clients.size}`);
    }
    subscribeToOrder(clientId, orderId) {
        if (!this.orderConnections.has(orderId)) {
            this.orderConnections.set(orderId, new Set());
        }
        this.orderConnections.get(orderId).add(clientId);
        logger_1.Logger.info(`Client ${clientId} subscribed to order ${orderId}`);
    }
    unsubscribeFromOrder(clientId, orderId) {
        if (this.orderConnections.has(orderId)) {
            this.orderConnections.get(orderId).delete(clientId);
            if (this.orderConnections.get(orderId).size === 0) {
                this.orderConnections.delete(orderId);
            }
        }
    }
    broadcastToOrder(orderId, update) {
        const clientSet = this.orderConnections.get(orderId);
        if (!clientSet) {
            logger_1.Logger.debug(`No clients subscribed to order ${orderId}`);
            return;
        }
        const message = JSON.stringify(update);
        clientSet.forEach(clientId => {
            const client = this.clients.get(clientId);
            if (client && client.readyState === ws_1.WebSocket.OPEN) {
                client.send(message);
            }
            else {
                // Clean up dead connections
                this.unsubscribeFromOrder(clientId, orderId);
            }
        });
        logger_1.Logger.debug(`Broadcasted update for order ${orderId} to ${clientSet.size} clients`);
    }
    broadcastToAll(update) {
        const message = JSON.stringify(update);
        this.clients.forEach((client, clientId) => {
            if (client.readyState === ws_1.WebSocket.OPEN) {
                client.send(message);
            }
            else {
                this.removeClient(clientId);
            }
        });
    }
    getStats() {
        return {
            totalClients: this.clients.size,
            totalOrdersBeingTracked: this.orderConnections.size,
            orderConnections: Array.from(this.orderConnections.entries()).map(([orderId, clients]) => ({
                orderId,
                clientCount: clients.size
            }))
        };
    }
}
exports.WebSocketService = WebSocketService;
//# sourceMappingURL=websocketService.js.map