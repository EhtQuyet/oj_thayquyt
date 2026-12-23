import { connect } from "../client.ts";
import { seed } from "../seed.ts";
import { databaseUrl } from "./env.ts";

const { db, close } = connect(databaseUrl());
try {
  await seed(db);
  console.log("Seed xong.");
} finally {
  await close();
}
