export function logAuthRouteFailure(route: string, error: unknown) {
  const details: { name: string; code?: string } = {
    name: error instanceof Error ? error.name : "UnknownError",
  };

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    details.code = error.code;
  }

  console.error(`[auth:${route}]`, details);
}
