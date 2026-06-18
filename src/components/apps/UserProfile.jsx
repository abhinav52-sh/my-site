import React, { useState, useEffect, useRef } from 'react';
import { useOS } from '../../context/OSContext';
import { trackResumeDownload } from '../../utils/analytics';

const ROLES = ['Software Engineer', 'Full Stack Developer', 'AI Enthusiast', 'Problem Solver'];

const BIRTH_DATE = new Date('2004-06-19');

// Konami Code: ↑ ↑ ↓ ↓ ← → ← → B A
const KONAMI_CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

import { THEMES } from '../../data/themes';
import { USER_PROFILE, TIMELINE_DATA, EXPERIENCE_DATA, SKILLS_DATA, RESEARCH_DATA, FEATURED_PROJECTS } from '../../data/userProfile';
import { fileSystem } from '../../data/filesystem';
import ParticleBackground from '../ParticleBackground';

const UserProfile = () => {
    const { openApp, osTheme, updateOSTheme, notify } = useOS();
    const [ageData, setAgeData] = useState({ level: 21, progress: 0 });
    const [showTerminal, setShowTerminal] = useState(false);
    const [terminalHistory, setTerminalHistory] = useState([]);
    const [terminalInput, setTerminalInput] = useState('');
    const [konamiProgress, setKonamiProgress] = useState(0);
    const [easterEggActive, setEasterEggActive] = useState(false);
    const [downloadingResume, setDownloadingResume] = useState(false);
    const scrollRef = useRef(null);
    const terminalOutputRef = useRef(null);

    const currentTheme = THEMES[osTheme] || THEMES.default;

    useEffect(() => {
        const updateAge = () => {
            const now = new Date();
            const currentYear = now.getFullYear();
            let level = currentYear - BIRTH_DATE.getFullYear();

            const hasHadBirthday = (now.getMonth() > BIRTH_DATE.getMonth()) ||
                (now.getMonth() === BIRTH_DATE.getMonth() && now.getDate() >= BIRTH_DATE.getDate());

            if (!hasHadBirthday) level--;

            const lastBirthday = new Date(hasHadBirthday ? currentYear : currentYear - 1, BIRTH_DATE.getMonth(), BIRTH_DATE.getDate());
            const nextBirthday = new Date(hasHadBirthday ? currentYear + 1 : currentYear, BIRTH_DATE.getMonth(), BIRTH_DATE.getDate());

            const total = nextBirthday - lastBirthday;
            const current = now - lastBirthday;
            const progress = (current / total) * 100;

            setAgeData({ level, progress: progress.toFixed(5) });
        };

        updateAge();
        const timer = setInterval(updateAge, 100);
        return () => clearInterval(timer);
    }, []);

    // Particle system removed - now using global ParticleBackground component

    // Terminal Easter Egg (Ctrl + `)
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Terminal toggle
            if (e.ctrlKey && e.key === '`') {
                e.preventDefault();
                setShowTerminal(prev => !prev);
            }

            // Konami code
            if (KONAMI_CODE[konamiProgress] === e.key) {
                const newProgress = konamiProgress + 1;
                setKonamiProgress(newProgress);
                if (newProgress === KONAMI_CODE.length) {
                    setEasterEggActive(true);
                    setKonamiProgress(0);
                    setTimeout(() => setEasterEggActive(false), 5000);
                }
            } else {
                setKonamiProgress(0);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [konamiProgress]);

    // FIXED: Auto-scroll terminal to bottom
    useEffect(() => {
        if (terminalOutputRef.current) {
            terminalOutputRef.current.scrollTop = terminalOutputRef.current.scrollHeight;
        }
    }, [terminalHistory]);

    const handleTerminalCommand = (cmd) => {
        const output = [];
        const parts = cmd.trim().toLowerCase().split(' ');
        const command = parts[0];

        switch (command) {
            case 'help':
                output.push('Available commands: help, whoami, skills, contact, clear, theme, exit');
                break;
            case 'whoami':
                output.push('Abhinav Sharma - Software Engineer');
                output.push('Full Stack Developer | AI Enthusiast');
                break;
            case 'skills':
                output.push('Languages: Python, C++, C#, JavaScript');
                output.push('Web: ReactJS, Firebase, REST APIs');
                output.push('Hardware: Arduino, Raspberry Pi, LoRaWAN');
                break;
            case 'contact':
                output.push('Email: contact@abhinavsharma.cc');
                output.push('LinkedIn: linkedin.com/in/abhinav431');
                output.push('Location: Melbourne, Australia');
                break;
            case 'clear':
                setTerminalHistory([]);
                return;
            case 'theme': {
                const themeName = parts[1];
                if (themeName && THEMES[themeName]) {
                    updateOSTheme(themeName);
                    output.push(`Theme changed to: ${THEMES[themeName].name}`);
                } else {
                    output.push('Available themes: ' + Object.keys(THEMES).join(', '));
                }
                break;
            }
            case 'exit':
                setShowTerminal(false);
                return;
            case '':
                break;
            default:
                output.push(`Command not found: ${command}. Type 'help' for available commands.`);
        }

        setTerminalHistory(prev => [...prev, { cmd, output }]);
    };

    const handleDownloadResume = () => {
        setDownloadingResume(true);

        // Track resume download (important conversion!)
        trackResumeDownload();

        // Confetti effect
        createConfetti();

        setTimeout(() => {
            const link = document.createElement('a');
            link.href = '/resume.pdf';
            link.download = 'Abhinav_Sharma_Resume.pdf';
            link.click();

            setTimeout(() => setDownloadingResume(false), 1000);
        }, 500);
    };

    const createConfetti = () => {
        const colors = [currentTheme.accent, '#f1c40f', '#e74c3c', '#2ecc71', '#9b59b6'];
        const confettiCount = 50;

        for (let i = 0; i < confettiCount; i++) {
            const confetti = document.createElement('div');
            confetti.style.position = 'fixed';
            confetti.style.width = '10px';
            confetti.style.height = '10px';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.left = '50%';
            confetti.style.top = '50%';
            confetti.style.opacity = '1';
            confetti.style.pointerEvents = 'none';
            confetti.style.zIndex = '10000';
            confetti.style.borderRadius = '50%';

            document.body.appendChild(confetti);

            const angle = Math.random() * Math.PI * 2;
            const velocity = Math.random() * 10 + 5;
            const vx = Math.cos(angle) * velocity;
            const vy = Math.sin(angle) * velocity - 5;

            let x = 0, y = 0, opacity = 1;
            const gravity = 0.5;
            let velocityY = vy;

            const animate = () => {
                x += vx;
                y += velocityY;
                velocityY += gravity;
                opacity -= 0.02;

                confetti.style.transform = `translate(${x}px, ${y}px)`;
                confetti.style.opacity = opacity;

                if (opacity > 0) {
                    requestAnimationFrame(animate);
                } else {
                    confetti.remove();
                }
            };

            animate();
        }
    };

    return (
        <div ref={scrollRef} className="user-profile-app" style={{
            height: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            position: 'relative',
            background: 'transparent'
        }}>
            {/* Content Wrapper */}
            <div style={{
                position: 'relative',
                minHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                color: currentTheme.text,
                transition: 'color 0.5s ease'
            }}>

                {/* Easter Egg Notification */}
                {easterEggActive && (
                    <div style={{
                        position: 'fixed',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        background: 'rgba(0,0,0,0.9)',
                        padding: '40px',
                        borderRadius: '20px',
                        border: `3px solid ${currentTheme.accent}`,
                        zIndex: 10000,
                        textAlign: 'center',
                        animation: 'pulse 1s infinite'
                    }}>
                        <div style={{ fontSize: '48px', marginBottom: '20px' }}>🎉</div>
                        <div style={{ fontSize: '24px', fontWeight: 'bold', color: currentTheme.accent }}>
                            KONAMI CODE ACTIVATED!
                        </div>
                        <div style={{ marginTop: '10px', fontSize: '14px', opacity: 0.7 }}>
                            You found the secret! 🎮
                        </div>
                    </div>
                )}

                {/* Terminal Easter Egg - FIXED: Auto-scroll */}
                {showTerminal && (
                    <div style={{
                        position: 'fixed',
                        bottom: '20px',
                        left: '20px',
                        right: '20px',
                        height: '300px',
                        background: 'rgba(0, 0, 0, 0.95)',
                        border: `2px solid ${currentTheme.accent}`,
                        borderRadius: '12px',
                        zIndex: 5003,
                        padding: '20px',
                        fontFamily: 'monospace',
                        fontSize: '14px',
                        color: currentTheme.accent,
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: `0 0 20px ${currentTheme.accent}50`
                    }}>
                        <div style={{ marginBottom: '10px', borderBottom: `1px solid ${currentTheme.accent}`, paddingBottom: '10px' }}>
                            Terminal (Press Ctrl+` to close)
                        </div>
                        <div ref={terminalOutputRef} style={{ flex: 1, overflowY: 'auto', marginBottom: '10px' }}>
                            {terminalHistory.map((entry, i) => (
                                <div key={i} style={{ marginBottom: '10px' }}>
                                    <div style={{ color: '#888' }}>$ {entry.cmd}</div>
                                    {entry.output.map((line, j) => (
                                        <div key={j} style={{ marginLeft: '10px' }}>{line}</div>
                                    ))}
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span style={{ marginRight: '10px' }}>$</span>
                            <input
                                type="text"
                                value={terminalInput}
                                onChange={(e) => setTerminalInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        handleTerminalCommand(terminalInput);
                                        setTerminalInput('');
                                    }
                                }}
                                style={{
                                    flex: 1,
                                    background: 'transparent',
                                    border: 'none',
                                    outline: 'none',
                                    color: currentTheme.accent,
                                    fontFamily: 'monospace',
                                    fontSize: '14px'
                                }}
                                autoFocus
                                placeholder="Type 'help' for commands"
                            />
                        </div>
                    </div>
                )}

                {/* HERO BANNER — compact, leads with availability */}
                <div className="hero-banner" style={{
                    height: '170px',
                    backgroundImage: `linear-gradient(45deg, transparent, ${currentTheme.accent}30)`,
                    backgroundSize: '400% 400%',
                    animation: 'gradientBG 15s ease infinite',
                    position: 'relative',
                    flexShrink: 0,
                    zIndex: 1,
                    overflow: 'hidden'
                }}>
                    {/* Particles restricted to this banner */}
                    <ParticleBackground absolute={true} />

                    {/* Availability pill — the first thing a recruiter should read */}
                    <div style={{
                        position: 'absolute', top: '18px', left: '50%', transform: 'translateX(-50%)',
                        display: 'inline-flex', alignItems: 'center', gap: '8px',
                        background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)',
                        padding: '8px 18px', borderRadius: '24px', whiteSpace: 'nowrap',
                        fontSize: '12px', fontWeight: 600, letterSpacing: '0.4px',
                        border: `1px solid ${currentTheme.accent}35`,
                        color: currentTheme.text,
                        zIndex: 2
                    }}>
                        <span style={{
                            width: '8px', height: '8px', borderRadius: '50%', background: '#2ecc71',
                            boxShadow: '0 0 8px #2ecc71', animation: 'pulse-soft 2s ease-in-out infinite', flexShrink: 0
                        }} />
                        RA in IoT Security · open to graduate &amp; research roles
                    </div>

                    <div style={{
                        position: 'absolute', bottom: '12px', right: '15px',
                        fontSize: '10px', letterSpacing: '0.5px', color: 'rgba(255,255,255,0.35)',
                        zIndex: 2
                    }}>
                        Ctrl+` opens a terminal, if that's your thing
                    </div>
                </div>

                {/* MAIN LAYOUT */}
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    padding: '0 30px 40px 30px',
                    gap: '40px',
                    position: 'relative',
                    zIndex: 1,
                    maxWidth: '1200px',
                    margin: '0 auto',
                    width: '100%'
                }}>

                    {/* SIDEBAR */}
                    <div style={{
                        flex: '1 1 300px',
                        minWidth: '280px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '25px',
                        marginTop: '-100px'
                    }}>

                        {/* 3D TILT PROFILE CARD */}
                        <TiltCard theme={currentTheme}>
                            <div style={{
                                background: currentTheme.cardBg,
                                backdropFilter: 'blur(20px)',
                                borderRadius: '20px',
                                padding: '30px',
                                border: `1px solid ${currentTheme.accent}20`,
                                textAlign: 'center',
                                position: 'relative',
                                boxShadow: `0 20px 50px ${currentTheme.accent}20`,
                                overflow: 'hidden',
                                transition: 'all 0.5s ease'
                            }}>
                                <div style={{
                                    position: 'absolute', top: 0, left: 0, width: '100%', height: '5px',
                                    background: `linear-gradient(90deg, ${currentTheme.accent}, ${currentTheme.accent}80)`
                                }} />

                                <img
                                    src={USER_PROFILE.avatar}
                                    style={{
                                        width: '140px', height: '140px',
                                        borderRadius: '50%',
                                        border: `4px solid ${currentTheme.cardBg}`,
                                        background: `${currentTheme.accent}50`,
                                        marginBottom: '15px',
                                        boxShadow: `0 0 20px ${currentTheme.accent}50`,
                                        transition: 'transform 0.3s'
                                    }}
                                    className="profile-avatar"
                                    alt="Profile"
                                />
                                <h2 style={{ margin: '0 0 5px 0', fontSize: '28px', fontWeight: '800', color: currentTheme.text }}>{USER_PROFILE.name}</h2>
                                <div style={{ height: '24px', marginBottom: '5px' }}>
                                    <Typewriter texts={USER_PROFILE.roles} theme={currentTheme} />
                                </div>
                                <div style={{ color: '#888', fontSize: '13px', marginTop: '8px' }}>
                                    <span style={{ position: 'relative', display: 'inline-block' }}>
                                        <span style={{ position: 'absolute', left: '-24px', top: '-1px' }}>🎓</span>
                                        Deakin University
                                    </span>
                                </div>

                                {/* Resume is THE conversion — it lives above the fold */}
                                <button
                                    onClick={handleDownloadResume}
                                    disabled={downloadingResume}
                                    className="action-btn primary"
                                    style={{
                                        width: '100%',
                                        padding: '13px',
                                        marginTop: '25px',
                                        border: 'none',
                                        borderRadius: '8px',
                                        fontWeight: 'bold',
                                        cursor: downloadingResume ? 'not-allowed' : 'pointer',
                                        transition: 'all 0.2s',
                                        fontSize: '14px',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px',
                                        background: downloadingResume ? '#666' : `linear-gradient(135deg, ${currentTheme.accent}, ${currentTheme.accent}cc)`,
                                        color: osTheme === 'terminal' ? '#000' : 'white',
                                        boxShadow: downloadingResume ? 'none' : `0 4px 15px ${currentTheme.accent}40`
                                    }}
                                >
                                    <span style={{ fontSize: '16px' }}>{downloadingResume ? '⏳' : '📥'}</span>
                                    {downloadingResume ? 'Downloading…' : 'Download Resume'}
                                </button>
                                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                    <button
                                        onClick={() => openApp('contact')}
                                        className="action-btn secondary"
                                        style={{
                                            flex: 1,
                                            padding: '11px',
                                            border: `1px solid ${currentTheme.accent}40`,
                                            borderRadius: '8px',
                                            background: 'rgba(255,255,255,0.05)',
                                            color: currentTheme.text,
                                            cursor: 'pointer',
                                            fontWeight: 'bold',
                                            fontSize: '13px',
                                            transition: 'all 0.2s'
                                        }}
                                    >
                                        Contact
                                    </button>
                                    <button
                                        onClick={() => window.open('https://linkedin.com/in/abhinav431', '_blank', 'noopener,noreferrer')}
                                        className="action-btn secondary"
                                        style={{
                                            flex: 1,
                                            padding: '11px',
                                            border: `1px solid ${currentTheme.accent}40`,
                                            borderRadius: '8px',
                                            background: 'rgba(255,255,255,0.05)',
                                            color: currentTheme.text,
                                            cursor: 'pointer',
                                            fontWeight: 'bold',
                                            fontSize: '13px',
                                            transition: 'all 0.2s'
                                        }}
                                    >
                                        LinkedIn
                                    </button>
                                </div>
                            </div>
                        </TiltCard>

                        {/* Level / Stats */}
                        <div className="glass-panel" style={{
                            padding: '25px',
                            background: currentTheme.cardBg,
                            backdropFilter: 'blur(10px)',
                            borderRadius: '16px',
                            border: `1px solid ${currentTheme.accent}10`,
                            boxShadow: `0 10px 30px ${currentTheme.accent}10`,
                            transition: 'all 0.5s ease'
                        }}>
                            <div style={{ fontSize: '11px', color: '#888', fontWeight: 'bold', marginBottom: '15px', letterSpacing: '1px' }}>LIFETIME STATS</div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                                <span style={{ fontSize: '13px', color: currentTheme.text }}>Level (Age)</span>
                                <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#f1c40f', textShadow: '0 0 10px rgba(241, 196, 15, 0.5)' }}>{ageData.level}</span>
                            </div>
                            <div style={{ height: '8px', background: '#333', borderRadius: '4px', overflow: 'hidden', marginBottom: '25px', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5)' }} title={`Progress to Level ${ageData.level + 1}`}>
                                <div style={{ width: `${ageData.progress}%`, height: '100%', background: 'linear-gradient(90deg, #f1c40f, #e67e22)', borderRadius: '4px', transition: 'width 0.1s linear' }}></div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 0', borderTop: `1px solid ${currentTheme.accent}20` }}>
                                <span style={{ fontSize: '13px', color: currentTheme.text }}>WAM Score</span>
                                <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#2ecc71', textShadow: '0 0 10px rgba(46, 204, 113, 0.5)' }}>{USER_PROFILE.stats.wam}</span>
                            </div>
                            <div style={{ fontSize: '11px', color: '#666', textAlign: 'right' }}>{USER_PROFILE.stats.wamLabel}</div>
                        </div>

                        {/* Contact Info */}
                        <div className="glass-panel" style={{
                            padding: '25px',
                            fontSize: '14px',
                            background: currentTheme.cardBg,
                            backdropFilter: 'blur(10px)',
                            borderRadius: '16px',
                            border: `1px solid ${currentTheme.accent}10`,
                            transition: 'all 0.5s ease'
                        }}>
                            <div className="contact-row" style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '15px',
                                marginBottom: '15px',
                                padding: '10px',
                                borderRadius: '8px',
                                transition: 'background 0.2s'
                            }}>
                                <span className="icon" style={{ fontSize: '18px' }}>📍</span>
                                <span style={{ color: currentTheme.text }}>Melbourne, Australia</span>
                            </div>
                            <div
                                className="contact-row"
                                onClick={() => {
                                    navigator.clipboard.writeText(USER_PROFILE.email)
                                        .then(() => notify('Email copied to clipboard', '📋'))
                                        .catch(() => { window.location.href = `mailto:${USER_PROFILE.email}`; });
                                }}
                                title="Click to copy"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '15px',
                                    marginBottom: '15px',
                                    padding: '10px',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    transition: 'background 0.2s'
                                }}>
                                <span className="icon" style={{ fontSize: '18px' }}>📧</span>
                                <span style={{ color: currentTheme.accent }}>{USER_PROFILE.email}</span>
                                <span style={{ marginLeft: 'auto', fontSize: '12px', color: '#666' }}>⎘</span>
                            </div>
                            <div className="contact-row" style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '15px',
                                marginBottom: '20px',
                                padding: '10px',
                                borderRadius: '8px',
                                transition: 'background 0.2s'
                            }}>
                                <span className="icon" style={{ fontSize: '18px' }}>📞</span>
                                <span style={{ color: currentTheme.text }}>+61 414 351 888</span>
                            </div>

                        </div>

                    </div>

                    {/* MAIN CONTENT */}
                    <div style={{ flex: '3 1 500px', paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '40px' }}>

                        <FadeInSection>
                            <Section title="About Me" theme={currentTheme}>
                                <p style={{
                                    color: currentTheme.text,
                                    lineHeight: '1.8',
                                    fontSize: '15px',
                                    margin: '0 0 14px 0',
                                    background: `${currentTheme.accent}10`,
                                    padding: '20px',
                                    borderRadius: '12px',
                                    borderLeft: `4px solid ${currentTheme.accent}`,
                                    transition: 'all 0.5s ease'
                                }}>
                                    {USER_PROFILE.bio.intro}
                                    <br /><br />
                                    {USER_PROFILE.bio.description}
                                </p>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {[
                                        ['🎓', 'BSE (Honours) · Deakin · 2026'],
                                        ['📊', 'WAM 74 · Distinction'],
                                        ['📍', 'Melbourne, Australia'],
                                        ['🟢', 'RA · open to grad & research roles'],
                                    ].map(([icon, label]) => (
                                        <span key={label} style={{
                                            display: 'inline-flex', alignItems: 'center', gap: '7px',
                                            fontSize: '12px', fontWeight: 600, color: currentTheme.text,
                                            background: 'rgba(255,255,255,0.04)', border: `1px solid ${currentTheme.accent}25`,
                                            padding: '7px 13px', borderRadius: '20px',
                                        }}>
                                            <span>{icon}</span>{label}
                                        </span>
                                    ))}
                                </div>
                            </Section>
                        </FadeInSection>

                        {/* RESEARCH SPOTLIGHT — the differentiator, front and centre */}
                        <FadeInSection>
                            <Section title="Research Spotlight" theme={currentTheme}>
                                <div style={{
                                    background: currentTheme.cardBg,
                                    border: `1px solid ${currentTheme.accent}30`,
                                    borderRadius: '16px',
                                    padding: '24px',
                                    boxShadow: `0 10px 30px ${currentTheme.accent}15`,
                                    transition: 'all 0.5s ease'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '6px' }}>
                                        <div style={{ fontSize: '19px', fontWeight: 800, color: currentTheme.text }}>{RESEARCH_DATA.title}</div>
                                        <span style={{
                                            fontSize: '11px', fontWeight: 700, letterSpacing: '0.4px', whiteSpace: 'nowrap',
                                            color: currentTheme.accent, background: `${currentTheme.accent}18`,
                                            border: `1px solid ${currentTheme.accent}40`,
                                            padding: '5px 12px', borderRadius: '20px'
                                        }}>📄 {RESEARCH_DATA.venue}</span>
                                    </div>
                                    <div style={{ fontSize: '12px', color: '#888', marginBottom: '14px' }}>{RESEARCH_DATA.subtitle}</div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginBottom: '16px' }}>
                                        {RESEARCH_DATA.metrics.map(({ value, label }) => (
                                            <div key={label} style={{
                                                background: 'rgba(0,0,0,0.25)', borderRadius: '12px', padding: '13px 10px',
                                                border: `1px solid ${currentTheme.accent}20`, textAlign: 'center'
                                            }}>
                                                <div style={{ fontSize: '21px', fontWeight: 800, color: currentTheme.accent, lineHeight: 1.1 }}>{value}</div>
                                                <div style={{ fontSize: '10px', color: '#999', marginTop: '5px', lineHeight: 1.4 }}>{label}</div>
                                            </div>
                                        ))}
                                    </div>

                                    <p style={{ fontSize: '13px', lineHeight: 1.7, color: currentTheme.text, margin: '0 0 16px 0', opacity: 0.9 }}>
                                        {RESEARCH_DATA.summary}
                                    </p>

                                    <button
                                        onClick={() => openApp(RESEARCH_DATA.appId)}
                                        className="action-btn secondary"
                                        style={{
                                            padding: '10px 20px', borderRadius: '8px', cursor: 'pointer',
                                            border: `1px solid ${currentTheme.accent}50`, background: `${currentTheme.accent}12`,
                                            color: currentTheme.accent, fontWeight: 700, fontSize: '13px', transition: 'all 0.2s'
                                        }}
                                    >
                                        Explore the research →
                                    </button>
                                </div>
                            </Section>
                        </FadeInSection>

                        {/* FEATURED WORK — direct paths into the project apps */}
                        <FadeInSection>
                            <Section title="Featured Work" theme={currentTheme}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                    {FEATURED_PROJECTS.map(({ appId, blurb }) => {
                                        const app = fileSystem[appId];
                                        if (!app) return null;
                                        return (
                                            <div
                                                key={appId}
                                                className="featured-card"
                                                onClick={() => openApp(appId)}
                                                style={{
                                                    background: currentTheme.cardBg,
                                                    border: `1px solid ${currentTheme.accent}20`,
                                                    borderRadius: '14px', padding: '16px',
                                                    cursor: 'pointer', transition: 'all 0.2s ease'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '10px' }}>
                                                    <img src={app.icon} width="34" height="34" alt="" />
                                                    <div style={{ fontSize: '14px', fontWeight: 700, color: currentTheme.text }}>{app.title}</div>
                                                </div>
                                                <div style={{ fontSize: '12px', color: '#999', lineHeight: 1.6 }}>{blurb}</div>
                                                <div style={{ fontSize: '11px', fontWeight: 700, color: currentTheme.accent, marginTop: '10px' }}>Open app →</div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div style={{ fontSize: '12px', color: '#777', marginTop: '12px' }}>
                                    More in the <span onClick={() => openApp('projects')} style={{ color: currentTheme.accent, cursor: 'pointer', fontWeight: 600 }}>File Manager</span> — including research artefacts and games.
                                </div>
                            </Section>
                        </FadeInSection>

                        <FadeInSection>
                            <Section title="Experience" theme={currentTheme}>
                                {EXPERIENCE_DATA.map((exp, index) => (
                                    <ExpItem
                                        key={index}
                                        role={exp.role}
                                        company={exp.company}
                                        date={exp.date}
                                        color={exp.color || currentTheme.accent}
                                        current={exp.current}
                                        theme={currentTheme}
                                    >
                                        {exp.points.map((point, i) => (
                                            <li key={i}>{point}</li>
                                        ))}
                                    </ExpItem>
                                ))}
                            </Section>
                        </FadeInSection>

                        <FadeInSection>
                            <Section title="Technical Skills" theme={currentTheme}>
                                {SKILLS_DATA.map((cat, index) => (
                                    <div key={index} className="skill-category" style={{ marginBottom: '25px' }}>
                                        <div className="cat-title" style={{
                                            fontSize: '12px',
                                            color: '#888',
                                            marginBottom: '10px',
                                            fontWeight: 'bold',
                                            letterSpacing: '1px'
                                        }}>{cat.category}</div>
                                        <div className="tag-container" style={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: '10px'
                                        }}>
                                            {cat.items.map((skill, i) => (
                                                <Tag key={i} label={skill.label} highlight={skill.highlight} theme={currentTheme} />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </Section>
                        </FadeInSection>

                        {/* Timeline last — context for the curious, not the headline */}
                        <FadeInSection>
                            <Section title="Journey Timeline" theme={currentTheme}>
                                <InteractiveTimeline data={TIMELINE_DATA} theme={currentTheme} />
                            </Section>
                        </FadeInSection>

                    </div>

                </div>

                <style>{`
                @keyframes gradientBG {
                    0% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                    100% { background-position: 0% 50%; }
                }
                @keyframes pulse {
                    0%, 100% { transform: translate(-50%, -50%) scale(1); }
                    50% { transform: translate(-50%, -50%) scale(1.05); }
                }
                .profile-avatar:hover {
                    transform: scale(1.05) rotate(5deg);
                }
                .contact-row:hover {
                    background: rgba(255,255,255,0.05);
                }
                .action-btn.primary:hover {
                    transform: translateY(-2px);
                }
                .action-btn.secondary:hover {
                    background: rgba(255,255,255,0.1);
                }
                .featured-card:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 10px 24px rgba(0,0,0,0.35);
                }
                @keyframes pulse-soft {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.45; }
                }
            `}</style>
            </div>
        </div>
    );
};

/* --- SUB COMPONENTS --- */

const TiltCard = ({ children, theme }) => {
    const cardRef = useRef(null);
    const [transform, setTransform] = useState('');
    const [glow, setGlow] = useState('');

    const handleMouseMove = (e) => {
        if (!cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateX = ((y - centerY) / centerY) * -10;
        const rotateY = ((x - centerX) / centerX) * 10;

        setTransform(`perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`);
        setGlow(`radial-gradient(circle at ${x}px ${y}px, ${theme.accent}20, transparent 80%)`);
    };

    const handleMouseLeave = () => {
        setTransform('perspective(1000px) rotateX(0) rotateY(0) scale(1)');
        setGlow('');
    };

    return (
        <div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{ transform, transition: 'transform 0.1s ease-out', position: 'relative' }}
        >
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: glow, pointerEvents: 'none', zIndex: 2, borderRadius: '20px' }} />
            {children}
        </div>
    );
};

const Typewriter = ({ texts, theme }) => {
    const [text, setText] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);
    const [loopNum, setLoopNum] = useState(0);
    const [blink, setBlink] = useState(true);

    useEffect(() => {
        let timer;
        const i = loopNum % texts.length;
        const fullText = texts[i];

        if (isDeleting) {
            if (text === '') {
                // Pause briefly before typing the next word
                timer = setTimeout(() => {
                    setIsDeleting(false);
                    setLoopNum(prev => prev + 1);
                }, 200);
            } else {
                timer = setTimeout(() => {
                    setText(fullText.substring(0, text.length - 1));
                }, 30);
            }
        } else {
            if (text === fullText) {
                timer = setTimeout(() => setIsDeleting(true), 2000);
            } else {
                timer = setTimeout(() => {
                    setText(fullText.substring(0, text.length + 1));
                }, 50);
            }
        }

        return () => clearTimeout(timer);
    }, [text, isDeleting, loopNum, texts]);

    useEffect(() => {
        const timeout = setInterval(() => setBlink((prev) => !prev), 500);
        return () => clearInterval(timeout);
    }, []);

    return (
        <div style={{ color: theme.accent, fontSize: '16px', fontWeight: '600', fontFamily: 'monospace', minHeight: '24px' }}>
            {text}
            <span style={{ opacity: blink ? 1 : 0 }}>|</span>
        </div>
    );
};

// Descriptions are always visible — recruiters skim, they don't click
const InteractiveTimeline = ({ data, theme }) => {
    const [hovered, setHovered] = useState(null);

    return (
        <div style={{ position: 'relative', paddingLeft: '30px' }}>
            <div style={{
                position: 'absolute',
                left: '0',
                top: '0',
                bottom: '0',
                width: '2px',
                background: `linear-gradient(to bottom, ${theme.accent}, transparent)`,
            }} />

            {data.map((item, index) => (
                <div
                    key={index}
                    onMouseEnter={() => setHovered(index)}
                    onMouseLeave={() => setHovered(null)}
                    style={{
                        marginBottom: '22px',
                        transition: 'all 0.3s',
                        transform: hovered === index ? 'translateX(8px)' : 'translateX(0)'
                    }}
                >
                    <div style={{
                        position: 'absolute',
                        left: '-6px',
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        background: theme.accent,
                        boxShadow: `0 0 10px ${theme.accent}`,
                        border: `2px solid ${theme.bg}`,
                        transition: 'all 0.3s',
                        transform: hovered === index ? 'scale(1.4)' : 'scale(1)'
                    }} />

                    <div style={{
                        background: hovered === index ? `${theme.accent}12` : `${theme.accent}05`,
                        padding: '14px 18px',
                        borderRadius: '12px',
                        border: `1px solid ${hovered === index ? theme.accent : `${theme.accent}30`}`,
                        transition: 'all 0.3s'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '10px' }}>
                            <span style={{ fontSize: '16px', fontWeight: 'bold', color: theme.text }}>{item.title}</span>
                            <span style={{
                                fontSize: '12px',
                                color: theme.accent,
                                background: `${theme.accent}20`,
                                padding: '4px 10px',
                                borderRadius: '20px',
                                fontWeight: 'bold',
                                flexShrink: 0,
                                whiteSpace: 'nowrap'
                            }}>{item.year}</span>
                        </div>
                        <div style={{ fontSize: '13px', color: theme.accent, marginBottom: '6px', fontWeight: '600' }}>{item.company}</div>
                        <div style={{ fontSize: '13px', color: theme.text, opacity: 0.85, lineHeight: 1.55 }}>
                            {item.description}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

const FadeInSection = ({ children }) => {
    const [isVisible, setIsVisible] = useState(false);
    const domRef = useRef();

    useEffect(() => {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => setIsVisible(entry.isIntersecting));
        });
        if (domRef.current) observer.observe(domRef.current);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={domRef}
            style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                transition: 'opacity 0.6s ease-out, transform 0.6s ease-out'
            }}
        >
            {children}
        </div>
    );
};

const Section = ({ title, children, theme }) => (
    <div style={{ marginBottom: '35px' }}>
        <h3 style={{
            borderBottom: `1px solid ${theme.accent}20`,
            paddingBottom: '15px',
            marginBottom: '20px',
            color: theme.text,
            fontSize: '20px',
            letterSpacing: '2px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            transition: 'all 0.5s ease'
        }}>
            <span style={{ width: '8px', height: '8px', background: theme.accent, borderRadius: '50%', display: 'inline-block' }}></span>
            {title.toUpperCase()}
        </h3>
        {children}
    </div>
);

const ExpItem = ({ role, company, date, children, color, current, theme }) => (
    <div className="exp-item" style={{
        marginBottom: '30px',
        position: 'relative',
        paddingLeft: '30px',
        borderLeft: `2px solid ${theme.accent}20`,
        transition: 'all 0.5s ease'
    }}>
        <div style={{ position: 'absolute', left: '-6px', top: '0', width: '10px', height: '10px', borderRadius: '50%', background: color, boxShadow: `0 0 10px ${color}`, animation: current ? 'pulse-soft 2s ease-in-out infinite' : 'none' }}></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '18px', fontWeight: 'bold', color: theme.text, display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
                {role}
                {current && (
                    <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.6px', color: '#2ecc71', background: 'rgba(46,204,113,0.14)', border: '1px solid rgba(46,204,113,0.4)', padding: '2px 8px', borderRadius: '20px' }}>● NOW</span>
                )}
            </span>
            <span style={{ fontSize: '12px', color: '#aaa', background: `${theme.accent}10`, padding: '4px 10px', borderRadius: '20px', border: `1px solid ${theme.accent}20` }}>{date}</span>
        </div>
        <div style={{ fontSize: '15px', color: color, marginBottom: '12px', fontWeight: '600' }}>{company}</div>
        <ul style={{ margin: 0, paddingLeft: '15px', fontSize: '14px', color: theme.text, lineHeight: '1.7' }}>
            {children}
        </ul>
    </div>
);

const Tag = ({ label, highlight, theme }) => {
    const [isHovered, setIsHovered] = useState(false);

    return (
        <span
            className="skill-tag"
            style={{
                background: highlight ? `${theme.accent}20` : `${theme.accent}05`,
                border: highlight ? `1px solid ${theme.accent}50` : `1px solid ${theme.accent}20`,
                color: highlight ? theme.accent : theme.text,
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '500',
                cursor: 'default',
                transition: 'all 0.2s',
                display: 'inline-block',
                transform: isHovered ? 'translateY(-3px)' : 'translateY(0)',
                boxShadow: isHovered ? (highlight ? `0 5px 15px ${theme.accent}30` : '0 5px 15px rgba(0,0,0,0.2)') : 'none'
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {label}
        </span>
    );
};

export default UserProfile;