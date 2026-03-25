import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Gamepad2, Play, Computer, History, Zap, User, Sword, Trophy, RefreshCw, RotateCcw, MessageSquare, Send, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useWebSocket } from "@/context/WebSocketContext";
import { useAuth } from "@/context/AuthContext";
import { Chess } from 'chess.js';
import { Chessboard } from "react-chessboard";
import { getBoardStyle } from "@/lib/board-styles";
import "@/styles/chessmate.css";

const PIECES_MAP = {
    'p': '♟',
    'n': '♞',
    'b': '♝',
    'r': '♜',
    'q': '♛',
    'k': '♚'
};

const PlayerGameCenter = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { socket, connected, emit } = useWebSocket();
    const { user } = useAuth();
    console.log('[DEBUG] Game Center Mounting. User:', user?.username, 'Socket:', socket?.id);

    // Use ref to keep track of latest game state for socket listeners
    const gameRef = useRef(null);
    try {
        if (!gameRef.current) gameRef.current = new Chess();
    } catch (e) {
        console.error('[CRITICAL] Chess engine failed to initialize:', e);
    }

    // UI State
    const [view, setView] = useState('lobby'); // lobby, matchmaking, playing, analysis
    const [gameMode, setGameMode] = useState(null); // 'online', 'computer'
    const [difficulty, setDifficulty] = useState('Novice');

    // Keep refs in sync with state for keyboard handler
    const setViewSynced = (v) => { viewRef.current = v; setView(v); };
    const setGameModeSynced = (m) => { gameModeRef.current = m; setGameMode(m); };
    const setMoveFromSynced = (s) => { moveFromRef.current = s; setMoveFrom(s); };
    const setCursorSynced = (s) => { cursorRef.current = s; setCursorSquare(s); };
    const setOrientationSynced = (o) => { orientationRef.current = typeof o === 'function' ? o(orientationRef.current) : o; setOrientation(typeof o === 'function' ? o(orientationRef.current) : o); };

    // Game State
    const [fen, setFen] = useState('start');
    const [turn, setTurn] = useState('w');
    const [moveHistory, setMoveHistory] = useState([]);
    const [lastMoveSquares, setLastMoveSquares] = useState({});
    const [optionSquares, setOptionSquares] = useState({});
    const [rightClickedSquares, setRightClickedSquares] = useState({});
    const [hintSquares, setHintSquares] = useState({});
    const [playerColor, setPlayerColor] = useState('white');
    const [gameId, setGameId] = useState(null);
    const [orientation, setOrientation] = useState('white');
    const [opponent, setOpponent] = useState(null);
    const [gameOver, setGameOver] = useState(null);
    const [moveFrom, setMoveFrom] = useState('');
    const [moveTo, setMoveTo] = useState(null);
    const [showHint, setShowHint] = useState(false);
    const [activeMatches, setActiveMatches] = useState([]);
    const [hoveredOrigin, setHoveredOrigin] = useState(null);
    const [capturedPieces, setCapturedPieces] = useState({ w: [], b: [] });
    const [messages, setMessages] = useState([]);
    const [chatInput, setChatInput] = useState("");
    const [drawOfferedBy, setDrawOfferedBy] = useState(null); // 'white', 'black', or null
    const [completedGames, setCompletedGames] = useState([]);
    const [customArrows, setCustomArrows] = useState([]);
    const [syncToggle, setSyncToggle] = useState(false); // Used to force board refresh
    const [movePulse, setMovePulse] = useState(false); // UI effect for moves

    // ── Keyboard Cursor State ──────────────────────────────────────────────────
    // cursorSquare: the square the keyboard cursor is on, e.g. 'e2'
    const [cursorSquare, setCursorSquare] = useState(null);
    const [showKeyboardHint, setShowKeyboardHint] = useState(false);

    // Refs so keyboard handler always reads LATEST values (fixes stale closure)
    const cursorRef = useRef(null);
    const moveFromRef = useRef('');
    const viewRef = useRef('lobby');
    const playerColorRef = useRef('white');
    const orientationRef = useRef('white');
    const gameModeRef = useRef(null);
    const gameOverRef = useRef(null);
    const gameStartingRef = useRef(false);
    // Function refs — so the keyboard handler (registered once) always calls the latest version
    const makeMoveRef = useRef(null);
    const getMoveOptionsRef = useRef(null);
    const optionSquaresRef = useRef({});

    // Timer State
    const [whiteTime, setWhiteTime] = useState(600);
    const [blackTime, setBlackTime] = useState(600);
    const [timerActive, setTimerActive] = useState(false);

    const [activeGames, setActiveGames] = useState([]);
    const [gameStarting, setGameStarting] = useState(false);
    const [startMessage, setStartMessage] = useState("BATTLE START");

    const START_PHRASES = [
        "BATTLE START",
        "CHESS MASTER",
        "TIME TO CLIMB",
        "CHECKMATE READY",
        "VICTORY AWAITS"
    ];

    // ── Square ↔ File/Rank helpers ─────────────────────────────────────────────
    const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const squareToCoords = (sq) => ({ file: FILES.indexOf(sq[0]), rank: parseInt(sq[1]) - 1 });
    const coordsToSquare = (file, rank) => FILES[file] + (rank + 1);

    // Material calculation logic
    const calculateMaterial = (color) => {
        const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
        const myCaptured = capturedPieces[color] || [];
        const oppColor = color === 'w' ? 'b' : 'w';
        const oppCaptured = capturedPieces[oppColor] || [];

        const myScore = myCaptured.reduce((sum, p) => sum + (values[p] || 0), 0);
        const oppScore = oppCaptured.reduce((sum, p) => sum + (values[p] || 0), 0);

        const diff = myScore - oppScore;
        return diff > 0 ? `+${diff}` : (diff < 0 ? diff : "");
    };

    console.log('[RENDER] Current Board FEN:', fen);

    // Atomic Game Update Helper
    const updateGame = (newChessInstance) => {
        // Update the ref source of truth
        gameRef.current = newChessInstance;

        // Update states to trigger UI re-renders
        const newFen = newChessInstance.fen();
        const newTurn = newChessInstance.turn();
        const history = newChessInstance.history({ verbose: true });

        console.log('[SYNC] 🔄 Updating Game State to Position:', newFen);

        setFen(newFen);
        setTurn(newTurn);
        setMoveHistory(history);
        setSyncToggle(prev => !prev);

        // Trigger UI Pulse effect
        setMovePulse(true);
        setTimeout(() => setMovePulse(false), 600);

        // Update last move highlights
        if (history.length > 0) {
            const lastMove = history[history.length - 1];
            setLastMoveSquares({
                [lastMove.from]: { backgroundColor: "rgba(249, 240, 110, 0.4)" },
                [lastMove.to]: { backgroundColor: "rgba(249, 240, 110, 0.4)" }
            });
        } else {
            setLastMoveSquares({});
        }

        // Calculate captured pieces
        const captured = { w: [], b: [] };
        history.forEach(m => {
            if (m.captured) {
                const capturedColor = m.color === 'w' ? 'b' : 'w';
                captured[capturedColor].push(m.captured);
            }
        });
        setCapturedPieces(captured);

        // Check game over
        checkGameOver(newChessInstance);

        // Play sounds
        if (history.length > 0) {
            const lastMove = history[history.length - 1];
            let soundUrl = 'https://images.chesscomfiles.com/chess-themes/sounds/_common/move-self.mp3';
            if (newChessInstance.inCheck()) {
                soundUrl = 'https://images.chesscomfiles.com/chess-themes/sounds/_common/move-check.mp3';
            } else if (lastMove.captured) {
                soundUrl = 'https://images.chesscomfiles.com/chess-themes/sounds/_common/capture.mp3';
            }

            if (user?.settings?.sounds !== false) {
                try {
                    const audio = new Audio(soundUrl);
                    audio.play().catch(() => { });
                } catch (e) { }
            }
        }

        // Auto-scroll
        setTimeout(() => {
            const el = document.getElementById('move-history-container');
            if (el) el.scrollTop = el.scrollHeight;
        }, 100);
    };

    // Timer Logic
    useEffect(() => {
        let interval;
        if (timerActive && !gameOver && view === 'playing') {
            interval = setInterval(() => {
                const currentTurn = gameRef.current.turn();
                // Timer implementation
                if (currentTurn === 'w') {
                    setWhiteTime(prev => {
                        if (prev <= 0) {
                            setGameOver({ reason: 'time', winner: 'black' });
                            setTimerActive(false);
                            return 0;
                        }
                        return prev - 1;
                    });
                } else {
                    setBlackTime(prev => {
                        if (prev <= 0) {
                            setGameOver({ reason: 'time', winner: 'white' });
                            setTimerActive(false);
                            return 0;
                        }
                        return prev - 1;
                    });
                }
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [timerActive, gameOver, view]);

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    // Auto-resume from global challenge accept
    useEffect(() => {
        if (location.state?.autoResumeId && location.state?.gameInfo && user) {
            resumeGame(location.state.gameInfo);
            // Clear the state so refreshing doesn't automatically drop us back in if we finished the game
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state, user]);

    // Fetch active and completed games on load
    useEffect(() => {
        const fetchGames = async () => {
            if (!user?._id) return;
            try {
                // Active Games
                const activeRes = await fetch(`/api/games?status=playing&limit=5&participant=${user._id}`);
                if (activeRes.ok) {
                    const data = await activeRes.json();
                    setActiveGames(data.games || []);
                }

                // Completed Games
                const completedRes = await fetch(`/api/games?status=finished&limit=10&participant=${user._id}`);
                if (completedRes.ok) {
                    const data = await completedRes.json();
                    setCompletedGames(data.games || []);
                }
            } catch (e) {
                console.error("Failed to fetch games", e);
            }
        };
        fetchGames();
        // Refresh every 30s
        const interval = setInterval(fetchGames, 30000);
        return () => clearInterval(interval);
    }, [user?._id]);

    // Socket Event Listeners
    useEffect(() => {
        if (!socket) return;

        socket.on('match_found', (data) => {
            console.log('Match found!', data);
            setGameId(data.gameId);
            setOrientation(data.color);
            setPlayerColor(data.color);
            setOpponent(data.opponent); // Now full object from server
            setGameMode('online');

            // Reset game board
            const newGame = new Chess();
            updateGame(newGame);

            setWhiteTime(600);
            setBlackTime(600);
            setTimerActive(false);

            // Trigger Game Start Animation
            const randomPhrase = START_PHRASES[Math.floor(Math.random() * START_PHRASES.length)];
            setStartMessage(randomPhrase);
            setGameStarting(true);
            setTimeout(() => {
                setGameStarting(false);
                setTimerActive(true);
            }, 1000);

            setView('playing');
            setMessages([]); // Clear chat on new game
            setDrawOfferedBy(null);
            toast.success(`Match found! You are playing ${data.color}.`);
        });

        socket.on('chat_message', (msg) => {
            setMessages(prev => [...prev, msg]);
        });

        socket.on('draw_offered', ({ color }) => {
            setDrawOfferedBy(color);
            if (color !== orientation) {
                toast("Opponent offers a draw", {
                    action: {
                        label: "Accept",
                        onClick: acceptDraw
                    }
                });
            }
        });

        socket.on('draw_rejected', () => {
            setDrawOfferedBy(null);
            toast.info("Draw offer declined.");
        });

        socket.on('game_move', (data) => {
            console.log('[SOCKET] 📦 Real-time move received:', data);

            // Sync with the server's authoritative board state
            if (data.pgn || data.fen) {
                const syncGame = new Chess();
                try {
                    if (data.pgn) {
                        syncGame.loadPgn(data.pgn);
                    } else {
                        syncGame.loadFen(data.fen);
                    }

                    // Only update if it's actually a new position to prevent flickering
                    if (syncGame.fen() !== gameRef.current.fen()) {
                        console.log('[LOCAL] 🔄 Syncing opponent move...');
                        updateGame(syncGame);
                    }
                } catch (e) {
                    console.error('[SOCKET] ❌ Sync error:', e);
                }
            }
        });

        socket.on('game_state', (data) => {
            console.log('[SOCKET] 🛡️ Game state received:', data);
            const syncGame = new Chess();
            if (data.pgn) {
                syncGame.loadPgn(data.pgn);
            } else if (data.fen) {
                syncGame.loadFen(data.fen);
            }
            updateGame(syncGame);
            setTimerActive(true);
        });

        socket.on('game_over', (data) => {
            setGameOver(data);
            setTimerActive(false);
            toast.info(`Game Over: ${data.reason}. Winner: ${data.winner}`);
        });

        socket.on('matchmaking_joined', () => {
            setView('matchmaking');
        });

        // Ensure we are in the room if we have a gameId
        if (gameId && view === 'playing') {
            console.log('[SOCKET] 🟢 Auto-joining room:', gameId);
            emit('join_game', { gameId, userId: user?._id });
        }

        return () => {
            socket.off('match_found');
            socket.off('game_move');
            socket.off('game_state');
            socket.off('game_over');
            socket.off('matchmaking_joined');
            socket.off('chat_message');
            socket.off('draw_offered');
            socket.off('draw_rejected');
        };
    }, [socket, gameId, orientation, view]);

    // Explicitly join room on ID change (Double layer security)
    useEffect(() => {
        if (socket && gameId && view === 'playing') {
            console.log('[SOCKET] 📣 Explicitly joining game channel:', gameId);
            emit('join_game', { gameId, userId: user?._id });
        }
    }, [socket, gameId, view]);

    // Matchmaking Functions
    const startMatchmaking = () => {
        if (!connected) {
            toast.error("Not connected to server!");
            return;
        }
        emit('join_matchmaking', {
            userId: user._id,
            username: user.username,
            timeControl: user?.settings?.timeControl || '10+0',
            elo: user.elo || 1200
        });
    };

    const resumeGame = (gameData) => {
        const gid = gameData._id || gameData.id;
        setGameId(gid);
        setGameMode('online');
        // Determine orientation
        const isWhite = (typeof gameData.white === 'object') ? gameData.white._id === user._id : gameData.white === user._id;
        const color = isWhite ? 'white' : 'black';
        setOrientation(color);
        setPlayerColor(color);
        setOpponent(isWhite ? gameData.black : gameData.white);

        // Request full state from server
        emit('join_game_room', { gameId: gid });
        setView('playing');
        toast.info("Resuming battle...");
    };

    // Auto-trigger computer move when turn changes
    useEffect(() => {
        if (gameMode === 'computer' && !gameOver && !gameStarting && view === 'playing') {
            const pColor = playerColor.charAt(0);
            if (gameRef.current.turn() !== pColor) {
                // Engine's turn - trigger logic
                const timer = setTimeout(triggerComputerMove, 800);
                return () => clearTimeout(timer);
            } else {
                // User's turn - light up their pieces subtly
                const ownPieces = {};
                const board = gameRef.current.board();
                for (let r = 0; r < 8; r++) {
                    for (let c = 0; c < 8; c++) {
                        const p = board[r][c];
                        if (p && p.color === pColor) {
                            const sq = String.fromCharCode(97 + c) + (8 - r);
                            ownPieces[sq] = {
                                boxShadow: 'inset 0 0 10px rgba(99, 102, 241, 0.4)',
                                background: 'rgba(99, 102, 241, 0.05)'
                            };
                        }
                    }
                }
                setHintSquares(ownPieces);
            }
        } else {
            setHintSquares({});
        }
    }, [turn, gameMode, gameOver, gameStarting, view, playerColor]);

    const cancelMatchmaking = () => {
        emit('cancel_matchmaking', { userId: user._id });
        setView('lobby');
    };

    // ── Keyboard Navigation System ─────────────────────────────────────────────
    // Keep refs in sync with state so the keyboard handler always reads fresh values
    useEffect(() => { cursorRef.current = cursorSquare; }, [cursorSquare]);
    useEffect(() => { moveFromRef.current = moveFrom; }, [moveFrom]);
    useEffect(() => { viewRef.current = view; }, [view]);
    useEffect(() => { playerColorRef.current = playerColor; }, [playerColor]);
    useEffect(() => { orientationRef.current = orientation; }, [orientation]);
    useEffect(() => { gameModeRef.current = gameMode; }, [gameMode]);
    useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
    useEffect(() => { gameStartingRef.current = gameStarting; }, [gameStarting]);
    // Keep function refs up to date (updated every render, so handler always has latest)
    useEffect(() => { makeMoveRef.current = makeMove; });
    useEffect(() => { getMoveOptionsRef.current = getMoveOptions; });

    // Initialize cursor when entering playing view
    useEffect(() => {
        if (view === 'playing' && !gameStarting) {
            const startSq = playerColor === 'white' ? 'e2' : 'e7';
            cursorRef.current = startSq;
            setCursorSquare(startSq);
        } else if (view !== 'playing') {
            cursorRef.current = null;
            setCursorSquare(null);
        }
    }, [view, gameStarting, playerColor]);

    // Single stable keyboard handler — registered ONCE, reads from refs
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Only active during playing view
            if (viewRef.current !== 'playing') return;
            // Don't hijack keyboard when typing in chat
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            // Read all live values from refs (never stale)
            const cursor = cursorRef.current;
            const fromSq = moveFromRef.current;
            const pColor = playerColorRef.current.charAt(0);
            const isFlipped = orientationRef.current === 'black';
            const isMyTurn = gameRef.current?.turn() === pColor;

            // ── F = Flip Board ──
            if (e.key === 'f' || e.key === 'F') {
                const next = orientationRef.current === 'white' ? 'black' : 'white';
                orientationRef.current = next;
                setOrientation(next);
                toast.info(`Board flipped — now showing ${next}`, { id: 'flip', duration: 800 });
                return;
            }

            // ── R = Resign ──
            if ((e.key === 'r' || e.key === 'R') && !gameOverRef.current) {
                resignGame();
                return;
            }

            // ── Escape = Deselect ──
            if (e.key === 'Escape') {
                if (fromSq) {
                    moveFromRef.current = '';
                    setMoveFrom('');
                    setOptionSquares({});
                    setCustomArrows([]);
                    toast.info('Deselected', { id: 'desel', duration: 600 });
                }
                return;
            }

            // ── ? = Toggle keyboard help ──
            if (e.key === '?') {
                setShowKeyboardHint(prev => !prev);
                return;
            }

            // ── Arrow Keys = Move cursor ──
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault();

                const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
                const current = cursor || (playerColorRef.current === 'white' ? 'e2' : 'e7');
                let file = FILES.indexOf(current[0]);
                let rank = parseInt(current[1]) - 1;

                if (e.key === 'ArrowUp') rank = isFlipped ? rank - 1 : rank + 1;
                if (e.key === 'ArrowDown') rank = isFlipped ? rank + 1 : rank - 1;
                if (e.key === 'ArrowLeft') file = isFlipped ? file + 1 : file - 1;
                if (e.key === 'ArrowRight') file = isFlipped ? file - 1 : file + 1;

                file = Math.max(0, Math.min(7, file));
                rank = Math.max(0, Math.min(7, rank));

                const newSq = FILES[file] + (rank + 1);
                cursorRef.current = newSq;
                setCursorSquare(newSq);

                // Auto-preview moves when cursor lands on own piece (no piece selected yet)
                if (isMyTurn && !fromSq) {
                    const piece = gameRef.current?.get(newSq);
                    if (piece && piece.color === pColor) {
                        getMoveOptionsRef.current?.(newSq);
                    } else {
                        // Only clear if we aren't hovering a valid target of an already active selection
                        // This allows "Sticky Paths"
                        const currentOptions = optionSquaresRef.current || {};
                        if (!currentOptions[newSq]) {
                            setOptionSquares({});
                            setCustomArrows([]);
                        }
                    }
                }
                return;
            }

            // ── Enter / Space = Select piece OR execute move ──
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!cursor || gameOverRef.current || gameStartingRef.current) return;

                if (!isMyTurn) {
                    toast.error(
                        gameModeRef.current === 'computer' ? 'Wait for the engine to move!' : "It's not your turn!",
                        { id: 'not-turn', duration: 1200 }
                    );
                    return;
                }

                if (!fromSq) {
                    // ── Phase 1: SELECT a piece ──
                    const piece = gameRef.current?.get(cursor);
                    if (piece && piece.color === pColor) {
                        moveFromRef.current = cursor;
                        setMoveFrom(cursor);
                        const found = getMoveOptionsRef.current?.(cursor);
                        if (found) {
                            toast.success(
                                `♟ ${cursor.toUpperCase()} selected — navigate with arrows, press Enter to move`,
                                { id: 'kb-select', duration: 2500, position: 'top-center' }
                            );
                        } else {
                            toast.warning('This piece has no legal moves!', { id: 'no-moves' });
                            moveFromRef.current = '';
                            setMoveFrom('');
                            setCustomArrows([]);
                        }
                    } else {
                        // Give a helpful message showing where the cursor actually is
                        const pieceAtCursor = gameRef.current?.get(cursor);
                        if (pieceAtCursor) {
                            toast.error(`That's your opponent's piece on ${cursor.toUpperCase()}!`, { id: 'no-piece', duration: 1500 });
                        } else {
                            toast.info(`${cursor.toUpperCase()} is empty — use ↑↓←→ to navigate to your piece`, { id: 'no-piece', duration: 1500 });
                        }
                    }
                } else {
                    // ── Phase 2: MOVE to cursor square ──
                    if (cursor === fromSq) {
                        // Pressed Enter on same square = deselect
                        moveFromRef.current = '';
                        setMoveFrom('');
                        setOptionSquares({});
                        setCustomArrows([]);
                        return;
                    }

                    const success = makeMoveRef.current?.({ from: fromSq, to: cursor, promotion: 'q' });
                    if (success) {
                        moveFromRef.current = '';
                        setMoveFrom('');
                        setOptionSquares({});
                        setCustomArrows([]);
                        // The toast logic for makeMove is handled within the makeMove function itself.
                        // This call site just needs to know if the move was successful.
                        toast.success(`✓ Moved ${fromSq.toUpperCase()} → ${cursor.toUpperCase()}`, { id: 'kb-move', duration: 1000 });
                    } else {
                        // Maybe they navigated to another own piece — switch selection
                        const piece = gameRef.current?.get(cursor);
                        if (piece && piece.color === pColor) {
                            moveFromRef.current = cursor;
                            setMoveFrom(cursor);
                            getMoveOptionsRef.current?.(cursor);
                            toast.info(`Switched to ${cursor.toUpperCase()}`, { id: 'kb-switch', duration: 1000 });
                        } else {
                            toast.error(`Can't move there! Choose a highlighted square.`, { id: 'kb-invalid', duration: 1200 });
                        }
                    }
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // ← Empty deps: registered once, reads everything via refs

    // Helper function to get legal moves for a square
    const getMoveOptions = (square) => {
        const moves = gameRef.current.moves({
            square,
            verbose: true,
        });

        if (moves.length === 0) {
            setOptionSquares({});
            setCustomArrows([]);
            return false;
        }

        const newSquares = {};

        moves.forEach((move) => {
            const isCapture = gameRef.current.get(move.to) && gameRef.current.get(move.to).color !== gameRef.current.get(square).color;
            newSquares[move.to] = {
                background: isCapture 
                    ? "transparent" 
                    : "radial-gradient(circle, rgba(0,0,0,.1) 25%, transparent 25%)",
                borderRadius: isCapture ? "0" : "50%",
                ...(isCapture ? { boxShadow: "inset 0 0 0 5px rgba(0,0,0,.1)" } : {})
            };
        });

        // Highlight the selected piece slightly
        newSquares[square] = {
            backgroundColor: "rgba(255, 255, 0, 0.4)",
        };

        setOptionSquares(newSquares);
        optionSquaresRef.current = newSquares;
        setCustomArrows([]);
        return true;
    };

    // Get check square highlighting
    const getCheckSquare = () => {
        if (!gameRef.current.inCheck()) return {};

        const squares = {};
        const board = gameRef.current.board();

        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                const piece = board[i][j];
                if (piece && piece.type === 'k' && piece.color === gameRef.current.turn()) {
                    const files = 'abcdefgh';
                    const square = files[j] + (8 - i);
                    squares[square] = {
                        background: "radial-gradient(circle, rgba(255, 0, 0, 0.6) 50%, transparent 50%)",
                    };
                }
            }
        }
        return squares;
    };

    const onMouseOverSquare = (square) => {
        // Disabled sticky magic paths to match chess.com
    };

    const onMouseOutSquare = () => {
        // Disabled sticky magic paths to match chess.com
    };

    // Handle square click for move selection
    const onSquareClick = (square) => {
        if (gameOver || gameStarting) return;

        const currentTurn = gameRef.current.turn();
        const pColor = playerColor.charAt(0);
        const colorName = playerColor === 'white' ? 'WHITE' : 'BLACK';

        console.log(`[USER_INTERACT] Square Clicked: ${square} | Turn: ${currentTurn} | YourColor: ${pColor}`);

        // If it's not the user's turn
        if (currentTurn !== pColor) {
            if (gameMode === 'computer') {
                toast.error("Wait for the engine to move!", { id: 'not-your-turn', duration: 1500 });
            } else {
                toast.error("It's not your turn!", { id: 'not-your-turn', duration: 1500 });
            }
            return;
        }

        // Reset right-clicked squares
        setRightClickedSquares({});

        // Try to get the piece on the clicked square
        const piece = gameRef.current.get(square);

        // CASE 1: Standard Click-to-Select
        if (!moveFrom) {
            if (piece && piece.color === pColor) {
                console.log(`[CLICK] ✅ Selecting your piece at ${square}`);
                setMoveFrom(square);
                const movesFound = getMoveOptions(square);

                // SUCCESS MESSAGE: Tells you the piece is ready!
                if (movesFound) {
                    toast.success("Piece Selected! Now click a highlighted square.", {
                        id: 'piece-selected',
                        duration: 2000,
                        position: 'top-center'
                    });
                } else {
                    toast.warning("This piece has no moves! Try another.", { id: 'no-moves' });
                    setMoveFrom('');
                }
            } else if (piece) {
                toast.error(`That is not your piece! You play ${colorName}.`, { id: 'wrong-piece' });
            } else {
                toast.info(`Click one of your ${colorName} pieces first.`, { id: 'info' });
            }
            return;
        }

        // CASE 2: Piece already selected, now choose target
        if (square === moveFrom) {
            console.log(`[CLICK] 🔙 Deselected ${square}`);
            setMoveFrom('');
            setOptionSquares({});
            setCustomArrows([]);
            return;
        }

        // Try to make the move
        const moveAttempt = {
            from: moveFrom,
            to: square,
            promotion: 'q',
        };

        const success = makeMove(moveAttempt);

        if (success) {
            console.log(`[CLICK] 🔥 Move Executed: ${moveFrom} -> ${square}`);
            setMoveFrom('');
            setOptionSquares({});
            setCustomArrows([]);
            setHintSquares({});
            toast.success("Nice move!", { id: 'nice-move', duration: 1000 });
        } else {
            // If they clicked another of their own pieces, switch selection
            if (piece && piece.color === pColor) {
                console.log(`[CLICK] 🔄 Switching selection to ${square}`);
                setMoveFrom(square);
                getMoveOptions(square);
            } else {
                console.log(`[CLICK] ❌ Invalid move target: ${square}`);
                toast.error("You can't move there! Select another piece or click a highlighted square.", { id: 'invalid-move' });
                // We keep the selection so they can try another dot
            }
        }
    };

    // Handle piece drop for drag-and-drop
    const onPieceDrop = (sourceSquare, targetSquare) => {
        if (gameOver) return false;

        // Check if it's player's turn
        const pColor = playerColor.charAt(0);
        if (gameRef.current.turn() !== pColor) {
            toast.error("Not your turn!");
            return false;
        }

        const move = {
            from: sourceSquare,
            to: targetSquare,
            promotion: 'q',
        };

        console.log(`[BOARD] 🖐️ Piece dropped from ${sourceSquare} to ${targetSquare}`);
        const success = makeMove(move);

        if (success) {
            setMoveFrom('');
            setOptionSquares({});
            setCustomArrows([]);
            console.log('[BOARD] ✅ Move success in onPieceDrop');
        } else {
            console.warn('[BOARD] ❌ Move failed in onPieceDrop');
        }

        return success;
    };

    // Right-click to mark squares
    const onSquareRightClick = (square) => {
        const color = "rgba(255, 0, 0, 0.5)";
        setRightClickedSquares({
            ...rightClickedSquares,
            [square]:
                rightClickedSquares[square] && rightClickedSquares[square].backgroundColor === color
                    ? undefined
                    : { backgroundColor: color },
        });
    };



    // Check game over conditions
    const checkGameOver = (chessGame) => {
        if (chessGame.isCheckmate()) {
            const winner = chessGame.turn() === 'w' ? 'black' : 'white';
            setGameOver({ reason: 'checkmate', winner });
            toast.success(`Checkmate! ${winner === orientation ? 'You win!' : 'You lose!'}`);
            return true;
        } else if (chessGame.isDraw()) {
            setGameOver({ reason: 'draw', winner: null });
            toast.info("Game drawn!");
            return true;
        } else if (chessGame.isStalemate()) {
            setGameOver({ reason: 'stalemate', winner: null });
            toast.info("Stalemate!");
            return true;
        } else if (chessGame.isThreefoldRepetition()) {
            setGameOver({ reason: 'repetition', winner: null });
            toast.info("Draw by repetition!");
            return true;
        } else if (chessGame.isInsufficientMaterial()) {
            setGameOver({ reason: 'insufficient material', winner: null });
            toast.info("Draw by insufficient material!");
            return true;
        }
        return false;
    };

    // Game Logic
    const makeMove = (moveDetails) => {
        if (gameOver || gameStarting) return false;

        const currentTurn = gameRef.current.turn();
        const pColor = playerColor.charAt(0);

        console.log(`[MOVE] ♟️ Attempting Move:`, moveDetails);

        if (currentTurn !== pColor) {
            toast.error("Not your turn!");
            return false;
        }

        try {
            // Safer cloning: use FEN for the engine position
            const gameCopy = new Chess(gameRef.current.fen());

            // Try the move
            const result = gameCopy.move(moveDetails);

            if (result) {
                console.log('[MOVE] ✅ Legal Move:', result.san);

                // Update state
                updateGame(gameCopy);

                // Clear UI helpers
                setOptionSquares({});
                setCustomArrows([]);

                // Premium Piece-Specific UI Feedback
                const pieceIcon = PIECES_MAP[result.piece] || '✓';
                const pieceName = {
                    'p': 'PAWN STEP',
                    'n': 'KNIGHT LEAP',
                    'b': 'BISHOP SLIDE',
                    'r': 'ROOK CHARGE',
                    'q': 'QUEEN STRIKE',
                    'k': 'KING MARCH'
                }[result.piece] || 'MOVE';

                toast.success(`${pieceIcon} ${pieceName}: ${result.from.toUpperCase()} → ${result.to.toUpperCase()}`, {
                    id: 'move-success',
                    description: result.captured ? `Captured opponent's piece!` : 'Nicely played.',
                    style: {
                        background: 'rgba(30, 41, 59, 0.95)',
                        color: '#6366f1',
                        border: '1px solid rgba(99, 102, 241, 0.5)',
                        backdropFilter: 'blur(10px)'
                    }
                });

                if (!timerActive) setTimerActive(true);

                if (gameMode === 'online') {
                    console.log('[SOCKET] 📡 Broacasting move to opponent:', result.san);
                    emit('make_move', {
                        gameId,
                        move: result.san,
                        fen: gameCopy.fen(),
                        pgn: gameCopy.pgn(),
                        senderId: user?._id,
                        senderName: user?.username
                    });
                } else if (gameMode === 'computer') {
                    // Trigger engine move after a short delay
                    setTimeout(() => triggerComputerMove(), 600);
                }
                return true;
            } else {
                console.warn('[MOVE] ❌ Illegal move attempted');
                return false;
            }
        } catch (e) {
            console.error('[MOVE] ❌ Error executing move:', e);
            return false;
        }
    };

    const triggerComputerMove = () => {
        if (gameOver || view !== 'playing') return;

        try {
            // Clone current game via PGN – safest way to preserve all state
            const currentPgn = gameRef.current.pgn();
            const computerChess = new Chess();
            if (currentPgn) computerChess.loadPgn(currentPgn);

            const pColor = playerColor.charAt(0);
            if (computerChess.turn() === pColor) {
                console.log('[AI] ✋ Not my turn (AI is waiting for you)');
                return;
            }

            console.log('[AI] 🧠 Thinking...');
            const moves = computerChess.moves({ verbose: true });

            if (moves.length === 0) {
                console.log('[AI] 🏳️ No moves possible (Checkmate/Stalemate)');
                checkGameOver(computerChess);
                return;
            }

            // Simple random AI (Novice)
            const randomMove = moves[Math.floor(Math.random() * moves.length)];
            const result = computerChess.move(randomMove);

            if (result) {
                console.log('[AI] 🤖 Played:', result.san);
                updateGame(computerChess);
            }
        } catch (e) {
            console.error('[AI] ❌ Engine Error:', e);
        }
    };

    const startComputerGame = (level, side = 'white') => {
        setDifficulty(level);
        setGameMode('computer');
        setGameId('local-' + Date.now());
        setOrientation(side);
        setPlayerColor(side);
        setOpponent({ username: `Engine (Lvl ${level})` });

        const resetGame = new Chess();
        updateGame(resetGame);

        setWhiteTime(600);
        setBlackTime(600);
        setTimerActive(false);

        // Reset selection states
        setMoveFrom('');
        setOptionSquares({});
        setRightClickedSquares({});

        // Trigger Game Start Animation
        const randomPhrase = START_PHRASES[Math.floor(Math.random() * START_PHRASES.length)];
        setStartMessage(`${side === 'black' ? 'DEFEND YOUR POSITION' : 'COMMAND THE BOARD'}`);
        setGameStarting(true);
        setTimeout(() => {
            setGameStarting(false);
            setTimerActive(true);

            // If playing as black, engine moves first
            if (side === 'black') {
                setTimeout(triggerComputerMove, 500);
            }
        }, 1000);

        setView('playing');
    };

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (!chatInput.trim() || gameMode !== 'online') return;

        const msg = {
            gameId,
            sender: user.username,
            text: chatInput
        };
        emit('send_chat', msg);
        setChatInput("");
    };

    const offerDraw = () => {
        if (gameMode !== 'online') return;
        emit('offer_draw', { gameId, userId: user._id });
        toast.info("Draw offer sent.");
    };

    const acceptDraw = () => {
        emit('accept_draw', { gameId, userId: user._id });
    };

    const rejectDraw = () => {
        emit('reject_draw', { gameId });
        setDrawOfferedBy(null);
    };

    const syncWithServer = () => {
        if (!gameId || gameMode !== 'online') return;
        console.log('[SYNC] 🔄 Manual sync requested');
        emit('join_game_room', { gameId });
        toast.info("Syncing game state...");
    };

    const resignGame = () => {
        if (gameMode === 'online') {
            emit('resign', { gameId, userId: user._id });
        } else {
            setGameOver({ reason: 'resignation', winner: 'black' });
            toast.info("You resigned.");
        }
    };

    // Components
    return (
        <div className="min-h-screen pb-12">
            {view === 'lobby' && (
                <div style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
                    <h1 style={{ fontSize: 22, fontWeight: 800, color: '#fff', marginBottom: 4 }}>Game Center</h1>
                    <p style={{ fontSize: 13, color: '#888', marginBottom: 24 }}>Choose a mode and start playing</p>

                    {/* Mode cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
                        {/* Online Matchmaking */}
                        <div style={{ background: '#2a2a2a', borderRadius: 14, padding: 24 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                <div style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>Online Matchmaking</div>
                                <div style={{ width: 8, height: 8, borderRadius: '50%', background: connected ? '#4CAF50' : '#c62828' }} />
                            </div>
                            <p style={{ fontSize: 13, color: '#888', marginBottom: 20 }}>Play against real opponents of similar rating</p>
                            <button
                                onClick={startMatchmaking}
                                className="cm-btn cm-btn-blue"
                                style={{ width: '100%', padding: '12px 0' }}
                            >
                                Find Match
                            </button>
                        </div>

                        {/* Engine Training */}
                        <div style={{ background: '#2a2a2a', borderRadius: 14, padding: 24 }}>
                            <div style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 8 }}>Engine Training</div>
                            <p style={{ fontSize: 13, color: '#888', marginBottom: 16 }}>Practice against the computer</p>
                            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                                {['NOVICE', 'MASTER', 'GM'].map(level => (
                                    <button key={level}
                                        onClick={() => startComputerGame(level)}
                                        style={{
                                            flex: 1, padding: '8px 0', borderRadius: 8,
                                            background: '#333', border: '1px solid #444', color: '#aaa',
                                            fontSize: 11, fontWeight: 700, cursor: 'pointer',
                                            transition: 'all 0.15s'
                                        }}
                                        onMouseEnter={e => { e.target.style.background = '#444'; e.target.style.color = '#fff'; }}
                                        onMouseLeave={e => { e.target.style.background = '#333'; e.target.style.color = '#aaa'; }}>
                                        {level}
                                    </button>
                                ))}
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                    onClick={() => startComputerGame('NOVICE', 'white')}
                                    className="cm-btn cm-btn-green"
                                    style={{ flex: 1, padding: '10px 0' }}>
                                    Play White
                                </button>
                                <button
                                    onClick={() => startComputerGame('NOVICE', 'black')}
                                    className="cm-btn"
                                    style={{ flex: 1, padding: '10px 0', background: '#555' }}>
                                    Play Black
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Active Games */}
                    <div style={{ background: '#2a2a2a', borderRadius: 14, padding: 20, marginBottom: 16 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 14 }}>Active Games</div>
                        {activeGames.length === 0 ? (
                            <div style={{ color: '#555', textAlign: 'center', padding: '24px 0', fontSize: 13 }}>
                                No active games. Find a match to start playing!
                            </div>
                        ) : (
                            <div>
                                {activeGames.map(game => (
                                    <div key={game._id} style={{
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        padding: '12px 0', borderBottom: '1px solid #333'
                                    }}>
                                        <div>
                                            <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>
                                                {game.white?._id === user._id
                                                    ? (game.black?.username || 'Searching...')
                                                    : (game.white?.username || 'Searching...')}
                                            </div>
                                            <div style={{ fontSize: 11, color: '#888' }}>{game.timeControl} • {game.status}</div>
                                        </div>
                                        <button onClick={() => resumeGame(game)}
                                            className="cm-btn cm-btn-green"
                                            style={{ width: 'auto', padding: '7px 16px', fontSize: 12 }}>
                                            Resume
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Match History */}
                    <div style={{ background: '#2a2a2a', borderRadius: 14, padding: 20 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 14 }}>Match History</div>
                        {completedGames.length === 0 ? (
                            <div style={{ color: '#555', textAlign: 'center', padding: '24px 0', fontSize: 13 }}>
                                No completed games yet.
                            </div>
                        ) : (
                            completedGames.map(game => {
                                const isWhite = game.white?._id === user._id;
                                const myColor = isWhite ? 'white' : 'black';
                                const opp = isWhite ? game.black : game.white;
                                const r = game.result;
                                let resultText = 'Draw', resultColor = '#888';
                                if (r === '1-0') { resultText = myColor === 'white' ? 'Win' : 'Loss'; resultColor = myColor === 'white' ? '#4CAF50' : '#c62828'; }
                                else if (r === '0-1') { resultText = myColor === 'black' ? 'Win' : 'Loss'; resultColor = myColor === 'black' ? '#4CAF50' : '#c62828'; }
                                return (
                                    <div key={game._id} style={{
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        padding: '12px 0', borderBottom: '1px solid #333'
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                                            <span style={{ fontWeight: 700, fontSize: 13, color: resultColor, minWidth: 36 }}>{resultText}</span>
                                            <div>
                                                <div style={{ fontSize: 13, color: '#fff' }}>vs {opp?.username || 'Unknown'}</div>
                                                <div style={{ fontSize: 11, color: '#666' }}>{new Date(game.createdAt).toLocaleDateString()}</div>
                                            </div>
                                        </div>
                                        <button onClick={() => navigate(`/player/analysis?id=${game._id}`)}
                                            style={{
                                                background: 'none', border: '1px solid #444', color: '#888',
                                                borderRadius: 6, padding: '5px 12px', fontSize: 11, cursor: 'pointer'
                                            }}>
                                            Analyze
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {
                view === 'matchmaking' && (
                    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8 animate-in zoom-in-95 duration-500">
                        <div className="relative">
                            <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20 animate-pulse rounded-full" />
                            <div className="w-32 h-32 rounded-full border-4 border-indigo-500/30 flex items-center justify-center animate-spin relative bg-black/20 backdrop-blur-sm">
                                <Sword className="w-12 h-12 text-indigo-400 animate-pulse" />
                            </div>
                        </div>
                        <div className="text-center space-y-2">
                            <h2 className="text-3xl font-black text-white uppercase tracking-tight">Searching for Opponent</h2>
                            <p className="text-white/40 font-medium animate-pulse">Scanning global network...</p>
                        </div>
                        <Button
                            variant="outline"
                            onClick={cancelMatchmaking}
                            className="rounded-xl border-white/10 text-white hover:bg-white/5 hover:text-rose-400 font-bold"
                        >
                            CANCEL SEARCH
                        </Button>
                    </div>
                )
            }

            {
                view === 'playing' && (
                    <div className="flex flex-col lg:flex-row gap-8 animate-in fade-in duration-500 max-w-7xl mx-auto px-4">
                        {/* Game Board Area */}
                        <div className="flex-1 space-y-4">
                            {/* Spectator Banner */}
                            {gameMode === 'spectator' && (
                                <div className="cm-spectator-banner">👁 Watching — Spectator Mode</div>
                            )}
                            {/* Disconnect Banner */}
                            {false && (
                                <div className="cm-disconnect-banner">⚠️ Opponent disconnected. Waiting to reconnect...</div>
                            )}
                            {/* Draw Offer Banner */}
                            {drawOfferedBy && drawOfferedBy !== orientation && (
                                <div className="cm-draw-banner">
                                    <span>Opponent offers a draw</span>
                                    <button
                                        className="cm-btn cm-btn-green cm-btn-sm"
                                        onClick={acceptDraw}
                                        style={{ width: 'auto', padding: '8px 16px' }}
                                    >Accept</button>
                                    <button
                                        className="cm-btn cm-btn-red cm-btn-sm"
                                        onClick={rejectDraw}
                                        style={{ width: 'auto', padding: '8px 16px' }}
                                    >Decline</button>
                                </div>
                            )}
                            {/* Turn Status */}
                            <div style={{
                                background: turn === playerColor.charAt(0) ? 'rgba(76, 175, 80, 0.15)' : 'var(--cm-card)',
                                border: turn === playerColor.charAt(0) ? '1px solid var(--cm-accent)' : '1px solid var(--cm-border)',
                                color: turn === playerColor.charAt(0) ? 'var(--cm-accent)' : 'var(--cm-muted)',
                                padding: '10px 16px', borderRadius: 12, textAlign: 'center', fontSize: 13, fontWeight: 800,
                                textTransform: 'uppercase', letterSpacing: 1, transition: 'all 0.3s'
                            }}>
                                {gameOver ? "Match Complete" : turn === playerColor.charAt(0)
                                    ? `YOUR TURN`
                                    : "Opponent Thinking..."}
                            </div>
                            
                            {/* Opponent Row */}
                            <div className="cm-player-row" style={{ background: 'var(--cm-card)', borderRadius: 12 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#555', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                                        {orientation === 'white' ? '♞' : '♘'}
                                    </div>
                                    <div>
                                        <div className="cm-player-name">{opponent?.username || (typeof opponent === 'string' ? "Opponent" : "Engine")}</div>
                                        <div style={{ fontSize: 11, color: '#888' }}>{opponent?.elo || '1200'} ELO</div>
                                    </div>
                                </div>
                                <div className={`cm-timer ${(orientation === 'white' ? blackTime : whiteTime) <= 30 ? 'low' : ''}`}>
                                    {formatTime(orientation === 'white' ? blackTime : whiteTime)}
                                </div>
                            </div>

                            <div style={{ width: '100%', maxWidth: 520, margin: '0 auto' }}>
                                <div style={{ 
                                    borderRadius: 12, overflow: 'hidden', 
                                    border: gameRef.current?.inCheck() ? '4px solid var(--cm-danger)' : '4px solid var(--cm-border)',
                                    boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                                    transform: movePulse ? 'scale(1.01)' : 'scale(1)',
                                    transition: 'transform 0.15s ease'
                                }}>
                                    <Chessboard
                                        id="StandardBoard"
                                        key={`${gameId}-${syncToggle}`}
                                        position={fen}
                                        onPieceDrop={onPieceDrop}
                                        onSquareClick={onSquareClick}
                                        onSquareRightClick={onSquareRightClick}
                                        onMouseOverSquare={onMouseOverSquare}
                                        onMouseOutSquare={onMouseOutSquare}
                                        boardOrientation={orientation}
                                        showBoardCode={false}
                                        animationDuration={200}
                                        arePiecesDraggable={!gameOver && !gameStarting}
                                        customArrows={customArrows}
                                        customDarkSquareStyle={{ backgroundColor: '#779556' }}
                                        customLightSquareStyle={{ backgroundColor: '#ebecd0' }}
                                        customSquareStyles={{
                                            ...getCheckSquare(),
                                            ...rightClickedSquares,
                                            ...hintSquares,
                                            ...lastMoveSquares,
                                            ...optionSquares,
                                        }}
                                    />
                                </div>

                                {/* Status Bar Under Board */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: 12, color: 'var(--cm-muted)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: turn === 'w' ? '#fff' : '#444' }} />
                                        <span>{turn === 'w' ? 'White to move' : 'Black to move'}</span>
                                    </div>
                                    <div style={{ fontFamily: 'monospace' }}>
                                        {moveHistory.length} Moves
                                    </div>
                                </div>

                                {/* Game Start Overlay */}
                                {gameStarting && (
                                    <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
                                        <div className="bg-indigo-600/20 backdrop-blur-sm px-12 py-6 rounded-3xl border border-indigo-400/50 animate-in zoom-in-50 fade-in duration-300">
                                            <h2 className="text-6xl font-black text-white italic tracking-tighter drop-shadow-[0_0_30px_rgba(99,102,241,0.8)] animate-pulse">
                                                {startMessage}
                                            </h2>
                                            <div className="h-1.5 w-full bg-white/10 mt-6 overflow-hidden rounded-full border border-white/5">
                                                <div className="h-full bg-indigo-500 animate-progress origin-left" />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {gameOver && (
                                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center rounded-xl">
                                        <div className="text-center p-8 space-y-6">
                                            <Trophy className={`w-16 h-16 mx-auto ${gameOver.winner === orientation ? 'text-emerald-400' : 'text-rose-400'}`} />
                                            <div>
                                                <h2 className="text-4xl font-black text-white uppercase mb-2">
                                                    {gameOver.winner === orientation ? 'Victory' : gameOver.winner === 'draw' ? 'Draw' : 'Defeat'}
                                                </h2>
                                                <p className="text-white/50 font-medium">by {gameOver.reason}</p>
                                            </div>
                                            <div className="flex gap-4">
                                                <Button onClick={() => setView('lobby')} className="bg-white text-black hover:bg-white/90 font-bold">
                                                    Return to Lobby
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    onClick={() => navigate(`/player/analysis?id=${gameId}`)}
                                                    className="border-white/20 text-white hover:bg-white/10"
                                                >
                                                    Analyze Game
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Player Row */}
                            <div className="cm-player-row" style={{ background: 'var(--cm-card)', borderRadius: 12 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--cm-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', fontSize: 16 }}>
                                        {(user?.username?.[0] || 'Y').toUpperCase()}
                                    </div>
                                    <div>
                                        <div className="cm-player-name">{user?.username || 'You'}</div>
                                        <div style={{ fontSize: 11, color: '#888' }}>{user?.elo || 1200} ELO</div>
                                    </div>
                                </div>
                                <div className={`cm-timer ${(orientation === 'white' ? whiteTime : blackTime) <= 30 ? 'low' : ''}`}>
                                    {formatTime(orientation === 'white' ? whiteTime : blackTime)}
                                </div>
                            </div>
                        </div>

                        {/* Right Sidebar */}
                        <div style={{ flex: '1 1 320px', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', minHeight: 600 }}>
                            {/* Move History */}
                            <div className="cm-card" style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
                                <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--cm-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: 13, fontWeight: 700, color: '#fff', textTransform: 'uppercase' }}>
                                        Move History
                                    </span>
                                </div>
                                <div id="move-history-container" style={{ flex: 1, padding: 16, overflowY: 'auto' }}>
                                    {moveHistory.length === 0 ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--cm-muted)', opacity: 0.6 }}>
                                            <History size={32} style={{ marginBottom: 8 }} />
                                            <span style={{ fontSize: 12 }}>Waiting for first move...</span>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'grid', gridTemplateColumns: '30px 1fr 1fr', gap: '8px 4px', fontSize: 13, fontFamily: 'monospace' }}>
                                            {moveHistory.reduce((acc, move, index) => {
                                                if (index % 2 === 0) acc.push([move]);
                                                else acc[acc.length - 1].push(move);
                                                return acc;
                                            }, []).map((pair, i) => (
                                                <div key={i} style={{ display: 'contents' }}>
                                                    <div style={{ color: 'var(--cm-muted)', textAlign: 'center', alignSelf: 'center' }}>
                                                        {i + 1}.
                                                    </div>
                                                    <div style={{ background: 'rgba(255,255,255,0.05)', padding: '6px 10px', borderRadius: 6, color: '#fff', textAlign: 'center' }}>
                                                        {pair[0].san}
                                                    </div>
                                                    {pair[1] ? (
                                                        <div style={{ background: 'rgba(255,255,255,0.05)', padding: '6px 10px', borderRadius: 6, color: '#fff', textAlign: 'center' }}>
                                                            {pair[1].san}
                                                        </div>
                                                    ) : <div />}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Game Actions */}
                            {gameMode !== 'spectator' && (
                                <div style={{ display: 'flex', gap: 10 }}>
                                    <button
                                        onClick={offerDraw}
                                        disabled={!!drawOfferedBy}
                                        className={`cm-btn ${drawOfferedBy ? 'cm-btn-grey disabled' : 'cm-btn-blue-grey'}`}
                                        style={{ flex: 1 }}
                                    >
                                        ½ {drawOfferedBy === orientation ? 'Offer Sent' : 'Draw'}
                                    </button>
                                    <button onClick={resignGame} className="cm-btn cm-btn-red" style={{ flex: 1 }}>
                                        ⚐ Resign
                                    </button>
                                </div>
                            )}

                            {/* Utility Toolbar */}
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                    onClick={() => { updateGame(new Chess(gameRef.current.fen())); toast.success("Synced!"); }}
                                    className="cm-btn cm-btn-outline-green" style={{ flex: 1 }}
                                >
                                    <RefreshCw size={16} /> Sync
                                </button>
                                <button
                                    onClick={() => setOrientation(prev => prev === 'white' ? 'black' : 'white')}
                                    className="cm-btn" style={{ flex: 1, background: '#333', color: '#fff' }}
                                >
                                    <RotateCcw size={16} /> Flip
                                </button>
                            </div>

                            {/* Chat */}
                            <div className="cm-card" style={{ display: 'flex', flexDirection: 'column', padding: 0, height: 260, overflow: 'hidden' }}>
                                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--cm-border)', fontSize: 13, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <MessageSquare size={16} color="var(--cm-accent)" /> Chat
                                </div>
                                <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
                                    {messages.length === 0 ? (
                                        <div style={{ textAlign: 'center', color: 'var(--cm-muted)', fontSize: 12, marginTop: 10 }}>No messages</div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                            {messages.map((msg, i) => (
                                                <div key={i} style={{ fontSize: 13, wordBreak: 'break-word' }}>
                                                    <span style={{ fontWeight: 700, color: msg.sender === user?.username ? 'var(--cm-accent)' : '#aaa', marginRight: 6 }}>
                                                        {msg.sender}:
                                                    </span>
                                                    <span style={{ color: '#ddd' }}>{msg.text}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <form onSubmit={handleSendMessage} style={{ display: 'flex', padding: 10, borderTop: '1px solid var(--cm-border)', gap: 8 }}>
                                    <input
                                        className="cm-input"
                                        style={{ padding: '8px 12px', height: 38 }}
                                        placeholder="Type message..."
                                        value={chatInput}
                                        onChange={(e) => setChatInput(e.target.value)}
                                    />
                                    <button type="submit" style={{ background: 'var(--cm-accent)', border: 'none', borderRadius: 8, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
                                        <Send size={16} />
                                    </button>
                                </form>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default PlayerGameCenter;
