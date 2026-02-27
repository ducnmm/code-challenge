/**
 * Custom application error class.
 * Provides structured error responses with HTTP status codes.
 */
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;

    constructor(message: string, statusCode: number, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;

        // Maintain proper prototype chain
        Object.setPrototypeOf(this, AppError.prototype);
        Error.captureStackTrace(this, this.constructor);
    }

    static badRequest(message: string): AppError {
        return new AppError(message, 400);
    }

    static notFound(resource: string, id: string): AppError {
        return new AppError(`${resource} with id '${id}' not found`, 404);
    }

    static conflict(message: string): AppError {
        return new AppError(message, 409);
    }

    static internal(message = "Internal server error"): AppError {
        return new AppError(message, 500, false);
    }
}
