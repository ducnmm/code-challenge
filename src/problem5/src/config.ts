import path from "path";

export const config = {
    port: parseInt(process.env.PORT || "3000", 10),
    env: process.env.NODE_ENV || "development",
    db: {
        path: process.env.DB_PATH || path.join(__dirname, "..", "data", "app.db"),
    },
    pagination: {
        defaultLimit: 10,
        maxLimit: 100,
    },
    cors: {
        origin: process.env.CORS_ORIGIN || "*",
    },
} as const;
