// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Dexie } from "dexie";

// Local imports
import { MODELING, OTHER } from "@vease_tests/utils/extension_api_harness";
import { createDatabase } from "@vease/utils/extension_api/database";

const TABLES = { tags: "id, name" };
const TAG = { id: "tag-1", name: "Fault" };

type ExtensionDatabase = ReturnType<typeof createDatabase>;

let modeling: ExtensionDatabase = createDatabase(MODELING);
let other: ExtensionDatabase = createDatabase(OTHER);

vi.setConfig({ testTimeout: 10_000 });

describe("extension api database", () => {
  beforeEach(() => {
    modeling = createDatabase(MODELING);
    other = createDatabase(OTHER);
  });

  afterEach(async () => {
    await modeling.dispose();
    await other.dispose();
  });

  test("a table of an extension is not visible from another", async () => {
    await modeling.database.addTables(TABLES);
    await other.database.addTables(TABLES);
    await modeling.database.table<typeof TAG>("tags").put(TAG);

    await expect(modeling.database.table("tags").toArray()).resolves.toStrictEqual([TAG]);
    await expect(other.database.table("tags").toArray()).resolves.toStrictEqual([]);
  });

  test("gives no access to the tables of Vease", async () => {
    await modeling.database.addTables(TABLES);
    const { db: reached } = modeling.database.table("tags");

    expect(() => modeling.database.table("data")).toThrow("Table data does not exist");
    expect(reached.name).toBe("extension_modeling");
    expect(reached.tables.map(({ name }) => name)).toStrictEqual(["tags"]);
  });

  test("needs its tables before giving one", () => {
    expect(() => modeling.database.table("tags")).toThrow("No table is defined");
  });

  test("defines its tables once", async () => {
    await modeling.database.addTables(TABLES);

    await expect(modeling.database.addTables({ notes: "id" })).rejects.toThrow(
      "The tables are already defined",
    );
  });

  test("starts without the rows of a previous load", async () => {
    await modeling.database.addTables(TABLES);
    await modeling.database.table("tags").put(TAG);
    const reloaded = createDatabase(MODELING);
    await reloaded.database.addTables(TABLES);

    await expect(reloaded.database.table("tags").toArray()).resolves.toStrictEqual([]);

    await reloaded.dispose();
  });

  test("dispose deletes the database, even one being opened", async () => {
    await modeling.database.addTables(TABLES);
    const opening = other.database.addTables(TABLES);
    await modeling.dispose();
    await other.dispose();
    await opening;

    await expect(Dexie.exists("extension_modeling")).resolves.toBe(false);
    await expect(Dexie.exists("extension_other")).resolves.toBe(false);
  });
});
