# Beginner guide

Riskline is a prediction market where you estimate how likely crypto collateral assets are to suffer a "default event" within a set period.

Instead of predicting prices, you are predicting risk.

The market gathers the views of traders, researchers, DeFi users and risk analysts into one live signal: how likely each asset is to fail under rules fixed in advance.

Riskline is built for:

- DeFi users checking the quality of their collateral
- Risk curators and DAOs
- Liquidity providers
- Traders with a view on how safe an asset is
- Researchers interested in market-based credit signals

It runs on Seer's prediction market infrastructure on Gnosis. Answers come from Reality.eth, and Kleros arbitrates any dispute. Asset ratings shown next to the market come from Credora.

---

## What does "default" mean?

Each market defines what counts as a default before trading begins. For the current market, a default is:

- **Redemption failure**: the asset cannot be redeemed at its expected value for 2 weeks
- **Reserve insolvency**: reserves fall 1% below issuance value for 7 days or more
- **Other structural failures** relevant to how the token works (wrapped assets, liquid staking tokens, fiat-backed stablecoins)

Only defaults during the market's quarter count; defaults caused by earlier events do not. The exact wording is under **What counts as default** on the [Quarters page](/quarters#default) and on every asset page.

What matters most differs by asset:

- A fiat-backed stablecoin: whether its reserves stay solvent
- A liquid staking token: whether redemptions keep working
- A wrapped asset: custody or bridge security

You don't need to research every technical detail to take part, but knowing an asset's risks helps you make better predictions.

---

## How the market is built

### One shared market for many assets

Instead of a separate market for every asset, Riskline combines all of them into one capital-efficient market on Seer.

Its outcomes are:

- One outcome per asset, named by its symbol (for example USDC, stETH, cbBTC): "this asset defaults"
- **No To All**: none of the listed assets defaults
- **Invalid**: only used if the question cannot be answered; Riskline never trades it

This structure makes it cheap to back the view that none of the assets will fail.

### The No To All outcome

No To All stands for the belief that none of the listed assets defaults during the market period.

If the market ends with no default:

- No To All wins
- Every asset outcome loses

Because most assets are expected to survive, No To All is usually the largest and most expensive outcome. Think of it as the market's confidence that the whole basket stays healthy.

### The asset outcomes

Each asset's outcome token stands for the chance that this asset defaults during the market period. The more the market believes in a default, the higher that token's price.

### How prices become risk numbers

Token prices are not probabilities. Riskline solves the prices of all the tokens together into each asset's chance of default during the quarter, then shows it per year (the "Per year" figure, with the quarterly one next to it).

Each yearly figure falls in a zone:

| Zone | Yearly chance of default |
|---|---|
| Low | 0–2% |
| Moderate | 2–5% |
| High | 5–10% |
| Critical | 10% or more |

The Board also shows the chance that **at least one** listed asset defaults within a year.

These numbers move as people trade. When news breaks, such as reserve concerns, governance trouble, a hack or market stress, they can move quickly.

---

## How you make predictions

On Riskline you don't pick tokens yourself. You set your own estimate of each asset's yearly chance of default, and Riskline works out the trades that move each market price toward your estimate, as far as the amount you put in allows:

- Where your estimate is **higher** than the market's, it buys that asset's outcome token.
- Where it is **lower**, it turns sDAI into a full set of outcome tokens and sells that asset's token, so you keep the others, including No To All.

### Example 1: you think an asset is safer than the market believes

Suppose:

- The market puts USDF at about 16% a year
- You believe USDF is much safer

Set USDF lower, for example to 5%. Riskline sells USDF's token and you hold the rest. If USDF survives the market period, its token expires worthless and the outcomes you kept, such as No To All, are the ones that can pay.

### Example 2: you think an asset is riskier than the market believes

Suppose:

- The market puts stETH at 0.08% a year
- You believe the market underestimates the risk

Set stETH higher, and Riskline buys stETH's token. If stETH then has a qualifying default:

- The stETH outcome pays out
- Your position may profit a lot

---

## Why one market for many assets

Classic prediction markets become inefficient when they track many unlikely events one by one.

This design solves that. Instead of locking up capital for a separate "no default" bet on each asset, the shared No To All outcome lets you back the whole basket with one position.

This structure:

- Uses capital more efficiently
- Makes liquidity easier to manage
- Prices many low-probability risks at the same time

The design is inspired by [Vitalik Buterin's research on prediction markets for improbable events](https://ethresear.ch/t/prediction-market-design-for-betting-on-many-highly-improbable-events/8280).

---

## Where the starting prices come from

When a market launches, its starting probabilities are seeded with reference Probability of Default (PD) estimates.

These help:

- Avoid badly distorted starting prices
- Reduce risk for early liquidity providers
- Make trading efficient from launch

These reference values only set up the market. After launch, traders set the prices through normal trading, and no central party controls them.

---

## What if several assets default?

More than one asset can default in the same period. In that case the payout is shared equally between the assets that defaulted: if two assets default, each of their tokens pays half.

For most beginners the key points are:

- An asset's outcome pays when that asset has a qualifying default
- No To All pays when the whole basket stays healthy

The [Under the hood](/guide/advanced) guide explains the details.

---

## Before you start

You will need:

- A Web3 wallet such as Rabby or MetaMask
- Funds on Gnosis Chain:
  - xDAI for gas fees
  - sDAI or xDAI to predict with

Gas on Gnosis is usually cheap, but always keep a little xDAI for it. The **Acquire xDAI** link in the **Help** menu (the ? button in the top bar) opens a swap from ETH to xDAI.

---

## Connecting your wallet

1. Click **Connect wallet** at the top right.
2. Choose your wallet and approve the connection.

Once connected, the button shows your address (click it to see your account or disconnect), you can predict, and the Predict page shows your Trade Wallet.

Your wallet can stay on another network while you read; a small dot beside your address shows that it is. What needs Gnosis, such as predicting or a deposit, shows **Switch to Gnosis** first.

---

## Finding your way around

The top bar has four pages:

- **Board**: every asset's default risk at a glance
- **Predict**: set your own estimates and send them
- **Quarters**: each quarterly market, its timeline and what counts as default
- **History**: how each asset's risk moved over time

On the right: a link to the Seer app, the network (Gnosis), your wallet, and buttons for the **Help** menu (this guide, the advanced guide, Acquire xDAI, Email notifications and the help links) and the light or dark theme. On a phone, the Help items sit in the **Menu**.

### The Board

![The Board: each asset's yearly chance of default, by Credora rating](/guide/board-overview.png)

At the top, the quarter switch shows which market you are looking at and when its trading ends. Below it you can:

- Find an asset by name
- Filter by category (ETH, USD, BTC, Funds), by risk zone, or by Credora rating
- Switch the chart between **Dots** and **Bars**, grouped by rating or category

Further down: where the market and Credora disagree, the riskiest and safest assets, a table of all assets, and how the odds moved during the quarter. Click any asset to open its page.

### An asset's page

![An asset's page: market estimate, Credora rating, history and the Predict card](/guide/asset-page.png)

Each asset page shows:

- **Market estimate**: the yearly chance of default, its rank, the quarterly figure and the token price
- **Credora rating**: the rating and its sub-scores, with a link to Credora
- **Since the market opened**: how the estimate moved
- **What counts as default**
- A **Predict** card to set your estimate for this asset (on a phone, tap the **Predict** bar at the bottom)

---

## Making your first prediction

### Setting your estimates

![The Predict page: the No To All strip, an asset's slider and the Predict card](/guide/predict-estimates.png)

On the **Predict** page, assets are grouped into ETH based, USD based, BTC based and Funds based. Open a group (or click **Expand all**), then open an asset.

Drag the slider to the yearly chance of default you believe. The market's figure is marked under the track as **Market PD (Ann.)**. Once your estimate differs from the market's, a green check mark appears next to the asset and the group shows how many you edited.

The **No To All** strip at the top shows the chance that no listed asset defaults. It is tied to every asset: raise it and all risks fall, lower it and all risks rise.

You can also set an estimate from an asset's own page.

When you are ready, click **Predict selected** in the Predict card. Every estimate you moved goes in one transaction, which saves gas. **Reset predictions** puts everything back to the market's figures, and **Export predictions** saves your estimates as a CSV file.

### The Predict window

![The Predict window: your estimates, the amount you pay and the steps](/guide/predict-modal.png "=480")

The window lists each estimate you are sending and whether it is higher or lower than the market. Click **×** to drop one. The No To All line is worked out from your asset estimates.

Under **You pay**, enter your amount and pick **sDAI** or **xDAI**. Your balance is shown on the right, with **Max** to use all of it, and the slider sets a percentage of your balance. If you pay in xDAI, the sDAI equivalent is shown. The **Total** line shows where the funds come from.

If you have Credits, a checkbox **Use your Credits** shows how many are available, and **Use max credits** uses all of them.

### The steps

The window takes care of these steps for you:

1. **Create a Trade Wallet**: a smart-contract wallet for your predictions, created once. Later it shows as **Trade Wallet** with its address.
2. **Add Credits to wallet**: only when you use Credits from your own wallet.
3. **Add Collateral to wallet**: moves your sDAI into the Trade Wallet.
4. **Make Prediction**: the trades themselves.

Click **Predict**, then confirm each transaction in your wallet; the step shows "Confirm transaction 1 of 2" and so on. When it finishes you will see **Prediction Successful!**. If part of an estimate could not be traded, for example because a pool has no liquidity left in that direction, a **Worth knowing** note explains what happened, and any sDAI that wasn't needed stays in your Trade Wallet.

Tip: keep some xDAI for gas. Fees on Gnosis are tiny, but if you convert everything to sDAI you can't pay for transactions.

You can come back and change your estimates at any time while the market is open. After your first prediction you can update them even without adding money.

### Uploading estimates from a CSV

![Upload CSV predictions](/guide/csv-upload.png "=520")

To set many assets at once, click **Upload CSV predictions** on the Predict page. Each row is an asset and your yearly probability of default, for example `USDF,30%`.

Click **Download CSV template** for a file with every asset already filled in (your estimates, or the market's where you haven't set one), edit it, drop it on the upload box (or click the box to choose it), and click **Load predictions**. Then send them with **Predict selected** as usual.

**Download market data (CSV)** in the Predict card gives you the latest market figures.

---

## After your prediction

### Your position

Assets where you hold tokens show **Position: $…** in their header on the Predict page. Open the asset to see **Details of your position**:

- How many outcome tokens you hold
- What they are worth now, in dollars
- The price per token
- Your total

For example: "2.49 USDC ~$0.31 ($0.12 per USDC) | Total: $0.31".

### Your Trade Wallet

Once your wallet is connected, the Predict page shows your **Trade Wallet** with its address and **sDai Balance**. From there you can:

- **Deposit** sDAI or xDAI from your wallet
- **Withdraw** sDAI, xDAI, wxDAI or Credits back to your wallet
- Under **Advanced Options**, **Mint** or **Merge** outcome tokens

Open **Asset tokens** to see your balance of each outcome.

### When the market ends

The [Quarters page](/quarters) shows each market's timeline: when trading ends and when the answer is posted on Reality.eth. Nothing pays out until an answer is posted; if the answer is disputed, Kleros arbitrates.

Once the market has resolved, click **Redeem outcome tokens** in your Trade Wallet on the Predict page to collect your payout.

To hear when the market gets an answer or is resolved, open the **Help** menu (?) in the top bar, click **Email notifications** and subscribe.

---

## Going further

Riskline covers what you need to make straightforward predictions. For more:

- **LP or trade the tokens on Seer** opens the market on Seer, where you can provide liquidity or trade individual outcome tokens.
- **Full market page** opens the same market on Seer from an asset or quarter page.
- **Read these numbers from your code** points to Riskline's public data API.
- The **History** page compares how assets' risk moved over time.

---

## Getting help

![The Help menu](/guide/help-menu.png "=305")

Click the **Help** button (?) in the top bar to find:

- **Beginner User Guide**: this guide, and the **Advanced User Guide**
- **Acquire xDAI**: a swap from ETH to xDAI
- **Email notifications**
- **Get help** on Telegram
- **Report a bug** on GitHub
- **Give feedback** on Telegram
- **Crypto beginner's guide** on ethereum.org
- **FAQ**: the questions below

On a phone, the same items are in the **Menu**, under **Help**.

To understand the concepts in depth, read [Under the hood](/guide/advanced) and the [Seer docs](https://docs.seer.pm).

---

## Common questions

**Can I change my prediction?**
Yes. While the market is open, move the sliders again and click **Predict selected**. After your first prediction you can do this without adding money.

**When do I get paid?**
After the market ends and is resolved. Then click **Redeem outcome tokens** in your Trade Wallet on the Predict page.

**Who decides whether an asset defaulted?**
The answer is posted on Reality.eth, and anyone can challenge it by posting a bond. If it is disputed, Kleros arbitrates.

**Why do I need xDAI if I pay in sDAI?**
Every transaction on Gnosis pays a small gas fee in xDAI.
