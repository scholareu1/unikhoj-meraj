import React from 'react';
import { OFFICIAL_SOCIAL_LINKS } from '../config/business.ts';

export type SocialLinksVariant = 'dark' | 'light';

interface SocialLinksRowProps {
  variant?: SocialLinksVariant;
  className?: string;
  label?: string;
}

function renderPlatformIcon(id: (typeof OFFICIAL_SOCIAL_LINKS)[number]['id']) {
  switch (id) {
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.22 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
          <path d="M13.5 21.5v-8h2.7l.4-3.1h-3.1V8.4c0-.9.25-1.5 1.55-1.5h1.65V4.12c-.29-.04-1.27-.12-2.42-.12-2.4 0-4.03 1.46-4.03 4.14v2.26H7.5v3.1h2.75v8h3.25Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5h3.38V8.5ZM5.25 3.5a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 0 0 0-3.92ZM20.44 13.02c0-3.21-1.71-4.77-4-4.77-1.85 0-2.67 1.02-3.13 1.73V8.5H9.94c.04.95 0 11 0 11h3.37v-6.14c0-.33.02-.66.12-.89.27-.66.88-1.35 1.91-1.35 1.35 0 1.89 1.03 1.89 2.54v5.84h3.21v-6.48Z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231L18.244 2.25Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.8" className="fill-current stroke-none" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] fill-current" aria-hidden="true">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07Z" />
        </svg>
      );
  }
}

const HOVER_COLOR_CLASS: Record<(typeof OFFICIAL_SOCIAL_LINKS)[number]['id'], { light: string; dark: string }> = {
  whatsapp: {
    light: 'hover:text-[#16a34a] hover:border-[#16a34a]/40 hover:bg-[#16a34a]/5',
    dark: 'hover:text-[#25D366] hover:border-[#25D366]/50 hover:bg-[#25D366]/10'
  },
  facebook: {
    light: 'hover:text-[#1877F2] hover:border-[#1877F2]/40 hover:bg-[#1877F2]/5',
    dark: 'hover:text-[#60A5FA] hover:border-[#60A5FA]/50 hover:bg-[#1877F2]/15'
  },
  linkedin: {
    light: 'hover:text-[#0A66C2] hover:border-[#0A66C2]/40 hover:bg-[#0A66C2]/5',
    dark: 'hover:text-[#60A5FA] hover:border-[#60A5FA]/50 hover:bg-[#0A66C2]/15'
  },
  x: {
    light: 'hover:text-[#0B2545] hover:border-[#0B2545]/40 hover:bg-slate-100',
    dark: 'hover:text-white hover:border-white/40 hover:bg-white/10'
  },
  instagram: {
    light: 'hover:text-[#E1306C] hover:border-[#E1306C]/40 hover:bg-[#E1306C]/5',
    dark: 'hover:text-[#F472B6] hover:border-[#F472B6]/50 hover:bg-[#E1306C]/15'
  },
  tiktok: {
    light: 'hover:text-[#0B2545] hover:border-[#00A896]/50 hover:bg-[#00A896]/5',
    dark: 'hover:text-[#2DD4BF] hover:border-[#2DD4BF]/50 hover:bg-[#00A896]/15'
  }
};

export const SocialLinksRow: React.FC<SocialLinksRowProps> = ({
  variant = 'light',
  className = '',
  label = 'Official UniKhoj social media links'
}) => {
  const isDark = variant === 'dark';

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {OFFICIAL_SOCIAL_LINKS.map((item) => {
        const hoverTone = isDark ? HOVER_COLOR_CLASS[item.id].dark : HOVER_COLOR_CLASS[item.id].light;
        return (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.ariaLabel}
            title={item.name}
            data-testid={`social-link-${item.id}`}
            className={`w-9 h-9 rounded-lg inline-flex items-center justify-center border transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] no-underline ${
              isDark
                ? 'border-slate-700/80 bg-slate-900/60 text-slate-300'
                : 'border-slate-200 bg-white text-slate-600'
            } ${hoverTone}`}
          >
            {renderPlatformIcon(item.id)}
          </a>
        );
      })}
    </div>
  );
};
