"use client";
import { useEffect, useRef, useState } from "react";
import { createEngine } from "@/lib/showcase/engine";
import { SCENES } from "@/lib/showcase/scenes/index";

/** The animated hero: scripted scenes of the AI teammate building boards. */
export default function Showcase() {
  const stageRef = useRef(null), canvasRef = useRef(null), engineRef = useRef(null);
  const fillRefs = useRef([]), tabRefs = useRef([]), listRef = useRef(null);
  const elapsed = useRef(0), pausedRef = useRef(false);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const c = canvasRef.current;
    const ro = new ResizeObserver(() => { stageRef.current.style.transform = `scale(${c.clientWidth / 1100})`; });
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(c);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);

  useEffect(() => {
    if (!started) return;
    const engine = engineRef.current ?? (engineRef.current = createEngine(stageRef.current));
    elapsed.current = 0;
    fillRefs.current.forEach((f) => f && (f.style.width = "0"));
    const list = listRef.current, tab = tabRefs.current[active];
    if (list && tab) list.scrollTo({ left: tab.offsetLeft - list.clientWidth / 2 + tab.offsetWidth / 2, behavior: "smooth" });
    let cancelled = false;
    engine.play(SCENES[active]).then((done) => {
      if (cancelled || !done) return;
      if (fillRefs.current[active]) fillRefs.current[active].style.width = "100%";
      if (!engine.reducedMotion) setActive((i) => (i + 1) % SCENES.length);
    });
    return () => { cancelled = true; engine.stop(); };
  }, [active, nonce, started]);

  useEffect(() => { pausedRef.current = paused; engineRef.current?.setPaused(paused); }, [paused]);

  useEffect(() => {
    let raf, last = 0;
    const tick = (now) => {
      if (last && !pausedRef.current && started) elapsed.current += now - last;
      last = now;
      const f = fillRefs.current[active];
      if (f) f.style.width = Math.min(100, (elapsed.current / SCENES[active].est) * 100) + "%";
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, started]);

  return (
    <>
      <div className="stagewrap">
        <div className="tabs" role="tablist" aria-label="Scenarios" ref={listRef}>
          {SCENES.map((s, i) => (
            <button key={s.name} ref={(el) => (tabRefs.current[i] = el)} className="tab" role="tab" aria-selected={i === active}
              onClick={() => (i === active ? setNonce((n) => n + 1) : setActive(i))}>
              <i className="fill" ref={(el) => (fillRefs.current[i] = el)} /><span>{s.name}</span>
            </button>
          ))}
        </div>
        <div className="rim">
          <div className="canvas" ref={canvasRef} role="img" aria-label="Animated demo of the AI teammate building a roadmap board while teammates comment">
            <div className="stage" ref={stageRef}><div className="world" /></div>
          </div>
        </div>
      </div>
      <div className="controls">
        <button className="ctl" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? "Play" : "Pause"}</button>
        <button className="ctl" onClick={() => setNonce((n) => n + 1)}>Replay scene</button>
      </div>
    </>
  );
}
