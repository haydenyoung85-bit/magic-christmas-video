export default function Snow() {
  const flakes = Array.from({ length: 14 }, (_, i) => ({
    left: `${(i * 7.3) % 100}%`,
    dur: `${6 + (i % 5)}s`,
    delay: `${-(i * 0.9)}s`,
  }));
  return (
    <div aria-hidden>
      {flakes.map((f, i) => (
        <span key={i} className="snow" style={{ left: f.left, animationDuration: f.dur, animationDelay: f.delay }}>
          ❄
        </span>
      ))}
    </div>
  );
}
