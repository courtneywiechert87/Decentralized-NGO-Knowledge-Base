# 🌍 Decentralized NGO Knowledge Base

Welcome to a revolutionary Web3 platform that empowers Non-Governmental Organizations (NGOs) to collaboratively build and maintain decentralized knowledge bases for best practices! This project addresses the real-world problem of fragmented knowledge sharing among NGOs, where valuable insights on topics like disaster relief, environmental conservation, and community development are often siloed or outdated. By leveraging the Stacks blockchain and Clarity smart contracts, NGOs can submit, update, and access best practices in a transparent, immutable way, with token-based incentives to encourage high-quality contributions and timely updates.

The system uses a governance token (e.g., NGO-KB) to reward contributors, voters, and maintainers, fostering a self-sustaining ecosystem. Registered NGOs can propose entries or updates, community votes ensure quality, and rewards are distributed based on participation and impact.

## ✨ Features

📚 Submit and store best practices with metadata (category, description, evidence links)  
🔄 Propose and vote on updates to keep knowledge current  
💰 Token incentives for submissions, updates, and accurate voting  
🏛 DAO-style governance for platform rules and reward adjustments  
🔒 NGO registration and verification to ensure credible contributors  
📈 Reward staking for long-term commitment and bonus multipliers  
✅ Immutable audit trail for all changes and contributions  
🚫 Anti-spam measures via token burns or stakes  
🌐 Cross-NGO search and access without centralized control  

## 🛠 How It Works

This project is built with 8 Clarity smart contracts, each handling a specific aspect of the decentralized knowledge base. Contracts interact seamlessly to enable submission, governance, and incentives on the Stacks blockchain.

### Key Smart Contracts

1. **NGORegistry.clar**: Handles NGO registration and verification. NGOs submit proof (e.g., a hash of official docs) and get approved via governance votes.  
   - Functions: `register-ngo`, `verify-ngo`, `get-ngo-status`.  

2. **KnowledgeEntry.clar**: Manages the core knowledge base. Allows registered NGOs to submit new best practices with a unique hash, category, title, and description.  
   - Functions: `submit-entry`, `get-entry-details`, `hash-entry`.  

3. **UpdateProposal.clar**: Enables proposals for updating existing entries. Proposers stake tokens to submit changes, preventing frivolous updates.  
   - Functions: `create-proposal`, `get-proposal-info`, `withdraw-proposal`.  

4. **Voting.clar**: Facilitates token-weighted voting on proposals and NGO verifications. Uses quadratic voting to balance influence.  
   - Functions: `vote-on-proposal`, `tally-votes`, `end-vote`.  

5. **GovernanceToken.clar**: An STX-20-like fungible token for incentives and governance. Tokens are minted as rewards and used for staking/voting.  
   - Functions: `mint-tokens`, `transfer`, `get-balance`.  

6. **RewardDistribution.clar**: Distributes rewards based on contribution impact (e.g., votes received) and update frequency. Integrates with an oracle for off-chain metrics if needed.  
   - Functions: `claim-rewards`, `distribute-rewards`, `calculate-reward`.  

7. **Staking.clar**: Allows users to stake governance tokens for bonus rewards or increased voting power, encouraging long-term participation.  
   - Functions: `stake-tokens`, `unstake`, `get-stake-info`.  

8. **Governance.clar**: Oversees platform-wide decisions, like adjusting reward rates or adding new categories. Requires supermajority votes.  
   - Functions: `propose-gov-change`, `execute-gov-proposal`, `get-gov-params`.  

**For NGO Contributors**  
- Register your NGO via `NGORegistry` with a proof hash.  
- Submit a best practice using `KnowledgeEntry` (e.g., hash your document, add title like "Sustainable Water Management in Arid Regions").  
- Propose updates via `UpdateProposal` if new insights emerge—stake tokens to show commitment.  
- Vote on others' proposals using staked tokens in `Voting`. Earn rewards if your votes align with the majority.  

**For Users and Verifiers**  
- Query entries with `get-entry-details` for immutable access.  
- Stake tokens in `Staking` to boost your rewards from participation.  
- Claim incentives via `RewardDistribution` after successful contributions or votes.  

**Incentives Mechanism**  
- Submissions and approved updates mint new tokens as rewards.  
- Voters on winning sides get a share; losers may lose stakes to discourage bad faith.  
- Staking multipliers reward consistent updaters, ensuring the knowledge base evolves with real-world needs.  

Boom! NGOs now have a tamper-proof, incentivized hub for sharing best practices, solving silos and outdated info in global impact work. Deploy on Stacks for Bitcoin-level security!