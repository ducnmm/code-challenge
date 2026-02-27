type LogLevel = "info" | "warn" | "error" | "debug";

const LOG_COLORS: Record<LogLevel, string> = {
    info: "\x1b[36m",
    warn: "\x1b[33m",
    error: "\x1b[31m",
    debug: "\x1b[90m",
};
const RESET = "\x1b[0m";

class Logger {
    private format(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
        const timestamp = new Date().toISOString();
        const color = LOG_COLORS[level];
        const metaStr = meta ? ` ${JSON.stringify(meta)}` : "";
        return `${color}[${timestamp}] [${level.toUpperCase()}]${RESET} ${message}${metaStr}`;
    }

    info(message: string, meta?: Record<string, unknown>): void {
        console.log(this.format("info", message, meta));
    }

    warn(message: string, meta?: Record<string, unknown>): void {
        console.warn(this.format("warn", message, meta));
    }

    error(message: string, meta?: Record<string, unknown>): void {
        console.error(this.format("error", message, meta));
    }

    debug(message: string, meta?: Record<string, unknown>): void {
        if (process.env.NODE_ENV !== "production") {
            console.debug(this.format("debug", message, meta));
        }
    }
}

export const logger = new Logger();
