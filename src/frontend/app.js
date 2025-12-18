// Global variables
let currentOrderId = null;
let ws = null;
let orderLogs = {};
let activeOrders = new Map();

// DOM Elements
const orderForm = document.getElementById('orderForm');
const submitBtn = document.getElementById('submitBtn');
const orderList = document.getElementById('orderList');
const executionLogs = document.getElementById('executionLogs');
const queueStats = document.getElementById('queueStats');
const connectionDot = document.getElementById('connectionDot');
const connectionStatus = document.getElementById('connectionStatus');
const alertDiv = document.getElementById('alert');

// Show alert message
function showAlert(message, type = 'success') {
    alertDiv.textContent = message;
    alertDiv.className = `alert ${type}`;
    setTimeout(() => {
        alertDiv.className = 'alert';
    }, 5000);
}

// Switch between tabs
function switchTab(tabName) {
    // Update tab headers
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    document.querySelector(`.tab[onclick="switchTab('${tabName}')"]`).classList.add('active');
    document.getElementById(`${tabName}Tab`).classList.add('active');
}

// Submit order form
// orderForm.addEventListener('submit', async (e) => {
//     e.preventDefault();
    
//     const orderData = {
//         type: 'market',
//         tokenIn: document.getElementById('tokenIn').value,
//         tokenOut: document.getElementById('tokenOut').value,
//         amountIn: parseFloat(document.getElementById('amountIn').value),
//         slippage: parseFloat(document.getElementById('slippage').value),
//         userId: document.getElementById('userId').value
//     };
    
//     submitBtn.disabled = true;
//     submitBtn.textContent = 'Submitting...';
    
//     try {
//         const response = await fetch('/api/orders/execute', {
//             method: 'POST',
//             headers: {
//                 'Content-Type': 'application/json'
//             },
//             body: JSON.stringify(orderData)
//         });
        
//         const result = await response.json();
        
//         if (result.success) {
//             showAlert(`Order submitted successfully! Order ID: ${result.orderId}`);
//             currentOrderId = result.orderId;
            
//             // Connect WebSocket for this order
//             connectWebSocket(result.orderId, result.clientId);
            
//             // Add order to active orders list
//             addActiveOrder(result.orderId, orderData);
//         } else {
//             showAlert(`Error: ${result.error}`, 'error');
//         }
//     } catch (error) {
//         showAlert(`Network error: ${error.message}`, 'error');
//     } finally {
//         submitBtn.disabled = false;
//         submitBtn.textContent = '🚀 Execute Market Order';
//     }
// });
// Submit order form
orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const orderData = {
        type: 'market',
        tokenIn: document.getElementById('tokenIn').value,
        tokenOut: document.getElementById('tokenOut').value,
        amountIn: parseFloat(document.getElementById('amountIn').value),
        slippage: parseFloat(document.getElementById('slippage').value),
        userId: document.getElementById('userId').value
    };
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    
    try {
        const response = await fetch('/api/orders/execute', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(orderData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(`✅ Order submitted successfully! Order ID: ${result.orderId}`);
            currentOrderId = result.orderId;
            
            // Connect WebSocket for this order (only for single orders)
            if (result.clientId) {
                connectWebSocket(result.orderId, result.clientId);
            }
            
            // Add order to active orders list
            addActiveOrder(result.orderId, orderData);
            
            // Refresh queue stats
            loadQueueStats();
        } else {
            showAlert(`❌ Error: ${result.error}`, 'error');
        }
    } catch (error) {
        showAlert(`❌ Network error: ${error.message}`, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚀 Execute Market Order';
    }
});

// Add active order to the list
function addActiveOrder(orderId, orderData) {
    const order = {
        id: orderId,
        data: orderData,
        status: 'pending',
        logs: []
    };
    
    activeOrders.set(orderId, order);
    updateOrderList();
}

// Update the active orders list
function updateOrderList() {
    orderList.innerHTML = '';
    
    if (activeOrders.size === 0) {
        orderList.innerHTML = '<div class="order-item">No active orders</div>';
        return;
    }
    
    activeOrders.forEach((order, orderId) => {
        const orderElement = document.createElement('div');
        orderElement.className = 'order-item';
        orderElement.innerHTML = `
            <div class="order-header">
                <div class="order-id">${orderId.substring(0, 8)}...</div>
                <div class="order-status" style="background: ${getStatusColor(order.status)}">
                    ${order.status.toUpperCase()}
                </div>
            </div>
            <div>${order.data.amountIn} ${order.data.tokenIn} → ${order.data.tokenOut}</div>
            <div>Slippage: ${order.data.slippage}% | User: ${order.data.userId}</div>
            ${order.transactionHash ? `<div>TX: ${order.transactionHash.substring(0, 16)}...</div>` : ''}
        `;
        orderList.appendChild(orderElement);
    });
}

// Get color for status
function getStatusColor(status) {
    const colors = {
        pending: '#ffc107',
        routing: '#17a2b8',
        building: '#007bff',
        submitted: '#6f42c1',
        confirmed: '#28a745',
        failed: '#dc3545'
    };
    return colors[status] || '#6c757d';
}

// Update order from WebSocket message
function updateOrderFromMessage(message) {
    const order = activeOrders.get(message.orderId);
    if (order) {
        order.status = message.status;
        if (message.dexUsed) order.dexUsed = message.dexUsed;
        if (message.executedPrice) order.executedPrice = message.executedPrice;
        if (message.transactionHash) order.transactionHash = message.transactionHash;
        if (message.errorReason) order.errorReason = message.errorReason;
        
        // Add log entry
        const logEntry = {
            timestamp: new Date(message.timestamp).toLocaleTimeString(),
            message: `Status: ${message.status}${message.dexUsed ? ` | DEX: ${message.dexUsed}` : ''}${message.executedPrice ? ` | Price: $${message.executedPrice.toFixed(2)}` : ''}${message.errorReason ? ` | Error: ${message.errorReason}` : ''}`
        };
        
        order.logs.push(logEntry);
        updateOrderList();
        updateExecutionLogs();
    }
}

// Update execution logs
function updateExecutionLogs() {
    executionLogs.innerHTML = '';
    
    // Combine all order logs, sorted by timestamp
    const allLogs = [];
    activeOrders.forEach(order => {
        order.logs.forEach(log => {
            allLogs.push({
                timestamp: log.timestamp,
                message: `${order.id.substring(0, 8)}...: ${log.message}`
            });
        });
    });
    
    // Sort by timestamp (newest first)
    allLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    // Display logs
    allLogs.slice(0, 20).forEach(log => {
        const logElement = document.createElement('div');
        logElement.className = 'log-item';
        logElement.innerHTML = `
            <div class="log-timestamp">${log.timestamp}</div>
            <div class="log-message">${log.message}</div>
        `;
        executionLogs.appendChild(logElement);
    });
}

// Connect WebSocket for order updates
// function connectWebSocket(orderId, clientId) {
//     if (ws) {
//         ws.close();
//     }
    
//     const wsUrl = `ws://${window.location.host}/ws?orderId=${orderId}&clientId=${clientId}`;
//     ws = new WebSocket(wsUrl);
    
//     ws.onopen = () => {
//         connectionDot.className = 'connection-dot connected';
//         connectionStatus.textContent = `Connected to order ${orderId.substring(0, 8)}...`;
//     };
    
//     ws.onmessage = (event) => {
//         try {
//             const message = JSON.parse(event.data);
            
//             if (message.type === 'connected') {
//                 console.log('WebSocket connected:', message);
//             } else if (message.type === 'pong') {
//                 console.log('Pong received:', message);
//             } else {
//                 // This is an order update
//                 console.log('Order update:', message);
//                 updateOrderFromMessage(message);
//             }
//         } catch (error) {
//             console.error('Error parsing WebSocket message:', error);
//         }
//     };
    
//     ws.onclose = () => {
//         connectionDot.className = 'connection-dot disconnected';
//         connectionStatus.textContent = 'Disconnected';
//     };
    
//     ws.onerror = (error) => {
//         console.error('WebSocket error:', error);
//         showAlert('WebSocket connection error', 'error');
//     };
//}
// Connect WebSocket for order updates
// Connect WebSocket for order updates
// Store WebSocket connections for each order
let wsConnections = new Map();

// Connect WebSocket for a specific order
function connectWebSocketForOrder(orderId, clientId) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?orderId=${orderId}&clientId=${clientId}`;
    
    console.log(`Connecting WebSocket for order ${orderId.substring(0, 8)}...`);
    
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log(`✅ WebSocket connected for order ${orderId.substring(0, 8)}...`);
        connectionDot.className = 'connection-dot connected';
        connectionStatus.textContent = `Connected to ${wsConnections.size} orders`;
    };
    
    ws.onmessage = (event) => {
        try {
            const message = JSON.parse(event.data);
            
            if (message.type === 'connected') {
                console.log(`WebSocket connected for order ${orderId}:`, message);
            } else if (message.type === 'pong') {
                // Ignore pongs
            } else {
                // This is an order update
                console.log(`Order update for ${orderId}:`, message);
                updateOrderFromMessage(message);
            }
        } catch (error) {
            console.error('Error parsing WebSocket message:', error);
        }
    };
    
    ws.onclose = () => {
        console.log(`WebSocket disconnected for order ${orderId.substring(0, 8)}...`);
        wsConnections.delete(orderId);
        
        if (wsConnections.size === 0) {
            connectionDot.className = 'connection-dot disconnected';
            connectionStatus.textContent = 'Disconnected';
        } else {
            connectionStatus.textContent = `Connected to ${wsConnections.size} orders`;
        }
    };
    
    ws.onerror = (error) => {
        console.error(`WebSocket error for order ${orderId}:`, error);
    };
    
    // Store the WebSocket connection
    wsConnections.set(orderId, ws);
    
    return ws;
}

// Connect WebSocket for multiple orders
function connectWebSocketForOrders(orderIds) {
    orderIds.forEach((orderId, index) => {
        const clientId = `client_${index}_${Date.now()}`;
        setTimeout(() => {
            connectWebSocketForOrder(orderId, clientId);
        }, index * 100); // Stagger connections
    });
}


async function testBulkOrders() {
    try {
        showAlert('📦 Submitting 5 bulk orders...', 'info');
        const response = await fetch('/api/orders/test/bulk');
        const result = await response.json();
        
        if (result.success) {
            const successfulOrders = result.results.filter(r => r.success);
            showAlert(`✅ Submitted ${successfulOrders.length} bulk orders successfully!`);
            
            const orderIds = [];
            
            // Add each successful order to the active orders list
            successfulOrders.forEach((orderResult) => {
                if (orderResult.success && orderResult.orderId) {
                    const orderData = {
                        tokenIn: orderResult.tokenIn,
                        tokenOut: orderResult.tokenOut,
                        amountIn: orderResult.amountIn,
                        slippage: orderResult.slippage,
                        userId: orderResult.userId
                    };
                    addActiveOrder(orderResult.orderId, orderData);
                    orderIds.push(orderResult.orderId);
                }
            });
            
            // Connect WebSocket for ALL orders
            if (orderIds.length > 0) {
                connectWebSocketForOrders(orderIds);
            }
            
        } else {
            showAlert(`❌ Bulk order error: ${result.error}`, 'error');
        }
    } catch (error) {
        showAlert(`❌ Bulk order error: ${error.message}`, 'error');
    }
}

// Also update single order submission:
orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const orderData = {
        type: 'market',
        tokenIn: document.getElementById('tokenIn').value,
        tokenOut: document.getElementById('tokenOut').value,
        amountIn: parseFloat(document.getElementById('amountIn').value),
        slippage: parseFloat(document.getElementById('slippage').value),
        userId: document.getElementById('userId').value
    };
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    
    try {
        const response = await fetch('/api/orders/execute', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(orderData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(`✅ Order submitted successfully! Order ID: ${result.orderId}`);
            
            // Add order to active orders list
            addActiveOrder(result.orderId, orderData);
            
            // Connect WebSocket for this order
            const clientId = `single_${Date.now()}`;
            connectWebSocketForOrder(result.orderId, clientId);
            
        } else {
            showAlert(`❌ Error: ${result.error}`, 'error');
        }
    } catch (error) {
        showAlert(`❌ Network error: ${error.message}`, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚀 Execute Market Order';
    }
});

// Load queue statistics
// Update loadQueueStats with better debugging
// async function loadQueueStats() {
//     try {
//         const response = await fetch('/api/queue/stats');
//         const result = await response.json();
        
//         console.log('Queue API Response:', result);
        
//         // Check if we have stats property
//         if (result && result.stats) {
//             const stats = result.stats;
//             console.log('Stats found:', stats);
            
//             queueStats.innerHTML = `
//                 <div class="stat-box">
//                     <div class="stat-value">${stats.waiting || 0}</div>
//                     <div class="stat-label">Waiting</div>
//                 </div>
//                 <div class="stat-box">
//                     <div class="stat-value">${stats.active || 0}</div>
//                     <div class="stat-label">Active</div>
//                 </div>
//                 <div class="stat-box">
//                     <div class="stat-value">${stats.completed || 0}</div>
//                     <div class="stat-label">Completed</div>
//                 </div>
//                 <div class="stat-box">
//                     <div class="stat-value">${stats.failed || 0}</div>
//                     <div class="stat-label">Failed</div>
//                 </div>
//                 ${stats.queueType ? `
//                 <div class="stat-box">
//                     <div class="stat-value">${stats.queueType}</div>
//                     <div class="stat-label">Mode</div>
//                 </div>
//                 ` : ''}
//             `;
//         } else if (result && (result.waiting !== undefined || result.active !== undefined)) {
//             // If stats are returned directly
//             console.log('Stats returned directly:', result);
            
//             queueStats.innerHTML = `
//                 <div class="stat-box">
//                     <div class="stat-value">${result.waiting || 0}</div>
//                     <div class="stat-label">Waiting</div>
//                 </div>
//                 <div class="stat-box">
//                     <div class="stat-value">${result.active || 0}</div>
//                     <div class="stat-label">Active</div>
//                 </div>
//                 <div class="stat-box">
//                     <div class="stat-value">${result.completed || 0}</div>
//                     <div class="stat-label">Completed</div>
//                 </div>
//                 <div class="stat-box">
//                     <div class="stat-value">${result.failed || 0}</div>
//                     <div class="stat-label">Failed</div>
//                 </div>
//                 ${result.queueType ? `
//                 <div class="stat-box">
//                     <div class="stat-value">${result.queueType}</div>
//                     <div class="stat-label">Mode</div>
//                 </div>
//                 ` : ''}
//             `;
//         } else {
//             console.log('Unexpected response format:', result);
//             queueStats.innerHTML = `
//                 <div class="stat-box">
//                     <div class="stat-value">?</div>
//                     <div class="stat-label">Format Error</div>
//                 </div>
//             `;
//         }
        
//     } catch (error) {
//         console.error('Error loading queue stats:', error);
//         queueStats.innerHTML = `
//             <div class="stat-box">
//                 <div class="stat-value">!</div>
//                 <div class="stat-label">Error</div>
//             </div>
//         `;
//     }
// }
// Load queue statistics
// Load queue statistics
async function loadQueueStats() {
    try {
        const response = await fetch('/api/queue/stats');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        console.log('Queue stats API response:', result);
        
        let stats;
        if (result && result.success && result.stats) {
            stats = result.stats;
        } else if (result && result.success) {
            stats = result;
        } else {
            stats = result;
        }
        
        console.log('Stats to display:', {
            waiting: stats.waiting,
            active: stats.active,
            completed: stats.completed,
            failed: stats.failed,
            queueType: stats.queueType
        });
        
        // Update the UI
        queueStats.innerHTML = `
            <div class="stat-box" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                <div class="stat-value">${stats.waiting || 0}</div>
                <div class="stat-label">Waiting</div>
            </div>
            <div class="stat-box" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                <div class="stat-value">${stats.active || 0}</div>
                <div class="stat-label">Active</div>
            </div>
            <div class="stat-box" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);">
                <div class="stat-value">${stats.completed || 0}</div>
                <div class="stat-label">Completed</div>
            </div>
            <div class="stat-box" style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);">
                <div class="stat-value">${stats.failed || 0}</div>
                <div class="stat-label">Failed</div>
            </div>
            ${stats.queueType ? `
            <div class="stat-box" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="stat-value">${stats.queueType}</div>
                <div class="stat-label">Mode</div>
            </div>
            ` : ''}
        `;
        
    } catch (error) {
        console.error('Error loading queue stats:', error);
        queueStats.innerHTML = `
            <div class="stat-box" style="background: #dc3545;">
                <div class="stat-value">!</div>
                <div class="stat-label">Error</div>
            </div>
        `;
    }
}




// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadQueueStats();
    
    // Refresh stats every 10 seconds
    setInterval(loadQueueStats, 10000);
});