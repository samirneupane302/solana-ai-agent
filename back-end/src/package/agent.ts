import {
  deleteAgentPendingExecution,
  getAgentMemory,
  getAgentPendingExecution,
  saveAgentMemory,
  saveAgentPendingExecution,
} from "../shared/db";
import logger from "../shared/logger";
import { Memory, PlanData, PendingExecution } from "../types";
import { LLM_CALL_OTHER_AGENT } from "../utils/LLM";
import ToolCallPackage from "./pkg";

const actionTools = new ToolCallPackage();

interface AgentResponse {
  type: "message" | "sign_transaction_request";
  message?: string;
  unsigned_transaction?: string;
}

class Agent {
  private ACTION_MEMORY_DATA: any[] = [];
  private MEMORY_DATA: Memory[] = [];
  private user_address: string = "";
  private onAgentResponse: (response: AgentResponse) => Promise<void>;
  private breakAgent: boolean = false;
  private pendingExecution: boolean = false;

  constructor(user_address: string) {
    this.user_address = user_address;
    this.onAgentResponse = async () => {};
  }

  public OnNewAgentResponse = (
    onAgentResponse: (response: AgentResponse) => Promise<void>
  ) => {
    this.onAgentResponse = onAgentResponse;
  };

  public continuePendingExecution = async (signedTransaction: string) => {
    logger.logInfo("Continuing pending execution of agents");
    //first let's send the transaction to the blockchain

    //get pending execution from database
    const pendingExecution = await getAgentPendingExecution(this.user_address);

    if (!pendingExecution) {
      logger.logWarning("No pending execution found");

      this.onAgentResponse({
        type: "message",
        message: "No pending execution found",
      });
      return;
    }

    logger.logInfo("Submitting transaction to the blockchain.");

    const transaction = await actionTools.submitTransaction([
      signedTransaction,
    ]);

    this.ACTION_MEMORY_DATA =
      pendingExecution.pending_execution.actionMemoryData; //restore action memory data

    this.ACTION_MEMORY_DATA.push({
      current_step: "after last step",
      action: "submit_transaction",
      data: {
        txids: transaction?.txids || [],
      },
      action_result: transaction?.txids
        ? "Transaction submitted successfully"
        : "Transaction submitted failed",
    });
    //contines the plan execution
    //before reset the pending data
    //remove the pending execution from database
    await deleteAgentPendingExecution(this.user_address);

    await this.executeAgentPlanWithLLM(
      JSON.parse(pendingExecution.pending_execution.plan) as PlanData[],
      pendingExecution.pending_execution.message
    );
  };

  private agentMaster = async (message: string) => {
    //get memory from database
    logger.logInfo("Getting memory from database");

    const memory = await getAgentMemory(this.user_address);

    this.MEMORY_DATA = memory?.memory || [];

    logger.logInfo("Getting Master LLM response");

    const MasterLLMResponse = await LLM_CALL_OTHER_AGENT(
      message,
      "master",
      this.MEMORY_DATA,
      this.user_address
    );

    if (!MasterLLMResponse) {
      logger.logError("Master LLM was unable to generate a response");
      return { success: false, message: "We can't complete your request" };
    }

    return { success: true, data: JSON.parse(MasterLLMResponse) };
  };

  //agent reply
  public callAgent = async (message: string) => {
    const AgentReply = await this.agentMaster(message);

    if (!AgentReply.success) {
      this.onAgentResponse({
        type: "message",
        message: AgentReply.message || "We can't complete your request",
      });
      return;
    }

    //see if future agent is needed or not
    if (!AgentReply.data?.isAgentNeeded) {
      logger.logInfo("No future Agent needed forwarding response to client.");
      const { output } = AgentReply.data;
      //save memory
      this.MEMORY_DATA.push({
        user_chat: message,
        time: new Date().toISOString(),
        actions: JSON.stringify(this.ACTION_MEMORY_DATA),
        agent_response: output,
        isFollowUpConversation: false,
        is_chat_completed: true,
        is_chat_failed: false,
        chat_failed_reason: undefined,
        follow_up_message: undefined,
      });
      await this.saveMemory();
      this.onAgentResponse({
        type: "message",
        message: output,
      });
      return;
    }

    const Plan = await this.createAgentPlan(AgentReply.data.task);
    //error in plan
    if (Plan.error) {
      logger.logWarning("LLM was unable to generate Plan data.");
      this.onAgentResponse({
        type: "message",
        message: Plan?.message || "I am not able to complete your request",
      });
      return;
    }

    const PlanData = Plan.data.plan;

    logger.logInfo(
      `Executing Agent Plan with LLM, Total Plan Count : ${PlanData?.length}`
    );

    await this.executeAgentPlanWithLLM(
      PlanData,
      JSON.stringify({
        userMessage: message,
        MasterLLMResponse: AgentReply.data.task,
      })
    );
  };

  private executeAgentPlanWithLLM = async (
    PlanData: PlanData[],
    message: string
  ) => {
    let RequireSummary = true;

    for (const [index, step] of PlanData.entries()) {
      logger.logInfo(
        `Executing Agent Plan Step ${index + 1} of ${PlanData.length}`
      );

      const Action = await LLM_CALL_OTHER_AGENT(
        JSON.stringify({ plan: step, userMessage: message }),
        "action",
        this.ACTION_MEMORY_DATA,
        this.user_address
      );

      if (!Action) {
        logger.logError("LLM was unable to generate Action data.");
        this.onAgentResponse({
          type: "message",
          message: "We can't complete your request",
        });
        break;
      }

      const JsonAction = JSON.parse(Action);

      if (JsonAction.type === "follow-up") {
        logger.logInfo("Follow-up conversation detected.");
        this.onAgentResponse({
          type: "message",
          message: JsonAction.message,
        });

        RequireSummary = false; //no need to create summary for follow-up
        //save data in memory to handle follow-up
        this.MEMORY_DATA.push({
          user_chat: message,
          time: new Date().toISOString(),
          actions: JSON.stringify(this.ACTION_MEMORY_DATA),
          agent_response: JsonAction.message,
          isFollowUpConversation: true,
          is_chat_completed: false,
          is_chat_failed: false,
          chat_failed_reason: undefined,
          follow_up_message: JsonAction.message,
        });
        await this.saveMemory();

        //reset action memory data
        this.ACTION_MEMORY_DATA = [];
        break;
      }

      if (["completed", "failed"].includes(JsonAction.status)) {
        if (JsonAction.status === "failed") {
          logger.logError(
            `LLM was unable to execute the action., Reason: ${JsonAction.reason}, Action: ${JsonAction.action}`
          );

          this.MEMORY_DATA.push({
            user_chat: message,
            time: new Date().toISOString(),
            actions: JSON.stringify(this.ACTION_MEMORY_DATA),
            agent_response: JsonAction.reason!,
            isFollowUpConversation: false,
            is_chat_completed: true,
            is_chat_failed: true,
            chat_failed_reason: JsonAction.reason!,
            follow_up_message: undefined,
          });

          await this.saveMemory();

          this.onAgentResponse({
            type: "message",
            message: JsonAction.reason!,
          });
        }

        break;
      }

      const explanation = JsonAction.explanation;

      this.onAgentResponse({
        type: "message",
        message: explanation,
      });

      const actionResult = await this.executeAction(
        JsonAction.action,
        JsonAction.data
      );

      //stop agent from executing further
      if (this.breakAgent) {
        if (this.pendingExecution) {
          logger.logInfo(
            "Need Pending execution so saving pending execution to database. This will be used to continue the execution later."
          );

          const PendingExecution: PendingExecution = {
            message: message,
            plan: JSON.stringify(PlanData.slice(index + 1)), //remaining plan data
            actionMemoryData: this.ACTION_MEMORY_DATA,
          };

          //save pending execution to database
          await saveAgentPendingExecution({
            user_wallet_address: this.user_address,
            pending_execution: PendingExecution,
          });
        }
        break;
      }

      //save in memory data
      this.ACTION_MEMORY_DATA.push(
        JSON.stringify({
          current_step: JsonAction.current_step,
          action: JsonAction.action,
          data: JsonAction.data,
          action_result: actionResult,
        })
      );
    }

    if (RequireSummary && !this.breakAgent) {
      logger.logInfo("Creating final summary of the conversation.");

      await this.createSummary(message);

      logger.logInfo("Ending the conversation.");
    }
  };

  private createSummary = async (message: string) => {
    const Summary = await LLM_CALL_OTHER_AGENT(
      message,
      "summary",
      this.ACTION_MEMORY_DATA,
      this.user_address
    );
    if (Summary && JSON.parse(Summary).summary) {
      this.MEMORY_DATA.push({
        user_chat: message,
        time: new Date().toISOString(),
        actions: JSON.stringify(this.ACTION_MEMORY_DATA),
        agent_response: JSON.parse(Summary).summary,
        isFollowUpConversation: false,
        is_chat_completed: true,
        is_chat_failed: false,
        chat_failed_reason: undefined,
        follow_up_message: undefined,
      });
      //reset action memory data
      this.ACTION_MEMORY_DATA = [];
      this.onAgentResponse({
        type: "message",
        message: JSON.parse(Summary).summary,
      });
      await this.saveMemory();
      return;
    }

    this.onAgentResponse({
      type: "message",
      message: "We can't complete your request",
    });
  };

  private executeAction = async (action: string, data: any) => {
    let result: any;
    logger.logInfo(
      `Executing LLM Action: ${action} with data ${JSON.stringify(data)}`
    );

    switch (action) {
      case "balance_solana":
        result = await actionTools.balance_solana(data.wallet_address);
        break;
      case "address_book":
        result = actionTools.address_book(data.name);
        break;
      case "price_check":
        result = await actionTools.price_check(data.input_token);
        break;
      case "price_checks":
        result = await actionTools.price_checks(data.input_tokens);
        break;
      case "pair_info":
        result = await actionTools.pair_info(data.input_token);
        break;
      case "balance_tokens":
        result = await actionTools.balance_tokens(data.wallet_address);
        break;
      case "save_address_book":
        result = actionTools.save_address_book(data.name, data.address);
        break;
      case "send":
        const unsingedTx = await actionTools.send(
          this.user_address,
          data.destination,
          Number(data.amount)
        );
        //we need to stop agent in middle to request user to sign the transaction

        if (!unsingedTx) {
          this.breakAgent = true; //stop agent from executing further
          logger.logError(
            "Unable to create send transaction. Stopping agent from executing further."
          );
          this.onAgentResponse({
            type: "message",
            message:
              "Sorry I was unable to create send transaction. Please try again later",
          });
          return;
        }
        logger.logInfo(
          "Send transaction created successfully. Requesting user to sign the transaction."
        );
        this.onAgentResponse({
          type: "sign_transaction_request",
          unsigned_transaction: unsingedTx.tx,
        });
        this.pendingExecution = true;
        this.breakAgent = true; //stop agent from executing further
        return;
      default:
        result = {
          success: false,
          message: "Action not found in supported list",
        };
        break;
    }
    logger.logInfo(
      `Action ${action} executed successfully, Result: ${JSON.stringify(
        result
      )}`
    );
    return result;
  };

  private createAgentPlan = async (MasterLLMResponse: string) => {
    const AgentPlan = await LLM_CALL_OTHER_AGENT(
      MasterLLMResponse,
      "plan",
      undefined,
      this.user_address
    );

    if (!AgentPlan)
      return { error: true, message: "We can't complete your request" };

    if (JSON.parse(AgentPlan).error) {
      return { error: true, message: JSON.parse(AgentPlan).error };
    }
    return { error: false, data: JSON.parse(AgentPlan) };
  };

  private saveMemory = async () => {
    //only save last 10 conversations
    const last10Conversations = this.MEMORY_DATA.slice(-10);

    logger.logInfo(
      `Saving memory to database, Total conversations to Update: ${last10Conversations.length}`
    );

    await saveAgentMemory({
      user_wallet_address: this.user_address,
      memory: last10Conversations,
    });
  };
}

export default Agent;
