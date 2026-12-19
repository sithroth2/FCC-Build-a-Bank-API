import express from "express";
import { getAccounts, saveAccounts } from "./db.js";

const app = express();
const PORT = 9000;

app.set("json spaces", 2);
app.use(express.json());

// Home route
app.get("/", (req, res) => {
  res.send("Tiny Bank API running on Express 5...");
});
// GET all accounts
app.get("/accounts", async (req, res) => {
  const accounts = await getAccounts();
  res.json(accounts);
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    memoryUsage: process.memoryUsage()
  });
});

// GET account by ID
app.get("/accounts/:id", async (req, res) => {
  const accounts = await getAccounts();
  const account = accounts.find((a) => a.id === parseInt(req.params.id));

  if (!account) {
    const err = new Error("Account not found");
    err.status = 404;
    throw err;
  }

  res.json(account);
});

// POST transfer
app.post("/transfer", async (req, res) => {
  const { fromId, toId, amount } = req.body;

  // Check required fields
  if (!fromId || !toId || !amount) {
    const err = new Error("fromId, toId, and amount are required");
    err.status = 400;
    throw err;
  }

  // Check positive amount
  if (amount <= 0) {
    const err = new Error("Transfer amount must be positive");
    err.status = 400;
    throw err;
  }

  // Fetch accounts
  const accounts = await getAccounts();

  // Find sender
  const sender = accounts.find((a) => a.id === fromId);

  if (!sender) {
    const err = new Error("Sender account not found");
    err.status = 404;
    throw err;
  }

  // Find recipient
  const recipient = accounts.find((a) => a.id === toId);

  if (!recipient) {
    const err = new Error("Recipient account not found");
    err.status = 404;
    throw err;
  }

  // Check sufficient funds
  if (sender.balance < amount) {
    const err = new Error("Insufficient funds");
    err.status = 409;
    throw err;
  }

  // Perform transfer
  sender.balance -= amount;
  recipient.balance += amount;

  // Save updated accounts
  await saveAccounts(accounts);

  // Respond with transfer summary
  res.json({
    message: "Transfer successful",
    senderName: sender.owner,
    recipientName: recipient.owner,
    amountTransferred: amount,
    senderNewBalance: sender.balance,
    recipientNewBalance: recipient.balance,
  });
});

// Error handling middleware (must be after all routes)
app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    error: {
      message: err.message,
      status: err.status || 500
    }
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Tiny Bank API running on Express 5 at http://localhost:${PORT}...`);
});

function shutdown(signal) {
  console.log(`${signal} received. Closing server...`);
  server.close(() => {
    console.log("Server closed.");
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
