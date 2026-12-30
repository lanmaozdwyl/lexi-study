import styles from "./study-companion.module.css";

const pose = {
  idle: "idle", correct: "right", wrong: "care", streak: "joy",
  focus: "focus", thinking: "think", encourage: "encourage",
} as const;

export type StudyCompanionMood = keyof typeof pose;
type Props = {
  mood: StudyCompanionMood;
  size?: "sm" | "md" | "lg" | "home";
  variant?: "light" | "dark";
  studying?: boolean;
};

// The two silhouettes share the same face and paper crown. Draw them inline
// so the first frame, small-size features and reduced motion stay in sync.
function Portrait({ night, mood, small }: { night: boolean; mood: StudyCompanionMood; small: boolean }) {
  const happy = mood === "correct" || mood === "streak";
  const thinking = mood === "thinking";
  const focused = mood === "focus";
  const radius = (night ? 11.5 : 10.5) + (small ? 2 : 0);
  function eye(sign: number) {
    const x = sign * (night ? 50 : 51);
    if (happy || (mood === "encourage" && sign > 0)) {
      return <path d={`M${x - 16} 3q16 ${mood === "streak" ? -29 : -21} 32 0`}
        stroke="currentColor" strokeWidth={night ? 10 : 9} strokeLinecap="round" fill="none" />;
    }
    return <ellipse className={styles.eye} cx={x + (thinking ? 8 : focused ? -6 : 0)}
      cy={thinking ? -9 : focused ? 6 : mood === "wrong" ? 3 : 0} rx={radius} ry={night ? focused ? 20 : 24 : radius} />;
  }
  const bend = mood === "wrong" ? 5 : focused ? 3 : happy || mood === "encourage" ? 22 : 13;
  const face = (
    <g transform={night ? "translate(259 199) rotate(-6)" : "translate(228 236) rotate(8)"}
      color={night ? "#b4ffea" : "#13402a"}>
      <g className={styles.features} fill="currentColor">
        <g className={styles.eyes}>{eye(-1)}{eye(1)}</g>
        {thinking ? <ellipse cx="4" cy="16" rx="7" ry="9" /> : mood === "streak"
          ? <path d="M-27 9Q1 21 27 9C26 52-22 50-27 9Z" />
          : <path d={`M-14 13 q14 ${bend} 28 0`} fill="none" stroke="currentColor" strokeWidth={small ? 10 : 7} strokeLinecap="round" />}
      </g>
    </g>
  );
  return (
    <svg focusable="false" viewBox="0 0 500 500"
      className={`${styles.actor} ${night ? styles.lantern : styles.mint} ${styles[pose[mood]]}`}>
      {mood === "streak" && <g className={styles.pops} fill="#ecaa36">
        <path d="M50 110Q54 136 75 138Q52 141 50 166Q47 141 25 138Q48 135 50 110Z" />
        <path d="M421 49Q424 80 450 83Q423 86 421 117Q417 86 391 83Q417 78 421 49Z" />
      </g>}
      <g key={mood} className={styles.swim}>
        {night ? <>
        <g fill="#2cbfdc">
        <path className={styles.ribbon} d="M176 282C185 332 152 341 121 341C62 340 57 409 91 406C113 404 101 382 141 376C183 370 203 344 208 286Z"/>
        <path className={styles.ribbon} d="M245 286C250 329 193 341 205 391C210 414 245 415 246 436C248 450 220 452 228 472C237 493 298 467 299 435C301 399 274 399 262 383C243 358 283 335 288 296Z"/>
        <path className={styles.ribbon} d="M306 296Q285 363 348 380C400 390 375 421 404 416C440 409 428 352 381 346C336 340 330 325 348 283Z"/>
        </g>
        <g className={styles.bell}><path fill="#7eece6" d="M101 281Q123 320 165 299C194 285 192 329 245 303C278 287 291 323 327 297C356 275 380 321 411 262L336 218L117 230Z"/>
        <path fill="#1f53e4" d="M79 230C100 109 282 16 371 135C436 218 447 300 368 273C331 259 331 310 277 290C236 275 232 317 184 287C144 267 131 310 98 287C79 275 74 257 79 230Z"/>
        <path fill="#081c8d" d="M119 230C140 203 162 230 188 192C224 137 271 101 311 132C331 147 348 172 386 204C413 237 406 261 375 247C336 229 293 288 249 271C192 245 186 264 150 273Q95 281 119 230Z"/>
        <path className={styles.spark} fill="#ffe05a" d="M283 133Q284 145 298 150Q286 154 285 169Q281 156 269 151Q281 148 283 133Z"/>
        {face}<g className={styles.hat}><path fill="#ffc636" d="M135 85L184 72L199 37L234 59L272 46L254 93L169 120Z"/>
        <path fill="#e99310" d="M135 85L184 72L199 37L216 83L207 90ZM199 37L234 59L272 46L216 83Z"/><path fill="#ffe05a" d="M180 83L199 37L216 83Z"/></g></g>
        </> : <>
        <g fill="#a4cbb0"><path d="M112 402C72 432 98 466 149 436L240 445C282 492 318 440 277 416Z"/></g>
        <g fill="#b0d3b9">
        <path className={styles.fluke} d="M335 241C377 221 369 205 345 196C302 180 306 137 321 118Q328 110 335 122C348 138 376 126 388 158C412 135 421 152 441 128Q449 117 455 132C477 191 422 199 404 216C394 224 399 255 384 297L340 313Z"/>
        <path className={styles.flipper} d="M107 314C63 291 30 253 46 231Q71 199 111 269L135 302Z"/>
        <path d="M83 305C102 121 285 98 350 238C363 242 376 239 390 240C391 316 347 394 265 439C154 469 54 412 83 305Z"/></g>
        <path fill="#f9e9d0" d="M130 297 Q196 328 277 312 C286 344 315 396 267 429 C212 466 120 443 99 392Q80 346 130 297Z"/>
        <g fill="#f46027">
        <path className={styles.knot} d="M280 307Q287 292 304 299Q315 279 347 277Q354 280 341 299Q334 310 310 313Q328 323 324 354Q321 361 306 354Q290 349 290 328Q282 327 279 319Z"/>
        <path d="M107 263Q159 324 279 305Q296 299 291 316Q219 346 184 353Q175 354 161 344Q114 313 107 263Z"/></g>
        {face}<g className={styles.hat}><path fill="#ffc437" d="M54 163L122 132L155 45Q157 39 164 44L228 87L313 61Q322 58 319 66L280 159Q211 149 107 220L53 171Q49 167 54 163"/>
        <path fill="#ef8d27" d="M113 152L157 42L189 129ZM228 87L316 61L247 100Z"/></g>
        </>}
      </g>
    </svg>
  );
}

export function StudyCompanion({ mood, size = "sm", variant, studying }: Props) {
  const small = size === "sm" || size === "md";
  return (
    <span className={styles.companion} data-mood={mood} data-studying={studying || undefined} data-size={size} data-variant={variant} aria-hidden="true">
      {variant !== "dark" && <Portrait night={false} mood={mood} small={small} />}
      {variant !== "light" && <Portrait night mood={mood} small={small} />}
    </span>
  );
}
