import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());
  app.use(cookieParser());

  // --- API Gateway & Services Simulation ---

  // User Service Routes
  app.post("/api/user/register", (req, res) => {
    // Registration logic
    res.json({ message: "User registered successfully" });
  });

  app.post("/api/user/login", (req, res) => {
    // Login logic
    res.json({ token: "mock-jwt-token" });
  });

  // Product Service Routes
  app.get("/api/products", (req, res) => {
    // Catalog logic
    res.json([
      { id: "1", name: "Nexus Pro Phone", price: 999, stock: 50 },
      { id: "2", name: "Quantum Watch", price: 299, stock: 100 },
    ]);
  });

  // Order Service Routes
  app.post("/api/orders", (req, res) => {
    // Order creation logic
    res.json({ orderId: "order-123", status: "PENDING" });
  });

  // Payment Service (Async Simulation)
  app.post("/api/payments/process", (req, res) => {
    const { orderId } = req.body;
    console.log(`[Payment Service] Processing payment for order ${orderId}...`);
    
    // Simulate Kafka-like async processing
    setTimeout(() => {
      console.log(`[Payment Service] Payment successful for order ${orderId}`);
      // In a real app, this would emit a Kafka event
    }, 2000);

    res.json({ status: "PROCESSING" });
  });

  // Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", services: ["gateway", "user", "product", "order", "payment", "notification"] });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nexus Commerce Gateway running on http://localhost:${PORT}`);
  });
}

startServer();
