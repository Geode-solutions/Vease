// Node imports
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

// Local imports
import { type RouteSchema, type Schema, isSchema } from "@vease_tests/utils/route_schemas";

// A route schema file of server/api/controller, as the generator reads it
interface SourceRoute {
  file: string;
  $id: string;
  schema: Schema;
}

const API_DIR = path.resolve(import.meta.dirname, "..", "..", "server", "api");

function isRouteFile(file: string): boolean {
  return path.basename(path.dirname(file)) === "schemas" && path.extname(file) === ".json";
}

// The $id the generator gives a route: api/<folders of its schemas folder>/<route without its leading slash> (generate_schemas.js in OpenGeodeWeb-Microservice)
function generatedId(file: string, schema: Schema): string {
  const folders = path.dirname(path.dirname(file)).split(path.sep);
  let route = "";
  if (typeof schema.route === "string") {
    route = schema.route.replace(/^\//u, "");
  }
  return ["api", ...folders, route].join("/");
}

// Every route schema file under server/api/controller, with the $id of its generated route
function sourceRoutes(): SourceRoute[] {
  return readdirSync(path.join(API_DIR, "controller"), { recursive: true, encoding: "utf8" })
    .map((file) => path.join("controller", file))
    .filter((file) => isRouteFile(file))
    .toSorted()
    .flatMap((file) => {
      const schema: unknown = JSON.parse(readFileSync(path.join(API_DIR, file), "utf8"));
      if (!isSchema(schema)) {
        return [];
      }
      return [{ file, $id: generatedId(file, schema), schema }];
    });
}

function requestPropertyNames(schema: Schema): string[] {
  if (!isSchema(schema.properties)) {
    return [];
  }
  return Object.keys(schema.properties).toSorted();
}

// What a generated route lacks of its source file: none when vease_schemas.json was regenerated after the last schema change
function sourceMismatches(source: SourceRoute, route: RouteSchema | undefined): string[] {
  if (route === undefined) {
    return [`${source.file}: no generated route ${source.$id}`];
  }
  const mismatches: string[] = [];
  if (route.description !== source.schema.description) {
    mismatches.push(`${source.$id}: description differs from ${source.file}`);
  }
  if (requestPropertyNames(route).join(",") !== requestPropertyNames(source.schema).join(",")) {
    mismatches.push(`${source.$id}: request properties differ from ${source.file}`);
  }
  return mismatches;
}

// Every difference between the source route schema files and the generated routes, stale generated routes included
function unsyncedRoutes(sources: SourceRoute[], routes: RouteSchema[]): string[] {
  const routesById = new Map(routes.map((route) => [route.$id, route]));
  const sourceIds = new Set(sources.map(({ $id }) => $id));
  return [
    ...sources.flatMap((source) => sourceMismatches(source, routesById.get(source.$id))),
    ...routes
      .filter(({ $id }) => !sourceIds.has($id))
      .map(({ $id }) => `${$id}: generated route without a source file`),
  ];
}

export { sourceRoutes, unsyncedRoutes };
