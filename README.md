# Solana DEX Agent

An intelligent AI-powered agent that interacts with the Solana blockchain through natural language conversations. This agent can help users swap tokens, send transactions, check balances, view prices, and manage their address book, all through a conversational WebSocket interface.

## 🎯 Overview

The Solana DEX Agent is a multi-agent system that uses LLM (Large Language Model) to understand user intent and execute blockchain operations. It consists of:

- **Master Agent**: Analyzes user messages, understands context, and decides whether to answer directly or create an action plan
- **Plan Agent**: Creates step-by-step execution plans for complex blockchain operations
- **Action Agent**: Executes individual blockchain actions sequentially
- **Summary Agent**: Generates friendly, human-readable summaries of completed transactions

## 🏗️ Architecture

### System Components

```
┌─────────────────┐
│   WebSocket     │
│    Server       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Message Handler │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Agent System   │
│  ┌───────────┐  │
│  │  Master   │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────┐  │
│  │   Plan    │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────┐  │
│  │  Action   │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────┐  │
│  │  Summary  │  │
│  └───────────┘  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Solana DEX API │
│   & MongoDB     │
└─────────────────┘
```

### Key Features

- **Context-Aware Conversations**: The agent remembers past interactions and learns user patterns
- **Natural Language Processing**: Understands complex requests like "Send 10 SOL to Dad" or "Swap 20 SOL for USDC"
- **Multi-Step Transactions**: Handles complex workflows like checking balance → swapping → sending tokens
- **Transaction Signing Flow**: Creates unsigned transactions for user approval before execution
- **Memory Persistence**: Stores conversation history and user preferences in MongoDB
- **Pending Execution**: Saves incomplete transactions for resumption after user approval

## 📁 Project Structure

```
back-end/
├── src/
│   ├── controller/
│   │   └── message-handler.ts      # WebSocket message routing
│   ├── package/
│   │   ├── agent.ts                # Main Agent class
│   │   ├── pkg.ts                  # Tool/action implementations
│   │   └── solana-dex-api.ts       # External API client
│   ├── shared/
│   │   ├── config.ts               # Configuration management
│   │   ├── db.ts                   # MongoDB operations
│   │   ├── logger.ts                # Logging utility
│   │   ├── PROMT.ts                # Prompt exports
│   │   └── promts/                 # LLM prompts
│   │       ├── master_prompt.ts
│   │       ├── plan_prompt.ts
│   │       ├── action_prompt.ts
│   │       └── summary_prompt.ts
│   ├── utils/
│   │   └── LLM.ts                  # LLM API wrapper
│   ├── types.ts                    # TypeScript type definitions
│   └── index.ts                    # Application entry point
├── package.json
├── tsconfig.json
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- MongoDB instance
- OpenRouter API key (for LLM access)
- Solana DEX API endpoint

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd back-end
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the root directory:

```env
PORT=3002
OPENROUTER_API_KEY=your_openrouter_api_key
MongoDB=mongodb://localhost:27017/solana-dex-agent
```

4. Build the project:

```bash
npm run build
```

5. Start the server:

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

## 📡 API Usage

### WebSocket Connection

Connect to the WebSocket server at `ws://localhost:3002` (or your configured port).

### Message Format

#### New Message Request

```json
{
  "message": {
    "continue": false,
    "text": "Send 10 SOL to Dad"
  },
  "user_address": "YOUR_SOLANA_WALLET_ADDRESS"
}
```

#### Continue Pending Transaction

```json
{
  "message": {
    "continue": true,
    "signed_transaction": "BASE64_ENCODED_SIGNED_TRANSACTION"
  },
  "user_address": "YOUR_SOLANA_WALLET_ADDRESS"
}
```

### Response Types

#### Message Response

```json
{
  "type": "message",
  "message": "Alright! Let me check your SOL balance..."
}
```

#### Transaction Signing Request

```json
{
  "type": "sign_transaction_request",
  "unsigned_transaction": "BASE64_ENCODED_UNSIGNED_TRANSACTION"
}
```

## 🔧 Supported Actions

The agent supports the following blockchain operations:

### ✅ Implemented

1. **Balance Checks**

   - `balance_solana`: Get SOL balance
   - `balance_tokens`: Get all SPL token balances

2. **Price Information**

   - `price_check`: Get price of a single token
   - `price_checks`: Get prices of multiple tokens
   - `pair_info`: Get detailed pair information

3. **Sending Tokens**

   - `send`: Send SOL or tokens to another address

4. **Address Book**

   - `address_book`: Retrieve saved address by name
   - `save_address_book`: Save address with a name

5. **Transaction Submission**
   - `submitTransaction`: Submit signed transactions to blockchain

### ❌ Not Yet Implemented

See TODO section below for incomplete features.

## 🧠 How It Works

### 1. Master Agent Analysis

When a user sends a message, the Master Agent:

- Analyzes the user's intent
- Checks memory for context and patterns
- Decides whether to answer directly or create an action plan

**Direct Answer Example:**

```json
{
  "isAgentNeeded": false,
  "output": "You sent 10 SOL to Dad last week!"
}
```

**Delegation Example:**

```json
{
  "isAgentNeeded": true,
  "agent": "plan",
  "task": "Swap 20 SOL for USDC and send it to Bob"
}
```

### 2. Plan Generation

The Plan Agent breaks down complex requests into sequential steps:

```json
{
  "plan": [
    {
      "step": "1",
      "action": "balance_solana",
      "description": "Check SOL balance"
    },
    {
      "step": "2",
      "action": "swap",
      "description": "Swap 20 SOL for USDC"
    },
    {
      "step": "3",
      "action": "send",
      "description": "Send USDC to Bob"
    }
  ]
}
```

### 3. Action Execution

The Action Agent executes each step:

- Checks if the step was already completed (using memory)
- Extracts parameters from descriptions and previous results
- Calls the appropriate blockchain tool
- Provides friendly, conversational updates to the user

### 4. Transaction Flow

For operations requiring user approval (like sending tokens):

1. Agent creates an unsigned transaction
2. Sends it to the client with `type: "sign_transaction_request"`
3. Saves execution state to MongoDB
4. Waits for user to sign and return the transaction
5. Resumes execution after receiving signed transaction

### 5. Memory Management

The system maintains two types of memory:

- **Conversation Memory**: Full conversation history with context
- **Action Memory**: Step-by-step execution records for plan completion

Memory is persisted to MongoDB and used for:

- Context-aware responses
- Pattern recognition (e.g., "send to Dad again")
- Transaction history analysis

## 🔐 Security Considerations

- **No Private Keys**: The agent never handles private keys. All transactions are unsigned until user approval.
- **User Address Validation**: All operations require a valid user address
- **Transaction Verification**: Users must explicitly sign transactions before execution

## 🗄️ Database Schema

### Collections

#### `agent_memory`

Stores conversation history per user:

```typescript
{
  user_wallet_address: string;
  memory: Memory[];
}
```

#### `agent_pending_execution`

Stores incomplete transaction states:

```typescript
{
  user_wallet_address: string;
  pending_execution: {
    message: string;
    plan: string;  // JSON string of remaining steps
    actionMemoryData: any[];
  };
}
```

## 🛠️ Configuration

### Environment Variables

- `PORT`: Server port (default: 3002)
- `OPENROUTER_API_KEY`: API key for LLM access
- `MongoDB`: MongoDB connection string

### LLM Model

Currently using: `openai/gpt-4o-mini` via OpenRouter

### Solana DEX API

Configured endpoint: `http://185.104.194.171:7032`

(Note: This should be moved to environment variables)

## 📝 TODO - Incomplete Features

The following features are defined in the system but not yet fully implemented:

1. **Swap Token Functionality**

   - **Status**: ❌ Not implemented
   - **Location**: `src/package/pkg.ts:57-61`
   - **Description**: The `swap` method is currently empty. It should integrate with the Solana DEX API to execute token swaps.
   - **Action Required**:
     - Implement swap logic in `ToolCallPackage.swap()`
     - Add swap endpoint to `SolanaDexApi` class
     - Add swap case handler in `Agent.executeAction()` method
     - Test swap execution flow end-to-end

2. **Calculate Amount Out for Swap**

   - **Status**: ❌ Not implemented
   - **Location**: `src/package/pkg.ts:51-55`
   - **Description**: The `calculate_amount_out` method is empty. It should calculate the expected output amount for a swap before execution.
   - **Action Required**:

     - Implement calculation logic in `ToolCallPackage.calculate_amount_out()`
     - Add calculation endpoint to `SolanaDexApi` class
     - Add case handler in `Agent.executeAction()` method
     - This is used in planning to show users expected output

## 🙏 Acknowledgments

- Built for Solana ecosystem
- Uses OpenRouter for LLM access
- Integrates with Solana DEX API

---

**Note**: This project is actively under development. See the TODO section for incomplete features and contribution opportunities.
