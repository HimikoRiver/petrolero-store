type StoryOilFlowProps = {
  reducedMotion: boolean;
};

/** Layered, transparent gold oil ribbons over the existing story artwork. */
export default function StoryOilFlow({ reducedMotion }: StoryOilFlowProps) {
  return (
    <div className="petrolero-story-oil-flow" data-reduced-motion={reducedMotion} aria-hidden="true">
      <svg className="petrolero-story-oil-art" viewBox="0 0 640 230" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <linearGradient id="story-oil-body" x1="0" y1="0" x2=".12" y2="1">
            <stop stopColor="#d99025" stopOpacity=".02" />
            <stop offset=".25" stopColor="#f4a528" stopOpacity=".13" />
            <stop offset=".49" stopColor="#301a03" stopOpacity=".54" />
            <stop offset=".68" stopColor="#f9aa2b" stopOpacity=".32" />
            <stop offset=".83" stopColor="#ffdc8c" stopOpacity=".7" />
            <stop offset="1" stopColor="#754005" stopOpacity=".05" />
          </linearGradient>
          <linearGradient id="story-oil-edge" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#925310" stopOpacity=".08" />
            <stop offset=".17" stopColor="#e9a43c" stopOpacity=".8" />
            <stop offset=".3" stopColor="#ffe7ad" />
            <stop offset=".46" stopColor="#a8610c" />
            <stop offset=".61" stopColor="#fff0b8" />
            <stop offset=".69" stopColor="#ffb02b" />
            <stop offset=".87" stopColor="#e1a34b" />
            <stop offset="1" stopColor="#986018" stopOpacity=".28" />
          </linearGradient>
          <linearGradient id="story-oil-trail" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#9b5911" stopOpacity="0" />
            <stop offset=".36" stopColor="#a56117" stopOpacity=".5" />
            <stop offset=".58" stopColor="#ffcc72" stopOpacity=".9" />
            <stop offset="1" stopColor="#9b5911" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="story-oil-bubble" cx=".35" cy=".23" r=".82">
            <stop stopColor="#fff1ba" stopOpacity=".9" />
            <stop offset=".17" stopColor="#e5a13c" stopOpacity=".32" />
            <stop offset=".5" stopColor="#3a1c04" stopOpacity=".13" />
            <stop offset=".82" stopColor="#c57b15" stopOpacity=".7" />
            <stop offset="1" stopColor="#ffdc8a" stopOpacity=".95" />
          </radialGradient>
          <filter id="story-oil-soft-glow" x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <g className="petrolero-story-oil-ribbons">
          <path d="M-25 34 C100 -17 155 102 303 104 S490 13 665 12" fill="none" stroke="url(#story-oil-trail)" strokeWidth="1.5" opacity=".6" />
          <path d="M-25 48 C101 3 154 126 303 127 S492 28 665 23 C497 48 445 157 307 153 S113 36 -25 81 Z" fill="url(#story-oil-body)" />
          <path d="M-25 55 C100 14 162 145 307 145 S492 39 665 29" fill="none" stroke="url(#story-oil-edge)" strokeWidth="8" opacity=".35" filter="url(#story-oil-soft-glow)" />
          <path d="M-25 55 C100 14 162 145 307 145 S492 39 665 29" fill="none" stroke="url(#story-oil-edge)" strokeWidth="2.6" />
          <path d="M-25 69 C100 30 157 154 308 155 S489 46 665 38" fill="none" stroke="url(#story-oil-edge)" strokeWidth="1.25" opacity=".78" />
          <path d="M-25 40 C96 0 162 130 300 128 S480 18 665 17" fill="none" stroke="url(#story-oil-edge)" strokeWidth="1.1" opacity=".58" />
          <path className="petrolero-story-oil-filament" d="M18 219 C119 171 195 181 283 190 S450 140 550 72 S624 43 665 37" fill="none" stroke="url(#story-oil-trail)" strokeWidth="1.5" />
        </g>
        <g fill="url(#story-oil-bubble)" stroke="#d99a37" strokeWidth=".55">
          <circle className="petrolero-story-oil-bubble" cx="147" cy="170" r="6" />
          <circle className="petrolero-story-oil-bubble" cx="237" cy="64" r="4" />
          <circle className="petrolero-story-oil-bubble" cx="394" cy="182" r="2.5" />
        </g>
      </svg>
    </div>
  );
}
