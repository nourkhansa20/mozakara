import { MongoClient } from "mongodb";

export default async function teardown() {
  const name = process.env.MOZAKARA_EPHEMERAL_TEST_DB;
  if (!name || !/^mozakara_test_[a-f0-9]{32}$/.test(name)) return;
  const mongo = new MongoClient(process.env.MONGODB_TEST_URI!);
  try {
    if (mongo.db().databaseName !== name) throw new Error("Unexpected test database");
    await mongo.db().dropDatabase();
  } finally { await mongo.close(); }
}
