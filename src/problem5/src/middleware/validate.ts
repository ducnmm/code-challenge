import { Request, Response, NextFunction, RequestHandler } from "express";
import { AppError } from "../errors";

/**
 * Schema definition for request validation.
 * Each field can specify type, required status, and custom validators.
 */
interface FieldSchema {
    type: "string" | "number" | "boolean";
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    enum?: string[];
    /** Custom transform applied before validation (e.g., trim) */
    transform?: (value: any) => any;
}

interface ValidationSchema {
    body?: Record<string, FieldSchema>;
    query?: Record<string, FieldSchema>;
}

/**
 * Reusable validation middleware factory.
 *
 * Usage:
 *   router.post("/", validate({ body: { name: { type: "string", required: true, minLength: 1 } } }), handler)
 */
export function validate(schema: ValidationSchema): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const errors: string[] = [];

        if (schema.body) {
            validateFields(req.body, schema.body, "body", errors);
        }

        if (schema.query) {
            validateFields(req.query as Record<string, any>, schema.query, "query", errors);
        }

        if (errors.length > 0) {
            throw AppError.badRequest(`Validation failed: ${errors.join("; ")}`);
        }

        next();
    };
}

function validateFields(
    data: Record<string, any>,
    schema: Record<string, FieldSchema>,
    location: string,
    errors: string[]
): void {
    for (const [field, rules] of Object.entries(schema)) {
        let value = data[field];

        // Apply transform
        if (value !== undefined && rules.transform) {
            value = rules.transform(value);
            data[field] = value;
        }

        // Check required
        if (rules.required && (value === undefined || value === null || value === "")) {
            errors.push(`${location}.${field} is required`);
            continue;
        }

        if (value === undefined || value === null) continue;

        // Check type
        if (rules.type === "number") {
            const parsed = Number(value);
            if (isNaN(parsed)) {
                errors.push(`${location}.${field} must be a number`);
                continue;
            }
            data[field] = parsed;
            value = parsed;
        } else if (typeof value !== rules.type) {
            errors.push(`${location}.${field} must be a ${rules.type}`);
            continue;
        }

        // String validations
        if (rules.type === "string") {
            if (rules.minLength !== undefined && value.length < rules.minLength) {
                errors.push(`${location}.${field} must be at least ${rules.minLength} characters`);
            }
            if (rules.maxLength !== undefined && value.length > rules.maxLength) {
                errors.push(`${location}.${field} must be at most ${rules.maxLength} characters`);
            }
            if (rules.enum && !rules.enum.includes(value)) {
                errors.push(`${location}.${field} must be one of: ${rules.enum.join(", ")}`);
            }
        }

        // Number validations
        if (rules.type === "number") {
            if (rules.min !== undefined && value < rules.min) {
                errors.push(`${location}.${field} must be ≥ ${rules.min}`);
            }
            if (rules.max !== undefined && value > rules.max) {
                errors.push(`${location}.${field} must be ≤ ${rules.max}`);
            }
        }
    }
}
