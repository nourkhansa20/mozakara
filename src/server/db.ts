import "server-only";
import { MongoClient } from "mongodb";

const globalDb = globalThis as typeof globalThis & { mozakaraMongo?: MongoClient };

export function mongoClient() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27028/mozakara";
  globalDb.mozakaraMongo ??= new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 4000,
  });
  return globalDb.mozakaraMongo;
}

export function db() {
  return mongoClient().db();
}
