import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { OrderProcessor } from '../services/orderProcessor';
import { QueueService } from '../services/queueService';
import { WebSocketService } from '../services/websocketService';
import { OrderRequest } from '../models/order';
import { Logger } from '../utils/logger';

export async function orderRoutes(fastify: FastifyInstance) {
  const queueService = new QueueService();
  const orderProcessor = new OrderProcessor(queueService);
  const wsService = WebSocketService.getInstance();

  // POST /api/orders/execute - Submit new order
  fastify.post('/api/orders/execute', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const orderRequest = request.body as OrderRequest;
      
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
    } catch (error: any) {
      Logger.error('Failed to submit order:', error);
      reply.status(400).send({
        success: false,
        error: error.message
      });
    }
  });

  // GET /api/orders/:id - Get order status
  fastify.get('/api/orders/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    
    // This would query the database
    reply.send({
      id,
      status: 'fetched_from_db',
      message: 'Order details would come from database'
    });
  });

  // GET /api/queue/stats - Get queue statistics
  fastify.get('/api/queue/stats', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await orderProcessor.getQueueStats();
      reply.send({
        success: true,
        stats: {
          ...stats,
          wsStats: wsService.getStats()
        }
      });
    } catch (error: any) {
      Logger.error('Failed to get queue stats:', error);
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });

  // GET /api/orders/test/bulk - Test endpoint to submit multiple orders
  fastify.get('/api/orders/test/bulk', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const orderRequests: OrderRequest[] = [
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
        } catch (error: any) {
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
    } catch (error: any) {
      Logger.error('Failed to submit bulk orders:', error);
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });
}