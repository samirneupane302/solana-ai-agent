import ws from "ws";
import { config } from "./shared/config";
import { messageHandler } from "./controller/message-handler";
import { MessageRequest } from "./types";
import logger from "./shared/logger";

const wss = new ws.Server({ port: Number(config.PORT) });

wss.on("connection", (socket) => {
  socket.on("message", async (message) => {
    logger.logInfo(`New message received from client: ${message.toString()}`);

    const messageObj = JSON.parse(message.toString()) as MessageRequest;

    if (
      !messageObj.message.continue &&
      (!messageObj.message.text || messageObj.message.text.length < 1)
    ) {
      logger.logWarning("Message is required, Can't process to agent");
      socket.send(JSON.stringify({ error: "Message is required" }));
      return;
    }

    if (!messageObj.user_address || messageObj.user_address.length < 1) {
      logger.logWarning("User address is required, Can't process to agent");
      socket.send(JSON.stringify({ error: "User address is required" }));
      return;
    }

    logger.logInfo(`Processing message to agent: ${messageObj.message.text}`);
    await messageHandler(socket, messageObj, messageObj.user_address);
  });
});

wss.on("close", () => {
  console.log("Client disconnected");
});

wss.on("error", (error) => {
  console.error("Server error:", error);
});

console.log(`Server is running on port ${config.PORT}`);
