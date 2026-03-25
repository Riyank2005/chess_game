import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import "@/styles/chessmate.css";

const TABS = ["Profile", "Edit", "Rating History"];

const S = {
    page: { padding: '24px', maxWidth: 860, margin: '0 auto' },
    card: { background: '#2a2a2a', borderRadius: 14, padding: 24, marginBottom: 20 },
    label: { fontSize: 11, color: '#888', marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: 1 },
    value: { fontSize: 15, color: '#fff', fontWeight: 500 },
    stat: { background: '#222', borderRadius: 10, padding: '16px 0', textAlign: 'center', flex: 1 },
    statNum: { fontSize: 28, fontWeight: 800, color: '#fff' },
    statLabel: { fontSize: 11, marginTop: 2 },
};

const PlayerProfile = () => {
    const { user: authUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [activeTab, setActiveTab] = useState("Profile");
    const [formData, setFormData] = useState({
        username: "", email: "", avatar: "",
        privacySettings: { showEmail: false, showOnlineStatus: true, showGameHistory: true }
    });

    useEffect(() => { fetchProfile(); }, []);

    const fetchProfile = async () => {
        try {
            const stored = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
            const token = stored.token;
            if (!token) return;
            const res = await fetch('/api/players/profile', { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) {
                const data = await res.json();
                setProfile(data);
                setFormData({
                    username: data.username || "",
                    email: data.email || "",
                    avatar: data.avatar || "",
                    privacySettings: data.privacySettings || { showEmail: false, showOnlineStatus: true, showGameHistory: true }
                });
            }
        } catch (e) { toast.error("Failed to load profile"); }
        finally { setLoading(false); }
    };

    const fetchHistory = async () => {
        if (history.length > 0) return;
        try {
            const stored = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
            const res = await fetch('/api/players/rating-history', { headers: { Authorization: `Bearer ${stored.token}` } });
            if (res.ok) {
                const data = await res.json();
                setHistory(data.map(i => ({ ...i, date: new Date(i.date).toLocaleDateString() })));
            }
        } catch (e) { toast.error("Failed to load rating history"); }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const stored = JSON.parse(localStorage.getItem("chess_admin_user") || "{}");
            const res = await fetch('/api/players/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stored.token}` },
                body: JSON.stringify(formData)
            });
            if (res.ok) { const updated = await res.json(); setProfile({ ...profile, ...updated }); toast.success("Profile updated"); }
            else toast.error("Failed to update profile");
        } catch { toast.error("Error updating profile"); }
        finally { setSaving(false); }
    };

    if (loading) return (
        <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading profile...</div>
    );

    return (
        <div style={S.page}>
            {/* Profile Header */}
            <div style={{ ...S.card, display: 'flex', alignItems: 'center', gap: 20, marginBottom: 20 }}>
                <div style={{
                    width: 72, height: 72, borderRadius: '50%',
                    background: '#4CAF50', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: 28, fontWeight: 800, color: '#fff', flexShrink: 0
                }}>
                    {profile?.username?.[0]?.toUpperCase() || "P"}
                </div>
                <div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#fff' }}>
                        {profile?.username || "Player"}
                    </div>
                    <div style={{ fontSize: 13, color: '#4CAF50', fontWeight: 600, marginTop: 2 }}>
                        Rating: {profile?.elo || 1200}
                    </div>
                    <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>
                        Member since {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'N/A'}
                        {profile?.isVerified && (
                            <span style={{ marginLeft: 10, background: '#1e3a1e', color: '#4CAF50', padding: '2px 8px', borderRadius: 4, fontSize: 10 }}>
                                Verified
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 0, marginBottom: 20, background: '#2a2a2a', borderRadius: 10, padding: 4 }}>
                {TABS.map(tab => (
                    <button key={tab} onClick={() => { setActiveTab(tab); if (tab === 'Rating History') fetchHistory(); }}
                        style={{
                            flex: 1, padding: '10px 0', border: 'none', borderRadius: 8, cursor: 'pointer',
                            background: activeTab === tab ? '#4CAF50' : 'transparent',
                            color: activeTab === tab ? '#fff' : '#888',
                            fontWeight: activeTab === tab ? 700 : 500, fontSize: 13,
                            transition: 'all 0.15s'
                        }}>
                        {tab}
                    </button>
                ))}
            </div>

            {/* Profile Tab */}
            {activeTab === 'Profile' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                    <div style={S.card}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Player Details</div>
                        <div style={{ marginBottom: 16 }}>
                            <label style={S.label}>Username</label>
                            <div style={S.value}>{profile?.username || '—'}</div>
                        </div>
                        <div style={{ marginBottom: 16 }}>
                            <label style={S.label}>Email</label>
                            <div style={S.value}>{profile?.email || '—'}</div>
                        </div>
                        <div>
                            <label style={S.label}>Location</label>
                            <div style={S.value}>{profile?.city ? `${profile.city}, ${profile.country}` : '—'}</div>
                        </div>
                    </div>
                    <div style={S.card}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Performance</div>
                        <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
                            <div style={S.stat}>
                                <div style={S.statNum}>{profile?.wins || 0}</div>
                                <div style={{ ...S.statLabel, color: '#4CAF50' }}>Wins</div>
                            </div>
                            <div style={S.stat}>
                                <div style={S.statNum}>{profile?.losses || 0}</div>
                                <div style={{ ...S.statLabel, color: '#c62828' }}>Losses</div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <div style={S.stat}>
                                <div style={S.statNum}>{profile?.draws || 0}</div>
                                <div style={{ ...S.statLabel, color: '#888' }}>Draws</div>
                            </div>
                            <div style={S.stat}>
                                <div style={S.statNum}>{profile?.games || 0}</div>
                                <div style={{ ...S.statLabel, color: '#90caf9' }}>Total</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Tab */}
            {activeTab === 'Edit' && (
                <div style={S.card}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Edit Profile</div>
                    <form onSubmit={handleUpdateProfile}>
                        <div style={{ marginBottom: 14 }}>
                            <label style={S.label}>Avatar URL</label>
                            <input className="cm-input" placeholder="https://example.com/avatar.png"
                                value={formData.avatar}
                                onChange={(e) => setFormData({ ...formData, avatar: e.target.value })} />
                        </div>
                        <div style={{ marginBottom: 20 }}>
                            <label style={S.label}>Username</label>
                            <input className="cm-input" value={formData.username}
                                onChange={(e) => setFormData({ ...formData, username: e.target.value })} />
                        </div>

                        <div style={{ borderTop: '1px solid #333', paddingTop: 16, marginBottom: 20 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 12 }}>Privacy</div>
                            {[
                                { key: 'showEmail', label: 'Show Email on Profile' },
                                { key: 'showOnlineStatus', label: 'Show Online Status' },
                                { key: 'showGameHistory', label: 'Public Game History' },
                            ].map(({ key, label }) => (
                                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                                    <Checkbox
                                        id={key}
                                        checked={formData.privacySettings[key]}
                                        onCheckedChange={(v) => setFormData(p => ({
                                            ...p, privacySettings: { ...p.privacySettings, [key]: v }
                                        }))}
                                        className="border-white/20 data-[state=checked]:bg-green-500"
                                    />
                                    <Label htmlFor={key} style={{ color: '#ccc', fontSize: 13 }}>{label}</Label>
                                </div>
                            ))}
                        </div>

                        <button type="submit" className="cm-btn cm-btn-green"
                            style={{ width: '100%', padding: '12px 0', opacity: saving ? 0.7 : 1 }}
                            disabled={saving}>
                            {saving ? "Saving..." : "Save Changes"}
                        </button>
                    </form>
                </div>
            )}

            {/* Rating History Tab */}
            {activeTab === 'Rating History' && (
                <div style={S.card}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Rating History</div>
                    {history.length > 0 ? (
                        <ResponsiveContainer width="100%" height={300}>
                            <LineChart data={history}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                                <XAxis dataKey="date" stroke="#555" tick={{ fontSize: 11, fill: '#888' }} />
                                <YAxis stroke="#555" tick={{ fontSize: 11, fill: '#888' }} />
                                <Tooltip contentStyle={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 8 }} itemStyle={{ color: '#fff' }} />
                                <Line type="monotone" dataKey="elo" stroke="#4CAF50" strokeWidth={2} dot={{ fill: '#4CAF50' }} />
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                        <div style={{ textAlign: 'center', color: '#555', padding: '60px 0' }}>
                            No rating history yet. Play games to build your history.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default PlayerProfile;
