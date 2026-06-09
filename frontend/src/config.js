export const config = {
  appName: import.meta.env.VITE_APP_NAME || "StellarSave",
  network: import.meta.env.VITE_STELLAR_NETWORK || "testnet",
  networkPassphrase:
    import.meta.env.VITE_STELLAR_NETWORK_PASSPHRASE || "Test SDF Network ; September 2015",
  rpcUrl: import.meta.env.VITE_STELLAR_RPC_URL || "https://soroban-testnet.stellar.org",
  horizonUrl: import.meta.env.VITE_STELLAR_HORIZON_URL || "https://horizon-testnet.stellar.org",
  contractId: import.meta.env.VITE_STELLARSAVE_CONTRACT_ID || "",
  tokenId: import.meta.env.VITE_STELLARSAVE_TOKEN_ID || "",
  token: {
    symbol: import.meta.env.VITE_TOKEN_SYMBOL || "XLM",
    decimals: Number(import.meta.env.VITE_TOKEN_DECIMALS || 7),
  },
};
