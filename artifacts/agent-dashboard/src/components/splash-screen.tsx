import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

const BOOT_LINES = [
  { text: "NexusOps v4.2.1 :: INITIALIZING KERNEL", delay: 0.3 },
  { text: ">> Loading autonomous agent runtime...", delay: 0.7 },
  { text: ">> Establishing neural mesh connectivity...", delay: 1.1 },
  { text: ">> Mounting encrypted agent vaults...", delay: 1.5 },
  { text: ">> Validating quantum execution chains...", delay: 1.9 },
  { text: ">> Calibrating temporal inference engine...", delay: 2.2 },
  { text: ">> Synchronizing distributed tool registry...", delay: 2.5 },
  { text: ">> All systems nominal. Booting interface...", delay: 3.0 },
  { text: "[ SYSTEM READY ]", delay: 3.4, highlight: true },
];

const PARTICLE_COUNT = 60;

function useParticles() {
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 2 + 0.5,
    duration: Math.random() * 8 + 4,
    delay: Math.random() * 6,
    opacity: Math.random() * 0.5 + 0.1,
  }));
}

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [visibleLines, setVisibleLines] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [exiting, setExiting] = useState(false);
  const particles = useRef(useParticles()).current;

  useEffect(() => {
    const startTime = performance.now();
    const totalDuration = 4000;

    let rafId: number;
    const animateProgress = (now: number) => {
      const elapsed = now - startTime;
      const raw = Math.min(elapsed / totalDuration, 1);
      const eased = raw < 0.5
        ? 4 * raw * raw * raw
        : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      setProgress(eased * 100);
      if (raw < 1) rafId = requestAnimationFrame(animateProgress);
    };
    rafId = requestAnimationFrame(animateProgress);

    BOOT_LINES.forEach((line, i) => {
      setTimeout(() => setVisibleLines(prev => [...prev, i]), line.delay * 1000);
    });

    const doneTimer = setTimeout(() => {
      setDone(true);
      setTimeout(() => {
        setExiting(true);
        setTimeout(onComplete, 800);
      }, 600);
    }, 4200);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      {!exiting && (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden"
          style={{ background: "#020c16" }}
        >
          <style>{`
            @keyframes scanline {
              0% { transform: translateY(-100%); }
              100% { transform: translateY(100vh); }
            }
            @keyframes gridPulse {
              0%, 100% { opacity: 0.04; }
              50% { opacity: 0.09; }
            }
            @keyframes ringExpand {
              0% { transform: scale(0.6); opacity: 0.7; }
              100% { transform: scale(2.6); opacity: 0; }
            }
            @keyframes logoGlow {
              0%, 100% { filter: drop-shadow(0 0 18px #00c8ff55) drop-shadow(0 0 40px #0066ff33); }
              50% { filter: drop-shadow(0 0 32px #00c8ff99) drop-shadow(0 0 65px #0066ff66) drop-shadow(0 0 90px #00c8ff22); }
            }
            @keyframes nodeOrbit {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
            @keyframes nodePulse {
              0%, 100% { opacity: 0.6; transform: scale(1); }
              50% { opacity: 1; transform: scale(1.3); }
            }
            @keyframes textGlitch {
              0%, 94%, 100% { transform: translateX(0); opacity: 1; }
              95% { transform: translateX(-2px); opacity: 0.8; }
              96% { transform: translateX(2px); opacity: 0.9; }
              97% { transform: translateX(-1px); opacity: 0.85; }
            }
            @keyframes cursorBlink {
              0%, 100% { opacity: 1; }
              50% { opacity: 0; }
            }
            @keyframes float {
              0%, 100% { transform: translateY(0px); }
              50% { transform: translateY(-10px); }
            }
            @keyframes progressGlow {
              0%, 100% { box-shadow: 0 0 8px #00c8ff66, 0 0 20px #0066ff33; }
              50% { box-shadow: 0 0 16px #00c8ffaa, 0 0 36px #0066ff66, 0 0 55px #00c8ff22; }
            }
            @keyframes circuitTrace {
              0% { stroke-dashoffset: 400; opacity: 0; }
              20% { opacity: 1; }
              80% { opacity: 1; }
              100% { stroke-dashoffset: 0; opacity: 0.3; }
            }
          `}</style>

          {/* Circuit-board grid background */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: `
                linear-gradient(rgba(0,200,255,0.05) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0,200,255,0.05) 1px, transparent 1px)
              `,
              backgroundSize: "50px 50px",
              animation: "gridPulse 4s ease-in-out infinite",
            }}
          />

          {/* Perspective floor grid at bottom */}
          <div
            className="absolute bottom-0 left-0 right-0 pointer-events-none"
            style={{
              height: "35vh",
              background: "linear-gradient(to bottom, transparent, rgba(0,200,255,0.04))",
              backgroundImage: `
                linear-gradient(rgba(0,200,255,0.12) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0,200,255,0.06) 1px, transparent 1px)
              `,
              backgroundSize: "60px 30px",
              maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.8) 60%)",
              WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.8) 60%)",
              transform: "perspective(400px) rotateX(40deg)",
              transformOrigin: "bottom",
            }}
          />

          {/* Radial vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(ellipse 70% 70% at center, transparent 20%, #020c16 80%)",
            }}
          />

          {/* Floating particles */}
          {particles.map(p => (
            <motion.div
              key={p.id}
              className="absolute rounded-full pointer-events-none"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: p.size,
                height: p.size,
                background: `rgba(0, ${150 + Math.floor(p.opacity * 80)}, 255, ${p.opacity})`,
                boxShadow: `0 0 ${p.size * 4}px rgba(0,200,255,${p.opacity * 0.5})`,
              }}
              animate={{
                y: [-12, 12, -12],
                opacity: [p.opacity * 0.3, p.opacity, p.opacity * 0.3],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          ))}

          {/* Scanline */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ opacity: 0.04 }}>
            <div style={{
              position: "absolute", top: 0, left: 0, right: 0, height: "3px",
              background: "linear-gradient(transparent, rgba(0,200,255,0.9), transparent)",
              animation: "scanline 4.5s linear infinite",
            }} />
          </div>

          {/* Letterbox bars */}
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "7vh", background: "#020c16", zIndex: 2 }} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "7vh", background: "#020c16", zIndex: 2 }} />

          {/* Main content */}
          <div className="relative flex flex-col items-center gap-7 px-6" style={{ maxWidth: 580, width: "100%", zIndex: 3 }}>

            {/* Logo + rings */}
            <div className="relative flex items-center justify-center" style={{ width: 170, height: 170 }}>
              {/* Expanding rings */}
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  className="absolute pointer-events-none"
                  style={{
                    width: "100%",
                    height: "100%",
                    border: `1.5px solid rgba(0,200,255,${0.55 - i * 0.12})`,
                    clipPath: "polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)",
                    animation: `ringExpand 2.6s ease-out infinite`,
                    animationDelay: `${i * 0.85}s`,
                  }}
                />
              ))}

              {/* NexusOps logo — octagon with network node */}
              <motion.div
                initial={{ scale: 0.3, opacity: 0, rotate: -20 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                style={{
                  width: 130,
                  height: 130,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  zIndex: 1,
                  animation: "logoGlow 2.5s ease-in-out infinite, float 6s ease-in-out infinite",
                }}
              >
                <svg width="130" height="130" viewBox="0 0 130 130" fill="none">
                  {/* Octagon background */}
                  <polygon
                    points="39,5 91,5 125,39 125,91 91,125 39,125 5,91 5,39"
                    fill="#051525"
                    stroke="url(#cyanGrad)"
                    strokeWidth="2"
                  />
                  {/* Inner octagon glow ring */}
                  <polygon
                    points="43,12 87,12 118,43 118,87 87,118 43,118 12,87 12,43"
                    fill="none"
                    stroke="rgba(0,200,255,0.2)"
                    strokeWidth="1"
                  />
                  {/* Network node arms */}
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
                    const rad = (angle * Math.PI) / 180;
                    const x1 = 65 + Math.cos(rad) * 14;
                    const y1 = 65 + Math.sin(rad) * 14;
                    const x2 = 65 + Math.cos(rad) * 32;
                    const y2 = 65 + Math.sin(rad) * 32;
                    return (
                      <g key={i}>
                        <line x1={x1} y1={y1} x2={x2} y2={y2}
                          stroke="url(#cyanGrad)" strokeWidth="1.5" strokeLinecap="round" />
                        <circle cx={x2} cy={y2} r="3.5"
                          fill="#00c8ff"
                          style={{ animation: `nodePulse 2s ease-in-out infinite`, animationDelay: `${i * 0.25}s` }}
                        />
                      </g>
                    );
                  })}
                  {/* Central hub */}
                  <circle cx="65" cy="65" r="12" fill="#051525" stroke="url(#cyanGrad)" strokeWidth="2" />
                  <circle cx="65" cy="65" r="6" fill="#00c8ff" opacity="0.9" />
                  <circle cx="65" cy="65" r="3" fill="white" />
                  {/* Gradient def */}
                  <defs>
                    <linearGradient id="cyanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#00c8ff" />
                      <stop offset="100%" stopColor="#0066ff" />
                    </linearGradient>
                  </defs>
                </svg>
              </motion.div>
            </div>

            {/* App title */}
            <motion.div
              className="text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.7, ease: "easeOut" }}
            >
              <div
                className="font-sans font-black tracking-[0.1em]"
                style={{
                  fontSize: "clamp(1.6rem, 5vw, 2.4rem)",
                  color: "#ffffff",
                  animation: "textGlitch 6s ease-in-out infinite",
                }}
              >
                Nexus<span style={{
                  background: "linear-gradient(90deg, #00c8ff, #0066ff)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}>Ops</span>
              </div>
              <div
                className="font-mono tracking-[0.45em] uppercase mt-1"
                style={{
                  fontSize: "clamp(0.55rem, 1.8vw, 0.7rem)",
                  color: "rgba(0,200,255,0.65)",
                  letterSpacing: "0.45em",
                }}
              >
                AUTONOMOUS OPERATING SYSTEM
              </div>
            </motion.div>

            {/* Divider */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.8, ease: "easeOut" }}
              style={{
                width: "100%",
                height: 1,
                background: "linear-gradient(90deg, transparent, rgba(0,200,255,0.6), transparent)",
              }}
            />

            {/* Boot log terminal */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.5 }}
              className="w-full"
              style={{
                background: "rgba(0,200,255,0.02)",
                border: "1px solid rgba(0,200,255,0.1)",
                borderRadius: 8,
                padding: "14px 18px",
                minHeight: 170,
                fontFamily: "'Courier New', monospace",
                fontSize: "clamp(0.58rem, 1.4vw, 0.7rem)",
                lineHeight: 1.85,
              }}
            >
              {BOOT_LINES.map((line, i) => (
                <AnimatePresence key={i}>
                  {visibleLines.includes(i) && (
                    <motion.div
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      style={{
                        color: line.highlight
                          ? "#00c8ff"
                          : i === visibleLines.length - 1 && !line.highlight
                          ? "rgba(0,220,255,0.9)"
                          : "rgba(0,180,255,0.45)",
                        fontWeight: line.highlight ? "bold" : "normal",
                        letterSpacing: line.highlight ? "0.2em" : "0.02em",
                        textShadow: line.highlight ? "0 0 12px rgba(0,200,255,0.8)" : "none",
                      }}
                    >
                      {line.text}
                      {i === visibleLines[visibleLines.length - 1] && !done && (
                        <span
                          style={{
                            display: "inline-block",
                            width: "0.5em",
                            height: "1em",
                            background: "rgba(0,200,255,0.85)",
                            marginLeft: 4,
                            verticalAlign: "middle",
                            animation: "cursorBlink 0.8s step-end infinite",
                          }}
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              ))}
            </motion.div>

            {/* Progress bar */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.5 }}
              className="w-full"
            >
              <div
                className="flex justify-between mb-2 font-mono"
                style={{ fontSize: "0.63rem", color: "rgba(0,200,255,0.65)", letterSpacing: "0.1em" }}
              >
                <span>SYSTEM BOOT</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div
                className="w-full relative overflow-hidden"
                style={{
                  height: 4,
                  background: "rgba(0,200,255,0.08)",
                  borderRadius: 2,
                  border: "1px solid rgba(0,200,255,0.12)",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${progress}%`,
                    background: "linear-gradient(90deg, #0044cc, #00c8ff, #66e8ff)",
                    borderRadius: 2,
                    transition: "width 0.05s linear",
                    animation: "progressGlow 1.5s ease-in-out infinite",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: `${Math.max(0, progress - 5)}%`,
                    width: "5%",
                    height: "100%",
                    background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)",
                    filter: "blur(2px)",
                  }}
                />
              </div>
              <div
                className="flex justify-between mt-2 font-mono"
                style={{ fontSize: "0.57rem", color: "rgba(0,200,255,0.2)", letterSpacing: "0.04em" }}
              >
                <span>MEM: {Math.round(progress * 0.87)}%</span>
                <span>CPU: {Math.round(progress * 0.42 + 12)}%</span>
                <span>NET: {Math.round(progress * 0.95)}ms</span>
                <span>ENC: AES-256-GCM</span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
