import { useEffect, useMemo, useState } from "react";
import freighterApi from "@stellar/freighter-api";
const { getAddress, getNetworkDetails, isConnected, requestAccess } = freighterApi;
import { config as cfg } from "./config.js";
import { callContract, hasSorobanConfig, readContract } from "./lib/soroban.js";
import { basisPointsToPercent, formatDate, formatTokenAmount, parseTokenAmount, shortAddress } from "./lib/format.js";

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function readableError(error) {
  if (String(error?.message || "").toLowerCase().includes("user")) return "Transaction was rejected in the wallet.";
  return error?.message || "Something went wrong.";
}

function accountFromResult(result) {
  return result?.address || result?.publicKey || result;
}

function storageKey(account) {
  return `stellarsave:v1:${cfg.contractId || "demo"}:${cfg.network}:${account}`;
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function statusFor(vault) {
  if (vault.withdrawn) return { label: "Withdrawn", kind: "neutral" };
  if (Number(vault.maturityTime) <= nowSeconds()) return { label: "Ready to withdraw", kind: "success" };
  return { label: "Penalty applies", kind: "warning" };
}

function App() {
  const [account, setAccount] = useState("");
  const [network, setNetwork] = useState("");
  const [user, setUser] = useState(null);
  const [vaults, setVaults] = useState([]);
  const [view, setView] = useState("home");
  const [modal, setModal] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [tx, setTx] = useState(null);

  const selectedVault = vaults.find((vault) => vault.id === selectedId) || null;
  const activeVaults = vaults.filter((vault) => !vault.withdrawn);
  const readyCount = activeVaults.filter((vault) => Number(vault.maturityTime) <= nowSeconds()).length;
  const totalSaved = useMemo(
    () => activeVaults.reduce((sum, vault) => sum + BigInt(vault.amount || 0), 0n),
    [activeVaults],
  );
  const demoMode = !hasSorobanConfig();
  const wrongNetwork = Boolean(account && network && !network.toLowerCase().includes(cfg.network.toLowerCase()));

  function saveVaults(nextVaults, nextAccount = account) {
    setVaults(nextVaults);
    if (nextAccount) localStorage.setItem(storageKey(nextAccount), JSON.stringify(nextVaults));
  }

  function loadVaults(nextAccount) {
    if (!nextAccount) return [];
    try {
      return JSON.parse(localStorage.getItem(storageKey(nextAccount)) || "[]");
    } catch {
      return [];
    }
  }

  async function connectWallet() {
    const connected = await isConnected();
    if (connected?.isConnected === false || connected === false) {
      throw new Error("Freighter wallet is not available. Install Freighter to continue.");
    }
    const access = await requestAccess();
    const address = accountFromResult(access) || accountFromResult(await getAddress());
    if (!address) throw new Error("Could not read your Stellar address from Freighter.");
    const details = await getNetworkDetails().catch(() => null);
    setAccount(address);
    setNetwork(details?.network || details?.networkPassphrase || cfg.network);
    setVaults(loadVaults(address));
    setView("dashboard");
  }

  async function refreshFromContract(seedVaults = vaults) {
    if (!account || demoMode) return;
    const remoteUser = await readContract("get_user", account).catch(() => null);
    if (remoteUser) {
      setUser({
        displayName: remoteUser.display_name || remoteUser.displayName || "StellarSave saver",
        joinedAt: Number(remoteUser.joined_at || remoteUser.joinedAt || 0),
        savingsCount: Number(remoteUser.savings_count || remoteUser.savingsCount || 0),
      });
    }

    const refreshed = [];
    for (const vault of seedVaults) {
      if (vault.withdrawn) {
        refreshed.push(vault);
        continue;
      }
      const remote = await readContract("get_saving", account, { name: vault.name }).catch(() => null);
      refreshed.push(remote ? normalizeSaving(remote, vault.id) : vault);
    }
    saveVaults(refreshed);
  }

  async function runAction(fn, successTitle, successMessage) {
    try {
      await fn();
      setTx({ title: successTitle, message: successMessage, type: "success" });
    } catch (error) {
      setTx({ title: "Action failed", message: readableError(error), type: "error" });
    }
  }

  async function submitContract(method, input, labels) {
    if (!account) throw new Error("Connect your Stellar wallet first.");
    if (wrongNetwork) throw new Error(`Switch Freighter to ${cfg.network} first.`);
    if (demoMode) {
      setTx({ title: labels.waiting, message: "Demo mode is active because no Soroban contract ID is configured." });
      await new Promise((resolve) => setTimeout(resolve, 500));
      return { hash: "demo" };
    }
    setTx({ title: labels.waiting, message: "Review and sign the Soroban transaction in Freighter." });
    const result = await callContract(method, account, input);
    setTx({ title: labels.submitted, message: `${shortAddress(result.hash)} is confirming on Stellar.` });
    return result;
  }

  useEffect(() => {
    async function restore() {
      try {
        const connected = await isConnected();
        if (connected?.isConnected === false || connected === false) return;
        const address = accountFromResult(await getAddress());
        if (!address) return;
        const details = await getNetworkDetails().catch(() => null);
        setAccount(address);
        setNetwork(details?.network || details?.networkPassphrase || cfg.network);
        setVaults(loadVaults(address));
      } catch {
        // Freighter is optional on first load.
      }
    }
    restore();
  }, []);

  useEffect(() => {
    if (account) refreshFromContract(vaults);
  }, [account]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") setModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function goHome() {
    setView("home");
    setSelectedId("");
    setModal(null);
  }

  return (
    <div className="min-h-screen">
      <Header
        account={account}
        demoMode={demoMode}
        network={network}
        wrongNetwork={wrongNetwork}
        view={view}
        onHome={goHome}
        onDashboard={() => setView("dashboard")}
        onCreate={() => setModal("create")}
        onConnect={() => runAction(connectWallet, "Wallet connected", "StellarSave is ready.")}
      />

      {view === "home" || !account ? (
        <Landing account={account} demoMode={demoMode} onConnect={() => runAction(connectWallet, "Wallet connected", "StellarSave is ready.")} onDashboard={() => setView("dashboard")} />
      ) : (
        <Dashboard
          account={account}
          user={user}
          vaults={activeVaults}
          totalSaved={totalSaved}
          readyCount={readyCount}
          selectedVault={selectedVault}
          demoMode={demoMode}
          onHome={goHome}
          onCreate={() => setModal("create")}
          onView={(id) => setSelectedId(id)}
          onAdd={(id) => { setSelectedId(id); setModal("add"); }}
          onWithdraw={(id) => { setSelectedId(id); setModal("withdraw"); }}
          onJoin={(event) => {
            event.preventDefault();
            const displayName = String(new FormData(event.currentTarget).get("displayName") || "StellarSave saver").trim();
            runAction(async () => {
              await submitContract("join", { displayName }, { waiting: "Joining StellarSave", submitted: "Join submitted" });
              setUser({ displayName, joinedAt: nowSeconds(), savingsCount: vaults.length });
            }, "Joined StellarSave", "You can now create savings vaults.");
          }}
        />
      )}

      {modal === "create" && (
        <CreateModal
          onClose={() => setModal(null)}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            runAction(async () => {
              const name = String(data.get("name") || "").trim();
              const amount = parseTokenAmount(data.get("amount"), cfg.token.decimals);
              const maturityTime = Math.floor(new Date(data.get("maturity")).getTime() / 1000);
              const penaltyBps = Math.round(Number(data.get("penalty")) * 100);
              const safeMode = data.get("safeMode") === "on";
              if (!name) throw new Error("Saving name is required.");
              if (amount <= 0n) throw new Error("Amount must be greater than zero.");
              if (!Number.isFinite(maturityTime) || maturityTime <= nowSeconds()) throw new Error("Maturity date must be in the future.");
              if (!Number.isInteger(penaltyBps) || penaltyBps < 0 || penaltyBps > 10_000) throw new Error("Penalty must be between 0 and 100%.");
              await submitContract("create_saving", { name, amount, maturityTime, penaltyBps, safeMode }, { waiting: "Creating saving", submitted: "Create submitted" });
              const nextVaults = [
                ...vaults.filter((vault) => vault.name.toLowerCase() !== name.toLowerCase()),
                { id: crypto.randomUUID(), name, amount: amount.toString(), maturityTime, penaltyBps, safeMode, startTime: nowSeconds(), withdrawn: false },
              ];
              saveVaults(nextVaults);
              await refreshFromContract(nextVaults);
              setModal(null);
            }, "Saving created", "Your Stellar savings vault is ready.");
          }}
        />
      )}

      {modal === "add" && selectedVault && (
        <AddFundsModal
          vault={selectedVault}
          onClose={() => setModal(null)}
          onSubmit={(event) => {
            event.preventDefault();
            runAction(async () => {
              const amount = parseTokenAmount(new FormData(event.currentTarget).get("amount"), cfg.token.decimals);
              if (amount <= 0n) throw new Error("Amount must be greater than zero.");
              await submitContract("increment_saving", { name: selectedVault.name, amount }, { waiting: "Adding funds", submitted: "Add funds submitted" });
              const nextVaults = vaults.map((vault) => vault.id === selectedVault.id ? { ...vault, amount: (BigInt(vault.amount) + amount).toString() } : vault);
              saveVaults(nextVaults);
              await refreshFromContract(nextVaults);
              setModal(null);
            }, "Funds added", `${formatTokenAmount(parseTokenAmount(new FormData(event.currentTarget).get("amount"), cfg.token.decimals), cfg.token.decimals, cfg.token.symbol)} added.`);
          }}
        />
      )}

      {modal === "withdraw" && selectedVault && (
        <WithdrawModal
          vault={selectedVault}
          onClose={() => setModal(null)}
          onSubmit={(event) => {
            event.preventDefault();
            runAction(async () => {
              await submitContract("withdraw_saving", { name: selectedVault.name }, { waiting: "Withdrawing", submitted: "Withdraw submitted" });
              saveVaults(vaults.map((vault) => vault.id === selectedVault.id ? { ...vault, withdrawn: true, amount: "0" } : vault));
              setSelectedId("");
              setModal(null);
            }, "Withdrawal complete", `${selectedVault.name} has been withdrawn.`);
          }}
        />
      )}

      {tx && <Toast tx={tx} onClose={() => setTx(null)} />}
    </div>
  );
}

function normalizeSaving(remote, fallbackId) {
  return {
    id: fallbackId || crypto.randomUUID(),
    name: remote.name || "Savings vault",
    safeMode: Boolean(remote.safe_mode ?? remote.safeMode),
    amount: String(remote.amount || 0),
    maturityTime: Number(remote.maturity_time || remote.maturityTime || 0),
    penaltyBps: Number(remote.penalty_bps || remote.penaltyBps || 0),
    startTime: Number(remote.start_time || remote.startTime || 0),
    withdrawn: Boolean(remote.withdrawn),
  };
}

function Header({ account, demoMode, network, wrongNetwork, view, onHome, onDashboard, onCreate, onConnect }) {
  return (
    <header className="mx-auto flex w-[min(1120px,calc(100%-32px))] items-center justify-between gap-4 py-5 max-sm:flex-col max-sm:items-start">
      <button onClick={onHome} className="flex min-w-0 items-center gap-3 rounded-xl bg-transparent p-1 text-left text-stellar-ink focus:outline-3 focus:outline-stellar-blue/25" aria-label="Go to StellarSave home">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-stellar-blue font-extrabold text-white">S</span>
        <span>
          <span className="block text-lg font-extrabold">StellarSave</span>
          <span className="block text-sm text-stellar-muted">Simple savings. Settled on Stellar.</span>
        </span>
      </button>
      <div className="flex flex-wrap items-center justify-end gap-2 max-sm:justify-start">
        {demoMode && <Badge kind="warning">Demo config</Badge>}
        {account && <span className="rounded-full border border-stellar-line bg-white px-3 py-2 text-sm"><span className={cx("mr-2 inline-block h-2 w-2 rounded-full", wrongNetwork ? "bg-stellar-warning" : "bg-stellar-success")} />{wrongNetwork ? "Wrong network" : network || cfg.network}</span>}
        {account && <span className="rounded-full border border-stellar-line bg-white px-3 py-2 text-sm">{shortAddress(account)}</span>}
        {account ? <Button onClick={view === "home" ? onDashboard : onCreate}>{view === "home" ? "Dashboard" : "Create Saving"}</Button> : <Button onClick={onConnect}>Connect Freighter</Button>}
      </div>
    </header>
  );
}

function Landing({ account, demoMode, onConnect, onDashboard }) {
  return (
    <main className="mx-auto grid w-[min(1120px,calc(100%-32px))] grid-cols-[minmax(0,1fr)_390px] items-center gap-11 py-12 max-lg:grid-cols-1 max-sm:py-6">
      <section>
        <p className="text-stellar-muted">Built with Stellar + Soroban smart contracts</p>
        <h1 className="m-0 max-w-3xl text-[clamp(2.35rem,7vw,5.25rem)] font-extrabold leading-none tracking-normal">Goal-based savings, settled on Stellar.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-stellar-muted">Create simple savings vaults, add funds over time, and withdraw through transparent maturity and penalty rules enforced by a Soroban contract.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={account ? onDashboard : onConnect}>{account ? "Open Dashboard" : "Connect Freighter"}</Button>
          <Button kind="secondary" onClick={onDashboard}>View Demo Flow</Button>
        </div>
        {demoMode && <p className="mt-4 text-sm text-stellar-muted">Add `VITE_STELLARSAVE_CONTRACT_ID` after deployment to use live Soroban transactions.</p>}
      </section>
      <aside className="rounded-lg border border-stellar-line bg-white p-6 shadow-[0_16px_42px_rgba(31,45,61,0.08)]">
        <Badge kind="success">Fast, low-cost, token-based saving</Badge>
        <p className="mt-5 text-stellar-muted">Total Saved</p>
        <p className="my-3 text-4xl font-extrabold">840.00 {cfg.token.symbol}</p>
        <div className="grid grid-cols-2 gap-3">
          <Metric label="Active Vaults" value="4" />
          <Metric label="Ready" value="1" />
        </div>
      </aside>
    </main>
  );
}

function Dashboard({ user, vaults, totalSaved, readyCount, selectedVault, demoMode, onHome, onCreate, onView, onAdd, onWithdraw, onJoin }) {
  return (
    <main className="mx-auto w-[min(1120px,calc(100%-32px))] pb-16 pt-4">
      <button onClick={onHome} className="mb-3 inline-flex min-h-10 items-center gap-2 bg-transparent font-bold text-stellar-blue">&larr; Home</button>
      {demoMode && <Notice title="Demo mode" text="The UI is fully usable locally. Deploy the Soroban contract and add its contract ID to switch buttons to live Stellar transactions." />}
      {!user && <JoinCard onJoin={onJoin} />}
      <div className="my-5 flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-start">
        <div><p className="text-stellar-muted">Dashboard</p><h2 className="m-0 text-2xl font-extrabold">Your Stellar savings</h2></div>
        <Button onClick={onCreate}>Create Saving</Button>
      </div>
      <section className="grid grid-cols-3 gap-3 max-lg:grid-cols-1">
        <Summary label="Total Saved" value={formatTokenAmount(totalSaved, cfg.token.decimals, cfg.token.symbol)} />
        <Summary label="Active Vaults" value={vaults.length} />
        <Summary label="Matured / Ready" value={readyCount} />
      </section>
      <h2 className="mb-4 mt-7 text-2xl font-extrabold">Vaults</h2>
      {vaults.length ? <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">{vaults.map((vault) => <VaultCard key={vault.id} vault={vault} onView={onView} onAdd={onAdd} />)}</div> : <EmptyState onCreate={onCreate} />}
      {selectedVault && <Details vault={selectedVault} onBack={() => onView("")} onAdd={onAdd} onWithdraw={onWithdraw} />}
    </main>
  );
}

function JoinCard({ onJoin }) {
  return (
    <section className="mb-5 rounded-lg border border-stellar-line bg-white p-7 shadow-[0_10px_28px_rgba(31,45,61,0.05)]">
      <h2 className="mb-2 text-2xl font-extrabold">Join StellarSave</h2>
      <p className="mb-5 text-stellar-muted">Join once to start creating token-based savings vaults on Stellar.</p>
      <form onSubmit={onJoin} className="grid gap-4">
        <label className="grid gap-2 text-sm font-semibold text-stellar-muted">Display name<input name="displayName" required placeholder="Ada" className="field" /></label>
        <Button type="submit">Join StellarSave</Button>
      </form>
    </section>
  );
}

function VaultCard({ vault, onView, onAdd }) {
  const status = statusFor(vault);
  return (
    <article className="rounded-lg border border-stellar-line bg-white p-5 shadow-[0_10px_28px_rgba(31,45,61,0.05)]">
      <div className="flex items-start justify-between gap-3"><h3 className="m-0 text-xl font-extrabold">{vault.name}</h3><Badge kind={status.kind}>{status.label}</Badge></div>
      <p className="mb-2 mt-5 text-3xl font-extrabold">{formatTokenAmount(vault.amount, cfg.token.decimals, cfg.token.symbol)}</p>
      <Line label="Matures" value={formatDate(vault.maturityTime)} />
      <Line label="Penalty" value={basisPointsToPercent(vault.penaltyBps)} />
      <Line label="Safe mode" value={vault.safeMode ? "On" : "Off"} />
      <div className="mt-5 flex flex-wrap gap-2"><Button kind="secondary" onClick={() => onView(vault.id)}>View</Button><Button kind="secondary" onClick={() => onAdd(vault.id)}>Add Funds</Button></div>
    </article>
  );
}

function Details({ vault, onBack, onAdd, onWithdraw }) {
  const status = statusFor(vault);
  return (
    <section className="mt-7 rounded-lg border border-stellar-line bg-white p-6 shadow-[0_10px_28px_rgba(31,45,61,0.05)]">
      <button onClick={onBack} className="mb-4 inline-flex min-h-10 items-center gap-2 bg-transparent font-bold text-stellar-blue">&larr; Back to vaults</button>
      <div className="flex items-start justify-between gap-4 max-sm:flex-col"><div><p className="text-stellar-muted">Saving details</p><h2 className="m-0 text-3xl font-extrabold">{vault.name}</h2></div><Badge kind={status.kind}>{status.label}</Badge></div>
      <div className="mt-6 grid grid-cols-2 gap-3 max-lg:grid-cols-1">
        <Summary label="Amount Saved" value={formatTokenAmount(vault.amount, cfg.token.decimals, cfg.token.symbol)} />
        <Summary label="Maturity Date" value={formatDate(vault.maturityTime)} />
        <Summary label="Start Date" value={formatDate(vault.startTime)} />
        <Summary label="Penalty" value={basisPointsToPercent(vault.penaltyBps)} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3"><Button kind="secondary" onClick={() => onAdd(vault.id)}>Add Funds</Button><Button onClick={() => onWithdraw(vault.id)}>{Number(vault.maturityTime) <= nowSeconds() ? "Withdraw" : "Withdraw Early"}</Button></div>
    </section>
  );
}

function CreateModal(props) {
  return <Modal title="Create saving" onClose={props.onClose}><form onSubmit={props.onSubmit} className="grid gap-4"><Field label="Saving name" name="name" placeholder="Emergency fund" required /><Field label={`Amount (${cfg.token.symbol})`} name="amount" type="number" step="0.0000001" min="0" required /><Field label="Maturity date and time" name="maturity" type="datetime-local" required /><Field label="Early withdrawal penalty (%)" name="penalty" type="number" min="0" max="100" defaultValue="5" required /><label className="flex items-center justify-between gap-3 rounded-lg border border-stellar-line p-3 text-sm font-semibold text-stellar-muted">Safe mode<input name="safeMode" type="checkbox" className="h-5 w-5" defaultChecked /></label><Button type="submit">Create Saving</Button></form></Modal>;
}

function AddFundsModal({ vault, onClose, onSubmit }) {
  return <Modal title="Add funds" onClose={onClose}><p className="mt-0 text-stellar-muted">Adding funds to <strong>{vault.name}</strong>.</p><form onSubmit={onSubmit} className="grid gap-4"><Field label={`Amount (${cfg.token.symbol})`} name="amount" type="number" step="0.0000001" min="0" required /><Button type="submit">Add Funds</Button></form></Modal>;
}

function WithdrawModal({ vault, onClose, onSubmit }) {
  const early = Number(vault.maturityTime) > nowSeconds();
  return <Modal title={early ? "Withdraw early" : "Withdraw"} onClose={onClose}>{early && <Notice title="Penalty applies" text={`This saving has not reached maturity. Withdrawing now may apply a ${basisPointsToPercent(vault.penaltyBps)} penalty.`} />}<form onSubmit={onSubmit} className="grid gap-4"><Line label="Saving" value={vault.name} /><Line label="Amount" value={formatTokenAmount(vault.amount, cfg.token.decimals, cfg.token.symbol)} /><Button type="submit">{early ? "Withdraw Early" : "Withdraw"}</Button></form></Modal>;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-950/35 p-4" role="dialog" aria-modal="true">
      <section className="w-[min(520px,100%)] rounded-lg bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-4"><h2 className="m-0 text-2xl font-extrabold">{title}</h2><button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-xl font-bold text-stellar-muted" aria-label="Close modal">x</button></div>
        {children}
      </section>
    </div>
  );
}

function Button({ kind = "primary", className = "", ...props }) {
  return <button className={cx("min-h-11 rounded-lg px-4 font-bold transition", kind === "secondary" ? "border border-stellar-line bg-white text-stellar-ink hover:border-stellar-blue" : "bg-stellar-blue text-white hover:bg-stellar-blue-dark", className)} {...props} />;
}

function Badge({ kind = "neutral", children }) {
  const styles = { success: "bg-emerald-50 text-stellar-success", warning: "bg-amber-50 text-stellar-warning", neutral: "bg-slate-100 text-stellar-muted" };
  return <span className={cx("inline-flex rounded-full px-3 py-1 text-sm font-bold", styles[kind] || styles.neutral)}>{children}</span>;
}

function Field({ label, ...props }) {
  return <label className="grid gap-2 text-sm font-semibold text-stellar-muted">{label}<input className="field" {...props} /></label>;
}

function Summary({ label, value }) {
  return <div className="rounded-lg border border-stellar-line bg-white p-5"><p className="m-0 text-sm text-stellar-muted">{label}</p><p className="mb-0 mt-2 text-2xl font-extrabold break-words">{value}</p></div>;
}

function Metric({ label, value }) {
  return <div className="rounded-lg border border-stellar-line p-4"><p className="m-0 text-sm text-stellar-muted">{label}</p><p className="mb-0 mt-1 text-2xl font-extrabold">{value}</p></div>;
}

function Line({ label, value }) {
  return <div className="flex items-center justify-between gap-4 border-b border-stellar-line py-2 text-sm last:border-0"><span className="text-stellar-muted">{label}</span><strong className="text-right">{value}</strong></div>;
}

function Notice({ title, text }) {
  return <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4"><strong className="block text-stellar-warning">{title}</strong><p className="mb-0 mt-1 text-sm text-stellar-muted">{text}</p></div>;
}

function EmptyState({ onCreate }) {
  return <section className="rounded-lg border border-dashed border-stellar-line bg-white p-8 text-center"><h3 className="m-0 text-2xl font-extrabold">No savings yet</h3><p className="mx-auto mb-5 mt-2 max-w-md text-stellar-muted">Create your first savings vault and start building onchain discipline on Stellar.</p><Button onClick={onCreate}>Create Saving</Button></section>;
}

function Toast({ tx, onClose }) {
  return <div className="fixed bottom-5 right-5 z-50 w-[min(360px,calc(100%-32px))] rounded-lg border border-stellar-line bg-white p-4 shadow-2xl"><div className="flex items-start justify-between gap-3"><div><strong className={tx.type === "error" ? "text-stellar-danger" : tx.type === "success" ? "text-stellar-success" : "text-stellar-ink"}>{tx.title}</strong><p className="mb-0 mt-1 text-sm text-stellar-muted">{tx.message}</p></div><button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-stellar-muted" aria-label="Close notification">x</button></div></div>;
}

export default App;
