"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sleep = sleep;
exports.generateMockTxHash = generateMockTxHash;
exports.calculateEstimatedOutput = calculateEstimatedOutput;
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
function generateMockTxHash() {
    return `mock_tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
function calculateEstimatedOutput(amountIn, price, fee) {
    return amountIn * price * (1 - fee);
}
//# sourceMappingURL=helpers.js.map