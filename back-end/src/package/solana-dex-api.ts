import axios from "axios";
import { PairInfoResponse, SplBalanceResponse } from "../types";

class SolanaDexApi {
  route: string;

  constructor(route: string) {
    this.route = route;
  }

  private async get<I>(url: string): Promise<I | null> {
    try {
      const response = await axios.get(`${this.route}${url}`);
      if (response.status !== 200 || (response.data as any).success === false) {
        return null;
      }
      return (response.data as any).data as I;
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async post<I>(url: string, data: any): Promise<I | null> {
    try {
      const response = await axios.post(`${this.route}${url}`, data);
      if (response.status !== 200 || (response.data as any).success === false) {
        return null;
      }
      return (response.data as any).data as I;
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async getPairInfo(token_address: string) {
    const response = await this.get<PairInfoResponse>(
      `/pair/solana/${token_address}`
    );
    return response;
  }

  async getBalance(wallet_address: string) {
    const response = await this.get<{ lamports: number }>(
      `/balance/${wallet_address}`
    );
    return response;
  }

  async getBalanceTokens(wallet_address: string) {
    const response = await this.get<SplBalanceResponse[]>(
      `/balance/spl/${wallet_address}`
    );
    return response?.map((token) => ({
      address: token.address,
      balance: token.balance,
      name: token.name,
      symbol: token.symbol,
    }));
  }

  async sendSolana(
    from_wallet_address: string,
    to_wallet_address: string,
    amount: number
  ) {
    const response = await this.post<{ tx: string }>(`/wallet/send-solana`, {
      sender: from_wallet_address,
      receiver: to_wallet_address,
      amount: Number(amount * 10 ** 9),
    });
    return response;
  }

  async submitTransaction(transaction: string[]) {
    const response = await this.post<{ txids: string[] }>(
      `/trade/send-transaction`,
      {
        transaction: transaction,
      }
    );
    return response;
  }
}

export default SolanaDexApi;
