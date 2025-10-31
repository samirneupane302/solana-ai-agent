import dotenv from "dotenv";

dotenv.config();

export const config = {
  PORT: process.env.PORT || 3002,
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || "",
  SOLANA_DEX_ROUTE: "",
  MONGO_URI: process.env.MongoDB || "",
};
