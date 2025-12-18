"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.initializeDatabase = initializeDatabase;
exports.saveOrder = saveOrder;
exports.updateOrderStatus = updateOrderStatus;
exports.getOrder = getOrder;
const pg_1 = require("pg");
const pool = new pg_1.Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'order_engine',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});
exports.pool = pool;
async function initializeDatabase() {
    const client = await pool.connect();
    try {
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
      
      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    `);
        console.log('Database initialized');
    }
    finally {
        client.release();
    }
}
async function saveOrder(order) {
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
}
async function updateOrderStatus(orderId, status, dexUsed, executedPrice, transactionHash, errorReason) {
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
}
async function getOrder(orderId) {
    const result = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    return result.rows[0];
}
//# sourceMappingURL=database.js.map