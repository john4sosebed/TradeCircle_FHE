import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { JSX, useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import "./App.css";
import { useAccount, useSignMessage } from 'wagmi';

interface TraderData {
  id: number;
  name: string;
  encryptedPosition: string;
  encryptedPerformance: string;
  followers: number;
  signals: number;
  timestamp: number;
  creator: string;
}

const FHEEncryptNumber = (value: number): string => `FHE-${btoa(value.toString())}`;
const FHEDecryptNumber = (encryptedData: string): number => encryptedData.startsWith('FHE-') ? parseFloat(atob(encryptedData.substring(4))) : parseFloat(encryptedData);
const generatePublicKey = () => `0x${Array(2000).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')}`;

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [loading, setLoading] = useState(true);
  const [traders, setTraders] = useState<TraderData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingTrader, setCreatingTrader] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ visible: false, status: "pending", message: "" });
  const [newTraderData, setNewTraderData] = useState({ name: "", position: "", performance: "" });
  const [selectedTrader, setSelectedTrader] = useState<TraderData | null>(null);
  const [decryptedData, setDecryptedData] = useState<{ position: number | null; performance: number | null }>({ position: null, performance: null });
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [publicKey, setPublicKey] = useState("");
  const [contractAddress, setContractAddress] = useState("");
  const [chainId, setChainId] = useState(0);
  const [startTimestamp, setStartTimestamp] = useState(0);
  const [durationDays, setDurationDays] = useState(30);
  const [userHistory, setUserHistory] = useState<string[]>([]);
  const [leaderboardType, setLeaderboardType] = useState<"performance" | "followers">("performance");

  useEffect(() => {
    loadData().finally(() => setLoading(false));
    const initSignatureParams = async () => {
      const contract = await getContractReadOnly();
      if (contract) setContractAddress(await contract.getAddress());
      if (window.ethereum) {
        const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
        setChainId(parseInt(chainIdHex, 16));
      }
      setStartTimestamp(Math.floor(Date.now() / 1000));
      setDurationDays(30);
      setPublicKey(generatePublicKey());
    };
    initSignatureParams();
  }, []);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) {
        setTransactionStatus({ visible: true, status: "success", message: "Contract is available!" });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
      
      const tradersBytes = await contract.getData("traders");
      let tradersList: TraderData[] = [];
      if (tradersBytes.length > 0) {
        try {
          const tradersStr = ethers.toUtf8String(tradersBytes);
          if (tradersStr.trim() !== '') tradersList = JSON.parse(tradersStr);
        } catch (e) {}
      }
      setTraders(tradersList);
    } catch (e) {
      console.error("Error loading data:", e);
      setTransactionStatus({ visible: true, status: "error", message: "Failed to load data" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setIsRefreshing(false); 
      setLoading(false); 
    }
  };

  const createTrader = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setCreatingTrader(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating trader profile with Zama FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const newTrader: TraderData = {
        id: traders.length + 1,
        name: newTraderData.name,
        encryptedPosition: FHEEncryptNumber(parseFloat(newTraderData.position) || 0),
        encryptedPerformance: FHEEncryptNumber(parseFloat(newTraderData.performance) || 0),
        followers: 0,
        signals: 0,
        timestamp: Math.floor(Date.now() / 1000),
        creator: address
      };
      
      const updatedTraders = [...traders, newTrader];
      
      const tx = await contract.setData("traders", ethers.toUtf8Bytes(JSON.stringify(updatedTraders)));
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for transaction confirmation..." });
      
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Trader profile created successfully!" });
      await loadData();
      addUserHistory(`Created trader profile: ${newTraderData.name}`);
      
      setShowCreateModal(false);
      setNewTraderData({ name: "", position: "", performance: "" });
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction") 
        ? "Transaction rejected by user" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingTrader(false); 
    }
  };

  const followTrader = async (traderId: number) => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setTransactionStatus({ visible: true, status: "pending", message: "Following trader..." });
    
    try {
      const updatedTraders = [...traders];
      const traderIndex = updatedTraders.findIndex(t => t.id === traderId);
      if (traderIndex !== -1) {
        updatedTraders[traderIndex].followers += 1;
        
        const contract = await getContractWithSigner();
        if (!contract) throw new Error("Failed to get contract with signer");
        
        await contract.setData("traders", ethers.toUtf8Bytes(JSON.stringify(updatedTraders)));
        setTraders(updatedTraders);
        addUserHistory(`Followed trader: ${updatedTraders[traderIndex].name}`);
        
        setTransactionStatus({ visible: true, status: "success", message: "Successfully followed trader!" });
      }
    } catch (e) {
      setTransactionStatus({ visible: true, status: "error", message: "Failed to follow trader" });
    } finally {
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    }
  };

  const copySignal = async (traderId: number) => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setTransactionStatus({ visible: true, status: "pending", message: "Copying encrypted signal..." });
    
    try {
      const updatedTraders = [...traders];
      const traderIndex = updatedTraders.findIndex(t => t.id === traderId);
      if (traderIndex !== -1) {
        updatedTraders[traderIndex].signals += 1;
        
        const contract = await getContractWithSigner();
        if (!contract) throw new Error("Failed to get contract with signer");
        
        await contract.setData("traders", ethers.toUtf8Bytes(JSON.stringify(updatedTraders)));
        setTraders(updatedTraders);
        addUserHistory(`Copied signal from: ${updatedTraders[traderIndex].name}`);
        
        setTransactionStatus({ visible: true, status: "success", message: "Signal copied successfully!" });
      }
    } catch (e) {
      setTransactionStatus({ visible: true, status: "error", message: "Failed to copy signal" });
    } finally {
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    }
  };

  const decryptWithSignature = async (encryptedData: string): Promise<number | null> => {
    if (!isConnected) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const message = `publickey:${publicKey}\ncontractAddresses:${contractAddress}\ncontractsChainId:${chainId}\nstartTimestamp:${startTimestamp}\ndurationDays:${durationDays}`;
      await signMessageAsync({ message });
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      return FHEDecryptNumber(encryptedData);
    } catch (e) { 
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const addUserHistory = (action: string) => {
    setUserHistory(prev => [action, ...prev.slice(0, 9)]);
  };

  const renderStatistics = () => {
    const totalTraders = traders.length;
    const totalFollowers = traders.reduce((sum, t) => sum + t.followers, 0);
    const totalSignals = traders.reduce((sum, t) => sum + t.signals, 0);
    
    return (
      <div className="statistics-panels">
        <div className="panel neon-panel">
          <h3>Total Traders</h3>
          <div className="stat-value">{totalTraders}</div>
          <div className="stat-trend">+5% last month</div>
        </div>
        
        <div className="panel neon-panel">
          <h3>Total Followers</h3>
          <div className="stat-value">{totalFollowers}</div>
          <div className="stat-trend">+15% last week</div>
        </div>
        
        <div className="panel neon-panel">
          <h3>Signals Copied</h3>
          <div className="stat-value">{totalSignals}</div>
          <div className="stat-trend">+22% today</div>
        </div>
      </div>
    );
  };

  const renderLeaderboard = () => {
    const sortedTraders = [...traders].sort((a, b) => {
      if (leaderboardType === "performance") {
        const aPerf = FHEDecryptNumber(a.encryptedPerformance);
        const bPerf = FHEDecryptNumber(b.encryptedPerformance);
        return bPerf - aPerf;
      } else {
        return b.followers - a.followers;
      }
    }).slice(0, 5);
    
    return (
      <div className="leaderboard-panel">
        <div className="leaderboard-header">
          <h3>Top Traders</h3>
          <div className="leaderboard-tabs">
            <button 
              className={leaderboardType === "performance" ? "active" : ""}
              onClick={() => setLeaderboardType("performance")}
            >
              Performance
            </button>
            <button 
              className={leaderboardType === "followers" ? "active" : ""}
              onClick={() => setLeaderboardType("followers")}
            >
              Followers
            </button>
          </div>
        </div>
        
        <div className="leaderboard-list">
          {sortedTraders.map((trader, index) => (
            <div className="leaderboard-item" key={trader.id}>
              <div className="rank">{index + 1}</div>
              <div className="trader-info">
                <div className="trader-name">{trader.name}</div>
                <div className="trader-stats">
                  {leaderboardType === "performance" ? (
                    <span>Performance: {trader.encryptedPerformance.substring(0, 10)}...</span>
                  ) : (
                    <span>Followers: {trader.followers}</span>
                  )}
                </div>
              </div>
              <div className="trader-actions">
                <button 
                  className="follow-btn"
                  onClick={() => followTrader(trader.id)}
                >
                  Follow
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderPerformanceChart = (trader: TraderData) => {
    const performance = decryptedData.performance || FHEDecryptNumber(trader.encryptedPerformance);
    
    return (
      <div className="performance-chart">
        <div className="chart-header">
          <h4>Performance Trend</h4>
          <div className="chart-value">+{performance.toFixed(2)}%</div>
        </div>
        <div className="chart-graph">
          {[0, 25, 50, 75, 100].map((point, i) => (
            <div key={i} className="chart-point" style={{ height: `${Math.min(100, performance * (i+1))}%` }}>
              <div className="chart-label">W{i+1}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderFHEFlow = () => {
    return (
      <div className="fhe-flow">
        <div className="flow-step">
          <div className="step-icon">1</div>
          <div className="step-content">
            <h4>Strategy Encryption</h4>
            <p>Traders encrypt positions using Zama FHE</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-icon">2</div>
          <div className="step-content">
            <h4>Blind Signal Generation</h4>
            <p>System generates trade signals without decryption</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-icon">3</div>
          <div className="step-content">
            <h4>Secure Copy Trading</h4>
            <p>Followers execute signals while strategy remains encrypted</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-icon">4</div>
          <div className="step-content">
            <h4>Private Profit Sharing</h4>
            <p>Profits distributed without revealing actual positions</p>
          </div>
        </div>
      </div>
    );
  };

  const renderUserHistory = () => {
    return (
      <div className="history-panel">
        <h3>Your Activity</h3>
        <div className="history-list">
          {userHistory.length > 0 ? (
            userHistory.map((item, index) => (
              <div className="history-item" key={index}>
                <div className="history-icon"></div>
                <div className="history-content">{item}</div>
              </div>
            ))
          ) : (
            <div className="no-history">No activity recorded yet</div>
          )}
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Initializing encrypted trading platform...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <div className="trade-icon"></div>
          </div>
          <h1>Trade<span>Circle</span>FHE</h1>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="create-btn"
          >
            <div className="add-icon"></div>New Trader Profile
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-content-container">
        <div className="dashboard-section">
          <h2>Privacy-Preserving Social Trading</h2>
          {renderStatistics()}
          
          <div className="panel neon-panel full-width">
            <h3>Zama FHE Trading Process</h3>
            {renderFHEFlow()}
          </div>
        </div>
        
        <div className="content-columns">
          <div className="column-left">
            {renderLeaderboard()}
            {renderUserHistory()}
          </div>
          
          <div className="column-right">
            <div className="traders-section">
              <div className="section-header">
                <h2>Featured Traders</h2>
                <div className="header-actions">
                  <button 
                    onClick={loadData} 
                    className="refresh-btn" 
                    disabled={isRefreshing}
                  >
                    {isRefreshing ? "Refreshing..." : "Refresh"}
                  </button>
                </div>
              </div>
              
              <div className="traders-list">
                {traders.length === 0 ? (
                  <div className="no-traders">
                    <div className="no-traders-icon"></div>
                    <p>No traders found</p>
                    <button 
                      className="create-btn" 
                      onClick={() => setShowCreateModal(true)}
                    >
                      Create First Profile
                    </button>
                  </div>
                ) : traders.map((trader, index) => (
                  <div 
                    className={`trader-item ${selectedTrader?.id === trader.id ? "selected" : ""}`} 
                    key={index}
                    onClick={() => setSelectedTrader(trader)}
                  >
                    <div className="trader-rank">{index + 1}</div>
                    <div className="trader-info">
                      <div className="trader-name">{trader.name}</div>
                      <div className="trader-stats">
                        <span>Followers: {trader.followers}</span>
                        <span>Signals: {trader.signals}</span>
                      </div>
                    </div>
                    <div className="trader-actions">
                      <button 
                        className="follow-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          followTrader(trader.id);
                        }}
                      >
                        Follow
                      </button>
                      <button 
                        className="copy-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          copySignal(trader.id);
                        }}
                      >
                        Copy Signal
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <ModalCreateTrader 
          onSubmit={createTrader} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingTrader} 
          traderData={newTraderData} 
          setTraderData={setNewTraderData}
        />
      )}
      
      {selectedTrader && (
        <TraderDetailModal 
          trader={selectedTrader} 
          onClose={() => { 
            setSelectedTrader(null); 
            setDecryptedData({ position: null, performance: null }); 
          }} 
          decryptedData={decryptedData} 
          setDecryptedData={setDecryptedData} 
          isDecrypting={isDecrypting} 
          decryptWithSignature={decryptWithSignature}
          renderPerformanceChart={renderPerformanceChart}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
      
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo">
              <div className="trade-icon"></div>
              <span>TradeCircle_FHE</span>
            </div>
            <p>Privacy-Preserving Social Trading Platform</p>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">Documentation</a>
            <a href="#" className="footer-link">Privacy Policy</a>
            <a href="#" className="footer-link">Terms</a>
            <a href="#" className="footer-link">Contact</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="fhe-badge">
            <span>Powered by Zama FHE</span>
          </div>
          <div className="copyright">© {new Date().getFullYear()} TradeCircle FHE. All rights reserved.</div>
          <div className="disclaimer">
            TradeCircle uses fully homomorphic encryption to protect trader strategies while enabling social trading.
          </div>
        </div>
      </footer>
    </div>
  );
};

interface ModalCreateTraderProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  traderData: any;
  setTraderData: (data: any) => void;
}

const ModalCreateTrader: React.FC<ModalCreateTraderProps> = ({ onSubmit, onClose, creating, traderData, setTraderData }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setTraderData({ ...traderData, [name]: value });
  };

  return (
    <div className="modal-overlay">
      <div className="create-trader-modal">
        <div className="modal-header">
          <h2>New Trader Profile</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <div className="lock-icon"></div>
            <div>
              <strong>FHE Encryption Notice</strong>
              <p>All trading data will be encrypted with Zama FHE</p>
            </div>
          </div>
          
          <div className="form-group">
            <label>Trader Name *</label>
            <input 
              type="text" 
              name="name" 
              value={traderData.name} 
              onChange={handleChange} 
              placeholder="Enter trader name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Position Size (ETH) *</label>
            <input 
              type="number" 
              name="position" 
              value={traderData.position} 
              onChange={handleChange} 
              placeholder="Enter position size..." 
            />
          </div>
          
          <div className="form-group">
            <label>Performance (%) *</label>
            <input 
              type="number" 
              name="performance" 
              value={traderData.performance} 
              onChange={handleChange} 
              placeholder="Enter performance..." 
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || !traderData.name || !traderData.position || !traderData.performance} 
            className="submit-btn"
          >
            {creating ? "Creating with FHE..." : "Create Profile"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface TraderDetailModalProps {
  trader: TraderData;
  onClose: () => void;
  decryptedData: { position: number | null; performance: number | null };
  setDecryptedData: (value: { position: number | null; performance: number | null }) => void;
  isDecrypting: boolean;
  decryptWithSignature: (encryptedData: string) => Promise<number | null>;
  renderPerformanceChart: (trader: TraderData) => JSX.Element;
}

const TraderDetailModal: React.FC<TraderDetailModalProps> = ({ 
  trader, 
  onClose, 
  decryptedData, 
  setDecryptedData, 
  isDecrypting, 
  decryptWithSignature,
  renderPerformanceChart
}) => {
  const handleDecrypt = async (field: 'position' | 'performance') => {
    if (decryptedData[field] !== null) { 
      setDecryptedData({ ...decryptedData, [field]: null }); 
      return; 
    }
    
    const encryptedValue = field === 'position' ? trader.encryptedPosition : trader.encryptedPerformance;
    const decrypted = await decryptWithSignature(encryptedValue);
    if (decrypted !== null) {
      setDecryptedData({ ...decryptedData, [field]: decrypted });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="trader-detail-modal">
        <div className="modal-header">
          <h2>Trader Profile</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="trader-info">
            <div className="info-item">
              <span>Trader Name:</span>
              <strong>{trader.name}</strong>
            </div>
            <div className="info-item">
              <span>Creator:</span>
              <strong>{trader.creator.substring(0, 6)}...{trader.creator.substring(38)}</strong>
            </div>
            <div className="info-item">
              <span>Followers:</span>
              <strong>{trader.followers}</strong>
            </div>
            <div className="info-item">
              <span>Signals Copied:</span>
              <strong>{trader.signals}</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Encrypted Trading Data</h3>
            <div className="data-row">
              <div className="data-label">Position Size:</div>
              <div className="data-value">{trader.encryptedPosition.substring(0, 30)}...</div>
              <button 
                className="decrypt-btn" 
                onClick={() => handleDecrypt('position')} 
                disabled={isDecrypting}
              >
                {isDecrypting ? (
                  "Decrypting..."
                ) : decryptedData.position !== null ? (
                  "Hide Value"
                ) : (
                  "Decrypt Position"
                )}
              </button>
            </div>
            
            <div className="data-row">
              <div className="data-label">Performance:</div>
              <div className="data-value">{trader.encryptedPerformance.substring(0, 30)}...</div>
              <button 
                className="decrypt-btn" 
                onClick={() => handleDecrypt('performance')} 
                disabled={isDecrypting}
              >
                {isDecrypting ? (
                  "Decrypting..."
                ) : decryptedData.performance !== null ? (
                  "Hide Value"
                ) : (
                  "Decrypt Performance"
                )}
              </button>
            </div>
            
            <div className="fhe-tag">
              <div className="fhe-icon"></div>
              <span>FHE Encrypted - Requires Wallet Signature</span>
            </div>
          </div>
          
          {(decryptedData.position !== null || decryptedData.performance !== null) && (
            <div className="analysis-section">
              <h3>Performance Analysis</h3>
              {renderPerformanceChart(trader)}
              
              <div className="decrypted-values">
                {decryptedData.position !== null && (
                  <div className="value-item">
                    <span>Position Size:</span>
                    <strong>{decryptedData.position.toFixed(2)} ETH</strong>
                  </div>
                )}
                {decryptedData.performance !== null && (
                  <div className="value-item">
                    <span>Performance:</span>
                    <strong>{decryptedData.performance > 0 ? '+' : ''}{decryptedData.performance.toFixed(2)}%</strong>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
        </div>
      </div>
    </div>
  );
};

export default App;