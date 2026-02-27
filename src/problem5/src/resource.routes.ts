import { Router, Request, Response } from "express";
import { ResourceService } from "./resource.service";
import { asyncHandler } from "./middleware/async-handler";
import { validate } from "./middleware/validate";
import { ListResourcesQuery } from "./types";

const router = Router();
const service = new ResourceService();

// --- Validation Schemas ---

const createSchema = {
    body: {
        name: { type: "string" as const, required: true, minLength: 1, maxLength: 255, transform: (v: string) => v?.trim() },
        description: { type: "string" as const, maxLength: 2000 },
        category: { type: "string" as const, maxLength: 100, transform: (v: string) => v?.trim() },
        status: { type: "string" as const, enum: ["active", "inactive", "archived"] },
    },
};

const updateSchema = {
    body: {
        name: { type: "string" as const, minLength: 1, maxLength: 255, transform: (v: string) => v?.trim() },
        description: { type: "string" as const, maxLength: 2000 },
        category: { type: "string" as const, maxLength: 100, transform: (v: string) => v?.trim() },
        status: { type: "string" as const, enum: ["active", "inactive", "archived"] },
    },
};

// --- Route Handlers ---

type IdParams = { id: string };

/**
 * POST /resources
 * Create a new resource.
 */
router.post(
    "/",
    validate(createSchema),
    asyncHandler(async (req: Request, res: Response) => {
        const resource = service.create(req.body);
        res.status(201).json({ success: true, data: resource });
    })
);

/**
 * GET /resources
 * List resources with optional filters, search, sorting, and pagination.
 */
router.get(
    "/",
    asyncHandler(async (req: Request, res: Response) => {
        const query: ListResourcesQuery = {
            status: req.query.status as string | undefined,
            category: req.query.category as string | undefined,
            search: req.query.search as string | undefined,
            page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
            limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
            sort_by: req.query.sort_by as ListResourcesQuery["sort_by"],
            sort_order: req.query.sort_order as ListResourcesQuery["sort_order"],
        };

        const result = service.list(query);
        res.json({ success: true, ...result });
    })
);

/**
 * GET /resources/:id
 * Get a single resource by ID.
 */
router.get(
    "/:id",
    asyncHandler(async (req: Request<IdParams>, res: Response) => {
        const resource = service.getById(req.params.id);
        res.json({ success: true, data: resource });
    })
);

/**
 * PUT /resources/:id
 * Update a resource (partial update).
 */
router.put(
    "/:id",
    validate(updateSchema),
    asyncHandler(async (req: Request<IdParams>, res: Response) => {
        const updated = service.update(req.params.id, req.body);
        res.json({ success: true, data: updated });
    })
);

/**
 * DELETE /resources/:id
 * Delete a resource.
 */
router.delete(
    "/:id",
    asyncHandler(async (req: Request<IdParams>, res: Response) => {
        service.delete(req.params.id);
        res.json({ success: true, data: { message: "Resource deleted successfully" } });
    })
);

export default router;
