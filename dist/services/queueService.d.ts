import { Order } from '../models/order';
export declare class QueueService {
    private orderQueue;
    private dexRouter;
    private wsService;
    private activeWorkers;
    constructor();
    private initializeWorker;
    addOrder(order: Order): Promise<void>;
    private processOrder;
    private updateOrderAndBroadcast;
    getQueueStats(): Promise<any>;
    cleanup(): Promise<void>;
}
//# sourceMappingURL=queueService.d.ts.map