import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import "@/styles/chessmate.css";

const getPasswordStrength = (password) => {
    if (!password) return { level: 0, label: "", color: "" };
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    const levels = [
        { level: 0, label: "", color: "" },
        { level: 25, label: "Weak", color: "#f44336" },
        { level: 50, label: "Fair", color: "#ff9800" },
        { level: 75, label: "Good", color: "#cddc39" },
        { level: 100, label: "Strong", color: "#4CAF50" },
    ];
    return levels[score];
};

const SignUp = () => {
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [otp, setOtp] = useState(["", "", "", "", "", ""]);
    const [step, setStep] = useState(1);
    const [userId, setUserId] = useState(null);
    const [role, setRole] = useState("player");
    const [loading, setLoading] = useState(false);
    const [timer, setTimer] = useState(0);
    const { register, verifyOtp, resendOtp, user } = useAuth();
    const navigate = useNavigate();

    const passwordStrength = getPasswordStrength(password);

    useEffect(() => {
        let interval;
        if (timer > 0) interval = setInterval(() => setTimer(t => t - 1), 1000);
        return () => clearInterval(interval);
    }, [timer]);

    useEffect(() => {
        if (user) navigate("/", { replace: true });
    }, [user, navigate]);

    const handleRegister = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            toast.error("Passwords do not match.");
            return;
        }
        setLoading(true);
        const result = await register(username, email, phone, password, role);
        setLoading(false);
        if (result.success) {
            if (role === "admin") {
                toast.success("Admin account created! Please login.");
                navigate("/login", { replace: true });
            } else {
                setUserId(result.userId);
                setStep(2);
                toast.success("Account created! Check your email for OTP.");
            }
        } else {
            toast.error(result.message || "Registration failed.");
        }
    };

    const handleOtpChange = (index, value) => {
        if (value.length > 1) value = value.slice(-1);
        const newOtp = [...otp];
        newOtp[index] = value.toUpperCase();
        setOtp(newOtp);
        if (value && index < 5) document.getElementById(`otp-${index + 1}`)?.focus();
    };

    const handleOtpKeyDown = (index, e) => {
        if (e.key === "Backspace" && !otp[index] && index > 0) {
            document.getElementById(`otp-${index - 1}`)?.focus();
        }
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        const fullOtp = otp.join("");
        if (fullOtp.length < 6) { toast.error("Enter the complete OTP."); return; }
        setLoading(true);
        const result = await verifyOtp(userId, fullOtp);
        setLoading(false);
        if (result.success) {
            toast.success("Account verified! Please login.");
            navigate("/login");
        } else {
            toast.error(result.message || "Invalid OTP.");
            setOtp(["", "", "", "", "", ""]);
            document.getElementById("otp-0")?.focus();
        }
    };

    const handleResend = async () => {
        if (timer > 0) return;
        const result = await resendOtp(email, phone);
        if (result.success) {
            toast.success("OTP resent.");
            setTimer(60);
            setOtp(["", "", "", "", "", ""]);
            setTimeout(() => document.getElementById("otp-0")?.focus(), 100);
        } else {
            toast.error(result.message || "Failed to resend OTP.");
        }
    };

    return (
        <div className="cm-auth-screen">
            <div style={{
                position: 'fixed', inset: 0,
                backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(76,175,80,0.06) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(76,175,80,0.04) 0%, transparent 50%)',
                pointerEvents: 'none'
            }} />

            <div className="cm-auth-card" style={{ maxWidth: step === 1 ? 440 : 380 }}>
                <div style={{ textAlign: 'center', marginBottom: 24 }}>
                    <div style={{ fontSize: 44, lineHeight: 1, marginBottom: 8 }}>♛</div>
                    <h1 className="cm-auth-title">Chessmate</h1>
                    <p className="cm-auth-subtitle">
                        {step === 1 ? "Create your account" : "Verify your email"}
                    </p>
                </div>

                {/* Role Toggle — step 1 only */}
                {step === 1 && (
                    <div style={{
                        display: 'flex', background: '#333', borderRadius: 10,
                        padding: 4, marginBottom: 20, gap: 4
                    }}>
                        {["player", "admin"].map(r => (
                            <button
                                key={r}
                                type="button"
                                onClick={() => setRole(r)}
                                style={{
                                    flex: 1, padding: '9px 0', borderRadius: 7, border: 'none',
                                    cursor: 'pointer', fontWeight: 700, fontSize: 13,
                                    textTransform: 'uppercase', letterSpacing: '0.5px',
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

                {step === 1 ? (
                    <form onSubmit={handleRegister}>
                        <div className="cm-input-group">
                            <label className="cm-label">Username</label>
                            <input className="cm-input" placeholder="Choose a username"
                                value={username} onChange={e => setUsername(e.target.value)} required />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                            <div className="cm-input-group">
                                <label className="cm-label">Email</label>
                                <input className="cm-input" type="email" placeholder="you@email.com"
                                    value={email} onChange={e => setEmail(e.target.value)} required />
                            </div>
                            <div className="cm-input-group">
                                <label className="cm-label">Phone</label>
                                <input className="cm-input" placeholder="+1 (555) 000"
                                    value={phone} onChange={e => setPhone(e.target.value)} required />
                            </div>
                        </div>

                        <div className="cm-input-group">
                            <label className="cm-label">Password</label>
                            <input className="cm-input" type="password" placeholder="Create password"
                                value={password} onChange={e => setPassword(e.target.value)} required />
                            {/* Password Strength Bar */}
                            {password && (
                                <div style={{ marginTop: 8 }}>
                                    <div className="cm-strength-bar">
                                        <div
                                            className="cm-strength-fill"
                                            style={{
                                                width: `${passwordStrength.level}%`,
                                                backgroundColor: passwordStrength.color
                                            }}
                                        />
                                    </div>
                                    <span style={{ fontSize: 11, color: passwordStrength.color, fontWeight: 600 }}>
                                        {passwordStrength.label}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="cm-input-group" style={{ marginBottom: 24 }}>
                            <label className="cm-label">Confirm Password</label>
                            <input className="cm-input" type="password" placeholder="Confirm password"
                                value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required
                                style={{
                                    borderColor: confirmPassword && password !== confirmPassword
                                        ? '#c62828' : undefined
                                }}
                            />
                        </div>

                        <button type="submit" className="cm-btn cm-btn-green"
                            disabled={loading} style={{ opacity: loading ? 0.7 : 1 }}>
                            {loading ? <span className="cm-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : null}
                            Register
                        </button>

                        <p className="cm-auth-link">
                            Already have an account? <Link to="/login">Login</Link>
                        </p>
                    </form>
                ) : (
                    <form onSubmit={handleVerify}>
                        <p style={{ color: '#888', fontSize: 13, textAlign: 'center', marginBottom: 20 }}>
                            Enter the 6-digit code sent to your email
                        </p>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 24 }}>
                            {otp.map((digit, index) => (
                                <input
                                    key={index}
                                    id={`otp-${index}`}
                                    type="text"
                                    maxLength={1}
                                    value={digit}
                                    onChange={e => handleOtpChange(index, e.target.value)}
                                    onKeyDown={e => handleOtpKeyDown(index, e)}
                                    style={{
                                        width: 44, height: 52, textAlign: 'center',
                                        fontSize: 22, fontWeight: 800,
                                        background: '#333', border: '2px solid',
                                        borderColor: digit ? '#4CAF50' : '#3a3a3a',
                                        borderRadius: 10, color: '#fff', outline: 'none'
                                    }}
                                    required
                                />
                            ))}
                        </div>

                        <div style={{ textAlign: 'center', marginBottom: 20 }}>
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={timer > 0}
                                style={{
                                    background: 'none', border: 'none', fontSize: 13,
                                    color: timer > 0 ? '#666' : '#4CAF50',
                                    cursor: timer > 0 ? 'default' : 'pointer',
                                    fontWeight: 600
                                }}
                            >
                                {timer > 0 ? `Resend in ${timer}s` : "Resend OTP"}
                            </button>
                        </div>

                        <button type="submit" className="cm-btn cm-btn-green"
                            disabled={loading} style={{ opacity: loading ? 0.7 : 1 }}>
                            {loading ? <span className="cm-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : null}
                            Verify Account
                        </button>

                        <button type="button" onClick={() => setStep(1)} className="cm-btn"
                            style={{ marginTop: 10, background: 'transparent', border: '1.5px solid #3a3a3a', color: '#888' }}>
                            ← Back
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default SignUp;
