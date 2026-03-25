import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useWebSocket } from "@/context/WebSocketContext";
import { toast } from "sonner";
import "@/styles/chessmate.css";

// Challenge Modal
const ChallengeModal = ({ open, friend, onClose, emit, user }) => {
    const [selectedTime, setSelectedTime] = useState("5+0");
    const PRESETS = [
        { name: "Bullet", desc: "1 min", value: "1+0" },
        { name: "Blitz", desc: "3 min", value: "3+0" },
        { name: "Rapid", desc: "10 min", value: "10+0" },
    ];

    if (!open || !friend) return null;

    const handleSend = () => {
        emit('send_challenge', {
            toUserId: friend._id,
            toUsername: friend.username,
            timeControl: selectedTime,
            fromUsername: user?.username
        });
        toast.success(`Challenge sent to ${friend.username}!`);
        onClose();
    };

    return (
        <div className="cm-modal-center" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cm-modal-sheet">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h2 className="cm-modal-title" style={{ margin: 0 }}>
                        Challenge {friend.username}
                    </h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 24, cursor: 'pointer', lineHeight: 1 }}>×</button>
                </div>

                <p className="cm-section-title">Pick Time Control</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                    {PRESETS.map(p => (
                        <button
                            key={p.value}
                            onClick={() => setSelectedTime(p.value)}
                            style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                background: selectedTime === p.value ? 'rgba(76,175,80,0.15)' : '#333',
                                border: `2px solid ${selectedTime === p.value ? '#4CAF50' : 'transparent'}`,
                                borderRadius: 10, padding: '12px 16px', cursor: 'pointer',
                                color: '#fff', transition: 'all 0.15s'
                            }}
                        >
                            <span style={{ fontWeight: 700 }}>{p.name}</span>
                            <span style={{ color: '#888' }}>{p.desc}</span>
                        </button>
                    ))}
                </div>
                <button className="cm-btn cm-btn-green" onClick={handleSend}>
                    Send Challenge ⚔
                </button>
            </div>
        </div>
    );
};

const PlayerSocial = () => {
    const { user } = useAuth();
    const { emit } = useWebSocket();
    const [activeTab, setActiveTab] = useState("friends");
    const [socialInfo, setSocialInfo] = useState({ friends: [], pendingRequests: [] });
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [challengeTarget, setChallengeTarget] = useState(null);

    const getToken = () => {
        const s = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
        return s.token || user?.token;
    };

    const fetchSocialInfo = async () => {
        try {
            const r = await fetch('/api/social/info', {
                headers: { 'Authorization': `Bearer ${getToken()}` }
            });
            if (r.ok) setSocialInfo(await r.json());
        } catch { }
    };

    useEffect(() => { fetchSocialInfo(); }, []);

    const handleSearch = async () => {
        if (searchQuery.length < 2) { toast.error("Enter at least 2 characters."); return; }
        setSearchLoading(true);
        try {
            const r = await fetch(`/api/social/search?query=${searchQuery}`, {
                headers: { 'Authorization': `Bearer ${getToken()}` }
            });
            if (r.ok) setSearchResults(await r.json());
        } catch { } finally { setSearchLoading(false); }
    };

    const sendRequest = async (receiverId, username) => {
        try {
            const r = await fetch('/api/social/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
                body: JSON.stringify({ receiverId })
            });
            const data = await r.json();
            if (r.ok) { toast.success(`Friend request sent to ${username}!`); }
            else toast.error(data.message || "Failed to send request.");
        } catch { toast.error("Network error."); }
    };

    const respondToRequest = async (requestId, status) => {
        try {
            const r = await fetch('/api/social/respond', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
                body: JSON.stringify({ requestId, status })
            });
            if (r.ok) { toast.success(`Request ${status.toLowerCase()}`); fetchSocialInfo(); }
        } catch { }
    };

    const friendsCount = socialInfo.friends?.length || 0;
    const requestsCount = socialInfo.pendingRequests?.length || 0;

    return (
        <div className="cm-screen" style={{ minHeight: '100%' }}>
            {/* Header */}
            <div style={{ padding: '20px 16px 0' }}>
                <h1 style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: 0 }}>Friends</h1>
            </div>

            {/* Tab Bar */}
            <div className="cm-tab-bar">
                <button
                    className={`cm-tab-btn ${activeTab === 'friends' ? 'active' : ''}`}
                    onClick={() => setActiveTab('friends')}
                >
                    Friends {friendsCount > 0 && `(${friendsCount})`}
                </button>
                <button
                    className={`cm-tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
                    onClick={() => setActiveTab('requests')}
                >
                    Requests {requestsCount > 0 && `(${requestsCount})`}
                </button>
                <button
                    className={`cm-tab-btn ${activeTab === 'search' ? 'active' : ''}`}
                    onClick={() => setActiveTab('search')}
                >
                    Search
                </button>
            </div>

            {/* Tab Content */}
            <div className="cm-section">
                {/* Friends Tab */}
                {activeTab === 'friends' && (
                    <div>
                        {socialInfo.friends?.length === 0 ? (
                            <div style={{ textAlign: 'center', color: '#888', padding: '40px 0', fontSize: 14 }}>
                                No friends yet. Search for players to add!
                            </div>
                        ) : socialInfo.friends.map(friend => (
                            <div key={friend._id} className="cm-friend-card">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div className="cm-avatar">{friend.username[0].toUpperCase()}</div>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center' }}>
                                            <span className={friend.status === 'active' ? 'cm-online-dot' : 'cm-offline-dot'} />
                                            <span className="cm-friend-name">{friend.username}</span>
                                        </div>
                                        <div className="cm-friend-status">
                                            {friend.status === 'active' ? '🟢 Online' : '⚫ Offline'}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    className="cm-btn cm-btn-green cm-btn-sm"
                                    onClick={() => setChallengeTarget(friend)}
                                    disabled={friend.status !== 'active'}
                                    style={{
                                        opacity: friend.status !== 'active' ? 0.4 : 1,
                                        cursor: friend.status !== 'active' ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    Challenge
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Requests Tab */}
                {activeTab === 'requests' && (
                    <div>
                        {socialInfo.pendingRequests?.length === 0 ? (
                            <div style={{ textAlign: 'center', color: '#888', padding: '40px 0', fontSize: 14 }}>
                                No pending friend requests.
                            </div>
                        ) : socialInfo.pendingRequests.map(req => (
                            <div key={req._id} className="cm-friend-card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div className="cm-avatar">{(req.sender?.username || 'U')[0].toUpperCase()}</div>
                                    <div>
                                        <div className="cm-friend-name">{req.sender?.username}</div>
                                        <div className="cm-friend-status">Rating: {req.sender?.elo}</div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 8, width: '100%' }}>
                                    <button
                                        className="cm-btn cm-btn-green"
                                        style={{ flex: 1, padding: '9px 0' }}
                                        onClick={() => respondToRequest(req._id, 'ACCEPTED')}
                                    >
                                        ✓ Accept
                                    </button>
                                    <button
                                        className="cm-btn cm-btn-red"
                                        style={{ flex: 1, padding: '9px 0' }}
                                        onClick={() => respondToRequest(req._id, 'REJECTED')}
                                    >
                                        ✕ Reject
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Search Tab */}
                {activeTab === 'search' && (
                    <div>
                        <div className="cm-search-row">
                            <input
                                className="cm-input"
                                placeholder="Search by username..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                                style={{ flex: 1 }}
                            />
                            <button
                                className="cm-btn cm-btn-blue"
                                style={{ width: 'auto', minWidth: 80 }}
                                onClick={handleSearch}
                                disabled={searchLoading}
                            >
                                {searchLoading ? '...' : 'Search'}
                            </button>
                        </div>

                        {searchResults.length > 0 && (
                            <div style={{ marginTop: 8 }}>
                                {searchResults.map(p => (
                                    <div key={p._id} className="cm-friend-card">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <div className="cm-avatar">{p.username[0].toUpperCase()}</div>
                                            <div>
                                                <div className="cm-friend-name">{p.username}</div>
                                                <div className="cm-friend-status">Rating: {p.elo}</div>
                                            </div>
                                        </div>
                                        <button
                                            className="cm-btn cm-btn-green cm-btn-sm"
                                            onClick={() => sendRequest(p._id, p.username)}
                                        >
                                            + Add
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Challenge Modal */}
            <ChallengeModal
                open={!!challengeTarget}
                friend={challengeTarget}
                onClose={() => setChallengeTarget(null)}
                emit={emit}
                user={user}
            />
        </div>
    );
};

export default PlayerSocial;
