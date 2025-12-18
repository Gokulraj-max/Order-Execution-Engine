import { FastifyInstance, FastifyRequest } from 'fastify';
import WebSocket from 'ws';
import { WebSocketService } from '../services/websocketService';
import { Logger } from '../utils/logger';

export async function websocketRoutes(fastify: FastifyInstance) {
  const wsService = WebSocketService.getInstance();

  fastify.get('/ws', { websocket: true }, (connection, req: FastifyRequest) => {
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
    wsService.addClient(clientId, connection.socket as any);
    
    // Subscribe to order updates
    wsService.subscribeToOrder(clientId, orderId);

    // Send initial connection confirmation
    connection.socket.send(JSON.stringify({
      type: 'connected',
      clientId,
      orderId,
      timestamp: new Date()
    }));

    Logger.info(`WebSocket connected: client=${clientId}, order=${orderId}`);

    connection.socket.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        
        if (data.type === 'ping') {
          connection.socket.send(JSON.stringify({
            type: 'pong',
            timestamp: new Date()
          }));
        }
      } catch (error) {
        Logger.error('Error processing WebSocket message:', error);
      }
    });

    connection.socket.on('close', () => {
      wsService.unsubscribeFromOrder(clientId, orderId);
      wsService.removeClient(clientId);
      Logger.info(`WebSocket disconnected: client=${clientId}, order=${orderId}`);
    });

    connection.socket.on('error', (error) => {
      Logger.error(`WebSocket error for client ${clientId}:`, error);
    });
  });
}