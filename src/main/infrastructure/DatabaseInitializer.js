/**
 * Auto-bootstrap DDL (schema.sql) dan seed awal offline (seed.sql) saat first-run.
 */
export class DatabaseInitializer {
  #database;

  constructor(database) {
    this.#database = database;
  }

  initializeSchema() {
    throw new Error('Not implemented');
  }

  seedInitialData() {
    throw new Error('Not implemented');
  }
}
