import { WebSocket } from 'ws';
import { Logger } from '../utils/logger';

interface OrderUpdate {
  orderId: string;
  status: string;
  dexUsed?: string;
  executedPrice?: number;
  transactionHash?: string;
  errorReason?: string;
  timestamp: Date;
}

export class WebSocketService {
  private static instance: WebSocketService;
  private clients: Map<string, WebSocket> = new Map();
  private orderConnections: Map<string, Set<string>> = new Map(); // orderId -> clientIds

  private constructor() {}

  static getInstance(): WebSocketService {
    if (!WebSocketService.instance) {
      WebSocketService.instance = new WebSocketService();
    }
    return WebSocketService.instance;
  }

  addClient(clientId: string, ws: WebSocket): void {
    this.clients.set(clientId, ws);
    Logger.info(`Client ${clientId} connected. Total clients: ${this.clients.size}`);
    
    ws.on('close', () => {
      this.removeClient(clientId);
    });
  }

  removeClient(clientId: string): void {
    this.clients.delete(clientId);
    
    // Remove from all order connections
    this.orderConnections.forEach((clientSet, orderId) => {
      clientSet.delete(clientId);
      if (clientSet.size === 0) {
        this.orderConnections.delete(orderId);
      }
    });
    
    Logger.info(`Client ${clientId} disconnected. Total clients: ${this.clients.size}`);
  }

  subscribeToOrder(clientId: string, orderId: string): void {
    if (!this.orderConnections.has(orderId)) {
      this.orderConnections.set(orderId, new Set());
    }
    this.orderConnections.get(orderId)!.add(clientId);
    Logger.info(`Client ${clientId} subscribed to order ${orderId}`);
  }

  unsubscribeFromOrder(clientId: string, orderId: string): void {
    if (this.orderConnections.has(orderId)) {
      this.orderConnections.get(orderId)!.delete(clientId);
      if (this.orderConnections.get(orderId)!.size === 0) {
        this.orderConnections.delete(orderId);
      }
    }
  }

  broadcastToOrder(orderId: string, update: OrderUpdate): void {
    const clientSet = this.orderConnections.get(orderId);
    if (!clientSet) {
      Logger.debug(`No clients subscribed to order ${orderId}`);
      return;
    }

    const message = JSON.stringify(update);
    
    clientSet.forEach(clientId => {
      const client = this.clients.get(clientId);
      if (client && client.readyState === WebSocket.OPEN) {
        client.send(message);
      } else {
        // Clean up dead connections
        this.unsubscribeFromOrder(clientId, orderId);
      }
    });
    
    Logger.debug(`Broadcasted update for order ${orderId} to ${clientSet.size} clients`);
  }

  broadcastToAll(update: any): void {
    const message = JSON.stringify(update);
    
    this.clients.forEach((client, clientId) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      } else {
        this.removeClient(clientId);
      }
    });
  }

  getStats(): any {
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