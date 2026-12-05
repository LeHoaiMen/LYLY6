import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  imageSize?: number;
  className?: string;
  showName?: boolean;
}

export function BrandLogo({
  href,
  imageSize = 48,
  className = "",
  showName = true,
}: BrandLogoProps) {
  const content = (
    <>
      <Image
        src="/brand/lyly6-logo.jpg"
        alt="Logo Tiệm Giặt Sấy LyLy 6"
        width={1254}
        height={1254}
        sizes={`${imageSize}px`}
        className="shrink-0 rounded-xl object-contain"
        style={{ width: imageSize, height: imageSize }}
      />
      {showName && (
        <span className="min-w-0 text-left leading-tight">
          <span className="block text-base font-bold tracking-tight text-slate-900">Ly Ly 6</span>
          <span className="mt-0.5 block text-[11px] font-medium text-slate-500">Giặt sấy tận tâm</span>
        </span>
      )}
    </>
  );

  return href ? (
    <Link href={href} aria-label="Ly Ly 6 - Trang chủ" className={`inline-flex items-center gap-2.5 ${className}`}>
      {content}
    </Link>
  ) : (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>{content}</div>
  );
}
