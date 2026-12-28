/** The site's mark, the same shape as public/favicon.svg. */
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="8" d="M46 14V60M19 14V44H46"/>
      <circle fill="currentColor" cx="17" cy="45" r="8"/>
      <path fill="var(--mark, #d5341f)" d="M2 5H62V14H2Z"/>
    </svg>
  )
}
