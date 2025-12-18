import { WebSocket } from 'ws';
interface OrderUpdate {
    orderId: string;
    status: string;
    dexUsed?: string;
    executedPrice?: number;
    transactionHash?: string;
    errorReason?: string;
    timestamp: Date;
}
export declare class WebSocketService {
    private static instance;
    private clients;
    private orderConnections;
    private constructor();
    static getInstance(): WebSocketService;
    addClient(clientId: string, ws: WebSocket): void;
    removeClient(clientId: string): void;
    subscribeToOrder(clientId: string, orderId: string): void;
    unsubscribeFromOrder(clientId: string, orderId: string): void;
    broadcastToOrder(orderId: string, update: OrderUpdate): void;
    broadcastToAll(update: any): void;
    getStats(): any;
}
export {};
//# sourceMappingURL=websocketService.d.ts.map