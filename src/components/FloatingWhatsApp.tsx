import React from 'react';
import { getNewStudentWhatsAppUrl } from '../config/business.ts';
import { useUniKhoj } from '../context/UniKhojContext.tsx';

interface FloatingWhatsAppProps {
  onOpenCareerChat?: () => void;
  docked?: boolean;
}

export const FloatingWhatsApp: React.FC<FloatingWhatsAppProps> = ({ docked = false }) => {
  const { whatsappConfig } = useUniKhoj();
  const directWhatsAppUrl = getNewStudentWhatsAppUrl(whatsappConfig?.newStudentPhone);

  return (
    <div className={docked ? "relative z-30" : "fixed bottom-20 sm:bottom-6 right-4 z-40"}>
      <a
        href={directWhatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative flex items-center justify-center w-11 h-11 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer no-underline border border-emerald-400/50"
        title={`Chat on WhatsApp (${whatsappConfig?.newStudentPhone || '+977 9805007407'})`}
        aria-label={`Chat directly on WhatsApp (${whatsappConfig?.newStudentPhone || '+977 9805007407'})`}
      >
        <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-200 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-white"></span>
        </span>

        <svg className="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24">
          <path d="M12.031 2C6.496 2 2 6.502 2 12.046c0 1.77.462 3.498 1.34 5.02L2 22l5.093-1.336a10.01 10.01 0 0 0 4.938 1.282h.004c5.533 0 10.03-4.502 10.03-10.046 0-2.684-1.045-5.207-2.942-7.106A9.99 9.99 0 0 0 12.031 2zm5.856 14.195c-.244.686-1.42 1.309-1.968 1.391-.508.077-1.168.109-1.888-.122-.435-.139-.994-.325-1.72-.64-3.04-1.32-5.01-4.42-5.163-4.625-.15-.205-1.238-1.648-1.238-3.144 0-1.496.78-2.232 1.057-2.54.277-.308.607-.385.808-.385.202 0 .405.002.583.01.188.009.439-.072.687.525.257.618.877 2.14.954 2.298.077.158.129.344.025.55-.103.206-.154.334-.308.514-.154.18-.324.402-.463.54-.154.154-.315.321-.135.63.18.309.8 1.32 1.716 2.136 1.178 1.05 2.17 1.374 2.478 1.528.308.154.49.129.672-.078.18-.206.772-.9.977-1.209.206-.308.411-.257.69-.154.277.103 1.765.832 2.068.983.303.151.505.228.58.356.075.128.075.74-.169 1.426z" />
        </svg>
      </a>
    </div>
  );
};
