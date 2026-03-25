import { useState, useEffect } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useWebSocket } from "@/context/WebSocketContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";
import "@/styles/chessmate.css";

const navItems = [
    { title: "Home", url: "/player", exact: true },
    { title: "Game Center", url: "/player/games" },
    { title: "Tournaments", url: "/player/tournaments" },
    { title: "Friends", url: "/player/social" },
    { title: "Analytics", url: "/player/analytics" },
    { title: "Profile", url: "/player/profile" },
    { title: "Settings", url: "/player/settings" },
];

function CMSidebar({ open, onClose, isMobile }) {
    const { logout, user } = useAuth();
    const loc = useLocation();

    return (
        <>
            {/* Overlay for mobile only */}
            {isMobile && open && (
                <div
                    onClick={onClose}
                    style={{
                        position: 'fixed', inset: 0,
                        background: 'rgba(0,0,0,0.65)',
                        zIndex: 99
                    }}
                />
            )}

            <aside style={{
                position: 'fixed',
                left: 0, top: 0, bottom: 0,
                width: 220,
                background: '#222',
                zIndex: 100,
                display: 'flex',
                flexDirection: 'column',
                borderRight: '1px solid #333',
                transform: open ? 'translateX(0)' : 'translateX(-100%)',
                transition: 'transform 0.25s ease',
            }}>
                {/* Logo */}
                <div style={{
                    padding: '24px 20px 20px',
                    borderBottom: '1px solid #333',
                }}>
                    <span style={{ fontSize: 22, fontWeight: 900, color: '#4CAF50', letterSpacing: -0.5 }}>
                        Chessmate
                    </span>
                </div>

                {/* Nav */}
                <nav style={{ flex: 1, padding: '12px 0', overflowY: 'auto' }}>
                    {navItems.map(item => {
                        const isActive = item.exact
                            ? loc.pathname === item.url
                            : loc.pathname.startsWith(item.url);
                        return (
                            <NavLink
                                key={item.url}
                                to={item.url}
                                onClick={onClose}
                            style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    padding: '11px 20px',
                                    color: isActive ? '#4CAF50' : '#aaa',
                                    textDecoration: 'none',
                                    fontWeight: isActive ? 700 : 500,
                                    fontSize: 14,
                                    background: isActive ? 'rgba(76,175,80,0.12)' : 'transparent',
                                    borderRight: isActive ? '3px solid #4CAF50' : '3px solid transparent',
                                    transition: 'all 0.15s',
                                }}
                            >
                                {item.title}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* User Footer */}
                <div style={{
                    padding: '16px 20px',
                    borderTop: '1px solid #333',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                            width: 34, height: 34, borderRadius: '50%',
                            background: '#4CAF50', display: 'flex',
                            alignItems: 'center', justifyContent: 'center',
                            fontSize: 14, fontWeight: 800, color: '#fff', flexShrink: 0
                        }}>
                            {(user?.username?.[0] || 'P').toUpperCase()}
                        </div>
                        <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>
                                {user?.username || 'Player'}
                            </div>
                            <div style={{ fontSize: 11, color: '#4CAF50' }}>
                                {user?.elo || 1200} ELO
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={logout}
                        title="Logout"
                        style={{
                            background: 'none', border: '1px solid #c62828',
                            color: '#c62828', borderRadius: 8, padding: '6px 10px',
                            cursor: 'pointer', fontSize: 12, fontWeight: 700,
                            transition: 'all 0.15s'
                        }}
                    >
                        Out
                    </button>
                </div>
            </aside>
        </>
    );
}

export function PlayerLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const isMobile = useIsMobile();
    const { subscribe, emit } = useWebSocket();
    const navigate = useNavigate();

    // On desktop, sidebar is always visible
    const desktopSidebarOpen = !isMobile;

    // Listen for challenges globally
    useEffect(() => {
        const unsubChallenge = subscribe('receive_challenge', (data) => {
            toast(
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontWeight: 'bold' }}>⚔️ Challenge from {data.fromUsername}</div>
                    <div style={{ fontSize: '13px', color: '#888' }}>{data.timeControl}</div>
                </div>, 
                {
                    action: {
                        label: "Accept",
                        onClick: () => {
                            emit('accept_challenge', {
                                fromUserId: data.fromUserId,
                                toUserId: data.toUserId,
                                fromUsername: data.fromUsername,
                                toUsername: data.toUsername,
                                timeControl: data.timeControl
                            });
                        }
                    },
                    duration: 15000,
                }
            );
        });

        const unsubMatch = subscribe('match_found', (data) => {
            toast.success("Match started! Loading board...");
            // Redirect to Game Center where the socket there automatically picks up the match
            // We pass state so game center can auto-open it
            navigate('/player/games', { state: { autoResumeId: data.gameId, gameInfo: data.game } });
        });

        return () => {
             unsubChallenge();
             unsubMatch();
        };
    }, [subscribe, emit, navigate]);

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: '#1a1a1a' }}>
            <CMSidebar
                open={isMobile ? sidebarOpen : true}
                onClose={() => setSidebarOpen(false)}
                isMobile={isMobile}
            />

            {/* Main Content */}
            <main style={{
                flex: 1,
                marginLeft: isMobile ? 0 : 220,
                minHeight: '100vh',
                overflowY: 'auto',
                background: '#1a1a1a',
            }}>
                {/* Mobile Top Bar */}
                {isMobile && (
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '12px 16px',
                        background: '#222',
                        borderBottom: '1px solid #333',
                        position: 'sticky', top: 0, zIndex: 50
                    }}>
                        <button
                            onClick={() => setSidebarOpen(true)}
                            style={{
                                background: 'none', border: 'none', color: '#fff',
                                fontSize: 24, cursor: 'pointer', padding: 4, lineHeight: 1
                            }}
                        >
                            ☰
                        </button>
                        <span style={{ fontSize: 18, fontWeight: 900, color: '#4CAF50' }}>Chessmate</span>
                    </div>
                )}

                {/* Page content */}
                <Outlet />
            </main>
        </div>
    );
}
