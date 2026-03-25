import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import "@/styles/chessmate.css";

const Login = () => {
    const [role, setRole] = useState("player");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [otp, setOtp] = useState("");
    const [step, setStep] = useState("credentials");
    const [loading, setLoading] = useState(false);
    const { login, user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from?.pathname || "/";

    useEffect(() => {
        if (user) navigate("/", { replace: true });
    }, [user, navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const loginOtp = step === "otp" ? otp : null;
            const result = await login(username, password, role, loginOtp);
            if (result.success) {
                if (result.requiresOtp) {
                    setStep("otp");
                    toast.success("OTP sent! Check your email.");
                } else {
                    toast.success("Welcome back!");
                    navigate(role === "player" ? "/player" : from, { replace: true });
                }
            } else {
                toast.error(result.message || "Login failed.");
            }
        } catch {
            toast.error("Connection error. Try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="cm-auth-screen">
            {/* Chess piece background decoration */}
            <div style={{
                position: 'fixed', inset: 0,
                backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(76,175,80,0.06) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(76,175,80,0.04) 0%, transparent 50%)',
                pointerEvents: 'none'
            }} />

            <div className="cm-auth-card">
                {/* Logo */}
                <div style={{ textAlign: 'center', marginBottom: 28 }}>
                    <div style={{
                        fontSize: 48, lineHeight: 1, marginBottom: 8
                    }}>♛</div>
                    <h1 className="cm-auth-title">Chessmate</h1>
                    <p className="cm-auth-subtitle">
                        {step === "credentials" ? "Sign in to your account" : "Enter the verification code"}
                    </p>
                </div>

                {/* Role Toggle */}
                {step === "credentials" && (
                    <div style={{
                        display: 'flex',
                        background: '#333',
                        borderRadius: 10,
                        padding: 4,
                        marginBottom: 24,
                        gap: 4
                    }}>
                        {["player", "admin"].map(r => (
                            <button
                                key={r}
                                type="button"
                                onClick={() => setRole(r)}
                                style={{
                                    flex: 1,
                                    padding: '9px 0',
                                    borderRadius: 7,
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontWeight: 700,
                                    fontSize: 13,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                    transition: 'all 0.15s',
                                    background: role === r ? '#4CAF50' : 'transparent',
                                    color: role === r ? '#fff' : '#888'
                                }}
                            >
                                {r}
                            </button>
                        ))}
                    </div>
                )}

                <form onSubmit={handleLogin}>
                    {step === "credentials" ? (
                        <>
                            <div className="cm-input-group">
                                <label className="cm-label">Username</label>
                                <input
                                    className="cm-input"
                                    placeholder="Enter your username"
                                    value={username}
                                    onChange={e => setUsername(e.target.value)}
                                    required
                                    autoComplete="username"
                                />
                            </div>
                            <div className="cm-input-group" style={{ marginBottom: 24 }}>
                                <label className="cm-label">Password</label>
                                <input
                                    className="cm-input"
                                    type="password"
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                />
                            </div>
                        </>
                    ) : (
                        <div className="cm-input-group" style={{ marginBottom: 24 }}>
                            <label className="cm-label">OTP Code</label>
                            <input
                                className="cm-input"
                                placeholder="Enter 6-digit OTP"
                                value={otp}
                                onChange={e => setOtp(e.target.value.toUpperCase())}
                                maxLength={6}
                                style={{ textAlign: 'center', fontSize: 22, fontWeight: 800, letterSpacing: 8 }}
                                required
                                autoComplete="one-time-code"
                            />
                            <p style={{ fontSize: 12, color: '#888', textAlign: 'center', marginTop: 8 }}>
                                Check your email or backend terminal for the OTP
                            </p>
                        </div>
                    )}

                    <button
                        type="submit"
                        className="cm-btn cm-btn-green"
                        disabled={loading}
                        style={{ opacity: loading ? 0.7 : 1 }}
                    >
                        {loading ? (
                            <span className="cm-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
                        ) : null}
                        {step === "credentials"
                            ? (role === "admin" ? "Send Admin OTP" : "Login")
                            : "Verify & Login"}
                    </button>

                    {step === "otp" && (
                        <button
                            type="button"
                            onClick={() => { setStep("credentials"); setOtp(""); }}
                            className="cm-btn"
                            style={{
                                marginTop: 10,
                                background: 'transparent',
                                border: '1.5px solid #3a3a3a',
                                color: '#888'
                            }}
                        >
                            ← Back
                        </button>
                    )}
                </form>

                {step === "credentials" && (
                    <p className="cm-auth-link">
                        Don't have an account? <Link to="/signup">Register</Link>
                    </p>
                )}
            </div>
        </div>
    );
};

export default Login;
