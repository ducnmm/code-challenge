import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors";
import { logger } from "../logger";

/**
 * Global error handling middleware.
 * Must be registered AFTER all routes — Express identifies error middleware
 * by its 4-parameter signature (err, req, res, next).
 */
export function errorHandler(
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
): void {
    if (err instanceof AppError) {
        // Operational error — safe to expose to client
        logger.warn(`[${err.statusCode}] ${err.message}`);
        res.status(err.statusCode).json({
            success: false,
            error: err.message,
        });
        return;
    }

    // Unexpected error — log full details, send generic message
    logger.error("Unhandled error", {
        message: err.message,
        stack: err.stack,
    });

    res.status(500).json({
        success: false,
        error: "Internal server error",
    });
}
