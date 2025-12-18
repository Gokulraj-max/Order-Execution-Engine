import { v4 as uuidv4 } from 'uuid';
import { Order, OrderRequest, OrderStatus } from '../models/order';
import { saveOrder } from '../models/database';
import { QueueService } from './queueService';
import { Logger } from '../utils/logger';

export class OrderProcessor {
  private queueService: QueueService;

  constructor(queueService: QueueService) {
    this.queueService = queueService;
  }

  async submitOrder(orderRequest: OrderRequest): Promise<Order> {
    // Validate order
    this.validateOrder(orderRequest);

    // Create order object
    const order: Order = {
      id: uuidv4(),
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
    await saveOrder(order);

    // Add to processing queue
    await this.queueService.addOrder(order);

    Logger.info(`Order submitted: ${order.id}`);
    
    return order;
  }

  private validateOrder(order: OrderRequest): void {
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

  async getQueueStats(): Promise<any> {
    return await this.queueService.getQueueStats();
  }
}