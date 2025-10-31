import websocket from "ws";
import Agent from "../package/agent";
import { MessageRequest } from "../types";
import logger from "../shared/logger";

export const messageHandler = async (
  socket: websocket.WebSocket,
  message: MessageRequest,
  user_address: string
) => {
  const agentBot = new Agent(user_address);

  agentBot.OnNewAgentResponse(async (response: any) => {
    logger.logInfo(
      `We got response from agent, Sending response to client: ${JSON.stringify(
        response
      )}`
    );
    socket.send(JSON.stringify(response));
  });

  if (!message.message.continue) {
    logger.logInfo(`Calling agent for new message: ${message.message.text}`);
    await agentBot.callAgent(message.message.text!);
    return;
  }

  logger.logInfo(
    `Continuing pending execution of agents: Long transaction base64 string`
  );

  await agentBot.continuePendingExecution(message.message.signed_transaction!);
};
