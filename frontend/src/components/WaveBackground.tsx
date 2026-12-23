import type { ReactElement } from 'react';

export function WaveBackground(): ReactElement {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Dégradé de fond doux */}
      <div className="absolute inset-0 bg-gradient-to-b from-nabd-green/10 via-transparent to-nabd-red/10 dark:from-nabd-green/15 dark:via-slate-950 dark:to-nabd-red/15" />

      {/* Vague HAUT 1 */}
      <svg
        className="absolute top-0 left-0 w-[200%] h-40 md:h-56 opacity-40 dark:opacity-25 animate-[waveMove_13s_linear_infinite]"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        style={{ transform: 'scaleY(-1)' }}
      >
        <path
          fill="#0FA968"
          d="M0,224L48,213.3C96,203,192,181,288,181.3C384,181,480,203,576,213.3C672,224,768,224,864,208C960,192,1056,160,1152,160C1248,160,1344,192,1392,208L1440,224L1440,320L0,320Z"
        />
      </svg>

      {/* Vague HAUT 2 */}
      <svg
        className="absolute top-0 left-0 w-[200%] h-32 md:h-44 opacity-30 dark:opacity-20 animate-[waveMoveReverse_17s_linear_infinite]"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        style={{ transform: 'scaleY(-1)' }}
      >
        <path
          fill="#E5254B"
          d="M0,256L60,245.3C120,235,240,213,360,218.7C480,224,600,256,720,266.7C840,277,960,267,1080,240C1200,213,1320,171,1380,149.3L1440,128L1440,320L0,320Z"
        />
      </svg>

      {/* Vague BAS 1 */}
      <svg
        className="absolute -bottom-8 left-0 w-[200%] h-40 md:h-52 opacity-30 dark:opacity-20 animate-[waveBottomMove_16s_linear_infinite]"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
      >
        <path
          fill="#0FA968"
          d="M0,224L48,213.3C96,203,192,181,288,181.3C384,181,480,203,576,213.3C672,224,768,224,864,208C960,192,1056,160,1152,160C1248,160,1344,192,1392,208L1440,224L1440,320L0,320Z"
        />
      </svg>

      {/* Vague BAS 2 */}
      <svg
        className="absolute -bottom-12 left-0 w-[200%] h-48 md:h-60 opacity-20 dark:opacity-15 animate-[waveBottomMove_21s_linear_infinite_reverse]"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
      >
        <path
          fill="#0A7D4D"
          d="M0,288L80,266.7C160,245,320,203,480,197.3C640,192,800,224,960,240C1120,256,1280,256,1360,256L1440,256L1440,320L0,320Z"
        />
      </svg>
    </div>
  );
}