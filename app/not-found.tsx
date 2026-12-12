import Link from "next/link";
import Icon from "@/components/common/Icon";

export default function NotFound() {
  return (
    <div className="relative w-full overflow-hidden">
      <div className="w-full max-w-7xl mx-auto px-gutter-desktop py-space-xl relative">
        <div className="bg-surface-container rounded-xl p-space-xl shadow-xl text-center max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-xl bg-surface-container-lowest shadow-inner flex items-center justify-center mx-auto mb-space-md">
            <Icon name="wrong_location" size={36} className="text-error" />
          </div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">Page not found</h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-space-sm mb-space-lg">
            There’s nothing at this address. The link may be old, or the tool may have a new name. Every tool is
            listed on the home page, and the search at the top finds them by what they do.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-space-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-space-md py-2 rounded-lg bg-primary text-on-primary font-semibold hover:opacity-90 transition-opacity"
            >
              <Icon name="home" size={18} />
              <span>See all tools</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
