export default function BrandLogo({ size = 'md', className = '' }) {
  const dimensions =
    size === 'lg'
      ? 'h-24 w-24 rounded-full'
      : size === 'sm'
        ? 'h-10 w-10 rounded-full'
        : 'h-12 w-12 rounded-full';

  return (
    <div
      className={`relative overflow-hidden bg-[#08080b] border-2 border-amber-400/60 shadow-lg shrink-0 ${dimensions} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/glory-bible-logo.jpg"
        alt="Glory Bible Logo"
        className="h-full w-full object-cover object-center scale-[1.03]"
      />
    </div>
  );
}
