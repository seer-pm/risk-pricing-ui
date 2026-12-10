# Under the hood

This guide explains the mechanics behind Riskline's default-risk market. It is for readers who already know the basic interface (see the [Beginner guide](/guide/beginner)) and want to understand how pricing, payouts and the market structure work inside.

The system combines ideas from:

- [Vitalik Buterin's research on prediction markets for many improbable events](https://ethresear.ch/t/prediction-market-design-for-betting-on-many-highly-improbable-events/8280)
- The default-risk market design proposal by Seer One, Credora and DAMM, "Prediction Markets for Default Risk on Crypto Assets"
- Standard prediction market infrastructure and AMM-based trading

The core challenge is:

> How do you efficiently trade many low-probability default risks at the same time without needing huge amounts of collateral?

Classic prediction markets handle a single event well. But when you track many unlikely failures at once, the usual market structures become inefficient. Vitalik's design solves this with one shared "No To All" position across many assets.

---

## The core problem with classic prediction markets

Imagine separate yes/no markets for:

- "Will USDC default?"
- "Will stETH default?"
- "Will USDF default?"
- "Will cbBTC default?"

Most of these assets are expected to survive. That means:

- YES positions are cheap
- NO positions are expensive

To back the view that none of these assets will fail, a trader would have to lock capital into many separate NO positions.

Example:

| Market | NO price |
|---|---|
| USDC survives | 99.9% |
| stETH survives | 99.7% |
| USDF survives | 97.5% |

To back all three, a trader must buy all three NO outcomes separately. That is a capital-efficiency problem.

Vitalik's proposal addresses it with one shared No To All position.

---

## The shared outcome structure

Instead of independent yes/no markets, the system creates one combined set of outcomes.

Example basket:

- USDC
- stETH
- USDF

The market's outcomes become:

| Outcome | Meaning |
|---|---|
| No To All | None of the listed assets defaults |
| USDC | USDC defaults |
| stETH | stETH defaults |
| USDF | USDF defaults |

On Riskline the market also has an **Invalid** outcome, used only if the question can't be answered; Riskline never trades it.

The key innovation:

- One No To All token stands for confidence in the whole basket
- Traders no longer need a separate NO position for every asset

This cuts the capital needed dramatically.

---

## How the outcome space works inside

Underneath, the market covers every possible combination of defaults.

For three assets:

| Scenario | Result |
|---|---|
| None defaults | No To All wins |
| Only USDC defaults | USDC wins |
| Only stETH defaults | stETH wins |
| Only USDF defaults | USDF wins |
| USDC and USDF default | Payout shared |
| All three default | Payout shared |

The system splits the whole probability space across the tokens. This ensures:

- Total payouts always add up correctly
- No value is created or destroyed
- Traders can express views efficiently

---

## Why asset tokens behave differently from yes/no markets

In a normal yes/no prediction market:

- YES pays $1 if the event happens
- NO pays $1 if it does not

In this design, an asset's token means "this asset defaulted as part of the basket". That creates an important edge case.

### Several defaults at once

Suppose stETH and USDF both default in the same period. The payout is shared:

| Outcome | Payout |
|---|---|
| stETH | $0.50 |
| USDF | $0.50 |

instead of:

- stETH paying the full $1
- USDF paying the full $1

This is one of the trade-offs that makes the design capital efficient. Without shared risk, the system would need far more collateral.

---

## The mathematical intuition

Let x1, x2, …, xn be the probabilities that assets 1, 2, …, n default during the market period.

The No To All token stands for:

`(1 − x1)(1 − x2)…(1 − xn)`

For three assets:

`(1 − x1)(1 − x2)(1 − x3)`

The asset tokens together stand for the complement, the chance that at least one asset defaults:

`1 − (1 − x1)(1 − x2)…(1 − xn)`

Each asset token gets:

- Full exposure to its own default
- A smaller share when several defaults happen at once

This keeps the total payout balanced.

---

## Example pricing

Suppose the market starts with:

| Asset | Estimated PD |
|---|---|
| USDC | 0.01% |
| stETH | 0.13% |
| USDF | 2.48% |

The asset token prices are then approximately:

| Outcome | Starting price |
|---|---|
| USDC | 0.0001 |
| stETH | 0.0013 |
| USDF | 0.0248 |

Total risk on the asset side:

`0.0001 + 0.0013 + 0.0248 = 0.0262`

So the No To All price is about:

`(1 − 0.0001)(1 − 0.0013)(1 − 0.0248) ≈ 1 − 0.0262 = 0.9738`

Meaning:

- The market estimates about a 97.38% chance that no default occurs
- About a 2.62% combined chance that at least one default occurs

The shortcut of adding the asset prices assumes several defaults at once are unlikely.

---

## How Riskline turns prices into risk numbers

Each Riskline market covers one quarter, so its token prices reflect the chance of default during that quarter. Token prices are not probabilities on their own: an asset's price also reflects the chance that its payout is shared with other defaulting assets.

Riskline therefore solves all the prices together, the asset tokens and No To All, for each asset's quarterly chance of default. It then converts that to a yearly figure, assuming the same risk each quarter:

`yearly = 1 − (1 − quarterly)⁴`

The yearly figure is what the Board, the asset pages and the Predict sliders show. The quarterly figure sits next to it.

---

## Why starting estimates matter

At launch, the market needs a starting distribution. If every outcome started at the same weight:

- Liquidity providers would suffer severe impermanent loss
- Markets would rebalance aggressively straight away
- Early pricing would be chaotic

Instead, reference PD estimates set the starting weights. These help:

- Make the launch efficient
- Reduce risk for liquidity providers
- Give more realistic starting prices

However, the reference provider does not control the market after launch. Once trading begins:

- Traders move the prices
- Liquidity sets how deep the market is
- Probabilities become fully market-driven

---

## The role of the AMM

Riskline's market trades in automated market maker (AMM) pools on Seer. The AMM keeps updating prices based on:

- Buying pressure
- Selling pressure
- How much liquidity there is

If many traders suddenly buy the USDF token:

- The USDF price rises
- The No To All price falls

This reflects growing concern about USDF. The market works as a live consensus engine.

---

## Why this market design is useful

The design solves several big problems in DeFi risk assessment.

### 1. Continuous risk pricing

Traditional risk reports update slowly. Prediction markets update instantly. If traders spot:

- Reserve weakness
- Governance instability
- Bridge exploits
- Liquidity stress

prices can adjust immediately.

### 2. Market-based credit signals

Instead of relying only on central risk committees, the market gathers many viewpoints. Participants may include:

- Traders
- Protocol researchers
- Liquidity providers
- Institutional analysts
- Governance participants

The result is a crowd-priced estimate of default probability.

### 3. Capital efficiency

The shared No To All outcome allows:

- One position against many default events
- Lower collateral requirements
- Liquidity concentrated in one market

This is the key innovation of Vitalik's structure.

---

## Resolution and arbitration

When the market ends, the question is whether any default condition occurred. The answer is posted on Reality.eth, and the evidence may include:

- Predefined on-chain metrics
- Reserve data
- Whether redemptions worked
- Governance events

If the answer is disputed:

- Kleros arbitration can be triggered
- Jurors review the evidence
- The final ruling decides the payouts

This gives the market a decentralized dispute-resolution layer. The [Quarters page](/quarters) shows each market's timeline and its answer once posted.

---

## Why the design accepts shared payouts

A common question: why not let every defaulting asset's token pay in full at the same time?

Because that would need far more collateral. The system deliberately trades:

- Perfect isolation of each risk

for:

- Much greater capital efficiency

The assumptions are:

- Most defaults are rare
- Several catastrophic failures at once are rarer still

Under those assumptions, the market behaves much like independent markets most of the time while using far less capital.

---

## Relation to insurance markets

Conceptually, the market resembles decentralized insurance pricing:

- Buyers of an asset's token resemble insurance buyers
- No To All holders resemble insurers underwriting the basket

Several Ethereum researchers have noted that the system behaves like pooled insurance and risk tranching. The difference is that prices are fully market-driven instead of negotiated by central underwriters.

---

## Final mental model

At a high level:

- An asset's token stands for concern about that asset
- No To All stands for confidence in the basket as a whole
- Prices reflect crowd-estimated probabilities
- Shared payouts make the system capital efficient
- AMMs keep updating risk prices in real time

The market works as a live, decentralized credit-risk dashboard for crypto collateral.
