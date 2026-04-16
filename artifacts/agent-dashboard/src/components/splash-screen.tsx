import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence, useMotionValue, useTransform } from "framer-motion";

const BOOT_LINES = [
  { text: "NEXUS-OS v4.2.1 :: INITIALIZING KERNEL", delay: 0.3 },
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
  const progressRef = useRef(0);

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
      progressRef.current = eased * 100;
      setProgress(progressRef.current);
      if (raw < 1) {
        rafId = requestAnimationFrame(animateProgress);
      }
    };
    rafId = requestAnimationFrame(animateProgress);

    BOOT_LINES.forEach((line, i) => {
      setTimeout(() => {
        setVisibleLines(prev => [...prev, i]);
      }, line.delay * 1000);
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
          style={{ background: "#04040a" }}
        >
          <style>{`
            @keyframes scanline {
              0% { transform: translateY(-100%); }
              100% { transform: translateY(100vh); }
            }
            @keyframes gridPulse {
              0%, 100% { opacity: 0.03; }
              50% { opacity: 0.07; }
            }
            @keyframes ringExpand {
              0% { transform: scale(0.6); opacity: 0.8; }
              100% { transform: scale(2.4); opacity: 0; }
            }
            @keyframes logoGlow {
              0%, 100% { filter: drop-shadow(0 0 20px #FF3C0066) drop-shadow(0 0 40px #FF3C0033); }
              50% { filter: drop-shadow(0 0 35px #FF3C0099) drop-shadow(0 0 70px #FF3C0055) drop-shadow(0 0 100px #FF3C0022); }
            }
            @keyframes textGlitch {
              0%, 95%, 100% { transform: translateX(0); opacity: 1; }
              96% { transform: translateX(-2px); opacity: 0.8; }
              97% { transform: translateX(2px); opacity: 0.9; }
              98% { transform: translateX(-1px); opacity: 0.85; }
            }
            @keyframes cursorBlink {
              0%, 100% { opacity: 1; }
              50% { opacity: 0; }
            }
            @keyframes float {
              0%, 100% { transform: translateY(0px); }
              50% { transform: translateY(-8px); }
            }
            @keyframes hexRotate {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
            @keyframes dataStream {
              0% { transform: translateY(100%); opacity: 0; }
              10% { opacity: 1; }
              90% { opacity: 1; }
              100% { transform: translateY(-100%); opacity: 0; }
            }
            @keyframes progressGlow {
              0%, 100% { box-shadow: 0 0 8px #FF3C0088, 0 0 20px #FF3C0044; }
              50% { box-shadow: 0 0 16px #FF3C00bb, 0 0 40px #FF3C0077, 0 0 60px #FF3C0033; }
            }
          `}</style>

          {/* Grid background */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,60,0,0.04) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,60,0,0.04) 1px, transparent 1px)
              `,
              backgroundSize: "60px 60px",
              animation: "gridPulse 4s ease-in-out infinite",
            }}
          />

          {/* Radial vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(ellipse at center, transparent 30%, #04040a 80%)",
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
                background: `rgba(255, ${60 + Math.floor(p.opacity * 40)}, 0, ${p.opacity})`,
                boxShadow: `0 0 ${p.size * 3}px rgba(255,60,0,${p.opacity * 0.6})`,
              }}
              animate={{
                y: [-15, 15, -15],
                opacity: [p.opacity * 0.4, p.opacity, p.opacity * 0.4],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          ))}

          {/* Scanline effect */}
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{ opacity: 0.03 }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "3px",
                background: "linear-gradient(transparent, rgba(255,255,255,0.8), transparent)",
                animation: "scanline 4s linear infinite",
              }}
            />
          </div>

          {/* Cinematic letterbox bars */}
          <motion.div
            className="absolute top-0 left-0 right-0 pointer-events-none"
            initial={{ scaleY: 1 }}
            animate={{ scaleY: 1 }}
            exit={{ scaleY: 0 }}
            transition={{ duration: 0.6 }}
            style={{ transformOrigin: "top", background: "#04040a", height: "8vh", position: "absolute", top: 0, left: 0, right: 0 }}
          />
          <motion.div
            className="absolute bottom-0 left-0 right-0 pointer-events-none"
            initial={{ scaleY: 1 }}
            animate={{ scaleY: 1 }}
            exit={{ scaleY: 0 }}
            style={{ transformOrigin: "bottom", background: "#04040a", height: "8vh", position: "absolute", bottom: 0, left: 0, right: 0 }}
          />

          {/* Main content */}
          <div className="relative flex flex-col items-center gap-8 px-6" style={{ maxWidth: 600, width: "100%" }}>

            {/* Logo + rings */}
            <div className="relative flex items-center justify-center" style={{ width: 160, height: 160 }}>
              {/* Expanding rings */}
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  className="absolute rounded-[36%] border pointer-events-none"
                  style={{
                    width: "100%",
                    height: "100%",
                    borderColor: `rgba(255,60,0,${0.6 - i * 0.15})`,
                    borderWidth: 2,
                    animation: `ringExpand 2.4s ease-out infinite`,
                    animationDelay: `${i * 0.8}s`,
                  }}
                />
              ))}

              {/* Logo */}
              <motion.div
                initial={{ scale: 0.3, opacity: 0, rotate: -15 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 24,
                  background: "linear-gradient(135deg, #FF5A1F 0%, #FF3C00 50%, #CC2200 100%)",
                  animation: "logoGlow 2.5s ease-in-out infinite, float 6s ease-in-out infinite",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  zIndex: 1,
                }}
              >
                {/* Inner logo icon */}
                <svg width="60" height="60" viewBox="0 0 60 60" fill="none">
                  <circle cx="30" cy="22" r="10" fill="white" opacity="0.95" />
                  <rect x="14" y="36" width="32" height="6" rx="3" fill="white" opacity="0.9" />
                  <rect x="22" y="28" width="3" height="10" rx="1.5" fill="white" opacity="0.7" />
                  <rect x="35" y="28" width="3" height="10" rx="1.5" fill="white" opacity="0.7" />
                  <rect x="17" y="44" width="6" height="8" rx="3" fill="white" opacity="0.85" />
                  <rect x="37" y="44" width="6" height="8" rx="3" fill="white" opacity="0.85" />
                  <circle cx="30" cy="22" r="5" fill="rgba(255,60,0,0.6)" />
                  <circle cx="30" cy="22" r="2" fill="white" />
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
                className="font-mono font-black tracking-[0.3em] uppercase"
                style={{
                  fontSize: "clamp(1.4rem, 4vw, 2rem)",
                  color: "#ffffff",
                  animation: "textGlitch 6s ease-in-out infinite",
                  letterSpacing: "0.3em",
                }}
              >
                NEXUS
                <span style={{ color: "#FF3C00" }}> AGENT</span>
              </div>
              <div
                className="font-mono tracking-[0.5em] uppercase mt-1"
                style={{
                  fontSize: "clamp(0.6rem, 2vw, 0.75rem)",
                  color: "rgba(255,60,0,0.7)",
                  letterSpacing: "0.5em",
                }}
              >
                AUTONOMOUS OPERATING SYSTEM
              </div>
            </motion.div>

            {/* Divider line */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.8, ease: "easeOut" }}
              style={{
                width: "100%",
                height: 1,
                background: "linear-gradient(90deg, transparent, rgba(255,60,0,0.6), transparent)",
              }}
            />

            {/* Boot log terminal */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.5 }}
              className="w-full"
              style={{
                background: "rgba(255,60,0,0.03)",
                border: "1px solid rgba(255,60,0,0.12)",
                borderRadius: 8,
                padding: "16px 20px",
                minHeight: 180,
                fontFamily: "'Courier New', monospace",
                fontSize: "clamp(0.6rem, 1.5vw, 0.72rem)",
                lineHeight: 1.8,
              }}
            >
              {BOOT_LINES.map((line, i) => (
                <AnimatePresence key={i}>
                  {visibleLines.includes(i) && (
                    <motion.div
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      style={{
                        color: line.highlight
                          ? "#FF3C00"
                          : i === visibleLines.length - 1 && !line.highlight
                          ? "rgba(0,255,140,0.85)"
                          : "rgba(0,255,140,0.5)",
                        fontWeight: line.highlight ? "bold" : "normal",
                        letterSpacing: line.highlight ? "0.15em" : "0.02em",
                      }}
                    >
                      {line.text}
                      {i === visibleLines[visibleLines.length - 1] && !done && (
                        <span
                          style={{
                            display: "inline-block",
                            width: "0.5em",
                            height: "1em",
                            background: "rgba(0,255,140,0.8)",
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
                style={{ fontSize: "0.65rem", color: "rgba(255,60,0,0.7)", letterSpacing: "0.1em" }}
              >
                <span>SYSTEM BOOT</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div
                className="w-full relative overflow-hidden"
                style={{
                  height: 4,
                  background: "rgba(255,60,0,0.1)",
                  borderRadius: 2,
                  border: "1px solid rgba(255,60,0,0.15)",
                }}
              >
                <motion.div
                  style={{
                    height: "100%",
                    width: `${progress}%`,
                    background: "linear-gradient(90deg, #CC2200, #FF3C00, #FF6A35)",
                    borderRadius: 2,
                    animation: "progressGlow 1.5s ease-in-out infinite",
                  }}
                />
                {/* Shimmer */}
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: `${progress - 4}%`,
                    width: "4%",
                    height: "100%",
                    background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.6), transparent)",
                    filter: "blur(2px)",
                  }}
                />
              </div>

              {/* Sub-metrics */}
              <div
                className="flex justify-between mt-2 font-mono"
                style={{ fontSize: "0.58rem", color: "rgba(255,255,255,0.2)", letterSpacing: "0.05em" }}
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
