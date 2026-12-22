// Node imports
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

// Local imports
import { type RouteSchema, type Schema, isSchema } from "@vease_tests/utils/route_schemas";

// A route schema file of server/api/controller, as the generator reads it
interface SourceRoute {
  // From server/api, with "/" on every system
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
  const folders = path.dirname(path.dirname(file)).split("/");
  let route = "";
  if (typeof schema.route === "string") {
    route = schema.route.replace(/^\//u, "");
  }
  return ["api", ...folders, route].join("/");
}

// Every route schema file under server/api/controller, with the $id of its generated route
function sourceRoutes(): SourceRoute[] {
  return readdirSync(path.join(API_DIR, "controller"), { recursive: true, encoding: "utf8" })
    .map((file) => path.posix.join("controller", ...file.split(path.sep)))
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

// A schema that only names a shared type ({"title": "DataId"}): the generator fills in its definition, which follows the installed OpenGeodeWeb packages
function isSharedTypeStub(schema: Schema): boolean {
  return (
    typeof schema.title === "string" &&
    Object.keys(schema).every((key) => key === "title" || key === "description")
  );
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

// The paths at which a generated value differs from its source, the definitions of the shared types aside
function differingPaths(source: unknown, generated: unknown, location: string): string[] {
  if (isArray(source) && isArray(generated) && source.length === generated.length) {
    return source.flatMap((item, index) =>
      differingPaths(item, generated[index], `${location}/${index}`),
    );
  }
  if (isSchema(source) && isSchema(generated)) {
    const keys = new Set(Object.keys(source));
    if (!isSharedTypeStub(source)) {
      for (const key of Object.keys(generated)) {
        keys.add(key);
      }
    }
    return [...keys].flatMap((key) =>
      differingPaths(source[key], generated[key], `${location}/${key}`),
    );
  }
  if (source === generated) {
    return [];
  }
  return [location];
}

// What a generated route lacks of its source file: none when vease_schemas.json was regenerated after the last schema change
function sourceMismatches(source: SourceRoute, route: RouteSchema | undefined): string[] {
  if (route === undefined) {
    return [`${source.file}: no generated route ${source.$id}`];
  }
  // The generator adds the $id
  return differingPaths({ ...source.schema, $id: source.$id }, route, source.$id).map(
    (location) => `${location}: differs from ${source.file}`,
  );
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
