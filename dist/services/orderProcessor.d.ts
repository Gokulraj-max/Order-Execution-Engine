import { Order, OrderRequest } from '../models/order';
import { QueueService } from './queueService';
export declare class OrderProcessor {
    private queueService;
    constructor(queueService: QueueService);
    submitOrder(orderRequest: OrderRequest): Promise<Order>;
    private validateOrder;
    getQueueStats(): Promise<any>;
}
//# sourceMappingURL=orderProcessor.d.ts.map