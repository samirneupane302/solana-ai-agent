import SolanaDexApi from "./solana-dex-api";

const solanaDexApi = new SolanaDexApi("http://185.104.194.171:7032");

let addressBook = new Map<string, string>(); //name, address

class ToolCallPackage {
  //get pair info
  pair_info = async (token_address: string) => {
    const response = await solanaDexApi.getPairInfo(token_address);
    return response;
  };

  price_check = async (token_address: string) => {
    const price = await this.pair_info(token_address);
    return price?.price || 0;
  };

  price_checks = async (token_addresses: string[]) => {
    const prices = await Promise.all(
      token_addresses.map(async (token_address) => {
        const price = await this.pair_info(token_address);
        return {
          token_address,
          price: price?.price || 0,
        };
      })
    );
    return prices;
  };

  balance_solana = async (wallet_address: string) => {
    const balance = await solanaDexApi.getBalance(wallet_address);
    return balance?.lamports ? balance.lamports / 10 ** 9 : 0;
  };

  balance_tokens = async (wallet_address: string) => {
    const balance = await solanaDexApi.getBalanceTokens(wallet_address);
    return balance;
  };

  address_book = (user_name: string) => {
    return addressBook.get(user_name) || "Address not found";
  };

  save_address_book = (user_name: string, address: string) => {
    addressBook.set(user_name, address);
    return "Address saved successfully";
  };

  calculate_amount_out: (
    input_token: string,
    output_token: string,
    amount: number
  ) => {};

  swap = async (
    input_token: string,
    output_token: string,
    amount: number
  ) => {};

  send = async (from: string, to: string, amount: number) => {
    const tx = await solanaDexApi.sendSolana(from, to, amount);
    return tx;
  };

  submitTransaction = async (transaction: string[]) => {
    const tx = await solanaDexApi.submitTransaction(transaction);
    return tx;
  };
}

export default ToolCallPackage;
