import { Request, Response, NextFunction } from "express";
import { logger } from "../logger";

/**
 * HTTP request/response logging middleware.
 * Logs method, URL, status code, and response time.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
    const start = Date.now();

    // Log response when finished
    res.on("finish", () => {
        const duration = Date.now() - start;
        const { method, originalUrl } = req;
        const { statusCode } = res;

        const level = statusCode >= 400 ? "warn" : "info";
        logger[level](`${method} ${originalUrl} ${statusCode} — ${duration}ms`);
    });

    next();
}
