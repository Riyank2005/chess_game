import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useWebSocket } from "@/context/WebSocketContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import "@/styles/chessmate.css";

// NewGame Modal (Challenge by Username)
const NewGameModal = ({ open, onClose, user, emit }) => {
    const [friends, setFriends] = useState([]);
    const [selectedFriend, setSelectedFriend] = useState(null);
    const [selectedTime, setSelectedTime] = useState("5+0");

    const TIME_OPTIONS = [
        { label: "1 min", value: "1+0" },
        { label: "3 min", value: "3+0" },
        { label: "5 min", value: "5+0" },
        { label: "10 min", value: "10+0" },
        { label: "15 min", value: "15+0" },
        { label: "3+2", value: "3+2" },
        { label: "5+3", value: "5+3" },
        { label: "10+5", value: "10+5" },
    ];

    useEffect(() => {
        if (!open) return;
        fetch('/api/social/info', {
            headers: { 'Authorization': `Bearer ${user?.token}` }
        }).then(r => r.ok ? r.json() : { friends: [] })
            .then(data => setFriends(data.friends || []))
            .catch(() => { });
    }, [open, user?.token]);

    const handleCreate = () => {
        if (!selectedFriend) { toast.error("Select a friend first."); return; }
        emit('send_challenge', {
            toUserId: selectedFriend._id,
            toUsername: selectedFriend.username,
            timeControl: selectedTime,
            fromUsername: user?.username
        });
        toast.success(`Challenge sent to ${selectedFriend.username}!`);
        onClose();
    };

    if (!open) return null;

    return (
        <div className="cm-modal-center" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cm-modal-sheet">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h2 className="cm-modal-title" style={{ margin: 0 }}>New Game</h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 24, cursor: 'pointer', lineHeight: 1 }}>×</button>
                </div>

                <p className="cm-section-title">Select Opponent</p>
                <div className="cm-friend-select-list">
                    {friends.length === 0 ? (
                        <p style={{ color: '#888', fontSize: 13, padding: '12px 0' }}>No friends found. Add friends first.</p>
                    ) : friends.map(f => (
                        <div
                            key={f._id}
                            className={`cm-friend-select-item ${selectedFriend?._id === f._id ? 'selected' : ''}`}
                            onClick={() => setSelectedFriend(f)}
                        >
                            <div className="cm-avatar" style={{ width: 32, height: 32, fontSize: 13 }}>
                                {f.username[0].toUpperCase()}
                            </div>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <span className={f.status === 'active' ? 'cm-online-dot' : 'cm-offline-dot'} />
                                    <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{f.username}</span>
                                </div>
                                <span style={{ fontSize: 11, color: '#888' }}>Rating: {f.elo}</span>
                            </div>
                        </div>
                    ))}
                </div>

                <p className="cm-section-title" style={{ marginTop: 16 }}>Time Control</p>
                <div className="cm-time-grid">
                    {TIME_OPTIONS.map(t => (
                        <div
                            key={t.value}
                            className={`cm-time-grid-item ${selectedTime === t.value ? 'selected' : ''}`}
                            onClick={() => setSelectedTime(t.value)}
                        >
                            {t.label}
                        </div>
                    ))}
                </div>

                <button
                    className="cm-btn cm-btn-green"
                    onClick={handleCreate}
                    disabled={!selectedFriend}
                    style={{ opacity: !selectedFriend ? 0.5 : 1 }}
                >
                    Create Game
                </button>
            </div>
        </div>
    );
};

// Time Control Preset Modal
const TimeControlModal = ({ open, onClose, onSelect }) => {
    const PRESETS = [
        { name: "Bullet", desc: "1 min", value: "1+0" },
        { name: "Blitz", desc: "3 min", value: "3+0" },
        { name: "Rapid", desc: "10 min", value: "10+0" },
    ];

    if (!open) return null;

    return (
        <div className="cm-modal-center" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cm-modal-sheet">
                <h2 className="cm-modal-title">Select Time Control</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {PRESETS.map(p => (
                        <button
                            key={p.value}
                            onClick={() => { onSelect(p.value); onClose(); }}
                            className="cm-card"
                            style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%'
                            }}
                        >
                            <div>
                                <div style={{ fontWeight: 800, fontSize: 16, color: '#fff' }}>{p.name}</div>
                                <div style={{ fontSize: 13, color: '#888' }}>{p.desc}</div>
                            </div>
                            <span style={{ color: '#4CAF50', fontSize: 22 }}>→</span>
                        </button>
                    ))}
                </div>
                <button onClick={onClose} className="cm-btn"
                    style={{ marginTop: 12, background: 'transparent', border: '1.5px solid #3a3a3a', color: '#888' }}>
                    Cancel
                </button>
            </div>
        </div>
    );
};

const PlayerDashboard = () => {
    const { user, logout } = useAuth();
    const { socket, connected, emit } = useWebSocket();
    const navigate = useNavigate();

    const [stats, setStats] = useState({
        wins: user?.wins || 0,
        losses: user?.losses || 0,
        draws: user?.draws || 0,
        elo: user?.elo || 1200,
    });
    const [activeGames, setActiveGames] = useState([]);
    const [inQueue, setInQueue] = useState(false);
    const [showTimeModal, setShowTimeModal] = useState(false);
    const [showNewGameModal, setShowNewGameModal] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = useCallback(async () => {
        setRefreshing(true);
        try {
            const storedUser = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
            const token = storedUser.token;
            const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

            // Fetch active games
            const gamesRes = await fetch(`/api/games?status=playing&limit=10`, { headers });
            if (gamesRes.ok) {
                const data = await gamesRes.json();
                setActiveGames(data.games || []);
            }

            // Refresh user stats
            const userRes = await fetch('/api/auth/me', { headers });
            if (userRes.ok) {
                const userData = await userRes.json();
                setStats({
                    wins: userData.wins || 0,
                    losses: userData.losses || 0,
                    draws: userData.draws || 0,
                    elo: userData.elo || 1200,
                });
            }
        } catch { } finally {
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, [fetchData]);

    useEffect(() => {
        if (!socket) return;
        socket.on('match_found', () => {
            setInQueue(false);
            navigate('/player/games');
        });
        socket.on('matchmaking_joined', () => setInQueue(true));
        return () => {
            socket.off('match_found');
            socket.off('matchmaking_joined');
        };
    }, [socket, navigate]);

    const handleFindMatch = () => setShowTimeModal(true);

    const handleSelectTime = (timeControl) => {
        if (!connected) { toast.error("Not connected to server!"); return; }
        emit('join_matchmaking', {
            userId: user?._id,
            username: user?.username,
            timeControl,
            elo: user?.elo || 1200
        });
        setInQueue(true);
    };

    const handleCancelSearch = () => {
        emit('cancel_matchmaking', { userId: user?._id });
        setInQueue(false);
    };

    return (
        <div className="cm-screen">
            {/* Header */}
            <div className="cm-home-header">
                <div>
                    <div className="cm-welcome-text">
                        Welcome, {user?.username || "Player"}!
                    </div>
                    <div className="cm-rating-badge">⚡ Rating: {stats.elo}</div>
                </div>
                <button
                    className="cm-btn cm-btn-red cm-btn-sm"
                    onClick={logout}
                    style={{ width: 'auto', minWidth: 80 }}
                >
                    Logout
                </button>
            </div>

            {/* Stats Row */}
            <div className="cm-stats-row">
                {[
                    { label: "Wins", value: stats.wins },
                    { label: "Losses", value: stats.losses },
                    { label: "Draws", value: stats.draws },
                ].map((s, i) => (
                    <div key={i} className="cm-stat-item">
                        <div className="cm-stat-value">{s.value}</div>
                        <div className="cm-stat-label">{s.label}</div>
                    </div>
                ))}
            </div>

            {/* Matchmaking Section */}
            <div className="cm-section">
                <div className="cm-section-title">Matchmaking</div>

                {inQueue ? (
                    <div className="cm-queue-state">
                        <div className="cm-spinner" />
                        <p className="cm-queue-text">Searching for opponent...</p>
                        <button className="cm-btn cm-btn-red" style={{ width: 'auto', minWidth: 120 }}
                            onClick={handleCancelSearch}>
                            Cancel
                        </button>
                    </div>
                ) : (
                    <button className="cm-btn cm-btn-blue" onClick={handleFindMatch}>
                        🔍 Find Match
                    </button>
                )}
            </div>

            {/* Challenge by Username */}
            {!inQueue && (
                <div className="cm-section" style={{ marginTop: 10 }}>
                    <button
                        className="cm-btn cm-btn-blue-grey"
                        onClick={() => setShowNewGameModal(true)}
                    >
                        + Challenge by Username
                    </button>
                </div>
            )}

            {/* Active Games */}
            <div className="cm-section" style={{ marginTop: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div className="cm-section-title" style={{ margin: 0 }}>Active Games</div>
                    <button
                        onClick={fetchData}
                        style={{
                            background: 'none', border: 'none', color: '#4CAF50',
                            fontSize: 13, fontWeight: 600, cursor: 'pointer',
                            opacity: refreshing ? 0.5 : 1
                        }}
                    >
                        {refreshing ? '⟳ Refreshing...' : '↻ Refresh'}
                    </button>
                </div>

                {activeGames.length === 0 ? (
                    <div style={{
                        background: '#2a2a2a', borderRadius: 12, padding: '24px 16px',
                        textAlign: 'center', color: '#888', fontSize: 14
                    }}>
                        No active games. Find a match to start playing!
                    </div>
                ) : (
                    activeGames.map(game => {
                        const whiteUser = typeof game.white === 'object' ? game.white.username : game.white;
                        const blackUser = typeof game.black === 'object' ? game.black.username : game.black;
                        return (
                            <div
                                key={game._id || game.id}
                                className="cm-card"
                                style={{ cursor: 'pointer' }}
                                onClick={() => navigate(`/player/games?game=${game._id || game.id}`)}
                            >
                                <div className="cm-card-game">
                                    <div>
                                        <div className="cm-game-players">
                                            ♙ {whiteUser} vs ♟ {blackUser}
                                        </div>
                                        <div className="cm-game-status">
                                            {game.status === 'playing' ? '🟢 In Progress' : game.status}
                                            {game.timeControl && ` • ${game.timeControl}`}
                                        </div>
                                    </div>
                                    <span style={{ color: '#4CAF50', fontSize: 20 }}>›</span>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Modals */}
            <TimeControlModal
                open={showTimeModal}
                onClose={() => setShowTimeModal(false)}
                onSelect={handleSelectTime}
            />
            <NewGameModal
                open={showNewGameModal}
                onClose={() => setShowNewGameModal(false)}
                user={user}
                emit={emit}
            />
        </div>
    );
};

export default PlayerDashboard;
