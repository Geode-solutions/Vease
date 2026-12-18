import { Dexie, type Table } from "dexie";
import type { SchemaDefinition, TableName } from "@ogw_internal/database/types";
import type { ExtensionAPI } from "./contract";
import type { ExtensionContext } from "@ogw_front/stores/app";

// A database of its own: a table of the one of Vease would give every table of Vease through `table.db`
function createDatabase({ id }: ExtensionContext): {
  database: ExtensionAPI["database"];
  dispose: () => Promise<void>;
} {
  const databaseName = `extension_${id}`;
  let dexie: Dexie | undefined = undefined;
  let opening: Promise<void> | undefined = undefined;

  // The rows of a previous load are not the ones of this one
  async function openEmpty(database: Dexie): Promise<void> {
    await Dexie.delete(databaseName);
    await database.open();
  }

  async function addTables(tables: Record<TableName, SchemaDefinition>): Promise<void> {
    if (dexie !== undefined) {
      throw new Error("The tables are already defined");
    }
    const database = new Dexie(databaseName);
    database.version(1).stores(tables);
    dexie = database;
    opening = openEmpty(database);
    await opening;
  }

  function table<Row, Key = string>(name: TableName): Table<Row, Key> {
    if (dexie === undefined) {
      throw new Error("No table is defined: call addTables first");
    }
    return dexie.table<Row, Key>(name);
  }

  async function dispose(): Promise<void> {
    // An opening still running would create the database again
    await Promise.allSettled([opening]);
    dexie?.close();
    await Dexie.delete(databaseName);
  }

  return { database: { addTables, table }, dispose };
}

export { createDatabase };
