import Image from "next/image";
import { BrandLogo } from "@/components/brand/BrandLogo";

interface BrandAuthLayoutProps {
  title: string;
  description: string;
  children: React.ReactNode;
  admin?: boolean;
}

export function BrandAuthLayout({ title, description, children, admin = false }: BrandAuthLayoutProps) {
  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-[linear-gradient(135deg,#f4faff_0%,#fff9f8_55%,#f7fbff_100%)] px-4 py-6 sm:px-6 sm:py-10" style={{ width: "100vw", maxWidth: "100vw" }}>
      <div className="mx-auto mb-5 max-w-6xl sm:mb-8">
        <BrandLogo href="/" imageSize={48} />
      </div>
      <div className="mx-auto grid min-w-0 w-full max-w-6xl grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(360px,0.88fr)] lg:gap-10" style={{ width: "min(72rem, calc(100vw - 2rem))" }}>
        <div className="relative min-w-0 overflow-hidden rounded-[1.75rem] border border-sky-100 bg-white p-2 shadow-[0_24px_70px_-40px_rgba(15,64,110,0.35)]">
          <Image
            src="/brand/hero-laundry.webp"
            alt="Không gian tiệm giặt sấy Ly Ly 6 cùng đội ngũ thân thiện"
            width={1200}
            height={896}
            quality={92}
            sizes="(max-width: 1023px) 100vw, 58vw"
            className="h-auto w-full max-w-full rounded-[1.35rem] object-contain"
            priority
          />
          <div className="flex items-center justify-between gap-4 px-3 py-3 sm:px-4">
            <div>
              <p className="font-semibold text-slate-800">Sạch thơm, chỉn chu mỗi ngày</p>
              <p className="mt-0.5 text-sm text-slate-500">Dịch vụ giặt sấy Ly Ly 6</p>
            </div>
            <span className="hidden rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 sm:inline-flex">{admin ? "Khu vực quản trị" : "Chăm sóc tận tâm"}</span>
          </div>
        </div>

        <section className="mx-auto min-w-0 w-full max-w-xl rounded-[1.75rem] border border-white bg-white p-6 shadow-[0_24px_70px_-40px_rgba(15,64,110,0.3)] sm:p-8 lg:p-9">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700">{admin ? "Ly Ly 6 · Quản trị" : "Chào mừng đến với Ly Ly 6"}</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          </div>
          {children}
        </section>
      </div>
      <p className="mx-auto mt-6 max-w-6xl text-center text-xs text-slate-500">Tiệm Giặt Sấy Ly Ly 6 · Cần Thơ</p>
    </main>
  );
}
