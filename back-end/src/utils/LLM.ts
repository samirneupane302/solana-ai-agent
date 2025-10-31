import OpenAI from "openai";
import { config } from "../shared/config";
import {
  ACTION_PROMPT,
  MASTER_PROMPT,
  PLAN_PROMPT,
  SUMMARY_PROMPT,
} from "../shared/PROMT";
import ToolCallPackage from "../package/pkg";

const LLM = new OpenAI({
  apiKey: config.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

const MEMORY_DATA: {
  userMessage: string;
  timestamp: string;
  actions: {
    result: any;
    stepContext: any;
  }[];
}[] = [];

export const LLM_CALL_OTHER_AGENT = async (
  message: string,
  type: "plan" | "action" | "summary" | "master",
  memoryData?: any,
  user_address?: string
) => {
  try {
    let prompt;

    switch (type) {
      case "plan":
        prompt = PLAN_PROMPT;
        break;
      case "action":
        prompt = ACTION_PROMPT;
        break;
      case "summary":
        prompt = SUMMARY_PROMPT;
        break;
      case "master":
        prompt = MASTER_PROMPT;
        break;
      default:
        prompt = SUMMARY_PROMPT;
    }

    const response = await LLM.chat.completions.create({
      model: "openai/gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: prompt,
        },
        {
          role: "user",
          content: JSON.stringify({
            userMessage: message,
            userAddress: user_address,
            memoryData: memoryData,
          }),
        },
      ],
    });
    return response.choices[0].message.content;
  } catch (error) {
    const errorMessage = error as Error;
    console.log(error);
    return null;
  }
};
