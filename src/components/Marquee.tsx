interface MarqueeProps {
  items: string[];
}

/** Infinite horizontal ticker — part of the BIGBOY-style card energy. */
export function Marquee({ items }: MarqueeProps) {
  const row = (
    <div className="marquee-row" aria-hidden="true">
      {items.map((item, i) => (
        <span className="marquee-item" key={`${item}-${i}`}>
          {item}
          <span className="marquee-star">✦</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee" role="marquee" aria-label={items.join(' · ')}>
      <div className="marquee-track">
        {row}
        {row}
      </div>
    </div>
  );
}
