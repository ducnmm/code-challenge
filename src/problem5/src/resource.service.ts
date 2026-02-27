import { v4 as uuidv4 } from "uuid";
import { getDatabase } from "./database";
import { AppError } from "./errors";
import { config } from "./config";
import {
    Resource,
    CreateResourceInput,
    UpdateResourceInput,
    ListResourcesQuery,
    PaginatedResponse,
} from "./types";

/** Whitelist of columns that can be used for sorting (prevents SQL injection) */
const ALLOWED_SORT_COLUMNS = ["name", "created_at", "updated_at"] as const;

export class ResourceService {
    /**
     * Create a new resource.
     */
    create(input: CreateResourceInput): Resource {
        const db = getDatabase();
        const id = uuidv4();
        const now = new Date().toISOString();

        const stmt = db.prepare(`
      INSERT INTO resources (id, name, description, category, status, created_at, updated_at)
      VALUES (@id, @name, @description, @category, @status, @created_at, @updated_at)
    `);

        stmt.run({
            id,
            name: input.name,
            description: input.description ?? null,
            category: input.category ?? null,
            status: input.status ?? "active",
            created_at: now,
            updated_at: now,
        });

        return this.getById(id);
    }

    /**
     * List resources with filtering, searching, sorting, and cursor-based pagination.
     */
    list(query: ListResourcesQuery): PaginatedResponse<Resource> {
        const db = getDatabase();

        const page = Math.max(1, query.page ?? 1);
        const limit = Math.min(
            config.pagination.maxLimit,
            Math.max(1, query.limit ?? config.pagination.defaultLimit)
        );
        const offset = (page - 1) * limit;

        const sortBy = ALLOWED_SORT_COLUMNS.includes(query.sort_by as any)
            ? query.sort_by!
            : "created_at";
        const sortOrder = query.sort_order === "asc" ? "ASC" : "DESC";

        // Build dynamic WHERE clause with parameterized queries
        const conditions: string[] = [];
        const params: Record<string, any> = {};

        if (query.status) {
            conditions.push("status = @status");
            params.status = query.status;
        }

        if (query.category) {
            conditions.push("category = @category");
            params.category = query.category;
        }

        if (query.search) {
            conditions.push("(name LIKE @search OR description LIKE @search)");
            params.search = `%${query.search}%`;
        }

        const whereClause =
            conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        // Count total matching records
        const countStmt = db.prepare(
            `SELECT COUNT(*) as total FROM resources ${whereClause}`
        );
        const { total } = countStmt.get(params) as { total: number };

        // Fetch paginated records
        const dataStmt = db.prepare(
            `SELECT * FROM resources ${whereClause} ORDER BY ${sortBy} ${sortOrder} LIMIT @limit OFFSET @offset`
        );
        const data = dataStmt.all({ ...params, limit, offset }) as Resource[];

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                total_pages: Math.ceil(total / limit) || 1,
            },
        };
    }

    /**
     * Get a single resource by ID.
     * @throws AppError (404) if not found.
     */
    getById(id: string): Resource {
        const db = getDatabase();
        const stmt = db.prepare("SELECT * FROM resources WHERE id = ?");
        const resource = stmt.get(id) as Resource | undefined;

        if (!resource) {
            throw AppError.notFound("Resource", id);
        }

        return resource;
    }

    /**
     * Update an existing resource with partial data.
     * @throws AppError (404) if not found.
     */
    update(id: string, input: UpdateResourceInput): Resource {
        // Verify existence first (throws 404 if missing)
        this.getById(id);

        const db = getDatabase();
        const sets: string[] = [];
        const params: Record<string, any> = { id };

        if (input.name !== undefined) {
            sets.push("name = @name");
            params.name = input.name;
        }
        if (input.description !== undefined) {
            sets.push("description = @description");
            params.description = input.description;
        }
        if (input.category !== undefined) {
            sets.push("category = @category");
            params.category = input.category;
        }
        if (input.status !== undefined) {
            sets.push("status = @status");
            params.status = input.status;
        }

        // No fields to update — return existing
        if (sets.length === 0) {
            return this.getById(id);
        }

        sets.push("updated_at = @updated_at");
        params.updated_at = new Date().toISOString();

        const stmt = db.prepare(
            `UPDATE resources SET ${sets.join(", ")} WHERE id = @id`
        );
        stmt.run(params);

        return this.getById(id);
    }

    /**
     * Delete a resource by ID.
     * @throws AppError (404) if not found.
     */
    delete(id: string): void {
        // Verify existence first (throws 404 if missing)
        this.getById(id);

        const db = getDatabase();
        const stmt = db.prepare("DELETE FROM resources WHERE id = ?");
        stmt.run(id);
    }
}
