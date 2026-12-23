# Under the hood

How do you price dozens of unlikely events without locking up a lot of money? This page shows how Riskline's market does it: what each token pays, and how the prices become the risk numbers you see on the Board. If Riskline is new to you, start with the [Beginner guide](/guide/beginner).

The design builds on:

- [Vitalik Buterin's research on prediction markets for many improbable events](https://ethresear.ch/t/prediction-market-design-for-betting-on-many-highly-improbable-events/8280)
- The default-risk market design proposal by Seer One, Credora and DAMM, "Prediction Markets for Default Risk on Crypto Assets"

---

## Why not one market per asset?

You could ask a separate yes/no question for each asset: "Will USDC default?", "Will stETH default?" and so on. Most of these assets will probably be fine, so NO is expensive everywhere:

| Market | NO price |
|---|---|
| USDC survives | 99.9% |
| stETH survives | 99.7% |
| USDF survives | 97.5% |

Say you believe all three survive. You have to buy all three NO tokens, which takes about $2.97, and the most you can earn is about 3 cents. With every asset you add, you lock up almost another dollar.

Vitalik's proposal replaces all those NO tokens with one token for the whole list: **No To All**.

---

## What each token means

With USDC, stETH and USDF in one market, the outcomes are:

| Outcome | Meaning |
|---|---|
| No To All | None of the listed assets defaults |
| USDC | USDC defaults |
| stETH | stETH defaults |
| USDF | USDF defaults |

On Riskline the market also has an **Invalid** outcome, used only if the question can't be answered; Riskline never trades it.

And this is who gets paid:

| What happens | Who wins |
|---|---|
| None defaults | No To All |
| Only USDC defaults | USDC |
| Only stETH defaults | stETH |
| Only USDF defaults | USDF |
| USDC and USDF default | USDC and USDF share the payout |
| All three default | All three share the payout |

---

## When several assets default

In a normal yes/no market, YES pays $1 if the event happens. Here it is different: the assets that default share one payout. If stETH and USDF both default in the same period, each token pays half:

| Outcome | Payout |
|---|---|
| stETH | $0.50 |
| USDF | $0.50 |

So you can be right about an asset and still get less than the full $1.

Why not pay both in full? Because the market would have to hold far more money for every token it sells. Defaults are rare, and several in the same period are rarer still, so most of the time this market behaves much like separate markets and needs far less money.

---

## The formula

Let x1, x2, …, xn be the probabilities that assets 1, 2, …, n default during the market period.

The No To All token stands for:

`(1 − x1)(1 − x2)…(1 − xn)`

For three assets:

`(1 − x1)(1 − x2)(1 − x3)`

The asset tokens together stand for the rest, the chance that at least one asset defaults:

`1 − (1 − x1)(1 − x2)…(1 − xn)`

An asset's token pays in full if that asset is the only one that defaults, and a share if others default too.

---

## An example with prices

Suppose the market starts with these estimates:

| Asset | Estimated chance of default |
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

Added up:

`0.0001 + 0.0013 + 0.0248 = 0.0262`

So the No To All price is about:

`(1 − 0.0001)(1 − 0.0013)(1 − 0.0248) ≈ 1 − 0.0262 = 0.9738`

The market gives about a 97.38% chance that nothing defaults, and about a 2.62% chance that at least one asset does.

Adding the asset prices like this is a shortcut. It assumes that several defaults at once are unlikely.

---

## How Riskline turns prices into risk numbers

Each Riskline market covers one quarter, so its token prices reflect the chance of default during that quarter. Token prices are not probabilities on their own: an asset's price also reflects the chance that its payout is shared with other defaulting assets.

Riskline therefore solves all the prices together, the asset tokens and No To All, for each asset's quarterly chance of default. It then converts that to a yearly figure, assuming the same risk each quarter:

`yearly = 1 − (1 − quarterly)⁴`

The yearly figure is what the Board, the asset pages and the Predict sliders show. The quarterly figure sits next to it.

---

## Where the first prices come from

If every outcome started at the same price, the first traders would correct the prices at once, and the people who provided liquidity would pay for it with heavy impermanent loss. So the market starts from reference estimates of each asset's chance of default.

The provider of those estimates does not control the market after launch. From then on, only trades move the prices.

---

## How trades move the prices

Riskline's market trades in automated market maker (AMM) pools on Seer. An AMM sets the price from what people buy and sell, and from how much liquidity is in the pool.

If many people buy the USDF token, its price rises and the No To All price falls. With little liquidity, even a small trade can move a price a lot. And a price changes only when someone trades, so without new trades it can miss the latest news.

---

## Who decides, and what if people disagree?

When the market ends, the question is whether any default condition occurred. The answer is posted on Reality.eth, and the evidence may include:

- Predefined on-chain metrics
- Reserve data
- Whether redemptions worked
- Governance events

If the answer is disputed, Kleros arbitration can be triggered. Jurors review the evidence, and the final ruling decides the payouts.

The [Quarters page](/quarters) shows each market's timeline and its answer once posted.

---

## Is this a kind of insurance?

It looks like one. If you hold an asset's token, you get paid when that asset defaults, much like someone who bought insurance. If you hold No To All, you are on the other side, like an insurer for the whole list. The difference is that people who trade set the prices, not an insurance company.
