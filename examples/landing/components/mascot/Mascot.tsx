export type MascotPose = 'read' | 'act' | 'safe' | 'wave' | 'think';

const INK = 'var(--ink, #0c0e11)';
const RED = 'var(--accent, #c42d08)';
const S = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Pose-specific arms and props. Body is shared. */
function Props({ pose }: { pose: MascotPose }) {
  switch (pose) {
    case 'read':
      return (
        <g {...S} fill="none">
          {/* page held in left hand */}
          <path d="M28 76 L14 84" />
          <g transform="rotate(-8 14 90)">
            <rect x="2" y="78" width="22" height="28" rx="2" fill="#fff" />
            <path d="M7 86h12M7 92h12M7 98h8" strokeWidth="2.5" />
          </g>
          <circle cx="14" cy="84" r="5" fill="#ffd23f" />
          {/* magnifier on right eye */}
          <path d="M94 76 L100 58" />
          <circle cx="88" cy="48" r="13" fill="#bfe6ff" fillOpacity=".55" />
          <path d="M97 57 L106 68" strokeWidth="6" />
          <circle cx="100" cy="62" r="5" fill="#ffd23f" />
        </g>
      );
    case 'act':
      return (
        <g {...S} fill="none">
          <path d="M94 74 L104 90" />
          <path d="M26 72 L14 56" />
          <circle cx="12" cy="52" r="6" fill="#ffd23f" />
          {/* big red button */}
          <rect x="84" y="104" width="34" height="10" rx="3" fill={INK} />
          <path d="M89 104 q0 -16 12 -16 q12 0 12 16 z" fill={RED} />
          <path d="M95 96 q3 -4 8 -3" strokeWidth="2.5" stroke="#fff" />
          <circle cx="104" cy="88" r="5" fill="#ffd23f" />
        </g>
      );
    case 'safe':
      return (
        <g {...S} fill="none">
          {/* palm up: stop */}
          <path d="M26 74 L14 62" />
          <rect x="5" y="40" width="20" height="24" rx="9" fill="#ffd23f" />
          <path d="M11 44v8M15 42v10M19 44v8" strokeWidth="2.5" />
          {/* red stamp */}
          <path d="M94 74 L104 84" />
          <rect x="98" y="76" width="14" height="14" rx="5" fill="#ffd23f" />
          <path d="M105 90v6" />
          <rect x="94" y="96" width="24" height="10" rx="2" fill={RED} />
          <path d="M90 108h32" />
        </g>
      );
    case 'wave':
      return (
        <g {...S} fill="none">
          <path d="M26 74 L16 92" />
          <g className="m-wave">
            <path d="M94 66 L106 44" />
            <circle cx="108" cy="38" r="7" fill="#ffd23f" />
            <path d="M104 31l-2-5M109 30l0-6M113 32l3-5" strokeWidth="2.5" />
          </g>
        </g>
      );
    case 'think':
      return (
        <g {...S} fill="none">
          <path d="M26 74 L16 92" />
          <path d="M94 76 Q80 84 74 72" />
          <circle cx="72" cy="70" r="5" fill="#ffd23f" />
          {/* bubble pulled in so its stroke clears the 120 viewBox edge */}
          <g transform="translate(-6 -2)">
            <circle cx="99" cy="42" r="3" fill="#fff" />
            <circle cx="107" cy="30" r="9" fill="#fff" />
            <path d="M103 27q0-4 4-4t4 3q0 3-4 4" strokeWidth="3" stroke={RED} />
            <path d="M107 34v.5" strokeWidth="3.5" stroke={RED} />
          </g>
        </g>
      );
  }
}

export default function Mascot({ pose, size = 88, className = '' }: { pose: MascotPose; size?: number; className?: string }) {
  const squint = pose === 'read';
  return (
    <svg className={`mascot mascot-${pose} ${className}`.trim()} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <g className="m-bob">
        {/* antenna */}
        <g className="m-ant" {...S} fill="none">
          <path d="M60 26 Q58 16 64 10" />
          <circle cx="65" cy="8" r="6" fill={RED} />
        </g>
        {/* feet + hard offset shadow */}
        <g {...S} fill={INK}>
          <rect x="38" y="96" width="16" height="10" rx="4" />
          <rect x="66" y="96" width="16" height="10" rx="4" />
          <rect x="31" y="31" width="64" height="66" rx="26" stroke="none" />
        </g>
        <rect x="26" y="26" width="64" height="66" rx="26" fill="#ffd23f" {...S} />
        {/* screen face */}
        <rect x="34" y="37" width="48" height="33" rx="14" fill="#0c0e11" {...S} strokeWidth={3} />
        <g className="m-eyes" fill="#fff">
          {squint ? (
            <>
              <ellipse cx="48" cy="52" rx="6" ry="3.5" />
              <ellipse cx="68" cy="52" rx="6" ry="3.5" />
            </>
          ) : (
            <>
              <ellipse cx="48" cy="52" rx="6.5" ry="9" />
              <ellipse cx="68" cy="52" rx="6.5" ry="9" />
              <circle cx="50" cy="54" r="3" fill="#0c0e11" />
              <circle cx="70" cy="54" r="3" fill="#0c0e11" />
            </>
          )}
        </g>
        <path d="M54 63q4 4 8 0" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        {/* red stamp cheek + belly mark */}
        <circle cx="40" cy="80" r="5" fill={RED} />
        <path d="M54 82l4 4 8-9" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Props pose={pose} />
      </g>
    </svg>
  );
}
