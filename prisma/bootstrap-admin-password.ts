interface BootstrapPasswordEnvironment {
  password?: string;
  nodeEnv?: string;
  directUrl?: string;
  databaseUrl?: string;
}

function isLocalDatabaseUrl(connectionString: string | undefined): boolean {
  if (!connectionString) return false;
  try {
    const hostname = new URL(connectionString).hostname.replace(/^\[|\]$/g, "");
    return ["localhost", "127.0.0.1", "::1"].includes(hostname);
  } catch {
    return false;
  }
}

export function resolveBootstrapAdminPassword(
  environment: BootstrapPasswordEnvironment
): string {
  if (environment.password?.trim()) {
    return environment.password;
  }

  const connectionString = environment.directUrl ?? environment.databaseUrl;
  if (
    environment.nodeEnv === "development" &&
    isLocalDatabaseUrl(connectionString)
  ) {
    return "admin123";
  }

  throw new Error(
    "BOOTSTRAP_ADMIN_PASSWORD is required; the development default is allowed only with NODE_ENV=development and a local database"
  );
}
