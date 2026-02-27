// Set up in-memory DB BEFORE importing app (app calls getDatabase() on module load)
import { getTestDatabase, closeDatabase } from "../database";
getTestDatabase();

import request from "supertest";
import app from "../app";

afterAll(() => {
    closeDatabase();
});

describe("Resource CRUD API", () => {
    let resourceId: string;

    // ─── Health Check ──────────────────────────────────────────

    describe("GET /health", () => {
        it("should return status ok", async () => {
            const res = await request(app).get("/health");
            expect(res.status).toBe(200);
            expect(res.body.status).toBe("ok");
            expect(res.body).toHaveProperty("uptime");
        });
    });

    // ─── CREATE ────────────────────────────────────────────────

    describe("POST /resources", () => {
        it("should create a resource with valid data", async () => {
            const res = await request(app)
                .post("/resources")
                .send({ name: "Test Resource", description: "A test", category: "demo" });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data).toMatchObject({
                name: "Test Resource",
                description: "A test",
                category: "demo",
                status: "active",
            });
            expect(res.body.data.id).toBeDefined();

            resourceId = res.body.data.id;
        });

        it("should reject creation without name", async () => {
            const res = await request(app)
                .post("/resources")
                .send({ description: "Missing name" });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("name");
        });

        it("should reject creation with empty name", async () => {
            const res = await request(app)
                .post("/resources")
                .send({ name: "   " });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });

        it("should reject invalid status value", async () => {
            const res = await request(app)
                .post("/resources")
                .send({ name: "Test", status: "invalid_status" });

            expect(res.status).toBe(400);
            expect(res.body.error).toContain("status");
        });
    });

    // ─── READ (single) ────────────────────────────────────────

    describe("GET /resources/:id", () => {
        it("should return a resource by ID", async () => {
            const res = await request(app).get(`/resources/${resourceId}`);

            expect(res.status).toBe(200);
            expect(res.body.data.id).toBe(resourceId);
            expect(res.body.data.name).toBe("Test Resource");
        });

        it("should return 404 for non-existent ID", async () => {
            const res = await request(app).get("/resources/non-existent-id");

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });
    });

    // ─── LIST ──────────────────────────────────────────────────

    describe("GET /resources", () => {
        beforeAll(async () => {
            // Seed additional data for list/filter tests
            await request(app).post("/resources").send({ name: "Alpha", category: "cat-a", status: "active" });
            await request(app).post("/resources").send({ name: "Beta", category: "cat-b", status: "inactive" });
            await request(app).post("/resources").send({ name: "Gamma", category: "cat-a", status: "active" });
            await request(app).post("/resources").send({ name: "Delta", category: "cat-b", description: "searchable text" });
        });

        it("should return paginated list of resources", async () => {
            const res = await request(app).get("/resources");

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.pagination).toHaveProperty("page");
            expect(res.body.pagination).toHaveProperty("total");
            expect(res.body.pagination).toHaveProperty("total_pages");
        });

        it("should filter by status", async () => {
            const res = await request(app).get("/resources?status=inactive");

            expect(res.status).toBe(200);
            res.body.data.forEach((r: any) => {
                expect(r.status).toBe("inactive");
            });
        });

        it("should filter by category", async () => {
            const res = await request(app).get("/resources?category=cat-a");

            expect(res.status).toBe(200);
            res.body.data.forEach((r: any) => {
                expect(r.category).toBe("cat-a");
            });
        });

        it("should search by keyword", async () => {
            const res = await request(app).get("/resources?search=searchable");

            expect(res.status).toBe(200);
            expect(res.body.data.length).toBeGreaterThan(0);
            expect(res.body.data[0].description).toContain("searchable");
        });

        it("should paginate correctly", async () => {
            const res = await request(app).get("/resources?page=1&limit=2");

            expect(res.status).toBe(200);
            expect(res.body.data.length).toBeLessThanOrEqual(2);
            expect(res.body.pagination.page).toBe(1);
            expect(res.body.pagination.limit).toBe(2);
        });

        it("should sort by name ascending", async () => {
            const res = await request(app).get("/resources?sort_by=name&sort_order=asc");

            expect(res.status).toBe(200);
            const names = res.body.data.map((r: any) => r.name);
            const sorted = [...names].sort();
            expect(names).toEqual(sorted);
        });
    });

    // ─── UPDATE ────────────────────────────────────────────────

    describe("PUT /resources/:id", () => {
        it("should update a resource", async () => {
            const res = await request(app)
                .put(`/resources/${resourceId}`)
                .send({ name: "Updated Name", status: "inactive" });

            expect(res.status).toBe(200);
            expect(res.body.data.name).toBe("Updated Name");
            expect(res.body.data.status).toBe("inactive");
        });

        it("should return same resource when no fields provided", async () => {
            const res = await request(app)
                .put(`/resources/${resourceId}`)
                .send({});

            expect(res.status).toBe(200);
            expect(res.body.data.name).toBe("Updated Name");
        });

        it("should return 404 for non-existent resource", async () => {
            const res = await request(app)
                .put("/resources/non-existent-id")
                .send({ name: "Nope" });

            expect(res.status).toBe(404);
        });
    });

    // ─── DELETE ────────────────────────────────────────────────

    describe("DELETE /resources/:id", () => {
        it("should delete a resource", async () => {
            const res = await request(app).delete(`/resources/${resourceId}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });

        it("should return 404 when deleting again", async () => {
            const res = await request(app).delete(`/resources/${resourceId}`);

            expect(res.status).toBe(404);
        });
    });

    // ─── EDGE CASES ────────────────────────────────────────────

    describe("Edge cases", () => {
        it("should return 404 for unknown endpoints", async () => {
            const res = await request(app).get("/unknown");
            expect(res.status).toBe(404);
        });
    });
});
