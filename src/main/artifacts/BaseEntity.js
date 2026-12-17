/**
 * Abstract base class untuk seluruh <<entity>> pada package Artifacts.
 */
export class BaseEntity {
  #database;

  constructor(database = null) {
    if (new.target === BaseEntity) {
      throw new TypeError('BaseEntity adalah abstract class dan tidak dapat diinstansiasi langsung.');
    }
    this.#database = database;
  }

  get database() {
    return this.#database;
  }
}
