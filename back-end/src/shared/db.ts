import { Db, MongoClient } from "mongodb";
import { AgentMemory, AgentPendingExecution } from "../types";
import logger from "./logger";
import { config } from "./config";

let DB: Db;

const getMongoDBConnection = async () => {
  if (!DB) {
    const client = new MongoClient(config.MONGO_URI);
    await client.connect();
    DB = client.db("solana-dex-agent");
  }

  return DB;
};

//agent memory collection
export const saveAgentMemory = async (memory: AgentMemory) => {
  try {
    const db = await getMongoDBConnection();
    const memoryExist = await getAgentMemory(memory.user_wallet_address);

    //if memory exist just update the memory
    if (memoryExist) {
      await db
        .collection<AgentMemory>("agent_memory")
        .updateOne(
          { user_wallet_address: memory.user_wallet_address },
          { $set: memory }
        );
    } else {
      await db.collection<AgentMemory>("agent_memory").insertOne(memory);
    }

    return true;
  } catch (error) {
    const errorMessage = error as Error;
    console.log(`Error saving agent memory: ${errorMessage.message}`);
    return false;
  }
};

export const getAgentMemory = async (user_address: string) => {
  try {
    const db = await getMongoDBConnection();
    const memory = await db
      .collection<AgentMemory>("agent_memory")
      .findOne({ user_wallet_address: user_address });
    return memory;
  } catch (error) {
    const errorMessage = error as Error;
    logger.logError(`Error getting agent memory: ${errorMessage.message}`);
    return null;
  }
};

//agent pending execution collection

export const saveAgentPendingExecution = async (
  pendingExecution: AgentPendingExecution
) => {
  try {
    const db = await getMongoDBConnection();
    await db
      .collection<AgentPendingExecution>("agent_pending_execution")
      .insertOne(pendingExecution);
  } catch (error) {
    const errorMessage = error as Error;
    logger.logError(
      `Error saving agent pending execution: ${errorMessage.message}`
    );
    return false;
  }
};

export const getAgentPendingExecution = async (user_address: string) => {
  try {
    const db = await getMongoDBConnection();
    const pendingExecution = await db
      .collection<AgentPendingExecution>("agent_pending_execution")
      .findOne({ user_wallet_address: user_address });
    return pendingExecution;
  } catch (error) {
    const errorMessage = error as Error;
    logger.logError(
      `Error getting agent pending execution: ${errorMessage.message}`
    );
    return null;
  }
};

export const deleteAgentPendingExecution = async (user_address: string) => {
  try {
    const db = await getMongoDBConnection();
    await db
      .collection<AgentPendingExecution>("agent_pending_execution")
      .deleteOne({ user_wallet_address: user_address });
  } catch (error) {
    const errorMessage = error as Error;
    logger.logError(
      `Error deleting agent pending execution: ${errorMessage.message}`
    );
    return false;
  }
};
