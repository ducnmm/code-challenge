import { Request, Response, NextFunction, RequestHandler } from "express";

/**
 * Wraps an async route handler so that rejected promises are
 * automatically forwarded to Express's error handling middleware.
 *
 * Without this, unhandled promise rejections in async handlers
 * will crash the process instead of returning a 500 response.
 */
export function asyncHandler(
    fn: (req: Request<any>, res: Response, next: NextFunction) => Promise<any>
): RequestHandler {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
