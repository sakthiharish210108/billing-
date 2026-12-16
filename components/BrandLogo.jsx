export default function BrandLogo({ size = 'md', className = '' }) {
  const dimensions =
    size === 'lg'
      ? 'h-16 w-40 rounded-2xl'
      : size === 'sm'
        ? 'h-9 w-24 rounded-xl'
        : 'h-12 w-32 rounded-xl';

  return (
    <div
      className={`relative overflow-hidden bg-[#0b0b0e] border border-amber-400/35 shadow-md shrink-0 ${dimensions} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/glory-bible-logo.jpg"
        alt="Glory Bible Logo"
        className="h-full w-full object-cover object-center scale-[1.35]"
      />
    </div>
  );
}
