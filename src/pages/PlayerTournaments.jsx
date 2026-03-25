import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import "@/styles/chessmate.css";

// Tournament Detail Modal / Screen
const TournamentDetail = ({ tournament, onClose, user, onUpdate }) => {
    const [registering, setRegistering] = useState(false);
    const [starting, setStarting] = useState(false);

    const getToken = () => {
        const s = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
        return s.token || user?.token;
    };

    const isAdmin = user?.role === 'admin';

    const isRegistered = () => {
        if (!user || !tournament?.enrolledPlayers) return false;
        return tournament.enrolledPlayers.some(
            p => p.player === user._id || p.player?._id === user._id
        );
    };

    const handleRegister = async () => {
        setRegistering(true);
        try {
            const r = await fetch(`/api/tournaments/${tournament._id}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
                body: JSON.stringify({})
            });
            const data = await r.json();
            if (!r.ok) throw new Error(data.message || "Registration failed.");
            toast.success("Registered successfully!");
            onUpdate(data);
        } catch (e) {
            toast.error(e.message);
        } finally { setRegistering(false); }
    };

    const handleStart = async () => {
        setStarting(true);
        try {
            const r = await fetch(`/api/tournaments/${tournament._id}/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` }
            });
            const data = await r.json();
            if (!r.ok) throw new Error(data.message || "Failed to start tournament.");
            toast.success("Tournament started!");
            onUpdate(data);
        } catch (e) {
            toast.error(e.message);
        } finally { setStarting(false); }
    };

    const statusClass = {
        registering: 'cm-status-upcoming',
        upcoming: 'cm-status-upcoming',
        live: 'cm-status-active',
        active: 'cm-status-active',
        completed: 'cm-status-completed',
        finished: 'cm-status-completed',
    }[tournament.status] || 'cm-status-upcoming';

    const participantCount = tournament.enrolledPlayers?.length || tournament.players || 0;

    return (
        <div className="cm-modal-center" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cm-modal-sheet" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                    <div style={{ flex: 1 }}>
                        <span className={`cm-status-badge ${statusClass}`}>
                            {tournament.status?.charAt(0).toUpperCase() + tournament.status?.slice(1)}
                        </span>
                        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '8px 0 4px', lineHeight: 1.2 }}>
                            {tournament.name}
                        </h2>
                        {tournament.description && (
                            <p style={{ fontSize: 13, color: '#888', margin: 0 }}>{tournament.description}</p>
                        )}
                        <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
                            {tournament.currentRound && (
                                <span style={{ fontSize: 13, color: '#888' }}>Round {tournament.currentRound}</span>
                            )}
                            <span style={{ fontSize: 13, color: '#4CAF50', fontWeight: 700 }}>
                                {participantCount}/{tournament.maxPlayers} Players
                            </span>
                        </div>
                    </div>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 24, cursor: 'pointer', lineHeight: 1, marginLeft: 12 }}>×</button>
                </div>

                {/* Register / Registered */}
                {(tournament.status === 'registering' || tournament.status === 'upcoming') && !isRegistered() && (
                    <button
                        className="cm-btn cm-btn-green"
                        onClick={handleRegister}
                        disabled={registering}
                        style={{ marginBottom: 12, opacity: registering ? 0.7 : 1 }}
                    >
                        {registering ? '...' : '✓ Register'}
                    </button>
                )}

                {isRegistered() && (
                    <div className="cm-registered-badge" style={{ marginBottom: 12 }}>
                        ✅ You are registered
                    </div>
                )}

                {/* Admin: Start Tournament */}
                {isAdmin && (tournament.status === 'registering' || tournament.status === 'upcoming') && participantCount >= 2 && (
                    <button
                        className="cm-btn cm-btn-orange"
                        onClick={handleStart}
                        disabled={starting}
                        style={{ marginBottom: 16, opacity: starting ? 0.7 : 1 }}
                    >
                        {starting ? 'Starting...' : '▶ Start Tournament'}
                    </button>
                )}

                {/* Leaderboard */}
                {tournament.enrolledPlayers?.length > 0 && (
                    <div style={{ marginBottom: 20 }}>
                        <h3 style={{ font: '700 14px/1 sans-serif', color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
                            Leaderboard
                        </h3>
                        {[...tournament.enrolledPlayers]
                            .sort((a, b) => (b.points || 0) - (a.points || 0))
                            .map((p, idx) => (
                                <div key={p.player?._id || p.player || idx} className="cm-leaderboard-row">
                                    <span className="cm-rank">#{idx + 1}</span>
                                    <div className="cm-player-info">
                                        <div className="cm-player-info-name">
                                            {p.username || p.player?.username || 'Player'}
                                        </div>
                                        <div className="cm-player-info-record">
                                            W:{p.wins || 0} L:{p.losses || 0}
                                        </div>
                                    </div>
                                    <span className="cm-points">{p.points || 0} pts</span>
                                </div>
                            ))}
                    </div>
                )}

                {/* Matches */}
                {tournament.rounds?.length > 0 && (
                    <div>
                        <h3 style={{ font: '700 14px/1 sans-serif', color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
                            Matches
                        </h3>
                        {tournament.rounds.map(round => (
                            <div key={round.roundNumber} style={{ marginBottom: 16 }}>
                                <div style={{
                                    fontSize: 12, fontWeight: 700, color: '#4CAF50',
                                    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8
                                }}>
                                    Round {round.roundNumber}
                                </div>
                                {round.pairings?.map((p, i) => (
                                    <div key={i} style={{
                                        background: '#333', borderRadius: 10, padding: '10px 14px',
                                        marginBottom: 6, display: 'flex', alignItems: 'center', gap: 10
                                    }}>
                                        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: '#fff' }}>
                                            {p.white?.username || 'TBD'}
                                        </span>
                                        <span style={{ fontSize: 12, color: '#888', fontWeight: 700 }}>vs</span>
                                        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: '#fff', textAlign: 'right' }}>
                                            {p.black?.username || 'TBD'}
                                        </span>
                                        {p.result && p.result !== 'pending' && (
                                            <span style={{ fontSize: 11, color: '#4CAF50', fontWeight: 700, marginLeft: 8 }}>
                                                {p.result}
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

const PlayerTournaments = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [tournaments, setTournaments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("all");
    const [selected, setSelected] = useState(null);

    const getToken = () => {
        const s = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
        return s.token || user?.token;
    };

    const fetchTournaments = async () => {
        setLoading(true);
        try {
            const r = await fetch('/api/tournaments', {
                headers: { 'Authorization': `Bearer ${getToken()}` }
            });
            if (r.ok) setTournaments(await r.json());
        } catch { } finally { setLoading(false); }
    };

    useEffect(() => { fetchTournaments(); }, []);

    const getStatusClass = (status) => {
        if (['live', 'active'].includes(status)) return 'cm-status-active';
        if (['completed', 'finished'].includes(status)) return 'cm-status-completed';
        return 'cm-status-upcoming';
    };

    const filtered = tournaments.filter(t => {
        if (filter === 'upcoming') return ['upcoming', 'registering'].includes(t.status);
        if (filter === 'active') return ['live', 'active'].includes(t.status);
        return true;
    });

    const handleUpdate = (updated) => {
        setTournaments(prev => prev.map(t => t._id === updated._id ? updated : t));
        if (selected?._id === updated._id) setSelected(updated);
    };

    return (
        <div className="cm-screen" style={{ minHeight: '100%' }}>
            {/* Header */}
            <div style={{ padding: '20px 16px 4px' }}>
                <h1 style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: 0 }}>Tournaments</h1>
            </div>

            {/* Filter Tabs */}
            <div className="cm-tab-bar">
                {["all", "upcoming", "active"].map(f => (
                    <button
                        key={f}
                        className={`cm-tab-btn ${filter === f ? 'active' : ''}`}
                        onClick={() => setFilter(f)}
                    >
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                ))}
            </div>

            {/* Tournament List */}
            <div className="cm-section">
                {loading ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
                        <div className="cm-spinner" style={{ width: 36, height: 36 }} />
                    </div>
                ) : filtered.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#888', padding: '40px 0', fontSize: 14 }}>
                        No tournaments found.
                    </div>
                ) : filtered.map(t => {
                    const participantCount = t.enrolledPlayers?.length || t.players || 0;
                    return (
                        <div
                            key={t._id}
                            className="cm-tournament-card"
                            onClick={() => setSelected(t)}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                                <div className="cm-tournament-name">{t.name}</div>
                                <span className={`cm-badge ${getStatusClass(t.status).replace('cm-status-', 'cm-badge-')}`}
                                    style={{
                                        background: ['live', 'active'].includes(t.status)
                                            ? 'rgba(76,175,80,0.18)'
                                            : ['completed', 'finished'].includes(t.status)
                                                ? 'rgba(136,136,136,0.18)'
                                                : 'rgba(136,136,136,0.18)',
                                        color: ['live', 'active'].includes(t.status) ? '#4CAF50'
                                            : ['completed', 'finished'].includes(t.status) ? '#666' : '#888',
                                        padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                                        flexShrink: 0, marginLeft: 8
                                    }}
                                >
                                    {t.status}
                                </span>
                            </div>
                            {t.description && (
                                <div className="cm-tournament-desc">{t.description}</div>
                            )}
                            <div style={{ display: 'flex', gap: 12 }}>
                                <span style={{ fontSize: 12, color: '#4CAF50', fontWeight: 700 }}>
                                    {participantCount}/{t.maxPlayers} players
                                </span>
                                {t.timeControl && (
                                    <span style={{ fontSize: 12, color: '#888' }}>⏱ {t.timeControl}</span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Detail Modal */}
            {selected && (
                <TournamentDetail
                    tournament={selected}
                    user={user}
                    onClose={() => setSelected(null)}
                    onUpdate={handleUpdate}
                />
            )}
        </div>
    );
};

export default PlayerTournaments;
