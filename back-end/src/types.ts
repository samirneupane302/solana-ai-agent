export interface MessageRequest {
  message: {
    continue: boolean;
    signed_transaction?: string;
    text?: string;
  };
  user_address: string;
}

export type PairInfoResponse = {
  price: number;
  program_id: string;
  basedReserve: number;
  quoteReserve: number;
  poolId: string;
  tokenA: string;
  tokenB: string;
  volume: number;
  name: string;
  symbol: string;
  uri: string;
  supply: number;
  decimals: number;
};

export type SplBalanceResponse = {
  address: string;
  balanceUnconverted: string;
  balance: number;
  decimals: number;
  name: string;
  symbol: string;
  uri: string;
  supply: number;
};

export type Memory = {
  time: string; //ISO string
  actions: string; //array of actions done by agent
  user_chat: string;
  agent_response: string; //agent response
  isFollowUpConversation: boolean; //true if follow up conversation,
  is_chat_completed: boolean; //true if conversation is completed
  is_chat_failed: boolean; //true if conversation is failed
  chat_failed_reason?: string; //reason for failure
  follow_up_message?: string; //follow up message from agent
};

export type AgentMemory = {
  user_wallet_address: string; //user's wallet address
  memory: Memory[];
};

export type PlanData = {
  step: string;
  action: string;
  description: string;
};

export type PendingExecution = {
  message: string;
  plan: string;
  actionMemoryData: any[];
};

export type AgentPendingExecution = {
  user_wallet_address: string; //user's wallet address
  pending_execution: PendingExecution;
};
