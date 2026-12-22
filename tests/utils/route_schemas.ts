// Third party imports
import Ajv from "ajv";

// Local imports
import { validateSchema } from "@ogw_shared/utils/validate_schema";

type Schema = Record<string, unknown>;

interface RouteSchema extends Schema {
  $id: string;
  methods: string[];
}

// A schema met while walking a route, with its JSON path from the route root ("$")
interface SchemaNode {
  schema: Schema;
  path: string;
  isProperty: boolean;
}

const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/u;
const ALTERNATIVE_KEYWORDS = ["oneOf", "anyOf", "allOf"];
// Keywords any of which gives a schema a type; `format` marks a binary response
const TYPING_KEYWORDS = ["type", "$ref", "oneOf", "anyOf", "allOf", "enum", "const", "format"];

function isSchema(value: unknown): value is Schema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRoute(value: unknown): value is RouteSchema {
  return (
    isSchema(value) &&
    typeof value.$id === "string" &&
    Array.isArray(value.methods) &&
    value.methods.every((method) => typeof method === "string")
  );
}

// Every route of a group of the generated schemas tree, nested groups included
function collectRoutes(group: unknown): RouteSchema[] {
  if (isRoute(group)) {
    return [group];
  }
  if (!isSchema(group)) {
    return [];
  }
  return Object.values(group).flatMap((child) => collectRoutes(child));
}

// The node at the given keys of the generated schemas tree, undefined when it is missing
function schemaAt(tree: unknown, keys: string[]): unknown {
  let node = tree;
  for (const key of keys) {
    if (!isSchema(node)) {
      return undefined;
    }
    node = node[key];
  }
  return node;
}

// The `true` schema accepts anything, like {}
function asSchema(value: unknown): Schema | undefined {
  if (value === true) {
    return {};
  }
  if (!isSchema(value)) {
    return undefined;
  }
  return value;
}

function schemaNodes(entries: [string, unknown][], isProperty: boolean): SchemaNode[] {
  return entries.flatMap(([path, value]) => {
    const schema = asSchema(value);
    if (schema === undefined) {
      return [];
    }
    return [{ schema, path, isProperty }];
  });
}

function namedEntries(schemas: unknown, path: string): [string, unknown][] {
  if (!isSchema(schemas)) {
    return [];
  }
  return Object.entries(schemas).map(([name, schema]) => [`${path}.${name}`, schema]);
}

function indexedEntries(schemas: unknown, path: string): [string, unknown][] {
  if (!Array.isArray(schemas)) {
    return [];
  }
  return schemas.map((schema: unknown, index) => [`${path}[${index}]`, schema]);
}

// Draft-07 `items` is one schema for every item or a list of schemas for a tuple
function itemsEntries(items: unknown, path: string): [string, unknown][] {
  if (Array.isArray(items)) {
    return indexedEntries(items, path);
  }
  return [[path, items]];
}

// The direct subschemas of a schema: properties, array items, map values and alternatives
function subschemas({ schema, path }: SchemaNode): SchemaNode[] {
  return [
    ...schemaNodes(namedEntries(schema.properties, `${path}.properties`), true),
    ...schemaNodes(namedEntries(schema.patternProperties, `${path}.patternProperties`), false),
    ...schemaNodes([[`${path}.additionalProperties`, schema.additionalProperties]], false),
    ...schemaNodes(itemsEntries(schema.items, `${path}.items`), false),
    ...ALTERNATIVE_KEYWORDS.flatMap((keyword) =>
      schemaNodes(indexedEntries(schema[keyword], `${path}.${keyword}`), false),
    ),
  ];
}

// A schema and all its subschemas, depth first
function walkSchema(node: SchemaNode): SchemaNode[] {
  return [node, ...subschemas(node).flatMap((child) => walkSchema(child))];
}

function requestNodes(route: RouteSchema): SchemaNode[] {
  return walkSchema({ schema: route, path: "$", isProperty: false });
}

function responseSchema(route: RouteSchema): Schema {
  const { response } = route;
  if (!isSchema(response)) {
    return {};
  }
  return response;
}

function responseNodes(route: RouteSchema): SchemaNode[] {
  return walkSchema({ schema: responseSchema(route), path: "$.response", isProperty: false });
}

function hasDescription(schema: Schema): boolean {
  return typeof schema.description === "string" && schema.description.trim() !== "";
}

// The $id of every route without a top-level description
function undescribedRoutes(routes: RouteSchema[]): string[] {
  return routes.filter((route) => !hasDescription(route)).map((route) => route.$id);
}

// "<$id> <path>" of every request or response property without a description
function undescribedProperties(routes: RouteSchema[]): string[] {
  return routes.flatMap((route) =>
    [...requestNodes(route), ...responseNodes(route)]
      .filter(({ schema, isProperty }) => isProperty && !hasDescription(schema))
      .map(({ path }) => `${route.$id} ${path}`),
  );
}

// The name of a property, the last key of its JSON path
function propertyName(path: string): string {
  return path.slice(path.lastIndexOf(".") + 1);
}

// "<$id> <path>" of every request or response property whose name is not camelCase
function miscasedProperties(routes: RouteSchema[]): string[] {
  return routes.flatMap((route) =>
    [...requestNodes(route), ...responseNodes(route)]
      .filter(({ path, isProperty }) => isProperty && !CAMEL_CASE.test(propertyName(path)))
      .map(({ path }) => `${route.$id} ${path}`),
  );
}

// "<$id> <path>" of every response schema that accepts anything
function untypedResponseSchemas(routes: RouteSchema[]): string[] {
  return routes.flatMap((route) =>
    responseNodes(route)
      .filter(({ schema }) => !TYPING_KEYWORDS.some((keyword) => keyword in schema))
      .map(({ path }) => `${route.$id} ${path}`),
  );
}

// The generator's marker of a route that streams a file instead of JSON (isBinaryResponse in generate_schemas.js).
// Such a raw route is never checked against its response schema, and Ajv knows no "binary" format
function isBinaryResponse(route: RouteSchema): boolean {
  return responseSchema(route).format === "binary";
}

function compileError(compile: () => unknown): string | undefined {
  try {
    compile();
    return undefined;
  } catch (error) {
    return String(error);
  }
}

function responseCompileError(route: RouteSchema): string | undefined {
  if (isBinaryResponse(route)) {
    return undefined;
  }
  return compileError(() => new Ajv().compile(responseSchema(route)));
}

// "<$id>: <error>" of every route the strict request validation or the response check cannot compile
function uncompilableRoutes(routes: RouteSchema[]): string[] {
  return routes.flatMap((route) =>
    [compileError(() => validateSchema(route, {})), responseCompileError(route)]
      .filter((error) => error !== undefined)
      .map((error) => `${route.$id}: ${error}`),
  );
}

export {
  collectRoutes,
  isRoute,
  isSchema,
  miscasedProperties,
  responseSchema,
  schemaAt,
  uncompilableRoutes,
  undescribedProperties,
  undescribedRoutes,
  untypedResponseSchemas,
};
export type { RouteSchema, Schema };
