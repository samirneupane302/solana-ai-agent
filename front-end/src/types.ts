export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};
export interface AgentResponse {
  type: "message" | "sign_transaction_request";
  message?: string;
  error?: string;
  unsigned_transaction?: string;
}
