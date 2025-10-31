import { Keypair, VersionedTransaction } from "@solana/web3.js";
import { Buffer } from "buffer";
import base58 from "bs58";
// Make Buffer available globally for Solana libraries
if (typeof window !== "undefined") {
  window.Buffer = Buffer;
}

const PRIVATE_KEY: string = process.env.PRIVATE_KEY!;

export const getWallet = async () => {
  if (!PRIVATE_KEY.length) throw new Error("Private key not set");
  const keyPair = Keypair.fromSecretKey(base58.decode(PRIVATE_KEY));
  return keyPair;
};

export const signTransaction = async (transaction: string) => {
  const wallet = await getWallet();
  const tx = VersionedTransaction.deserialize(
    Buffer.from(transaction, "base64")
  );
  tx.sign([wallet]);
  return Buffer.from(tx.serialize()).toString("base64");
};
