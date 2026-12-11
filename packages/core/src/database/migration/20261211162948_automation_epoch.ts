import type { DatabaseMigration } from "../migration.js"

const migration: DatabaseMigration.Migration = {
  id: "20261211162948_automation_epoch",
  statements: [`ALTER TABLE \`automation\` ADD \`epoch\` integer DEFAULT 0 NOT NULL;`],
}

export default migration
