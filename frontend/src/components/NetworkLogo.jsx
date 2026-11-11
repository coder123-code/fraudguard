/** Generic, self-drawn network marks (deliberately not real brand logos). */
export default function NetworkLogo({ network = "visa", className = "" }) {
  if (network === "mastercard") {
    return (
      <svg viewBox="0 0 56 34" className={className} aria-label="Card network mark">
        <circle cx="21" cy="17" r="13" fill="#f97316" fillOpacity=".9" />
        <circle cx="35" cy="17" r="13" fill="#facc15" fillOpacity=".85" />
        <path d="M28 6.2a13 13 0 0 1 0 21.6a13 13 0 0 1 0-21.6z" fill="#fb923c" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 24" className={className} aria-label="Card network mark">
      <path d="M2 18 L10 4 L16 14 L22 4 L30 18" stroke="white" strokeWidth="3" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <text x="34" y="17" fill="white" fontSize="12" fontWeight="800" fontStyle="italic" fontFamily="Space Grotesk, sans-serif" letterSpacing="1">NOVA</text>
    </svg>
  );
}
