# 🚀 Order Execution Engine

A real-time **market order execution engine** with DEX routing and WebSocket status updates. It supports concurrent processing, compares prices between **Raydium** and **Meteora**, and gracefully falls back to in-memory mode when databases are unavailable.

![Status](https://img.shields.io/badge/status-production_ready-green)
![Node.js](https://img.shields.io/badge/Node.js-18.x-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)
![Fastify](https://img.shields.io/badge/Fastify-4.x-yellow)
![License](https://img.shields.io/badge/License-MIT-blue)

---

## 📦 Project Structure

```text
order-execution-engine/
├── src/
│   ├── server.ts                          # Main Fastify server
│   ├── routes/
│   │   ├── orders.ts                      # Order execution routes
│   │   └── websocket.ts                   # WebSocket handlers
│   ├── services/
│   │   ├── dexRouter.ts                   # DEX routing logic (Raydium/Meteora)
│   │   ├── orderProcessor.ts              # Order processing service
│   │   ├── queueService.ts                # BullMQ queue management
│   │   └── websocketService.ts            # WebSocket broadcast service
│   ├── models/
│   │   ├── order.ts                       # Order types and interfaces
│   │   └── database.ts                    # Database models (PostgreSQL)
│   ├── utils/
│   │   ├── logger.ts                      # Logging utility
│   │   └── helpers.ts                     # Helper functions
│   └── frontend/
│       ├── index.html                     # Frontend UI
│       └── app.js                         # Frontend JavaScript
├── tests/
│   ├── unit/
│   │   ├── dexRouter.test.ts              # DEX router unit tests
│   │   └── orderProcessor.test.ts         # Order processor tests
│   ├── integration/
│   │   └── orderFlow.test.ts              # Integration tests
│   └── setup.ts                           # Test setup
├── docker-compose.yml                     # Docker setup (PostgreSQL + Redis)
├── Dockerfile                             # Docker container definition
├── package.json                           # Dependencies and scripts
├── tsconfig.json                          # TypeScript configuration
├── jest.config.js                         # Jest test configuration
├── .env.example                           # Environment variables template
├── .gitignore                             # Git ignore file
├── README.md                              # Project documentation
└── setup-docker.ps1                       # Windows setup script
```

---

## 📹 Demo Video

[![Watch the demo](https://img.shields.io/badge/YouTube-Demo-red)](https://youtu.be/demo-link-here)

---

## ✨ Features

* **Market Order Execution** – Immediate execution at best available price
* **DEX Routing** – Real-time price comparison between Raydium and Meteora
* **WebSocket Updates** – Live order status streaming
* **Concurrent Processing** – 10 concurrent orders, ~100 orders/min
* **Queue Management** – BullMQ with Redis (fallback to in-memory queue)
* **Graceful Degradation** – Works with or without Docker
* **Full Order Lifecycle** – `pending → routing → building → submitted → confirmed/failed`
* **Mock DEX Integration** – Simulated execution with price variance
* **PostgreSQL Storage** – Optional order history persistence

---

## 🏗️ Architecture

```
HTTP POST → Validate → Queue → DEX Routing → Execute → WebSocket Updates
      ↑        ↓        ↓         ↓            ↓
   Database   Redis   Raydium   Meteora     Frontend UI
```

---

## 🚀 Quick Start

### Prerequisites

* Node.js 18+
* Docker Desktop (optional – PostgreSQL & Redis)
* npm or yarn

### Installation

1. **Clone the repository**

```bash
git clone https://github.com/yourusername/order-execution-engine.git
cd order-execution-engine
```

2. **Install dependencies**

```bash
npm install
```

3. **Setup environment variables**

```bash
cp .env.example .env
# Edit .env if needed
```

4. **Start the application**

```bash
npm run dev
```

### Access URLs

* Frontend: [http://localhost:3000](http://localhost:3000)
* API: [http://localhost:3000/api/orders/execute](http://localhost:3000/api/orders/execute)
* WebSocket: ws://localhost:3000/ws
* Health: [http://localhost:3000/health](http://localhost:3000/health)

---

## 🐳 Docker Setup (Optional)

For full PostgreSQL and Redis support:

```bash
docker-compose up -d
```

Check containers:

```bash
docker ps
```

View logs:

```bash
docker-compose logs -f
```

---

## 📊 API Endpoints

### POST `/api/orders/execute`

Submit a market order.

```json
{
  "type": "market",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 1.5,
  "slippage": 0.5,
  "userId": "user_123"
}
```

**Response**

```json
{
  "success": true,
  "orderId": "uuid-here",
  "clientId": "client-here",
  "wsUrl": "/ws?orderId=uuid&clientId=client"
}
```

---

### GET `/api/queue/stats`

```json
{
  "success": true,
  "stats": {
    "waiting": 2,
    "active": 3,
    "completed": 15,
    "failed": 1,
    "queueType": "memory",
    "redis": "disconnected",
    "status": "operational"
  }
}
```

---

### GET `/api/orders/test/bulk`

Submits 5 test orders.

```json
{
  "success": true,
  "message": "Submitted 5 orders",
  "results": []
}
```

---

### GET `/health`

```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "service": "order-execution-engine",
  "version": "1.0.0"
}
```

---

## 🔌 WebSocket

**Endpoint**

```
/ws?orderId=<id>&clientId=<id>
```

**Message Format**

```json
{
  "orderId": "uuid",
  "status": "routing",
  "dexUsed": "raydium",
  "executedPrice": 100.5,
  "transactionHash": "mock_tx_...",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## 🎯 Order Status Flow

* `pending` – Order received and queued
* `routing` – Comparing DEX prices
* `building` – Creating transaction
* `submitted` – Transaction sent
* `confirmed` – Transaction successful
* `failed` – Execution failed (with error)

---

## 🔧 DEX Routing Logic

* Fetch quotes from Raydium and Meteora concurrently
* Compare estimated output (after fees)
* Select the best DEX
* Log routing decision
* Execute with simulated delay and price variance

---

## 🚦 Queue Management

* Concurrency: 10 jobs
* Rate limit: 100 orders/min
* Retries: 3 attempts with exponential backoff
* Persistence: Failed jobs retained
* Fallback: In-memory queue if Redis is unavailable

---

## 🧪 Testing

```bash
npm test
npm run test:coverage
npm test -- dexRouter.test.ts
```

---

## 🔄 Extending to Other Order Types

### Limit Orders

Add price validation against the limit price. Once matched, convert to a market order.

### Sniper Orders

Listen for token launch or migration events and execute immediately when triggered.

---

## 🌐 Deployment

```bash
npm run build
npm start
```

### Required Environment Variables

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=order_engine
DB_USER=postgres
DB_PASSWORD=your_password
REDIS_HOST=localhost
REDIS_PORT=6379
NODE_ENV=production
```

---

## 🛠️ Tech Stack

* Backend: Node.js, TypeScript, Fastify
* Queue: BullMQ + Redis
* Database: PostgreSQL
* WebSocket: Fastify WebSocket
* Frontend: Vanilla HTML/CSS/JS
* Testing: Jest, Supertest
* Containers: Docker, Docker Compose

---

## 📈 Performance

* 10 concurrent orders
* ~100 orders per minute
* WebSocket latency < 100ms
* Memory usage ~100MB
* Startup time < 3s

---

## 🐛 Troubleshooting

* **Database error**: Start Docker or update `.env` to use `127.0.0.1`
* **Redis unavailable**: App automatically switches to memory mode
* **WebSocket not connecting**: Ensure `orderId` is provided
* **Frontend not updating**: Check browser console for errors

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit changes
4. Push to your branch
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**.
