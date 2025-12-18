import { Pool } from 'pg';
declare const pool: Pool;
export declare function initializeDatabase(): Promise<void>;
export declare function saveOrder(order: any): Promise<void>;
export declare function updateOrderStatus(orderId: string, status: string, dexUsed?: string, executedPrice?: number, transactionHash?: string, errorReason?: string): Promise<void>;
export declare function getOrder(orderId: string): Promise<any>;
export { pool };
//# sourceMappingURL=database.d.ts.map