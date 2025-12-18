// import { Pool, Client } from 'pg';
// import { Logger } from '../utils/logger';

// // Create a client for database initialization
// const initClient = new Client({
//   host: process.env.DB_HOST || 'localhost',
//   port: parseInt(process.env.DB_PORT || '5433'),
//   database: 'postgres', // Connect to default database first
//   user: process.env.DB_USER || 'postgres',
//   password: process.env.DB_PASSWORD || '2003',
// });

// const pool = new Pool({
//   host: process.env.DB_HOST || 'localhost',
//   port: parseInt(process.env.DB_PORT || '5433'),
//   database: process.env.DB_NAME || 'order_engine',
//   user: process.env.DB_USER || 'postgres',
//   password: process.env.DB_PASSWORD || '2003',
// });

// export async function initializeDatabase() {
//   try {
//     // First, create database if it doesn't exist
//     await initClient.connect();
    
//     const dbName = process.env.DB_NAME || 'order_engine';
//     const result = await initClient.query(
//       `SELECT 1 FROM pg_database WHERE datname = $1`,
//       [dbName]
//     );
    
//     if (result.rows.length === 0) {
//       Logger.info(`Creating database: ${dbName}`);
//       await initClient.query(`CREATE DATABASE ${dbName}`);
//     }
    
//     await initClient.end();
    
//     // Now connect to the actual database and create tables
//     const client = await pool.connect();
    
//     await client.query(`
//       CREATE TABLE IF NOT EXISTS orders (
//         id VARCHAR(255) PRIMARY KEY,
//         user_id VARCHAR(255) NOT NULL,
//         type VARCHAR(50) NOT NULL,
//         token_in VARCHAR(50) NOT NULL,
//         token_out VARCHAR(50) NOT NULL,
//         amount_in DECIMAL NOT NULL,
//         slippage DECIMAL NOT NULL,
//         status VARCHAR(50) NOT NULL,
//         dex_used VARCHAR(50),
//         executed_price DECIMAL,
//         transaction_hash VARCHAR(255),
//         error_reason TEXT,
//         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
//         updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
//       );
//     `);
    
//     client.release();
//     Logger.info('Database initialized successfully');
    
//   } catch (error: any) {
//     Logger.error('Database initialization error:', error.message);
//     Logger.warn('Running in memory-only mode. Database features disabled.');
//   }
// }

// // Fallback in-memory storage
// const memoryStorage = new Map();

// export async function saveOrder(order: any) {
//   try {
//     const query = `
//       INSERT INTO orders (
//         id, user_id, type, token_in, token_out, amount_in, 
//         slippage, status, created_at, updated_at
//       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
//     `;
    
//     await pool.query(query, [
//       order.id,
//       order.userId,
//       order.type,
//       order.tokenIn,
//       order.tokenOut,
//       order.amountIn,
//       order.slippage,
//       order.status,
//       order.createdAt,
//       order.updatedAt
//     ]);
//   } catch (error) {
//     Logger.warn('Database save failed, using memory storage');
//     memoryStorage.set(order.id, order);
//   }
// }

// export async function updateOrderStatus(
//   orderId: string, 
//   status: string, 
//   dexUsed?: string, 
//   executedPrice?: number,
//   transactionHash?: string,
//   errorReason?: string
// ) {
//   try {
//     const query = `
//       UPDATE orders 
//       SET status = $1, 
//           dex_used = $2, 
//           executed_price = $3, 
//           transaction_hash = $4,
//           error_reason = $5,
//           updated_at = CURRENT_TIMESTAMP
//       WHERE id = $6
//     `;
    
//     await pool.query(query, [
//       status,
//       dexUsed,
//       executedPrice,
//       transactionHash,
//       errorReason,
//       orderId
//     ]);
//   } catch (error) {
//     Logger.warn('Database update failed, updating memory storage');
//     const order = memoryStorage.get(orderId);
//     if (order) {
//       order.status = status;
//       order.dexUsed = dexUsed;
//       order.executedPrice = executedPrice;
//       order.transactionHash = transactionHash;
//       order.errorReason = errorReason;
//       order.updatedAt = new Date();
//       memoryStorage.set(orderId, order);
//     }
//   }
// }

// export async function getOrder(orderId: string) {
//   try {
//     const result = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
//     return result.rows[0];
//   } catch (error) {
//     Logger.warn('Database get failed, checking memory storage');
//     return memoryStorage.get(orderId);
//   }
// }

// export { pool };


import { Pool, Client } from 'pg';
import { Logger } from '../utils/logger';

let pool: Pool;
let memoryStorage = new Map();

export async function initializeDatabase() {
  try {
    // Force IPv4 by using 127.0.0.1 instead of localhost
    const dbHost = process.env.DB_HOST === 'localhost' ? '127.0.0.1' : process.env.DB_HOST;
    
    const initClient = new Client({
      host: dbHost || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: 'postgres',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '2003',
      connectionTimeoutMillis: 5000,
    });

    await initClient.connect();
    
    const dbName = process.env.DB_NAME || 'order_engine';
    const result = await initClient.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbName]
    );
    
    if (result.rows.length === 0) {
      Logger.info(`Creating database: ${dbName}`);
      await initClient.query(`CREATE DATABASE ${dbName}`);
    }
    
    await initClient.end();
    
    pool = new Pool({
      host: dbHost || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'order_engine',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '2003',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    const client = await pool.connect();
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        token_in VARCHAR(50) NOT NULL,
        token_out VARCHAR(50) NOT NULL,
        amount_in DECIMAL NOT NULL,
        slippage DECIMAL NOT NULL,
        status VARCHAR(50) NOT NULL,
        dex_used VARCHAR(50),
        executed_price DECIMAL,
        transaction_hash VARCHAR(255),
        error_reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    client.release();
    Logger.info('✅ Database initialized successfully');
    
  } catch (error: any) {
    Logger.error('❌ Database initialization error:', error.message);
    Logger.warn('⚠️ Running in memory-only mode. Database features disabled.');
    pool = new Pool();
  }
}


export async function saveOrder(order: any) {
  try {
    const query = `
      INSERT INTO orders (
        id, user_id, type, token_in, token_out, amount_in, 
        slippage, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `;
    
    await pool.query(query, [
      order.id,
      order.userId,
      order.type,
      order.tokenIn,
      order.tokenOut,
      order.amountIn,
      order.slippage,
      order.status,
      order.createdAt,
      order.updatedAt
    ]);
  } catch (error) {
    Logger.warn('📝 Database save failed, using memory storage');
    memoryStorage.set(order.id, order);
  }
}

export async function updateOrderStatus(
  orderId: string, 
  status: string, 
  dexUsed?: string, 
  executedPrice?: number,
  transactionHash?: string,
  errorReason?: string
) {
  try {
    const query = `
      UPDATE orders 
      SET status = $1, 
          dex_used = $2, 
          executed_price = $3, 
          transaction_hash = $4,
          error_reason = $5,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $6
    `;
    
    await pool.query(query, [
      status,
      dexUsed,
      executedPrice,
      transactionHash,
      errorReason,
      orderId
    ]);
  } catch (error) {
    Logger.warn('📝 Database update failed, updating memory storage');
    const order = memoryStorage.get(orderId);
    if (order) {
      order.status = status;
      order.dexUsed = dexUsed;
      order.executedPrice = executedPrice;
      order.transactionHash = transactionHash;
      order.errorReason = errorReason;
      order.updatedAt = new Date();
      memoryStorage.set(orderId, order);
    }
  }
}

export async function getOrder(orderId: string) {
  try {
    const result = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    return result.rows[0];
  } catch (error) {
    Logger.warn('📝 Database get failed, checking memory storage');
    return memoryStorage.get(orderId);
  }
}

export { pool };