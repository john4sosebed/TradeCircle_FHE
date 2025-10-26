# TradeCircle: A Privacy-Preserving Social Trading Platform

TradeCircle is a groundbreaking social trading platform that enables users to follow top traders while ensuring the utmost privacy for both traders and followers. At the heart of this platform is **Zama's Fully Homomorphic Encryption (FHE) technology**, which allows encrypted trading operations without exposing sensitive strategies or data.

## The Challenge of Transparency vs. Privacy

In traditional trading environments, transparency often comes at the cost of privacy. While followers want to replicate the success of top traders, they risk exposing the traders' specific positions and historical data. This dynamic can discourage skilled traders from sharing their strategies, hampering the growth of a collaborative trading community. TradeCircle addresses this critical pain point by allowing users to share and follow trading signals without revealing the underlying strategies.

## How FHE Empowers Privacy in Trading

By leveraging **Zama's open-source libraries**, such as **Concrete** and the **zama-fhe SDK**, TradeCircle ensures that all trading operations are conducted in an encrypted environment. This means that while followers can receive trading signals to mimic trades, the actual positions and strategies of the traders remain secure and invisible. This implementation creates a trustworthy ecosystem where both traders and followers can engage without fear of data exposure.

## Key Features

- **Encrypted Trading Operations**: All trading activities are executed using FHE, safeguarding the strategies of top traders.
- **Blind Copy Trading**: Followers can mimic encrypted trading signals without accessing actual strategies.
- **Trader Profiles**: Each trader has a personalized profile showcasing performance metrics while keeping strategies confidential.
- **Leaderboard**: A ranking system that highlights top-performing traders based on encrypted metrics.
- **User Dashboard**: An intuitive interface for followers to monitor their trades and copied signals.

## Technology Stack

The main technologies used to develop TradeCircle include:

- **Node.js** for server-side development
- **Hardhat** for Ethereum smart contract development
- **Zama FHE SDK** for confidential computing on blockchain
- **Solidity** for smart contract programming
- **React** for frontend development

## Project Directory Structure

Here’s how the TradeCircle project is organized:

```
TradeCircle_FHE/
│
├── contracts/
│   └── TradeCircle.sol
│
├── src/
│   ├── components/
│   ├── pages/
│   └── utils/
│
├── tests/
│   └── TradeCircle.test.js
│
├── package.json
└── hardhat.config.js
```

## Installation Guide

To get started with TradeCircle, please follow these instructions after downloading the project:

1. Ensure you have **Node.js** installed on your system.
2. Navigate to the project directory.
3. Run the following command to install the necessary dependencies:

   ```bash
   npm install
   ```

This command will install all required libraries, including the Zama FHE SDK, which is essential for the confidential features provided by TradeCircle.

## Build & Run Guide

Once you have completed the installation, you can compile and run the project with the following commands:

1. **Compile the smart contracts**:

   ```bash
   npx hardhat compile
   ```

2. **Run tests to ensure everything is functioning correctly**:

   ```bash
   npx hardhat test
   ```

3. **Deploy the smart contract to a local network**:

   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```

4. **Start the frontend application**:

   ```bash
   npm start
   ```

These commands will help you set up the local development environment and get TradeCircle up and running.

## Acknowledgements

### Powered by Zama

We extend our heartfelt gratitude to the Zama team for their pioneering work in **Fully Homomorphic Encryption**. Their open-source tools made it possible to create TradeCircle, a platform that champions privacy and security in social trading. With Zama’s advancements, we can confidently offer a product that prioritizes user confidentiality while fostering a collaborative trading environment.

---

Join us in revolutionizing social trading with unparalleled privacy and security!
