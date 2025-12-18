// import fastify from 'fastify';
// import fastifyWebsocket from '@fastify/websocket';
// import fastifyCors from '@fastify/cors';
// import fastifyStatic from '@fastify/static';
// import path from 'path';
// import { orderRoutes } from './routes/orders';
// import { websocketRoutes } from './routes/websocket';
// import { Logger } from './utils/logger';

// const app = fastify({
//   logger: false  // Disable fastify logger for cleaner output
// });

// // Register plugins
// app.register(fastifyCors, {
//   origin: '*',
//   methods: ['GET', 'POST']
// });

// app.register(fastifyWebsocket);

// // Serve frontend
// const frontendPath = path.join(__dirname, 'frontend');
// app.register(fastifyStatic, {
//   root: frontendPath,
//   prefix: '/'
// });

// // Register routes
// app.register(orderRoutes);
// app.register(websocketRoutes);

// // Health check endpoint
// app.get('/health', async () => {
//   return { status: 'ok', timestamp: new Date(), mode: 'simple' };
// });

// // Start server
// const start = async () => {
//   try {
//     const port = parseInt(process.env.PORT || '3000');
//     const address = await app.listen({ port, host: '0.0.0.0' });
    
//     console.log('\n' + '='.repeat(50));
//     console.log('🚀 Order Execution Engine Started!');
//     console.log('='.repeat(50));
//     console.log(`📡 Server: ${address}`);
//     console.log(`🌐 Frontend: http://localhost:${port}`);
//     console.log('\n📊 API Endpoints:');
//     console.log(`  POST  http://localhost:${port}/api/orders/execute`);
//     console.log(`  GET   http://localhost:${port}/api/queue/stats`);
//     console.log(`  GET   http://localhost:${port}/api/orders/test/bulk`);
//     console.log(`  WS    ws://localhost:${port}/ws`);
//     console.log('\n⚡ Mode: Simple (In-memory storage)');
//     console.log('💡 Note: No Docker required!');
//     console.log('='.repeat(50) + '\n');
    
//   } catch (err) {
//     console.error('❌ Server failed to start:', err);
//     process.exit(1);
//   }
// };

// start();

// // Graceful shutdown
// process.on('SIGTERM', async () => {
//   console.log('\n🔄 Shutting down gracefully...');
//   await app.close();
//   process.exit(0);
// });

// process.on('SIGINT', async () => {
//   console.log('\n🔄 Shutting down gracefully...');
//   await app.close();
//   process.exit(0);
// });

// export { app };


import fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import fastifyCors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { orderRoutes } from './routes/orders';
import { websocketRoutes } from './routes/websocket';
import { initializeDatabase } from './models/database';
import { Logger } from './utils/logger';

const app = fastify({
  logger: {
    level: 'info',
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        ignore: 'pid,hostname',
        translateTime: 'HH:MM:ss'
      }
    }
  }
});

// Register plugins
// app.register(fastifyCors, {
//   origin: '*',
//   methods: ['GET', 'POST']
// });
app.register(fastifyCors, {
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization']
});

app.register(fastifyWebsocket);

// Serve frontend
const frontendPath = path.join(__dirname, 'frontend');
app.register(fastifyStatic, {
  root: frontendPath,
  prefix: '/'
});

// Register routes
app.register(orderRoutes);
app.register(websocketRoutes);

// Health check endpoint
app.get('/health', async () => {
  return { 
    status: 'ok', 
    timestamp: new Date(), 
    service: 'order-execution-engine',
    version: '1.0.0'
  };
});

// Start server
const start = async () => {
  try {
    // Initialize database
    await initializeDatabase();
    
    const port = parseInt(process.env.PORT || '3000');
    const address = await app.listen({ 
      port, 
      host: '0.0.0.0' 
    });
    
    console.log('\n' + '='.repeat(60));
    console.log('🚀 Order Execution Engine - Docker Edition');
    console.log('='.repeat(60));
    console.log(`📡 Server: ${address}`);
    console.log(`🌐 Frontend: http://localhost:${port}`);
    console.log(`🔌 WebSocket: ws://localhost:${port}/ws`);
    console.log('\n📊 API Endpoints:');
    console.log(`  POST  /api/orders/execute      - Submit market order`);
    console.log(`  GET   /api/queue/stats         - Get queue statistics`);
    console.log(`  GET   /api/orders/test/bulk    - Test bulk orders (5)`);
    console.log(`  GET   /health                  - Health check`);
    console.log('\n🛠️  Services:');
    console.log(`  ✅ PostgreSQL: ${process.env.DB_HOST}:${process.env.DB_PORT}`);
    console.log(`  ✅ Redis: ${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);
    console.log(`  ✅ WebSocket Server: Active`);
    console.log('='.repeat(60) + '\n');
    
  } catch (err: any) {
    console.error('❌ Server failed to start:', err.message);
    console.error('Stack:', err.stack);
    process.exit(1);
  }
};

start();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('\n🔄 SIGTERM received. Shutting down gracefully...');
  await app.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('\n🔄 SIGINT received. Shutting down gracefully...');
  await app.close();
  process.exit(0);
});

export { app };