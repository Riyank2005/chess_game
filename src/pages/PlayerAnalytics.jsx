import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import {
    AreaChart, Area, LineChart, Line, BarChart, Bar,
    PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import "@/styles/chessmate.css";

const COLORS = ['#4CAF50', '#c62828', '#90caf9', '#f59e0b'];

const S = {
    page: { padding: '24px', maxWidth: 960, margin: '0 auto' },
    heading: { fontSize: 22, fontWeight: 800, color: '#fff', marginBottom: 4 },
    sub: { fontSize: 13, color: '#888', marginBottom: 24 },
    statsRow: { display: 'flex', gap: 14, marginBottom: 20 },
    statCard: { flex: 1, background: '#2a2a2a', borderRadius: 12, padding: '18px 14px', textAlign: 'center' },
    statNum: { fontSize: 28, fontWeight: 800 },
    statLabel: { fontSize: 11, color: '#888', marginTop: 2 },
    card: { background: '#2a2a2a', borderRadius: 14, padding: 20, marginBottom: 20 },
    cardTitle: { fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 16 },
    grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 },
};

const PlayerAnalytics = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [ratingHistory, setRatingHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [statsRes, historyRes] = await Promise.all([
                    fetch('/api/players/analytics', { headers: { 'Authorization': `Bearer ${user.token}` } }),
                    fetch('/api/players/rating-history', { headers: { 'Authorization': `Bearer ${user.token}` } })
                ]);
                if (statsRes.ok) setStats(await statsRes.json());
                if (historyRes.ok) setRatingHistory(await historyRes.json());
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        };
        fetchData();
    }, [user.token]);

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <div style={{ color: '#888' }}>Loading analytics...</div>
        </div>
    );

    const pieData = [
        { name: 'Wins', value: stats?.wins || 0 },
        { name: 'Losses', value: stats?.losses || 0 },
        { name: 'Draws', value: stats?.draws || 0 },
    ];

    const tcData = Object.entries(stats?.timeControlStats || {}).map(([name, data]) => ({
        name, wins: data.wins, total: data.total,
        winRate: data.total > 0 ? ((data.wins / data.total) * 100).toFixed(1) : 0
    }));

    return (
        <div style={S.page}>
            <h1 style={S.heading}>Analytics</h1>
            <p style={S.sub}>Your game statistics and performance overview</p>

            {/* Stats row */}
            <div style={S.statsRow}>
                {[
                    { label: 'Wins', value: stats?.wins || 0, color: '#4CAF50' },
                    { label: 'Losses', value: stats?.losses || 0, color: '#c62828' },
                    { label: 'Draws', value: stats?.draws || 0, color: '#888' },
                    { label: 'Win Rate', value: `${stats?.winRate || 0}%`, color: '#90caf9' },
                    { label: 'Avg Opponent', value: stats?.opponentStrength || 0, color: '#f59e0b' },
                ].map(s => (
                    <div key={s.label} style={S.statCard}>
                        <div style={{ ...S.statNum, color: s.color }}>{s.value}</div>
                        <div style={S.statLabel}>{s.label}</div>
                    </div>
                ))}
            </div>

            {/* Rating chart + Pie */}
            <div style={S.grid2}>
                <div style={S.card}>
                    <div style={S.cardTitle}>Rating History</div>
                    <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={ratingHistory}>
                            <defs>
                                <linearGradient id="eloGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#4CAF50" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#4CAF50" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                            <XAxis dataKey="date" hide />
                            <YAxis stroke="#444" fontSize={10} tick={{ fill: '#666' }} />
                            <Tooltip contentStyle={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 8 }} itemStyle={{ color: '#4CAF50' }} />
                            <Area type="monotone" dataKey="elo" stroke="#4CAF50" strokeWidth={2} fill="url(#eloGrad)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                <div style={S.card}>
                    <div style={S.cardTitle}>Win / Loss / Draw</div>
                    <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                            <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={6} dataKey="value">
                                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                            </Pie>
                            <Tooltip contentStyle={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 8 }} />
                        </PieChart>
                    </ResponsiveContainer>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginTop: 8 }}>
                        {[['Wins', '#4CAF50'], ['Losses', '#c62828'], ['Draws', '#90caf9']].map(([l, c]) => (
                            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <div style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
                                <span style={{ fontSize: 11, color: '#888' }}>{l}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Time Control Breakdown */}
            <div style={S.card}>
                <div style={S.cardTitle}>Time Control Breakdown</div>
                {tcData.length === 0 ? (
                    <div style={{ color: '#555', textAlign: 'center', padding: '30px 0' }}>
                        No data yet. Play some games!
                    </div>
                ) : tcData.map(tc => (
                    <div key={tc.name} style={{ marginBottom: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                            <span style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>{tc.name}</span>
                            <span style={{ fontSize: 12, color: '#4CAF50' }}>{tc.winRate}% win rate ({tc.total} games)</span>
                        </div>
                        <div style={{ height: 6, background: '#333', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${tc.winRate}%`, background: '#4CAF50', borderRadius: 4 }} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default PlayerAnalytics;
