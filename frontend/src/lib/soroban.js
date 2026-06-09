import {
  Address,
  BASE_FEE,
  Contract,
  SorobanRpc,
  TransactionBuilder,
  nativeToScVal,
  scValToNative,
} from "@stellar/stellar-sdk";
import { signTransaction } from "@stellar/freighter-api";
import { config } from "../config.js";

export function hasSorobanConfig() {
  return Boolean(config.contractId && config.rpcUrl);
}

function scAddress(address) {
  return new Address(address).toScVal();
}

function scString(value) {
  return nativeToScVal(String(value), { type: "string" });
}

function scI128(value) {
  return nativeToScVal(BigInt(value), { type: "i128" });
}

function scU64(value) {
  return nativeToScVal(BigInt(value), { type: "u64" });
}

function scU32(value) {
  return nativeToScVal(Number(value), { type: "u32" });
}

function scBool(value) {
  return nativeToScVal(Boolean(value));
}

export function methodArgs(method, account, input = {}) {
  const user = scAddress(account);
  if (method === "join") return [user, scString(input.displayName)];
  if (method === "create_saving") {
    return [
      user,
      scString(input.name),
      scI128(input.amount),
      scU64(input.maturityTime),
      scU32(input.penaltyBps),
      scBool(input.safeMode),
    ];
  }
  if (method === "increment_saving") return [user, scString(input.name), scI128(input.amount)];
  if (method === "withdraw_saving") return [user, scString(input.name)];
  if (method === "get_user") return [user];
  if (method === "get_saving") return [user, scString(input.name)];
  if (method === "get_saving_names") return [user];
  return [];
}

export async function callContract(method, account, input = {}) {
  if (!hasSorobanConfig()) throw new Error("Contract ID is not configured yet.");
  const server = new SorobanRpc.Server(config.rpcUrl);
  const contract = new Contract(config.contractId);
  const tx = new TransactionBuilder(await server.getAccount(account), {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(contract.call(method, ...methodArgs(method, account, input)))
    .setTimeout(30)
    .build();

  const prepared = await server.prepareTransaction(tx);
  const signed = await signTransaction(prepared.toXDR(), {
    networkPassphrase: config.networkPassphrase,
    address: account,
  });
  const xdr = signed?.signedTxXdr || signed;
  const signedTx = TransactionBuilder.fromXDR(xdr, config.networkPassphrase);
  const submitted = await server.sendTransaction(signedTx);

  if (submitted.status === "ERROR") {
    throw new Error(submitted.errorResultXdr || "Soroban transaction failed.");
  }

  for (let i = 0; i < 36; i += 1) {
    const result = await server.getTransaction(submitted.hash);
    if (result.status === "SUCCESS") return { hash: submitted.hash, result };
    if (result.status === "FAILED") throw new Error("Soroban transaction failed onchain.");
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }

  return { hash: submitted.hash };
}

export async function readContract(method, account, input = {}) {
  if (!hasSorobanConfig()) return null;
  const server = new SorobanRpc.Server(config.rpcUrl);
  const contract = new Contract(config.contractId);
  const tx = new TransactionBuilder(await server.getAccount(account), {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(contract.call(method, ...methodArgs(method, account, input)))
    .setTimeout(30)
    .build();
  const simulated = await server.simulateTransaction(tx);
  const retval = simulated?.result?.retval;
  return retval ? scValToNative(retval) : null;
}
