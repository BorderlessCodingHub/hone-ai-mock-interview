import { createOpenApiDocument } from "@/docs/openapi";
import type { Express } from "express";
import swaggerUi from "swagger-ui-express";

const DOCS_PATHS = ["/api-docs", "/api-docs.json"];

/**
 * Serves the OpenAPI document and Swagger UI only when `enabled`
 * (SWAGGER_ENABLED). When disabled, the docs paths answer 404 like any
 * unknown route instead of falling through to the auth middleware.
 */
export function setupSwagger(app: Express, enabled: boolean): void {
  if (!enabled) {
    app.use(DOCS_PATHS, (_req, res) => {
      res.status(404).json({ message: "Not Found" });
    });
    return;
  }

  const openApiDocument = createOpenApiDocument();

  app.get("/api-docs.json", (_req, res) => {
    res.status(200).json(openApiDocument);
  });

  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      explorer: true,
    }),
  );
}
