type LogLevel = "info" | "warn" | "error";

type LogContext = {
  requestId: string;
  operation: string;
  [key: string]: unknown;
};

function write(level: LogLevel, context: LogContext): void {
  const entry = JSON.stringify({
    level,
    timestamp: new Date().toISOString(),
    ...context,
  });

  if (level === "error") {
    console.error(entry);
    return;
  }

  if (level === "warn") {
    console.warn(entry);
    return;
  }

  console.info(entry);
}

export const logger = {
  info: (context: LogContext) => write("info", context),
  warn: (context: LogContext) => write("warn", context),
  error: (context: LogContext) => write("error", context),
};
