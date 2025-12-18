// // import { Queue, Worker, Job } from 'bullmq';
// // import IORedis from 'ioredis';
// // import { Logger } from '../utils/logger';
// // import { Order, OrderStatus } from '../models/order';
// // import { MockDexRouter } from './dexRouter';
// // import { updateOrderStatus } from '../models/database';
// // import { WebSocketService } from './websocketService';

// // // Create Redis connection with retry logic
// // let connection: IORedis;

// // try {
// //   connection = new IORedis({
// //     host: process.env.REDIS_HOST || 'redis',
// //     port: parseInt(process.env.REDIS_PORT || '6379'),
// //     maxRetriesPerRequest: null,
// //     retryStrategy: (times) => {
// //       const delay = Math.min(times * 50, 2000);
// //       return delay;
// //     },
// //   });

// //   connection.on('error', (error) => {
// //     Logger.error('Redis connection error:', error);
// //   });

// //   connection.on('connect', () => {
// //     Logger.info('✅ Connected to Redis');
// //   });

// // } catch (error) {
// //   Logger.error('❌ Failed to connect to Redis:', error);
// //   // Create a mock connection object
// //   connection = {
// //     disconnect: () => {},
// //     quit: () => Promise.resolve(),
// //   } as any;
// // }

// // export class QueueService {
// //   private orderQueue: Queue;
// //   private dexRouter: MockDexRouter;
// //   private wsService: WebSocketService;
// //   private activeWorkers: Set<string> = new Set();
// //   private isRedisAvailable: boolean = true;

// //   constructor() {
// //     try {
// //       this.orderQueue = new Queue('order-execution', { connection });
// //       this.initializeWorker();
// //       Logger.info('✅ Queue service initialized with Redis');
// //     } catch (error) {
// //       Logger.warn('⚠️ Redis not available, using in-memory queue');
// //       this.isRedisAvailable = false;
// //       // Create mock queue
// //       this.orderQueue = {
// //         add: async (name: string, data: any, opts: any) => {
// //           // Process immediately in memory
// //           setTimeout(() => this.processOrderImmediately(data), 100);
// //           return { id: data.id } as any;
// //         },
// //         getWaitingCount: () => Promise.resolve(0),
// //         getActiveCount: () => Promise.resolve(0),
// //         getCompletedCount: () => Promise.resolve(0),
// //         getFailedCount: () => Promise.resolve(0),
// //         close: () => Promise.resolve(),
// //       } as any;
// //     }
    
// //     this.dexRouter = new MockDexRouter();
// //     this.wsService = WebSocketService.getInstance();
// //   }

// //   private initializeWorker() {
// //     if (!this.isRedisAvailable) return;

// //     try {
// //       // Create a worker that processes up to 10 concurrent jobs
// //       const worker = new Worker('order-execution', 
// //         async (job: Job) => {
// //           await this.processOrder(job);
// //         }, 
// //         { 
// //           connection, 
// //           concurrency: 10,
// //           limiter: {
// //             max: 100,
// //             duration: 60000
// //           }
// //         }
// //       );

// //       worker.on('completed', (job) => {
// //         Logger.info(`✅ Job ${job.id} completed successfully`);
// //         this.activeWorkers.delete(job.id as string);
// //       });

// //       worker.on('failed', (job, err) => {
// //         Logger.error(`❌ Job ${job?.id} failed:`, err);
// //         if (job) {
// //           this.activeWorkers.delete(job.id as string);
// //         }
// //       });

// //       worker.on('error', (err) => {
// //         Logger.error('❌ Worker error:', err);
// //       });

// //       Logger.info('✅ Worker initialized');
// //     } catch (error) {
// //       Logger.error('❌ Failed to initialize worker:', error);
// //     }
// //   }

// //   private async processOrderImmediately(order: Order) {
// //     this.activeWorkers.add(order.id);
    
// //     try {
// //       // Update status: pending → routing
// //       await this.updateOrderAndBroadcast(order.id, 'routing');

// //       // Get best quote from DEXes
// //       const bestQuote = await this.dexRouter.getBestQuote(
// //         order.tokenIn, 
// //         order.tokenOut, 
// //         order.amountIn
// //       );
      
// //       // Update status: routing → building
// //       await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);

// //       // Execute swap with retry logic
// //       let executionResult;
// //       let attempts = 0;
// //       const maxAttempts = 3;

// //       while (attempts < maxAttempts) {
// //         try {
// //           executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
// //             ...order,
// //             bestQuote
// //           });
// //           break;
// //         } catch (error) {
// //           attempts++;
// //           if (attempts === maxAttempts) {
// //             throw new Error(`Failed after ${maxAttempts} attempts: ${error}`);
// //           }
// //           // Exponential backoff
// //           await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
// //         }
// //       }
      
// //       if (!executionResult) {
// //         throw new Error('Execution failed');
// //       }

// //       // Update status: building → submitted
// //       await this.updateOrderAndBroadcast(
// //         order.id, 
// //         'submitted', 
// //         bestQuote.dex, 
// //         executionResult.executedPrice,
// //         executionResult.txHash
// //       );

// //       // Simulate confirmation delay
// //       await new Promise(resolve => setTimeout(resolve, 1000));
      
// //       // Update status: submitted → confirmed
// //       await this.updateOrderAndBroadcast(
// //         order.id, 
// //         'confirmed', 
// //         bestQuote.dex, 
// //         executionResult.executedPrice,
// //         executionResult.txHash
// //       );

// //       Logger.info(`✅ Order ${order.id} processed successfully`);

// //     } catch (error: any) {
// //       Logger.error(`❌ Failed to process order ${order.id}:`, error);
      
// //       await this.updateOrderAndBroadcast(
// //         order.id, 
// //         'failed', 
// //         undefined, 
// //         undefined, 
// //         undefined, 
// //         error.message
// //       );
      
// //     } finally {
// //       this.activeWorkers.delete(order.id);
// //     }
// //   }

// //   async addOrder(order: Order): Promise<void> {
// //     if (this.isRedisAvailable) {
// //       // Add order to queue with retry configuration
// //       await this.orderQueue.add('execute-order', order, {
// //         jobId: order.id,
// //         attempts: 3,
// //         backoff: {
// //           type: 'exponential',
// //           delay: 1000
// //         },
// //         removeOnComplete: true,
// //         removeOnFail: 50
// //       });

// //       Logger.info(`📥 Order ${order.id} added to Redis queue`);
// //     } else {
// //       // Process immediately in memory
// //       Logger.info(`📥 Order ${order.id} processed in memory`);
// //       this.processOrderImmediately(order);
// //     }
// //   }

// //   private async processOrder(job: Job): Promise<void> {
// //     const order = job.data as Order;
// //     this.activeWorkers.add(order.id);
    
// //     try {
// //       // Update status: pending → routing
// //       await this.updateOrderAndBroadcast(order.id, 'routing');
// //       await job.updateProgress(20);

// //       // Get best quote from DEXes
// //       const bestQuote = await this.dexRouter.getBestQuote(
// //         order.tokenIn, 
// //         order.tokenOut, 
// //         order.amountIn
// //       );
      
// //       await job.updateProgress(40);
      
// //       // Update status: routing → building
// //       await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);
// //       await job.updateProgress(60);

// //       // Execute swap with retry logic
// //       let executionResult;
// //       let attempts = 0;
// //       const maxAttempts = 3;

// //       while (attempts < maxAttempts) {
// //         try {
// //           executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
// //             ...order,
// //             bestQuote
// //           });
// //           break;
// //         } catch (error) {
// //           attempts++;
// //           if (attempts === maxAttempts) {
// //             throw new Error(`Failed after ${maxAttempts} attempts: ${error}`);
// //           }
// //           // Exponential backoff
// //           await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
// //         }
// //       }

// //       await job.updateProgress(80);
      
// //       if (!executionResult) {
// //         throw new Error('Execution failed');
// //       }

// //       // Update status: building → submitted
// //       await this.updateOrderAndBroadcast(
// //         order.id, 
// //         'submitted', 
// //         bestQuote.dex, 
// //         executionResult.executedPrice,
// //         executionResult.txHash
// //       );

// //       // Simulate confirmation delay
// //       await new Promise(resolve => setTimeout(resolve, 1000));
      
// //       // Update status: submitted → confirmed
// //       await this.updateOrderAndBroadcast(
// //         order.id, 
// //         'confirmed', 
// //         bestQuote.dex, 
// //         executionResult.executedPrice,
// //         executionResult.txHash
// //       );

// //       await job.updateProgress(100);
// //       Logger.info(`✅ Order ${order.id} processed successfully`);

// //     } catch (error: any) {
// //       Logger.error(`❌ Failed to process order ${order.id}:`, error);
      
// //       await this.updateOrderAndBroadcast(
// //         order.id, 
// //         'failed', 
// //         undefined, 
// //         undefined, 
// //         undefined, 
// //         error.message
// //       );
      
// //       throw error;
// //     } finally {
// //       this.activeWorkers.delete(order.id);
// //     }
// //   }

// //   private async updateOrderAndBroadcast(
// //     orderId: string, 
// //     status: OrderStatus, 
// //     dexUsed?: string, 
// //     executedPrice?: number,
// //     transactionHash?: string,
// //     errorReason?: string
// //   ): Promise<void> {
// //     // Update database
// //     await updateOrderStatus(orderId, status, dexUsed, executedPrice, transactionHash, errorReason);
    
// //     // Broadcast to WebSocket clients
// //     this.wsService.broadcastToOrder(orderId, {
// //       orderId,
// //       status,
// //       dexUsed,
// //       executedPrice,
// //       transactionHash,
// //       errorReason,
// //       timestamp: new Date()
// //     });

// //     Logger.info(`📊 Order ${orderId} status updated to ${status}`);
// //   }

// //   async getQueueStats(): Promise<any> {
// //     if (this.isRedisAvailable) {
// //       const [waiting, active, completed, failed] = await Promise.all([
// //         this.orderQueue.getWaitingCount(),
// //         this.orderQueue.getActiveCount(),
// //         this.orderQueue.getCompletedCount(),
// //         this.orderQueue.getFailedCount()
// //       ]);

// //       return {
// //         waiting,
// //         active,
// //         completed,
// //         failed,
// //         activeWorkers: Array.from(this.activeWorkers),
// //         redis: 'connected'
// //       };
// //     } else {
// //       return {
// //         waiting: 0,
// //         active: this.activeWorkers.size,
// //         completed: 0,
// //         failed: 0,
// //         activeWorkers: Array.from(this.activeWorkers),
// //         redis: 'disconnected (memory mode)'
// //       };
// //     }
// //   }

// //   async cleanup(): Promise<void> {
// //     if (this.isRedisAvailable) {
// //       await this.orderQueue.close();
// //       await connection.quit();
// //     }
// //   }
// // }

// import { Queue, Worker, Job } from 'bullmq';
// import IORedis from 'ioredis';
// import { Logger } from '../utils/logger';
// import { Order, OrderStatus } from '../models/order';
// import { MockDexRouter } from './dexRouter';
// import { updateOrderStatus } from '../models/database';
// import { WebSocketService } from './websocketService';

// // Create Redis connection with localhost
// let connection: IORedis;
// let redisAvailable = false;
// let connectionAttempted = false;

// // Function to initialize Redis connection
// async function initializeRedisConnection() {
//   if (connectionAttempted) return;
  
//   connectionAttempted = true;
  
//   try {
//     // Use 127.0.0.1 instead of localhost for Windows IPv4
//     const redisHost = process.env.REDIS_HOST === 'localhost' ? '127.0.0.1' : process.env.REDIS_HOST;
    
//     connection = new IORedis({
//       host: redisHost || '127.0.0.1',
//       port: parseInt(process.env.REDIS_PORT || '6379'),
//       maxRetriesPerRequest: 0, // Changed from null to 0 and removed duplicate
//       retryStrategy: (times) => {
//         const delay = Math.min(times * 50, 2000);
//         return delay;
//       },
//       enableOfflineQueue: false,
//       lazyConnect: true,
//       connectTimeout: 2000,
//     });

//     // Test connection
//     try {
//       await connection.ping();
//       redisAvailable = true;
//       Logger.info('✅ Connected to Redis');
//     } catch (pingError) {
//       redisAvailable = false;
//       Logger.warn('⚠️ Redis not available, using in-memory mode');
//       // Close the connection to avoid retries
//       await connection.quit().catch(() => {});
//     }

//     connection.on('error', (error) => {
//       if (redisAvailable) {
//         Logger.warn('Redis connection error:', error.message);
//       }
//       redisAvailable = false;
//     });

//     connection.on('connect', () => {
//       redisAvailable = true;
//       Logger.info('✅ Connected to Redis');
//     });

//   } catch (error) {
//     Logger.warn('⚠️ Redis initialization warning:', error);
//     redisAvailable = false;
//   }
// }

// // Initialize Redis connection
// initializeRedisConnection().catch(() => {
//   redisAvailable = false;
// });

// export class QueueService {
//   private orderQueue: any;
//   private dexRouter: MockDexRouter;
//   private wsService: WebSocketService;
//   private activeWorkers: Set<string> = new Set();
//   private memoryQueue: Order[] = [];
//   private memoryCompleted: Order[] = [];
//   private memoryFailed: Array<Order & { errorMessage?: string }> = [];

//   constructor() {
//     this.dexRouter = new MockDexRouter();
//     this.wsService = WebSocketService.getInstance();
    
//     // Initialize with memory queue by default
//     this.initializeMemoryQueue();
    
//     // Try to initialize Redis queue after a delay
//     setTimeout(() => {
//       this.tryInitializeRedisQueue();
//     }, 1000);
//   }

//   private async tryInitializeRedisQueue() {
//     if (redisAvailable && connection) {
//       try {
//         // Test connection again
//         await connection.ping();
        
//         this.orderQueue = new Queue('order-execution', { 
//           connection,
//           defaultJobOptions: {
//             attempts: 3,
//             backoff: {
//               type: 'exponential',
//               delay: 1000
//             },
//             removeOnComplete: true,
//             removeOnFail: 50
//           }
//         });
        
//         this.initializeWorker();
//         Logger.info('✅ Queue service initialized with Redis');
        
//         // Move any pending memory orders to Redis
//         if (this.memoryQueue.length > 0) {
//           Logger.info(`📤 Moving ${this.memoryQueue.length} orders from memory to Redis`);
//           const orders = [...this.memoryQueue];
//           this.memoryQueue = [];
          
//           for (const order of orders) {
//             await this.addOrder(order);
//           }
//         }
        
//       } catch (error) {
//         Logger.warn('⚠️ Redis queue initialization failed:', error);
//         redisAvailable = false;
//       }
//     } else {
//       Logger.warn('⚠️ Using in-memory queue (Redis not available)');
//     }
//   }

//   private initializeMemoryQueue() {
//     // Process memory queue every 500ms
//     setInterval(() => {
//       if (this.memoryQueue.length > 0 && this.activeWorkers.size < 10) {
//         const order = this.memoryQueue.shift();
//         if (order) {
//           this.processOrderImmediately(order);
//         }
//       }
//     }, 500);
//   }

//   private initializeWorker() {
//     if (!redisAvailable || !this.orderQueue) return;

//     try {
//       const worker = new Worker('order-execution', 
//         async (job: Job) => {
//           await this.processOrder(job);
//         }, 
//         { 
//           connection, 
//           concurrency: 10,
//           limiter: {
//             max: 100,
//             duration: 60000
//           },
//           skipStalledCheck: true
//         }
//       );

//       worker.on('completed', (job) => {
//         Logger.info(`✅ Job ${job.id} completed`);
//         this.activeWorkers.delete(job.id as string);
//         this.memoryCompleted.push(job.data);
//       });

//       worker.on('failed', (job, err) => {
//         Logger.error(`❌ Job ${job?.id} failed:`, err.message);
//         if (job) {
//           this.activeWorkers.delete(job.id as string);
//           const failedOrder = {
//             ...job.data,
//             errorMessage: err.message
//           };
//           this.memoryFailed.push(failedOrder);
//         }
//       });

//       worker.on('error', (err) => {
//         Logger.warn('Worker error:', err.message);
//         redisAvailable = false;
//       });

//     } catch (error) {
//       Logger.warn('⚠️ Worker initialization failed:', error);
//       redisAvailable = false;
//     }
//   }

//   private async processOrderImmediately(order: Order) {
//     this.activeWorkers.add(order.id);
    
//     try {
//       await this.updateOrderAndBroadcast(order.id, 'routing');

//       const bestQuote = await this.dexRouter.getBestQuote(
//         order.tokenIn, 
//         order.tokenOut, 
//         order.amountIn
//       );
      
//       await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);

//       let executionResult;
//       let attempts = 0;
//       const maxAttempts = 3;

//       while (attempts < maxAttempts) {
//         try {
//           executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
//             ...order,
//             bestQuote
//           });
//           break;
//         } catch (error: any) {
//           attempts++;
//           if (attempts === maxAttempts) {
//             throw new Error(`Failed after ${maxAttempts} attempts: ${error.message}`);
//           }
//           await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
//         }
//       }
      
//       if (!executionResult) {
//         throw new Error('Execution failed');
//       }

//       await this.updateOrderAndBroadcast(
//         order.id, 
//         'submitted', 
//         bestQuote.dex, 
//         executionResult.executedPrice,
//         executionResult.txHash
//       );

//       await new Promise(resolve => setTimeout(resolve, 1000));
      
//       await this.updateOrderAndBroadcast(
//         order.id, 
//         'confirmed', 
//         bestQuote.dex, 
//         executionResult.executedPrice,
//         executionResult.txHash
//       );

//       this.memoryCompleted.push(order);
//       Logger.info(`✅ Order ${order.id} processed (memory mode)`);

//     } catch (error: any) {
//       Logger.error(`❌ Failed to process order ${order.id}:`, error.message);
      
//       await this.updateOrderAndBroadcast(
//         order.id, 
//         'failed', 
//         undefined, 
//         undefined, 
//         undefined, 
//         error.message
//       );
      
//       const failedOrder = {
//         ...order,
//         errorMessage: error.message
//       };
//       this.memoryFailed.push(failedOrder);
//     } finally {
//       this.activeWorkers.delete(order.id);
//     }
//   }

//   async addOrder(order: Order): Promise<void> {
//     if (redisAvailable && this.orderQueue) {
//       try {
//         await this.orderQueue.add('execute-order', order, {
//           jobId: order.id,
//           attempts: 3,
//           backoff: { type: 'exponential', delay: 1000 },
//           removeOnComplete: true,
//           removeOnFail: 50
//         });
//         Logger.info(`📥 Order ${order.id} added to Redis queue`);
//       } catch (error) {
//         Logger.warn('⚠️ Redis queue failed, switching to memory mode');
//         redisAvailable = false;
//         this.memoryQueue.push(order);
//         Logger.info(`📥 Order ${order.id} added to memory queue`);
//       }
//     } else {
//       this.memoryQueue.push(order);
//       Logger.info(`📥 Order ${order.id} added to memory queue`);
//     }
//   }

//   private async processOrder(job: Job): Promise<void> {
//     const order = job.data as Order;
//     this.activeWorkers.add(order.id);
    
//     try {
//       await this.updateOrderAndBroadcast(order.id, 'routing');
      
//       const bestQuote = await this.dexRouter.getBestQuote(
//         order.tokenIn, 
//         order.tokenOut, 
//         order.amountIn
//       );
      
//       await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);

//       let executionResult;
//       let attempts = 0;
//       const maxAttempts = 3;

//       while (attempts < maxAttempts) {
//         try {
//           executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
//             ...order,
//             bestQuote
//           });
//           break;
//         } catch (error: any) {
//           attempts++;
//           if (attempts === maxAttempts) {
//             throw new Error(`Failed after ${maxAttempts} attempts: ${error.message}`);
//           }
//           await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
//         }
//       }
      
//       if (!executionResult) {
//         throw new Error('Execution failed');
//       }

//       await this.updateOrderAndBroadcast(
//         order.id, 
//         'submitted', 
//         bestQuote.dex, 
//         executionResult.executedPrice,
//         executionResult.txHash
//       );

//       await new Promise(resolve => setTimeout(resolve, 1000));
      
//       await this.updateOrderAndBroadcast(
//         order.id, 
//         'confirmed', 
//         bestQuote.dex, 
//         executionResult.executedPrice,
//         executionResult.txHash
//       );

//       this.memoryCompleted.push(order);
//       Logger.info(`✅ Order ${order.id} processed (Redis mode)`);

//     } catch (error: any) {
//       Logger.error(`❌ Failed to process order ${order.id}:`, error.message);
      
//       await this.updateOrderAndBroadcast(
//         order.id, 
//         'failed', 
//         undefined, 
//         undefined, 
//         undefined, 
//         error.message
//       );
      
//       const failedOrder = {
//         ...order,
//         errorMessage: error.message
//       };
//       this.memoryFailed.push(failedOrder);
//       throw error;
//     } finally {
//       this.activeWorkers.delete(order.id);
//     }
//   }

//   private async updateOrderAndBroadcast(
//     orderId: string, 
//     status: OrderStatus, 
//     dexUsed?: string, 
//     executedPrice?: number,
//     transactionHash?: string,
//     errorReason?: string
//   ): Promise<void> {
//     try {
//       await updateOrderStatus(orderId, status, dexUsed, executedPrice, transactionHash, errorReason);
//     } catch (error) {
//       Logger.warn('⚠️ Database update warning:', error);
//     }
    
//     this.wsService.broadcastToOrder(orderId, {
//       orderId,
//       status,
//       dexUsed,
//       executedPrice,
//       transactionHash,
//       errorReason,
//       timestamp: new Date()
//     });

//     Logger.info(`📊 Order ${orderId} → ${status}`);
//   }

//   async getQueueStats(): Promise<any> {
//     // Always return memory stats
//     const memoryStats = {
//       memoryWaiting: this.memoryQueue.length,
//       memoryActive: this.activeWorkers.size,
//       memoryCompleted: this.memoryCompleted.length,
//       memoryFailed: this.memoryFailed.length,
//       activeWorkers: Array.from(this.activeWorkers),
//     };

//     if (redisAvailable && this.orderQueue) {
//       try {
//         const [redisWaiting, redisActive, redisCompleted, redisFailed] = await Promise.all([
//           this.orderQueue.getWaitingCount(),
//           this.orderQueue.getActiveCount(),
//           this.orderQueue.getCompletedCount(),
//           this.orderQueue.getFailedCount()
//         ]);

//         return {
//           waiting: redisWaiting,
//           active: redisActive,
//           completed: redisCompleted,
//           failed: redisFailed,
//           ...memoryStats,
//           queueType: 'redis',
//           redis: 'connected'
//         };
//       } catch (error) {
//         Logger.warn('⚠️ Redis stats failed:', error);
//         redisAvailable = false;
//         // Return memory stats only
//         return {
//           waiting: this.memoryQueue.length,
//           active: this.activeWorkers.size,
//           completed: this.memoryCompleted.length,
//           failed: this.memoryFailed.length,
//           ...memoryStats,
//           queueType: 'memory',
//           redis: 'disconnected',
//           status: 'operational'
//         };
//       }
//     }
    
//     return {
//       waiting: this.memoryQueue.length,
//       active: this.activeWorkers.size,
//       completed: this.memoryCompleted.length,
//       failed: this.memoryFailed.length,
//       ...memoryStats,
//       queueType: 'memory',
//       redis: 'disconnected',
//       status: 'operational'
//     };
//   }

//   async cleanup(): Promise<void> {
//     if (redisAvailable && connection) {
//       try {
//         await this.orderQueue?.close();
//         await connection.quit();
//       } catch (error) {
//         Logger.warn('⚠️ Cleanup warning:', error);
//       }
//     }
//   }
// }
import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { Logger } from '../utils/logger';
import { Order, OrderStatus } from '../models/order';
import { MockDexRouter } from './dexRouter';
import { updateOrderStatus } from '../models/database';
import { WebSocketService } from './websocketService';

// Create Redis connection with localhost
let connection: IORedis;
let redisAvailable = false;
let connectionAttempted = false;

// Function to initialize Redis connection
async function initializeRedisConnection() {
  if (connectionAttempted) return;
  
  connectionAttempted = true;
  
  try {
    // Use 127.0.0.1 instead of localhost for Windows IPv4
    const redisHost = process.env.REDIS_HOST === 'localhost' ? '127.0.0.1' : process.env.REDIS_HOST;
    
    connection = new IORedis({
      host: redisHost || '127.0.0.1',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: 0,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      enableOfflineQueue: false,
      lazyConnect: true,
      connectTimeout: 2000,
    });

    // Test connection
    try {
      await connection.ping();
      redisAvailable = true;
      Logger.info('✅ Connected to Redis');
    } catch (pingError) {
      redisAvailable = false;
      Logger.warn('⚠️ Redis not available, using in-memory mode');
      // Close the connection to avoid retries
      await connection.quit().catch(() => {});
    }

    connection.on('error', (error) => {
      if (redisAvailable) {
        Logger.warn('Redis connection error:', error.message);
      }
      redisAvailable = false;
    });

    connection.on('connect', () => {
      redisAvailable = true;
      Logger.info('✅ Connected to Redis');
    });

  } catch (error) {
    Logger.warn('⚠️ Redis initialization warning:', error);
    redisAvailable = false;
  }
}

// Initialize Redis connection
initializeRedisConnection().catch(() => {
  redisAvailable = false;
});

// Simple in-memory queue implementation
class MemoryQueue {
  private waiting: Map<string, Order> = new Map();
  private active: Map<string, Order> = new Map();
  private completed: Map<string, Order> = new Map();
  private failed: Map<string, Order> = new Map();

  add(order: Order) {
    this.waiting.set(order.id, order);
  }

  getNext(): Order | null {
    if (this.waiting.size === 0) return null;
    
    const [firstKey] = this.waiting.keys();
    const order = this.waiting.get(firstKey)!;
    this.waiting.delete(firstKey);
    this.active.set(firstKey, order);
    return order;
  }

  markCompleted(orderId: string) {
    const order = this.active.get(orderId);
    if (order) {
      this.active.delete(orderId);
      this.completed.set(orderId, order);
    }
  }

  markFailed(orderId: string, error: string) {
    const order = this.active.get(orderId);
    if (order) {
      this.active.delete(orderId);
      const failedOrder = { ...order, errorMessage: error };
      this.failed.set(orderId, failedOrder as Order);
    }
  }

  getStats() {
    return {
      waiting: this.waiting.size,
      active: this.active.size,
      completed: this.completed.size,
      failed: this.failed.size
    };
  }
}

export class QueueService {
  private orderQueue: any;
  private dexRouter: MockDexRouter;
  private wsService: WebSocketService;
  private memoryQueue: MemoryQueue;
  private isProcessing = false;
  private maxConcurrent = 10;

  constructor() {
    this.dexRouter = new MockDexRouter();
    this.wsService = WebSocketService.getInstance();
    this.memoryQueue = new MemoryQueue();
    
    // Start processing loop for memory queue
    this.startProcessingLoop();
    
    // Try to initialize Redis queue after a delay
    setTimeout(() => {
      this.tryInitializeRedisQueue();
    }, 1000);
  }

  private async tryInitializeRedisQueue() {
    if (redisAvailable && connection) {
      try {
        // Test connection again
        await connection.ping();
        
        this.orderQueue = new Queue('order-execution', { 
          connection,
          defaultJobOptions: {
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 1000
            },
            removeOnComplete: true,
            removeOnFail: 50
          }
        });
        
        this.initializeWorker();
        Logger.info('✅ Queue service initialized with Redis');
        
      } catch (error) {
        Logger.warn('⚠️ Redis queue initialization failed:', error);
        redisAvailable = false;
      }
    } else {
      Logger.warn('⚠️ Using in-memory queue (Redis not available)');
    }
  }

  private startProcessingLoop() {
    // Process memory queue every 100ms
    setInterval(async () => {
      if (this.isProcessing) return;
      
      const stats = this.memoryQueue.getStats();
      const activeCount = stats.active;
      
      // Process up to maxConcurrent orders
      while (activeCount < this.maxConcurrent) {
        const order = this.memoryQueue.getNext();
        if (!order) break;
        
        this.processOrderInMemory(order);
      }
    }, 100);
  }

  private initializeWorker() {
    if (!redisAvailable || !this.orderQueue) return;

    try {
      const worker = new Worker('order-execution', 
        async (job: Job) => {
          await this.processOrder(job);
        }, 
        { 
          connection, 
          concurrency: 10,
          limiter: {
            max: 100,
            duration: 60000
          },
          skipStalledCheck: true
        }
      );

      worker.on('completed', (job) => {
        Logger.info(`✅ Job ${job.id} completed`);
        if (redisAvailable) {
          this.memoryQueue.markCompleted(job.id as string);
        }
      });

      worker.on('failed', (job, err) => {
        Logger.error(`❌ Job ${job?.id} failed:`, err.message);
        if (job) {
          this.memoryQueue.markFailed(job.id as string, err.message);
        }
      });

      worker.on('error', (err) => {
        Logger.warn('Worker error:', err.message);
        redisAvailable = false;
      });

    } catch (error) {
      Logger.warn('⚠️ Worker initialization failed:', error);
      redisAvailable = false;
    }
  }

  private async processOrderInMemory(order: Order) {
    this.isProcessing = true;
    
    try {
      await this.updateOrderAndBroadcast(order.id, 'routing');

      const bestQuote = await this.dexRouter.getBestQuote(
        order.tokenIn, 
        order.tokenOut, 
        order.amountIn
      );
      
      await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);

      let executionResult;
      let attempts = 0;
      const maxAttempts = 3;

      while (attempts < maxAttempts) {
        try {
          executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
            ...order,
            bestQuote
          });
          break;
        } catch (error: any) {
          attempts++;
          if (attempts === maxAttempts) {
            throw new Error(`Failed after ${maxAttempts} attempts: ${error.message}`);
          }
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
        }
      }
      
      if (!executionResult) {
        throw new Error('Execution failed');
      }

      await this.updateOrderAndBroadcast(
        order.id, 
        'submitted', 
        bestQuote.dex, 
        executionResult.executedPrice,
        executionResult.txHash
      );

      await new Promise(resolve => setTimeout(resolve, 1000));
      
      await this.updateOrderAndBroadcast(
        order.id, 
        'confirmed', 
        bestQuote.dex, 
        executionResult.executedPrice,
        executionResult.txHash
      );

      this.memoryQueue.markCompleted(order.id);
      Logger.info(`✅ Order ${order.id} processed (memory mode)`);

    } catch (error: any) {
      Logger.error(`❌ Failed to process order ${order.id}:`, error.message);
      
      await this.updateOrderAndBroadcast(
        order.id, 
        'failed', 
        undefined, 
        undefined, 
        undefined, 
        error.message
      );
      
      this.memoryQueue.markFailed(order.id, error.message);
    } finally {
      this.isProcessing = false;
    }
  }

  async addOrder(order: Order): Promise<void> {
    if (redisAvailable && this.orderQueue) {
      try {
        await this.orderQueue.add('execute-order', order, {
          jobId: order.id,
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: true,
          removeOnFail: 50
        });
        Logger.info(`📥 Order ${order.id} added to Redis queue`);
      } catch (error) {
        Logger.warn('⚠️ Redis queue failed, switching to memory mode');
        redisAvailable = false;
        this.memoryQueue.add(order);
        Logger.info(`📥 Order ${order.id} added to memory queue`);
      }
    } else {
      this.memoryQueue.add(order);
      Logger.info(`📥 Order ${order.id} added to memory queue (${this.memoryQueue.getStats().waiting} waiting)`);
    }
  }

  private async processOrder(job: Job): Promise<void> {
    const order = job.data as Order;
    
    try {
      await this.updateOrderAndBroadcast(order.id, 'routing');
      
      const bestQuote = await this.dexRouter.getBestQuote(
        order.tokenIn, 
        order.tokenOut, 
        order.amountIn
      );
      
      await this.updateOrderAndBroadcast(order.id, 'building', bestQuote.dex);

      let executionResult;
      let attempts = 0;
      const maxAttempts = 3;

      while (attempts < maxAttempts) {
        try {
          executionResult = await this.dexRouter.executeSwap(bestQuote.dex, {
            ...order,
            bestQuote
          });
          break;
        } catch (error: any) {
          attempts++;
          if (attempts === maxAttempts) {
            throw new Error(`Failed after ${maxAttempts} attempts: ${error.message}`);
          }
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts)));
        }
      }
      
      if (!executionResult) {
        throw new Error('Execution failed');
      }

      await this.updateOrderAndBroadcast(
        order.id, 
        'submitted', 
        bestQuote.dex, 
        executionResult.executedPrice,
        executionResult.txHash
      );

      await new Promise(resolve => setTimeout(resolve, 1000));
      
      await this.updateOrderAndBroadcast(
        order.id, 
        'confirmed', 
        bestQuote.dex, 
        executionResult.executedPrice,
        executionResult.txHash
      );

      Logger.info(`✅ Order ${order.id} processed (Redis mode)`);

    } catch (error: any) {
      Logger.error(`❌ Failed to process order ${order.id}:`, error.message);
      
      await this.updateOrderAndBroadcast(
        order.id, 
        'failed', 
        undefined, 
        undefined, 
        undefined, 
        error.message
      );
      
      throw error;
    }
  }

  private async updateOrderAndBroadcast(
    orderId: string, 
    status: OrderStatus, 
    dexUsed?: string, 
    executedPrice?: number,
    transactionHash?: string,
    errorReason?: string
  ): Promise<void> {
    try {
      await updateOrderStatus(orderId, status, dexUsed, executedPrice, transactionHash, errorReason);
    } catch (error) {
      Logger.warn('⚠️ Database update warning:', error);
    }
    
    this.wsService.broadcastToOrder(orderId, {
      orderId,
      status,
      dexUsed,
      executedPrice,
      transactionHash,
      errorReason,
      timestamp: new Date()
    });

    Logger.info(`📊 Order ${orderId} → ${status}`);
  }

  async getQueueStats(): Promise<any> {
    const memoryStats = this.memoryQueue.getStats();
    
    Logger.info(`📊 Memory Queue Stats:`, memoryStats);

    if (redisAvailable && this.orderQueue) {
      try {
        const [redisWaiting, redisActive, redisCompleted, redisFailed] = await Promise.all([
          this.orderQueue.getWaitingCount(),
          this.orderQueue.getActiveCount(),
          this.orderQueue.getCompletedCount(),
          this.orderQueue.getFailedCount()
        ]);

        // Combine Redis and memory stats
        const combinedStats = {
          waiting: redisWaiting + memoryStats.waiting,
          active: redisActive + memoryStats.active,
          completed: redisCompleted + memoryStats.completed,
          failed: redisFailed + memoryStats.failed
        };

        return {
          ...combinedStats,
          queueType: 'redis',
          redis: 'connected',
          memoryStats,
          redisStats: {
            waiting: redisWaiting,
            active: redisActive,
            completed: redisCompleted,
            failed: redisFailed
          }
        };
      } catch (error) {
        Logger.warn('⚠️ Redis stats failed:', error);
        redisAvailable = false;
      }
    }
    
    // Memory mode only
    return {
      ...memoryStats,
      queueType: 'memory',
      redis: 'disconnected',
      status: 'operational'
    };
  }

  async cleanup(): Promise<void> {
    if (redisAvailable && connection) {
      try {
        await this.orderQueue?.close();
        await connection.quit();
      } catch (error) {
        Logger.warn('⚠️ Cleanup warning:', error);
      }
    }
  }
}