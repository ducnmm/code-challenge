import express from "express";
import cors from "cors";
import { config } from "./config";
import { logger } from "./logger";
import { requestLogger } from "./middleware/request-logger";
import { errorHandler } from "./middleware/error-handler";
import resourceRoutes from "./resource.routes";
import { getDatabase, closeDatabase } from "./database";

const app = express();

// --- Middleware ---
app.use(cors({ origin: config.cors.origin }));
app.use(express.json({ limit: "1mb" }));
app.use(requestLogger);

// --- Initialize Database ---
getDatabase();

// --- Routes ---

/** Health check endpoint — useful for load balancers and monitoring */
app.get("/health", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
});

/** Root — API discovery endpoint */
app.get("/", (_req, res) => {
    res.json({
        name: "Resource CRUD API",
        version: "1.0.0",
        environment: config.env,
        endpoints: {
            "GET    /health": "Health check",
            "POST   /resources": "Create a resource",
            "GET    /resources": "List resources (filter, search, paginate)",
            "GET    /resources/:id": "Get a resource by ID",
            "PUT    /resources/:id": "Update a resource",
            "DELETE /resources/:id": "Delete a resource",
        },
    });
});

app.use("/resources", resourceRoutes);

// --- 404 handler ---
app.use((_req, res) => {
    res.status(404).json({ success: false, error: "Endpoint not found" });
});

// --- Global error handler (must be last) ---
app.use(errorHandler);

// --- Start server (only when run directly, not when imported for tests) ---
if (require.main === module) {
    app.listen(config.port, () => {
        logger.info(`🚀 Server running at http://localhost:${config.port}`, {
            env: config.env,
        });
    });
}

// --- Graceful shutdown ---
const shutdown = (signal: string) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    closeDatabase();
    process.exit(0);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

export default app;
