import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import "@/styles/chessmate.css";

const S = {
    page: { padding: '24px', maxWidth: 900, margin: '0 auto' },
    heading: { fontSize: 22, fontWeight: 800, color: '#fff', marginBottom: 20 },
    grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 },
    card: { background: '#2a2a2a', borderRadius: 14, padding: 24 },
    sectionTitle: { fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 16 },
    label: { fontSize: 12, color: '#888', marginBottom: 6, display: 'block' },
    row: {
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', padding: '12px 0',
        borderBottom: '1px solid #333'
    },
    rowLabel: { fontSize: 13, fontWeight: 600, color: '#fff' },
    rowSub: { fontSize: 11, color: '#888', marginTop: 2 },
    dangerCard: { background: '#2a1a1a', borderRadius: 14, padding: 24, border: '1px solid #5a1a1a' },
};

const PlayerSettings = () => {
    const { user, updateUser, logout } = useAuth();
    const [loading, setLoading] = useState(false);
    const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
    const [settings, setSettings] = useState({
        theme: user?.settings?.theme || 'dark',
        boardStyle: user?.settings?.boardStyle || 'classic',
        sounds: user?.settings?.sounds !== undefined ? user?.settings?.sounds : true,
        timeControl: user?.settings?.timeControl || '10+5',
    });

    const handleUpdateSettings = async (newSettings) => {
        try {
            const updated = { ...settings, ...newSettings };
            setSettings(updated);
            const response = await fetch('/api/players/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${user.token}` },
                body: JSON.stringify({ settings: updated })
            });
            if (!response.ok) throw new Error('Failed to update settings');
            const data = await response.json();
            updateUser({ settings: data.settings });
            toast.success("Settings saved");
        } catch (error) { toast.error(error.message); }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (passwords.new !== passwords.confirm) { toast.error("Passwords do not match"); return; }
        setLoading(true);
        try {
            const response = await fetch('/api/players/change-password', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${user.token}` },
                body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.new })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message);
            toast.success("Password updated");
            setPasswords({ current: "", new: "", confirm: "" });
        } catch (error) { toast.error(error.message); }
        finally { setLoading(false); }
    };

    const toggle2FA = async (enabled) => {
        try {
            const response = await fetch('/api/players/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${user.token}` },
                body: JSON.stringify({ twoFactorAuth: { enabled } })
            });
            if (!response.ok) throw new Error('Failed to toggle 2FA');
            const data = await response.json();
            updateUser({ twoFactorAuth: data.twoFactorAuth });
            toast.success(enabled ? "2FA enabled" : "2FA disabled");
        } catch (error) { toast.error(error.message); }
    };

    return (
        <div style={S.page}>
            <h1 style={S.heading}>Settings</h1>

            <div style={S.grid}>
                {/* Appearance */}
                <div style={S.card}>
                    <div style={S.sectionTitle}>Appearance</div>

                    <div style={{ marginBottom: 16 }}>
                        <label style={S.label}>Theme</label>
                        <Select value={settings.theme} onValueChange={(v) => handleUpdateSettings({ theme: v })}>
                            <SelectTrigger style={{ background: '#1a1a1a', border: '1px solid #444', color: '#fff', borderRadius: 8, height: 40 }}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent style={{ background: '#222', border: '1px solid #444' }}>
                                <SelectItem value="dark">Dark</SelectItem>
                                <SelectItem value="light">Light</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div>
                        <label style={S.label}>Board Style</label>
                        <Select value={settings.boardStyle} onValueChange={(v) => handleUpdateSettings({ boardStyle: v })}>
                            <SelectTrigger style={{ background: '#1a1a1a', border: '1px solid #444', color: '#fff', borderRadius: 8, height: 40 }}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent style={{ background: '#222', border: '1px solid #444' }}>
                                <SelectItem value="classic">Classic</SelectItem>
                                <SelectItem value="futuristic">Futuristic</SelectItem>
                                <SelectItem value="minimal">Minimal</SelectItem>
                                <SelectItem value="wood">Wood</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div style={{ ...S.row, marginTop: 16 }}>
                        <div>
                            <div style={S.rowLabel}>High Contrast Moves</div>
                            <div style={S.rowSub}>Better visibility for legal squares</div>
                        </div>
                        <Switch defaultChecked />
                    </div>
                    <div style={{ ...S.row, borderBottom: 'none' }}>
                        <div>
                            <div style={S.rowLabel}>Animations</div>
                            <div style={S.rowSub}>Smooth piece movement</div>
                        </div>
                        <Switch defaultChecked />
                    </div>
                </div>

                {/* Sound & Gameplay */}
                <div style={S.card}>
                    <div style={S.sectionTitle}>Sound & Gameplay</div>

                    <div style={S.row}>
                        <div>
                            <div style={S.rowLabel}>Sound Effects</div>
                            <div style={S.rowSub}>Move and capture sounds</div>
                        </div>
                        <Switch
                            checked={settings.sounds}
                            onCheckedChange={(v) => handleUpdateSettings({ sounds: v })}
                        />
                    </div>
                    <div style={S.row}>
                        <div>
                            <div style={S.rowLabel}>Move Sounds</div>
                            <div style={S.rowSub}>Per-piece sound alerts</div>
                        </div>
                        <Switch defaultChecked disabled={!settings.sounds} />
                    </div>
                    <div style={{ ...S.row, marginBottom: 16 }}>
                        <div>
                            <div style={S.rowLabel}>Clock Alert</div>
                            <div style={S.rowSub}>Low-time warning sound</div>
                        </div>
                        <Switch defaultChecked disabled={!settings.sounds} />
                    </div>

                    <div style={{ marginTop: 8 }}>
                        <label style={S.label}>Default Time Control</label>
                        <Select value={settings.timeControl} onValueChange={(v) => handleUpdateSettings({ timeControl: v })}>
                            <SelectTrigger style={{ background: '#1a1a1a', border: '1px solid #444', color: '#fff', borderRadius: 8, height: 40 }}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent style={{ background: '#222', border: '1px solid #444' }}>
                                <SelectItem value="1+0">Bullet (1+0)</SelectItem>
                                <SelectItem value="3+2">Blitz (3+2)</SelectItem>
                                <SelectItem value="10+5">Rapid (10+5)</SelectItem>
                                <SelectItem value="30+0">Classical (30+0)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div style={{ ...S.row, borderBottom: 'none', marginTop: 12 }}>
                        <div>
                            <div style={S.rowLabel}>Auto-Queen Promotion</div>
                            <div style={S.rowSub}>Skip promotion dialog</div>
                        </div>
                        <Switch />
                    </div>
                </div>
            </div>

            {/* Security */}
            <div style={{ ...S.card, marginBottom: 20 }}>
                <div style={S.sectionTitle}>Security</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
                    {/* Change Password */}
                    <form onSubmit={handleChangePassword}>
                        <div style={{ marginBottom: 12 }}>
                            <label style={S.label}>Change Password</label>
                            <input
                                type="password"
                                placeholder="Current password"
                                className="cm-input"
                                style={{ marginBottom: 8 }}
                                value={passwords.current}
                                onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                                required
                            />
                            <input
                                type="password"
                                placeholder="New password"
                                className="cm-input"
                                style={{ marginBottom: 8 }}
                                value={passwords.new}
                                onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                                required
                            />
                            <input
                                type="password"
                                placeholder="Confirm new password"
                                className="cm-input"
                                style={{ marginBottom: 12 }}
                                value={passwords.confirm}
                                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                                required
                            />
                            <button type="submit" className="cm-btn cm-btn-green" disabled={loading}
                                style={{ width: '100%', padding: '10px 0', opacity: loading ? 0.7 : 1 }}>
                                {loading ? "Updating..." : "Update Password"}
                            </button>
                        </div>
                    </form>

                    {/* 2FA */}
                    <div>
                        <label style={S.label}>Two-Factor Authentication</label>
                        <div style={{ ...S.row, borderBottom: 'none' }}>
                            <div>
                                <div style={S.rowLabel}>Enable 2FA</div>
                                <div style={S.rowSub}>Extra login verification</div>
                            </div>
                            <Switch
                                checked={user?.twoFactorAuth?.enabled || false}
                                onCheckedChange={toggle2FA}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Danger Zone */}
            <div style={S.dangerCard}>
                <div style={{ ...S.sectionTitle, color: '#ff6b6b' }}>Danger Zone</div>
                <p style={{ fontSize: 13, color: '#888', marginBottom: 16 }}>
                    Logging out will end your current session.
                </p>
                <button
                    onClick={logout}
                    className="cm-btn cm-btn-red"
                    style={{ width: 'auto', padding: '10px 24px' }}
                >
                    Logout
                </button>
            </div>
        </div>
    );
};

export default PlayerSettings;
