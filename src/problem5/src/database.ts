import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { config } from "./config";
import { logger } from "./logger";

let db: Database.Database;

export function getDatabase(): Database.Database {
    if (!db) {
        const dataDir = path.dirname(config.db.path);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        db = new Database(config.db.path);

        // Enable WAL mode for better concurrent read performance
        db.pragma("journal_mode = WAL");
        // Enforce foreign key constraints
        db.pragma("foreign_keys = ON");

        // Create table with indexes for common query patterns
        db.exec(`
      CREATE TABLE IF NOT EXISTS resources (
        id          TEXT PRIMARY KEY,
        name        TEXT NOT NULL,
        description TEXT,
        category    TEXT,
        status      TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'archived')),
        created_at  TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_resources_status   ON resources (status);
      CREATE INDEX IF NOT EXISTS idx_resources_category ON resources (category);
      CREATE INDEX IF NOT EXISTS idx_resources_name     ON resources (name);
    `);

        logger.info("Database initialized", { path: config.db.path });
    }

    return db;
}

/**
 * Get a fresh in-memory database for testing.
 * This avoids polluting the real database during test runs.
 */
export function getTestDatabase(): Database.Database {
    const testDb = new Database(":memory:");
    testDb.pragma("journal_mode = WAL");
    testDb.pragma("foreign_keys = ON");

    testDb.exec(`
    CREATE TABLE IF NOT EXISTS resources (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      description TEXT,
      category    TEXT,
      status      TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'archived')),
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_resources_status   ON resources (status);
    CREATE INDEX IF NOT EXISTS idx_resources_category ON resources (category);
    CREATE INDEX IF NOT EXISTS idx_resources_name     ON resources (name);
  `);

    // Override the singleton so all services use the test DB
    db = testDb;
    return testDb;
}

export function closeDatabase(): void {
    if (db) {
        db.close();
        logger.info("Database connection closed");
    }
}
